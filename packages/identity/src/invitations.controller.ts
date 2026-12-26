import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import { Audit } from "@saas/audit";
import {
	createInvitationsSchema,
	invitationIdSchema,
	invitationLinkSchema,
	invitationListSchema,
	invitationSchema,
	type Organization,
	organizationIdSchema,
	receivedInvitationSchema,
	userIdSchema,
} from "@saas/contracts";
import { Can, CurrentOrganization, Database, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { CurrentUser } from "./authentication.ts";
import { InvitationsService } from "./invitations.service.ts";
import { OrganizationDto } from "./organizations.controller.ts";
import type { UserRow } from "./tables.ts";

class InvitationDto extends createZodDto(invitationSchema, { codec: true }) {}
class InvitationListDto extends createZodDto(invitationListSchema, { codec: true }) {}
class CreateInvitationsDto extends createZodDto(createInvitationsSchema) {}
class InvitationLinkDto extends createZodDto(invitationLinkSchema) {}
class ReceivedInvitationDto extends createZodDto(receivedInvitationSchema) {}
class InvitationParamsDto extends createZodDto(
	z.object({ organizationId: organizationIdSchema, invitationId: invitationIdSchema }),
) {}

@Controller()
export class InvitationsController {
	constructor(
		private readonly invitations: InvitationsService,
		private readonly audit: Audit,
		private readonly database: Database,
	) {}

	@Get("organizations/:organizationId/invitations")
	@Can(["read", "Invitation"])
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: InvitationListDto })
	async list(@CurrentOrganization() organization: Organization) {
		return { data: await this.invitations.list(organization.id) };
	}

	@Post("organizations/:organizationId/invitations")
	@Can(["create", "Invitation"])
	@OrganizationIdParam()
	@ZodResponse({ status: 201, type: InvitationListDto })
	async create(
		@CurrentOrganization() organization: Organization,
		@CurrentUser() user: UserRow,
		@Body() body: CreateInvitationsDto,
	) {
		const data = await this.invitations.create(organization.id, user.id, body);

		this.audit.detail({ label: data.map(({ email }) => email).join(", ") });

		return { data };
	}

	@Delete("organizations/:organizationId/invitations/:invitationId")
	@Can(["delete", "Invitation"])
	@ZodResponse({ status: 200, type: InvitationDto })
	async revoke(@CurrentOrganization() organization: Organization, @Param() { invitationId }: InvitationParamsDto) {
		const invitation = await this.invitations.revoke(organization.id, invitationId);

		this.audit.detail({ label: invitation.email });

		return invitation;
	}

	@Post("invitations/preview")
	@HttpCode(200)
	@ZodResponse({ status: 200, type: ReceivedInvitationDto })
	preview(@CurrentUser() user: UserRow, @Body() link: InvitationLinkDto) {
		return this.invitations.find(user, link);
	}

	@Post("invitations/accept")
	@HttpCode(200)
	@ZodResponse({ status: 200, type: OrganizationDto })
	async accept(@CurrentUser() user: UserRow, @Body() link: InvitationLinkDto) {
		const organization = await this.invitations.accept(user, link);

		await this.database.asTenant(organization.id, () =>
			this.audit.record({
				organizationId: organization.id,
				actorId: user.id,
				action: "create",
				subject: "Member",
				subjectId: userIdSchema.encode(user.id),
				label: user.email,
			}),
		);

		return organization;
	}
}

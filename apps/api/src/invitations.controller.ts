import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import {
	createInvitationsSchema,
	invitationIdSchema,
	invitationLinkSchema,
	invitationListSchema,
	invitationSchema,
	type Organization,
	organizationIdSchema,
	receivedInvitationSchema,
} from "@saas/contracts";
import {
	Can,
	CurrentOrganization,
	CurrentUser,
	InvitationsService,
	OrganizationIdParam,
	type UserRow,
} from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { OrganizationDto } from "./organizations.controller.ts";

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
	constructor(private readonly invitations: InvitationsService) {}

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
		return { data: await this.invitations.create(organization.id, user.id, body) };
	}

	@Delete("organizations/:organizationId/invitations/:invitationId")
	@Can(["delete", "Invitation"])
	@ZodResponse({ status: 200, type: InvitationDto })
	revoke(@CurrentOrganization() organization: Organization, @Param() { invitationId }: InvitationParamsDto) {
		return this.invitations.revoke(organization.id, invitationId);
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
	accept(@CurrentUser() user: UserRow, @Body() link: InvitationLinkDto) {
		return this.invitations.accept(user, link);
	}
}

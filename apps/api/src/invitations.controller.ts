import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiParam } from "@nestjs/swagger";
import {
	createInvitationsSchema,
	invitationLinkSchema,
	invitationListSchema,
	invitationSchema,
	type Organization,
	receivedInvitationSchema,
} from "@saas/contracts";
import { CurrentOrganization, CurrentUser, InvitationsService, type UserRow } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { OrganizationDto } from "./organizations.controller.ts";

class InvitationDto extends createZodDto(invitationSchema) {}
class InvitationListDto extends createZodDto(invitationListSchema) {}
class CreateInvitationsDto extends createZodDto(createInvitationsSchema) {}
class InvitationLinkDto extends createZodDto(invitationLinkSchema) {}
class ReceivedInvitationDto extends createZodDto(receivedInvitationSchema) {}
class InvitationParamsDto extends createZodDto(z.object({ organizationId: z.uuid(), invitationId: z.uuid() })) {}

// TODO: declare the roles on each route once the roles step lands
function authorize({ role }: Organization) {
	if (role === "member") {
		throw new ForbiddenException("Your role does not let you manage invitations");
	}
}

@Controller()
export class InvitationsController {
	constructor(private readonly invitations: InvitationsService) {}

	@Get("organizations/:organizationId/invitations")
	@ApiParam({ name: "organizationId", format: "uuid" })
	@ZodResponse({ status: 200, type: InvitationListDto })
	async list(@CurrentOrganization() organization: Organization) {
		return { data: await this.invitations.list(organization.id) };
	}

	@Post("organizations/:organizationId/invitations")
	@ApiParam({ name: "organizationId", format: "uuid" })
	@ZodResponse({ status: 201, type: InvitationListDto })
	async create(
		@CurrentOrganization() organization: Organization,
		@CurrentUser() user: UserRow,
		@Body() body: CreateInvitationsDto,
	) {
		authorize(organization);

		return { data: await this.invitations.create(organization.id, user.id, body) };
	}

	@Delete("organizations/:organizationId/invitations/:invitationId")
	@ZodResponse({ status: 200, type: InvitationDto })
	revoke(@CurrentOrganization() organization: Organization, @Param() { invitationId }: InvitationParamsDto) {
		authorize(organization);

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

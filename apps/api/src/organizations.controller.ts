import { Body, Controller, Get, Post } from "@nestjs/common";
import { ApiParam } from "@nestjs/swagger";
import {
	createOrganizationSchema,
	type Organization,
	organizationListSchema,
	organizationSchema,
} from "@saas/contracts";
import { Can, CurrentOrganization, CurrentUser, OrganizationsService, type UserRow } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";

export class OrganizationDto extends createZodDto(organizationSchema) {}

class OrganizationListDto extends createZodDto(organizationListSchema) {}
class CreateOrganizationDto extends createZodDto(createOrganizationSchema) {}

@Controller("organizations")
export class OrganizationsController {
	constructor(private readonly organizations: OrganizationsService) {}

	@Get()
	@ZodResponse({ status: 200, type: OrganizationListDto })
	async list(@CurrentUser() user: UserRow) {
		return { data: await this.organizations.list(user.id) };
	}

	@Post()
	@ZodResponse({ status: 201, type: OrganizationDto })
	create(@CurrentUser() user: UserRow, @Body() body: CreateOrganizationDto) {
		return this.organizations.create(user.id, body);
	}

	@Get(":organizationId")
	@Can(["read", "Organization"])
	@ApiParam({ name: "organizationId", format: "uuid" })
	@ZodResponse({ status: 200, type: OrganizationDto })
	get(@CurrentOrganization() organization: Organization) {
		return organization;
	}
}

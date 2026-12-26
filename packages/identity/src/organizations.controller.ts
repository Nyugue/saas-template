import { Body, Controller, Get, Post } from "@nestjs/common";
import {
	createOrganizationSchema,
	type Organization,
	organizationListSchema,
	organizationSchema,
} from "@saas/contracts";
import { Can, CurrentOrganization, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { CurrentUser } from "./authentication.ts";
import { OrganizationsService } from "./organizations.service.ts";
import type { UserRow } from "./tables.ts";

export class OrganizationDto extends createZodDto(organizationSchema, { codec: true }) {}

class OrganizationListDto extends createZodDto(organizationListSchema, { codec: true }) {}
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
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: OrganizationDto })
	get(@CurrentOrganization() organization: Organization) {
		return organization;
	}
}

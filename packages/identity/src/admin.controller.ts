import { Controller, Get, Query } from "@nestjs/common";
import {
	adminMembershipListSchema,
	adminMembershipQuerySchema,
	adminOrganizationBatchQuerySchema,
	adminOrganizationBatchSchema,
	adminOrganizationListSchema,
	adminOrganizationQuerySchema,
	adminUserBatchQuerySchema,
	adminUserBatchSchema,
	adminUserListSchema,
	adminUserQuerySchema,
	userSchema,
} from "@saas/contracts";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { CurrentUser } from "./authentication.ts";
import { DirectoryService } from "./directory.service.ts";
import { PlatformAdminOnly } from "./platform-admin.ts";
import type { UserRow } from "./tables.ts";

class AdminMeDto extends createZodDto(userSchema, { codec: true }) {}
class AdminUserBatchQueryDto extends createZodDto(adminUserBatchQuerySchema) {}
class AdminOrganizationBatchQueryDto extends createZodDto(adminOrganizationBatchQuerySchema) {}
class AdminUserBatchDto extends createZodDto(adminUserBatchSchema, { codec: true }) {}
class AdminOrganizationBatchDto extends createZodDto(adminOrganizationBatchSchema, { codec: true }) {}
class AdminUserListDto extends createZodDto(adminUserListSchema, { codec: true }) {}
class AdminUserQueryDto extends createZodDto(adminUserQuerySchema) {}
class AdminOrganizationListDto extends createZodDto(adminOrganizationListSchema, { codec: true }) {}
class AdminOrganizationQueryDto extends createZodDto(adminOrganizationQuerySchema) {}
class AdminMembershipListDto extends createZodDto(adminMembershipListSchema, { codec: true }) {}
class AdminMembershipQueryDto extends createZodDto(adminMembershipQuerySchema) {}

@Controller("admin")
@PlatformAdminOnly()
export class AdminController {
	constructor(private readonly directory: DirectoryService) {}

	@Get("me")
	@ZodResponse({ status: 200, type: AdminMeDto })
	me(@CurrentUser() user: UserRow) {
		return user;
	}

	@Get("users")
	@ZodResponse({ status: 200, type: AdminUserListDto })
	users(@Query() query: AdminUserQueryDto) {
		return this.directory.listUsers(query);
	}

	@Get("users/batch")
	@ZodResponse({ status: 200, type: AdminUserBatchDto })
	async usersBatch(@Query() { ids }: AdminUserBatchQueryDto) {
		return { data: await this.directory.getUsers(ids) };
	}

	@Get("organizations")
	@ZodResponse({ status: 200, type: AdminOrganizationListDto })
	organizations(@Query() query: AdminOrganizationQueryDto) {
		return this.directory.listOrganizations(query);
	}

	@Get("organizations/batch")
	@ZodResponse({ status: 200, type: AdminOrganizationBatchDto })
	async organizationsBatch(@Query() { ids }: AdminOrganizationBatchQueryDto) {
		return { data: await this.directory.getOrganizations(ids) };
	}

	@Get("memberships")
	@ZodResponse({ status: 200, type: AdminMembershipListDto })
	memberships(@Query() query: AdminMembershipQueryDto) {
		return this.directory.listMemberships(query);
	}
}

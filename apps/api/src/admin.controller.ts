import { Controller, Get, Query } from "@nestjs/common";
import {
	adminBatchQuerySchema,
	adminMembershipListSchema,
	adminMembershipQuerySchema,
	adminOrganizationBatchSchema,
	adminOrganizationListSchema,
	adminOrganizationQuerySchema,
	adminUserBatchSchema,
	adminUserListSchema,
	adminUserQuerySchema,
	userSchema,
} from "@saas/contracts";
import { CurrentUser, DirectoryService, PlatformAdminOnly, type UserRow } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";

class AdminMeDto extends createZodDto(userSchema) {}
class AdminBatchQueryDto extends createZodDto(adminBatchQuerySchema) {}
class AdminUserBatchDto extends createZodDto(adminUserBatchSchema) {}
class AdminOrganizationBatchDto extends createZodDto(adminOrganizationBatchSchema) {}
class AdminUserListDto extends createZodDto(adminUserListSchema) {}
class AdminUserQueryDto extends createZodDto(adminUserQuerySchema) {}
class AdminOrganizationListDto extends createZodDto(adminOrganizationListSchema) {}
class AdminOrganizationQueryDto extends createZodDto(adminOrganizationQuerySchema) {}
class AdminMembershipListDto extends createZodDto(adminMembershipListSchema) {}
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
	async usersBatch(@Query() { ids }: AdminBatchQueryDto) {
		return { data: await this.directory.getUsers(ids) };
	}

	@Get("organizations")
	@ZodResponse({ status: 200, type: AdminOrganizationListDto })
	organizations(@Query() query: AdminOrganizationQueryDto) {
		return this.directory.listOrganizations(query);
	}

	@Get("organizations/batch")
	@ZodResponse({ status: 200, type: AdminOrganizationBatchDto })
	async organizationsBatch(@Query() { ids }: AdminBatchQueryDto) {
		return { data: await this.directory.getOrganizations(ids) };
	}

	@Get("memberships")
	@ZodResponse({ status: 200, type: AdminMembershipListDto })
	memberships(@Query() query: AdminMembershipQueryDto) {
		return this.directory.listMemberships(query);
	}
}

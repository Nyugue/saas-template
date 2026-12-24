import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch } from "@nestjs/common";
import { ApiParam } from "@nestjs/swagger";
import {
	type Member,
	memberListSchema,
	memberSchema,
	type Organization,
	type Role,
	updateMemberSchema,
} from "@saas/contracts";
import { CurrentOrganization, CurrentUser, MembersService, type UserRow } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";

class MemberDto extends createZodDto(memberSchema) {}
class MemberListDto extends createZodDto(memberListSchema) {}
class UpdateMemberDto extends createZodDto(updateMemberSchema) {}
class MemberParamsDto extends createZodDto(z.object({ organizationId: z.uuid(), memberId: z.uuid() })) {}

// TODO: declare the roles on each route once the roles step lands
function authorize(organization: Organization, user: UserRow, member: Member, role?: Role) {
	if (organization.role === "member") {
		throw new ForbiddenException("Your role does not let you manage members");
	}

	if (member.id === user.id) {
		throw new ForbiddenException("Someone else has to change your own membership");
	}

	if (organization.role !== "owner" && (member.role === "owner" || role === "owner")) {
		throw new ForbiddenException("Only an owner can do that");
	}
}

@Controller("organizations/:organizationId/members")
export class MembersController {
	constructor(private readonly members: MembersService) {}

	@Get()
	@ApiParam({ name: "organizationId", format: "uuid" })
	@ZodResponse({ status: 200, type: MemberListDto })
	async list(@CurrentOrganization() organization: Organization) {
		return { data: await this.members.list(organization.id) };
	}

	@Patch(":memberId")
	@ZodResponse({ status: 200, type: MemberDto })
	async update(
		@CurrentOrganization() organization: Organization,
		@CurrentUser() user: UserRow,
		@Param() { memberId }: MemberParamsDto,
		@Body() { role }: UpdateMemberDto,
	) {
		const member = await this.members.find(organization.id, memberId);

		authorize(organization, user, member, role);

		await this.members.changeRole(organization.id, memberId, role);

		return { ...member, role };
	}

	@Delete(":memberId")
	@ZodResponse({ status: 200, type: MemberDto })
	async remove(
		@CurrentOrganization() organization: Organization,
		@CurrentUser() user: UserRow,
		@Param() { memberId }: MemberParamsDto,
	) {
		const member = await this.members.find(organization.id, memberId);

		authorize(organization, user, member);

		await this.members.remove(organization.id, memberId);

		return member;
	}
}

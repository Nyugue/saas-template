import { Body, Controller, Delete, Get, Param, Patch } from "@nestjs/common";
import { Audit, changesBetween } from "@saas/audit";
import {
	type Ability,
	memberListSchema,
	memberSchema,
	type Organization,
	organizationIdSchema,
	subject,
	updateMemberSchema,
	userIdSchema,
} from "@saas/contracts";
import { authorize, Can, CurrentAbility, CurrentOrganization, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { MembersService } from "./members.service.ts";

class MemberDto extends createZodDto(memberSchema, { codec: true }) {}
class MemberListDto extends createZodDto(memberListSchema, { codec: true }) {}
class UpdateMemberDto extends createZodDto(updateMemberSchema) {}
class MemberParamsDto extends createZodDto(
	z.object({ organizationId: organizationIdSchema, memberId: userIdSchema }),
) {}

@Controller("organizations/:organizationId/members")
export class MembersController {
	constructor(
		private readonly members: MembersService,
		private readonly audit: Audit,
	) {}

	@Get()
	@Can(["read", "Member"])
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: MemberListDto })
	async list(@CurrentOrganization() organization: Organization) {
		return { data: await this.members.list(organization.id) };
	}

	@Patch(":memberId")
	@Can(["update", "Member"])
	@ZodResponse({ status: 200, type: MemberDto })
	async update(
		@CurrentOrganization() organization: Organization,
		@CurrentAbility() ability: Ability,
		@Param() { memberId }: MemberParamsDto,
		@Body() { role }: UpdateMemberDto,
	) {
		const member = await this.members.find(organization.id, memberId);

		authorize(ability, "update", subject("Member", member));
		authorize(ability, "update", subject("Member", { ...member, role }));

		await this.members.changeRole(organization.id, memberId, role);

		this.audit.detail({ label: member.email, changes: changesBetween({ role: member.role }, { role }) });

		return { ...member, role };
	}

	@Delete(":memberId")
	@Can(["delete", "Member"])
	@ZodResponse({ status: 200, type: MemberDto })
	async remove(
		@CurrentOrganization() organization: Organization,
		@CurrentAbility() ability: Ability,
		@Param() { memberId }: MemberParamsDto,
	) {
		const member = await this.members.find(organization.id, memberId);

		authorize(ability, "delete", subject("Member", member));

		await this.members.remove(organization.id, memberId);

		this.audit.detail({ label: member.email });

		return member;
	}
}

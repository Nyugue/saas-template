import { Body, Controller, Delete, Get, Param, Patch } from "@nestjs/common";
import { ApiParam } from "@nestjs/swagger";
import {
	type Ability,
	memberListSchema,
	memberSchema,
	type Organization,
	subject,
	updateMemberSchema,
} from "@saas/contracts";
import { authorize, Can, CurrentAbility, CurrentOrganization, MembersService } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";

class MemberDto extends createZodDto(memberSchema) {}
class MemberListDto extends createZodDto(memberListSchema) {}
class UpdateMemberDto extends createZodDto(updateMemberSchema) {}
class MemberParamsDto extends createZodDto(z.object({ organizationId: z.uuid(), memberId: z.uuid() })) {}

@Controller("organizations/:organizationId/members")
export class MembersController {
	constructor(private readonly members: MembersService) {}

	@Get()
	@Can(["read", "Member"])
	@ApiParam({ name: "organizationId", format: "uuid" })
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

		return member;
	}
}

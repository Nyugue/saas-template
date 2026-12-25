import { Injectable, NotFoundException } from "@nestjs/common";
import type { Member, OrganizationId, Role, UserId } from "@saas/contracts";
import { Database } from "@saas/core";
import type { IdentityTables } from "./tables.ts";

@Injectable()
export class MembersService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	list(organizationId: OrganizationId): Promise<Member[]> {
		return this.of(organizationId).orderBy("user.email").orderBy("user.id").execute();
	}

	find(organizationId: OrganizationId, memberId: UserId): Promise<Member> {
		return this.of(organizationId)
			.where("user.id", "=", memberId)
			.executeTakeFirstOrThrow(() => new NotFoundException());
	}

	async changeRole(organizationId: OrganizationId, memberId: UserId, role: Role) {
		await this.db
			.updateTable("identity_memberships")
			.set({ role })
			.where("tenant_id", "=", organizationId)
			.where("user_id", "=", memberId)
			.execute();
	}

	async remove(organizationId: OrganizationId, memberId: UserId) {
		await this.db
			.deleteFrom("identity_memberships")
			.where("tenant_id", "=", organizationId)
			.where("user_id", "=", memberId)
			.execute();
	}

	private of(organizationId: OrganizationId) {
		return this.db
			.selectFrom("identity_memberships as membership")
			.innerJoin("identity_users as user", "user.id", "membership.user_id")
			.select(["user.id", "user.email", "user.name", "membership.role"])
			.where("membership.tenant_id", "=", organizationId);
	}
}

import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { Role } from "@saas/contracts";
import { Database } from "@saas/core";
import type { IdentityTables } from "./tables.ts";

export interface MemberOrganization {
	id: string;
	name: string;
	role: Role;
}

@Injectable()
export class OrganizationsService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	list(userId: string): Promise<MemberOrganization[]> {
		return this.ofMember(userId).orderBy("organization.name").orderBy("organization.id").execute();
	}

	find(userId: string, organizationId: string): Promise<MemberOrganization | undefined> {
		return this.ofMember(userId).where("organization.id", "=", organizationId).executeTakeFirst();
	}

	create(userId: string, { name }: { name: string }): Promise<MemberOrganization> {
		const id = randomUUIDv7();

		return this.database.asTenant(id, async () => {
			await this.db.insertInto("identity_organizations").values({ id, name }).execute();

			await this.db
				.insertInto("identity_memberships")
				.values({ tenant_id: id, user_id: userId, role: "owner" })
				.execute();

			return { id, name, role: "owner" };
		});
	}

	private ofMember(userId: string) {
		return this.db
			.selectFrom("identity_memberships as membership")
			.innerJoin("identity_organizations as organization", "organization.id", "membership.tenant_id")
			.select(["organization.id", "organization.name", "membership.role"])
			.where("membership.user_id", "=", userId);
	}
}

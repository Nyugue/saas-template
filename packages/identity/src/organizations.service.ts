import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { CreateOrganization, Organization, OrganizationId, UserId } from "@saas/contracts";
import { Database } from "@saas/core";
import type { IdentityTables } from "./tables.ts";

@Injectable()
export class OrganizationsService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	list(userId: UserId): Promise<Organization[]> {
		return this.ofMember(userId).orderBy("organization.name").orderBy("organization.id").execute();
	}

	find(userId: UserId, organizationId: OrganizationId): Promise<Organization | undefined> {
		return this.ofMember(userId).where("organization.id", "=", organizationId).executeTakeFirst();
	}

	create(userId: UserId, { name }: CreateOrganization): Promise<Organization> {
		const id = randomUUIDv7() as OrganizationId;

		return this.database.asTenant(id, async () => {
			await this.db.insertInto("identity_organizations").values({ id, name }).execute();

			await this.db
				.insertInto("identity_memberships")
				.values({ tenant_id: id, user_id: userId, role: "owner" })
				.execute();

			return { id, name, role: "owner" };
		});
	}

	private ofMember(userId: UserId) {
		return this.db
			.selectFrom("identity_memberships as membership")
			.innerJoin("identity_organizations as organization", "organization.id", "membership.tenant_id")
			.select(["organization.id", "organization.name", "membership.role"])
			.where("membership.user_id", "=", userId);
	}
}

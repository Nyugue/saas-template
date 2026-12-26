import { Injectable } from "@nestjs/common";
import type {
	AdminMembershipQuery,
	AdminOrganizationQuery,
	AdminUserQuery,
	OrganizationId,
	UserId,
} from "@saas/contracts";
import { contains, Database, pageOf } from "@saas/core";
import { sql } from "kysely";
import type { IdentityTables } from "./tables.ts";

@Injectable()
export class DirectoryService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	private users() {
		return this.db.selectFrom("identity_users as user").select((select) => [
			"user.id",
			"user.email",
			"user.name",
			"user.created_at as createdAt",
			select
				.exists(
					select
						.selectFrom("identity_platform_admins as admin")
						.select("admin.email")
						.whereRef("admin.provider_subject", "=", "user.provider_subject"),
				)
				.$castTo<boolean>()
				.as("isPlatformAdmin"),
		]);
	}

	private organizations() {
		return this.db
			.selectFrom("identity_organizations as organization")
			.select((select) => [
				"organization.id",
				"organization.name",
				"organization.created_at as createdAt",
				select
					.selectFrom("identity_memberships as membership")
					.whereRef("membership.tenant_id", "=", "organization.id")
					.select(sql<number>`count(*)::int`.as("count"))
					.$asScalar()
					.$notNull()
					.as("memberCount"),
			]);
	}

	getUsers(ids: UserId[]) {
		return this.users().where("user.id", "in", ids).execute();
	}

	getOrganizations(ids: OrganizationId[]) {
		return this.organizations().where("organization.id", "in", ids).execute();
	}

	listUsers({ q, ...page }: AdminUserQuery) {
		let users = this.users();

		if (q) {
			users = users.where((where) =>
				where.or([where("user.email", "ilike", contains(q)), where("user.name", "ilike", contains(q))]),
			);
		}

		return pageOf(users, page);
	}

	listOrganizations({ q, ...page }: AdminOrganizationQuery) {
		let organizations = this.organizations();

		if (q) {
			organizations = organizations.where("organization.name", "ilike", contains(q));
		}

		return pageOf(organizations, page);
	}

	listMemberships({ userId, organizationId, ...page }: AdminMembershipQuery) {
		let memberships = this.db
			.selectFrom("identity_memberships")
			.select([
				sql<string>`tenant_id || ':' || user_id`.as("id"),
				"user_id as userId",
				"tenant_id as organizationId",
				"role",
				"created_at as createdAt",
			]);

		if (userId) {
			memberships = memberships.where("user_id", "=", userId);
		}

		if (organizationId) {
			memberships = memberships.where("tenant_id", "=", organizationId);
		}

		return pageOf(memberships, page);
	}
}

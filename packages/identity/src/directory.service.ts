import { Injectable } from "@nestjs/common";
import type {
	AdminMembershipQuery,
	AdminOrganizationQuery,
	AdminUserQuery,
	OrganizationId,
	UserId,
} from "@saas/contracts";
import { Database } from "@saas/core";
import { type SelectQueryBuilder, sql } from "kysely";
import type { IdentityTables } from "./tables.ts";

type Page = Pick<AdminUserQuery, "page" | "perPage" | "order"> & { sort: string };

const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const serialize = <Row extends { createdAt: Date }>(row: Row) => ({ ...row, createdAt: row.createdAt.toISOString() });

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

	async getUsers(ids: UserId[]) {
		return (await this.users().where("user.id", "in", ids).execute()).map(serialize);
	}

	async getOrganizations(ids: OrganizationId[]) {
		return (await this.organizations().where("organization.id", "in", ids).execute()).map(serialize);
	}

	listUsers({ q, ...page }: AdminUserQuery) {
		let users = this.users();

		if (q) {
			users = users.where((where) =>
				where.or([where("user.email", "ilike", contains(q)), where("user.name", "ilike", contains(q))]),
			);
		}

		return this.pageOf(users, page);
	}

	listOrganizations({ q, ...page }: AdminOrganizationQuery) {
		let organizations = this.organizations();

		if (q) {
			organizations = organizations.where("organization.name", "ilike", contains(q));
		}

		return this.pageOf(organizations, page);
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

		return this.pageOf(memberships, page);
	}

	private async pageOf<Row extends { id: string; createdAt: Date }>(
		matching: SelectQueryBuilder<IdentityTables, never, Row>,
		{ page, perPage, sort, order }: Page,
	) {
		const { total } = await matching
			.clearSelect()
			.select(sql<number>`count(*)::int`.as("total"))
			.executeTakeFirstOrThrow();

		const data = await matching
			.orderBy(sql.ref(sort), order === "ASC" ? "asc" : "desc")
			.orderBy(sql.ref("id"))
			.limit(perPage)
			.offset((page - 1) * perPage)
			.execute();

		return { data: data.map(serialize), total };
	}
}

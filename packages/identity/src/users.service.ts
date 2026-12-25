import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { UserId } from "@saas/contracts";
import { Database } from "@saas/core";
import { sql } from "kysely";
import type { Identity } from "./identity-provider.ts";
import type { IdentityTables, UserRow } from "./tables.ts";

@Injectable()
export class UsersService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	async resolve(identity: Identity): Promise<UserRow> {
		const existing = await this.db
			.selectFrom("identity_users")
			.selectAll()
			.where("provider_subject", "=", identity.subject)
			.executeTakeFirst();

		if (existing?.email === identity.email) {
			return existing;
		}

		return this.db
			.insertInto("identity_users")
			.values({
				id: randomUUIDv7() as UserId,
				provider_subject: identity.subject,
				email: identity.email,
				name: identity.name ?? null,
			})
			.onConflict((conflict) =>
				conflict.column("provider_subject").doUpdateSet({ email: identity.email, updated_at: sql`now()` }),
			)
			.returningAll()
			.executeTakeFirstOrThrow();
	}

	updateProfile(userId: UserId, profile: { name: string }): Promise<UserRow> {
		return this.db
			.updateTable("identity_users")
			.set({ name: profile.name, updated_at: sql`now()` })
			.where("id", "=", userId)
			.returningAll()
			.executeTakeFirstOrThrow();
	}
}

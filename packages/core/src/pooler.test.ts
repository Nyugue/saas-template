import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { Test } from "@nestjs/testing";
import { sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { coreMigrations } from "./core-migrations.ts";
import { Database, DatabaseModule } from "./database.module.ts";
import { createTestDatabase, type TestDatabase } from "./testing.ts";

let testDatabase: TestDatabase;
let database: Database;
let close: () => Promise<unknown>;

beforeAll(async () => {
	testDatabase = await createTestDatabase([coreMigrations]);

	const pooler = new URL(process.env.DATABASE_POOLER_URL ?? "postgres://app:app@localhost:6432");

	pooler.pathname = new URL(testDatabase.appUrl).pathname;

	const module = await Test.createTestingModule({
		imports: [DatabaseModule.forRoot({ ...testDatabase, appUrl: pooler.href })],
	}).compile();

	const app = await module.init();
	close = () => app.close();

	database = module.get(Database);
});

afterAll(async () => {
	await close();
	await testDatabase.drop();
});

const session = async () =>
	(
		await sql<{ pid: number; tenant: string | null; user: string | null }>`
			SELECT pg_backend_pid() AS pid, nullif(current_setting('app.tenant_id', true), '') AS tenant,
				nullif(current_setting('app.user_id', true), '') AS user
		`.execute(database.tx())
	).rows[0];

test("requests that share a connection never see each other's tenant or user", async () => {
	const pids = new Set<number | undefined>();

	await Promise.all(
		Array.from({ length: 20 }, async () => {
			const [tenant, user] = [randomUUID(), randomUUID()];

			await database.transaction(async () => {
				expect(await session()).toMatchObject({ tenant: null, user: null });

				await database.setUser(user);
				await database.asTenant(tenant, async () => {
					const inside = await session();

					expect(inside).toMatchObject({ tenant, user });

					pids.add(inside?.pid);
				});
			});
		}),
	);

	expect(pids.size).toBe(1);
	expect(await session()).toMatchObject({ tenant: null, user: null });
});

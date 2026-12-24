import "reflect-metadata";
import { Injectable } from "@nestjs/common";
import { OnOutboxMessage, Outbox } from "@nestjs/outbox";
import { Test } from "@nestjs/testing";
import { type Kysely, sql } from "kysely";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { coreMigrations } from "./core-migrations.ts";
import { Database, DatabaseModule } from "./database.module.ts";
import { createTestDatabase, type TestDatabase } from "./testing.ts";

let testDatabase: TestDatabase;
let close: () => Promise<unknown>;
let database: Database;
let outbox: Outbox;

const greeted: string[] = [];

@Injectable()
class Greeter {
	@OnOutboxMessage("test.greet", { consumer: "greeter" })
	async greet({ name }: { name: string }) {
		greeted.push(name);
	}
}

beforeAll(async () => {
	testDatabase = await createTestDatabase([
		coreMigrations,
		{
			"20260101000000_test_notes": {
				up: async (db) => {
					await sql`CREATE TABLE test_notes (body text NOT NULL)`.execute(db);
					await sql`CREATE TABLE test_tasks (tenant_id uuid NOT NULL, title text NOT NULL)`.execute(db);
					await sql`ALTER TABLE test_tasks ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);
					await sql`CREATE POLICY tenant ON test_tasks
						USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::uuid))`.execute(db);
				},
			},
		},
	]);

	const module = await Test.createTestingModule({
		imports: [DatabaseModule.forRoot(testDatabase)],
		providers: [Greeter],
	}).compile();

	const app = await module.init();

	close = () => app.close();

	database = module.get(Database);
	outbox = module.get(Outbox);
});

afterAll(async () => {
	await close();
	await testDatabase.drop();
});

const role = async (db: Kysely<unknown>) =>
	(await sql<{ role: string }>`SELECT current_user AS role`.execute(db)).rows[0]?.role;

const addNote = (body: string) => sql`INSERT INTO test_notes (body) VALUES (${body})`.execute(database.tx());

const notes = async () =>
	(await sql<{ body: string }>`SELECT body FROM test_notes ORDER BY body`.execute(database.tx())).rows.map(
		(row) => row.body,
	);

test("a system transaction inside an application transaction is its own transaction", async () => {
	await expect(
		database.transaction(async () => {
			await addNote("app write");

			await database.systemTransaction(async () => {
				expect(await role(database.tx())).toBe("system");

				await addNote("system write");
			});

			expect(await role(database.tx())).toBe("app");

			throw new Error("stop");
		}),
	).rejects.toThrow("stop");

	const all = await notes();

	expect(all).toContain("system write");
	expect(all).not.toContain("app write");
});

const ACME = "11111111-1111-4111-8111-111111111111";
const GLOBEX = "22222222-2222-4222-8222-222222222222";

const addTask = (tenantId: string, title: string) =>
	sql`INSERT INTO test_tasks (tenant_id, title) VALUES (${tenantId}, ${title})`.execute(database.tx());

const tasks = async () =>
	(await sql<{ title: string }>`SELECT title FROM test_tasks ORDER BY title`.execute(database.tx())).rows.map(
		(row) => row.title,
	);

test("the tenant holds for its work only, inside a transaction that goes on", async () => {
	await database.asTenant(ACME, () => addTask(ACME, "acme task"));
	await database.asTenant(GLOBEX, () => addTask(GLOBEX, "globex task"));

	const seen = await database.transaction(async () => {
		const inner = await database.asTenant(ACME, async () => [
			await tasks(),
			await database.asTenant(GLOBEX, tasks),
			await tasks(),
		]);

		return [...inner, await tasks()];
	});

	expect(seen).toEqual([["acme task"], ["globex task"], ["acme task"], []]);
});

const greet = async (name: string) => outbox.add(database.tx(), { topic: "test.greet", payload: { name } });

test("a job runs once its transaction commits, and never when it rolls back", async () => {
	await expect(
		database.transaction(async () => {
			await greet("undone");

			throw new Error("stop");
		}),
	).rejects.toThrow("stop");

	await database.transaction(() => greet("ada"));

	await vi.waitFor(() => expect(greeted).toEqual(["ada"]), { timeout: 5000 });
});

test("the application role adds jobs, but reads, changes and deletes none", async () => {
	for (const query of [
		sql`SELECT payload FROM nest_outbox.messages`,
		sql`UPDATE nest_outbox.messages SET payload = '{}'`,
		sql`DELETE FROM nest_outbox.messages`,
	]) {
		await expect(database.transaction(() => query.execute(database.tx()))).rejects.toThrow(/permission denied/);
	}
});

import { type Kysely, sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createDatabase } from "./database.ts";
import { type MigrationSet, runMigrations } from "./migrations.ts";
import { createTestDatabase, type TestDatabase } from "./testing.ts";

const billing = logging("20260102000000_billing_plans", "20260104000000_billing_customers");
const identity = logging("20260101000000_identity_users", "20260103000000_identity_invitations");
const jobs = logging("20260105000000_jobs_queue");

let database: TestDatabase;
let db: Kysely<unknown>;

beforeAll(async () => {
	database = await createTestDatabase();
	db = createDatabase(database.migrationUrl);

	await sql`CREATE TABLE test_log (id serial PRIMARY KEY, name text NOT NULL)`.execute(db);
});

afterAll(async () => {
	await db.destroy();
	await database.drop();
});

function logging(...names: string[]): MigrationSet {
	return Object.fromEntries(
		names.map((name) => [
			name,
			{
				up: async (trx: Kysely<unknown>) => void (await sql`INSERT INTO test_log (name) VALUES (${name})`.execute(trx)),
			},
		]),
	);
}

async function logged() {
	const { rows } = await sql<{ name: string }>`SELECT name FROM test_log ORDER BY id`.execute(db);

	return rows.map((row) => row.name);
}

test("runs the migrations of all packages in one order, by timestamp", async () => {
	const ran = await runMigrations(db, [billing, identity]);

	const expected = [
		"20260101000000_identity_users",
		"20260102000000_billing_plans",
		"20260103000000_identity_invitations",
		"20260104000000_billing_customers",
	];

	expect(ran).toEqual(expected);
	expect(await logged()).toEqual(expected);

	expect(await runMigrations(db, [billing, identity, jobs])).toEqual(["20260105000000_jobs_queue"]);
});

test("runs on a database that a newer version migrated", async () => {
	const older = logging("20260106000000_billing_older");

	expect(await runMigrations(db, [older])).toEqual(["20260106000000_billing_older"]);
	expect(await runMigrations(db, [billing, identity, jobs])).toEqual([]);
});

test("reports the migration that failed, rolls it back, and keeps those before it", async () => {
	const good = logging("20270101000000_core_good");

	const broken: MigrationSet = {
		"20270201000000_core_broken": {
			up: async (trx) => {
				await sql`CREATE TABLE test_half_done (id int)`.execute(trx);
				await sql`SELECT * FROM test_missing`.execute(trx);
			},
		},
	};

	await expect(runMigrations(db, [billing, identity, jobs, good, broken])).rejects.toThrow(
		/20270201000000_core_broken/,
	);

	const { rows } = await sql`SELECT 1 FROM pg_tables WHERE tablename = 'test_half_done'`.execute(db);

	expect(rows).toEqual([]);
	expect(await runMigrations(db, [billing, identity, jobs, good])).toEqual([]);
});

test("builds an index concurrently, with two runs at once", async () => {
	const table: MigrationSet = {
		"20260101000000_core_items": {
			up: async (trx) => void (await sql`CREATE TABLE items (name text NOT NULL)`.execute(trx)),
		},
	};

	const index: MigrationSet = {
		"20260102000000_core_items_name": {
			transaction: false,
			up: async (db) =>
				void (await sql`CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS items_name ON items (name)`.execute(db)),
		},
	};

	const items = await createTestDatabase([table]);
	const itemsDb = createDatabase(items.migrationUrl);

	try {
		const runs = await Promise.all([runMigrations(itemsDb, [table, index]), runMigrations(itemsDb, [table, index])]);

		expect(runs.flat()).toEqual(["20260102000000_core_items_name"]);
	} finally {
		await itemsDb.destroy();
		await items.drop();
	}
});

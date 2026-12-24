import { randomBytes } from "node:crypto";
import { type Kysely, sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createDatabase } from "./database.ts";
import { bootstrapRoles } from "./roles.ts";
import { createTestDatabase, type TestDatabase } from "./testing.ts";

let database: TestDatabase;
let app: Kysely<unknown>;
let system: Kysely<unknown>;

beforeAll(async () => {
	database = await createTestDatabase([
		{
			"20260101000000_test_notes": {
				up: async (db) => {
					await sql`CREATE TABLE test_notes (owner text NOT NULL)`.execute(db);
					await sql`ALTER TABLE test_notes ENABLE ROW LEVEL SECURITY`.execute(db);
					await sql`ALTER TABLE test_notes FORCE ROW LEVEL SECURITY`.execute(db);
					await sql`CREATE POLICY own_notes ON test_notes USING (owner = current_user)`.execute(db);
				},
			},
		},
	]);

	app = createDatabase(database.appUrl);
	system = createDatabase(database.systemUrl);

	await sql`INSERT INTO test_notes (owner) VALUES ('somebody else')`.execute(system);
});

afterAll(async () => {
	await Promise.all([app.destroy(), system.destroy()]);
	await database.drop();
});

const countNotes = async (db: Kysely<unknown>) => (await sql`SELECT * FROM test_notes`.execute(db)).rows.length;

test("only the migration role changes the schema", async () => {
	for (const db of [app, system]) {
		await expect(sql`CREATE TABLE test_rogue (id int)`.execute(db)).rejects.toThrow(/permission denied/);
		await expect(sql`DROP TABLE test_notes`.execute(db)).rejects.toThrow(/must be owner/);
		await expect(sql`ALTER TABLE test_notes DISABLE ROW LEVEL SECURITY`.execute(db)).rejects.toThrow(/must be owner/);
	}
});

test("an idle connection that the server closes does not crash the process", async () => {
	await countNotes(app);

	const admin = createDatabase(database.adminUrl);

	await sql`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
		WHERE usename = 'app' AND datname = current_database()`.execute(admin);

	await admin.destroy();
	await new Promise((resolve) => setTimeout(resolve, 100));

	expect(await countNotes(app)).toBe(0);
});

test("the owner of a database bootstraps it without being a superuser", async () => {
	const id = randomBytes(4).toString("hex");
	const name = (role: string) => `test_${id}_${role}`;
	const url = (role: string) =>
		Object.assign(new URL(database.adminUrl), { username: name(role), password: "secret", pathname: `/${name("db")}` })
			.href;

	const [owner, db, ...roles] = ["owner", "db", "migrator", "app", "system"].map((role) => sql.id(name(role)));

	const superuser = createDatabase(database.adminUrl);

	await sql`CREATE ROLE ${owner} LOGIN PASSWORD 'secret' CREATEROLE BYPASSRLS`.execute(superuser);
	await sql`CREATE DATABASE ${db} OWNER ${owner}`.execute(superuser);

	try {
		await bootstrapRoles({
			adminUrl: url("owner"),
			migrationUrl: url("migrator"),
			appUrl: url("app"),
			systemUrl: url("system"),
		});

		const asMigrator = createDatabase(url("migrator"));
		const asApp = createDatabase(url("app"));

		try {
			await sql`CREATE TABLE test_notes (body text)`.execute(asMigrator);
			await sql`INSERT INTO test_notes VALUES ('written')`.execute(asApp);

			await expect(sql`DROP TABLE test_notes`.execute(asApp)).rejects.toThrow(/must be owner/);
		} finally {
			await Promise.all([asMigrator.destroy(), asApp.destroy()]);
		}
	} finally {
		await sql`DROP DATABASE ${db}`.execute(superuser);
		await sql`DROP ROLE IF EXISTS ${sql.join(roles)}`.execute(superuser);
		await sql`DROP ROLE ${owner}`.execute(superuser);

		await superuser.destroy();
	}
});

/** Test helpers. Unsupported: they may change without notice. */
import { randomBytes } from "node:crypto";
import { DummyDriver, Kysely, PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler, sql } from "kysely";
import { bootstrapEnvSchema, parseEnv } from "./config.ts";
import { createDatabase } from "./database.ts";
import { type MigrationSet, runMigrations, type SaasMigration } from "./migrations.ts";
import { type BootstrapRolesOptions, bootstrapRoles } from "./roles.ts";

export { findSchemaViolations } from "./schema-rules.ts";

const LOCAL_ENV = {
	DATABASE_ADMIN_URL: "postgres://postgres:postgres@localhost:5432/postgres",
	DATABASE_MIGRATION_URL: "postgres://migrator:migrator@localhost:5432/postgres",
	DATABASE_URL: "postgres://app:app@localhost:5432/postgres",
	DATABASE_SYSTEM_URL: "postgres://system:system@localhost:5432/postgres",
};

export interface TestDatabase extends BootstrapRolesOptions {
	drop(): Promise<void>;
}

export async function migrationSql(migration: SaasMigration): Promise<string> {
	const statements: string[] = [];

	const db = new Kysely<unknown>({
		dialect: {
			createAdapter: () => new PostgresAdapter(),
			createDriver: () => new DummyDriver(),
			createIntrospector: (db) => new PostgresIntrospector(db),
			createQueryCompiler: () => new PostgresQueryCompiler(),
		},
		log: (event) => void statements.push(event.query.sql),
	});

	await migration.up(db);

	return statements.map((statement) => `${statement}\n;\n`).join("");
}

export async function createTestDatabase(migrations: MigrationSet[] = []): Promise<TestDatabase> {
	const env = parseEnv(bootstrapEnvSchema, { ...LOCAL_ENV, ...process.env });
	const name = `test_${randomBytes(6).toString("hex")}`;
	const inTestDatabase = (url: string) => Object.assign(new URL(url), { pathname: `/${name}` }).href;

	const admin = createDatabase(env.DATABASE_ADMIN_URL);

	await sql`CREATE DATABASE ${sql.id(name)}`.execute(admin);

	const database: TestDatabase = {
		adminUrl: inTestDatabase(env.DATABASE_ADMIN_URL),
		migrationUrl: inTestDatabase(env.DATABASE_MIGRATION_URL),
		appUrl: inTestDatabase(env.DATABASE_URL),
		systemUrl: inTestDatabase(env.DATABASE_SYSTEM_URL),
		async drop() {
			// Postgres waits a few seconds for sessions that are closing. One still open then is a pool a test did not destroy.
			try {
				await sql`DROP DATABASE ${sql.id(name)}`.execute(admin);
			} finally {
				await admin.destroy();
			}
		},
	};

	await admin.transaction().execute(async (trx) => {
		await sql`SELECT pg_advisory_xact_lock(hashtext('saas_bootstrap_roles'))`.execute(trx);

		await bootstrapRoles(database);
	});

	const migrator = createDatabase(database.migrationUrl);

	try {
		await runMigrations(migrator, migrations);
	} finally {
		await migrator.destroy();
	}

	return database;
}

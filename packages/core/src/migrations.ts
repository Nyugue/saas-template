import { setTimeout } from "node:timers/promises";
import { Logger } from "@nestjs/common";
import { type Kysely, sql } from "kysely";
import { DEFAULT_MIGRATION_TABLE, type Migration, Migrator } from "kysely/migration";

export interface SaasMigration extends Pick<Migration, "up"> {
	/**
	 * `false` runs the migration outside a transaction, which `CREATE INDEX CONCURRENTLY` needs. One that fails
	 * is not rolled back and runs again from its start, so it must do one thing, and be safe to repeat.
	 */
	transaction?: false;
}

export type MigrationSet = Record<string, SaasMigration>;

const logger = new Logger("Migrations");
const MIGRATION_SCHEMA = "saas_migrations";
const LOCK = 7_220_261_223;
const MIGRATION_NAME = /^\d{14}_[a-z0-9_]+$/;

export async function runMigrations(db: Kysely<unknown>, sets: MigrationSet[]): Promise<string[]> {
	const migrations: MigrationSet = {};

	for (const set of sets) {
		for (const [name, migration] of Object.entries(set)) {
			if (!MIGRATION_NAME.test(name)) {
				throw new Error(`Migration "${name}" must be named <14-digit timestamp>_<package>_<description>`);
			}

			if (name in migrations) {
				throw new Error(`Migration "${name}" is defined twice`);
			}

			migrations[name] = migration;
		}
	}

	const prepared: Record<string, Migration> = Object.fromEntries(
		Object.entries(migrations).map(([name, migration]) => [name, prepare(migration)]),
	);

	return db.connection().execute(async (connection) => {
		const migrator = new Migrator({
			db: connection,
			provider: { getMigrations: async () => prepared },
			// Out of `public`, so the application and system roles get no access to the migration records.
			migrationTableSchema: MIGRATION_SCHEMA,
			// Two branches merge in either order: the older timestamp is not always the first one deployed.
			allowUnorderedMigrations: true,
		});

		await lock(connection);

		try {
			for (const name of await appliedMigrations(connection)) {
				if (!(name in prepared)) {
					logger.warn(`The database has migration "${name}", which this version does not know`);

					prepared[name] = { up: async () => {} };
				}
			}

			const ran: string[] = [];

			for (;;) {
				const next = (await migrator.getMigrations()).find((migration) => !migration.executedAt);

				if (!next) {
					return ran;
				}

				const { error, results = [] } = await migrator.migrateUp({
					disableTransactions: migrations[next.name]?.transaction === false,
				});

				if (error) {
					const failed = results.find((result) => result.status === "Error");
					const reason = error instanceof Error ? error.message : String(error);

					throw new Error(`Migration ${failed ? `"${failed.migrationName}" ` : ""}failed: ${reason}`, { cause: error });
				}

				ran.push(...results.map((result) => result.migrationName));
			}
		} finally {
			await sql`SELECT pg_advisory_unlock(${LOCK})`.execute(connection);
		}
	});
}

async function lock(connection: Kysely<unknown>): Promise<void> {
	for (;;) {
		const { rows } = await sql<{ locked: boolean }>`SELECT pg_try_advisory_lock(${LOCK}) AS locked`.execute(connection);

		if (rows[0]?.locked) {
			return;
		}

		await setTimeout(500);
	}
}

async function appliedMigrations(db: Kysely<unknown>): Promise<string[]> {
	const table = `${MIGRATION_SCHEMA}.${DEFAULT_MIGRATION_TABLE}`;

	const { rows } = await sql<{ exists: boolean }>`SELECT to_regclass(${table}) IS NOT NULL AS exists`.execute(db);

	if (!rows[0]?.exists) {
		return [];
	}

	const applied = await sql<{ name: string }>`SELECT name FROM ${sql.table(table)} ORDER BY name`.execute(db);

	return applied.rows.map((row) => row.name);
}

function prepare({ up, transaction }: SaasMigration): Migration {
	if (transaction === false) {
		return {
			up: async (db) => {
				await sql`SET lock_timeout = 0`.execute(db);

				try {
					await up(db);
				} finally {
					await sql`RESET lock_timeout`.execute(db);
				}

				await refuseInvalidIndexes(db);
			},
		};
	}

	return { up };
}

async function refuseInvalidIndexes(db: Kysely<unknown>): Promise<void> {
	const { rows } = await sql<{ name: string }>`
		SELECT indexrelid::regclass::text AS name FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
		WHERE NOT i.indisvalid AND c.relnamespace = 'public'::regnamespace
	`.execute(db);

	if (rows.length > 0) {
		const names = rows.map((row) => row.name).join(", ");

		throw new Error(`invalid index left by a failed build: ${names}. Drop it, then run the migrations again`);
	}
}

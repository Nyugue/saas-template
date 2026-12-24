import { sql } from "kysely";
import { createDatabase } from "./database.ts";

export interface BootstrapRolesOptions {
	adminUrl: string;
	migrationUrl: string;
	appUrl: string;
	systemUrl: string;
}

function credentials(url: string) {
	const { username, password } = new URL(url);

	const name = decodeURIComponent(username);

	return { name, id: sql.id(name), password: decodeURIComponent(password) };
}

export async function bootstrapRoles(options: BootstrapRolesOptions): Promise<void> {
	const migrator = { ...credentials(options.migrationUrl), bypass: sql`NOBYPASSRLS` };
	const app = { ...credentials(options.appUrl), bypass: sql`NOBYPASSRLS`, statementTimeout: "30s" };
	const system = { ...credentials(options.systemUrl), bypass: sql`BYPASSRLS`, statementTimeout: "5min" };

	const db = createDatabase(options.adminUrl);

	try {
		await db.transaction().execute(async (trx) => {
			for (const role of [migrator, app, system]) {
				const existing = await sql`SELECT 1 FROM pg_roles WHERE rolname = ${role.name}`.execute(trx);
				const verb = existing.rows.length > 0 ? sql`ALTER` : sql`CREATE`;

				await sql`${verb} ROLE ${role.id} WITH LOGIN PASSWORD ${sql.lit(role.password)}
					NOSUPERUSER NOCREATEDB NOCREATEROLE ${role.bypass}`.execute(trx);
			}

			const database = sql.id(
				(await sql<{ name: string }>`SELECT current_database() AS name`.execute(trx)).rows[0]?.name ?? "",
			);

			const users = sql.join([app.id, system.id]);
			const everyone = sql.join([migrator.id, app.id, system.id]);

			// Only these three roles connect, and only the migration role creates anything.
			await sql`REVOKE ALL ON DATABASE ${database} FROM PUBLIC`.execute(trx);
			await sql`GRANT CONNECT ON DATABASE ${database} TO ${everyone}`.execute(trx);
			await sql`GRANT CREATE ON DATABASE ${database} TO ${migrator.id}`.execute(trx);
			await sql`GRANT USAGE, CREATE ON SCHEMA public TO ${migrator.id}`.execute(trx);
			await sql`GRANT USAGE ON SCHEMA public TO ${users}`.execute(trx);

			for (const role of [app, system]) {
				await sql`ALTER ROLE ${role.id} SET statement_timeout = ${sql.lit(role.statementTimeout)}`.execute(trx);
				await sql`ALTER ROLE ${role.id} SET lock_timeout = '10s'`.execute(trx);
				await sql`ALTER ROLE ${role.id} SET idle_in_transaction_session_timeout = '60s'`.execute(trx);
			}

			await sql`ALTER ROLE ${migrator.id} SET lock_timeout = '5s'`.execute(trx);
			await sql`ALTER ROLE ${migrator.id} SET row_security = off`.execute(trx);
		});
	} finally {
		await db.destroy();
	}

	const asMigrator = createDatabase(options.migrationUrl);

	try {
		await asMigrator.transaction().execute(async (trx) => {
			const users = sql.join([app.id, system.id]);
			const defaults = sql`ALTER DEFAULT PRIVILEGES`;

			await sql`${defaults} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${users}`.execute(trx);
			await sql`${defaults} IN SCHEMA public GRANT USAGE ON SEQUENCES TO ${users}`.execute(trx);
			await sql`${defaults} REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`.execute(trx);
			await sql`${defaults} IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO ${users}`.execute(trx);

			const outbox = sql.id("nest_outbox");

			await sql`CREATE SCHEMA IF NOT EXISTS ${outbox}`.execute(trx);
			await sql`GRANT USAGE ON SCHEMA ${outbox} TO ${users}`.execute(trx);
			await sql`${defaults} IN SCHEMA ${outbox} GRANT INSERT ON TABLES TO ${users}`.execute(trx);
			await sql`${defaults} IN SCHEMA ${outbox} GRANT SELECT, UPDATE, DELETE ON TABLES TO ${system.id}`.execute(trx);
			await sql`GRANT INSERT ON ALL TABLES IN SCHEMA ${outbox} TO ${users}`.execute(trx);
			await sql`GRANT SELECT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${outbox} TO ${system.id}`.execute(trx);
		});
	} finally {
		await asMigrator.destroy();
	}
}

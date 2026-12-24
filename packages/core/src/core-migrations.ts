import { PostgresOutboxStore } from "@nestjs/outbox/postgres";
import { sql } from "kysely";
import type { MigrationSet } from "./migrations.ts";

export const coreMigrations: MigrationSet = {
	"20261224100000_core_outbox": {
		up: async (db) => {
			await sql
				.raw(`-- squawk-ignore-file prefer-bigint-over-int\n${PostgresOutboxStore.migrationSql({ to: 1 })}`)
				.execute(db);
		},
	},
};

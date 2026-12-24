import { Logger } from "@nestjs/common";
import { Kysely, PostgresDialect } from "kysely";
import pg from "pg";

const logger = new Logger("Database");

export function createDatabase<Tables = unknown>(connectionString: string, poolSize = 10): Kysely<Tables> {
	const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 10_000, max: poolSize });

	pool.on("error", (error) => logger.error(`An idle database connection failed: ${error.message}`));

	return new Kysely<Tables>({ dialect: new PostgresDialect({ pool }) });
}

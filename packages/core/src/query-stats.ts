import { sql } from "kysely";
import { createDatabase } from "./database.ts";

export async function enableQueryStats(adminUrl: string): Promise<void> {
	const db = createDatabase(adminUrl);

	try {
		await sql`CREATE EXTENSION IF NOT EXISTS pg_stat_statements`.execute(db);
	} finally {
		await db.destroy();
	}
}

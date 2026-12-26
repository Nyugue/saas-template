import { generate, PostgresDialect } from "kysely-codegen";
import { createDatabase } from "./database.ts";
import type { MigrationSet } from "./migrations.ts";
import { createTestDatabase } from "./testing.ts";

export async function generateTables(options: {
	migrations: MigrationSet[];
	includePattern: string;
	columns: Record<string, string>;
	outFile?: string;
}) {
	const types = Object.values(options.columns).flatMap((type) => type.split(" | "));
	const database = await createTestDatabase(options.migrations);
	const db = createDatabase(database.migrationUrl);

	try {
		await generate({
			db,
			dialect: new PostgresDialect(),
			includePattern: options.includePattern,
			customImports: Object.fromEntries(
				types.filter((type) => type !== "null").map((type) => [type, "@saas/contracts"]),
			),
			overrides: { columns: options.columns },
			outFile: options.outFile ?? "src/tables.generated.ts",
		});
	} finally {
		await db.destroy();
		await database.drop();
	}
}

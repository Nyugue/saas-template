import { createDatabase } from "@saas/core";
import { createTestDatabase } from "@saas/core/testing";
import { generate, PostgresDialect } from "kysely-codegen";
import { identityMigrations } from "./migrations/index.ts";
import type { IdentityTables } from "./tables.ts";

type Column = {
	[Table in keyof IdentityTables]: `${Table}.${keyof IdentityTables[Table] & string}`;
}[keyof IdentityTables];

const columns = {
	"identity_invitations.role": "InvitedRole",
	"identity_memberships.role": "Role",
} satisfies Partial<Record<Column, string>>;

const customImports = { InvitedRole: "@saas/contracts", Role: "@saas/contracts" };

const database = await createTestDatabase([identityMigrations]);

const db = createDatabase(database.migrationUrl);

try {
	await generate({
		db,
		dialect: new PostgresDialect(),
		includePattern: "identity_*",
		customImports,
		overrides: { columns },
		outFile: "src/tables.generated.ts",
	});
} finally {
	await db.destroy();
	await database.drop();
}

import { createDatabase } from "@saas/core";
import { createTestDatabase } from "@saas/core/testing";
import { generate, PostgresDialect } from "kysely-codegen";
import { identityMigrations } from "./migrations/index.ts";
import type { IdentityTables } from "./tables.ts";

type Column = {
	[Table in keyof IdentityTables]: `${Table}.${keyof IdentityTables[Table] & string}`;
}[keyof IdentityTables];

const columns = {
	"identity_invitations.id": "InvitationId",
	"identity_invitations.invited_by": "UserId",
	"identity_invitations.role": "InvitedRole",
	"identity_invitations.tenant_id": "OrganizationId",
	"identity_memberships.role": "Role",
	"identity_memberships.tenant_id": "OrganizationId",
	"identity_memberships.user_id": "UserId",
	"identity_organizations.id": "OrganizationId",
	"identity_users.id": "UserId",
} satisfies Partial<Record<Column, string>>;

const customImports = Object.fromEntries(Object.values(columns).map((type) => [type, "@saas/contracts"]));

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

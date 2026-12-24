import { createDatabase } from "@saas/core";
import { createTestDatabase, findSchemaViolations } from "@saas/core/testing";
import { expect, test } from "vitest";
import { migrations } from "./migrations.ts";

test("the migrated database follows the tenancy rules", async () => {
	const database = await createTestDatabase(migrations);
	const db = createDatabase(database.migrationUrl);

	try {
		const violations = await findSchemaViolations(db, {
			appRole: new URL(database.appUrl).username,
			sharedTables: ["identity_users"],
			ownRowPolicies: ["identity_memberships.own"],
		});

		expect(violations).toEqual([]);
	} finally {
		await db.destroy();
		await database.drop();
	}
});

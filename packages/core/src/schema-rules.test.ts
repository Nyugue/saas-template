import { type Kysely, sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createDatabase } from "./database.ts";
import { findSchemaViolations } from "./schema-rules.ts";
import { createTestDatabase, type TestDatabase } from "./testing.ts";

let database: TestDatabase;
let db: Kysely<unknown>;

const POLICY = sql`USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::uuid))`;

beforeAll(async () => {
	database = await createTestDatabase([
		{
			"20260101000000_test_schema": {
				up: async (trx) => {
					for (const statement of [
						// Follows every rule.
						sql`CREATE TABLE good_projects (tenant_id uuid NOT NULL, id uuid NOT NULL, slug text, PRIMARY KEY (tenant_id, id), UNIQUE (tenant_id, slug))`,
						sql`ALTER TABLE good_projects ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`,
						sql`CREATE POLICY tenant ON good_projects ${POLICY}`,
						sql`CREATE TABLE good_tasks (tenant_id uuid NOT NULL, id uuid NOT NULL, project_id uuid NOT NULL, PRIMARY KEY (tenant_id, id),
							FOREIGN KEY (tenant_id, project_id) REFERENCES good_projects)`,
						sql`ALTER TABLE good_tasks ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`,
						sql`CREATE POLICY tenant ON good_tasks ${POLICY}`,
						sql`CREATE VIEW good_view WITH (security_invoker = true) AS SELECT * FROM good_projects`,
						sql`CREATE TABLE shared_plans (id uuid PRIMARY KEY)`,
						// Breaks one rule each.
						sql`CREATE TABLE bad_open (id uuid PRIMARY KEY)`,
						sql`CREATE TABLE bad_unforced (tenant_id uuid NOT NULL, id uuid, PRIMARY KEY (tenant_id, id))`,
						sql`ALTER TABLE bad_unforced ENABLE ROW LEVEL SECURITY`,
						sql`CREATE POLICY tenant ON bad_unforced ${POLICY}`,
						sql`CREATE TABLE bad_keys (tenant_id uuid, id uuid PRIMARY KEY, parent_id uuid REFERENCES bad_keys (id), slug text UNIQUE)`,
						sql`ALTER TABLE bad_keys ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`,
						sql`CREATE POLICY tenant ON bad_keys ${POLICY}`,
						sql`CREATE TABLE bad_policy (tenant_id uuid NOT NULL, id uuid NOT NULL, PRIMARY KEY (tenant_id, id))`,
						sql`ALTER TABLE bad_policy ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`,
						sql`CREATE POLICY tenant ON bad_policy ${POLICY}`,
						sql`CREATE POLICY readable ON bad_policy FOR SELECT USING (true)`,
						sql`CREATE VIEW bad_view AS SELECT * FROM good_projects`,
						sql`CREATE MATERIALIZED VIEW bad_copy AS SELECT * FROM shared_plans`,
						sql`CREATE FUNCTION bad_function() RETURNS int LANGUAGE sql SECURITY DEFINER AS 'SELECT 1'`,
					]) {
						await statement.execute(trx);
					}
				},
			},
		},
	]);
	db = createDatabase(database.migrationUrl);
});

afterAll(async () => {
	await db.destroy();
	await database.drop();
});

test("names every table, key, view and function that breaks a tenancy rule, and nothing else", async () => {
	const violations = await findSchemaViolations(db, { appRole: "app", sharedTables: ["shared_plans"] });

	expect(violations).toEqual([
		"bad_copy: a materialized view has no row-level security, so the application role must not read it",
		"bad_function: a SECURITY DEFINER function runs with its owner's rights",
		"bad_keys: foreign key bad_keys_parent_id_fkey must include tenant_id, or it can point at another tenant's row",
		"bad_keys: needs an index that starts with tenant_id, which its policy filters on",
		"bad_keys: tenant_id must be NOT NULL",
		"bad_keys: unique index bad_keys_slug_key must include tenant_id, or it reveals another tenant's values",
		"bad_open: the application role reaches it without row-level security, enabled and forced, and a policy",
		"bad_policy: policy readable must compare tenant_id with the app.tenant_id setting",
		"bad_unforced: the application role reaches it without row-level security, enabled and forced, and a policy",
		"bad_view: a view must be security_invoker, or it reads with its owner's rights",
	]);
});

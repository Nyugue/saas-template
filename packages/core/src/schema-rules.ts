import { type Kysely, sql } from "kysely";

export async function findSchemaViolations(
	db: Kysely<unknown>,
	options: {
		appRole: string;
		sharedTables: string[];
		ownRowPolicies?: string[];
	},
): Promise<string[]> {
	const tenantTable = (relation: string) => sql`EXISTS (
		SELECT 1 FROM pg_attribute a
		WHERE a.attrelid = ${sql.ref(relation)} AND a.attname = 'tenant_id' AND NOT a.attisdropped
	)`;

	const inPublic = sql`c.relnamespace = 'public'::regnamespace`;

	const { rows } = await sql<{ violation: string }>`
		SELECT format('%s: the application role reaches it without row-level security, enabled and forced, and a policy', c.relname) AS violation
		FROM pg_class c
		WHERE ${inPublic} AND c.relkind IN ('r', 'p')
			AND has_table_privilege(${options.appRole}, c.oid, 'SELECT, INSERT, UPDATE, DELETE')
			AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity
				OR NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))
			AND (c.relname <> ALL (${options.sharedTables}::text[]) OR ${tenantTable("c.oid")})

		UNION ALL
		-- Permissive policies add up: one that does not look at the tenant opens the table to all of them.
		SELECT format('%s: policy %s must compare tenant_id with the app.tenant_id setting', p.polrelid::regclass, p.polname)
		FROM pg_policy p
		WHERE ${tenantTable("p.polrelid")}
			AND NOT (p.polrelid::regclass || '.' || p.polname = ANY (${options.ownRowPolicies ?? []}::text[])
				AND p.polcmd = 'r' AND pg_get_expr(p.polqual, p.polrelid) LIKE '%app.user_id%')
			AND (pg_get_expr(p.polqual, p.polrelid) NOT LIKE '%app.tenant_id%'
				OR pg_get_expr(p.polwithcheck, p.polrelid) NOT LIKE '%app.tenant_id%')

		UNION ALL
		SELECT format('%s: tenant_id must be NOT NULL', c.relname)
		FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
		WHERE ${inPublic} AND c.relkind IN ('r', 'p') AND a.attname = 'tenant_id' AND NOT a.attisdropped AND NOT a.attnotnull

		UNION ALL
		-- Constraints are checked without row-level security: one that leaves tenant_id out reaches across tenants.
		SELECT format('%s: foreign key %s must include tenant_id, or it can point at another tenant''s row', con.conrelid::regclass, con.conname)
		FROM pg_constraint con
		WHERE con.contype = 'f' AND ${tenantTable("con.conrelid")} AND ${tenantTable("con.confrelid")}
			AND NOT EXISTS (
				SELECT 1 FROM unnest(con.conkey) k JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k
				WHERE a.attname = 'tenant_id'
			)

		UNION ALL
		SELECT format('%s: unique index %s must include tenant_id, or it reveals another tenant''s values', i.indrelid::regclass, i.indexrelid::regclass)
		FROM pg_index i
		WHERE i.indisunique AND NOT i.indisprimary AND ${tenantTable("i.indrelid")}
			AND NOT EXISTS (
				SELECT 1 FROM unnest(i.indkey::int2[]) k JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k
				WHERE a.attname = 'tenant_id'
			)

		UNION ALL
		SELECT format('%s: needs an index that starts with tenant_id, which its policy filters on', c.relname)
		FROM pg_class c
		WHERE ${inPublic} AND c.relkind IN ('r', 'p') AND ${tenantTable("c.oid")}
			AND NOT EXISTS (
				SELECT 1 FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
				WHERE i.indrelid = c.oid AND i.indisvalid AND a.attname = 'tenant_id'
			)

		UNION ALL
		SELECT format('%s: a view must be security_invoker, or it reads with its owner''s rights', c.relname)
		FROM pg_class c
		WHERE ${inPublic} AND c.relkind = 'v' AND NOT coalesce(c.reloptions, '{}') @> '{security_invoker=true}'

		UNION ALL
		SELECT format('%s: a materialized view has no row-level security, so the application role must not read it', c.relname)
		FROM pg_class c
		WHERE ${inPublic} AND c.relkind = 'm' AND has_table_privilege(${options.appRole}, c.oid, 'SELECT')

		UNION ALL
		SELECT format('%s: a SECURITY DEFINER function runs with its owner''s rights', p.proname)
		FROM pg_proc p
		WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef

		ORDER BY 1
	`.execute(db);

	return rows.map((row) => row.violation);
}

import type { MigrationSet } from "@saas/core";
import { sql } from "kysely";

export const auditMigrations: MigrationSet = {
	"20261225210000_audit_entries": {
		up: async (db) => {
			const tenant = sql`(SELECT nullif(current_setting('app.tenant_id', true), '')::uuid)`;

			await sql`
				CREATE TABLE audit_entries (
					id uuid PRIMARY KEY,
					tenant_id uuid NOT NULL,
					actor_id uuid,
					action text NOT NULL,
					subject text NOT NULL,
					subject_id text,
					label text,
					changes jsonb NOT NULL DEFAULT '[]',
					created_at timestamptz NOT NULL DEFAULT now()
				)
			`.execute(db);

			await sql`CREATE INDEX audit_entries_tenant_id ON audit_entries (tenant_id, id)`.execute(db);
			await sql`ALTER TABLE audit_entries ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);

			await sql`CREATE POLICY tenant_read ON audit_entries FOR SELECT USING (tenant_id = ${tenant})`.execute(db);
			await sql`CREATE POLICY tenant_append ON audit_entries FOR INSERT WITH CHECK (tenant_id = ${tenant})`.execute(db);
		},
	},
};

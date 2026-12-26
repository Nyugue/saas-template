import type { MigrationSet } from "@saas/core";
import { sql } from "kysely";

export const crmMigrations: MigrationSet = {
	"20261225211000_crm_deals": {
		up: async (db) => {
			await sql`
				CREATE TABLE crm_deals (
					id uuid PRIMARY KEY,
					tenant_id uuid NOT NULL REFERENCES identity_organizations (id),
					name text NOT NULL,
					-- Cents, read as a JavaScript number.
					-- squawk-ignore prefer-bigint-over-int
					amount integer NOT NULL,
					stage text NOT NULL,
					owner_id uuid,
					created_at timestamptz NOT NULL DEFAULT now(),
					updated_at timestamptz NOT NULL DEFAULT now(),
					FOREIGN KEY (tenant_id, owner_id) REFERENCES identity_memberships (tenant_id, user_id)
						ON DELETE SET NULL (owner_id)
				)
			`.execute(db);

			await sql`CREATE INDEX crm_deals_tenant_id ON crm_deals (tenant_id, id)`.execute(db);
			await sql`ALTER TABLE crm_deals ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);

			await sql`
				CREATE POLICY tenant ON crm_deals
				USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::uuid))
			`.execute(db);
		},
	},
};

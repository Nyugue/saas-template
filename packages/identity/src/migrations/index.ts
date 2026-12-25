import type { MigrationSet } from "@saas/core";
import { sql } from "kysely";

export const identityMigrations: MigrationSet = {
	"20261222170000_identity_users": {
		up: async (db) => {
			await sql`
				CREATE TABLE identity_users (
					id uuid PRIMARY KEY,
					provider_subject text NOT NULL UNIQUE,
					email text NOT NULL,
					name text,
					created_at timestamptz NOT NULL DEFAULT now(),
					updated_at timestamptz NOT NULL DEFAULT now()
				)
			`.execute(db);
		},
	},
	"20261223150000_identity_organizations": {
		up: async (db) => {
			const tenant = sql`(SELECT nullif(current_setting('app.tenant_id', true), '')::uuid)`;
			const user = sql`(SELECT nullif(current_setting('app.user_id', true), '')::uuid)`;

			await sql`
				CREATE TABLE identity_organizations (
					id uuid PRIMARY KEY,
					name text NOT NULL,
					created_at timestamptz NOT NULL DEFAULT now(),
					updated_at timestamptz NOT NULL DEFAULT now()
				)
			`.execute(db);

			await sql`
				CREATE TABLE identity_memberships (
					tenant_id uuid NOT NULL REFERENCES identity_organizations (id),
					user_id uuid NOT NULL REFERENCES identity_users (id),
					role text NOT NULL,
					created_at timestamptz NOT NULL DEFAULT now(),
					PRIMARY KEY (tenant_id, user_id)
				)
			`.execute(db);

			await sql`CREATE INDEX identity_memberships_user_id ON identity_memberships (user_id)`.execute(db);

			await sql`ALTER TABLE identity_organizations ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);
			await sql`ALTER TABLE identity_memberships ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);

			await sql`CREATE POLICY tenant ON identity_organizations USING (id = ${tenant})`.execute(db);
			await sql`CREATE POLICY tenant ON identity_memberships USING (tenant_id = ${tenant})`.execute(db);

			await sql`CREATE POLICY own ON identity_memberships FOR SELECT USING (user_id = ${user})`.execute(db);
			await sql`
				CREATE POLICY own ON identity_organizations FOR SELECT
				USING (id IN (SELECT tenant_id FROM identity_memberships WHERE user_id = ${user}))
			`.execute(db);
		},
	},
	"20261224140000_identity_invitations": {
		up: async (db) => {
			await sql`
				CREATE TABLE identity_invitations (
					id uuid PRIMARY KEY,
					tenant_id uuid NOT NULL REFERENCES identity_organizations (id),
					email text NOT NULL,
					role text NOT NULL,
					token_hash text,
					invited_by uuid NOT NULL REFERENCES identity_users (id),
					expires_at timestamptz NOT NULL,
					created_at timestamptz NOT NULL DEFAULT now(),
					UNIQUE (tenant_id, email)
				)
			`.execute(db);

			await sql`ALTER TABLE identity_invitations ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);

			await sql`
				CREATE POLICY tenant ON identity_invitations
				USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::uuid))
			`.execute(db);
		},
	},
	"20261224230000_identity_platform_admins": {
		up: async (db) => {
			await sql`
				CREATE TABLE identity_platform_admins (
					email text PRIMARY KEY,
					provider_subject text,
					created_at timestamptz NOT NULL DEFAULT now()
				)
			`.execute(db);

			await sql`ALTER TABLE identity_platform_admins ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY`.execute(db);

			await sql`CREATE POLICY system_only ON identity_platform_admins USING (false)`.execute(db);
		},
	},
};

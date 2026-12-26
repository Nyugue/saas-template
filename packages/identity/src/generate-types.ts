import { generateTables } from "@saas/core/codegen";
import { identityMigrations } from "./migrations/index.ts";
import type { IdentityTables } from "./tables.ts";

type Column = {
	[Table in keyof IdentityTables]: `${Table}.${keyof IdentityTables[Table] & string}`;
}[keyof IdentityTables];

await generateTables({
	migrations: [identityMigrations],
	includePattern: "identity_*",
	columns: {
		"identity_invitations.id": "InvitationId",
		"identity_invitations.invited_by": "UserId",
		"identity_invitations.role": "InvitedRole",
		"identity_invitations.tenant_id": "OrganizationId",
		"identity_memberships.role": "Role",
		"identity_memberships.tenant_id": "OrganizationId",
		"identity_memberships.user_id": "UserId",
		"identity_organizations.id": "OrganizationId",
		"identity_users.id": "UserId",
	} satisfies Partial<Record<Column, string>>,
});

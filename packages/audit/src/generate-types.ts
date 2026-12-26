import { generateTables } from "@saas/core/codegen";
import { auditMigrations } from "./migrations/index.ts";

await generateTables({
	migrations: [auditMigrations],
	includePattern: "audit_*",
	columns: {
		"audit_entries.id": "AuditEntryId",
		"audit_entries.tenant_id": "OrganizationId",
		"audit_entries.actor_id": "UserId | null",
	},
});

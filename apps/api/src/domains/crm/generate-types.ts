import { generateTables } from "@saas/core/codegen";
import { identityMigrations } from "@saas/identity";
import { crmMigrations } from "./migrations/index.ts";

await generateTables({
	migrations: [identityMigrations, crmMigrations],
	includePattern: "crm_*",
	columns: {
		"crm_deals.id": "DealId",
		"crm_deals.tenant_id": "OrganizationId",
		"crm_deals.owner_id": "UserId | null",
		"crm_deals.stage": "DealStage",
	},
	outFile: "src/features/crm/tables.generated.ts",
});

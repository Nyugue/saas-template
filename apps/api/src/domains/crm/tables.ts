import type { IdentityTables } from "@saas/identity";
import type { DB } from "./tables.generated.ts";

export type CrmTables = DB & IdentityTables;

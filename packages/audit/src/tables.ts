import type { UserId } from "@saas/contracts";
import type { DB } from "./tables.generated.ts";

export interface AuditTables extends DB {
	identity_users: { id: UserId; name: string | null; email: string };
}

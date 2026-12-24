import type { MigrationSet } from "@saas/core";
import { identityMigrations } from "@saas/identity";

export const migrations: MigrationSet[] = [identityMigrations];

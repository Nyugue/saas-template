import { coreMigrations, type MigrationSet } from "@saas/core";
import { identityMigrations } from "@saas/identity";

export const migrations: MigrationSet[] = [coreMigrations, identityMigrations];

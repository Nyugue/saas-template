import { auditMigrations } from "@saas/audit";
import { coreMigrations, type MigrationSet } from "@saas/core";
import { identityMigrations } from "@saas/identity";
import { crmMigrations } from "./domains/crm/index.ts";

export const migrations: MigrationSet[] = [coreMigrations, identityMigrations, auditMigrations, crmMigrations];

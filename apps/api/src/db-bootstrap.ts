import { bootstrapEnvSchema, bootstrapRoles, enableQueryStats, parseEnv } from "@saas/core";

const env = parseEnv(bootstrapEnvSchema);

await bootstrapRoles({
	adminUrl: env.DATABASE_ADMIN_URL,
	migrationUrl: env.DATABASE_MIGRATION_URL,
	appUrl: env.DATABASE_URL,
	systemUrl: env.DATABASE_SYSTEM_URL,
});

console.log("Database roles are ready.");

try {
	await enableQueryStats(env.DATABASE_ADMIN_URL);

	console.log("Query statistics are ready.");
} catch (error) {
	console.warn("Query statistics are unavailable:", error instanceof Error ? error.message : error);
}

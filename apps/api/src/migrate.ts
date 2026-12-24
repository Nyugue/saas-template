import { Logger } from "@nestjs/common";
import { createDatabase, migrationEnvSchema, parseEnv, runMigrations } from "@saas/core";
import { NativeLogger, PinoLogger } from "nestjs-pino";
import { loggerParams } from "./logger.ts";
import { migrations } from "./migrations.ts";

const logger = new NativeLogger(new PinoLogger(loggerParams), loggerParams);
Logger.overrideLogger(logger);

const db = createDatabase(parseEnv(migrationEnvSchema).DATABASE_MIGRATION_URL);

try {
	const ran = await runMigrations(db, migrations);

	logger.log(ran.length > 0 ? `Migrated: ${ran.join(", ")}` : "Nothing to migrate", "Migrations");
} finally {
	await db.destroy();
}

import { z } from "zod";

export function parseEnv<Schema extends z.ZodType>(
	schema: Schema,
	env: Record<string, string | undefined> = process.env,
): z.output<Schema> {
	const result = schema.safeParse(env);

	if (!result.success) {
		throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
	}

	return result.data;
}

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

export const databaseEnvSchema = z.object({
	DATABASE_URL: postgresUrl,
	DATABASE_SYSTEM_URL: postgresUrl,
	DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(10),
});

export const migrationEnvSchema = z.object({
	DATABASE_MIGRATION_URL: postgresUrl,
});

export const bootstrapEnvSchema = databaseEnvSchema.extend(migrationEnvSchema.shape).extend({
	DATABASE_ADMIN_URL: postgresUrl,
});

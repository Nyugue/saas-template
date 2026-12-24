import { databaseEnvSchema, parseEnv } from "@saas/core";
import { SupabaseIdentityProvider, supabaseEnvSchema } from "@saas/identity";
import { z } from "zod";
import { createApp } from "./app.ts";
import { watchEventLoop } from "./event-loop-watchdog.ts";

const env = parseEnv(
	databaseEnvSchema.extend(supabaseEnvSchema.shape).extend({
		PORT: z.coerce.number().int().default(3000),
		WEB_ROOT: z.string().min(1).optional(),
	}),
);

const app = await createApp({
	database: { appUrl: env.DATABASE_URL, systemUrl: env.DATABASE_SYSTEM_URL, poolSize: env.DATABASE_POOL_SIZE },
	identityProvider: new SupabaseIdentityProvider(env.SUPABASE_URL),
	publicConfig: { supabaseUrl: env.SUPABASE_URL, supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY },
	webRoot: env.WEB_ROOT,
});

app.enableShutdownHooks();

await app.listen(env.PORT);

watchEventLoop();

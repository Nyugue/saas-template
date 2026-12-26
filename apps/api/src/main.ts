import { SmtpTransport } from "@nestjs/mail";
import { databaseEnvSchema, parseEnv } from "@saas/core";
import { SupabaseIdentityProvider, supabaseEnvSchema } from "@saas/identity";
import { z } from "zod";
import { createApp } from "./app.ts";
import { watchEventLoop } from "./event-loop-watchdog.ts";

const env = parseEnv(
	databaseEnvSchema.extend(supabaseEnvSchema.shape).extend({
		PORT: z.coerce.number().int().default(3000),
		SENTRY_BROWSER_DSN: z.url().optional(),
		WEB_ROOT: z.string().min(1).optional(),
		ADMIN_ROOT: z.string().min(1).optional(),
		SMTP_URL: z.url({ protocol: /^smtps?$/ }),
		SMTP_STARTTLS: z.enum(["required", "opportunistic", "never"]).optional(),
		MAIL_FROM: z.string().min(1),
		WEB_URL: z.url(),
	}),
);

const app = await createApp({
	database: { appUrl: env.DATABASE_URL, systemUrl: env.DATABASE_SYSTEM_URL, poolSize: env.DATABASE_POOL_SIZE },
	identityProvider: new SupabaseIdentityProvider(env.SUPABASE_URL),
	mail: {
		transport: new SmtpTransport({ url: env.SMTP_URL, ...(env.SMTP_STARTTLS && { startTls: env.SMTP_STARTTLS }) }),
		from: env.MAIL_FROM,
	},
	publicConfig: {
		supabaseUrl: env.SUPABASE_URL,
		supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY,
		sentryDsn: env.SENTRY_BROWSER_DSN,
	},
	webRoot: env.WEB_ROOT,
	adminRoot: env.ADMIN_ROOT,
	webUrl: env.WEB_URL,
});

app.enableShutdownHooks();

await app.listen(env.PORT);

watchEventLoop();

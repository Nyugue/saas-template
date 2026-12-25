import { z } from "zod";
import { userIdSchema } from "./id.ts";

export const userSchema = z.object({
	id: userIdSchema,
	email: z.email(),
	name: z.string().nullable(),
});
export type User = z.infer<typeof userSchema>;

export const updateProfileSchema = z.strictObject({
	name: z.string().trim().min(1).max(100),
});

export const publicConfigSchema = z.object({
	supabaseUrl: z.url(),
	supabasePublishableKey: z.string(),
	sentryDsn: z.url().optional(),
});
export type PublicConfig = z.infer<typeof publicConfigSchema>;

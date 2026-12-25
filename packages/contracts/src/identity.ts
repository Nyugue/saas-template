import { z } from "zod";

export const userSchema = z.object({
	id: z.uuid(),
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
});
export type PublicConfig = z.infer<typeof publicConfigSchema>;

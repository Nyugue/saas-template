import { z } from "zod";
import { userIdSchema } from "./id.ts";
import { roleSchema } from "./organization.ts";

export const memberSchema = z.object({
	id: userIdSchema,
	email: z.email(),
	name: z.string().nullable(),
	role: roleSchema,
});
export type Member = z.infer<typeof memberSchema>;

export const memberListSchema = z.object({ data: z.array(memberSchema) });

export const updateMemberSchema = z.strictObject({ role: roleSchema });

import { z } from "zod";

const roleSchema = z.enum(["owner", "admin", "member"]);
export type Role = z.infer<typeof roleSchema>;

export const organizationSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	role: roleSchema,
});

export const organizationListSchema = z.object({ data: z.array(organizationSchema) });

export const createOrganizationSchema = z.strictObject({
	name: z.string().trim().min(1).max(100),
});

import { z } from "zod";
import { organizationIdSchema } from "./id.ts";

export const roleSchema = z.enum(["owner", "admin", "member"]);
export type Role = z.infer<typeof roleSchema>;

export const organizationSchema = z.object({
	id: organizationIdSchema,
	name: z.string(),
	role: roleSchema,
});
export type Organization = z.infer<typeof organizationSchema>;

export const organizationListSchema = z.object({ data: z.array(organizationSchema) });

export const createOrganizationSchema = z.strictObject({
	name: z.string().trim().min(1).max(100),
});
export type CreateOrganization = z.infer<typeof createOrganizationSchema>;

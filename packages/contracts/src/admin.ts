import { z } from "zod";
import { organizationIdSchema, userIdSchema } from "./id.ts";
import { userSchema } from "./identity.ts";
import { dateTimeSchema, listOf, page } from "./list.ts";
import { roleSchema } from "./organization.ts";

export const adminUserSchema = userSchema.extend({
	isPlatformAdmin: z.boolean(),
	createdAt: dateTimeSchema,
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminOrganizationSchema = z.object({
	id: organizationIdSchema,
	name: z.string(),
	memberCount: z.int(),
	createdAt: dateTimeSchema,
});
export type AdminOrganization = z.infer<typeof adminOrganizationSchema>;

export const adminMembershipSchema = z.object({
	id: z.string(),
	userId: userIdSchema,
	organizationId: organizationIdSchema,
	role: roleSchema,
	createdAt: dateTimeSchema,
});
export type AdminMembership = z.infer<typeof adminMembershipSchema>;

export const adminUserListSchema = listOf(adminUserSchema);
export const adminOrganizationListSchema = listOf(adminOrganizationSchema);
export const adminMembershipListSchema = listOf(adminMembershipSchema);

export const adminUserBatchSchema = z.object({ data: z.array(adminUserSchema) });
export const adminOrganizationBatchSchema = z.object({ data: z.array(adminOrganizationSchema) });

const batchOf = <Id extends z.ZodType>(id: Id) =>
	z.strictObject({ ids: z.union([id.transform((id) => [id]), z.array(id).min(1).max(200)]) });

export const adminUserBatchQuerySchema = batchOf(userIdSchema);
export const adminOrganizationBatchQuerySchema = batchOf(organizationIdSchema);

export const adminUserQuerySchema = z.strictObject({
	...page,
	sort: z.enum(["createdAt", "email", "name"]).default("createdAt"),
	q: z.string().max(200).optional(),
});
export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;

export const adminOrganizationQuerySchema = z.strictObject({
	...page,
	sort: z.enum(["createdAt", "name", "memberCount"]).default("createdAt"),
	q: z.string().max(200).optional(),
});
export type AdminOrganizationQuery = z.infer<typeof adminOrganizationQuerySchema>;

export const adminMembershipQuerySchema = z.strictObject({
	...page,
	sort: z.enum(["createdAt", "role"]).default("createdAt"),
	userId: userIdSchema.optional(),
	organizationId: organizationIdSchema.optional(),
});
export type AdminMembershipQuery = z.infer<typeof adminMembershipQuerySchema>;

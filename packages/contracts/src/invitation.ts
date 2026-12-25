import { z } from "zod";
import { invitationIdSchema, organizationIdSchema } from "./id.ts";
import { roleSchema } from "./organization.ts";

const invitedRoleSchema = roleSchema.exclude(["owner"]);
export type InvitedRole = z.infer<typeof invitedRoleSchema>;

export const invitationSchema = z.object({
	id: invitationIdSchema,
	email: z.email(),
	role: invitedRoleSchema,
});

export const invitationListSchema = z.object({ data: z.array(invitationSchema) });

export const createInvitationsSchema = z.strictObject({
	emails: z.array(z.email().max(254).toLowerCase()).min(1).max(50),
	role: invitedRoleSchema,
});
export type CreateInvitations = z.infer<typeof createInvitationsSchema>;

export const invitationLinkSchema = z.strictObject({
	organizationId: organizationIdSchema,
	token: z.string().min(1).max(100),
});
export type InvitationLink = z.infer<typeof invitationLinkSchema>;

export const receivedInvitationSchema = z.object({
	organizationName: z.string(),
	inviterName: z.string().nullable(),
	inviterEmail: z.email(),
	email: z.email(),
	role: invitedRoleSchema,
	expired: z.boolean(),
});

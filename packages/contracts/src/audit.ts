import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability";
import { z } from "zod";
import { idSchema, userIdSchema } from "./id.ts";
import { dateTimeSchema, listOf, page } from "./list.ts";
import type { Actor } from "./member.ts";

export const auditEntryIdSchema = idSchema("aud", "an audit entry");
export type AuditEntryId = z.infer<typeof auditEntryIdSchema>;

export const auditChangeSchema = z.object({ field: z.string(), before: z.unknown(), after: z.unknown() });
export type AuditChange = z.infer<typeof auditChangeSchema>;

export const auditEntrySchema = z.object({
	id: auditEntryIdSchema,
	createdAt: dateTimeSchema,
	actor: z.object({ id: userIdSchema, name: z.string().nullable(), email: z.email() }).nullable(),
	action: z.string(),
	subject: z.string(),
	subjectId: z.string().nullable(),
	label: z.string().nullable(),
	changes: z.array(auditChangeSchema),
});

export const auditEntryListSchema = listOf(auditEntrySchema);
export type AuditEntryList = z.infer<typeof auditEntryListSchema>;

export const auditEntryQuerySchema = z.strictObject({ page: page.page, perPage: page.perPage });
export type AuditEntryQuery = z.infer<typeof auditEntryQuerySchema>;

export type AuditPermission = ["read", "AuditEntry"];

export function auditRules({ role }: Actor) {
	const { can, rules } = new AbilityBuilder<MongoAbility<AuditPermission>>(createMongoAbility);

	if (role === "owner" || role === "admin") {
		can("read", "AuditEntry");
	}

	return rules;
}

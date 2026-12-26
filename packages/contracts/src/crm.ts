import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";
import { z } from "zod";
import { idSchema, organizationIdSchema, userIdSchema } from "./id.ts";
import { dateTimeSchema, listOf, page } from "./list.ts";
import type { Actor } from "./member.ts";

export const dealIdSchema = idSchema("deal", "a deal");
export type DealId = z.infer<typeof dealIdSchema>;

export const DEAL_CURRENCY = "USD";

export const dealStageSchema = z.enum(["lead", "qualified", "proposal", "won", "lost"]);
export type DealStage = z.infer<typeof dealStageSchema>;

export const createDealSchema = z.strictObject({
	name: z.string().trim().min(1).max(200),
	amount: z.int().min(0).max(2_147_483_647),
	stage: dealStageSchema,
	ownerId: userIdSchema.nullable(),
});
export type CreateDeal = z.infer<typeof createDealSchema>;

export const updateDealSchema = createDealSchema.partial();
export type UpdateDeal = z.infer<typeof updateDealSchema>;

export const dealSchema = z.object({ id: dealIdSchema, ...createDealSchema.shape, createdAt: dateTimeSchema });
export type Deal = z.infer<typeof dealSchema>;

export const dealListSchema = listOf(dealSchema);
export type DealList = z.infer<typeof dealListSchema>;

export const dealQuerySchema = z.strictObject({
	...page,
	sort: z.enum(["createdAt", "name", "amount", "stage"]).default("createdAt"),
	q: z.string().max(200).optional(),
});
export type DealQuery = z.infer<typeof dealQuerySchema>;

export const adminDealSchema = dealSchema.extend({ organizationId: organizationIdSchema });
export type AdminDeal = z.infer<typeof adminDealSchema>;

export const adminDealListSchema = listOf(adminDealSchema);
export type AdminDealList = z.infer<typeof adminDealListSchema>;

export const adminDealQuerySchema = dealQuerySchema.extend({
	organizationId: organizationIdSchema.optional(),
	ownerId: userIdSchema.optional(),
});
export type AdminDealQuery = z.infer<typeof adminDealQuerySchema>;

type DealRecord = Pick<z.input<typeof dealSchema>, "ownerId"> & ForcedSubject<"Deal">;

export type CrmPermission = ["read" | "create" | "update" | "delete", "Deal"] | ["update" | "delete", DealRecord];

export function crmRules({ id, role }: Actor) {
	const { can, cannot, rules } = new AbilityBuilder<MongoAbility<CrmPermission>>(createMongoAbility);

	can(["read", "create", "update", "delete"], "Deal");

	if (role === "member") {
		cannot(["update", "delete"], "Deal", { ownerId: { $ne: id } }).because("Only its owner or an admin can do that");
	}

	return rules;
}

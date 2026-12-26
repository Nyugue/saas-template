import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";
import { z } from "zod";
import { idSchema, organizationIdSchema, userIdSchema } from "./id.ts";
import { dateTimeSchema, listOf, page } from "./list.ts";
import type { Actor } from "./member.ts";

export const companyIdSchema = idSchema("company", "a company");
export type CompanyId = z.infer<typeof companyIdSchema>;

export const createCompanySchema = z.strictObject({
	name: z.string().trim().min(1).max(200),
	website: z
		.url({ protocol: /^https?$/ })
		.max(500)
		.nullable(),
});
export type CreateCompany = z.infer<typeof createCompanySchema>;

export const updateCompanySchema = createCompanySchema.partial();
export type UpdateCompany = z.infer<typeof updateCompanySchema>;

export const companySchema = z.object({ id: companyIdSchema, ...createCompanySchema.shape, createdAt: dateTimeSchema });
export type Company = z.infer<typeof companySchema>;

export const companyListSchema = listOf(companySchema);
export type CompanyList = z.infer<typeof companyListSchema>;

export const companyQuerySchema = z.strictObject({
	...page,
	sort: z.enum(["createdAt", "name"]).default("createdAt"),
	q: z.string().max(200).optional(),
});
export type CompanyQuery = z.infer<typeof companyQuerySchema>;

export const adminCompanySchema = companySchema.extend({ organizationId: organizationIdSchema });
export type AdminCompany = z.infer<typeof adminCompanySchema>;

export const adminCompanyListSchema = listOf(adminCompanySchema);
export type AdminCompanyList = z.infer<typeof adminCompanyListSchema>;

export const adminCompanyQuerySchema = companyQuerySchema.extend({ organizationId: organizationIdSchema.optional() });
export type AdminCompanyQuery = z.infer<typeof adminCompanyQuerySchema>;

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
	companyId: companyIdSchema.nullable(),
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

export type CrmPermission =
	["read" | "create" | "update" | "delete", "Deal" | "Company"] | ["update" | "delete", DealRecord];

export function crmRules({ id, role }: Actor) {
	const { can, cannot, rules } = new AbilityBuilder<MongoAbility<CrmPermission>>(createMongoAbility);

	can(["read", "create"], ["Deal", "Company"]);
	can("update", "Company");

	if (role === "owner" || role === "admin") {
		can(["update", "delete"], "Deal");
		can("delete", "Company");

		return rules;
	}

	can(["update", "delete"], "Deal", { ownerId: id });
	cannot(["update", "delete"], "Deal", { ownerId: { $ne: id } }).because("Only its owner or an admin can do that");
	cannot("delete", "Company").because("Only an admin can delete a company");

	return rules;
}

import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";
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

export type Actor = Pick<z.input<typeof memberSchema>, "id" | "role">;

type MemberRecord = Actor & ForcedSubject<"Member">;

export type IdentityPermission =
	| ["read", "Organization"]
	| ["read" | "update" | "delete", "Member"]
	| ["read" | "create" | "delete", "Invitation"]
	| ["update" | "delete", MemberRecord];

export function identityRules({ id, role }: Actor) {
	const { can, cannot, rules } = new AbilityBuilder<MongoAbility<IdentityPermission>>(createMongoAbility);

	can("read", ["Organization", "Member", "Invitation"]);

	if (role === "member") {
		return rules;
	}

	can(["create", "delete"], "Invitation");
	can(["update", "delete"], "Member");
	cannot(["update", "delete"], "Member", { id }).because("Someone else has to change your own membership");

	if (role === "admin") {
		cannot(["update", "delete"], "Member", { role: "owner" }).because("Only an owner can do that");
	}

	return rules;
}

import { AbilityBuilder, createMongoAbility, type ForcedSubject, type MongoAbility } from "@casl/ability";
import type { z } from "zod";
import type { memberSchema } from "./member.ts";
import type { Role } from "./organization.ts";

export { subject } from "@casl/ability";

type MemberRecord = Pick<z.input<typeof memberSchema>, "id" | "role"> & ForcedSubject<"Member">;

export type Permission =
	["read", "Organization"] | ["read" | "update" | "delete", "Member"] | ["read" | "create" | "delete", "Invitation"];

export type Ability = MongoAbility<Permission | ["update" | "delete", MemberRecord]>;
export type Check = Parameters<Ability["can"]>;

export function abilityFor({ id, role }: { id: string; role: Role }): Ability {
	const { can, cannot, build } = new AbilityBuilder<Ability>(createMongoAbility);

	can("read", ["Organization", "Member", "Invitation"]);

	if (role === "member") {
		return build();
	}

	can(["create", "delete"], "Invitation");
	can(["update", "delete"], "Member");
	cannot(["update", "delete"], "Member", { id }).because("Someone else has to change your own membership");

	if (role === "admin") {
		cannot(["update", "delete"], "Member", { role: "owner" }).because("Only an owner can do that");
	}

	return build();
}

export function refusal(ability: Ability, ...check: Check): string | undefined {
	if (ability.can(...check)) {
		return undefined;
	}

	return ability.relevantRuleFor(...check)?.reason ?? "Your role does not let you do that";
}

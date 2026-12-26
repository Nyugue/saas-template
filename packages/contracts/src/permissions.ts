import { createMongoAbility, type MongoAbility } from "@casl/ability";
import { type AuditPermission, auditRules } from "./audit.ts";
import { type CrmPermission, crmRules } from "./crm.ts";
import { type Actor, type IdentityPermission, identityRules } from "./member.ts";

export { subject } from "@casl/ability";

type Permissions = IdentityPermission | AuditPermission | CrmPermission;

export type Permission = Extract<Permissions, [string, string]>;
export type Ability = MongoAbility<Permissions>;
export type Check = Parameters<Ability["can"]>;

export function abilityFor(actor: Actor): Ability {
	return createMongoAbility<Ability>([...identityRules(actor), ...auditRules(actor), ...crmRules(actor)]);
}

export function refusal(ability: Ability, ...check: Check): string | undefined {
	if (ability.can(...check)) {
		return undefined;
	}

	return ability.relevantRuleFor(...check)?.reason ?? "Your role does not let you do that";
}

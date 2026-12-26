---
title: Permissions
description: Rules by role, written once and read by the API and the web app.
---

A member of an organization is an **owner**, an **admin** or a **member**. What each may do is written once per domain, in its contracts file, with [CASL](https://casl.js.org):

```ts title="packages/contracts/src/crm.ts"
export type CrmPermission =
	| ["read" | "create" | "update" | "delete", "Deal" | "Company"]
	| ["update" | "delete", DealRecord];

export function crmRules({ id, role }: Actor) {
	const { can, cannot, rules } = new AbilityBuilder<
		MongoAbility<CrmPermission>
	>(createMongoAbility);

	can(["read", "create"], ["Deal", "Company"]);
	can("update", "Company");

	if (role === "owner" || role === "admin") {
		can(["update", "delete"], "Deal");
		can("delete", "Company");

		return rules;
	}

	can(["update", "delete"], "Deal", { ownerId: id });

	cannot(["update", "delete"], "Deal", { ownerId: { $ne: id } }).because(
		"Only its owner or an admin can do that",
	);
	cannot("delete", "Company").because(
		"Only an admin can delete a company",
	);

	return rules;
}
```

The type lists which action goes with which subject, so `can("archive", "Deal")` does not compile.

## Rules only grant

What every member may do is granted outright. Anything more is granted to the roles it names. A role you add later then starts with the least, instead of inheriting everything nobody thought to remove.

The `cannot` lines above remove nothing: no `can` grants what they refuse. They are there for their `because`, the sentence a user reads when the answer is no.

## In the API

Every route of an organization declares what it does. A route without `@Can` fails each request, and a test names it:

```ts title="apps/api/src/domains/crm/deals.controller.ts"
@Patch(":dealId")
@Can(["update", "Deal"])
async update(@CurrentAbility() ability: Ability, /* … */) {
```

The check runs before the handler, with the caller's role read from the database for this request.

### Rules that depend on the row

`@Can(["update", "Deal"])` can only tell whether the caller may update *some* deal. When a rule has a condition, such as `{ ownerId: id }`, the handler loads the row and checks it:

```ts title="apps/api/src/domains/crm/deals.controller.ts"
const before = await this.deals.find(organization.id, dealId);

authorize(ability, "update", subject("Deal", before));
```

`authorize` answers 403 with the rule's `because`.

## In the web app

The web app imports the same rules. It asks them before the user clicks, and shows the same sentence the API would send:

```tsx title="apps/web/src/domains/crm/deals.tsx"
const ability = abilityFor({ id: user.id, role });
const deal = subject("Deal", { ownerId });

{
	label: "Delete",
	disabledReason: refusal(ability, "delete", deal),
	run: () => remove.mutateAsync({ params }),
}
```

The disabled button saves the user a refused request. The API still checks every call.

## Platform admins

A platform admin is not an organization's admin. The admin panel belongs to your own team and crosses every organization. Its routes are marked `@PlatformAdminOnly()` and read-only, and answer the accounts named with `pnpm platform-admin add`. To anyone else they answer 404.

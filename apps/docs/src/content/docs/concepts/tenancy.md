---
title: Tenancy
description: How one database keeps organizations apart.
---

Every customer is an **organization**, and all of them share one database. In SQL and in code an organization is the **tenant**: each of its rows carries its id in `tenant_id`.

The danger in that design is a query that forgets its `WHERE`. Here Postgres itself refuses to return another organization's rows, so a forgotten filter returns nothing instead of leaking.

## What a tenant table needs

```sql title="apps/api/src/domains/crm/migrations/index.ts"
CREATE TABLE crm_companies (
	id uuid PRIMARY KEY,
	tenant_id uuid NOT NULL REFERENCES identity_organizations (id),
	name text NOT NULL,
	UNIQUE (tenant_id, id)
);

ALTER TABLE crm_companies
	ENABLE ROW LEVEL SECURITY,
	FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant ON crm_companies
	USING (
		tenant_id = (
			SELECT nullif(current_setting('app.tenant_id', true), '')::uuid
		)
	);
```

- `tenant_id` is the organization that owns the row.
- Row-level security is enabled and **forced**, so it also applies to the role that owns the table.
- The policy compares `tenant_id` with a setting, `app.tenant_id`. While the setting is unset, the policy matches no row.
- `tenant_id` is part of the unique indexes, and of the foreign keys to other tenant tables. A deal can then only point at a company of its own organization:

```sql title="apps/api/src/domains/crm/migrations/index.ts"
FOREIGN KEY (tenant_id, company_id)
	REFERENCES crm_companies (tenant_id, id)
```

You do not have to remember this list. `schema.test.ts` inspects the migrated database and names each table that misses a rule.

## How a request gets its tenant

A route with `:organizationId` in its path runs as that organization:

```ts title="apps/api/src/domains/crm/companies.controller.ts"
@Controller("organizations/:organizationId/companies")
export class CompaniesController {
	@Get()
	@Can(["read", "Company"])
	list(
		@CurrentOrganization() organization: Organization,
		@Query() query: CompanyQueryDto,
	) {
		return this.companies.list(organization.id, query);
	}
}
```

Before the handler runs, an interceptor:

1. reads the caller's membership, and answers 404 if they are not a member;
2. checks the route's `@Can` against their role;
3. sets `app.tenant_id` for the request's transaction.

Membership and role are read from the database on every request. They are never taken from the access token, so removing a member takes effect on their next request.

Services still filter by `tenant_id` in their queries, so Postgres can use the indexes that start with it. Row-level security covers the query that forgets.

## Three database roles

| Role | Used by | Row-level security |
| --- | --- | --- |
| Migration | `pnpm db:migrate`, and the image when it starts | Refuses any query that a policy would filter |
| Application | Every request and every tenant job | Always applies |
| System | The admin panel's routes | Bypassed |

The application role cannot bypass a policy, whatever the code does. The system role can, so its use is deliberate. It has one: the admin panel's routes, marked `@PlatformAdminOnly()`, read every organization's rows in a read-only `systemTransaction`.

`systemTransaction` commits on its own, even when the request around it fails. Treat each new use as a decision to review.

The three are created by the **bootstrap superuser**, whose URL is `DATABASE_ADMIN_URL`. Only `pnpm db:bootstrap` connects with it. The application never reads it.

## Outside a request

A job has no request, so it starts with no tenant and sees no tenant row. It opens one explicitly:

```ts title="apps/api/src/domains/crm/deals.service.ts"
const deal = await this.database.asTenant(organizationId, () =>
	this.db
		.selectFrom("crm_deals")
		.select("name")
		.where("id", "=", dealId)
		.executeTakeFirst(),
);
```

That is why a job's payload always carries the `organizationId`.

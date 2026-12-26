---
title: Audit log
description: Who changed what in an organization, recorded without code in the handler.
---

Every route that changes an organization writes an audit entry by itself. The entry is built from what the route already declares:

```ts title="apps/api/src/domains/crm/companies.controller.ts"
@Delete(":companyId")
@Can(["delete", "Company"])
```

From this an interceptor records the actor, the action (`delete`), the subject (`Company`) and its id, taken from the path or from the response. Routes that only read write nothing.

The entry is written in the request's transaction. A change and its entry are saved together, or neither is.

## What only the handler knows

An id is not much to read a year later. The handler adds a label, and for an update, what changed:

```ts title="apps/api/src/domains/crm/companies.controller.ts"
const before = await this.companies.find(organization.id, companyId);
const company = await this.companies.update(
	organization.id,
	companyId,
	body,
);

this.audit.detail({
	label: company.name,
	changes: changesBetween(
		companySchema.encode(before),
		companySchema.encode(company),
	),
});
```

`changesBetween` compares the two as the API would send them, so the log shows the values a user saw.

## Changes made elsewhere

A change made outside such a route, in a job for instance, has no `@Can` to read. It records its entry itself with `Audit.record`.

## Reading it

Owners and admins find the log in the web app, under **Settings → Audit log**. Entries stay when the user who made them leaves the organization.

---
title: Contracts
description: One schema for the API's validation, its documentation and the web client's types.
---

A body or a response is described once, as a zod schema in `packages/contracts`. Everything else is derived from it.

```ts title="packages/contracts/src/crm.ts"
export const createCompanySchema = z.strictObject({
	name: z.string().trim().min(1).max(200),
	website: z.url({ protocol: /^https?$/ }).max(500).nullable(),
});
export type CreateCompany = z.infer<typeof createCompanySchema>;

export const companySchema = z.object({
	id: companyIdSchema,
	...createCompanySchema.shape,
	createdAt: dateTimeSchema,
});
export type Company = z.infer<typeof companySchema>;
```

- Bodies are `z.strictObject`: an unknown key is an error.
- A type is inferred from its schema and exported next to it. It is never written a second time.

## From schema to screen

1. The controller wraps the schema in a DTO class, which validates the request and filters the response:

   ```ts title="apps/api/src/domains/crm/companies.controller.ts"
   class CompanyDto extends createZodDto(companySchema, {
   	codec: true,
   }) {}
   class CreateCompanyDto extends createZodDto(createCompanySchema) {}

   @Post()
   @ZodResponse({ status: 201, type: CompanyDto })
   create(@Body() body: CreateCompanyDto) {
   ```

   Because the response goes through its schema, a column the schema does not name never leaves the API.

2. `pnpm api:generate` writes the OpenAPI document, `apps/api/openapi.json`, and from it the web client's types, `apps/web/src/api/schema.d.ts`. Both are committed, and CI fails when they are stale.

3. The web app calls routes by path, and TypeScript knows the parameters and the answer:

   ```ts title="apps/web/src/domains/crm/companies.tsx"
   const companies = api.useQuery(
   	"get",
   	"/api/organizations/{organizationId}/companies",
   	{ params: { path, query } },
   );
   ```

Rename a field in the schema and the type checker lists every screen that used it.

## Ids

An id says what it identifies: `company_01h455vb4pex5vsknk084sn02q`. Inside the API and the database it is a plain UUID (version 7, created by the app), with a TypeScript brand so a `CompanyId` cannot be passed where a `DealId` is expected.

```ts title="packages/contracts/src/crm.ts"
export const companyIdSchema = idSchema("company", "a company");
export type CompanyId = z.infer<typeof companyIdSchema>;
```

With the prefix, the API can say what is wrong when someone pastes another kind of id:

> Expected a company id, like "company_01h455vb4pex5vsknk084sn02q", not a user id

A response DTO that carries an id is created with `{ codec: true }`, which turns the UUID back into its prefixed form on the way out.

## Lists

A list is one page, with the same shape everywhere:

```ts title="packages/contracts/src/crm.ts"
export const companyQuerySchema = z.strictObject({
	...page, // page, perPage, order
	sort: z.enum(["createdAt", "name"]).default("createdAt"),
	q: z.string().max(200).optional(),
});

export const companyListSchema = listOf(companySchema); // { data, total }
```

The service returns `pageOf(query, page)`, which counts the matches and reads the requested page.

## Errors

Every failure has one shape, served as `application/problem+json`:

```json
{
	"type": "bad_request",
	"status": 400,
	"title": "Bad Request",
	"errors": [
		{
			"path": "website",
			"type": "invalid_format",
			"message": "Invalid URL"
		}
	]
}
```

`type` is a machine name the web app can translate, and `errors` maps each problem to a field, so a form can show it under the right input. A 5xx says nothing of what went wrong inside; the details go to the logs.

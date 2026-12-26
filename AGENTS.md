# saas-template

The best change is the smallest one that does what was asked: no option, layer or helper before a second caller needs it.

- Before writing code that is not specific to this product (serializing, parsing, formatting, retrying, caching, a form, a card), search the installed packages for it: a Nest, Kysely, Supabase or ra-core export, then a `mantine-blocks`, `mantine-saas-kit` or `mantine-admin-kit` component with its own card and layout. Name in the reply what you searched.
- Answer a question with an answer. Propose new dependencies, features and renames in the reply, and wait for a yes.
- Before recommending a structure, a library or a pattern, check this file, the installed package and one outside source. Say what was checked and what was not, and give the strongest case against the recommendation.
- When a rule here cannot be followed, stop and say so rather than work around it.
- Explain reasons in the reply, not in the code or the README, which holds bare setup instructions. A setting that `.env.example` fills in needs no line there.
- `apps/docs` is the documentation site: how-tos and reasons, one page per concept. A change to what a page describes changes the page.
- Commit and push only when asked. A message starts with a [gitmoji](https://gitmoji.dev) and a space.

## Checks

A change is done when `pnpm format`, `pnpm lint`, `pnpm typecheck` and `pnpm test` pass. Tests need Docker running.

- Packages import each other's `dist`. Run checks from the root, where Turborepo rebuilds it: `vitest` alone inside a package tests the last build of the others.
- After changing a route or a contract, run `pnpm api:generate`. After changing a migration, run `pnpm db:types`: each package's or domain's `generate-types.ts` names the columns that carry an id or an enum. Commit what they write, and change it only through them.

## Structure

- `packages/` holds what any product would reuse: `core`, `identity`, `audit`, `mail`, `contracts`. Product code lives in the apps, as domains.
- A package or a domain owns its routes. `apps/api/src` keeps what composes them and what every route shares.
- A domain, such as `crm`, holds all its entities. In `apps/api/src/domains/<name>` it is a Nest module with its controllers, services, migrations and tables. In `apps/web/src/domains/<name>` it is its pages, routes and navigation, and in `apps/admin/src/domains/<name>` its resources. Code outside a domain imports its `index` only.
- Its contracts are one file, `packages/contracts/src/<name>.ts`: schemas, ids and permission rules.
- A domain is registered in the API's `app.module.ts`, `migrations.ts` and `db:types` script, in the contracts' `index.ts` and `permissions.ts`, and in the web's and the admin's `domains/index.ts`. `pnpm turbo gen domain` writes a new one with its first entity and registers it.

## Outside services

- One provider per need, and no second adapter before someone asks. Supabase signs users in. Postgres is the only store, used plain: no Supabase database feature.
- A vendor's SDK stays inside its adapter, or a thin client in the web app. Business code reads our tables: a provider's events are copied into them idempotently, and nothing relies on the provider's schema, triggers or token claims.
- An operation that finishes later keeps its state in a column.
- One image runs on any host that runs Docker, configured only by environment variables that are validated at start-up. Nothing in the repo is specific to a host.

## Web

- Screens are composed from `mantine-blocks`, `mantine-saas-kit` and Mantine, set up through props and the theme. When a block lacks something or misbehaves, report it with the call site you wanted: the fix belongs in the kit, so the app holds no copy or wrapper of it.
- Mantine stays at the exact version the kits pin.

## Requests

- A request is one transaction, opened by an interceptor. Query through `Database.tx()`, so the work joins it and row-level security applies.
- A call to an outside service would hold that transaction and its connection open, so it goes in a job. Add it with `Outbox.add(database.tx(), …)`, carrying ids and the `organizationId`; an `@OnOutboxMessage()` handler runs it after the commit. Ask before adding a route that must make the call itself.
- A job's handler starts with no transaction and no tenant: it opens one with `Database.asTenant`. It has 10 seconds, and runs again after a failure.
- An email is a `Mailable` class in a `.mail.tsx` file of `packages/mail`, built on its `MailLayout` and listed in its module. A job sends it with `Mailer.send`.
- A failure is reported by logging it: `logger.error(error)` reaches Sentry with its trace. Sentry and OpenTelemetry are set up in `apps/api/src/instrument.ts`.
- A route with `:organizationId` in its path runs as that tenant, for its members only. Read the organization with `@CurrentOrganization()`; membership and role are read again on every request.
- Such a route declares `@Can([action, subject])`, from its domain's rules, which `packages/contracts/src/permissions.ts` combines. Where a rule has conditions, the handler checks the loaded row with `authorize`.
- Rules give permissions and never take them away. What every member may do is granted outright, and anything more to the roles it names, as in `role === "owner" || role === "admin"`, so a new role starts with the least. A `cannot` only gives the reason, with `because`, for what no `can` grants.
- A route that changes an organization writes its audit entry by itself, from its `@Can`. The handler adds what only it knows with `Audit.detail({ label, changes })`; a change made outside such a route must call `Audit.record`.
- A controller with `@PlatformAdminOnly()` reads every tenant's rows, in a read-only `systemTransaction`, for the accounts in `identity_platform_admins`.
- `systemTransaction` bypasses row-level security and commits on its own, even when the request fails. Ask before adding a use.
- Link accounts by `provider_subject`. An email can change hands.
- A schema in `packages/contracts` defines each body and response, and its DTO class in the controller carries it to the OpenAPI document and the web client. Bodies are `z.strictObject`. A type a schema describes is inferred from it and exported next to it, never written again.
- An id is `usr_…` on the wire and a branded uuid inside the API. A schema declares it with `userIdSchema` or a sibling from `packages/contracts/src/id.ts`, and a response DTO that carries one is `createZodDto(schema, { codec: true })`. A new entity declares its own with `idSchema(prefix, owner)` in its domain's contracts file.
- A list is one page: its query schema spreads `page` and its response is `listOf(item)`, both from `packages/contracts/src/list.ts`, and the service returns `pageOf(query, page)`. A date is `dateTimeSchema`.
- `…Dto` names a class that only describes a body or a response. An injected class is named after what it is, and a swappable one is an abstract class that serves as its own token.

## Database

- A tenant's table has `tenant_id uuid NOT NULL`, row-level security enabled and forced, a policy on `app.tenant_id` that matches no row while it is unset, and `tenant_id` in its unique indexes and in its foreign keys to other tenant tables. `schema.test.ts` names what is missing.
- The app creates IDs, with `randomUUIDv7()`.
- Migrations are raw SQL, named `<14-digit timestamp>_<package or domain>_<description>`. A table's name starts with the same package or domain, as in `crm_deals`. Once released, one is frozen: add another.
- They run when the container starts, while the previous version still serves, so each must suit both versions. Build an index on an existing table with `CREATE INDEX CONCURRENTLY IF NOT EXISTS`, alone in a migration with `transaction: false`.

## Tests

Test what would be a disaster if it broke unnoticed: tenancy, authentication, the rules every route follows, migrations, and the main web flow. Use a real Postgres through `createTestDatabase`, and a fake for each provider: no test needs an outside service. Check the rest by running it.

## Style

Biome checks neither of the first two.

- Code speaks for itself. A comment is one line, where the code would look wrong without it.
- A blank line separates steps: before and after a block or a call that spans several lines, before `return`, after a run of declarations, between unrelated `await`s. A schema and its inferred type stay together, as do one-line calls of the same kind.
- Handle missing and failed cases first and return early, in components too: a ternary picks a value, an `if` picks what to render.

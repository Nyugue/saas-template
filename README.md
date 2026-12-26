# saas-template

Opinionated starter for B2B SaaS: NestJS, Kysely and plain Postgres behind a Mantine React web app.

## Local setup

You need Node 26, pnpm and Docker.

```bash
pnpm install
cp .env.example .env
pnpm db:up         # Postgres and a mail catcher, through Compose
pnpm db:bootstrap  # creates the three database roles
pnpm db:migrate
pnpm test
pnpm dev           # http://localhost:5173
```

## Docker image

```bash
docker compose up --build  # http://localhost:3000
```

The image migrates the database each time it starts. On a host, give it the variables of `.env.example`, and run these in it when needed:

```bash
node apps/api/dist/db-bootstrap.js                        # once, with DATABASE_ADMIN_URL
node apps/api/dist/platform-admin.js add ada@example.com
```

## Traces

```bash
docker compose --profile tracing up -d jaeger  # http://localhost:16686
```

Then set `OTEL_EXPORTER_OTLP_ENDPOINT` in `.env`.

## Docs

```bash
pnpm docs:dev  # http://localhost:4321
```

## Sign-in

Authentication with Supabase Auth for example.

Put the project's URL and publishable key in `.env` as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and set the project up this way:

- **JWT signing keys**: asymmetric (ES256 or RS256).
- **Confirm email**: on.
- **Site URL**: the web app's address, `http://localhost:5173` in development.
- **Redirect URLs**: the same address followed by `/**`.

## Admin panel

`pnpm dev` serves it at http://localhost:5174/admin/, and the Docker image at `/admin`. To manage platform admins :

```bash
pnpm platform-admin add ada@example.com
pnpm platform-admin remove ada@example.com
```

## Database roles

| Variable                 | Role                                                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_MIGRATION_URL` | Owns the tables. Used by `pnpm db:migrate`, which the Docker image runs on start.                                                                                     |
| `DATABASE_URL`           | The application role, for requests and tenant jobs. It cannot bypass row-level security.                                                                              |
| `DATABASE_SYSTEM_URL`    | The system role, which bypasses row-level security. Only the named system entry points use it.                                                                        |
| `DATABASE_ADMIN_URL`     | A superuser, or the database's owner with `CREATEROLE` and `BYPASSRLS`, as managed Postgres gives. Read only by `pnpm db:bootstrap`, to create the three roles above. |

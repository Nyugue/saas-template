---
title: Observability
description: Logs, errors and traces, and what to set to turn each on.
---

The API writes logs with no setup. Error tracking and traces turn on when you set a variable, and no code changes.

## Logs

The API logs one line per request, with its method, path, status and response time, the user and the organization, and a request id that is also returned in the `X-Request-Id` header. In production the lines are JSON; locally they are readable.

Set `LOG_LEVEL` to change how much is logged. Requests to the health check are not logged.

## Errors

A failure is reported by logging it:

```ts
this.logger.error(error);
```

When `SENTRY_DSN` is set, an error logged this way reaches Sentry with its stack and its trace. No code calls Sentry directly.

`SENTRY_BROWSER_DSN` does the same for the web app and the admin panel.

## Traces

The API is instrumented with OpenTelemetry: one trace follows a request through the HTTP layer, each SQL query, and calls to outside services. A job continues the trace of the request that caused it, so one trace shows a request and the email it led to.

Traces are sent to the first of these that is set:

1. `OTEL_EXPORTER_OTLP_ENDPOINT`, any OpenTelemetry collector;
2. `SENTRY_DSN`.

To look at traces locally, start Jaeger and point the API at it:

```bash
docker compose --profile tracing up -d jaeger
```

```bash title=".env"
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

Jaeger's interface is at http://localhost:16686.

## Health

`GET /api/health` answers `{ "status": "ok" }` without authentication. Point your host's health check at it.

## Slow queries

The local Postgres loads `pg_stat_statements`, and `pnpm db:bootstrap` enables it. To see which queries cost the most, connect with `DATABASE_ADMIN_URL` and run:

```sql
SELECT calls, round(mean_exec_time::numeric, 1) AS ms, query
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;
```

## See also

- [Deploy](../deploy/#variables) lists every variable the container reads.
- [Requests and jobs](../../concepts/requests/) explains the jobs a trace follows.

import type * as OutboxPackage from "@nestjs/outbox";
import { context, propagation, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { ExpressInstrumentation, ExpressLayerType } from "@opentelemetry/instrumentation-express";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { type OrganizationId, organizationIdSchema, type UserId, userIdSchema } from "@saas/contracts";
import * as Sentry from "@sentry/node";
import { Hook } from "import-in-the-middle";
import { register } from "import-in-the-middle/register-hooks.mjs";

const dsn = process.env.SENTRY_DSN;
const exporter = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ? {} : dsn && Sentry.getOtlpTracesEndpoint(dsn);

function summarize(sql: string) {
	const text = sql.trim();
	const table = /\b(?:from|into|update)\s+([\w."]+)/i.exec(text)?.[1];

	return table ? `${text.split(/\s/, 1)[0]} ${table.replaceAll('"', "")}` : text.slice(0, 40);
}

const tracer = trace.getTracer("outbox");

function traceHandler(handle: (...parameters: unknown[]) => unknown) {
	return function (this: unknown, payload: unknown, delivery: OutboxPackage.OutboxHandlerContext) {
		const { id, topic, headers } = delivery.message;

		return tracer.startActiveSpan(
			`process ${topic}`,
			{
				kind: SpanKind.CONSUMER,
				attributes: {
					"messaging.system": "nestjs_outbox",
					"messaging.destination.name": topic,
					"messaging.message.id": id,
					"messaging.consumer.group.name": delivery.consumer,
				},
			},
			propagation.extract(ROOT_CONTEXT, headers),
			(span) => {
				const fail = (error: unknown) => {
					span.recordException(error as Error);
					span.setStatus({ code: SpanStatusCode.ERROR });
					span.end();

					throw error;
				};

				const succeed = <T>(value: T) => {
					span.end();

					return value;
				};

				try {
					const result = handle.call(this, payload, delivery);

					return result instanceof Promise ? result.then(succeed, fail) : succeed(result);
				} catch (error) {
					return fail(error);
				}
			},
		);
	};
}

function traceOutbox(outbox: typeof OutboxPackage) {
	const { add } = outbox.Outbox.prototype;
	const { OnOutboxMessage } = outbox;

	const traced = new WeakSet<object>();

	const carry = (message: OutboxPackage.NewOutboxMessage) => {
		const headers = { ...message.headers };

		propagation.inject(context.active(), headers);

		return { ...message, headers };
	};

	outbox.Outbox.prototype.add = function (
		this: OutboxPackage.Outbox,
		tx: unknown,
		input: OutboxPackage.NewOutboxMessage | OutboxPackage.NewOutboxMessage[],
	) {
		return Reflect.apply(add, this, [tx, Array.isArray(input) ? input.map(carry) : carry(input)]);
	} as typeof add;

	outbox.OnOutboxMessage =
		(...options) =>
		(target, key, descriptor: PropertyDescriptor) => {
			if (!traced.has(descriptor.value)) {
				descriptor.value = traceHandler(descriptor.value);

				traced.add(descriptor.value);
			}

			return OnOutboxMessage(...options)(target, key, descriptor);
		};
}

if (exporter) {
	register();

	new Hook(["@nestjs/outbox"], (exported) => traceOutbox(exported as typeof OutboxPackage));

	const sdk = new NodeSDK({
		serviceName: "api",
		traceExporter: new OTLPTraceExporter(exporter),
		instrumentations: [
			new HttpInstrumentation({
				applyCustomAttributesOnSpan: (span, request) => {
					const { user, organization } = request as { user?: { id: UserId }; organization?: { id: OrganizationId } };

					span.setAttributes({
						"user.id": user && userIdSchema.encode(user.id),
						"organization.id": organization && organizationIdSchema.encode(organization.id),
					});
				},
			}),
			new ExpressInstrumentation({
				ignoreLayers: ["middleware - <anonymous>"],
				spanNameHook: ({ layerType, route }, name) =>
					layerType === ExpressLayerType.REQUEST_HANDLER ? `request handler - ${route}` : name,
			}),
			new PgInstrumentation({
				requireParentSpan: true,
				requestHook: (span, { query }) => span.updateName(summarize(query.text)),
			}),
			new UndiciInstrumentation(),
		],
	});

	sdk.start();
	process.once("SIGTERM", () => void sdk.shutdown());
}

if (dsn) {
	Sentry.init({
		dsn,
		enableOpenTelemetrySetup: false,
		integrations: [
			Sentry.openTelemetryIntegration(),
			Sentry.pinoIntegration({ error: { levels: ["error", "fatal"] } }),
		],
	});
}

import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Params } from "nestjs-pino";
import { pino } from "pino";

interface ApiRequest extends IncomingMessage {
	originalUrl?: string;
	user?: { id: string };
	organization?: { id: string };
}

const isProduction = process.env.NODE_ENV === "production";

export const logger = pino({
	level: process.env.LOG_LEVEL ?? "info",
	...(isProduction
		? { formatters: { level: (level) => ({ level }) } }
		: {
				transport: {
					target: "pino-pretty",
					options: {
						messageFormat: "{if context}[{context}] {end}{msg}",
						singleLine: true,
						ignore: "pid,hostname,context,req,res",
					},
				},
			}),
});

const pathOf = (url = "") => url.split("?")[0];

const summary = (request: ApiRequest, response: ServerResponse) =>
	`${request.method} ${pathOf(request.originalUrl)} ${response.writableFinished ? response.statusCode : "aborted"}`;

export const loggerParams: Params = {
	nativeLogger: { flattenParams: true },
	pinoHttp: {
		logger,
		autoLogging: { ignore: ({ url }) => pathOf(url) === "/api/health" },
		genReqId: (_request, response) => {
			const id = randomUUID();

			response.setHeader("X-Request-Id", id);

			return id;
		},
		serializers: {
			req: ({ id, method, url }) => ({ id, method, path: pathOf(url) }),
			res: ({ statusCode }) => ({ statusCode }),
		},
		customProps: ({ user, organization }: ApiRequest) => ({ userId: user?.id, organizationId: organization?.id }),
		customSuccessMessage: summary,
		customErrorMessage: summary,
		customErrorObject: (_request, _response, _error, { err: _, ...entry }) => entry,
	},
};

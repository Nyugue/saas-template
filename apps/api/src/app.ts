import "reflect-metadata";
import { extname, join, resolve } from "node:path";
import { getThemeSync } from "@intelika/swagger-theme";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import { NativeLogger } from "nestjs-pino";
import { cleanupOpenApiDoc } from "nestjs-zod";
import { AppModule, type AppOptions } from "./app.module.ts";
import { ErrorDto, ServerErrorDto } from "./http.ts";

export async function createApp(options: AppOptions): Promise<NestExpressApplication> {
	const app = await NestFactory.create<NestExpressApplication>(AppModule.register(options), {
		bufferLogs: true,
		routeConflictPolicy: { duplicate: "error", shadow: "error" },
	});

	app.useLogger(app.get(NativeLogger));

	const { supabaseUrl, sentryDsn } = options.publicConfig;

	app.useSecurityHeaders({
		contentSecurityPolicy: {
			directives: {
				connectSrc: ["'self'", ...[supabaseUrl, sentryDsn].flatMap((url) => (url ? new URL(url).origin : []))],
				...(sentryDsn ? { workerSrc: ["'self'", "blob:"] } : {}),
			},
		},
	});

	app.useBodyParser("json", { limit: "100kb" });

	app.setGlobalPrefix("api");
	app.use("/api", noStore);

	SwaggerModule.setup("api/docs", app, () => createOpenApiDocument(app), {
		customCss: getThemeSync().toString(),
		swaggerOptions: { defaultModelsExpandDepth: -1 },
	});

	if (options.adminRoot) {
		serveWebApp(app, resolve(options.adminRoot), "/admin");
	}

	if (options.webRoot) {
		serveWebApp(app, resolve(options.webRoot));
	}

	return app;
}

function noStore(_request: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) {
	response.setHeader("Cache-Control", "no-store");

	next();
}

function serveWebApp(app: NestExpressApplication, root: string, base = "") {
	app.useStaticAssets(join(root, "assets"), { prefix: `${base}/assets`, immutable: true, maxAge: "1y" });
	app.useStaticAssets(root, { index: false, redirect: false, prefix: base || "/" });

	app.use(
		base || "/",
		(
			request: { method: string; path: string },
			response: { setHeader(name: string, value: string): void; sendFile(path: string): void },
			next: () => void,
		) => {
			if (request.method !== "GET" || /^\/api(\/|$)/.test(request.path) || extname(request.path) !== "") {
				next();

				return;
			}

			response.setHeader("Cache-Control", "no-cache");
			response.sendFile(join(root, "index.html"));
		},
	);
}

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
	const config = new DocumentBuilder()
		.setTitle("API")
		.addBearerAuth()
		.addSecurityRequirements("bearer")
		.addGlobalResponse(
			{ status: "4XX", description: "Client error", type: ErrorDto.Output },
			{ status: "5XX", description: "Server error", type: ServerErrorDto.Output },
		)
		.build();

	const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));

	type Operation = { responses?: Record<string, { content?: Record<string, unknown> }> };

	for (const operation of Object.values(document.paths).flatMap((item) => Object.values(item) as Operation[])) {
		for (const status of ["4XX", "5XX"]) {
			const content = operation.responses?.[status]?.content;

			if (content?.["application/json"]) {
				content["application/problem+json"] = content["application/json"];
				delete content["application/json"];
			}
		}
	}

	return document;
}

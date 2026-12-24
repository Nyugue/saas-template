import { type INestApplication, RequestMethod } from "@nestjs/common";
import { MetadataScanner } from "@nestjs/core";
import { InMemoryMailTransport } from "@nestjs/mail";
import { createTestDatabase, type TestDatabase } from "@saas/core/testing";
import type { Identity } from "@saas/identity";
import { FakeIdentityProvider } from "@saas/identity/testing";
import { createApp } from "./app.ts";
import { migrations } from "./migrations.ts";

export interface TestApp {
	database: TestDatabase;
	identity: FakeIdentityProvider;
	mail: InMemoryMailTransport;
	nest: INestApplication;

	request(
		path: string,
		init?: {
			as?: Identity;
			token?: string;
			method?: string;
			body?: unknown;
		},
	): Promise<Response>;

	close(): Promise<void>;
}

export async function createTestApp(): Promise<TestApp> {
	const database = await createTestDatabase(migrations);
	const identity = new FakeIdentityProvider();
	const mail = new InMemoryMailTransport();

	const app: INestApplication = await createApp({
		database,
		identityProvider: identity,
		mail: { transport: mail, from: "no-reply@app.example" },
		publicConfig: { supabaseUrl: "https://project.supabase.example", supabasePublishableKey: "publishable" },
		webUrl: "https://app.example",
	});

	await app.listen(0);

	const url = await app.getUrl();

	return {
		database,
		identity,
		mail,
		nest: app,
		request: (path, { as, token = as && identity.tokenFor(as), method = "GET", body } = {}) =>
			fetch(`${url}/api${path}`, {
				method,
				headers: {
					...(token && { authorization: `Bearer ${token}` }),
					...(body !== undefined && { "content-type": "application/json" }),
				},
				...(body !== undefined && { body: JSON.stringify(body) }),
			}),
		async close() {
			await app.close();
			await database.drop();
		},
	};
}

export interface Route {
	name: string;
	method: string;
	path: string;
	controller: new (...args: never[]) => unknown;
	handlerName: string;
}

export function routesOf(controller: Route["controller"]): Route[] {
	const { prototype } = controller;

	return new MetadataScanner().getAllMethodNames(prototype).flatMap((handlerName) => {
		const code = Reflect.getMetadata("method", prototype[handlerName]);

		if (code === undefined) {
			return [];
		}

		const method = RequestMethod[code] ?? "";
		const segments = [Reflect.getMetadata("path", controller), Reflect.getMetadata("path", prototype[handlerName])];
		const path = `/${segments.filter((segment) => segment && segment !== "/").join("/")}`;

		return [{ name: `${method} ${path}`, method, path, controller, handlerName }];
	});
}

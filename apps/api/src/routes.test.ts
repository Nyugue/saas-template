import { Body, Controller, Post } from "@nestjs/common";
import { DiscoveryService } from "@nestjs/core";
import { errorSchema } from "@saas/contracts";
import { Can, createDatabase } from "@saas/core";
import { addPlatformAdmin, type IdentityTables } from "@saas/identity";
import { ZodSerializerDto } from "nestjs-zod";
import { afterAll, beforeAll, expect, test } from "vitest";
import { ErrorDto } from "./http.ts";
import { createTestApp, type Route, routesOf, type TestApp } from "./testing.ts";

const PUBLIC_ROUTES = ["GET /config", "GET /health"];

const SERIALIZER = ZodSerializerDto(ErrorDto).KEY;
const CLIENT_INPUT: Record<string, string> = { 3: "body", 4: "query", 5: "param" };

function hasResponseSchema(route: Route): boolean {
	return Reflect.getMetadata(SERIALIZER, route.controller.prototype[route.handlerName]) !== undefined;
}

function inputsWithoutSchema(route: Route): string[] {
	const args: Record<string, { index: number }> =
		Reflect.getMetadata("__routeArguments__", route.controller, route.handlerName) ?? {};
	const types: { schema?: unknown }[] =
		Reflect.getMetadata("design:paramtypes", route.controller.prototype, route.handlerName) ?? [];

	return Object.entries(args).flatMap(([key, { index }]) => {
		const kind = CLIENT_INPUT[key.split(":")[0] ?? ""];

		return kind && !types[index]?.schema ? [`${route.name} (${kind})`] : [];
	});
}

@Controller("careless")
class CarelessController {
	@Post()
	create(@Body() body: object) {
		return body;
	}
}

let app: TestApp;
let routes: Route[];

beforeAll(async () => {
	app = await createTestApp();

	routes = app.nest
		.get(DiscoveryService)
		.getControllers()
		.flatMap(({ metatype }) => routesOf(metatype as Route["controller"]));
});

afterAll(() => app.close());

test("the two rules below catch a route that breaks them", () => {
	const [careless] = routesOf(CarelessController);

	expect(careless).toMatchObject({ name: "POST /careless" });

	expect(hasResponseSchema(careless as Route)).toBe(false);
	expect(inputsWithoutSchema(careless as Route)).toEqual(["POST /careless (body)"]);
});

test("every route sends its response through a schema, so no other column leaves", () => {
	expect(routes.length).toBeGreaterThan(0);
	expect(routes.filter((route) => !hasResponseSchema(route)).map((route) => route.name)).toEqual([]);
});

test("every body, query and path parameter is declared with a schema", () => {
	expect(routes.flatMap(inputsWithoutSchema)).toEqual([]);
});

test("every route of an organization declares what it does there, so the member's role is checked", () => {
	const undeclared = routes.filter(
		({ path, controller, handlerName }) =>
			path.includes(":organizationId") && !Reflect.getMetadata(Can.KEY, controller.prototype[handlerName]),
	);

	expect(undeclared.map((route) => route.name)).toEqual([]);
});

test("every route needs an access token, except the ones listed here", async () => {
	const open: string[] = [];

	for (const route of routes) {
		const response = await app.request(route.path.replace(/:\w+/g, "x"), { method: route.method });

		if (response.status !== 401) {
			open.push(route.name);
		}
	}

	expect(open.sort()).toEqual(PUBLIC_ROUTES);
});

test("the routes that read across tenants answer platform admins only", async () => {
	const ada = { subject: "provider-ada", email: "Ada@example.com" };
	const adminRoutes = routes.filter((route) => route.path.startsWith("/admin"));

	const query = (path: string) =>
		path.endsWith("/batch") ? `?ids=${path.includes("users") ? "usr" : "org"}_00000000000000000000000000` : "";

	const statuses = () =>
		Promise.all(adminRoutes.map(async ({ path }) => (await app.request(path + query(path), { as: ada })).status));

	expect(adminRoutes.length).toBeGreaterThan(0);
	expect(new Set(await statuses())).toEqual(new Set([404]));

	const db = createDatabase<IdentityTables>(app.database.systemUrl);

	await addPlatformAdmin(db, ada.email).finally(() => db.destroy());

	expect(new Set(await statuses())).toEqual(new Set([200]));

	const status = async (as: typeof ada) => (await app.request("/admin/me", { as })).status;

	expect(await status({ ...ada, subject: "provider-impostor" })).toBe(404);
	expect(await status({ ...ada, email: "ada@new.example" })).toBe(200);
});

test("a change in an organization lands in its audit log, with who made it", async () => {
	const ada = { subject: "provider-ada", email: "ada@example.com" };
	const eve = { subject: "provider-eve", email: "eve@example.com" };

	const create = async (as: typeof ada, name: string) => {
		const response = await app.request("/organizations", { as, method: "POST", body: { name } });

		return ((await response.json()) as { id: string }).id;
	};

	const entries = async (as: typeof ada, organizationId: string) =>
		(await app.request(`/organizations/${organizationId}/audit-entries`, { as })).json();

	const acme = await create(ada, "Acme");
	const other = await create(eve, "Other");

	await app.request(`/organizations/${acme}/invitations`, {
		as: ada,
		method: "POST",
		body: { emails: ["bob@example.com"], role: "member" },
	});

	expect(await entries(ada, acme)).toMatchObject({
		total: 1,
		data: [{ action: "create", subject: "Invitation", label: "bob@example.com", actor: { email: ada.email } }],
	});

	expect(await entries(eve, other)).toMatchObject({ total: 0 });
});

test("every failure has the same shape, and says nothing of the server's insides", async () => {
	const ada = { subject: "provider-ada", email: "ada@example.com" };

	const failures = {
		401: await app.request("/me"),
		404: await app.request("/nowhere", { as: ada }),
		400: await app.request("/me", { as: ada, method: "PATCH", body: { name: "", admin: true } }),
		413: await app.request("/me", { as: ada, method: "PATCH", body: { name: "x".repeat(200_000) } }),
		503: await app.request("/me", { token: app.identity.unavailableToken }),
	};

	for (const [status, response] of Object.entries(failures)) {
		expect(response.status).toBe(Number(status));
		expect(response.headers.get("content-type")).toMatch("application/problem+json");

		expect(errorSchema.strict().parse(await response.clone().json())).toMatchObject({ status: Number(status) });
	}

	expect(errorSchema.parse(await failures[400].json()).errors).toEqual([
		expect.objectContaining({ path: "name", type: "too_small" }),
		expect.objectContaining({ type: "unrecognized_keys", message: expect.stringContaining("admin") }),
	]);

	expect(await failures[503].json()).toEqual({
		type: "service_unavailable",
		status: 503,
		title: "Service Unavailable",
	});
});

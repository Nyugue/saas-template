import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { App, routes } from "./app.tsx";
import type { Auth } from "./auth.ts";

const ada = { id: "7b0c6f0e-5d3f-4c58-9d0b-3f3c0f1f2a11", email: "ada@example.com", name: "Ada Lovelace" };

const acme = { id: "0b6f0c52-6f0e-4a53-9c1b-2d8f5a1c7e01", name: "Acme", role: "owner" };

const api =
	(...organizations: (typeof acme)[]) =>
	(request: Request): Response => {
		const { pathname } = new URL(request.url);

		if (pathname === "/api/me") {
			return Response.json(ada);
		}

		if (pathname === "/api/organizations") {
			return Response.json({ data: organizations });
		}

		return Response.json(organizations.find(({ id }) => pathname.endsWith(id)));
	};

function fakeAuth({ signedIn = false } = {}) {
	const listeners = new Set<() => void>();

	const set = (next: boolean) => {
		signedIn = next;

		for (const listener of listeners) {
			listener();
		}
	};

	const auth: Auth = {
		signedIn: () => signedIn,
		subscribe(listener) {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
		accessToken: async () => (signedIn ? "token-of-ada" : null),
		signUp: vi.fn(async () => undefined),
		signIn: async () => set(true),
		resendConfirmation: vi.fn(async () => undefined),
		signOut: async () => set(false),
	};

	return auth;
}

function renderApp(path: string, auth: Auth, respond: (request: Request) => Response | Promise<Response> = api(acme)) {
	const requests: Request[] = [];

	vi.stubGlobal("fetch", async (request: Request) => {
		requests.push(request.clone());

		return respond(request);
	});

	render(<App auth={auth} router={createMemoryRouter(routes, { initialEntries: [path] })} />);

	return { user: userEvent.setup(), requests };
}

afterEach(() => vi.unstubAllGlobals());

test("signing in opens the app as that user", async () => {
	const { user } = renderApp("/sign-in", fakeAuth());

	await user.type(await screen.findByLabelText("Email"), "ada@example.com");
	await user.type(screen.getByLabelText("Password"), "correct");
	await user.click(screen.getByRole("button", { name: "Sign in" }));

	expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
});

test("requests to the API carry the session's access token", async () => {
	const { requests } = renderApp("/", fakeAuth({ signedIn: true }));

	await screen.findByText("Ada Lovelace");

	expect(requests.length).toBeGreaterThan(0);

	for (const request of requests) {
		expect(request.headers.get("authorization")).toBe("Bearer token-of-ada");
	}
});

test("a session the API no longer accepts is ended", async () => {
	renderApp("/", fakeAuth({ signedIn: true }), () =>
		Response.json({ type: "unauthorized", status: 401, title: "Unauthorized" }, { status: 401 }),
	);

	expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
});

test("a user without an organization creates one, and lands in it", async () => {
	const organizations: (typeof acme)[] = [];

	const { user, requests } = renderApp("/", fakeAuth({ signedIn: true }), (request) => {
		if (request.method === "POST") {
			organizations.push(acme);

			return Response.json(acme, { status: 201 });
		}

		return api(...organizations)(request);
	});

	await user.click(await screen.findByRole("link", { name: "Create an organization" }));
	await user.type(await screen.findByLabelText(/name/i), "Acme");
	await user.click(screen.getByRole("button", { name: "Create" }));

	expect(await screen.findByRole("heading", { name: "Acme" })).toBeTruthy();
	expect(await requests.find((request) => request.method === "POST")?.json()).toEqual({ name: "Acme" });
});

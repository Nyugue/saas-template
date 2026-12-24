import { errorSchema } from "@saas/contracts";
import createFetchClient from "openapi-fetch";
import createQueryHooks from "openapi-react-query";
import type { Auth } from "../auth.ts";
import type { paths } from "./schema.d.ts";

class RequestError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly errors?: Record<string, string>,
	) {
		super(message);
	}
}

type Failure = { headers: Record<string, unknown>; content: { "application/problem+json": RequestError } };

type WithFailures<Paths> = {
	[Path in keyof Paths]: {
		[Method in keyof Paths[Path]]: Paths[Path][Method] extends { responses: infer Responses }
			? Omit<Paths[Path][Method], "responses"> & {
					responses: Omit<Responses, "4XX" | "5XX"> & { "4XX": Failure; "5XX": Failure };
				}
			: Paths[Path][Method];
	};
};

export function createApi(auth: Auth) {
	const client = createFetchClient<WithFailures<paths>>({ baseUrl: window.location.origin });

	client.use({
		async onRequest({ request }) {
			const token = await auth.accessToken();

			if (token) {
				request.headers.set("Authorization", `Bearer ${token}`);
			}

			return request;
		},
		async onResponse({ response }) {
			if (response.ok) {
				return;
			}

			if (response.status === 401) {
				await auth.signOut().catch(() => undefined);
			}

			const problem = errorSchema.safeParse(await response.json().catch(() => undefined)).data;

			throw new RequestError(
				response.status,
				problem?.detail ?? problem?.title ?? response.statusText,
				problem?.errors && Object.fromEntries(problem.errors.map(({ path, message }) => [path, message])),
			);
		},
	});

	return createQueryHooks(client);
}

export type Api = ReturnType<typeof createApi>;

import { useView } from "mantine-blocks";
import { createContext, use, useSyncExternalStore } from "react";
import { useParams, useSearchParams } from "react-router";
import type { Api } from "./api/client.ts";
import type { Auth } from "./auth.ts";

interface Services {
	auth: Auth;
	api: Api;
}

export const ServicesContext = createContext<Services | null>(null);

function useServices(): Services {
	const services = use(ServicesContext);

	if (!services) {
		throw new Error("Rendered outside <App>");
	}

	return services;
}

export const useAuth = () => useServices().auth;
export const useApi = () => useServices().api;

export function useOrganizationId(): string {
	const { organizationId } = useParams();

	if (!organizationId) {
		throw new Error("Rendered outside an organization's pages");
	}

	return organizationId;
}

export function useListQuery<Sort>(sorts: { parse: (field: unknown) => Sort }) {
	const { search, sort, page, pageSize } = useView().state;

	return {
		page,
		perPage: pageSize,
		sort: sorts.parse(sort?.field),
		order: sort?.direction === "asc" ? ("ASC" as const) : ("DESC" as const),
		...(search && { q: search }),
	};
}

export function useRedirect(): string {
	const redirect = useSearchParams()[0].get("redirect") ?? "/";

	return /^\/(?![/\\])/.test(redirect) ? redirect : "/";
}

export function useSignedIn(): boolean {
	const auth = useAuth();

	return useSyncExternalStore(auth.subscribe, auth.signedIn);
}

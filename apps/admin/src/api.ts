import { errorSchema, type User } from "@saas/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { type AuthProvider, type DataProvider, fetchUtils, HttpError } from "ra-core";

export interface Session {
	accessToken(): Promise<string | undefined>;
	signIn(email: string, password: string): Promise<void>;
	signOut(): Promise<void>;
}

const readOnly = () => Promise.reject(new Error("The admin panel only reads."));

export function createProviders(
	session: Session,
	queryClient: QueryClient,
): { dataProvider: DataProvider; authProvider: AuthProvider } {
	async function request(path: string, query: Record<string, unknown> = {}) {
		const search = fetchUtils.queryParameters(query, { skipEmptyString: true });

		const response = await fetch(`/api/admin/${path}?${search}`, {
			headers: { authorization: `Bearer ${await session.accessToken()}` },
		});

		const body = await response.json().catch(() => undefined);

		if (!response.ok) {
			const problem = errorSchema.safeParse(body).data;

			throw new HttpError(problem?.detail ?? problem?.title ?? response.statusText, response.status, body);
		}

		return body;
	}

	async function me(): Promise<User> {
		try {
			return await queryClient.query({ queryKey: ["admin", "me"], queryFn: () => request("me"), staleTime: 10_000 });
		} catch (error) {
			throw error instanceof HttpError && error.status === 404
				? new Error("This account has no access to the admin panel.", { cause: error })
				: error;
		}
	}

	const getList: DataProvider["getList"] = (resource, { pagination, sort, filter }) =>
		request(resource, { ...filter, ...pagination, sort: sort?.field, order: sort?.order });

	const getMany: DataProvider["getMany"] = (resource, { ids }) => request(`${resource}/batch`, { ids });

	const getOne: DataProvider["getOne"] = async (resource, { id }) => {
		const { data } = await getMany(resource, { ids: [id] });

		if (!data[0]) {
			throw new HttpError("Not Found", 404);
		}

		return { data: data[0] };
	};

	return {
		dataProvider: {
			getList,
			getOne,
			getMany,
			getManyReference: (resource, { target, id, filter, ...params }) =>
				getList(resource, { ...params, filter: { ...filter, [target]: id } }),
			create: readOnly,
			update: readOnly,
			updateMany: readOnly,
			delete: readOnly,
			deleteMany: readOnly,
		},
		authProvider: {
			async login({ email, password }) {
				await session.signIn(email, password);

				queryClient.clear();

				await me();
			},
			logout: () => session.signOut(),
			async checkAuth() {
				await me();
			},
			async checkError({ status }) {
				if (status === 401) {
					throw new Error("Your session has ended.");
				}
			},
			async getIdentity() {
				const { id, name, email } = await me();

				return { id, fullName: name ?? email };
			},
		},
	};
}

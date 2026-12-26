import { Center } from "@mantine/core";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BlocksProvider, createQueryClient } from "mantine-blocks";
import { RouterBlocker } from "mantine-blocks/react-router";
import { NuqsAdapter } from "nuqs/adapters/react-router/v8";
import { useEffect, useState } from "react";
import {
	Link,
	Navigate,
	Outlet,
	type RouteObject,
	RouterProvider,
	type RouterProviderProps,
	useLocation,
} from "react-router";
import { createApi } from "./api/client.ts";
import type { Auth } from "./auth.ts";
import { domains } from "./domains/index.ts";
import { AppLayout } from "./pages/app-layout.tsx";
import { AuditLogPage } from "./pages/audit-log.tsx";
import { CheckEmailPage } from "./pages/check-email.tsx";
import { HomePage } from "./pages/home.tsx";
import { InvitationPage } from "./pages/invitation.tsx";
import { MembersPage } from "./pages/members.tsx";
import { NewOrganizationPage } from "./pages/new-organization.tsx";
import { OrganizationsPage } from "./pages/organizations.tsx";
import { ProfilePage } from "./pages/profile.tsx";
import { SettingsPage } from "./pages/settings.tsx";
import { SignInPage } from "./pages/sign-in.tsx";
import { SignUpPage } from "./pages/sign-up.tsx";
import { ServicesContext, useRedirect, useSignedIn } from "./services.ts";

function Root() {
	return (
		<NuqsAdapter>
			<BlocksProvider defaultColorScheme="auto" linkComponent={Link} blockerComponent={RouterBlocker}>
				<Outlet />
			</BlocksProvider>
		</NuqsAdapter>
	);
}

function CenteredPages() {
	return (
		<Center mih="100dvh" p="md">
			<Outlet />
		</Center>
	);
}

function GuestPages() {
	const signedIn = useSignedIn();
	const redirect = useRedirect();

	if (signedIn) {
		return <Navigate to={redirect} replace />;
	}

	return <CenteredPages />;
}

function SignedInPages() {
	const signedIn = useSignedIn();
	const { pathname } = useLocation();

	if (signedIn) {
		return <Outlet />;
	}

	return <Navigate to={`/sign-in?${new URLSearchParams({ redirect: pathname })}`} replace />;
}

export const routes: RouteObject[] = [
	{
		element: <Root />,
		children: [
			{
				element: <GuestPages />,
				children: [
					{ path: "sign-in", element: <SignInPage /> },
					{ path: "sign-up", element: <SignUpPage /> },
					{ path: "check-email", element: <CheckEmailPage /> },
				],
			},
			{
				element: <SignedInPages />,
				children: [
					{
						element: <CenteredPages />,
						children: [
							{ index: true, element: <OrganizationsPage /> },
							{ path: "organizations/new", element: <NewOrganizationPage /> },
							{ path: "invitations/:organizationId/:token", element: <InvitationPage /> },
						],
					},
					{
						path: "organizations/:organizationId",
						element: <AppLayout />,
						children: [
							{ index: true, element: <HomePage /> },
							...domains.flatMap(({ routes }) => routes),
							{
								path: "settings",
								element: <SettingsPage />,
								children: [
									{ index: true, element: <ProfilePage /> },
									{ path: "profile", element: <ProfilePage /> },
									{ path: "members", element: <MembersPage /> },
									{ path: "audit-log", element: <AuditLogPage /> },
								],
							},
						],
					},
				],
			},
		],
	},
];

function useClearOnSignOut(auth: Auth, queryClient: QueryClient) {
	useEffect(
		() =>
			auth.subscribe(() => {
				if (!auth.signedIn()) {
					queryClient.clear();
				}
			}),
		[auth, queryClient],
	);
}

export function App({ auth, router }: { auth: Auth; router: RouterProviderProps["router"] }) {
	const [queryClient] = useState(() => createQueryClient({ defaultOptions: { queries: { retry: false } } }));
	const [services] = useState(() => ({ auth, api: createApi(auth) }));

	useClearOnSignOut(auth, queryClient);

	return (
		<ServicesContext value={services}>
			<QueryClientProvider client={queryClient}>
				<RouterProvider router={router} />
			</QueryClientProvider>
		</ServicesContext>
	);
}

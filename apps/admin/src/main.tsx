import "mantine-admin-kit/all.layer.css";
import { Center } from "@mantine/core";
import { publicConfigSchema } from "@saas/contracts";
import * as Sentry from "@sentry/react";
import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";
import { AsyncState, BlocksProvider } from "mantine-blocks";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { createProviders } from "./api.ts";
import { App } from "./app.tsx";

const root = createRoot(document.getElementById("root") as HTMLElement, {
	onCaughtError: Sentry.reactErrorHandler(console.error),
});

try {
	const response = await fetch("/api/config");

	const config = publicConfigSchema.parse(await response.json());

	if (config.sentryDsn) {
		Sentry.init({
			dsn: config.sentryDsn,
			environment: import.meta.env.MODE,
			integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration()],
			tracesSampleRate: import.meta.env.DEV ? 1 : 0.1,
			propagateTraceparent: true,
			replaysOnErrorSampleRate: 1,
		});
	}

	const { auth } = createClient(config.supabaseUrl, config.supabasePublishableKey, { auth: { throwOnError: true } });

	const queryClient = new QueryClient();

	const providers = createProviders(
		{
			accessToken: async () => (await auth.getSession()).data.session?.access_token,
			async signIn(email, password) {
				await auth.signInWithPassword({ email, password });
			},
			async signOut() {
				await auth.signOut({ scope: "local" });
			},
		},
		queryClient,
	);

	const router = createBrowserRouter([{ path: "*", element: <App {...providers} queryClient={queryClient} /> }], {
		basename: "/admin",
	});

	root.render(
		<StrictMode>
			<RouterProvider router={router} />
		</StrictMode>,
	);
} catch (error) {
	console.error(error);

	root.render(
		<BlocksProvider defaultColorScheme="auto">
			<Center mih="100dvh" p="md">
				<AsyncState
					error={{ message: "The admin panel could not start. Check your connection and try again." }}
					onRetry={() => window.location.reload()}
				/>
			</Center>
		</BlocksProvider>,
	);
}

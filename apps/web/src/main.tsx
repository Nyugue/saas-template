import "mantine-saas-kit/all.layer.css";
import { Center } from "@mantine/core";
import { publicConfigSchema } from "@saas/contracts";
import * as Sentry from "@sentry/react";
import { reactRouterBrowserTracingIntegration, wrapCreateBrowserRouter } from "@sentry/react/react-router";
import { AsyncState, BlocksProvider } from "mantine-blocks";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { App, routes } from "./app.tsx";
import { createSupabaseAuth } from "./auth.ts";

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
			integrations: [reactRouterBrowserTracingIntegration(), Sentry.replayIntegration()],
			tracesSampleRate: import.meta.env.DEV ? 1 : 0.1,
			propagateTraceparent: true,
			replaysOnErrorSampleRate: 1,
		});
	}

	const auth = await createSupabaseAuth(config);

	root.render(
		<StrictMode>
			<App auth={auth} router={wrapCreateBrowserRouter(createBrowserRouter)(routes)} />
		</StrictMode>,
	);
} catch (error) {
	console.error(error);

	root.render(
		<BlocksProvider defaultColorScheme="auto">
			<Center mih="100dvh" p="md">
				<AsyncState
					error={{ message: "The app could not start. Check your connection and try again." }}
					onRetry={() => window.location.reload()}
				/>
			</Center>
		</BlocksProvider>,
	);
}

import "mantine-saas-kit/all.layer.css";
import { Center } from "@mantine/core";
import { publicConfigSchema } from "@saas/contracts";
import { AsyncState, BlocksProvider } from "mantine-blocks";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { App, routes } from "./app.tsx";
import { createSupabaseAuth } from "./auth.ts";

const root = createRoot(document.getElementById("root") as HTMLElement);

try {
	const response = await fetch("/api/config");

	const auth = await createSupabaseAuth(publicConfigSchema.parse(await response.json()));

	root.render(
		<StrictMode>
			<App auth={auth} router={createBrowserRouter(routes)} />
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

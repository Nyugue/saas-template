import { sentryVitePlugin } from "@sentry/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	base: "/admin/",
	plugins: [react(), sentryVitePlugin({ disable: !process.env.SENTRY_AUTH_TOKEN, telemetry: false })],
	server: { port: 5174, strictPort: true, proxy: { "/api": "http://localhost:3000" } },
});

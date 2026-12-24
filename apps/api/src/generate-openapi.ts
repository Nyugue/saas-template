import { writeFile } from "node:fs/promises";
import { InMemoryMailTransport } from "@nestjs/mail";
import { createApp, createOpenApiDocument } from "./app.ts";

const app = await createApp({
	database: { appUrl: "postgres://localhost/unused", systemUrl: "postgres://localhost/unused" },
	identityProvider: { verifyAccessToken: () => Promise.reject(new Error("unused")) },
	mail: { transport: new InMemoryMailTransport(), from: "unused@unused.example" },
	publicConfig: { supabaseUrl: "https://unused.example", supabasePublishableKey: "unused" },
	webUrl: "https://unused.example",
});

await writeFile(
	new URL("../openapi.json", import.meta.url),
	`${JSON.stringify(createOpenApiDocument(app), null, "\t")}\n`,
);

await app.close();

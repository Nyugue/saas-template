import { createDatabase, databaseEnvSchema, parseEnv } from "@saas/core";
import { addPlatformAdmin, type IdentityTables, removePlatformAdmin } from "@saas/identity";
import { z } from "zod";

const [action, email] = process.argv.slice(2);

if ((action !== "add" && action !== "remove") || !z.email().safeParse(email).success) {
	console.error("Usage: platform-admin add|remove <email>");

	process.exit(1);
}

const url = parseEnv(databaseEnvSchema).DATABASE_SYSTEM_URL;
const { host, pathname } = new URL(url);

const db = createDatabase<IdentityTables>(url);

try {
	if (action === "add") {
		await addPlatformAdmin(db, email as string);
	} else {
		await removePlatformAdmin(db, email as string);
	}

	console.log(`${email} is ${action === "add" ? "now" : "no longer"} a platform admin on ${host}${pathname}.`);
} finally {
	await db.destroy();
}

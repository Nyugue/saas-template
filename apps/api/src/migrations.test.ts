import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { migrationSql } from "@saas/core/testing";
import { expect, test } from "vitest";
import { migrations } from "./migrations.ts";

const API_ROOT = fileURLToPath(new URL("..", import.meta.url));

function squawk(name: string, input: string, ...options: string[]): string {
	const { error, status, stdout, stderr } = spawnSync(
		"node_modules/.bin/squawk",
		["--reporter", "gcc", "--stdin-filepath", `${name}.sql`, ...options],
		{ cwd: API_ROOT, encoding: "utf8", input },
	);

	if (error) {
		throw error;
	}

	return status === 0 ? "" : `${stdout}${stderr}`.trim() || `squawk exited with ${status}`;
}

test.each(migrations.flatMap((set) => Object.entries(set)))(
	"%s is safe to run on a live database",
	async (name, migration) => {
		const sql = await migrationSql(migration);
		expect(sql).not.toBe("");

		const options = migration.transaction === false ? ["--no-assume-in-transaction"] : [];
		expect(squawk(name, sql, ...options)).toBe("");
	},
);

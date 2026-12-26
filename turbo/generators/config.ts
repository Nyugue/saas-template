import { execSync } from "node:child_process";
import type { PlopTypes } from "@turbo/gen";

const registrations: [path: string, pattern: RegExp, template: string][] = [
	["apps/api/src/app.module.ts", /^/, 'import { {{Domain}}Module } from "./domains/{{folder}}/index.ts";\n'],
	["apps/api/src/app.module.ts", /(imports: \[[^\]]*)\]/, "$1{{Domain}}Module]"],
	["apps/api/src/migrations.ts", /^/, 'import { {{domain}}Migrations } from "./domains/{{folder}}/index.ts";\n'],
	["apps/api/src/migrations.ts", /\];/, ", {{domain}}Migrations];"],
	["apps/api/package.json", /("db:types": "[^"]+)"/, '$1 && node src/domains/{{folder}}/generate-types.ts"'],
	["packages/contracts/src/index.ts", /^/, 'export * from "./{{folder}}.ts";\n'],
	[
		"packages/contracts/src/permissions.ts",
		/^/,
		'import { type {{Domain}}Permission, {{domain}}Rules } from "./{{folder}}.ts";\n',
	],
	["packages/contracts/src/permissions.ts", /(type Permissions = [^;]+);/, "$1 | {{Domain}}Permission;"],
	["packages/contracts/src/permissions.ts", /(\.\.\.\w+Rules\(actor\))\]/, "$1, ...{{domain}}Rules(actor)]"],
	["apps/web/src/domains/index.ts", /^/, 'import { {{domain}} } from "./{{folder}}/index.tsx";\n'],
	["apps/web/src/domains/index.ts", /= \[/, "= [{{domain}}, "],
	["apps/admin/src/domains/index.ts", /^/, 'import { {{domain}} } from "./{{folder}}/index.tsx";\n'],
	["apps/admin/src/domains/index.ts", /= \[/, "= [{{domain}}, "],
];

export default function generator(plop: PlopTypes.NodePlopAPI): void {
	const camel = plop.getHelper("camelCase");
	const pascal = plop.getHelper("pascalCase");
	const kebab = plop.getHelper("kebabCase");
	const snake = plop.getHelper("snakeCase");
	const sentence = plop.getHelper("sentenceCase");
	const lower = plop.getHelper("lowerCase");

	plop.setGenerator("domain", {
		description: "A new domain with its first entity, registered in the API, the contracts, the web and the admin",
		prompts: [
			{ type: "input", name: "domainName", message: "Domain, such as billing" },
			{ type: "input", name: "entityName", message: "Its first entity, in the singular, such as invoice" },
			{
				type: "input",
				name: "pluralName",
				message: "The entity in the plural",
				default: ({ entityName }: { entityName: string }) => `${entityName}s`,
			},
		],
		actions: [
			(answers) => {
				const { domainName, entityName, pluralName } = answers as Record<string, string>;
				const word = lower(entityName);

				Object.assign(answers, {
					folder: kebab(domainName),
					domain: camel(domainName),
					Domain: pascal(domainName),
					group: sentence(domainName),
					entity: camel(entityName),
					Entity: pascal(entityName),
					word,
					anEntity: `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`,
					prefix: snake(entityName),
					idParam: `{${camel(entityName)}Id}`,
					entities: camel(pluralName),
					Entities: pascal(pluralName),
					file: kebab(pluralName),
					label: sentence(pluralName),
					words: lower(pluralName),
					table: `${snake(domainName)}_${snake(pluralName)}`,
					timestamp: new Date().toISOString().replace(/\D/g, "").slice(0, 14),
				});

				return "names";
			},
			{
				type: "addMany",
				destination: "{{turbo.paths.root}}",
				base: "templates",
				templateFiles: "templates/**/*.hbs",
			},
			...registrations.map(([path, pattern, template]) => ({
				type: "modify",
				path: `{{turbo.paths.root}}/${path}`,
				pattern,
				template,
			})),
			(answers) => {
				const { root } = (answers as { turbo: { paths: { root: string } } }).turbo.paths;

				execSync("pnpm format && pnpm db:types && pnpm api:generate", { cwd: root, stdio: "inherit" });

				return "formatted, table types and API client generated";
			},
		],
	});
}

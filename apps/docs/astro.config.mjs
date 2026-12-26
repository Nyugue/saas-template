import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

const { DOCS_SITE, DOCS_BASE, GITHUB_SERVER_URL, GITHUB_REPOSITORY } = process.env;
const repository = GITHUB_REPOSITORY && `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}`;

export default defineConfig({
	site: DOCS_SITE,
	base: DOCS_BASE,
	integrations: [
		starlight({
			title: "SaaS Template",
			customCss: ["./src/custom.css"],
			lastUpdated: true,
			social: repository ? [{ icon: "github", label: "GitHub", href: repository }] : [],
			editLink: repository ? { baseUrl: `${repository}/edit/main/apps/docs/` } : {},
			expressiveCode: {
				defaultProps: { wrap: true, overridesByLang: { bash: { frame: "none" } } },
				styleOverrides: { codePaddingInline: "1.75rem" },
			},
			sidebar: [
				{ label: "Start", items: ["start/setup", "start/tutorial"] },
				{
					label: "Concepts",
					items: ["concepts/structure", "concepts/tenancy", "concepts/contracts", "concepts/requests"],
				},
				{ label: "Access", items: ["concepts/permissions", "concepts/audit"] },
				{ label: "Operate", items: ["operate/deploy", "operate/observability"] },
			],
		}),
	],
});

import { IconBriefcase, IconBuildingSkyscraper } from "@tabler/icons-react";
import type { Domain } from "../domain.ts";
import { CompaniesPage } from "./companies.tsx";
import { DealsPage } from "./deals.tsx";

export const crm: Domain = {
	routes: [
		{ path: "deals", element: <DealsPage /> },
		{ path: "companies", element: <CompaniesPage /> },
	],
	nav: (root) => ({
		label: "CRM",
		items: [
			{ label: "Deals", href: `${root}/deals`, icon: <IconBriefcase /> },
			{ label: "Companies", href: `${root}/companies`, icon: <IconBuildingSkyscraper /> },
		],
	}),
};

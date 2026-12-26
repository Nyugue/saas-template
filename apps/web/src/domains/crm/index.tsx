import { IconBriefcase } from "@tabler/icons-react";
import type { Domain } from "../domain.ts";
import { DealsPage } from "./deals.tsx";

export const crm: Domain = {
	routes: [{ path: "deals", element: <DealsPage /> }],
	nav: (root) => ({
		label: "CRM",
		items: [{ label: "Deals", href: `${root}/deals`, icon: <IconBriefcase /> }],
	}),
};

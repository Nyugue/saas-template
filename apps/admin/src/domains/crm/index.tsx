import { type AdminCompany, type AdminDeal, DEAL_CURRENCY, type DealStage } from "@saas/contracts";
import { IconBriefcase, IconBuildingSkyscraper } from "@tabler/icons-react";
import { defineResource } from "mantine-admin-kit";
import { readOnly } from "../../read-only.ts";

const stages: { value: DealStage; label: string }[] = [
	{ value: "lead", label: "Lead" },
	{ value: "qualified", label: "Qualified" },
	{ value: "proposal", label: "Proposal" },
	{ value: "won", label: "Won" },
	{ value: "lost", label: "Lost" },
];

const deals = defineResource<AdminDeal>({
	...readOnly,
	name: "deals",
	group: "CRM",
	icon: <IconBriefcase />,
	title: "name",
	show: false,
	sort: { field: "createdAt", order: "DESC" },
	fields: [
		{ name: "name", label: "Name", type: "text", sortable: true },
		{ name: "stage", label: "Stage", type: "enum", options: stages, sortable: true },
		{ name: "amount", label: "Amount", type: "money", currency: DEAL_CURRENCY, sortable: true },
		{ name: "organizationId", label: "Organization", type: "relation", resource: "organizations" },
		{ name: "ownerId", label: "Owner", type: "relation", resource: "users" },
		{ name: "createdAt", label: "Created", type: "datetime", sortable: true },
	],
});

const companies = defineResource<AdminCompany>({
	...readOnly,
	name: "companies",
	group: "CRM",
	icon: <IconBuildingSkyscraper />,
	title: "name",
	show: false,
	sort: { field: "createdAt", order: "DESC" },
	fields: [
		{ name: "name", label: "Name", type: "text", sortable: true },
		{ name: "website", label: "Website", type: "url" },
		{ name: "organizationId", label: "Organization", type: "relation", resource: "organizations" },
		{ name: "createdAt", label: "Created", type: "datetime", sortable: true },
	],
});

export const crm = [deals, companies];

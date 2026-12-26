import type { AdminMembership, AdminOrganization, AdminUser } from "@saas/contracts";
import { IconBuilding, IconUsers } from "@tabler/icons-react";
import type { QueryClient } from "@tanstack/react-query";
import { Admin, defineResource } from "mantine-admin-kit";
import type { AuthProvider, DataProvider } from "ra-core";
import { domains } from "./domains/index.ts";
import { readOnly } from "./read-only.ts";

const users = defineResource<AdminUser>({
	...readOnly,
	name: "users",
	icon: <IconUsers />,
	title: ({ name, email }) => name ?? email,
	sort: { field: "createdAt", order: "DESC" },
	fields: [
		{ name: "email", label: "Email", type: "text", sortable: true },
		{ name: "name", label: "Name", type: "text", sortable: true },
		{ name: "isPlatformAdmin", label: "Platform admin", type: "boolean" },
		{ name: "createdAt", label: "Created", type: "datetime", sortable: true },
	],
});

const organizations = defineResource<AdminOrganization>({
	...readOnly,
	name: "organizations",
	icon: <IconBuilding />,
	title: "name",
	sort: { field: "createdAt", order: "DESC" },
	fields: [
		{ name: "name", label: "Name", type: "text", sortable: true },
		{ name: "memberCount", label: "Members", type: "number", sortable: true },
		{ name: "createdAt", label: "Created", type: "datetime", sortable: true },
	],
});

const memberships = defineResource<AdminMembership>({
	...readOnly,
	name: "memberships",
	list: false,
	show: false,
	sort: { field: "createdAt", order: "DESC" },
	fields: [
		{ name: "userId", label: "User", type: "relation", resource: "users" },
		{ name: "organizationId", label: "Organization", type: "relation", resource: "organizations" },
		{ name: "role", label: "Role", type: "text", sortable: true },
		{ name: "createdAt", label: "Since", type: "datetime", sortable: true },
	],
});

export function App(providers: { dataProvider: DataProvider; authProvider: AuthProvider; queryClient: QueryClient }) {
	return (
		<Admin
			{...providers}
			requireAuth
			title="SaaS Template admin"
			defaultColorScheme="auto"
			resources={[users, organizations, memberships, ...domains.flat()]}
		/>
	);
}

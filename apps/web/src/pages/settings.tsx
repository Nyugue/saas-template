import { abilityFor } from "@saas/contracts";
import { SettingsLayout } from "mantine-blocks";
import { Outlet, useLocation } from "react-router";
import { useApi, useOrganizationId } from "../services.ts";

export function SettingsPage() {
	const { pathname } = useLocation();

	const api = useApi();
	const me = api.useQuery("get", "/api/me");

	const organizationId = useOrganizationId();
	const organization = api.useQuery("get", "/api/organizations/{organizationId}", {
		params: { path: { organizationId } },
	});

	const root = `/organizations/${organizationId}/settings`;
	const ability = me.data && organization.data && abilityFor({ id: me.data.id, role: organization.data.role });

	return (
		<SettingsLayout
			sections={[
				{ label: "Account", items: [{ label: "Profile", href: `${root}/profile` }] },
				{
					label: "Organization",
					items: [
						{ label: "Members", href: `${root}/members` },
						{ label: "Audit log", href: `${root}/audit-log`, hidden: !ability?.can("read", "AuditEntry") },
					],
				},
			]}
			currentPath={pathname}
			backHref={root}
		>
			<Outlet />
		</SettingsLayout>
	);
}

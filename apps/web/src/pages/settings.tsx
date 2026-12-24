import { SettingsLayout } from "mantine-blocks";
import { Outlet, useLocation } from "react-router";
import { useOrganizationId } from "../services.ts";

export function SettingsPage() {
	const { pathname } = useLocation();

	const root = `/organizations/${useOrganizationId()}/settings`;

	return (
		<SettingsLayout
			sections={[
				{ label: "Account", items: [{ label: "Profile", href: `${root}/profile` }] },
				{ label: "Organization", items: [{ label: "Members", href: `${root}/members` }] },
			]}
			currentPath={pathname}
			backHref={root}
		>
			<Outlet />
		</SettingsLayout>
	);
}

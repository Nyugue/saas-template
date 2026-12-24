import { SettingsLayout } from "mantine-blocks";
import { Outlet, useLocation } from "react-router";
import { useOrganizationId } from "../services.ts";

export function SettingsPage() {
	const { pathname } = useLocation();

	const root = `/organizations/${useOrganizationId()}/settings`;

	return (
		<SettingsLayout
			sections={[{ label: "Account", items: [{ label: "Profile", href: `${root}/profile` }] }]}
			currentPath={pathname}
			backHref={root}
		>
			<Outlet />
		</SettingsLayout>
	);
}

import { IconHome, IconSettings } from "@tabler/icons-react";
import { AppFrame, AsyncState, UserMenu } from "mantine-blocks";
import { WorkspaceSwitcher } from "mantine-saas-kit";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { domains } from "../domains/index.ts";
import { useApi, useAuth, useOrganizationId } from "../services.ts";

export function AppLayout() {
	const auth = useAuth();
	const api = useApi();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const organizationId = useOrganizationId();

	const me = api.useQuery("get", "/api/me");
	const organizations = api.useQuery("get", "/api/organizations");

	const root = `/organizations/${organizationId}`;

	return (
		<AsyncState query={[me, organizations]}>
			{([user, { data }]) => {
				if (!data.some(({ id }) => id === organizationId)) {
					return <Navigate to="/" replace />;
				}

				return (
					<AppFrame
						title="SaaS Template"
						switcher={
							<WorkspaceSwitcher
								label="Organizations"
								createLabel="Create an organization"
								searchPlaceholder="Search organizations"
								nothingFoundLabel="No organization matches"
								workspaces={data.map(({ id, name, role }) => ({ id, name, description: role }))}
								value={organizationId}
								onChange={(id) => navigate(`/organizations/${id}`)}
								onCreate={() => navigate("/organizations/new")}
							/>
						}
						sections={[
							{ items: [{ label: "Home", href: root, icon: <IconHome /> }] },
							...domains.map(({ nav }) => nav(root)),
						]}
						bottomSections={[{ items: [{ label: "Settings", href: `${root}/settings`, icon: <IconSettings /> }] }]}
						currentPath={pathname}
						userMenu={<UserMenu user={{ name: user.name ?? user.email, email: user.email }} onSignOut={auth.signOut} />}
					>
						<Outlet />
					</AppFrame>
				);
			}}
		</AsyncState>
	);
}

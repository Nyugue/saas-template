import { AsyncState } from "mantine-blocks";
import { WorkspacePicker } from "mantine-saas-kit";
import { Navigate, useNavigate } from "react-router";
import { useApi, useAuth } from "../services.ts";

export function OrganizationsPage() {
	const auth = useAuth();
	const api = useApi();
	const navigate = useNavigate();

	const me = api.useQuery("get", "/api/me");
	const organizations = api.useQuery("get", "/api/organizations");

	return (
		<AsyncState query={organizations}>
			{({ data }) => {
				if (data.length === 1 && data[0]) {
					return <Navigate to={`/organizations/${data[0].id}`} replace />;
				}

				return (
					<WorkspacePicker
						title={data.length === 0 ? "Create your first organization" : "Pick an organization"}
						description={data.length === 0 ? "It holds your team and its work." : undefined}
						createLabel="Create an organization"
						searchPlaceholder="Search organizations"
						nothingFoundLabel="No organization matches"
						workspaces={data.map(({ id, name, role }) => ({ id, name, description: role }))}
						onPick={(id) => navigate(`/organizations/${id}`)}
						createHref="/organizations/new"
						{...(me.data && { email: me.data.email, name: me.data.name ?? me.data.email })}
						onSignOut={auth.signOut}
					/>
				);
			}}
		</AsyncState>
	);
}

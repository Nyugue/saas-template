import { useQueryClient } from "@tanstack/react-query";
import { CreateWorkspaceCard } from "mantine-saas-kit";
import { useNavigate } from "react-router";
import { useApi } from "../services.ts";

export function NewOrganizationPage() {
	const api = useApi();
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const create = api.useMutation("post", "/api/organizations");

	return (
		<CreateWorkspaceCard
			title="Create an organization"
			nameLabel="Name"
			missingNameMessage="Enter a name for the organization"
			submitLabel="Create"
			workspacesLabel="Back to your organizations"
			workspacesHref="/"
			w="100%"
			maw={440}
			onSubmit={async (body) => {
				const { id } = await create.mutateAsync({ body });

				await queryClient.refetchQueries({ queryKey: api.queryOptions("get", "/api/organizations").queryKey });

				await navigate(`/organizations/${id}`);
			}}
		/>
	);
}

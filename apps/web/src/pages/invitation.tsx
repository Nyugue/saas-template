import { useQueryClient } from "@tanstack/react-query";
import { AsyncState } from "mantine-blocks";
import { AcceptInviteCard } from "mantine-saas-kit";
import { useNavigate, useParams } from "react-router";
import { useApi, useAuth } from "../services.ts";

export function InvitationPage() {
	const auth = useAuth();
	const api = useApi();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { organizationId = "", token = "" } = useParams();

	const body = { organizationId, token };

	const invitation = api.useQuery("post", "/api/invitations/preview", { body }, { staleTime: "static" });
	const accept = api.useMutation("post", "/api/invitations/accept");

	return (
		<AsyncState
			query={invitation}
			errorTitle="You can't use this invitation"
			retryLabel="Use another account"
			onRetry={auth.signOut}
		>
			{({ organizationName, inviterName, inviterEmail, role, email, expired }) => (
				<AcceptInviteCard
					workspace={{ name: organizationName }}
					invitedBy={{ name: inviterName ?? inviterEmail, email: inviterEmail }}
					memberRole={role === "admin" ? "Admin" : "Member"}
					email={email}
					expired={expired}
					w="100%"
					maw={440}
					onAccept={async () => {
						const { id } = await accept.mutateAsync({ body });

						await queryClient.refetchQueries({ queryKey: api.queryOptions("get", "/api/organizations").queryKey });

						await navigate(`/organizations/${id}`);
					}}
				/>
			)}
		</AsyncState>
	);
}

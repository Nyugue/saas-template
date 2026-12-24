import { createInvitationsSchema, updateMemberSchema } from "@saas/contracts";
import { AsyncState, PageHeader } from "mantine-blocks";
import { InviteMembers, MembersTable, type MembersTableProps, type Role } from "mantine-saas-kit";
import { useApi, useOrganizationId } from "../services.ts";

const roles: Role[] = [
	{ value: "owner", label: "Owner" },
	{ value: "admin", label: "Admin" },
	{ value: "member", label: "Member" },
];

const invitedRoles = roles.filter(({ value }) => value !== "owner");

const withOwnerLocked = roles.map((role) =>
	role.value === "owner" ? { ...role, disabledReason: "Only an owner can do that" } : role,
);

export function MembersPage() {
	const api = useApi();
	const path = { organizationId: useOrganizationId() };
	const params = { path };

	const me = api.useQuery("get", "/api/me");
	const organization = api.useQuery("get", "/api/organizations/{organizationId}", { params });
	const members = api.useQuery("get", "/api/organizations/{organizationId}/members", { params });
	const invitations = api.useQuery("get", "/api/organizations/{organizationId}/invitations", { params });

	const invite = api.useMutation("post", "/api/organizations/{organizationId}/invitations");
	const revoke = api.useMutation("delete", "/api/organizations/{organizationId}/invitations/{invitationId}");
	const changeRole = api.useMutation("patch", "/api/organizations/{organizationId}/members/{memberId}");
	const remove = api.useMutation("delete", "/api/organizations/{organizationId}/members/{memberId}");

	const send = (emails: string[], role: string) =>
		invite.mutateAsync({ params, body: createInvitationsSchema.parse({ emails, role }) });

	const manage: Partial<MembersTableProps> = {
		onRoleChange: ({ id }, role) =>
			changeRole.mutateAsync({
				params: { path: { ...path, memberId: String(id) } },
				body: updateMemberSchema.parse({ role }),
			}),
		onRemove: ({ id }) => remove.mutateAsync({ params: { path: { ...path, memberId: String(id) } } }),
		onResendInvite: ({ email, role }) => send([email], role),
		onRevokeInvite: ({ id }) => revoke.mutateAsync({ params: { path: { ...path, invitationId: String(id) } } }),
	};

	return (
		<AsyncState query={[me, organization, members, invitations]}>
			{([user, { role }, { data: people }, { data: invites }]) => {
				const rows = people.map(({ id, name, email, role }) => ({
					id,
					user: { name: name ?? email, email },
					role,
					status: "active" as const,
				}));

				if (role === "member") {
					return (
						<>
							<PageHeader title="Members" />
							<MembersTable members={rows} invites={invites} roles={roles} currentUserId={user.id} />
						</>
					);
				}

				return (
					<>
						<PageHeader title="Members">
							<InviteMembers
								roles={invitedRoles}
								defaultRole="member"
								members={rows}
								invites={invites}
								existingEmailsLabel={(emails) => `Already in the organization or invited: ${emails.join(", ")}.`}
								onSubmit={({ emails, role }) => send(emails, role)}
							/>
						</PageHeader>
						<MembersTable
							members={rows}
							invites={invites}
							roles={role === "owner" ? roles : withOwnerLocked}
							currentUserId={user.id}
							removeLabel={(name) => `Remove ${name} from the organization`}
							{...manage}
						/>
					</>
				);
			}}
		</AsyncState>
	);
}

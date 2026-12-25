import { abilityFor, createInvitationsSchema, refusal, roleSchema, subject, updateMemberSchema } from "@saas/contracts";
import { AsyncState, PageHeader, PermissionGate } from "mantine-blocks";
import { InviteMembers, MembersTable, type MembersTableProps, type Role } from "mantine-saas-kit";
import { useApi, useOrganizationId } from "../services.ts";

const roles: Role[] = [
	{ value: "owner", label: "Owner" },
	{ value: "admin", label: "Admin" },
	{ value: "member", label: "Member" },
];

const invitedRoles = roles.filter(({ value }) => value !== "owner");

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

	return (
		<AsyncState query={[me, organization, members, invitations]}>
			{([user, { role }, { data: people }, { data: invites }]) => {
				const ability = abilityFor({ id: user.id, role });

				const rows = people.map(({ id, name, email, role }) => ({
					id,
					user: { name: name ?? email, email },
					role,
					status: "active" as const,
				}));

				const access: MembersTableProps["access"] = (action, row) => {
					if (action === "resendInvite") {
						return { allowed: ability.can("create", "Invitation") };
					}

					if (action === "revokeInvite") {
						return { allowed: ability.can("delete", "Invitation") };
					}

					const verb = action === "roleChange" ? "update" : "delete";
					const member = subject("Member", { id: String(row.id), role: roleSchema.parse(row.role) });

					return { allowed: ability.can(verb, "Member"), disabledReason: refusal(ability, verb, member) };
				};

				const grantable = roles.map((option) => {
					// An empty id stands for any member but the user
					const granted = subject("Member", { id: "", role: roleSchema.parse(option.value) });
					const reason = ability.can("update", "Member") ? refusal(ability, "update", granted) : undefined;

					return { ...option, disabledReason: reason };
				});

				return (
					<>
						<PageHeader title="Members">
							<PermissionGate allowed={ability.can("create", "Invitation")}>
								<InviteMembers
									roles={invitedRoles}
									defaultRole="member"
									members={rows}
									invites={invites}
									existingEmailsLabel={(emails) => `Already in the organization or invited: ${emails.join(", ")}.`}
									onSubmit={({ emails, role }) => send(emails, role)}
								/>
							</PermissionGate>
						</PageHeader>
						<MembersTable
							members={rows}
							invites={invites}
							roles={grantable}
							currentUserId={user.id}
							access={access}
							removeLabel={(name) => `Remove ${name} from the organization`}
							onRoleChange={({ id }, role) =>
								changeRole.mutateAsync({
									params: { path: { ...path, memberId: String(id) } },
									body: updateMemberSchema.parse({ role }),
								})
							}
							onRemove={({ id }) => remove.mutateAsync({ params: { path: { ...path, memberId: String(id) } } })}
							onResendInvite={({ email, role }) => send([email], role)}
							onRevokeInvite={({ id }) =>
								revoke.mutateAsync({ params: { path: { ...path, invitationId: String(id) } } })
							}
						/>
					</>
				);
			}}
		</AsyncState>
	);
}

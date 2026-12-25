import { hash, randomBytes, randomUUIDv7 } from "node:crypto";
import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { MailError, Mailer } from "@nestjs/mail";
import { NonRetryableMessageError, OnOutboxMessage, Outbox, type OutboxHandlerContext } from "@nestjs/outbox";
import {
	type CreateInvitations,
	type InvitationId,
	type InvitationLink,
	invitationLinkSchema,
	type Organization,
	type OrganizationId,
	type UserId,
} from "@saas/contracts";
import { Database } from "@saas/core";
import { sql } from "kysely";
import { InvitationMail } from "./invitation.mail.tsx";
import type { IdentityTables, UserRow } from "./tables.ts";

const SEND = "identity.invitation.send";
const UNUSABLE = "This invitation can no longer be used. Ask for a new one.";

const inAWeek = sql<Date>`now() + interval '7 days'`;

@Injectable()
export class InvitationsService {
	constructor(
		private readonly database: Database,
		private readonly outbox: Outbox,
		private readonly mailer: Mailer,
	) {}

	private get db() {
		return this.database.tx<IdentityTables>();
	}

	list(organizationId: OrganizationId) {
		return this.db
			.selectFrom("identity_invitations")
			.select(["id", "email", "role"])
			.where("tenant_id", "=", organizationId)
			.orderBy("email")
			.execute();
	}

	async create(organizationId: OrganizationId, userId: UserId, { emails, role }: CreateInvitations) {
		const invitations = await this.db
			.insertInto("identity_invitations")
			.values(
				[...new Set(emails)].map((email) => ({
					id: randomUUIDv7() as InvitationId,
					tenant_id: organizationId,
					email,
					role,
					invited_by: userId,
					expires_at: inAWeek,
				})),
			)
			.onConflict((conflict) =>
				conflict.columns(["tenant_id", "email"]).doUpdateSet({ role, invited_by: userId, expires_at: inAWeek }),
			)
			.returning(["id", "email", "role"])
			.execute();

		await this.outbox.add(
			this.database.tx(),
			invitations.map(({ id }) => ({ topic: SEND, payload: { organizationId, invitationId: id } })),
		);

		return invitations;
	}

	revoke(organizationId: OrganizationId, invitationId: InvitationId) {
		return this.db
			.deleteFrom("identity_invitations")
			.where("tenant_id", "=", organizationId)
			.where("id", "=", invitationId)
			.returning(["id", "email", "role"])
			.executeTakeFirstOrThrow(() => new NotFoundException());
	}

	find(user: UserRow, { organizationId, token }: InvitationLink) {
		return this.database.asTenant(organizationId, async () => {
			const invitation = await this.db
				.selectFrom("identity_invitations as invitation")
				.innerJoin("identity_organizations as organization", "organization.id", "invitation.tenant_id")
				.innerJoin("identity_users as inviter", "inviter.id", "invitation.invited_by")
				.select([
					"invitation.email",
					"invitation.role",
					"organization.name as organizationName",
					"inviter.name as inviterName",
					"inviter.email as inviterEmail",
					sql<boolean>`invitation.expires_at < now()`.as("expired"),
				])
				.where("invitation.tenant_id", "=", organizationId)
				.where("invitation.token_hash", "=", hash("sha256", token))
				.executeTakeFirstOrThrow(() => new NotFoundException(UNUSABLE));

			if (invitation.email !== user.email.toLowerCase()) {
				throw new ForbiddenException("This invitation was sent to another email address. Sign in with that one.");
			}

			return invitation;
		});
	}

	accept(user: UserRow, { organizationId, token }: InvitationLink): Promise<Organization> {
		return this.database.asTenant(organizationId, async () => {
			const invitation = await this.db
				.deleteFrom("identity_invitations as invitation")
				.using("identity_organizations as organization")
				.where("invitation.tenant_id", "=", organizationId)
				.whereRef("organization.id", "=", "invitation.tenant_id")
				.where("invitation.token_hash", "=", hash("sha256", token))
				.where("invitation.email", "=", user.email.toLowerCase())
				.where("invitation.expires_at", ">", sql<Date>`now()`)
				.returning(["invitation.role", "organization.name"])
				.executeTakeFirstOrThrow(() => new NotFoundException(UNUSABLE));

			const { role } = await this.db
				.insertInto("identity_memberships")
				.values({ tenant_id: organizationId, user_id: user.id, role: invitation.role })
				.onConflict((conflict) =>
					conflict
						.columns(["tenant_id", "user_id"])
						.doUpdateSet({ role: (membership) => membership.ref("identity_memberships.role") }),
				)
				.returning("role")
				.executeTakeFirstOrThrow();

			return { id: organizationId, name: invitation.name, role };
		});
	}

	@OnOutboxMessage(SEND, { consumer: "invitation-mail" })
	async send(
		{ organizationId, invitationId }: { organizationId: OrganizationId; invitationId: InvitationId },
		{ signal }: OutboxHandlerContext,
	) {
		const token = randomBytes(32).toString("base64url");

		const invitation = await this.database.asTenant(organizationId, () =>
			this.db
				.updateTable("identity_invitations as invitation")
				.from("identity_organizations as organization")
				.from("identity_users as inviter")
				.set({ token_hash: hash("sha256", token) })
				.where("invitation.tenant_id", "=", organizationId)
				.where("invitation.id", "=", invitationId)
				.whereRef("organization.id", "=", "invitation.tenant_id")
				.whereRef("inviter.id", "=", "invitation.invited_by")
				.returning([
					"invitation.email",
					"organization.name as organization",
					"inviter.name as inviterName",
					"inviter.email as inviterEmail",
				])
				.executeTakeFirst(),
		);

		if (!invitation) {
			return;
		}

		try {
			await this.mailer.send(InvitationMail, {
				to: invitation.email,
				data: { ...invitation, ...invitationLinkSchema.encode({ organizationId, token }) },
				signal,
			});
		} catch (error) {
			if (error instanceof MailError && error.permanent) {
				throw new NonRetryableMessageError(error.message, { cause: error });
			}

			throw error;
		}
	}
}

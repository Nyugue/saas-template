import { randomUUIDv7 } from "node:crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Mailer } from "@nestjs/mail";
import { OnOutboxMessage, Outbox, type OutboxHandlerContext } from "@nestjs/outbox";
import {
	type AdminDealList,
	type AdminDealQuery,
	type CompanyId,
	type CreateDeal,
	type Deal,
	type DealId,
	type DealList,
	type DealQuery,
	type OrganizationId,
	organizationIdSchema,
	type UpdateDeal,
	type UserId,
} from "@saas/contracts";
import { contains, Database, pageOf } from "@saas/core";
import { DealWonMail } from "@saas/mail";
import { sql } from "kysely";
import type { CrmTables } from "./tables.ts";

const WON = "crm.deal.won";

const columns = [
	"id",
	"name",
	"amount",
	"stage",
	"owner_id as ownerId",
	"company_id as companyId",
	"created_at as createdAt",
] as const;

@Injectable()
export class DealsService {
	constructor(
		private readonly database: Database,
		private readonly outbox: Outbox,
		private readonly mailer: Mailer,
	) {}

	private get db() {
		return this.database.tx<CrmTables>();
	}

	list(organizationId: OrganizationId, { q, ...page }: DealQuery): Promise<DealList> {
		const deals = this.db.selectFrom("crm_deals").select(columns).where("tenant_id", "=", organizationId);

		return pageOf(q ? deals.where("name", "ilike", contains(q)) : deals, page);
	}

	listEverywhere({ q, organizationId, ownerId, ...page }: AdminDealQuery): Promise<AdminDealList> {
		let deals = this.db.selectFrom("crm_deals").select([...columns, "tenant_id as organizationId"]);

		if (q) {
			deals = deals.where("name", "ilike", contains(q));
		}

		if (organizationId) {
			deals = deals.where("tenant_id", "=", organizationId);
		}

		if (ownerId) {
			deals = deals.where("owner_id", "=", ownerId);
		}

		return pageOf(deals, page);
	}

	find(organizationId: OrganizationId, dealId: DealId): Promise<Deal> {
		return this.db
			.selectFrom("crm_deals")
			.select(columns)
			.where("tenant_id", "=", organizationId)
			.where("id", "=", dealId)
			.executeTakeFirstOrThrow(() => new NotFoundException());
	}

	async create(organizationId: OrganizationId, { ownerId, companyId, ...values }: CreateDeal): Promise<Deal> {
		await this.requireMember(organizationId, ownerId);
		await this.requireCompany(organizationId, companyId);

		const deal = await this.db
			.insertInto("crm_deals")
			.values({
				...values,
				id: randomUUIDv7() as DealId,
				tenant_id: organizationId,
				owner_id: ownerId,
				company_id: companyId,
			})
			.returning(columns)
			.executeTakeFirstOrThrow();

		await this.announce(organizationId, deal);

		return deal;
	}

	async update(
		organizationId: OrganizationId,
		before: Deal,
		{ ownerId, companyId, ...values }: UpdateDeal,
	): Promise<Deal> {
		await this.requireMember(organizationId, ownerId);
		await this.requireCompany(organizationId, companyId);

		const deal = await this.db
			.updateTable("crm_deals")
			.set({
				...values,
				...(ownerId !== undefined && { owner_id: ownerId }),
				...(companyId !== undefined && { company_id: companyId }),
				updated_at: sql`now()`,
			})
			.where("tenant_id", "=", organizationId)
			.where("id", "=", before.id)
			.returning(columns)
			.executeTakeFirstOrThrow(() => new NotFoundException());

		if (before.stage !== deal.stage) {
			await this.announce(organizationId, deal);
		}

		return deal;
	}

	async remove(organizationId: OrganizationId, dealId: DealId) {
		await this.db.deleteFrom("crm_deals").where("tenant_id", "=", organizationId).where("id", "=", dealId).execute();
	}

	@OnOutboxMessage(WON, { consumer: "deal-won-mail" })
	async sendWonMail(
		{ organizationId, dealId }: { organizationId: OrganizationId; dealId: DealId },
		{ signal }: OutboxHandlerContext,
	) {
		const deal = await this.database.asTenant(organizationId, () =>
			this.db
				.selectFrom("crm_deals as deal")
				.innerJoin("identity_users as owner", "owner.id", "deal.owner_id")
				.innerJoin("identity_organizations as organization", "organization.id", "deal.tenant_id")
				.select(["deal.name as deal", "deal.amount", "owner.email", "organization.name as organization"])
				.where("deal.tenant_id", "=", organizationId)
				.where("deal.id", "=", dealId)
				.executeTakeFirst(),
		);

		if (!deal) {
			return;
		}

		await this.mailer.send(DealWonMail, {
			to: deal.email,
			data: { ...deal, organizationId: organizationIdSchema.encode(organizationId) },
			signal,
		});
	}

	private async requireMember(organizationId: OrganizationId, userId: UserId | null | undefined) {
		if (!userId) {
			return;
		}

		const member = await this.db
			.selectFrom("identity_memberships")
			.select("user_id")
			.where("tenant_id", "=", organizationId)
			.where("user_id", "=", userId)
			.executeTakeFirst();

		if (!member) {
			throw new BadRequestException("The owner must be a member of the organization");
		}
	}

	private async requireCompany(organizationId: OrganizationId, companyId: CompanyId | null | undefined) {
		if (!companyId) {
			return;
		}

		const company = await this.db
			.selectFrom("crm_companies")
			.select("id")
			.where("tenant_id", "=", organizationId)
			.where("id", "=", companyId)
			.executeTakeFirst();

		if (!company) {
			throw new BadRequestException("The company does not exist in the organization");
		}
	}

	private async announce(organizationId: OrganizationId, { id, stage, ownerId }: Deal) {
		if (stage !== "won" || !ownerId) {
			return;
		}

		await this.outbox.add(this.database.tx(), { topic: WON, payload: { organizationId, dealId: id } });
	}
}

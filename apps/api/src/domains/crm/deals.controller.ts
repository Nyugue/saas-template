import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { Audit, changesBetween } from "@saas/audit";
import {
	type Ability,
	createDealSchema,
	dealIdSchema,
	dealListSchema,
	dealQuerySchema,
	dealSchema,
	type Organization,
	organizationIdSchema,
	subject,
	updateDealSchema,
} from "@saas/contracts";
import { authorize, Can, CurrentAbility, CurrentOrganization, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { DealsService } from "./deals.service.ts";

class DealDto extends createZodDto(dealSchema, { codec: true }) {}
class DealListDto extends createZodDto(dealListSchema, { codec: true }) {}
class DealQueryDto extends createZodDto(dealQuerySchema) {}
class CreateDealDto extends createZodDto(createDealSchema) {}
class UpdateDealDto extends createZodDto(updateDealSchema) {}
class DealParamsDto extends createZodDto(z.object({ organizationId: organizationIdSchema, dealId: dealIdSchema })) {}

@Controller("organizations/:organizationId/deals")
export class DealsController {
	constructor(
		private readonly deals: DealsService,
		private readonly audit: Audit,
	) {}

	@Get()
	@Can(["read", "Deal"])
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: DealListDto })
	list(@CurrentOrganization() organization: Organization, @Query() query: DealQueryDto) {
		return this.deals.list(organization.id, query);
	}

	@Post()
	@Can(["create", "Deal"])
	@OrganizationIdParam()
	@ZodResponse({ status: 201, type: DealDto })
	async create(@CurrentOrganization() organization: Organization, @Body() body: CreateDealDto) {
		const deal = await this.deals.create(organization.id, body);

		this.audit.detail({ label: deal.name });

		return deal;
	}

	@Patch(":dealId")
	@Can(["update", "Deal"])
	@ZodResponse({ status: 200, type: DealDto })
	async update(
		@CurrentOrganization() organization: Organization,
		@CurrentAbility() ability: Ability,
		@Param() { dealId }: DealParamsDto,
		@Body() body: UpdateDealDto,
	) {
		const before = await this.deals.find(organization.id, dealId);

		authorize(ability, "update", subject("Deal", before));

		const deal = await this.deals.update(organization.id, before, body);

		this.audit.detail({
			label: deal.name,
			changes: changesBetween(dealSchema.encode(before), dealSchema.encode(deal)),
		});

		return deal;
	}

	@Delete(":dealId")
	@Can(["delete", "Deal"])
	@ZodResponse({ status: 200, type: DealDto })
	async remove(
		@CurrentOrganization() organization: Organization,
		@CurrentAbility() ability: Ability,
		@Param() { dealId }: DealParamsDto,
	) {
		const deal = await this.deals.find(organization.id, dealId);

		authorize(ability, "delete", subject("Deal", deal));

		await this.deals.remove(organization.id, dealId);

		this.audit.detail({ label: deal.name });

		return deal;
	}
}

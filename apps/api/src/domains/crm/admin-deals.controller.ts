import { Controller, Get, Query } from "@nestjs/common";
import { adminDealListSchema, adminDealQuerySchema } from "@saas/contracts";
import { PlatformAdminOnly } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { DealsService } from "./deals.service.ts";

class AdminDealListDto extends createZodDto(adminDealListSchema, { codec: true }) {}
class AdminDealQueryDto extends createZodDto(adminDealQuerySchema) {}

@Controller("admin/deals")
@PlatformAdminOnly()
export class AdminDealsController {
	constructor(private readonly deals: DealsService) {}

	@Get()
	@ZodResponse({ status: 200, type: AdminDealListDto })
	list(@Query() query: AdminDealQueryDto) {
		return this.deals.listEverywhere(query);
	}
}

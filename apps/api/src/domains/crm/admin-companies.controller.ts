import { Controller, Get, Query } from "@nestjs/common";
import { adminCompanyListSchema, adminCompanyQuerySchema } from "@saas/contracts";
import { PlatformAdminOnly } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { CompaniesService } from "./companies.service.ts";

class AdminCompanyListDto extends createZodDto(adminCompanyListSchema, { codec: true }) {}
class AdminCompanyQueryDto extends createZodDto(adminCompanyQuerySchema) {}

@Controller("admin/companies")
@PlatformAdminOnly()
export class AdminCompaniesController {
	constructor(private readonly companies: CompaniesService) {}

	@Get()
	@ZodResponse({ status: 200, type: AdminCompanyListDto })
	list(@Query() query: AdminCompanyQueryDto) {
		return this.companies.listEverywhere(query);
	}
}

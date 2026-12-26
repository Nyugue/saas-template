import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { Audit, changesBetween } from "@saas/audit";
import {
	companyIdSchema,
	companyListSchema,
	companyQuerySchema,
	companySchema,
	createCompanySchema,
	type Organization,
	organizationIdSchema,
	updateCompanySchema,
} from "@saas/contracts";
import { Can, CurrentOrganization, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { z } from "zod";
import { CompaniesService } from "./companies.service.ts";

class CompanyDto extends createZodDto(companySchema, { codec: true }) {}
class CompanyListDto extends createZodDto(companyListSchema, { codec: true }) {}
class CompanyQueryDto extends createZodDto(companyQuerySchema) {}
class CreateCompanyDto extends createZodDto(createCompanySchema) {}
class UpdateCompanyDto extends createZodDto(updateCompanySchema) {}

class CompanyParamsDto extends createZodDto(
	z.object({ organizationId: organizationIdSchema, companyId: companyIdSchema }),
) {}

@Controller("organizations/:organizationId/companies")
export class CompaniesController {
	constructor(
		private readonly companies: CompaniesService,
		private readonly audit: Audit,
	) {}

	@Get()
	@Can(["read", "Company"])
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: CompanyListDto })
	list(@CurrentOrganization() organization: Organization, @Query() query: CompanyQueryDto) {
		return this.companies.list(organization.id, query);
	}

	@Post()
	@Can(["create", "Company"])
	@OrganizationIdParam()
	@ZodResponse({ status: 201, type: CompanyDto })
	async create(@CurrentOrganization() organization: Organization, @Body() body: CreateCompanyDto) {
		const company = await this.companies.create(organization.id, body);

		this.audit.detail({ label: company.name });

		return company;
	}

	@Patch(":companyId")
	@Can(["update", "Company"])
	@ZodResponse({ status: 200, type: CompanyDto })
	async update(
		@CurrentOrganization() organization: Organization,
		@Param() { companyId }: CompanyParamsDto,
		@Body() body: UpdateCompanyDto,
	) {
		const before = await this.companies.find(organization.id, companyId);
		const company = await this.companies.update(organization.id, companyId, body);

		this.audit.detail({
			label: company.name,
			changes: changesBetween(companySchema.encode(before), companySchema.encode(company)),
		});

		return company;
	}

	@Delete(":companyId")
	@Can(["delete", "Company"])
	@ZodResponse({ status: 200, type: CompanyDto })
	async remove(@CurrentOrganization() organization: Organization, @Param() { companyId }: CompanyParamsDto) {
		const company = await this.companies.find(organization.id, companyId);

		await this.companies.remove(organization.id, companyId);

		this.audit.detail({ label: company.name });

		return company;
	}
}

import { Module } from "@nestjs/common";
import { AuditModule } from "@saas/audit";
import { AdminCompaniesController } from "./admin-companies.controller.ts";
import { AdminDealsController } from "./admin-deals.controller.ts";
import { CompaniesController } from "./companies.controller.ts";
import { CompaniesService } from "./companies.service.ts";
import { DealsController } from "./deals.controller.ts";
import { DealsService } from "./deals.service.ts";

@Module({
	imports: [AuditModule],
	controllers: [CompaniesController, DealsController, AdminCompaniesController, AdminDealsController],
	providers: [CompaniesService, DealsService],
})
export class CrmModule {}

import { Module } from "@nestjs/common";
import { AuditModule } from "@saas/audit";
import { AdminDealsController } from "./admin-deals.controller.ts";
import { DealsController } from "./deals.controller.ts";
import { DealsService } from "./deals.service.ts";

@Module({ imports: [AuditModule], controllers: [DealsController, AdminDealsController], providers: [DealsService] })
export class CrmModule {}

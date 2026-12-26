import { Controller, Get, Query } from "@nestjs/common";
import { auditEntryListSchema, auditEntryQuerySchema, type Organization } from "@saas/contracts";
import { Can, CurrentOrganization, OrganizationIdParam } from "@saas/core";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { Audit } from "./audit.ts";

class AuditEntryListDto extends createZodDto(auditEntryListSchema, { codec: true }) {}
class AuditEntryQueryDto extends createZodDto(auditEntryQuerySchema) {}

@Controller("organizations/:organizationId/audit-entries")
export class AuditController {
	constructor(private readonly audit: Audit) {}

	@Get()
	@Can(["read", "AuditEntry"])
	@OrganizationIdParam()
	@ZodResponse({ status: 200, type: AuditEntryListDto })
	list(@CurrentOrganization() organization: Organization, @Query() query: AuditEntryQueryDto) {
		return this.audit.list(organization.id, query);
	}
}

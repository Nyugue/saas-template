import { randomUUIDv7 } from "node:crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import type {
	AdminCompanyList,
	AdminCompanyQuery,
	Company,
	CompanyId,
	CompanyList,
	CompanyQuery,
	CreateCompany,
	OrganizationId,
	UpdateCompany,
} from "@saas/contracts";
import { contains, Database, pageOf } from "@saas/core";
import { sql } from "kysely";
import type { CrmTables } from "./tables.ts";

const columns = ["id", "name", "website", "created_at as createdAt"] as const;

@Injectable()
export class CompaniesService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<CrmTables>();
	}

	list(organizationId: OrganizationId, { q, ...page }: CompanyQuery): Promise<CompanyList> {
		const companies = this.db.selectFrom("crm_companies").select(columns).where("tenant_id", "=", organizationId);

		return pageOf(q ? companies.where("name", "ilike", contains(q)) : companies, page);
	}

	listEverywhere({ q, organizationId, ...page }: AdminCompanyQuery): Promise<AdminCompanyList> {
		let companies = this.db.selectFrom("crm_companies").select([...columns, "tenant_id as organizationId"]);

		if (q) {
			companies = companies.where("name", "ilike", contains(q));
		}

		if (organizationId) {
			companies = companies.where("tenant_id", "=", organizationId);
		}

		return pageOf(companies, page);
	}

	find(organizationId: OrganizationId, companyId: CompanyId): Promise<Company> {
		return this.db
			.selectFrom("crm_companies")
			.select(columns)
			.where("tenant_id", "=", organizationId)
			.where("id", "=", companyId)
			.executeTakeFirstOrThrow(() => new NotFoundException());
	}

	create(organizationId: OrganizationId, values: CreateCompany): Promise<Company> {
		return this.db
			.insertInto("crm_companies")
			.values({ ...values, id: randomUUIDv7() as CompanyId, tenant_id: organizationId })
			.returning(columns)
			.executeTakeFirstOrThrow();
	}

	update(organizationId: OrganizationId, companyId: CompanyId, values: UpdateCompany): Promise<Company> {
		return this.db
			.updateTable("crm_companies")
			.set({ ...values, updated_at: sql`now()` })
			.where("tenant_id", "=", organizationId)
			.where("id", "=", companyId)
			.returning(columns)
			.executeTakeFirstOrThrow(() => new NotFoundException());
	}

	async remove(organizationId: OrganizationId, companyId: CompanyId) {
		await this.db
			.deleteFrom("crm_companies")
			.where("tenant_id", "=", organizationId)
			.where("id", "=", companyId)
			.execute();
	}
}

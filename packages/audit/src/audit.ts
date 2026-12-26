import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUIDv7 } from "node:crypto";
import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type {
	AuditChange,
	AuditEntryId,
	AuditEntryList,
	AuditEntryQuery,
	OrganizationId,
	UserId,
} from "@saas/contracts";
import { Can, Database, pageOf, type TenantRequest } from "@saas/core";
import { jsonObjectFrom } from "kysely/helpers/postgres";
import { from, lastValueFrom, type Observable } from "rxjs";
import type { AuditTables } from "./tables.ts";

interface AuditDetail {
	subjectId?: string | undefined;
	label?: string;
	changes?: AuditChange[];
}

interface NewAuditEntry extends AuditDetail {
	organizationId: OrganizationId;
	actorId: UserId | null;
	action: string;
	subject: string;
}

interface AuditedRequest extends TenantRequest {
	user?: { id: UserId };
	params: Record<string, string | undefined>;
}

export function changesBetween(before: Record<string, unknown>, after: Record<string, unknown>): AuditChange[] {
	return Object.entries(after).flatMap(([field, value]) =>
		before[field] === value ? [] : [{ field, before: before[field], after: value }],
	);
}

function idOf(response: unknown) {
	return typeof response === "object" && response !== null && "id" in response && typeof response.id === "string"
		? response.id
		: undefined;
}

@Injectable()
export class Audit {
	private readonly details = new AsyncLocalStorage<AuditDetail>();

	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<AuditTables>();
	}

	async record({ organizationId, actorId, action, subject, subjectId, label, changes = [] }: NewAuditEntry) {
		await this.db
			.insertInto("audit_entries")
			.values({
				id: randomUUIDv7() as AuditEntryId,
				tenant_id: organizationId,
				actor_id: actorId,
				action,
				subject,
				subject_id: subjectId ?? null,
				label: label ?? null,
				changes: JSON.stringify(changes),
			})
			.execute();
	}

	detail(detail: AuditDetail) {
		const collected = this.details.getStore();

		if (!collected) {
			throw new Error("Audit.detail() needs a route that changes an organization");
		}

		Object.assign(collected, detail);
	}

	async collect<Result>(work: () => Promise<Result>): Promise<[Result, AuditDetail]> {
		const detail: AuditDetail = {};

		return [await this.details.run(detail, work), detail];
	}

	list(organizationId: OrganizationId, page: AuditEntryQuery): Promise<AuditEntryList> {
		const entries = this.db
			.selectFrom("audit_entries as entry")
			.select((select) => [
				"entry.id",
				"entry.created_at as createdAt",
				"entry.action",
				"entry.subject",
				"entry.subject_id as subjectId",
				"entry.label",
				select.ref("entry.changes").$castTo<AuditChange[]>().as("changes"),
				jsonObjectFrom(
					select
						.selectFrom("identity_users as actor")
						.select(["actor.id", "actor.name", "actor.email"])
						.whereRef("actor.id", "=", "entry.actor_id"),
				).as("actor"),
			])
			.where("entry.tenant_id", "=", organizationId);

		return pageOf(entries, { ...page, sort: "id", order: "DESC" });
	}
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
	constructor(
		private readonly audit: Audit,
		private readonly reflector: Reflector,
	) {}

	intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
		const { user, organization, params } = context.switchToHttp().getRequest<AuditedRequest>();
		const [action, subject] = this.reflector.get(Can, context.getHandler()) ?? [];

		if (!user || !organization || !action || !subject || action === "read") {
			return next.handle();
		}

		const record = async () => {
			const [response, detail] = await this.audit.collect(() =>
				lastValueFrom(next.handle(), { defaultValue: undefined }),
			);

			const param = Object.entries(params).find(([name]) => name !== "organizationId")?.[1];

			await this.audit.record({
				organizationId: organization.id,
				actorId: user.id,
				action,
				subject,
				subjectId: param ?? idOf(response),
				...detail,
			});

			return response;
		};

		return from(record());
	}
}

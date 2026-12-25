import {
	type CallHandler,
	type ExecutionContext,
	Injectable,
	type NestInterceptor,
	NotFoundException,
	SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Database } from "@saas/core";
import { type Kysely, sql } from "kysely";
import { from, lastValueFrom, type Observable } from "rxjs";
import type { AuthenticatedRequest } from "./authentication.ts";
import type { IdentityTables } from "./tables.ts";

const PLATFORM_ADMIN_ONLY = "identity:platform-admin-only";

export const PlatformAdminOnly = () => SetMetadata(PLATFORM_ADMIN_ONLY, true);

@Injectable()
export class PlatformAdminInterceptor implements NestInterceptor {
	constructor(
		private readonly database: Database,
		private readonly reflector: Reflector,
	) {}

	async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
		if (!this.reflector.getAllAndOverride(PLATFORM_ADMIN_ONLY, [context.getHandler(), context.getClass()])) {
			return next.handle();
		}

		const { identity } = context.switchToHttp().getRequest<AuthenticatedRequest>();

		if (!identity) {
			throw new NotFoundException();
		}

		return from(
			this.database.systemTransaction(async () => {
				const db = this.database.tx<IdentityTables>();

				await db
					.updateTable("identity_platform_admins")
					.set({ provider_subject: identity.subject })
					.where("email", "=", identity.email.toLowerCase())
					.where("provider_subject", "is", null)
					.execute();

				await sql`SET TRANSACTION READ ONLY`.execute(db);

				await db
					.selectFrom("identity_platform_admins")
					.select("email")
					.where("provider_subject", "=", identity.subject)
					.executeTakeFirstOrThrow(() => new NotFoundException());

				return lastValueFrom(next.handle(), { defaultValue: undefined });
			}),
		);
	}
}

export async function addPlatformAdmin(db: Kysely<IdentityTables>, email: string): Promise<void> {
	await db
		.insertInto("identity_platform_admins")
		.values({ email: email.toLowerCase() })
		.onConflict((conflict) => conflict.doNothing())
		.execute();
}

export async function removePlatformAdmin(db: Kysely<IdentityTables>, email: string): Promise<void> {
	const address = email.toLowerCase();

	await db
		.deleteFrom("identity_platform_admins")
		.where(({ or, eb, selectFrom }) =>
			or([
				eb("email", "=", address),
				eb(
					"provider_subject",
					"in",
					selectFrom("identity_users").select("provider_subject").where(sql`lower(email)`, "=", address),
				),
			]),
		)
		.execute();
}

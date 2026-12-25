import {
	type CallHandler,
	type DynamicModule,
	type ExecutionContext,
	Inject,
	Injectable,
	Module,
	type NestInterceptor,
	type OnApplicationShutdown,
} from "@nestjs/common";
import { OutboxModule, OutboxStorage } from "@nestjs/outbox";
import { fromKysely, PostgresOutboxStore } from "@nestjs/outbox/postgres";
import { ClsPluginTransactional, InjectTransactionHost, TransactionHost } from "@nestjs-cls/transactional";
import { TransactionalAdapterKysely } from "@nestjs-cls/transactional-adapter-kysely";
import { type Kysely, sql } from "kysely";
import { ClsModule } from "nestjs-cls";
import { from, lastValueFrom, type Observable } from "rxjs";
import { createDatabase } from "./database.ts";

const APP_CONNECTION = Symbol("APP_CONNECTION");
const SYSTEM_CONNECTION = Symbol("SYSTEM_CONNECTION");
const SYSTEM = "system";
const TENANT_SETTING = "app.tenant_id";
const USER_SETTING = "app.user_id";

@Injectable()
export class Database {
	constructor(
		private readonly app: TransactionHost<TransactionalAdapterKysely>,
		@InjectTransactionHost(SYSTEM) private readonly system: TransactionHost<TransactionalAdapterKysely>,
	) {}

	tx<Tables>(): Kysely<Tables> {
		return this.system.isTransactionActive() ? this.system.tx : this.app.tx;
	}

	transaction<Result>(work: () => Promise<Result>): Promise<Result> {
		return this.system.isTransactionActive() ? work() : this.app.withTransaction(work);
	}

	systemTransaction<Result>(work: () => Promise<Result>): Promise<Result> {
		return this.system.withTransaction(work);
	}

	async setUser(userId: string): Promise<void> {
		await sql`SELECT set_config(${USER_SETTING}, ${userId}, true)`.execute(this.tx());
	}

	asTenant<Result>(tenantId: string, work: () => Promise<Result>): Promise<Result> {
		return this.transaction(async () => {
			const setTenant = (id: string) =>
				sql<{ previous: string | null }>`
					WITH tenant AS MATERIALIZED (SELECT current_setting(${TENANT_SETTING}, true) AS previous)
					SELECT previous, set_config(${TENANT_SETTING}, ${id}, true) FROM tenant
				`.execute(this.tx());

			const previous = (await setTenant(tenantId)).rows[0]?.previous ?? "";

			try {
				return await work();
			} finally {
				await setTenant(previous).catch(() => undefined);
			}
		});
	}
}

@Injectable()
export class RequestTransactionInterceptor implements NestInterceptor {
	constructor(private readonly database: Database) {}

	intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
		return from(this.database.transaction(() => lastValueFrom(next.handle(), { defaultValue: undefined })));
	}
}

@Injectable()
class Connections implements OnApplicationShutdown {
	constructor(
		@Inject(APP_CONNECTION) private readonly app: Kysely<unknown>,
		@Inject(SYSTEM_CONNECTION) private readonly system: Kysely<unknown>,
	) {}

	async onApplicationShutdown() {
		await Promise.all([this.app.destroy(), this.system.destroy()]);
	}
}

export interface DatabaseModuleOptions {
	appUrl: string;
	systemUrl: string;
	poolSize?: number;
}

@Module({})
export class DatabaseModule {
	static forRoot(options: DatabaseModuleOptions): DynamicModule {
		const connections: DynamicModule = {
			module: ConnectionsModule,
			providers: [
				{ provide: APP_CONNECTION, useFactory: () => createDatabase(options.appUrl, options.poolSize) },
				{ provide: SYSTEM_CONNECTION, useFactory: () => createDatabase(options.systemUrl, options.poolSize) },
				Connections,
			],
			exports: [APP_CONNECTION, SYSTEM_CONNECTION],
		};

		return {
			module: DatabaseModule,
			global: true,
			imports: [
				connections,
				OutboxModule.forRoot(),
				ClsModule.forRoot({
					global: true,
					plugins: [
						new ClsPluginTransactional({
							imports: [connections],
							adapter: new TransactionalAdapterKysely({ kyselyInstanceToken: APP_CONNECTION }),
						}),
						new ClsPluginTransactional({
							connectionName: SYSTEM,
							imports: [connections],
							adapter: new TransactionalAdapterKysely({ kyselyInstanceToken: SYSTEM_CONNECTION }),
						}),
					],
				}),
			],
			providers: [
				Database,
				RequestTransactionInterceptor,
				{
					provide: PostgresOutboxStore,
					inject: [SYSTEM_CONNECTION, OutboxStorage],
					useFactory: (system: Kysely<unknown>, storage: OutboxStorage) =>
						new PostgresOutboxStore({ executor: fromKysely(system), migrate: false }, storage),
				},
			],
			exports: [Database, RequestTransactionInterceptor],
		};
	}
}

@Module({})
class ConnectionsModule {}

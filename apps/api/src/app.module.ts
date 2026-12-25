import { type DynamicModule, Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { MailModule, type MailModuleRootOptions } from "@nestjs/mail";
import { DatabaseModule, type DatabaseModuleOptions, RequestTransactionInterceptor } from "@saas/core";
import {
	AuthenticationGuard,
	CurrentUserInterceptor,
	IdentityModule,
	type IdentityProvider,
	PlatformAdminInterceptor,
	TenantInterceptor,
} from "@saas/identity";
import { LoggerModule } from "nestjs-pino";
import { ZodSerializerInterceptor } from "nestjs-zod";
import { AdminController } from "./admin.controller.ts";
import { ConfigController, PublicConfig } from "./config.controller.ts";
import { DeadLetterReporter } from "./dead-letters.ts";
import { HealthController } from "./health.controller.ts";
import { ErrorFilter, ValidationPipe } from "./http.ts";
import { InvitationsController } from "./invitations.controller.ts";
import { loggerParams } from "./logger.ts";
import { MeController } from "./me.controller.ts";
import { MembersController } from "./members.controller.ts";
import { OrganizationsController } from "./organizations.controller.ts";

export interface AppOptions {
	database: DatabaseModuleOptions;
	identityProvider: IdentityProvider;
	mail: MailModuleRootOptions;
	publicConfig: PublicConfig;
	webRoot?: string | undefined;
	adminRoot?: string | undefined;
	webUrl: string;
}

@Module({})
export class AppModule {
	static register(options: AppOptions): DynamicModule {
		return {
			module: AppModule,
			imports: [
				LoggerModule.forRoot(loggerParams),
				DatabaseModule.forRoot(options.database),
				IdentityModule.forRoot({ provider: options.identityProvider, webUrl: options.webUrl }),
				MailModule.forRoot({ ...options.mail, retry: false }),
			],
			controllers: [
				ConfigController,
				HealthController,
				MeController,
				OrganizationsController,
				InvitationsController,
				MembersController,
				AdminController,
			],
			providers: [
				DeadLetterReporter,
				{ provide: PublicConfig, useValue: options.publicConfig },
				{ provide: APP_GUARD, useExisting: AuthenticationGuard },
				{ provide: APP_FILTER, useClass: ErrorFilter },
				{ provide: APP_PIPE, useClass: ValidationPipe },
				{ provide: APP_INTERCEPTOR, useExisting: RequestTransactionInterceptor },
				{ provide: APP_INTERCEPTOR, useExisting: CurrentUserInterceptor },
				{ provide: APP_INTERCEPTOR, useExisting: TenantInterceptor },
				{ provide: APP_INTERCEPTOR, useExisting: PlatformAdminInterceptor },
				{ provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
			],
		};
	}
}

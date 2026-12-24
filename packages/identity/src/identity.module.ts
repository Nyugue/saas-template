import { type DynamicModule, Module } from "@nestjs/common";
import { AuthenticationGuard, CurrentUserInterceptor } from "./authentication.ts";
import { IdentityProvider } from "./identity-provider.ts";
import { OrganizationsService } from "./organizations.service.ts";
import { TenantInterceptor } from "./tenancy.ts";
import { UsersService } from "./users.service.ts";

@Module({})
export class IdentityModule {
	static forRoot(provider: IdentityProvider): DynamicModule {
		return {
			module: IdentityModule,
			providers: [
				{ provide: IdentityProvider, useValue: provider },
				UsersService,
				OrganizationsService,
				AuthenticationGuard,
				CurrentUserInterceptor,
				TenantInterceptor,
			],
			exports: [UsersService, OrganizationsService, AuthenticationGuard, CurrentUserInterceptor, TenantInterceptor],
		};
	}
}

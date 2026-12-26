import { type DynamicModule, Module } from "@nestjs/common";
import { AuditModule } from "@saas/audit";
import { AdminController } from "./admin.controller.ts";
import { AuthenticationGuard, CurrentUserInterceptor } from "./authentication.ts";
import { DirectoryService } from "./directory.service.ts";
import { IdentityProvider } from "./identity-provider.ts";
import { InvitationsController } from "./invitations.controller.ts";
import { InvitationsService } from "./invitations.service.ts";
import { MeController } from "./me.controller.ts";
import { MembersController } from "./members.controller.ts";
import { MembersService } from "./members.service.ts";
import { OrganizationsController } from "./organizations.controller.ts";
import { OrganizationsService } from "./organizations.service.ts";
import { PlatformAdminInterceptor } from "./platform-admin.ts";
import { TenantInterceptor } from "./tenancy.ts";
import { UsersService } from "./users.service.ts";

@Module({})
export class IdentityModule {
	static forRoot({ provider }: { provider: IdentityProvider }): DynamicModule {
		return {
			module: IdentityModule,
			imports: [AuditModule],
			controllers: [MeController, OrganizationsController, InvitationsController, MembersController, AdminController],
			providers: [
				{ provide: IdentityProvider, useValue: provider },
				UsersService,
				OrganizationsService,
				InvitationsService,
				MembersService,
				DirectoryService,
				AuthenticationGuard,
				CurrentUserInterceptor,
				TenantInterceptor,
				PlatformAdminInterceptor,
			],
			exports: [AuthenticationGuard, CurrentUserInterceptor, TenantInterceptor, PlatformAdminInterceptor],
		};
	}
}

import { type DynamicModule, Module } from "@nestjs/common";
import { AuthenticationGuard, CurrentUserInterceptor } from "./authentication.ts";
import { IdentityProvider } from "./identity-provider.ts";
import { InvitationMail } from "./invitation.mail.tsx";
import { InvitationsService } from "./invitations.service.ts";
import { OrganizationsService } from "./organizations.service.ts";
import { TenantInterceptor } from "./tenancy.ts";
import { UsersService } from "./users.service.ts";

@Module({})
export class IdentityModule {
	static forRoot({ provider, webUrl }: { provider: IdentityProvider; webUrl: string }): DynamicModule {
		return {
			module: IdentityModule,
			providers: [
				{ provide: IdentityProvider, useValue: provider },
				{ provide: InvitationMail, useValue: new InvitationMail(webUrl) },
				UsersService,
				OrganizationsService,
				InvitationsService,
				AuthenticationGuard,
				CurrentUserInterceptor,
				TenantInterceptor,
			],
			exports: [
				UsersService,
				OrganizationsService,
				InvitationsService,
				AuthenticationGuard,
				CurrentUserInterceptor,
				TenantInterceptor,
			],
		};
	}
}

import {
	type CallHandler,
	createParamDecorator,
	type ExecutionContext,
	Injectable,
	type NestInterceptor,
	NotFoundException,
	UnauthorizedException,
} from "@nestjs/common";
import type { Organization } from "@saas/contracts";
import { Database } from "@saas/core";
import { from, lastValueFrom, type Observable } from "rxjs";
import { z } from "zod";
import type { AuthenticatedRequest } from "./authentication.ts";
import { OrganizationsService } from "./organizations.service.ts";

interface TenantRequest extends AuthenticatedRequest {
	params: Record<string, string | undefined>;
	organization?: Organization;
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
	constructor(
		private readonly database: Database,
		private readonly organizations: OrganizationsService,
	) {}

	async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
		const request = context.switchToHttp().getRequest<TenantRequest>();

		const { organizationId } = request.params;

		if (organizationId === undefined) {
			return next.handle();
		}

		if (!request.user) {
			throw new UnauthorizedException();
		}

		const organization = z.uuid().safeParse(organizationId).success
			? await this.organizations.find(request.user.id, organizationId)
			: undefined;

		if (!organization) {
			throw new NotFoundException();
		}

		request.organization = organization;

		return from(
			this.database.asTenant(organization.id, () => lastValueFrom(next.handle(), { defaultValue: undefined })),
		);
	}
}

export const CurrentOrganization = createParamDecorator((_data: unknown, context: ExecutionContext) => {
	const { organization } = context.switchToHttp().getRequest<TenantRequest>();

	if (!organization) {
		throw new Error("@CurrentOrganization() needs a route with an :organizationId");
	}

	return organization;
});

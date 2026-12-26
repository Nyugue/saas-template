import {
	BadRequestException,
	type CallHandler,
	type ExecutionContext,
	Injectable,
	type NestInterceptor,
	NotFoundException,
	UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { abilityFor, organizationIdSchema } from "@saas/contracts";
import { authorize, Can, Database, type TenantRequest } from "@saas/core";
import { from, lastValueFrom, type Observable } from "rxjs";
import type { AuthenticatedRequest } from "./authentication.ts";
import { OrganizationsService } from "./organizations.service.ts";

interface Request extends AuthenticatedRequest, TenantRequest {
	params: Record<string, string | undefined>;
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
	constructor(
		private readonly database: Database,
		private readonly organizations: OrganizationsService,
		private readonly reflector: Reflector,
	) {}

	async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
		const request = context.switchToHttp().getRequest<Request>();

		if (request.params.organizationId === undefined) {
			return next.handle();
		}

		if (!request.user) {
			throw new UnauthorizedException();
		}

		const id = organizationIdSchema.safeParse(request.params.organizationId);

		if (!id.success) {
			throw new BadRequestException(id.error.issues[0]?.message);
		}

		const organization = await this.organizations.find(request.user.id, id.data);

		if (!organization) {
			throw new NotFoundException();
		}

		const check = this.reflector.get(Can, context.getHandler());

		if (!check) {
			throw new Error(`${context.getClass().name}.${context.getHandler().name} needs @Can()`);
		}

		request.organization = organization;
		request.ability = abilityFor({ id: request.user.id, role: organization.role });

		authorize(request.ability, ...check);

		return from(
			this.database.asTenant(organization.id, () => lastValueFrom(next.handle(), { defaultValue: undefined })),
		);
	}
}

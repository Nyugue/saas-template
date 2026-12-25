import {
	BadRequestException,
	type CallHandler,
	createParamDecorator,
	type ExecutionContext,
	ForbiddenException,
	Injectable,
	type NestInterceptor,
	NotFoundException,
	UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiParam } from "@nestjs/swagger";
import {
	type Ability,
	abilityFor,
	type Check,
	type Organization,
	organizationIdSchema,
	type Permission,
	refusal,
} from "@saas/contracts";
import { Database } from "@saas/core";
import { from, lastValueFrom, type Observable } from "rxjs";
import { z } from "zod";
import type { AuthenticatedRequest } from "./authentication.ts";
import { OrganizationsService } from "./organizations.service.ts";

interface TenantRequest extends AuthenticatedRequest {
	params: Record<string, string | undefined>;
	organization?: Organization;
	ability?: Ability;
}

export const Can = Reflector.createDecorator<Permission>();

// zod's JSON Schema type is wider than the one Swagger takes
const organizationIdJsonSchema: object = z.toJSONSchema(organizationIdSchema, { io: "input", target: "openapi-3.0" });

export const OrganizationIdParam = () => ApiParam({ name: "organizationId", schema: organizationIdJsonSchema });

export function authorize(ability: Ability, ...check: Check) {
	const reason = refusal(ability, ...check);

	if (reason) {
		throw new ForbiddenException(reason);
	}
}

@Injectable()
export class TenantInterceptor implements NestInterceptor {
	constructor(
		private readonly database: Database,
		private readonly organizations: OrganizationsService,
		private readonly reflector: Reflector,
	) {}

	async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
		const request = context.switchToHttp().getRequest<TenantRequest>();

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

export const CurrentOrganization = createParamDecorator((_data: unknown, context: ExecutionContext) => {
	const { organization } = context.switchToHttp().getRequest<TenantRequest>();

	if (!organization) {
		throw new Error("@CurrentOrganization() needs a route with an :organizationId");
	}

	return organization;
});

export const CurrentAbility = createParamDecorator((_data: unknown, context: ExecutionContext) => {
	const { ability } = context.switchToHttp().getRequest<TenantRequest>();

	if (!ability) {
		throw new Error("@CurrentAbility() needs a route with an :organizationId");
	}

	return ability;
});

import { createParamDecorator, type ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiParam } from "@nestjs/swagger";
import {
	type Ability,
	type Check,
	type Organization,
	organizationIdSchema,
	type Permission,
	refusal,
} from "@saas/contracts";
import { z } from "zod";

export interface TenantRequest {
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

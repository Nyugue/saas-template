import {
	applyDecorators,
	type CallHandler,
	type CanActivate,
	createParamDecorator,
	type ExecutionContext,
	Injectable,
	type NestInterceptor,
	ServiceUnavailableException,
	SetMetadata,
	UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiOperation } from "@nestjs/swagger";
import { Database } from "@saas/core";
import type { Observable } from "rxjs";
import {
	type Identity,
	IdentityProvider,
	IdentityProviderUnavailableError,
	InvalidTokenError,
} from "./identity-provider.ts";
import type { UserRow } from "./tables.ts";
import { UsersService } from "./users.service.ts";

export interface AuthenticatedRequest {
	headers: { authorization?: string };
	identity?: Identity;
	user?: UserRow;
}

const IS_PUBLIC = "identity:public";

export const Public = () => applyDecorators(SetMetadata(IS_PUBLIC, true), ApiOperation({ security: [] }));

@Injectable()
export class AuthenticationGuard implements CanActivate {
	constructor(
		private readonly provider: IdentityProvider,
		private readonly reflector: Reflector,
	) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		if (this.reflector.getAllAndOverride(IS_PUBLIC, [context.getHandler(), context.getClass()])) {
			return true;
		}

		const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

		const [scheme, token] = request.headers.authorization?.split(" ") ?? [];

		if (scheme !== "Bearer" || !token) {
			throw new UnauthorizedException();
		}

		try {
			request.identity = await this.provider.verifyAccessToken(token);
		} catch (error) {
			if (error instanceof InvalidTokenError) {
				throw new UnauthorizedException();
			}

			if (error instanceof IdentityProviderUnavailableError) {
				throw new ServiceUnavailableException(undefined, { cause: error });
			}

			throw error;
		}

		return true;
	}
}

@Injectable()
export class CurrentUserInterceptor implements NestInterceptor {
	constructor(
		private readonly users: UsersService,
		private readonly database: Database,
	) {}

	async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
		const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

		if (request.identity) {
			request.user = await this.users.resolve(request.identity);

			await this.database.setUser(request.user.id);
		}

		return next.handle();
	}
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): UserRow => {
	const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

	if (!user) {
		throw new UnauthorizedException();
	}

	return user;
});

export interface Identity {
	subject: string;
	email: string;
	name?: string;
}

export class InvalidTokenError extends Error {}

export class IdentityProviderUnavailableError extends Error {}

export abstract class IdentityProvider {
	abstract verifyAccessToken(token: string): Promise<Identity>;
}

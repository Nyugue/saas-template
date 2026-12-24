import { createRemoteJWKSet, errors, type JWTVerifyGetKey, jwtVerify } from "jose";
import { z } from "zod";
import {
	type Identity,
	type IdentityProvider,
	IdentityProviderUnavailableError,
	InvalidTokenError,
} from "./identity-provider.ts";

export const supabaseEnvSchema = z.object({
	SUPABASE_URL: z.url(),
	SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const TOKEN_ERRORS = [
	errors.JWTExpired,
	errors.JWTClaimValidationFailed,
	errors.JWTInvalid,
	errors.JWSInvalid,
	errors.JWSSignatureVerificationFailed,
	errors.JOSEAlgNotAllowed,
	errors.JWKSNoMatchingKey,
	errors.JWKSMultipleMatchingKeys,
	z.ZodError,
];

const claimsSchema = z.object({
	sub: z.string().min(1),
	email: z.email(),
	is_anonymous: z.literal(false).optional(),
	user_metadata: z.object({ name: z.string().trim().min(1).max(100).optional().catch(undefined) }).optional(),
});

export class SupabaseIdentityProvider implements IdentityProvider {
	readonly #issuer: string;
	readonly #keys: JWTVerifyGetKey;

	constructor(supabaseUrl: string, keys?: JWTVerifyGetKey) {
		this.#issuer = `${supabaseUrl.replace(/\/$/, "")}/auth/v1`;
		this.#keys = keys ?? createRemoteJWKSet(new URL(`${this.#issuer}/.well-known/jwks.json`));
	}

	async verifyAccessToken(token: string): Promise<Identity> {
		try {
			const { payload } = await jwtVerify(token, this.#keys, {
				issuer: this.#issuer,
				audience: "authenticated",
				algorithms: ["ES256", "RS256"],
				requiredClaims: ["exp", "iat", "sub"],
				clockTolerance: 5,
			});

			const claims = claimsSchema.parse(payload);

			const name = claims.user_metadata?.name;

			return { subject: claims.sub, email: claims.email, ...(name ? { name } : {}) };
		} catch (cause) {
			if (TOKEN_ERRORS.some((type) => cause instanceof type)) {
				throw new InvalidTokenError("Invalid access token", { cause });
			}

			throw new IdentityProviderUnavailableError("The identity provider's signing keys are unavailable", { cause });
		}
	}
}

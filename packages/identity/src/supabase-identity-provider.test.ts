import { type CryptoKey, createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, expect, test } from "vitest";
import { IdentityProviderUnavailableError, InvalidTokenError } from "./identity-provider.ts";
import { SupabaseIdentityProvider } from "./supabase-identity-provider.ts";

const URL = "https://project.supabase.example";
const ISSUER = `${URL}/auth/v1`;

let provider: SupabaseIdentityProvider;
let otherAlgorithm: CryptoKey;

let sign: (
	claims?: Record<string, unknown>,
	options?: { key?: CryptoKey; alg?: string; expiresIn?: string | null },
) => Promise<string>;

beforeAll(async () => {
	const project = await generateKeyPair("ES256");

	const other = await generateKeyPair("PS256");
	otherAlgorithm = other.privateKey;

	provider = new SupabaseIdentityProvider(
		URL,
		createLocalJWKSet({ keys: [await exportJWK(project.publicKey), await exportJWK(other.publicKey)] }),
	);

	sign = (claims = {}, { key = project.privateKey, alg = "ES256", expiresIn = "1h" } = {}) => {
		const jwt = new SignJWT({
			iss: ISSUER,
			aud: "authenticated",
			sub: "subject-1",
			email: "ada@example.com",
			...claims,
		})
			.setProtectedHeader({ alg })
			.setIssuedAt();

		return (expiresIn ? jwt.setExpirationTime(expiresIn) : jwt).sign(key);
	};
});

test("accepts a token signed by the project", async () => {
	expect(await provider.verifyAccessToken(await sign())).toEqual({ subject: "subject-1", email: "ada@example.com" });
});

test.each([
	["signed with another key", async () => sign({}, { key: (await generateKeyPair("ES256")).privateKey })],
	["issued by another project", () => sign({ iss: "https://other.supabase.example/auth/v1" })],
	["meant for another audience", () => sign({ aud: "anon" })],
	["expired", () => sign({}, { expiresIn: "-1m" })],
	["that never expires", () => sign({}, { expiresIn: null })],
	["without a subject", () => sign({ sub: undefined })],
	["signed with an algorithm Supabase does not use", () => sign({}, { key: otherAlgorithm, alg: "PS256" })],
	["of an anonymous user", () => sign({ is_anonymous: true })],
	["without an email", () => sign({ email: "" })],
	["that is not a token", async () => "nonsense"],
])("refuses a token %s", async (_case, token) => {
	await expect(provider.verifyAccessToken(await token())).rejects.toThrow(InvalidTokenError);
});

test("reports that the keys are unavailable, rather than refuse the token, when they cannot be fetched", async () => {
	const offline = new SupabaseIdentityProvider(URL, () => Promise.reject(new TypeError("fetch failed")));

	await expect(offline.verifyAccessToken(await sign())).rejects.toThrow(IdentityProviderUnavailableError);
});

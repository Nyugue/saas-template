import {
	type Identity,
	type IdentityProvider,
	IdentityProviderUnavailableError,
	InvalidTokenError,
} from "./identity-provider.ts";

const PREFIX = "fake.";

export class FakeIdentityProvider implements IdentityProvider {
	readonly unavailableToken = `${PREFIX}unavailable`;

	tokenFor(identity: Identity): string {
		return PREFIX + Buffer.from(JSON.stringify(identity)).toString("base64url");
	}

	async verifyAccessToken(token: string): Promise<Identity> {
		if (token === this.unavailableToken) {
			throw new IdentityProviderUnavailableError();
		}

		if (!token.startsWith(PREFIX)) {
			throw new InvalidTokenError("Invalid access token");
		}

		return JSON.parse(Buffer.from(token.slice(PREFIX.length), "base64url").toString());
	}
}

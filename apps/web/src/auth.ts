import type { PublicConfig } from "@saas/contracts";
import { createClient, isAuthError } from "@supabase/supabase-js";

export class EmailNotConfirmedError extends Error {}

export interface Auth {
	signedIn(): boolean;

	subscribe(listener: () => void): () => void;

	accessToken(): Promise<string | null>;

	signUp(values: { name?: string; email: string; password: string }, redirect: string): Promise<void>;
	signIn(email: string, password: string): Promise<void>;
	resendConfirmation(email: string, redirect: string): Promise<void>;
	signOut(): Promise<void>;
}

export async function createSupabaseAuth(config: PublicConfig): Promise<Auth> {
	const { auth } = createClient(config.supabaseUrl, config.supabasePublishableKey, {
		auth: { throwOnError: true },
	});

	const listeners = new Set<() => void>();

	let signedIn = (await auth.getSession()).data.session !== null;

	auth.onAuthStateChange((_event, session) => {
		if (signedIn !== (session !== null)) {
			signedIn = session !== null;

			for (const listener of listeners) {
				listener();
			}
		}
	});

	return {
		signedIn: () => signedIn,
		subscribe(listener) {
			listeners.add(listener);

			return () => listeners.delete(listener);
		},
		async accessToken() {
			return (await auth.getSession()).data.session?.access_token ?? null;
		},
		async signUp({ name, email, password }, redirect) {
			const options = { emailRedirectTo: window.location.origin + redirect, data: name ? { name } : {} };

			await auth.signUp({ email, password, options });
		},
		async signIn(email, password) {
			try {
				await auth.signInWithPassword({ email, password });
			} catch (error) {
				if (isAuthError(error) && error.code === "email_not_confirmed") {
					throw new EmailNotConfirmedError(error.message, { cause: error });
				}

				throw error;
			}
		},
		async resendConfirmation(email, redirect) {
			const options = { emailRedirectTo: window.location.origin + redirect };

			await auth.resend({ type: "signup", email, options });
		},
		async signOut() {
			await auth.signOut({ scope: "local" });
		},
	};
}

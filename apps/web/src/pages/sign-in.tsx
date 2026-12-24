import { SignInCard } from "mantine-saas-kit";
import { useNavigate } from "react-router";
import { EmailNotConfirmedError } from "../auth.ts";
import { useAuth, useRedirect } from "../services.ts";

export function SignInPage() {
	const auth = useAuth();
	const navigate = useNavigate();
	const redirect = useRedirect();

	return (
		<SignInCard
			signUpHref={`/sign-up?${new URLSearchParams({ redirect })}`}
			onSubmit={async ({ email, password = "" }) => {
				try {
					await auth.signIn(email, password);
				} catch (error) {
					if (!(error instanceof EmailNotConfirmedError)) {
						throw error;
					}

					await navigate(`/check-email?${new URLSearchParams({ email, redirect })}`);
				}
			}}
		/>
	);
}

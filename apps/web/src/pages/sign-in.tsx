import { SignInCard } from "mantine-saas-kit";
import { useNavigate } from "react-router";
import { EmailNotConfirmedError } from "../auth.ts";
import { useAuth } from "../services.ts";

export function SignInPage() {
	const auth = useAuth();
	const navigate = useNavigate();

	return (
		<SignInCard
			signUpHref="/sign-up"
			onSubmit={async ({ email, password = "" }) => {
				try {
					await auth.signIn(email, password);
				} catch (error) {
					if (!(error instanceof EmailNotConfirmedError)) {
						throw error;
					}

					await navigate(`/check-email?${new URLSearchParams({ email })}`);
				}
			}}
		/>
	);
}

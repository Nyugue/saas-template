import { passwordRules, SignUpCard } from "mantine-saas-kit";
import { useAuth, useRedirect } from "../services.ts";

const rules = [passwordRules.minLength(8)];

export function SignUpPage() {
	const auth = useAuth();
	const redirect = useRedirect();

	return (
		<SignUpCard
			signInHref={`/sign-in?${new URLSearchParams({ redirect })}`}
			passwordRules={rules}
			withCheckEmail
			onSubmit={(values) => auth.signUp(values, redirect)}
			onResend={(email) => auth.resendConfirmation(email, redirect)}
		/>
	);
}

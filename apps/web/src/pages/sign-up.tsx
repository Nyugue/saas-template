import { passwordRules, SignUpCard } from "mantine-saas-kit";
import { useAuth } from "../services.ts";

const rules = [passwordRules.minLength(8)];

export function SignUpPage() {
	const auth = useAuth();

	return (
		<SignUpCard
			signInHref="/sign-in"
			passwordRules={rules}
			withCheckEmail
			onSubmit={(values) => auth.signUp(values)}
			onResend={(email) => auth.resendConfirmation(email)}
		/>
	);
}

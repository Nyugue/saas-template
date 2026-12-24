import { CheckEmailCard } from "mantine-saas-kit";
import { Navigate, useSearchParams } from "react-router";
import { useAuth, useRedirect } from "../services.ts";

export function CheckEmailPage() {
	const auth = useAuth();
	const redirect = useRedirect();
	const email = useSearchParams()[0].get("email");

	if (!email) {
		return <Navigate to="/sign-in" replace />;
	}

	return (
		<CheckEmailCard
			email={email}
			description={(address) => `Confirm ${address} before signing in: open the link in the email we sent you.`}
			onResend={() => auth.resendConfirmation(email, redirect)}
			signInHref={`/sign-in?${new URLSearchParams({ redirect })}`}
		/>
	);
}

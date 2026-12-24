import { updateProfileSchema } from "@saas/contracts";
import { AsyncState, SchemaForm } from "mantine-blocks";
import { useApi } from "../services.ts";

export function ProfilePage() {
	const api = useApi();

	const me = api.useQuery("get", "/api/me");
	const update = api.useMutation("patch", "/api/me");

	return (
		<AsyncState query={me}>
			{(user) => (
				<SchemaForm
					key={user.name}
					schema={updateProfileSchema}
					sections={[
						{
							title: "Profile",
							description: "How you appear to the people you work with.",
							fields: ["name"],
						},
					]}
					defaultValues={{ name: user.name ?? "" }}
					onSubmit={(body) => update.mutateAsync({ body })}
				/>
			)}
		</AsyncState>
	);
}

import { AsyncState, PageHeader } from "mantine-blocks";
import { useApi, useOrganizationId } from "../services.ts";

export function HomePage() {
	const organizationId = useOrganizationId();
	const organization = useApi().useQuery("get", "/api/organizations/{organizationId}", {
		params: { path: { organizationId } },
	});

	return (
		<AsyncState query={organization}>
			{({ name }) => (
				<>
					<PageHeader title={name} />
					<AsyncState empty emptyDescription="Your organization's work will show here." />
				</>
			)}
		</AsyncState>
	);
}

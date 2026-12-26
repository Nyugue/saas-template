import { keepPreviousData } from "@tanstack/react-query";
import { AsyncState, AuditLog, PageHeader } from "mantine-blocks";
import { useState } from "react";
import { useApi, useOrganizationId } from "../services.ts";

const PER_PAGE = 25;

const verbs: Record<string, string> = { create: "Created", update: "Updated", delete: "Deleted" };

export function AuditLogPage() {
	const api = useApi();
	const path = { organizationId: useOrganizationId() };

	const [page, setPage] = useState(1);

	const entries = api.useQuery(
		"get",
		"/api/organizations/{organizationId}/audit-entries",
		{ params: { path, query: { page, perPage: PER_PAGE } } },
		{ placeholderData: keepPreviousData },
	);

	return (
		<AsyncState query={entries}>
			{({ data, total }) => (
				<>
					<PageHeader title="Audit log" />
					<AuditLog
						events={data.map(({ id, createdAt, actor, action, subject, subjectId, label, changes }) => ({
							id,
							at: createdAt,
							actor: actor
								? { name: actor.name ?? actor.email, email: actor.email }
								: { name: "System", type: "system" },
							action: `${verbs[action] ?? action} ${subject.toLowerCase()}`,
							target: label ?? subjectId,
							changes,
						}))}
						totalRecords={total}
						recordsPerPage={PER_PAGE}
						page={page}
						onPageChange={setPage}
					/>
				</>
			)}
		</AsyncState>
	);
}

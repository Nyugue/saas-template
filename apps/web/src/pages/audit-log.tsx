import { ActivityTimeline, AsyncState } from "mantine-blocks";
import { useApi, useOrganizationId } from "../services.ts";

const PER_PAGE = 25;

const verbs: Record<string, string> = { create: "created", update: "updated", delete: "deleted" };

export function AuditLogPage() {
	const path = { organizationId: useOrganizationId() };

	const entries = useApi().useInfiniteQuery(
		"get",
		"/api/organizations/{organizationId}/audit-entries",
		{ params: { path, query: { perPage: PER_PAGE } } },
		{
			pageParamName: "page",
			initialPageParam: 1,
			getNextPageParam: ({ total }, pages) => (pages.length * PER_PAGE < total ? pages.length + 1 : undefined),
		},
	);

	return (
		<AsyncState query={entries}>
			{({ pages }) => (
				<>
					<ActivityTimeline
						groupByDay
						items={pages
							.flatMap(({ data }) => data)
							.map(({ id, createdAt, actor, action, subject, subjectId, label, changes }) => ({
								id,
								at: createdAt,
								...(actor && { actor: { name: actor.name ?? actor.email, email: actor.email } }),
								title: `${verbs[action] ?? action} ${subject.toLowerCase()} ${label ?? subjectId ?? ""}`,
								changes,
							}))}
						hasMore={entries.hasNextPage}
						onLoadMore={entries.fetchNextPage}
					/>
				</>
			)}
		</AsyncState>
	);
}

import {
	type Ability,
	abilityFor,
	type CreateDeal,
	createDealSchema,
	DEAL_CURRENCY,
	type DealStage,
	dealQuerySchema,
	refusal,
	subject,
} from "@saas/contracts";
import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { keepPreviousData } from "@tanstack/react-query";
import {
	AsyncState,
	type FieldDefinition,
	FilterBar,
	PageHeader,
	RecordTable,
	useFieldColumns,
	ViewScope,
} from "mantine-blocks";
import type { components } from "../../api/schema.d.ts";
import { useApi, useListQuery, useOrganizationId } from "../../services.ts";

type Deal = components["schemas"]["DealDto"];

const stages: { value: DealStage; label: string }[] = [
	{ value: "lead", label: "Lead" },
	{ value: "qualified", label: "Qualified" },
	{ value: "proposal", label: "Proposal" },
	{ value: "won", label: "Won" },
	{ value: "lost", label: "Lost" },
];

export function DealsPage() {
	const api = useApi();
	const params = { path: { organizationId: useOrganizationId() } };

	const me = api.useQuery("get", "/api/me");
	const organization = api.useQuery("get", "/api/organizations/{organizationId}", { params });
	const members = api.useQuery("get", "/api/organizations/{organizationId}/members", { params });
	const companies = api.useQuery("get", "/api/organizations/{organizationId}/companies", {
		params: { ...params, query: { perPage: 1000, sort: "name", order: "ASC" } },
	});

	const create = api.useMutation("post", "/api/organizations/{organizationId}/deals");

	return (
		<AsyncState query={[me, organization, members, companies]}>
			{([user, { role }, { data: people }, { data: accounts }]) => {
				const fields: FieldDefinition[] = [
					{ name: "name", label: "Name", type: "text", required: true, sortable: true },
					{ name: "stage", label: "Stage", type: "enum", options: stages, required: true, sortable: true },
					{ name: "amount", label: "Amount", type: "money", currency: DEAL_CURRENCY, required: true, sortable: true },
					{
						name: "companyId",
						label: "Company",
						type: "enum",
						options: accounts.map(({ id, name }) => ({ value: id, label: name })),
					},
					{
						name: "ownerId",
						label: "Owner",
						type: "enum",
						options: people.map(({ id, name, email }) => ({ value: id, label: name ?? email })),
					},
				];

				return (
					<ViewScope
						urlKey="deals"
						fields={[...fields, { name: "createdAt", label: "Created", type: "date", sortable: true }]}
						defaultValue={{ sort: { field: "createdAt", direction: "desc" }, pageSize: 25 }}
					>
						<PageHeader
							title="Deals"
							actions={[
								{
									id: "create",
									label: "New deal",
									icon: <IconPlus />,
									fields,
									schema: createDealSchema,
									defaultValues: { stage: "lead", companyId: null, ownerId: user.id },
									run: (values: CreateDeal) => create.mutateAsync({ params, body: createDealSchema.encode(values) }),
								},
							]}
						/>
						<FilterBar searchPlaceholder="Search deals" />
						<DealsTable ability={abilityFor({ id: user.id, role })} fields={fields} />
					</ViewScope>
				);
			}}
		</AsyncState>
	);
}

function DealsTable({ ability, fields }: { ability: Ability; fields: FieldDefinition[] }) {
	const api = useApi();
	const path = { organizationId: useOrganizationId() };

	const { storageKey, ...table } = useFieldColumns<Deal>([
		"name",
		"stage",
		"amount",
		"companyId",
		"ownerId",
		"createdAt",
	]);
	const query = useListQuery(dealQuerySchema.shape.sort);

	const deals = api.useQuery(
		"get",
		"/api/organizations/{organizationId}/deals",
		{ params: { path, query } },
		{ placeholderData: keepPreviousData },
	);

	const update = api.useMutation("patch", "/api/organizations/{organizationId}/deals/{dealId}");
	const remove = api.useMutation("delete", "/api/organizations/{organizationId}/deals/{dealId}");

	return (
		<AsyncState query={deals}>
			{({ data, total }) => (
				<RecordTable
					{...table}
					records={data}
					totalRecords={total}
					fetching={deals.isPlaceholderData}
					noRecordsText="No deals yet"
					rowActions={({ id, name, amount, stage, companyId, ownerId }) => {
						const deal = subject("Deal", { ownerId });
						const params = { path: { ...path, dealId: id } };

						return [
							{
								label: "Edit",
								icon: <IconPencil />,
								disabledReason: refusal(ability, "update", deal),
								fields,
								schema: createDealSchema,
								defaultValues: { name, amount, stage, companyId, ownerId },
								run: (values: CreateDeal) => update.mutateAsync({ params, body: createDealSchema.encode(values) }),
							},
							{
								label: "Delete",
								icon: <IconTrash />,
								tone: "danger",
								disabledReason: refusal(ability, "delete", deal),
								confirm: `${name} will be deleted for everyone in the organization.`,
								run: () => remove.mutateAsync({ params }),
							},
						];
					}}
				/>
			)}
		</AsyncState>
	);
}

import { abilityFor, type CreateCompany, companyQuerySchema, createCompanySchema, refusal } from "@saas/contracts";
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

type Company = components["schemas"]["CompanyDto"];

const fields: FieldDefinition[] = [
	{ name: "name", label: "Name", type: "text", required: true, sortable: true },
	{ name: "website", label: "Website", type: "url" },
];

export function CompaniesPage() {
	const api = useApi();
	const params = { path: { organizationId: useOrganizationId() } };

	const create = api.useMutation("post", "/api/organizations/{organizationId}/companies");

	return (
		<ViewScope
			urlKey="companies"
			fields={[...fields, { name: "createdAt", label: "Created", type: "date", sortable: true }]}
			defaultValue={{ sort: { field: "createdAt", direction: "desc" }, pageSize: 25 }}
		>
			<PageHeader
				title="Companies"
				actions={[
					{
						id: "create",
						label: "New company",
						icon: <IconPlus />,
						fields,
						schema: createCompanySchema,
						defaultValues: { website: null },
						run: (values: CreateCompany) => create.mutateAsync({ params, body: values }),
					},
				]}
			/>
			<FilterBar searchPlaceholder="Search companies" />
			<CompaniesTable />
		</ViewScope>
	);
}

function CompaniesTable() {
	const api = useApi();
	const path = { organizationId: useOrganizationId() };

	const { storageKey, ...table } = useFieldColumns<Company>(["name", "website", "createdAt"]);
	const query = useListQuery(companyQuerySchema.shape.sort);

	const me = api.useQuery("get", "/api/me");
	const organization = api.useQuery("get", "/api/organizations/{organizationId}", { params: { path } });
	const companies = api.useQuery(
		"get",
		"/api/organizations/{organizationId}/companies",
		{ params: { path, query } },
		{ placeholderData: keepPreviousData },
	);

	const update = api.useMutation("patch", "/api/organizations/{organizationId}/companies/{companyId}");
	const remove = api.useMutation("delete", "/api/organizations/{organizationId}/companies/{companyId}");

	return (
		<AsyncState query={[me, organization, companies]}>
			{([user, { role }, { data, total }]) => {
				const deleteRefusal = refusal(abilityFor({ id: user.id, role }), "delete", "Company");

				return (
					<RecordTable
						{...table}
						records={data}
						totalRecords={total}
						fetching={companies.isPlaceholderData}
						noRecordsText="No companies yet"
						rowActions={({ id, name, website }) => {
							const params = { path: { ...path, companyId: id } };

							return [
								{
									label: "Edit",
									icon: <IconPencil />,
									fields,
									schema: createCompanySchema,
									defaultValues: { name, website },
									run: (values: CreateCompany) => update.mutateAsync({ params, body: values }),
								},
								{
									label: "Delete",
									icon: <IconTrash />,
									tone: "danger",
									disabledReason: deleteRefusal,
									confirm: `${name} will be deleted, and its deals will have no company.`,
									run: () => remove.mutateAsync({ params }),
								},
							];
						}}
					/>
				);
			}}
		</AsyncState>
	);
}

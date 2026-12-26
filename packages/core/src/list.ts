import { type SelectQueryBuilder, sql } from "kysely";

export const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

interface Page {
	page: number;
	perPage: number;
	sort: string;
	order: "ASC" | "DESC";
}

export async function pageOf<Tables, Row extends { id: string }>(
	matching: SelectQueryBuilder<Tables, never, Row>,
	{ page, perPage, sort, order }: Page,
) {
	const { total } = await matching
		.clearSelect()
		.select(sql<number>`count(*)::int`.as("total"))
		.$castTo<{ total: number }>()
		.executeTakeFirstOrThrow();

	const data = await matching
		.orderBy(sql.ref(sort), order === "ASC" ? "asc" : "desc")
		.orderBy(sql.ref("id"))
		.limit(perPage)
		.offset((page - 1) * perPage)
		.execute();

	return { data, total };
}

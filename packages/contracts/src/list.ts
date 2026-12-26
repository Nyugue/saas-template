import { z } from "zod";

export const dateTimeSchema = z.codec(z.iso.datetime(), z.date(), {
	decode: (text) => new Date(text),
	encode: (date) => date.toISOString(),
});

export const listOf = <Item extends z.ZodType>(item: Item) => z.object({ data: z.array(item), total: z.int() });

export const page = {
	page: z.coerce.number().int().min(1).default(1),
	perPage: z.coerce.number().int().min(1).max(1000).default(25),
	order: z.enum(["ASC", "DESC"]).default("DESC"),
};

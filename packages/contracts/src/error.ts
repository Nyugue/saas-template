import { z } from "zod";

export const problemTypes = {
	400: "bad_request",
	401: "unauthorized",
	403: "forbidden",
	404: "not_found",
	409: "conflict",
	413: "payload_too_large",
	422: "unprocessable_entity",
	500: "internal_server_error",
	503: "service_unavailable",
} as const;

const fieldErrorTypes = [
	"invalid_type",
	"too_big",
	"too_small",
	"invalid_format",
	"not_multiple_of",
	"unrecognized_keys",
	"invalid_union",
	"invalid_key",
	"invalid_element",
	"invalid_value",
	"custom",
] as const satisfies readonly z.core.$ZodIssueCode[];

export const serverErrorSchema = z.object({
	type: z.enum(problemTypes),
	status: z.number().int().min(400).max(599),
	title: z.string(),
});

export const errorSchema = serverErrorSchema.extend({
	detail: z.string().optional(),
	errors: z.array(z.object({ path: z.string(), type: z.enum(fieldErrorTypes), message: z.string() })).optional(),
});
export type ApiError = z.infer<typeof errorSchema>;

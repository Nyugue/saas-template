import { TypeID } from "typeid-js";
import { z } from "zod";

const owners = new Map<string, string>();

export function idSchema<P extends string>(prefix: P, owner: string) {
	if (owners.has(prefix)) {
		throw new Error(`Two ids use the prefix "${prefix}"`);
	}

	owners.set(prefix, owner);

	const example = `${prefix}_01h455vb4pex5vsknk084sn02q`;

	const mismatch = (input: unknown) => {
		const other = [...owners].find(([known]) => known !== prefix && String(input).startsWith(`${known}_`));

		return `Expected ${owner} id, like "${example}"${other ? `, not ${other[1]} id` : ""}`;
	};

	const wire = z
		.string()
		.regex(new RegExp(`^${prefix}_[0-7][0-9a-hjkmnp-tv-z]{25}$`), { error: ({ input }) => mismatch(input) })
		.meta({ example });

	const uuid = z.uuid().brand<P>() as z.core.$ZodBranded<z.ZodUUID, P>;

	return z.codec(wire, uuid, {
		decode: (value) => TypeID.fromString(value).toUUID(),
		encode: (uuid) => TypeID.fromUUID(prefix, uuid).toString(),
	});
}

export const userIdSchema = idSchema("usr", "a user");
export type UserId = z.infer<typeof userIdSchema>;

export const organizationIdSchema = idSchema("org", "an organization");
export type OrganizationId = z.infer<typeof organizationIdSchema>;

export const invitationIdSchema = idSchema("inv", "an invitation");
export type InvitationId = z.infer<typeof invitationIdSchema>;

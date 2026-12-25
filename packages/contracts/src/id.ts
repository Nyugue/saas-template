import { TypeID } from "typeid-js";
import { z } from "zod";

const owners = { usr: "a user", org: "an organization", inv: "an invitation" } as const;

type Prefix = keyof typeof owners;

function id<P extends Prefix>(prefix: P) {
	const example = `${prefix}_01h455vb4pex5vsknk084sn02q`;

	const mismatch = (input: unknown) => {
		const other = Object.entries(owners).find(([known]) => known !== prefix && String(input).startsWith(`${known}_`));

		return `Expected ${owners[prefix]} id, like "${example}"${other ? `, not ${other[1]} id` : ""}`;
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

export const userIdSchema = id("usr");
export type UserId = z.infer<typeof userIdSchema>;

export const organizationIdSchema = id("org");
export type OrganizationId = z.infer<typeof organizationIdSchema>;

export const invitationIdSchema = id("inv");
export type InvitationId = z.infer<typeof invitationIdSchema>;

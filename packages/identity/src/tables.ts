import type { Selectable } from "kysely";
import type { DB } from "./tables.generated.ts";

export type IdentityTables = DB;
export type UserRow = Selectable<IdentityTables["identity_users"]>;

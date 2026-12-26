export { AuthenticationGuard, CurrentUser, CurrentUserInterceptor, Public } from "./authentication.ts";
export { IdentityModule } from "./identity.module.ts";
export {
	type Identity,
	IdentityProvider,
	IdentityProviderUnavailableError,
	InvalidTokenError,
} from "./identity-provider.ts";
export { identityMigrations } from "./migrations/index.ts";
export {
	addPlatformAdmin,
	PlatformAdminInterceptor,
	PlatformAdminOnly,
	removePlatformAdmin,
} from "./platform-admin.ts";
export { SupabaseIdentityProvider, supabaseEnvSchema } from "./supabase-identity-provider.ts";
export type { IdentityTables, UserRow } from "./tables.ts";
export { TenantInterceptor } from "./tenancy.ts";

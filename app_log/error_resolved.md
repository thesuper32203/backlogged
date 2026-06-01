# Resolved Errors

<!-- Append entries here. Format:
## <Error title>
**Error:** <message> | **Cause:** <root cause> | **Fix:** <what was done> | **Files:** <list>
-->

## Better Auth handler 500 — kysely export missing under Turbopack
**Error:** `Export DEFAULT_MIGRATION_TABLE doesn't exist in target module` from `@better-auth/kysely-adapter/dist/node-sqlite-dialect.mjs`; `/api/auth/*` returned 500. | **Cause:** npm deduped `kysely@0.29.2`, which dropped the `DEFAULT_MIGRATION_TABLE`/`DEFAULT_MIGRATION_LOCK_TABLE` exports that better-auth 1.6.13's kysely-adapter still imports; Turbopack statically fails on the missing export even though the sqlite dialect is unused (we use pg). | **Fix:** Pinned `kysely@0.28.17` (the adapter's other supported peer range, which still exports those constants) and restarted the dev server. | **Files:** frontend/package.json

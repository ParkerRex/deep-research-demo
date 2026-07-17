# Authentication and ownership rollout

Aura uses opaque database-backed sessions. The browser receives a random token in an HTTP-only cookie; only its SHA-256 digest is stored in `sessions`. Passwords are stored with Node's `scrypt` implementation. No default user or password exists. Re-running the admin bootstrap rotates that admin's password and revokes all of their sessions atomically.

Login throttling is required and independent of AI configuration. Set all four values before serving the login route:

```sh
AUTH_LOGIN_HMAC_SECRET='at-least-32-random-characters'
AUTH_TRUSTED_IP_HEADER='cf-connecting-ip'
AUTH_LOGIN_RATE_LIMIT=10
AUTH_LOGIN_RATE_WINDOW_SECONDS=900
```

`AUTH_TRUSTED_IP_HEADER` must name a header that the trusted edge proxy overwrites and clients cannot supply directly. Requests with a missing, multiple, or non-IP value fail closed. Counter keys are HMACs over the trusted IP, normalized workspace slug, and normalized email; raw addresses and login identifiers are not stored. Invalid configuration, counter database failures, and exceeded limits all return the same generic login response before password verification runs.

## Initial rollout and legacy buyer backfill

This is a two-phase migration because the database cannot infer which workspace and owner should receive existing buyers.

1. Apply `drizzle/0003_security_foundation.sql`. It creates the security tables, replaces global buyer-email uniqueness with workspace-scoped uniqueness, and adds buyer ownership columns. Empty databases immediately receive `NOT NULL` ownership. Databases with legacy rows retain enforced `NOT VALID` check constraints: existing unowned buyers remain invisible, while new unowned rows are rejected. The migration never guesses or silently assigns an owner.
2. Set all four bootstrap values explicitly and run `bun scripts/bootstrap-admin.ts`:

   ```sh
   AURA_BOOTSTRAP_WORKSPACE_SLUG=example \
   AURA_BOOTSTRAP_WORKSPACE_NAME='Example Realty' \
   AURA_BOOTSTRAP_ADMIN_EMAIL=admin@example.com \
   AURA_BOOTSTRAP_ADMIN_PASSWORD='replace-with-a-long-random-secret' \
   bun scripts/bootstrap-admin.ts
   ```

   The script creates the workspace and admin if absent, then assigns buyers whose workspace and owner are both null. It refuses partially owned records. Remove `AURA_BOOTSTRAP_ADMIN_PASSWORD` from the shell and any deployment environment after the command succeeds.
3. Verify there are no unowned records:

   ```sql
   SELECT id FROM buyers WHERE workspace_id IS NULL OR owner_user_id IS NULL;
   ```

4. In a follow-up migration, after every environment has completed the backfill, run:

   ```sql
   ALTER TABLE buyers VALIDATE CONSTRAINT buyers_workspace_id_required;
   ALTER TABLE buyers VALIDATE CONSTRAINT buyers_owner_user_id_required;
   ALTER TABLE buyers ALTER COLUMN workspace_id SET NOT NULL;
   ALTER TABLE buyers ALTER COLUMN owner_user_id SET NOT NULL;
   ALTER TABLE buyers DROP CONSTRAINT IF EXISTS buyers_workspace_id_required;
   ALTER TABLE buyers DROP CONSTRAINT IF EXISTS buyers_owner_user_id_required;
   ```

   The desired Drizzle schema already marks both columns `.notNull()`. Keeping legacy validation separate prevents an irreversible guess about existing ownership.

`AUTH_SESSION_TTL_SECONDS` is optional and defaults to seven days. If set, it must be an integer from 900 through 2592000 seconds.

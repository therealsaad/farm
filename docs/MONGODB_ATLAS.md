# MongoDB Atlas — current architecture decision

Application database: **funfarm_v2**. This supersedes the PostgreSQL proposal. The SQL files are historical only; do not apply them. Do not deploy the mixed-auth branch until frontend authentication has been migrated.

1. Rotate the exposed credential; use a dedicated FunFarm database user with access limited to funfarm_v2. Avoid sharing Talkora credentials. Restrict network access to trusted deployment egress.
2. Get the exact SRV host from Atlas > Connect > Drivers. Store MONGODB_URI in backend/.env or the deployment secret manager, never Git. The initializer explicitly selects funfarm_v2 regardless of URI database.
3. At repo root, run pnpm install --frozen-lockfile, then pnpm db:init. The script creates missing collections and indexes without inserting fake records, and refuses incompatible validators.
4. Verify the collections and indexes in Atlas. Use a replica set supporting transactions. The existing Express app is pinned to the new database; the old frontend remains on Supabase until migrated. Do not launch the mixed stack.
5. Use a migration account for initialization and a scoped runtime user for the deployed app.

Collections: users, properties, reservations, payments, reviews, wishlists, notifications, audit_logs, outbox_events, owner_verifications, guest_locks.

The reservation service implements guest/property transaction serialization, time-slot overlap rejection, capacity validation, idempotency, server pricing and ten-minute holds. This is a service foundation, not a wired booking API. All future confirmation/cancellation/inventory mutations must use the same locking protocol; payment verification, abuse protection, full integration and concurrent database tests are still required. No live database has been initialized by this commit. n8n retains its separate operational database and consumes verified outbox events.

## Backend phase 2
Run pnpm db:init again to add sessions and auth_rate_limits. Run pnpm backend:start and pnpm dev in separate terminals. Set FUNFARM_API_ORIGIN in the web deployment at build time and exact HTTPS FRONTEND_URL on the backend. Web traffic uses a same-origin reverse proxy; cookie is HTTP-only, Secure in production, SameSite=Lax; session hashes are persisted and revoked on logout. Existing Supabase credentials/accounts are not automatically migrated; arrange a verified account migration or reset before launch. No live data was migrated. Owner role provisioning is still trusted operator work; do not enable public role selection. Email verification, password recovery, MFA, distributed abuse controls, audit delivery and deployment smoke testing remain launch blockers.

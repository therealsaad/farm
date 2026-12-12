# Phase 1 database checkpoint

## Staging-only installation
1. Back up and inspect existing tables and all policies. The checked-in baseline expects profiles(name,email,role,phone,avatar) and legacy bookings(user_id,...). Reconcile alternative historical schemas before running any script; do not run blindly in production.
2. For a fresh disposable Supabase database, run scripts/01-create-tables.sql, scripts/02-rls-policies.sql and scripts/04-reservation-foundation.sql in order with a privileged migration account. For existing data, review and apply 02 and 04 only after a staging rehearsal. Script 03 is now empty. Use a migration registry; 04 is a one-time migration.
3. Review previously assigned roles and revoke legacy demo accounts. Existing role columns are preserved as history but no longer grant access. Privileged account provisioning remains a trusted operator task.
4. Create verified inventory through a trusted administrator, never through direct browser writes. No live properties seeded.

## Reservation behavior
Authenticated RPC ff_hold_reservation accepts property ID, UTC start/end, guests and stable request UUID. Fixed hourly quote in INR paise, 4/6/8/12/24-hour windows, 10-minute maximum holds, three active holds per guest, database exclusion constraint for overlapping slots, expiration on next booking attempt, idempotent retries. No payments or confirmed booking endpoint yet. Legacy UI is deliberately not connected because it lacks verified inventory, actual check-in times and payment state. Old bookings remain available to their owners; no owner-wide reads.

## Verification and remaining gaps
CI now requests a frozen pnpm install, TypeScript check, Next build and isolated PostgreSQL checks for RLS, role mutation, pricing, idempotency, overlap, expiry and capacity. The PostgreSQL auth shim tests the database contract, not full Supabase authentication. Concurrent client tests, signed payment webhooks, scheduled expiry, abuse rate limiting, owner access, full migration reconciliation, Supabase end-to-end tests, new UI and n8n remain outstanding. No production data or environment touched. Do not merge or deploy until the checks and actual staging validation pass.

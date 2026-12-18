# FunFarm release — Phase 13
The current release is a **read-only public preview**, not a live booking marketplace. Sandbox CI remains independent. No accounts, bookings, payments, owner changes, messaging or AI are enabled in preview. Public preview does not use real listings unless explicitly marked live.

## Infrastructure
Use a dedicated MongoDB Atlas database `funfarm_v2` (separate from all showcase databases) and a dedicated runtime account with read-only catalog access. An authorized migration operator initializes the database with `pnpm db:init` using separate temporary migration credentials. Do not run showcase seeding on Atlas. Keep credentials solely in the hosting secret manager; restrict network access and require TLS. Verify the real backup policy before any customer data is introduced.

Backend: deploy the reviewed commit from repository root using `Dockerfile.backend`. Set `NODE_ENV=production`, `FUNFARM_RELEASE_MODE=preview`, `FRONTEND_URL=https://<approved-frontend-host>`, and `MONGODB_URI` (TLS Atlas URI with the database path /funfarm_v2). Platform PORT is accepted. Configure Railway health check /api/health/ready. Do not enable any test flags or Google discovery.

Frontend: deploy the same commit on Vercel with `FUNFARM_RELEASE_MODE=preview` and `FUNFARM_API_ORIGIN=https://<approved-api-host>`. Build using the lockfile and pnpm; stage and verify before assigning a public domain. Do not enable analytics. Route restrictions are checked by CI and enforced independently by the backend.

## Release criteria
- Existing CI and integrated rehearsal green for the exact commit.
- Actual hosting projects identified and authorized; no changes to Talkor.
- Verify API readiness, public landing, blocked registration/booking/payment URLs, no synthetic catalog records, TLS and no secrets in logs.
- Preserve previous deployment IDs for rollback; use the platform rollback only after verifying target and impact.
- Real booking, payments, owner publishing, Qwen and n8n integrations remain disabled until separately implemented and approved for live service.

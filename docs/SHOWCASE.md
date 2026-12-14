# FunFarm 2.0 — AIT showcase edition
Target: submission 19 December 2026. Demonstrate actual functionality with synthetic local inventory, no live money or real customer data. Preserve main; feature PRs target funfarm-v2. Reference designs are inspiration only, not copied assets.

## Five pillars and acceptance criteria
1. Cinematic experience: original forest-green/cream editorial layout, full-bleed original or licensed imagery, mobile responsive discovery, accessible Motion transitions, one focused GSAP scroll sequence, Rive voice visual if asset available, optional lazy-loaded 3D only if frame rate permits.
2. Multilingual voice concierge: push-to-talk first, language selector, English/Hindi/Marathi/Hinglish, visible transcript, actual local Qwen tool calling and spoken grounded replies. Interrupt/stop audio; text fallback. Evaluate all languages on seeded inventory.
3. Booking: select a listing and available slot, server quote, hold, test payment, persisted receipt; show one conflict case if time permits.
4. Marketplace: guest/owner/superadmin roles, approved property and media, booking management. No real KYC.
5. n8n: committed outbox -> local relay -> authenticated webhook -> event router -> acknowledgment. Show n8n execution in the editor, matching event ID in MongoDB. First three routes are booking confirmation, reconciliation alert, refund update; these are not external notifications. Next add durable receiver deduplication and test inbox, owner review events, reminders, daily summary and failed-delivery dashboard. Use test destinations only, no actual messages or money movement. Backend remains source of truth.

## Implementation order
A: n8n starter (this PR); B: voice 4.4 and actual inference evaluation; C: demo fixtures and end-to-end booking; D: cinematic shell, homepage/discovery and checkout; E: dashboard and animation polish; F: n8n additional verified workflows; G: rehearsal and 2–3 minute vertical recording. Feature freeze before recording; drop optional 3D if it threatens the working demo.

## Local n8n
Use an existing private local n8n instance at 127.0.0.1:5678. Import automation/workflows/showcase-event-router.json (inactive, no credentials). Create a dedicated Header Auth credential with header x-funfarm-relay-key and a freshly generated random 32-byte hex value; attach to Webhook node. Keep n8n private and avoid exporting credentials. Activate/publish only within the local instance so /webhook/funfarm-showcase is registered. Backend/.env uses NODE_ENV=test, exact disposable Mongo URI, FUNFARM_ENABLE_N8N_RELAY=true and same FUNFARM_N8N_RELAY_KEY. Run pnpm demo:n8n:relay after generating a sandbox booking event. One event per invocation, no background service. Claim lease 60s, HTTP deadline 10s, max five attempts with backoff. Invalid acknowledgments retry; terminal failures retained for operator review. Worker touches only test_outbox_events. No production provider or Atlas writes. No exactly-once claim: n8n route can execute again after lost acknowledgment, but has no external side effects. CI tests mocked HTTP plus real local Mongo; actual n8n import/execution remains pending. No dependency on a paid n8n plan.

Official node references: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/ and https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/

## Phase 8 readiness
See SHOWCASE_READINESS.md for the current local fixture setup, latest n8n configuration, browser verification and recording gates. The original starter notes above describe the earlier relay; the durable router and scheduler docs supersede them.

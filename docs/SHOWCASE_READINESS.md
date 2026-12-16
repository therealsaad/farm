# Phase 8.1 — local showcase readiness

## Scope and actual audit findings
All merged feature PRs through #30 passed their existing CI checks. This verifies compilation and automated isolated API/domain tests, not real-device operation. The login page advertised fictional customer counts and booking suggestions, offered inactive social buttons and unsupported 30-day persistence/reset links; replaced with genuine email/password login, labeled concept art and current role redirects. Vercel Analytics is now opt-in at build time. Legacy Supabase SQL/code and unused dependencies remain; remove only after dependency review. No new external service or paid API required. Previous exposed DB credentials must be rotated by the authorized operator. Production remains blocked by real authentication recovery/verification/MFA, security review, migration, authorization, and deployment/load/backup gates. No full security audit or production certification.

## Fresh local demo
Use Node 22, pnpm 9, a dedicated disposable MongoDB 8 replica set (not any existing database), and local Ollama/n8n. The fixture script rejects any nonempty managed collection and requires exact loopback URI + NODE_ENV=test + explicit flag. Never run this against your existing records. No automatic reset or deletion. Seed data bypasses the normal review UI solely to establish fictional fixtures; real moderation and approval flows still need separate demo verification.

From the checkout root, after PR approval:
```powershell
pnpm install --frozen-lockfile
docker run -d --name funfarm-showcase-mongo -p 127.0.0.1:27017:27017 mongo:8.0 --replSet rs0 --bind_ip_all
docker exec funfarm-showcase-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
docker exec funfarm-showcase-mongo mongosh --quiet --eval 'db.hello().isWritablePrimary'
pnpm showcase:config
pnpm showcase:seed
pnpm showcase:backend
```
Only continue when the Mongo primary check returns true. If port 27017 is occupied, stop and use an operator-approved isolated environment; never connect to an existing instance just to seed. The config command creates .showcase/local.env exclusively, with distinct random synthetic passwords and keys; never commit, print on stream, or share that file. Review process-level env overrides before running. No Google credentials; external discovery disabled. Open another terminal:
```powershell
$env:FUNFARM_API_ORIGIN="http://127.0.0.1:5000"
pnpm dev --hostname 127.0.0.1
```
Open http://localhost:3000. Demo emails are guest@showcase.example.invalid, owner@showcase.example.invalid and admin@showcase.example.invalid. Corresponding passwords are in the ignored file. Three fictional properties with original illustrated images, published only in test mode: Demo Sage Retreat (Nashik, 16 guests, ₹1800/hour, pool), Demo Mist Villa (Igatpuri, 10 guests, ₹2400/hour), Demo Hill Cottage (Trimbakeshwar, 6 guests, ₹1000/hour). No real rentals or actual booking rates.

## Actual Qwen and voice gate
Start local Ollama with qwen2.5:1.5b downloaded, local-only settings and cloud features disabled. Run pnpm showcase:qwen. It executes the real local model with the same read-only tool pipeline and checks four language responses against seeded inventory. Failure is a real failure, not a mock pass. If the model is unavailable or inaccurate use structured search fallback and disclose limitation. Manually verify microphone permission, on-device recognition availability, transcript, language selection, spoken answer and interrupt in all four languages; local-only by default, no browser cloud speech without explicit consent. Record measured model durations separately. No automated microphone/voice quality assertion.

## Actual n8n gate
Import both automation/workflows/showcase-event-router.json and showcase-scheduler.json into a private native local n8n instance at 127.0.0.1:5678, follow WORKFLOW_DELIVERY.md and SCHEDULED_WORKFLOWS.md. Configure three distinct Header Auth credentials from the ignored local.env (relay, receiver, scheduler), never export keys. Allow concurrent executions; activate the local router then manually run the scheduler or activate its one-minute trigger. Create synthetic checkout, compare receipt and inbox, verify delivered eventId and scheduler heartbeat, repeat tick to check no duplicates. Turn off scheduler after demo. No actual n8n runtime was available during authoring.

## Browser gate
The new browser-showcase CI job builds the app against a fresh local replica set, generates fixtures and runs pinned Playwright Chromium with external page requests blocked. Exercises actual frontend, cookie proxy, login, homepage filter, gallery zoom, calendar, test hold, sandbox payment and persisted receipt, customer/owner/platform dashboards and mobile nav. Real Ollama and n8n are intentionally not required by this CI job. Manual verification remains: keyboard/focus, dark mode, mobile landscape, actual Google views with authorized credentials only, audio quality, scroll smoothness, and n8n import/recovery. No results claimed until CI and actual device tests pass. No production deployment.

For local browser smoke use a separate disposable fixture setup, start backend and frontend as above, install Playwright in a Python virtual environment (playwright==1.66.0; python -m playwright install chromium), then python tests/e2e/showcase_smoke.py --isolated-demo. This creates a synthetic test reservation and payment record; run on a fresh seed only.

## Showcase recording gate
Rehearse one continuous story: homepage → language-specific concierge (or clearly disclosed structured search fallback) → seeded property → availability → sandbox receipt → n8n dashboard. Label fictional inventory, illustrated images and simulated payments. No account secrets, actual personal records, false live data or paid service claims. Capture only after browser and local runtime checks. Optional live Google Maps remains separate and is not required for the core demo.

## Phase 8.2 integration findings
Both initial Chromium runs (49265876860 and 49265893797) reached the mobile navigation step after the desktop booking, receipt reload and role dashboards. The 390px menu was outside the viewport. The shared unlayered .ff-button display rule overrides Tailwind's layered hidden utility on the desktop-only concierge link. The fix moves responsive visibility to a wrapper, tightens the narrow header, and constrains the hero and concierge grid. Browser regression now requires the desktop-only link to be hidden and the menu to be in the viewport at 320, 390 and 768px, with open/Escape behavior; no forced clicks. Both reruns must pass before merge. Actual local Qwen, n8n and microphone remain separate gates.

## Rehearsal (target 2:40)
0:00–0:10 introduce yourself and FunFarm 2.0. 0:10–0:30 explain fragmented discovery and uncertain availability. 0:30–0:55 show the homepage and stack (Next.js, MongoDB, local Qwen and n8n). 0:55–1:20 use a tested concierge query: Nashik, pool, 12 guests, maximum ₹2000 per hour; if real model fails, disclose and show structured search. 1:20–1:55 open Demo Sage Retreat, gallery, choose a future unreserved four-hour slot, show ₹7200 test quote and simulate success. 1:55–2:20 run local n8n tick and verify receipt notification and matching event ID, if actual runtime passes; otherwise disclose pending integration. 2:20–2:40 show dashboard and explain result, fictional data and sandbox limits. Record vertically, keep credentials and any other personal information off-screen. This is a rehearsal guide, not a recorded or verified demo.

## Final CI result
PR #31 merged at 2d539e72809ca5d49399618de7b5820627488967 after push run 49269195809 and PR run 49269201202 passed all four jobs each, including real Chromium. Local Qwen, voice and n8n are not validated by these runs. See FINAL_SHOWCASE.md for local preflight and submission preparation.

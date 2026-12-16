# FunFarm 2.0 — incremental delivery plan

One scoped change at a time. Each item has a code review, targeted automated tests and explicit readiness result. Do not auto-merge or deploy a failing or unverified change.

## 1. Backend verification (PR #2)
- [x] Prior CI: frozen install, TypeScript, Next build and Mongo replica-set integration/API tests passed.
- [x] Re-run after additional session hash/expiry/revocation, owner isolation and draft inventory tests, session restoration race fix and consistent expired-hold display.
- [ ] Verify same-origin browser cookie forwarding on staging; review migration and security blockers before production.

## 2. Payments (separate PRs)
- [x] 2.1 CI passed. Pure domain state transitions and invariants; tests for exact INR paise, expiry, duplicate events and late captures.
- [x] 2.2a Offline provider adapter, simulation and contract tests; CI passed.
- [x] 2.3 Secure server-owned test checkout orders with durable persistence; CI passed.
- [x] 2.4 Raw-body test webhook signature verification; CI passed.
- [x] 2.5 Idempotent test webhook transaction, reservation/property locking and isolated n8n outbox contract; CI passed.
- [x] 2.6 Interactive local test checkout, status polling, receipts; CI passed (browser review pending).
- [x] 2.7 Sandbox cancellation, simulated full refunds and reconciliation management; CI passed. Production policy approval and provider integration remain release gates.

## 3. Property onboarding
- [x] 3.1 Owner application, privileged review and revisioned audit; CI passed.
- [x] 3.2 Owner-scoped draft CRUD, pricing, amenities, capacity and edit audit; CI passed and integrated into funfarm-v2 via PR #13.
- [x] 3.3 Local private image upload, optimization, galleries and manual moderation; CI passed, merged PR #14.
- [x] 3.4 Publish/suspend, approved galleries, search filters, read-only availability calendar; CI passed, merged PR #15. Customer reviews and owner blackout scheduling remain separate follow-ups.

## 4. AI concierge
- [x] 4.1 Read-only inventory search, property lookup and availability tools; CI passed, merged PR #16.
- [x] 4.2 Local Ollama tool planner, streamed grounded chat, property cards and abuse limits; CI passed, merged PR #17. Real model evaluation pending.
- [x] 4.3 English/Hindi/Marathi/Hinglish chat localization, heuristic detection and language override; CI passed, merged PR #18.
- [x] 4.4 Browser voice input/output, transcript, animated voice state and explicit interruption; CI passed, merged PR #20. Device and actual model evaluation required.

## 5. Cinematic UI
- [x] 5.1 Editorial visual tokens, responsive shell, light/dark theme and homepage foundation; CI passed, merged PR #22.
- [x] 5.2 Immersive homepage, original illustrations, parallax, destination links, search handoff and concierge language shortcuts; CI passed, merged PR #23.
- [x] 5.3 Editorial property detail, approved photo gallery and zoom, calendar, reservation summary and sandbox checkout; CI passed, merged PR #24. Existing external Street View, owner interior panorama support pending.
- [x] 5.4 Cinematic role-specific dashboard overview, database analytics and read-only n8n delivery monitoring; CI passed, merged PR #25.

## 6. Motion
- [x] 6.1 Native reusable WAAPI/CSS entrances, scroll reveals, counters and reduced-motion support; CI passed, merged PR #26. Motion npm library deferred until lockfile can be resolved.
- [x] 6.2 Pinned GSAP ScrollTrigger cinematic sequence, independently layered SVGs and static reduced-motion/mobile fallback; CI passed, merged PR #27.
- [x] 6.3 Original Fern SVG state-machine-style character and opt-in projected 3D concept viewer; CI passed, merged PR #28. Rive/Three.js runtimes not installed.

## 7. n8n
- [ ] 7.1 Local sandbox relay with header authentication, leases, bounded retries and acknowledged event IDs; CI passed, merged PR #19. Production signed delivery and receiver-side durable deduplication remain pending.
- [x] 7.2 Durable sandbox n8n receiver, booking/receipt/owner/support outputs and role-scoped inboxes; CI passed, merged PR #29. External messaging and actual n8n import remain pending.
- [x] 7.3 Scheduled sandbox reminders, daily report, heartbeat and bounded recovery; CI passed, merged PR #30.

## 8. Release
- [x] 8.1 Local showcase config and fresh synthetic fixtures, real-model smoke command, login integrity cleanup and Chromium E2E CI; CI passed, merged PR #31. Physical voice and actual n8n tests remain local gates.
- [x] 8.2 Browser integration: mobile navigation fix and 320/390/768px regression passed on both PR #31 runs.
- [x] 8.3 Preflight and final runbook source merged PR #32 after both CI runs passed. Registration reported complete; actual device checks and video submission remain open.
- [ ] Live Atlas initialization and scoped credentials; rotate exposed credentials, migrate accounts and data.
- [ ] Email verification, password recovery, MFA for privileged roles, security/abuse review.
- [ ] Staging browser E2E, load/backup/restore, accessibility, monitoring.
- [ ] Merchant/provider onboarding and authorized production configuration.
- [ ] Explicit production release decision after all gates pass.

Talkora is out of scope. This document tracks source changes, not live service availability.

Integration: PR #12 merged verified PRs #2–10 into funfarm-v2; PR #13 merged corrected PR #11. All further feature PRs target funfarm-v2, not main.

## 9. Runtime evidence and release hardening
- [ ] 9.1 Strict Qwen evaluation: verify actual tool arguments, auto language detection, positive and negative inventory cases. CI passed, merged PR #33; real local model still pending.
- [ ] 9.2 Real n8n runtime CI: import/publish router and scheduler in fresh pinned container; verify actual scheduled receipt/support delivery, authenticated replay, reminders/reports and role-scoped inboxes. CI passed, merged PR #34; target laptop remains separate.
- [ ] 9.3 Voice diagnostics, local practice-only transcript comparison, event latency, capability indicators and model timing benchmark; CI passed, merged PR #35. Physical microphone and real model performance remain target-laptop gates.
- [ ] 9.4a Competition polish: 9:16 browser regression, real structured search positive/negative, simulated speech privacy and interactive 3D, offline video metadata gate, judge preparation; CI pending.
- [ ] 9.4b Target-device preflight, real Qwen and mic, actual local n8n, record and manually review final video, submit by 19 Dec.
- [ ] 9.4c After submission: share only official selected reel with genuine engagement; no automation or purchased interactions.
- [ ] 9.5 Separate production-readiness audit: account recovery, verification, privileged-role MFA, secret rotation, migration and operational monitoring. No live payment rollout or database changes without separate authorized production review.

- [ ] 9.5 Constrained model experiment: benchmark only, same six tests, default native planner unchanged. Previous native comparison failed; constrained 1.5B 3/6, 3B 4/6; both standard CI runs passed. Multilingual glossary and 3B retest passed 6/6, merged PR #39; new showcase configurations select 3B structured in PR #40. Existing settings preserved.

- [ ] 9.6 Final concierge: validated interpreted-filter review, exact form handoff, opt-in constrained local planner and CI regression. Freeze candidate pending CI and target device verification. Newly generated isolated showcase config selects verified 3B structured planner; existing settings unchanged.

- [ ] 9.7 Integrated recording-readiness rehearsal: same real Ollama, Chromium, MongoDB and n8n instance; Qwen six-case benchmark, browser filter review, negative/positive search, actual sandbox checkout and same-booking delivery verification. PR #40 merged; new integrated job pending. Physical mic/narration and target laptop remain manual gates.

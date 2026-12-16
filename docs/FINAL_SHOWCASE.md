# FunFarm 2.0 — final AIT showcase runbook
## Evidence
PR #31 merged into funfarm-v2 at 2d539e72809ca5d49399618de7b5820627488967. Push 49269195809 and pull_request 49269201202 each passed web, payment-unit, database and browser-showcase jobs. Browser test covers real Next/Express/MongoDB interaction with fixture accounts, search, gallery, availability, sandbox checkout, receipt reload, role dashboards and mobile navigation at 320, 390, 768px. It does not test actual Ollama inference, physical microphone/speech, Google provider, or real n8n execution. No production release.

## Local validation
Follow SHOWCASE_READINESS.md for the isolated fresh local Mongo replica set, private generated credentials and start commands. Never seed existing databases. Do not print environment files, tokens or passwords.
1. Run pnpm showcase:preflight after backend and frontend are running. It checks loopback endpoints, synthetic inventory, approved thumbnail, exact quote, installed model tag and local n8n health endpoint without making bookings or printing secrets. Reachability is not actual workflow or inference success.
2. Run pnpm showcase:qwen; all four real local model language probes must pass before claiming multilingual inference. Test speech manually (mic permission, transcript, spoken reply, explicit interruption). If unavailable, demonstrate structured search and disclose the limitation.
3. Import the two n8n exports and attach their three separate private header credentials per WORKFLOW_DELIVERY.md and SCHEDULED_WORKFLOWS.md. Activate local router and run a manual scheduler tick after creating a new synthetic reservation and test receipt. Confirm matching eventId delivered, inbox receipt present, scheduler heartbeat, then repeat and verify no duplicate output. Stop the scheduled workflow after demo.
4. On real device check light/dark, keyboard focus, mobile navigation, gallery and animation smoothness. A fresh CI smoke script creates a test booking; choose a different future slot for recording if already booked. Record only working features.

## Registration and submission copy
Title: FunFarm 2.0 — AI-Powered Farmhouse Booking Ecosystem
Suggested category: AI / Generative AI and full-stack Web / Automation (choose the actual category offered by AIT and course relevance; faculty approval if needed).
Problem: farmhouse discovery is fragmented across enquiries, inconsistent rate information and uncertain availability.
Description: A full-stack marketplace prototype with database-backed property discovery, availability and temporary holds, simulated checkout and receipts, role-specific dashboards, a local multilingual AI concierge and n8n workflow integration. Demonstration uses fictional listings and test payments only.
Technologies: Next.js, React, Express, MongoDB, Ollama/Qwen, n8n, Tailwind CSS, GSAP, native browser voice APIs, GitHub Actions and Playwright. No actual Rive or Three.js runtime. Disclose AI-assisted coding and original AI-assisted/author-created artwork; explain your own actual contribution, not a fabricated claim.

## Recording storyboard (2:30 target)
00:00–00:10: name, course, title. Narration: "Hello, I'm [name], studying [course]. This is FunFarm 2.0, an AI-powered farmhouse booking prototype."
00:10–00:30: "Finding a farmhouse can involve scattered information, unclear pricing and repeated availability enquiries. FunFarm brings discovery, availability, reservation and management into one application."
00:30–01:00: "The interface uses Next.js and React with GSAP motion. Express and MongoDB manage inventory and transactional reservations. The local Qwen planner calls restricted read-only inventory tools; n8n is designed to orchestrate durable sandbox events. The application has separate customer, owner and platform workspaces."
01:00–01:20: demonstrate an actual passing concierge query (or structured search fallback): Nashik, pool, 12 guests, max ₹2000/hour. Open the synthetic Demo Sage Retreat; show approved illustrated photo and exact rate.
01:20–01:45: choose an available four-hour slot. "The backend verifies capacity, overlapping reservations and the exact quote. This test checkout simulates success without charging real money." Show persisted receipt.
01:45–02:00: if real n8n passes, run the scheduler manually and show matching delivery record and in-app receipt; otherwise explicitly state local n8n runtime testing remains pending and show verified sandbox dashboard. Never stage a fake success.
02:00–02:30: show role dashboard and close: "This prototype demonstrates integrated discovery, reservation, role-based management and durable event handling. Automated browser tests passed. All listings and payments shown are synthetic. I used AI-assisted development and open-source tools; production payment and deployment gates remain open." Adapt to your actual contribution and observed runtime results.

## AIT submission gates
Based on the supplied AIT Tech Showcase Week 2026 student guidelines: registration 14 Dec 2026; final video 19 Dec 2026. One project per individual/team, up to two students; course-related or faculty approval. 2–3 min portrait 9:16, 1080×1920 preferred, MP4 preferred, English/Hindi/Marathi narration. Screen recording acceptable. Show real functioning project, avoid confidential data. Explain implementation, limitations, third-party/AI components and genuine contribution. Use only authorized media.
Suggested filename: AIT_TechShowcase2026_Course_ProjectTitle_StudentName.mp4
Review the complete recording; test the cloud link using an authorized reviewer account or equivalent permission check; submit through AIT's actual official form, not an invented URL. Confirm course, name, team and consent with faculty. Do not include passwords, keys, real personal records or private data. No video recorded or submission sent by this change.

## Stronger model evaluation (Task 9.1)
The Qwen probe now runs six cases: four automatic-language positive cases and negative budget/capacity cases. A correct card is insufficient: the actual model tool call must preserve city, guests, hourly budget in paise, property type and pool, without guessed slot, cursor or text filter. The stream must have the detected language and exact synthetic result. Strict evaluation is a diagnostic, not a guarantee of general model accuracy; tests of the evaluator itself do not run Ollama. Record real local results before claiming model readiness.

## Real n8n verification gate (Task 9.2)
The new n8n-runtime CI job uses the actual pinned self-hosted n8n container and fresh synthetic MongoDB fixtures. See N8N_RUNTIME_VERIFICATION.md. A passing job verifies that version and isolated runner configuration, not the operator's laptop. Continue using private native local n8n for the showcase.

## Voice and performance diagnostics
Task 9.3 adds a local-session Voice diagnostics panel inside Concierge. Use its practice-only checkbox and read the selected fictional language sample. The capture is scored by normalized word edit distance, never submitted to the chat. Check mic API and local voice indicators; installed recognition packs and permissions must still be tested. Capture, first answer, completion and playback timestamps are separate measured phases. Run pnpm showcase:qwen for strict model cases plus load, prompt/evaluation durations and p50/p95 completed-case timings. The provider explicitly keeps the model resident for 5 minutes when Ollama permits; no speedup is claimed without before/after measurements. See VOICE_RUNTIME.md.

## Competition focus (16 Dec 2026)
PR #35 passed ten CI jobs across push 49327510068 and PR 49327527637, including real n8n. This does not certify physical voice or real model. See COMPETITION_PLAYBOOK.md for the 16–19 Dec plan and judge questions. The expanded Chromium tests cover real structured fallback in a 540×960 portrait viewport, 3D interaction and four injected speech lifecycle samples. Simulated browser events are not acoustic accuracy evidence. Validate an existing recorded video locally with `python scripts/check-showcase-video.py path/to/video.mp4` (FFprobe required); it checks metadata only. Freeze new optional features before recording. No actual recording or submission performed.

## Recording-ready rehearsal
PR #40 passed all 11 CI jobs and repeated the real constrained model benchmark 6/6. The separate Integrated competition rehearsal workflow now checks the entire same-booking journey. See COMPETITION_PLAYBOOK.md for evidence and limits. Use a fresh dedicated local setup, Qwen 2.5 3B and structured planner (existing config overrides documented), and verify real n8n on the laptop. Do not use CI logs or screenshots as a substitute for an actual narrated demo.

# FunFarm 2.0 — final competition recording pack

## Frozen application reference
Approved application commit: aa5a0a7edc7e6221b8eaaa292ed0c3cd4dc9162e (PR #41). No optional feature additions or dependency upgrades before recording. The two standard CI runs 49766887842 and 49766899380 passed all ten jobs. Integrated rehearsal 49766887745, job 153315481958, passed on 16 December 2026: real Qwen 2.5 3B six-case inference, preflight, Chromium filter review and booking, ₹7,200 persisted test receipt, actual n8n scheduled delivery of that same booking, owner notification and platform acknowledgment. Integrated runner median 4.215 s, nearest-rank p95 13.104 s across six cases. PR #40 independent model run median 2.489 s; neither is a laptop latency measurement. Physical speech, actual recording and submission are not verified. Do not call this a production deployment.

## Prepare a clean isolated local demo
Use a fresh dedicated local MongoDB replica set and private generated fixture config per SHOWCASE_READINESS.md. Never seed an existing database or discard local edits. If needed, create a separate Git worktree from the frozen SHA. Verify git status and record git rev-parse HEAD. Follow the actual n8n import instructions in WORKFLOW_DELIVERY.md and SCHEDULED_WORKFLOWS.md; activate the router and scheduler. Do not record credential setup, passwords, environment files or private accounts.

PowerShell, repository root (after isolated setup):
```powershell
git rev-parse HEAD
git status --short
pnpm install --frozen-lockfile
ollama pull qwen2.5:3b
$env:FUNFARM_OLLAMA_MODEL="qwen2.5:3b"
$env:FUNFARM_CONCIERGE_PLANNER="structured"
pnpm showcase:qwen
pnpm showcase:backend
```
Run local Ollama with cloud disabled. Separate terminal:
```powershell
$env:FUNFARM_API_ORIGIN="http://127.0.0.1:5000"
pnpm build
pnpm start --hostname 127.0.0.1
```
Third terminal: same model/planner overrides, then pnpm showcase:preflight. Open http://localhost:3000. Login with synthetic accounts before recording. Confirm actual local inference and n8n delivery. Warm the model using a practice query; do not call warm latency a cold-start result. If local model or microphone fails, show typed or exact search and explain the limitation. If local n8n fails, do not claim it delivered. Never fake outcomes.

## Timed 2:30 narration and shot list
AIT: portrait 9:16, duration 2–3 minutes, 1080 × 1920 MP4 preferred, English/Hindi/Marathi narration, actual project visible. Suggested narration (adapt placeholders to actual course and genuine contribution; only describe observed results).

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00–0:10 | Live homepage, title overlay | Hello, I'm [name], studying [course]. This is FunFarm 2.0, an AI-powered farmhouse booking prototype. |
| 0:10–0:30 | Homepage, brief interactive retreat concept | Finding a farmhouse often involves repeated enquiries, unclear pricing and uncertain availability. FunFarm brings discovery, reservation and management into one experience. |
| 0:30–1:00 | Architecture overlay, actual concierge | Next.js and React power the interface. Express and MongoDB handle inventory and transactional reservations. Local Qwen extracts search preferences using a constrained schema. The server validates those filters and retrieves actual inventory records. n8n handles durable test events, with separate customer, owner and platform dashboards. |
| 1:00–1:20 | Real query and filter review | I want a farmhouse in Nashik with a pool for twelve guests, at most two thousand rupees per hour. The concierge shows its interpreted filters, which I can review or correct. |
| 1:20–1:40 | Listing, gallery, slot, hold | This fictional listing costs eighteen hundred rupees an hour. Four hours gives a server-calculated quote of seven thousand two hundred rupees. The backend checks capacity, conflicting reservations and the temporary hold. |
| 1:40–2:00 | Simulated checkout and matching delivered receipt | The payment is simulated and no real money moves. The receipt persists after reload. The committed booking event is processed by n8n, with a matching in-app notification and delivery record. |
| 2:00–2:30 | Role dashboards, closing title | FunFarm combines local multilingual AI, transactional booking and automated workflows. The selected planner passed six strict test cases in CI. All listings and payments shown are synthetic. I used AI-assisted development and open-source tools; my contribution was [actual contribution]. Thank you. |

Cut between genuine actions and genuine scheduler results to fit the video. Never stage a fake success. The illustrated retreat model is a concept, not a real property tour. Avoid loud music, unlicensed media and text too small to read. Captions: LOCAL QWEN 3B; AI FILTERS → VERIFIED INVENTORY; ₹1,800 × 4 HOURS = ₹7,200 TEST QUOTE; SANDBOX ONLY — ₹0 CHARGED; n8n → IN-APP RECEIPT.

## Final checklist
- [ ] Exact approved source SHA and clean working tree confirmed.
- [ ] Actual local preflight, six model cases, real n8n and test booking rehearse successfully (or limitations disclosed).
- [ ] Physical microphone and language packs tested if using voice.
- [ ] Receipt reload and matching notification confirmed; one delivery per event.
- [ ] 9:16 framing, readable text, clear narration, actual app visible.
- [ ] No secrets, personal records, private messages, unapproved people or unauthorized media.
- [ ] Course, name, title, syllabus relevance, meaningful personal contribution and AI/third-party disclosure correct.
- [ ] Complete recording reviewed; team approval where applicable.
- [ ] Run python scripts/check-showcase-video.py path/to/video.mp4. Metadata success is not narration or content approval.
- [ ] Suggested filename AIT_TechShowcase2026_Course_ProjectTitle_StudentName.mp4.
- [ ] Verify authorized reviewer access to video link.
- [ ] Submit through official AIT link by 19 December 2026 and retain confirmation.

Registration reported completed; final video submission is not verified. No engagement bots or purchased interactions.

## Judge preparation
Explain the constrained planner and exact paise conversion (backend/providers/ai/structured-search.mjs and backend/services/concierge-contract.mjs), overlap checks and transactional holds (backend/services/reservations.mjs), receipt/outbox deduplication (backend/services/test-workflow-delivery.mjs), scheduler heartbeat (backend/services/test-workflow-scheduler.mjs). Show evidence, not unsupported claims. Know your actual contribution. Production recovery, MFA, security audit, migration, live payment onboarding and release approval remain separate.

Source: supplied AIT Tech Showcase Week 2026 Student Rules & Submission Guidelines, sections 3 and 5–7. The narration is proposed, not mandated wording.

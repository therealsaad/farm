# FunFarm 2.0 — competition playbook

## Scoring strategy
From AIT Tech Showcase Week 2026 Student Guidelines: functionality 30, implementation and understanding 25, innovation 15, presentation 15, video quality 10, syllabus relevance 5. Prioritize the first 55 marks: a real, repeatable end-to-end story and the ability to explain the implementation. The recommended internal threshold is 60/100, not a guaranteed selection score. The proposed final result combines 50% technical evaluation and 50% verified Instagram engagement. No guarantee of winning.

## Critical path
- 16 December: finish competition regression, verify fresh local services, run real six-case Qwen evaluation and practice each language. Capture actual results, not simulated voice test results. If Ollama is too slow, use real structured inventory search and explicitly describe local AI limitations.
- 17 December: rehearse one successful booking from search to receipt, verify actual local n8n with matching receipt/inbox, repeat tick to demonstrate no duplicates. Test 9:16 framing, no horizontal page overflow, readable UI and captions. Do not show credentials or private data.
- 18 December: record 2:30–2:50 portrait MP4, narrate in English, Hindi or Marathi; add simple captions and cuts using only material you have rights to. Review entire video and validate metadata. Freeze the code used to record; document actual commit and limitations.
- 19 December: submit through official AIT form with appropriate reviewer permissions. Confirm submission receipt. Registration already reported complete; video is not yet verified/submitted.

## One memorable demonstration
"One request. One verified booking. One durable notification." Show a brief homepage/interactive concept, then ask for Nashik, pool, 12 guests, ₹2,000/hour. Use only real successful speech/model if available; typed or structured fallback is a valid honest demo. Show Demo Sage Retreat at ₹1,800/hour, select a future available 4-hour slot, ₹7,200 simulated checkout, persistent test receipt, actual local n8n inbox and dashboard. All inventory fictional and payments test-only. Show no Google live discovery if unconfigured. The interactive SVG projection is a fictional concept, not a tour.

## Judge preparation — understand, don't memorize
1. How does AI avoid inventing prices? Qwen plans read-only tools; strict contracts and MongoDB results determine displayed facts; free-form model prose discarded. It can still choose incorrect filters, so the real six-case evaluation is required.
2. How is double booking prevented? Transactions, guest/property lock versions, overlap checks and expiring holds; checkout rechecks quote and inventory.
3. Why n8n and an outbox? Committed event persists alongside payment state, router authenticates event reference, receiver checks committed records; unique event ID and majority write prevent duplicate receipt bundle. A retry can execute the workflow again without duplicating its persisted output.
4. What does the scheduler do? Each minute it processes bounded relay work, generates upcoming test reminders and previous IST day report, recovers eligible failures once; DB lease and heartbeat expose stale runs.
5. What does Fern do? State-driven original SVG character, explicit microphone start, browser speech APIs, local-only default, practice mode and measured timings. Not a real Rive runtime or full-duplex lip sync.
6. What is actually verified? Browser, DB and real n8n CI passed through PR #35; real target Qwen/mic/n8n must be checked. New portrait regression pending. Production payments, recovery/MFA, security and operations not released.
7. What did you contribute? Explain only actual work you performed (design decisions, implementation direction, testing or code you understand). Disclose AI-assisted development and third-party components. Know the files and data flow.

## Recording checklist
AIT requires 2–3 minutes, portrait 9:16, 1080×1920 and MP4 preferred. Screen recording with narration accepted. Use actual app, not a fabricated success screen. Do not include personal records, API keys, passwords, private messages, third-party unlicensed media or unapproved people. Use `python scripts/check-showcase-video.py path/to/video.mp4` to verify offline metadata; an audio stream does not prove clear narration. Manually check audio, text, title/course, current demo evidence and reviewer permissions.

## Fair-play engagement
20–27 December: if selected, share the official reel naturally with friends/family; invite genuine feedback. AIT lists proposed points: like 1, genuine comment 3, save 4, share 5. No purchased engagement, bots, fake accounts, spam or automated interactions. Winners announced 28 December under supplied schedule. Actual faculty instructions take priority.

## Model selection experiment
PR #36 passed both full CI runs, including portrait 3D/voice lifecycle checks and actual n8n. The next bounded experiment runs two real local Ollama models against the same six-case benchmark: existing qwen2.5:1.5b and qwen3:4b (optional thinking disabled for the candidate only). CPU GitHub runner, isolated fictional MongoDB fixtures, no cloud model/API key. A failed case remains failed. Do not select a model solely by speed, or claim runner latency is laptop latency. Require correct filters, positive/negative results and successful local rehearsal before recording. This experimental workflow is separate from the standard CI workflow; no baseline model change until evaluation evidence supports it.
References: https://ollama.com/library/qwen2.5:1.5b ; https://ollama.com/library/qwen3:4b ; https://docs.ollama.com/capabilities/thinking ; https://docs.ollama.com/faq .

## Initial real model results and refinement
Baseline qwen2.5:1.5b run 49746548895, job 153247471024: 0/6 strict cases; five invalid arguments and one filter mismatch, p50 4730 ms and p95 6843 ms for six completed cases. This is real CPU CI evidence, not laptop latency. Candidate Qwen3 original run is preserved separately. Refine the planner with generic, explicit argument descriptions, hourly/total budget distinction, omission of unknown optional fields and a non-benchmark example. Strict contracts and benchmark cases unchanged. Failure diagnostics report known argument field types and safe validator categories for synthetic benchmark cases, not raw model arguments. Database CI files now run serially to prevent global scheduler tests from consuming another file's fixture; concurrent operations within individual tests are unchanged. The follow-up comparison is empirical and must pass before making model-accuracy claims. Do not record the failed baseline as successful.

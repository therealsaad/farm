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

## Model evidence and competition fallback (16 Dec)
Initial real Qwen2.5 1.5B 0/6; Qwen3 4B 0/6. Refined native prompt 1/6 and 0/6 respectively. PR #37/#38 remain unmerged; the new branch starts from last verified main development commit (PR #36). Experiment with an Ollama JSON schema constrained inventory-only planner and exact server-side rupee conversion, compare Qwen2.5 1.5B and 3B without altering the benchmark. Not activated by default, cannot handle availability, total-budget or booking requests. This is model extraction, not deterministic parsing or a fabricated pass. Existing exact inventory UI remains available with a prominent link. Use real structured search for recording unless actual model accuracy and local responsiveness pass. Database tests serialize shared fixture files; internal transaction races remain tested. No production writes or live payments.

### Constrained planner iteration 2
Actual run 49760704650: Qwen2.5 1.5B 3/6, p50 3138 ms, p95 7125 ms; Qwen2.5 3B 4/6, p50 2408 ms, p95 5997 ms. Both failed Hindi and Marathi; 1.5B also failed Hinglish. Standard CI passed both runs. Retest 3B with bounded multilingual catalog vocabulary and explicit city aliases. Original benchmark and validators unchanged. Unknown words and negations retained; the glossary is not a general translator and semantic accuracy remains subject to testing. Tests cover Pune and Igatpuri, not only benchmark fixtures. Failure diagnostics show field names, not prompts. No automatic model switch; 1.5B is not selected based on its prior result.

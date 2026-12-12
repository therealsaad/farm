# FunFarm 2.0 — product and engineering source of truth

## Vision
Premium India-first farmhouse, private villa and group-stay marketplace. Build real, reliable functionality before marketing it. Preserve existing accounts and data through reviewed migrations; keep main untouched during development.

## Target stack (proposed, validate versions and pricing before adoption)
- Next.js App Router, React, strict TypeScript, Tailwind, shadcn/ui, Motion; pnpm.
- MongoDB Atlas / Mongoose as the application database, MongoDB geospatial and optional Atlas Vector Search; Redis for cache/rate limits. Migrate frontend auth to trusted backend sessions; retire Supabase after migration validation. See MONGODB_ATLAS.md.
- Server-side APIs; transaction-safe inventory, pricing, booking state machine and payment ledger. MongoDB transaction serialization protects against overlapping reservations when all writers use the same protocol. Razorpay/Route subject to provider approval; signed webhooks and idempotency.
- Vercel AI SDK with provider abstraction (Gemini/Qwen), Sarvam multilingual voice, retrieval over verified listings, English/Hindi/Marathi. AI cannot invent availability, prices or confirm payments.
- S3/CloudFront media, Mapbox maps, Resend and WhatsApp Cloud API, PWA, Flutter later.
- n8n for operational workflows; transactional outbox and dedicated workers for critical delivery. Avoid duplicating orchestration with Inngest unless needed.
- Vercel frontend/server APIs, Railway workers/n8n; Sentry, OpenTelemetry, Vitest, Playwright, GitHub Actions, backup restore drills.

## Product backlog
1. Guest: cinematic discovery, map/filter/search, verified listings, gallery/360 tours, wishlist, comparison, group/day/overnight booking, calendars, multilingual AI voice concierge.
2. Booking: availability locks and expiry, server pricing, seasonal/hourly rates, meals/add-ons, coupon rules, cancellations, refunds, receipts, payment verification.
3. Owner: onboarding and verification, property media, scoped inventory and calendars, messaging, revenue, occupancy and payout reconciliation.
4. Admin: owner verification, moderation, disputes, commission and audit controls, CMS, risk reviews and aggregated analytics.
5. Growth: SEO, accessible mobile PWA, opt-in notifications, transparent reviews and referrals.
6. Monetization hypotheses: booking commission 8–15%, featured listings, owner subscriptions, add-ons and corporate bookings. Validate economics and requirements before launch.

## Motion design system
Premium editorial photography, forest/cream visual palette, subtle page and card transitions, interactive gallery, map-to-list transitions, skeletons, booking progress, dashboard chart transitions. Use Motion for UI, Rive/Lottie selectively for small branded illustrations, CSS for simple effects. GSAP only for a justified cinematic sequence. Respect prefers-reduced-motion, keyboard access, performance budgets and low-end mobile; never animate at the expense of usability. Verified property images must be real; generated art can be used for clearly illustrative marketing.

## n8n operations
See automation/README.md. Use reusable conventions across projects, not shared credentials, data, or databases.

## Delivery gates
- Phase 1: security and data foundations; eliminate mock auth/booking success, default admin seeding, leaked secrets; review MongoDB authorization and schema, migrate accounts safely; enable strict builds and CI.
- Phase 2: premium design system and motion, mobile and discovery.
- Phase 3: real property/booking/payment engine.
- Phase 4: AI concierge and n8n event workflows.
- Phase 5: owner and platform operations, analytics, load/security/accessibility tests, staging and launch.
- Production gate: actual passing tests, backup/restore, tenant isolation, verified payments, concurrent booking tests, observability, real end-to-end smoke checks. No mock or silent fallback in production.

## Initial branch safety notes
Legacy booking mutations are intentionally blocked pending authoritative pricing and inventory; old booking reads require a reviewed schema/RLS. Previous SQL work is superseded; enforce all access and owner scoping in the MongoDB-backed API. Do not deploy this branch or apply old seed scripts. Assign privileged roles through trusted server-side administration only after owner approval, reconcile existing role records, and remove/revoke legacy demo accounts. Rotate any exposed secrets; deleting a tracked file does not erase Git history. No live data migration or provider setup has been performed.

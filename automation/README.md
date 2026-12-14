# n8n automation blueprint

n8n handles asynchronous business operations, not the booking/payment source of truth. Deploy as a private service with a separate database, encrypted credential storage, TLS, authenticated ingress, least-privilege service credentials and execution-retention limits. Scale via supported worker/queue mode if needed. Review n8n licensing before embedding or reselling it.

## Planned workflows
| Event | Workflow | Controls |
|---|---|---|
| booking.confirmed | Send opted-in email/WhatsApp and owner notification | Verified payment and confirmed booking only |
| booking.upcoming | Send check-in reminder | Consent, quiet hours, deduplication |
| booking.cancelled | Notify parties and reconcile refund status | No arbitrary refunds; verified backend state |
| property.submitted | Owner verification task | Human approval, no auto-publish |
| booking.completed | Request a review | One request per booking, opt-out |
| payment.failed | Operational alert | Redact payment/PII data |
| daily.summary | Owner and admin summaries | Tenant-scoped aggregate data |
| workflow.failed | Alert and retry/dead-letter handling | Backoff, audit logs |
| guest.support.requested | Route to human support | Human approval for sensitive actions |

## Event contract
Backend writes events to an outbox in the same transaction as domain state. Worker delivers minimal payload with stable event ID, type, timestamp, schema version and entity ID to authenticated n8n webhook. Consumers deduplicate by event ID; retries never repeat side effects. n8n reads needed details through narrowly scoped backend APIs. Never send raw credentials, payment data or unnecessary PII. Backend enforces permissions and payment verification. Workflow JSON exports and test fixtures will live here; no real credentials in Git.

Official references: https://docs.n8n.io/ and https://docs.n8n.io/hosting/scaling/queue-mode/
Status: architecture only; no workflows imported, deployed or connected yet.

## AIT showcase starter
See workflows/showcase-event-router.json and docs/SHOWCASE.md. Import into a private local n8n instance, manually attach Header Auth credential named x-funfarm-relay-key with the matching dedicated relay key, activate the workflow on the local instance and use pnpm demo:n8n:relay. Only routes test events and returns acknowledgments; no email, WhatsApp, refund, or other side effect. Delivery is at-least-once: a lost acknowledgment can cause a repeated workflow execution. Before adding side effects implement durable receiver idempotency, authenticated delivery and opt-in notification policy. Do not save secrets in workflow exports. Local runtime import and execution are not verified yet.

## Task 7.2 — durable sandbox outputs
The existing workflow export now requires two separate Header Auth credentials (incoming x-funfarm-relay-key; outgoing x-funfarm-receiver-key). Import the updated workflow instead of activating both versions. See docs/WORKFLOW_DELIVERY.md. The workflow validates event references, calls the loopback backend receiver and only then returns its acknowledgment. No real external communications. MongoDB uniquely stores one output bundle per event ID, including test receipt and customer/owner inbox records. Local runtime import still requires testing.

## Task 7.3 — scheduled sandbox orchestration
Import the separate showcase-scheduler.json export alongside the durable router, attach its distinct local Header Auth credential and configure the operator-controlled scheduler as documented in docs/SCHEDULED_WORKFLOWS.md. One-minute ticks generate deduplicated in-app reminders and daily platform reports, process bounded relay work and recover eligible failed events once. Real n8n runtime verification remains pending.

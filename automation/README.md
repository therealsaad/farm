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

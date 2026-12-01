# Payment Integration (Maya Sandbox)
- POST /api/v1/checkout computes server totals, decrements stock atomically, honors Idempotency-Key, and creates a Maya Sandbox session.
- POST /api/v1/webhooks/maya verifies HMAC-SHA256 x-maya-signature on eq.rawBody (401 on mismatch), deduplicates event IDs, and validates PHP amount.
- GET /api/v1/orders/:id reconciles pending_payment orders against Maya /payments/v1/payment-rrns/:orderId.
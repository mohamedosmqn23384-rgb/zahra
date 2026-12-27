# Zahra Stage 3 — account and subscription architecture

Status: planning only. This document does not enable checkout, create a database, or change the live service.

## Why this stage is required

The current app has no authenticated customer identity and no persistent database. Browser-local storage cannot prove that a person owns a subscription. Do not grant Plus access based on a browser flag, a checkout redirect, an email address supplied by the browser, or a client-side Price ID.

## Proposed implementation boundaries

1. **Identity:** introduce a real sign-in system before offering paid access. Use a maintained authentication provider or a carefully reviewed authentication implementation. Require verified email ownership, secure session cookies, CSRF protection where applicable, rate limits, and account recovery. Never store plaintext passwords.
2. **Database:** use managed PostgreSQL only after the owner approves its ongoing cost. Keep database credentials in the backend environment, never in frontend code or Git.
3. **Checkout:** the backend creates Stripe Checkout Sessions only for an authenticated account and only for the two server-configured Price IDs. The browser may request a plan key such as `monthly` or `yearly`, but must never choose an arbitrary Stripe Price ID or amount. Use Stripe-hosted Checkout.
4. **Entitlements:** the backend grants Plus only from verified Stripe webhook state. A successful redirect is not proof of payment. Every Plus-only API operation must check the current server-side entitlement.
5. **Customer self-service:** provide a Stripe Billing Portal session only for the authenticated account's stored Stripe customer. Explain cancellation timing and renewal terms before purchase.
6. **Operations:** verify webhook signatures using the unmodified raw request body; persist processed event IDs; make event handling idempotent; log event IDs and outcomes but never log secrets or full payment data.

## Proposed relational data model

### users
- `id`: UUID primary key
- `auth_subject`: unique identity-provider subject
- `email`: verified email, unique where supported
- `created_at`, `updated_at`: timestamps

### stripe_customers
- `user_id`: UUID primary key and foreign key to users
- `stripe_customer_id`: unique Stripe customer ID
- `created_at`, `updated_at`: timestamps

### subscriptions
- `id`: UUID primary key
- `user_id`: foreign key to users
- `stripe_subscription_id`: unique Stripe subscription ID
- `stripe_price_id`: configured monthly or yearly Price ID
- `status`: Stripe subscription status
- `current_period_end`: timestamp, nullable when unavailable
- `cancel_at_period_end`: boolean
- `created_at`, `updated_at`: timestamps

### stripe_webhook_events
- `stripe_event_id`: primary key (deduplication)
- `event_type`: text
- `processed_at`: timestamp
- `processing_status`: text
- `last_error`: safe, redacted diagnostic text

Do not store card numbers, CVCs, bank credentials, or other payment-instrument secrets in Zahra's database.

## Proposed API contract

- `POST /api/account/checkout`: authenticated; accepts only `monthly` or `yearly`; creates a Checkout Session for the matching server-side Price ID; returns only the hosted Checkout URL.
- `POST /api/account/portal`: authenticated; creates a Billing Portal Session for the signed-in user's stored Stripe customer.
- `GET /api/account/subscription`: authenticated; returns a minimal server-derived plan/status/renewal/cancellation summary.
- `POST /api/stripe/webhook`: public Stripe endpoint; verifies signature against raw body; deduplicates event ID; synchronises customer/subscription state.
- All Plus-only server routes: require a valid user session and an active/trialing entitlement according to the explicitly approved access policy. No Plus access is currently enabled.

## Webhook handling rules

- Handle `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, and `invoice.payment_failed`.
- Resolve the user using server-created metadata and the stored Stripe customer mapping; never trust a user ID supplied in webhook metadata unless it matches the server-created checkout record.
- Fetch the current Stripe subscription when event ordering could make an event stale.
- Record each event ID transactionally before/with applying state; repeated deliveries must not duplicate records or grant extra access.
- A failed invoice should follow the documented grace/access policy; do not invent one in code. Expired, unpaid, canceled, or otherwise ineligible subscriptions must not retain Plus indefinitely.

## Privacy and customer clarity

Before launch, publish and link clear Terms, Privacy Notice, subscription renewal/cancellation details, and refund/contact information. State the price, billing interval, renewal, and cancellation effect before the customer confirms payment. Collect only data needed to run accounts and subscriptions; define retention and account deletion procedures. Review UK consumer, privacy, tax, and digital-content obligations with qualified help before taking live payments.

## Acceptance tests before any live launch

- Anonymous users cannot create a paid Checkout Session or access Plus endpoints.
- Monthly and yearly choices map to the exact configured test Price IDs and correct GBP amounts.
- A forged success redirect does not grant Plus.
- Invalid webhook signatures are rejected.
- Duplicate webhook events are safely ignored.
- Out-of-order subscription events cannot restore expired/canceled access.
- Payment failure, renewal, cancellation-at-period-end, immediate cancellation, and subscription deletion update the account correctly.
- A user cannot view another user's subscription or open another user's Billing Portal.
- No card details or secrets appear in logs, frontend bundles, Git history, or API responses.
- Backup, restore, account deletion, and webhook retry procedures are documented.

## Release gates

Do not create a paid database, add paid infrastructure, merge this work into the production branch, or enable live Stripe mode without the owner's explicit approval of the relevant cost or release action. Keep the current public Free experience working throughout development.

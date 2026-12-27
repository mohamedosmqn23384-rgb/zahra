# Zahra Plus — Stage 3 payment setup

Status: **configuration approved; Stripe integration not connected; no payments are active.**

## Approved commercial settings

- Free plan: £0.
- Zahra Plus monthly: £4.99 GBP, recurring monthly.
- Zahra Plus yearly: £49.99 GBP, recurring yearly.
- Checkout: Stripe-hosted Checkout.
- First implementation and verification must use Stripe test mode.
- No free trial at launch.
- Customers must be able to cancel; cancellation and refund terms must be shown clearly before purchase.
- Do not activate live checkout until the owner has reviewed the final customer journey and approved live payments.

## Customer-facing product description

"Zahra Plus gives you access to the additional Zahra features listed on the website. Zahra is designed for English and any language, with multilingual understanding, responses, language switching and translation where supported."

Do not promise unlimited usage, guaranteed language accuracy, a particular voice, or features that have not shipped.

## Required Stripe Dashboard setup

In the owner's Stripe account, in **test mode**:

1. Create one product named **Zahra Plus**.
2. Add a recurring monthly price of **£4.99 GBP**.
3. Add a recurring yearly price of **£49.99 GBP**.
4. Record the two Stripe Price IDs (they begin `price_`) privately.
5. Create a webhook endpoint for the backend URL:
   `https://zahra-ai-live.onrender.com/api/stripe/webhook`
6. Subscribe the webhook to at least:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
7. Store the Stripe secret key, webhook signing secret and Price IDs in the Render backend environment only. Never put secrets in GitHub, browser JavaScript, chat, or this document.

## Backend and account requirements before accepting subscriptions

- Stripe secret key and webhook signing secret must be configured in Render.
- Both test Price IDs must be configured in Render.
- A persistent database is required to associate Stripe customer/subscription IDs with Zahra user accounts and enforce Plus access. The current website has no sign-in/customer account system and stores notes locally in each browser; local browser storage is not sufficient proof of a paid subscription.
- Implement authenticated customer identity, subscription status synchronisation, cancellation/customer portal, idempotent webhook processing, and server-side entitlement checks before showing Plus features.
- The backend must validate webhook signatures against the raw request body.
- Test successful checkout, failed payment, renewal, cancellation, duplicate webhook delivery, and revoked/expired access.
- Do not collect card details on Zahra's own pages. Use Stripe-hosted Checkout.

## Important distribution note

If Zahra later sells digital subscriptions inside an Android app distributed through Google Play, review the current Google Play billing rules and applicable regional programmes before choosing the in-app payment route. A Stripe web checkout must not be assumed to satisfy Play billing requirements.

## Release gate

**Do not enable live mode or publish a paid offer until** the owner has completed Stripe's account and payout verification, the database and sign-in system exist, test cases pass, and the owner has explicitly approved the final live checkout and customer terms.

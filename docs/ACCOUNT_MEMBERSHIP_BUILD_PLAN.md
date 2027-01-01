# Zahra secure accounts and memberships

## Current state

This is a preparation schema, not a live account service. There is currently no Postgres database connected to the Render backend and no email-verification provider configured. Public registration and paid checkout must remain closed until those dependencies are configured and tested.

The anonymous Stripe checkout route is deliberately closed. A test-mode Stripe key alone is not enough to open payments.

## Required production components

1. A durable PostgreSQL database with automated backups and a tested restore process. Do not use an expiring development database for real customer accounts.
2. Server-only database credentials, never exposed to the browser or committed to Git.
3. Password hashing with a memory-hard password hashing function (Argon2id preferred; scrypt is an acceptable fallback), rate limits, generic login errors, email verification, password reset, and session revocation.
4. Secure session cookies (HttpOnly, Secure, SameSite policy appropriate to the cross-origin frontend), CSRF protection, strict CORS allow-list, and account/session audit logging.
5. Email delivery for verification and password-reset links. Store only token hashes; tokens must be single-use and expire.
6. Stripe Test-mode products/prices, authenticated checkout, customer-to-user mapping, signature-verified webhook processing, idempotency, cancellation handling, and server-side entitlements. Never trust a plan or payment status sent by the browser.
7. Family invitations with explicit acceptance, roles, age-appropriate safeguards, and private-by-default profiles. One family member must not be able to read another member's chats unless the product explicitly provides a consent-based sharing feature.
8. Account deletion/export and privacy/retention notices before public launch.

## Proposed plans

- Free: no payment.
- Extra: proposed £4.99/month, not for sale.
- Family: proposed £8.99/month, not for sale.
- Business: quote only, not for sale.

Prices and feature limits must be confirmed before configuring Stripe. Essential accessibility features should remain available without payment.

## Database migration

Apply `db/schema.sql` to a dedicated production PostgreSQL database only after confirming the provider, region, retention, backup policy, and access controls. The API should use a least-privilege database role. Do not paste credentials into chat or commit them to GitHub.

## Launch gates

Registration stays disabled until the database and email verification are working. Checkout stays disabled until authentication, verified email, webhook signature verification, subscription lifecycle handling, and entitlement checks pass end-to-end tests in Stripe Test mode. Live payments require separate, explicit owner approval.

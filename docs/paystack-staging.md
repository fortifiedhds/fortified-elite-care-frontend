# Paystack staging return routes

Follow the backend's [exact staging setup](../../fortified-elite-care-backend/docs/paystack-staging.md) for merchant callback/webhook URLs, Render keys, staging prices, IP allowlisting and a complete test transaction.

The frontend receives the browser at `https://fortified-elite-care-frontend.vercel.app/portal/payments/return`. It verifies the transaction through the existing first-party API proxy. No frontend Paystack key is required for the hosted-checkout integration.

`vercel.json` explicitly rewrites `/portal/payments/return` to `/index.html`, and includes `/console-7c6e4b9f2a83/enrolments/:id/payments` through the admin page matcher. The API proxy remains first. Unknown routes are not swallowed by a broad SPA rewrite. Cloudflare uses the shared application route inventory, which already includes both pages.

The callback preserves only a validated FEC transaction reference through sign-in. A return URL is not a paid state: the result screen relies on server verification. Existing Safari/Chrome first-party cookie handling remains in place.

Download links continue to use the authenticated PDF endpoint. The updated receipt PDF and email show the package, total, dates, billing period, payment method, references and next invoice. These display changes do not change payment or approval permissions. Emails/PDFs never invent tax, discounts or card details.

These features require the matching backend/frontend release. Deploy the matching backend migration and code before the frontend, then exercise a test-mode payment from the deployed staging website. Test opening and refreshing the callback URL, signing in after session expiry, the PDF download and the receipt email on a phone.

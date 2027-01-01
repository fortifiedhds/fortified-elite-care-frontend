# Operations

Current December additions: [enrolment, payments, timed visits and doctor resources](enrolment-payments-and-visits.md). This includes audited admin form edits, patient-specific payment review, personalised welcome PDFs and download/sign/reupload documents. Historical source-material limitations below do not disable these implemented workflows.

## Local development

Use the [local manual testing guide](../../fortified-elite-care-backend/docs/local-manual-testing.md) to prepare the API with `npm run local:setup` and preserve your existing `.env`. Local API: `http://127.0.0.1:3000/api/v1`; browser: `http://127.0.0.1:5173`. After a backend pull, migrate/build before restarting it. Frontend changes use Vite's live reload; environment changes require restarting the corresponding process.

Start the sibling API and migrate its database using the [backend runbook](../../fortified-elite-care-backend/docs/operations.md). With Node.js 24:

```sh
npm ci
cp .env.example .env
npm run dev
```

Use `Copy-Item .env.example .env` in PowerShell. Open `http://127.0.0.1:5173`. The dev server uses a strict port so the API origin can be set explicitly. `VITE_API_URL` is read by Vite at build time. Restart Vite after changing it. Never place server secrets in a Vite environment variable.

## Full workflow smoke check

1. Configure SMTP and provider credentials using the [authentication setup](../../fortified-elite-care-backend/docs/authentication.md). Create a patient and a doctor using the same service area, completing each email verification. As the patient, save and resume a registration draft, then submit.
2. Bootstrap the first administrator from the backend environment and sign in at `/console-7c6e4b9f2a83` using password and email OTP. In **Enrolments**, review the patient registration and confirmed payment, then approve the patient and doctor. Client numbers are assigned automatically.
3. As the patient, confirm that home visits are allowed in **Care permissions**. Submit a baseline self-report and request a checkup for today in the service timezone.
4. As admin, assign the request directly or release it for claims. As doctor, send a claim; as admin approve it with a confirmed time. As the assigned doctor, open the clinical baseline and verify the submitted self-report is visible there. Save a consultation draft, then sign it. Add a signed correction if exercising the addendum flow.
5. As the clinical reviewer, release the signed summary under **Visit management**. As the patient, open **Visit summaries** and verify it displays the released summary.
6. Try the quote enquiry on **Payments** and review the service agreement page. See [FEC's outstanding decisions](../../fortified-elite-care-backend/docs/checkout-and-agreement.md) for the activation dependencies.

Use synthetic accounts and separate browser sessions for the three roles.

Verify first-time Google onboarding and a subsequent direct sign-in. Create a password in Settings for a Google-only account, then verify password sign-in. In Administrators, create a separate restricted administrator and confirm that its queues match its grants. Upload and download a synthetic document. Provider-backed checks require configured accounts, while automated suites use provider fakes.

## Builds and preview

```sh
npm run lint
npm test
npm run build
npm run preview
```

For Cloudflare Pages use Node.js 24, `npm run build`, the `dist` output directory, and the HTTPS API base URL ending in `/api/v1`. Serve the SPA entry for client routes so a direct visit to a portal URL works. Use same-site HTTPS custom domains for the app and API and set the backend `WEB_ORIGIN` to the exact web origin.

If authentication fails, inspect the browser network response for `/auth/me`. Check the cookie and configured origin, then ensure the backend health endpoint responds. If a route loads on navigation but fails on refresh, check SPA routing at the host.

# Patient, doctor and admin workflows

Reference for the December 2026 meeting changes. API decisions and configuration are documented in the sibling backend's [implementation reference](../../fortified-elite-care-backend/docs/enrolment-payments-and-visits.md). This document describes the screens, state transitions and practical limits for frontend implementation and demos.

## Feature boundaries

| Directory                       | Responsibility                                                                                                 |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `src/features/care-forms`       | Catalog-driven registration, conditional required fields, drafts, clinical forms and administrative amendments |
| `src/features/billing`          | Package selection, invoices, payment methods, receipts and verified Paystack return                            |
| `src/features/scheduling`       | Monthly pattern controls and reschedule requests/decisions                                                     |
| `src/features/doctor-documents` | Published doctor packs and signed returns                                                                      |
| `src/features/portal/admin`     | Enrolment search, certificates, visit assignment and document administration                                   |
| `src/shared/api`                | Generated API types, first-party authenticated transport and safe errors                                       |

Styles belong to the relevant feature or shared design system. Payment styling is in `billing.css`; there is no new global redesign override stylesheet. API responses are parsed with `readResponse`, errors with `messageFor`, and deliberate browser validation uses `UserFacingError`. Mutating requests use the existing CSRF-aware client/secureFetch.

## Patient experience

After OTP verification or Google onboarding, a pending patient signs into the portal. Registration at `/portal/registration` uses six resumable sections. Applicable fields in sections 2–6 are required before submission. Save and exit remains available for incomplete drafts. Attempting final submission focuses the missing section rather than silently treating a draft as complete.

The catalog supplies labels, options, visibility and requirement metadata. A controlling No hides its dependent fields and clears their answers. “Other” shows an explanation only when selected. Caregiver relationship is removed. Sponsor details require the explicit sponsor choice. Old drafts can contain retired keys, but those are hidden/ignored and not returned as active questions.

Submission thanks the patient and provides a Continue to payment action. The acknowledgement email is warm and explains the next step. Pending patients receive one two-message reminder sequence, due four and eight hours after their first authenticated session. Signing in again does not restart it. The backend counts successful historical deliveries across old pilot cycles and suppresses queued extras after two. Completion cancels unsent reminders. These timings are backend-owned; the page does not run long-lived reminder timers.

## Payments screen

`/portal/payments` loads server-defined monthly Silver/Gold/Platinum prices and availability. Missing prices display “Price available from FEC” and a pricing enquiry. No client default amount is invented. An issued invoice persists even when the page is refreshed.

For an invoice due now, patients can choose:

- Paystack: opens hosted checkout. FEC confirms a successful transaction automatically after server verification.
- Direct bank transfer: displays configured bank details and invoice reference, explains the 24-hour confirmation window and collects sender/transaction details. Declaring a transfer displays awaiting confirmation; it cannot produce a paid receipt.

Missing merchant credentials disable online checkout. Missing or placeholder bank configuration disables transfer. Cash is absent. Future renewal invoices are visible as Upcoming and cannot be paid early through this version of checkout.

The document list distinguishes Payment due, Upcoming, Transfer awaiting confirmation, Paid and Cancelled. View invoice/receipt uses current resource state; download opens an authenticated branded PDF from the API. A paid receipt contains the receipt number and confirmation date. An invoice is explicitly an amount outstanding. Confirmed payment also queues a branded PDF receipt by email. Invoice-issued/payment-due emails attach the applicable invoice.

Renewal uses a calendar anniversary, not a fixed 30-day duration. The original billing date survives shorter months. Payment is manual each month; there is no saved-card automatic debit, proration, refund interface or automatic service suspension.

## Paystack return and login

`/portal/payments/return?reference=FEC-<uuid>` shows checking, confirmed, unconfirmed or failed verification states. The browser never marks an invoice paid from a query parameter. It calls the verify endpoint and uses the returned invoice. If sign-in is required, only the validated reference on this exact return route is preserved through authentication. External return destinations and arbitrary query strings remain rejected.

The route is included in the main application route inventory and hosting output. Existing first-party `/api` proxying is retained so iPhone browsers can send authentication cookies. Do not point a deployed frontend directly at an unrelated origin to work around a proxy error. See [first-party authentication](first-party-auth.md).

## Admin enrolments

The admin console's Enrolments view defaults to all accounts and supports full-name/email search, account type, approval status, enrolment progress and pagination. It is backed by `GET /admin/enrolments`, not just the recent dashboard queue. Full name, email and collected telephone are visible. Approved doctors remain in the list and their certificate profile remains accessible.

Patient rows distinguish incomplete registration, completed/unpaid and completed/paid. Approve remains disabled until registration and payment are complete; the server independently enforces the rule. Existing approved accounts keep their status.

View/edit registration opens the catalog wizard, including draft data. An admin amendment requires an explicit reason and the current revision. The server retains before/after answers and actor details. Submission identity and sign-in identity remain separate: changing a contact-email answer does not change the verified login email. Conflicts ask staff to reload, preventing a silent overwrite.

View payments opens the patient-specific payments route under `/console-7c6e4b9f2a83/enrolments/:id/payments`. An enrolment administrator may issue an agreed invoice and confirm a bank transfer after reconciliation. This does not reintroduce a global Billing module or sidebar item. A reconciliation reference and explicit confirmation checkbox help staff distinguish a customer claim from a received payment.

## Monthly visit preference and appointments

The patient chooses first/second/third/fourth/last and Monday–Sunday. The UI previews a concrete date. For example, second Friday resolves to 11 December 2026. Last weekday avoids a missing fifth occurrence. Existing day-of-month records still display correctly; a newly saved pattern replaces that preference for future requests.

Approval plus the required care consent requests the next monthly slot. Doctor/admin assignment adds a confirmed clock time. Dates alone are not described as confirmed appointment times. Clock inputs and appointment labels use the FEC service timezone, `Africa/Lagos`. If FEC changes its operating timezone, update the display contract alongside the backend configuration.

New visits are admin-only. Administrators can assign directly or make them available for doctor claims. Doctors propose a time; admin approval is required before assignment, while rejection requires a reason. See [claim review](visit-claim-review.md). Matching is based on service area and manual confirmation, without an integrated personal calendar or automatic workload matching. A signed visit requests the following month's routine slot.

Dashboard/email reminders are scheduled 24 hours and one hour before the confirmed appointment for both people. If assignment occurs inside a reminder window, the elapsed reminder is skipped. Rescheduling/reassignment replaces unsent reminders. The UI must never infer payment, assignment or reminder delivery from an optimistic local-only state.

## Rescheduling

The patient's appointment card offers a date-change request with a reason. One pending request is allowed per appointment. The existing date stays in force while staff review it. A signed/started clinical record cannot be moved through this flow.

Admin Visit management shows pending requests, proposed/original dates, patient identity and decision controls. Approval requires a future clock time and decision note. Staff confirm availability with the doctor first; approval retains the assigned doctor. Decline retains the old appointment. Decisions refresh the appointment view and notify both parties. The change applies to that appointment, preserving its original monthly entitlement and leaving the recurring preference untouched.

## Doctor registration and clinical work

The register screen uses a short introduction. For Doctors explains verification, required certificates and the review process in context. Professional registration is labelled MDCN Folio Number. University Medical Certificate and MDCN Certificate of Registration are both compulsory before review. Approved profiles remain accessible to enrolment administrators.

The consultation note is an electronic form tied to an assigned visit. Doctors save drafts and sign the completed note. Signed corrections use addenda. A clinical reviewer releases the summary. The patient sees the released summary only; private findings and addenda are not exposed. The assessment question reads “Number of falls in the last 12 months.”

## Doctor resources and signed returns

Approved doctors find a personalised welcome pack in Documents. The two-page PDF uses the recorded full name rather than an inferred surname, handles existing titles, and includes Dr. J.O. Olabisi, FWACP beneath Medical Director. Downloads require an authenticated approved-doctor account.

The same area lists published FEC resource PDFs. Where signing is required, the doctor downloads, signs and returns PDF/PNG/JPEG up to 10 MB. A submitted copy is bound to that exact document version. A new version requires a new return. The interface does not present this as an electronic signature or witness service.

The backend engineer supplies the source PDFs and their version/signature metadata in the backend catalogue. Admin Documents lists sources read-only under FEC reference documents and returned signed copies under Submitted records. A doctor profile links to that doctor's submitted records. The private-file history interface has been removed; existing stored files are preserved and new generic uploads remain unavailable. Patient/doctor Documents do not gain a general private storage area. Pending source documents should be supplied and approved before publication; do not upload speculative legal content as an executed agreement.

## Notifications and customer language

Review emails include the person's name/email and telephone when collected, with a button to the correct admin console review route. Clinical answers and certificate attachments are excluded. Client messages welcome applicants and explain the next step, without implying that an unreviewed account has been rejected. Dashboard notifications appear at their persisted availability time. SMTP delivery and retries are server-owned.

## Verification and deployment

Use Node >=22.12. Run `npm ci`, `npm run generate:api` after rebuilding/exporting the backend OpenAPI contract, `npm test`, `npm run build` and `npm run lint`. The production build includes Vercel/Cloudflare routing output. Deploy the additive backend migration and API before the matching frontend.

Unit/component tests cover conditional required fields, admin amendment reasons, monthly patterns, payment states/configuration, return-route authentication, safe payment labels and PDF links, rescheduling and doctor resource actions. The sibling backend's PostgreSQL suite covers the actual transactional flow with synthetic provider stubs. A real staging Paystack test payment, SMTP inbox, Cloudinary download and iPhone browser pass remain part of the [demo checklist](demo-checklist.md).

Automated desktop browser inspection was unavailable in this work session because the browser bridge could not identify the active URL. Component tests and production builds were run; no manual browser result should be inferred from them. PDF pages were rendered and inspected separately.

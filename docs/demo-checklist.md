# Demonstrating the three portals

The shared step-by-step [demo checklist](../../fortified-elite-care-backend/docs/demo-checklist.md) covers account creation, forms, payment, approval, matching, rescheduling, clinical release and doctor document returns. The frontend [workflow reference](enrolment-payments-and-visits.md) explains each screen and its state.

For the next meeting, use three separate browser profiles or sign out between patient, doctor and admin. The admin console starts at `/console-7c6e4b9f2a83`; root admin host and unknown routes intentionally show 404. Email buttons require sign-in and do not bypass permissions.

## Browser checks to record

- At narrow/mobile widths, header/menu alignment, required-field focus, package cards, invoice references and resource upload controls remain usable.
- Keyboard users can progress through the six sections, save an incomplete draft, open an invoice and submit a reschedule request.
- Patient state changes from incomplete → submitted/unpaid → paid/awaiting approval → approved. Check each state separately rather than treating payment as approval.
- Admin search finds approved doctors and older accounts beyond the first page. Approval refreshes the list; reschedule decisions refresh appointments.
- A Paystack return after session expiry preserves only its valid payment reference through sign-in and then checks the transaction again.
- Google signup and password signup both reach the applicable role onboarding. Phone Safari and Chrome retain first-party session cookies through OTP and payment return.
- Invoice and paid receipt links download different authorised PDF states. Another account cannot open the document URL.
- Doctor welcome greeting fits a long name and includes the director's name. Only approved doctors can download it.
- Clinical observations/addenda never appear in a patient's released-summary view.

These manual browser checks remain outstanding from the implementation session because the desktop browser bridge could not reliably identify the active browser URL. Component tests, builds, database integration checks and rendered PDF inspection are separate evidence.

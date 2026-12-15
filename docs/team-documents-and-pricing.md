# Medical officer onboarding, document review and payments

The backend's [detailed implementation reference](../../fortified-elite-care-backend/docs/team-documents-and-pricing.md) records the source documents, every field, permission, rate, invoice relationship and deployment rule.

## Patient payments

Payments offers Silver and Platinum with one-, three-, six- and twelve-month periods and one adult / two adults at the same location / two adults at separate locations. Prices are the exact approved total, paid upfront; monthly visits remain monthly. There is no automatic card debit.

For two adults, enter the second patient's account email, use Find patient, check the returned full name and explicitly confirm the person. Editing the email or changing coverage clears the confirmation. Both registrations must be submitted. The server rechecks the account, rates, confirmation and conflicting invoices. An existing paid overlap is resolved by the care team, not silently prorated.

Both patients see the shared invoice/receipt. Only the payer sees the Paystack/transfer actions. Invoice/receipt previews remain accessible modals; PDF download remains available. Billing period, interval and both names are visible. Historic Gold receipts remain readable, but Gold is not a new selectable package.

The checked-in `src/features/billing/package-pricing.json` mirrors the server's approved catalogue so public pages work without waiting for API access. When rates/features change, update the backend source, run `npm run generate:catalog` in this repo, review the diff and deploy the matching pair. Vercel builds use the checked-in copy and do not require the sibling repository. The server always calculates the final charge. No Paystack secret/public key is added to the frontend; hosted checkout uses the existing API.

## Doctor journey

After verified signup or Google onboarding, My application combines a four-section registration with seven required document kinds. Registration drafts save/resume with optimistic revisions. Verified email is read-only. Typed name plus accuracy confirmation and server timestamp acknowledge the online form; they are not advertised as certified electronic signatures.

The registration covers personal and emergency contacts, medical qualification/institution/year/MDCN Folio Number, service locations/preferences, bank details and confirmation. Supporting files are university medical certificate, MDCN registration certificate, practising licence, government ID, CV, professional indemnity and passport photograph. The API supplies required-document labels/form definitions. Files upload individually and successful saves survive a later upload failure. Admin approval remains disabled until the online registration and all required documents are submitted, and the reviewer confirms the current revision.

After approval, the welcoming email opens Documents. The welcome pack is a personalised PDF supplied by the backend. The practice manual has its final acknowledgement on a separate page: print/sign that page and upload the signed page. Missing required signed returns display an overview/available-visits prompt and prevent accepting visits; the API independently protects both claim and admin assignment. Login and existing record access remain available. The medical officer service agreement has not yet been supplied and is not invented.

## Admin Documents

Submitted records is the default tab. It includes patient forms/consent, signed consultation summaries, doctor registration, all supporting documents and returned signed acknowledgements. Open a certificate directly in a new tab or view the doctor form inside Documents. View application is a secondary link for complete enrolment review/approval. Search by name/email runs against the server before recent-record limits, so an older person's documents can be found; the type filter narrows the returned index.

FEC reference documents is a separate read-only catalogue tab. Admins have no upload/publish form. The private-file history tab has been removed; existing stored files remain preserved. Source PDFs are bundled with the API by the engineer; doctor returns are stored securely in Cloudinary against their account and source version. Returned acknowledgements are not the same as patient care consent or online service-agreement signing.

## Manual test checklist

- Create a new doctor; save a partial draft, reload, finish every section and upload each required document. Try a stale second browser tab save.
- On admin Documents, search that doctor's email, filter registration/supporting files/signed returns and open each. Confirm a restricted admin cannot open these files.
- Try approval before registration/documents are complete, then approve after reviewing them.
- Open the welcome email and Documents. Download both PDFs. Confirm the manual footer has brand/page only, the final page has signature space and the welcome letter names the Medical Director.
- Try claiming a visit before signing: it must be blocked. Try admin assignment too. Upload the signed final page and retry.
- Test all payment period/coverage selectors. Try a missing/wrong/self email and change the email after confirmation. Both adults must have completed enrolment.
- Complete a synthetic Paystack payment or review a test transfer. Check both patient lists, payer-only payment actions, admin paid filters, receipt modal/PDF and the prepaid renewal period.

Run `npm run generate:api` after the matching backend regenerates OpenAPI. Automated component tests use synthetic replies/providers; manual staging Paystack test-mode verification is still a separate deployment check. Changes stay local until the user asks for commit/push.

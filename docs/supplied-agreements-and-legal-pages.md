# Supplied agreements and public legal pages

The public Terms and Conditions and Privacy Notice now use the complete supplied text: 23 and 17 sections. `src/features/legal/LegalDocument.tsx` renders the generated source JSON with accessible contents links, stable section anchors and responsive reading widths. The existing public header/footer remain. No legal obligations were rewritten in the extraction.

Patients open `/portal/agreement` through Service agreement or Documents. `PatientAgreements.tsx` loads current backend-managed sources, opens the PDF in a new tab, and accepts a full completed/signed document or only completed/signed pages. Combine several pages into one PDF. PDF/PNG/JPEG uploads are limited to 10 MB and require the confirmation checkbox. Pending patients can complete this enrolment document. A successful upload refreshes the source state and exposes Open your signed copy; duplicates/errors remain safe and retryable where appropriate.

Approved doctors see the supplied medical officer agreement in existing Documents from FEC. It uses the same download/complete/sign/return pattern and now offers an own signed-copy preview. The existing readiness gate requires both this agreement and the manual acknowledgement before visits.

Admin Documents → Submitted records includes Patient signed agreements alongside doctor returns, searchable by identity/email. Returned copies open through authorised backend preview routes. FEC reference documents lists patient and doctor sources read-only; admins never upload/publish them. Source Word/PDF/signature assets live in the private backend, not frontend public files.

Both PDFs now use the FEC logo and green rule on every page, branded page-number footers and rebuilt clickable contents in readable fonts. The patient PDF preserves 44 pages and has 35 contents links; company signatures are on page 40. The doctor PDF preserves 36 pages and has 34 contents links; company signatures are on page 36. Original legal clauses and blank participant fields remain intact. New internal source identities preserve the older sources/returns rather than overwriting them; the UI does not display internal revision badges. Care permissions, payment and approval remain separate; a returned file is not automatically a verified signature or activated package.

See the backend [agreement source/maintenance runbook](../../fortified-elite-care-backend/docs/supplied-agreements-and-legal-pages.md) for API permissions, private storage, immutable sources, the additive migration, source Word export and PDF verification scripts.

Deploy the migrated backend first. No frontend environment changes are needed. Generated API types include PatientAgreementView, the patient-agreement routes, doctor submission IDs and the new admin record category.

For manual verification, open both PDFs, test several contents jumps, check the specified company-signature pages and blank participant fields, return a synthetic selected-page copy, reopen it as the owner and admin, and verify another user cannot access it. Read both legal pages on desktop/mobile using the contents navigation. Unit/component coverage is in legal-agreements.test.tsx; backend HTTP tests cover storage ownership, pending-patient access, admin permissions and returns.

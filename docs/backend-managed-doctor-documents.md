# Doctor document ownership — 14 December 2026

The backend engineer maintains FEC's source PDFs and their versions. There is no admin document upload/publishing interface or API. Admin Documents and doctor profiles are read/review views. The original **Share document with doctors** form and its management link were removed. Admin Documents has Submitted records and FEC reference documents only. The private-file history interface has been removed; existing stored files and owner-protected download endpoints are preserved.

Approved doctors see **Documents from FEC**. Source downloads are authenticated PDF attachments at `/doctor-documents/:id/download`. Where the backend catalogue marks a version as signature-required, the doctor signs it outside the portal and uploads a PDF, PNG or JPEG copy through the existing signed-return endpoint. Admins see **Signed copies from doctors**, or **Signed copies from this doctor** on a profile. Existing returned copies remain tied to their original version and are preserved.

Empty source lists say **No FEC documents are available yet.** No placeholder agreements are shipped. The personalised medical officer welcome pack remains separately available to approved doctors through its existing authenticated resource route.

See the backend's [file, catalogue, migration and welcome-pack guide](../../fortified-elite-care-backend/docs/backend-managed-doctor-documents.md) for the engineering procedure. Deploy/migrate/restart the matching API before using the regenerated frontend contract. The frontend needs no new environment variable.

Validation: all 230 frontend tests, the production/hosting build and formatting checks passed. The matching backend passed 206 unit tests and 55 distinct PostgreSQL integration checks across the full run and final workflow rerun. Manual browser/provider checks remain for local review.

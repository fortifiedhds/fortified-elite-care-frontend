# Internal pilot: names and document review

FEC remains an in-house pilot. Market launch has not been confirmed. The intended branches are develop for pilot and main for market production once Taiwo confirms launch. A PDF edit counter, deployed test service, current branch name or NODE_ENV=production does not announce a market release. No branches or deployments are changed by this correction.

## Names

The paper doctor form has Full Name (Surname First) in personal information and Applicant Name in its final signature/date block. Copying both into the digital form was redundant. The applicant-name entry is removed; the accuracy confirmation and submission timestamp remain.

Signup and Google onboarding now collect First name, Surname (last name) and optional Other names. The doctor form displays surname first as its own field. Ibikunle belongs in First name and Akerele in Surname. The database has firstName, lastName and otherNames columns; name remains a composed display value. Google given_name/family_name may prefill explicit parts, but a display name is never split.

Known parts prefill patient/doctor forms. Existing records are preserved: only explicit submitted form fields are used for migration backfill. Old full-name/applicant-name values remain in historical JSON but are not repeated in the UI. Unknown parts stay unknown rather than being guessed. An admin viewing an unsubmitted doctor form sees an account-prefill notice rather than instructions to save a draft.

Doctors with older submitted forms can use Confirm your name details in My application. This submits only the missing name parts with a revision check. It keeps the existing form, original submitted timestamp and uploads. Approved doctors can confirm/reorder the same recorded name words; a different identity needs care-team correction. Admin approval stays disabled until separate name details are confirmed. Internal revisions remain in requests to handle concurrent edits, but are not printed as product versions.

## Modules

Enrolments is for application review and approval: profiles, registration, supporting credentials and relevant payment status. Documents is the searchable record library. Certificates may open from either context; they are the same underlying files, not duplicated uploads.

The signed manual acknowledgement belongs in Documents and appears in Submitted records only after the doctor uploads it. Enrolment review no longer embeds the unsigned manual or an empty signed-return section. View this doctor's submitted documents opens the library filtered to their email.

FEC reference documents is a separate read-only tab for engineer-supplied originals. These must be available before signing so doctors can download and print them. They do not mean that a particular doctor has submitted anything. Admins have no upload/publish form. Doctor Documents retains the original download and signed-page upload.

Technical Version N labels have been removed from document screens, certificate metadata and record details, including the signing declaration. Source download filenames omit the internal -vN suffix. These UI changes preserve the current PDF and previously submitted files; they do not create another manual revision.

The backend [implementation reference](../../fortified-elite-care-backend/docs/pilot-name-and-document-review.md) explains storage, migration, permissions, legacy confirmation and audit behaviour.

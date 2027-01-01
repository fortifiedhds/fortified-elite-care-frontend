# Registration recovery, bank entry, package defaults and public consent

## Saved forms

DraftWizard saves `draftStep` alongside answers and optimistic revision. Save and exit accepts an incomplete current section, and the session-warning autosave includes progress even if answers did not change. Reopening returns to exactly that section. A legacy record without a saved section starts at the first incomplete required section instead of advancing past any section containing one answer. Conditional hidden fields do not count as missing.

Continue uses native validation for current fields. Sidebar links allow returning to prior sections; forward navigation validates the current section and stops at any earlier incomplete required section. Final submission checks all required visible sections and the backend remains authoritative. DoctorRegistrationForm uses the same resume helper and persists its current section with every save. Consultation notes are not a paginated form; their existing save/sign behavior remains separate. This feature stores progress in PostgreSQL, not medical answers in localStorage.

## Manual bank fallback

BankAccountFields first loads Paystack's bank list and resolves a complete account number. Existing cancellation and stale-response protection remain in place. If the list, lookup or final registration submission fails, the doctor can choose “Enter bank details manually”. If the bank list is available, the selector/code is retained; otherwise Bank name becomes a text field. Account name becomes editable. Switching modes clears the current verification result and accuracy confirmation; it never carries a resolved-name success notice into manual mode.

Manual entry still requires a bank name, account name and a 10-digit number before final submission. The request explicitly sends `bankEntryMode: MANUAL`; the backend retains the entry method without labelling it bank-verified. The form asks doctors to check their details carefully. Submitted admin and doctor views have no bank-review warning, flag or follow-up task. There is no extra bank-review approval. No TEST-mode copy is shown. Automatic mode remains verified only after the server performs its own lookup.

Withdrawal verification remains separate: manual registration cannot bypass current bank resolution, name matching or OTP checks. A bank not matched to the current provider list needs care-team help before a withdrawal can proceed.

## Payment defaults

The payment selector uses GET /billing's `preferredPackage`, puts that option first and initially selects it. Silver is the default if no recognised package was selected. Selecting the other option calls PATCH /billing/package-preference immediately. Continue and the selector are disabled while it saves; a failed save restores the previous selection and shows the API's friendly error. The saved choice updates the registration record with backend amendment history. Invoice creation also persists the payer's preference.

Existing invoices and paid coverage preserve the package and price agreed when issued. The UI explains that changing a preference does not rewrite them. A conflicting outstanding invoice still requires the care team to align it before another is issued. This avoids turning a package selector into an uncontrolled financial-editing tool. Joint payment does not grant access to the second patient's clinical records.

## Baseline access

An active assigned visit links to Patient baseline assessment, including before the visit date so the doctor can prepare. Before that date, the page shows the submitted patient self-report and explains when clinician documentation opens. On/after the date, the clinician wizard is available. Completed visits have no baseline link, and the API denies direct access. The baseline page rechecks when the window receives focus; a rejected refresh removes rendered baseline data. Signed consultation notes/addenda remain available through their existing controls.

## Cookie choices

PublicLayout's footer includes Cookie settings. On a first visit or when the stored choice is expired/invalid, CookiePreferences shows a plain branded banner with equally styled Accept cookies and Reject optional cookies buttons, a Privacy notice link and Manage preferences. Settings opens the existing accessible native-dialog Modal, with Escape/close support and focus restoration.

Only essential sign-in/security cookies are currently used. Analytics and marketing are explicitly labelled “Not used”. Both choices keep optional tracking off. Accepting now does not silently permit a future analytics deployment: adding a new optional purpose requires a policy version change and a new explicit choice. No analytics, marketing SDK, remote font or tracking pixel was installed.

The `fec.cookie-preferences` localStorage entry contains policy version 1, ACCEPT/REJECT, timestamp, analytics=false and marketing=false. It contains no account, clinical or bank data. Choices last 180 days in the current origin/browser. The component rejects malformed JSON, expired/future timestamps and old versions, and syncs storage changes from other tabs. Browser storage exceptions are caught; the current-page choice still works and another page may ask again. Essential HTTP-only cookies are never read, removed or changed by this component. Preferences on another subdomain are not assumed to be shared. This implements the preference UI, not a legal certification of the website's privacy practices.

## Content and manual QA

How it works now covers enrolment/drafts, agreements and separate permissions, payment methods/confirmation, approval, recurring weekday scheduling, reminders/rescheduling, baseline preparation and released summaries. Families adds preparation and permission-based involvement. Doctors adds admin-approved claims, assignment-scoped records and clinical documentation. Before your first visit uses one consistent green icon style and describes both the practice manual and Medical Officer Service Agreement, accepting either complete signed documents or just filled/signed pages. No gradient was added.

1. Save a partly completed patient registration on step 3; reopen it on another login/device and confirm step 3. Try Continue with a required field missing. Repeat doctor section 2 and a baseline form. Confirm save remains possible and final submission remains strict.
2. Simulate bank list failure and then lookup failure. Enter manual details, save/reopen, submit, and view as admin. Confirm no “verified” success claim. Switch back to automatic mode and confirm stale replies cannot overwrite new details.
3. Register with Platinum; open Payments and confirm Platinum selected/first. Change to Silver, reload and check Registration. Simulate a failed preference save and confirm the selector restores its prior value. Check that an already-issued invoice retains its package/amount.
4. As assigned doctor, open a future baseline; verify read-only. Complete/sign the visit; refresh or directly open the baseline URL and confirm no patient assessment is exposed.
5. Fresh browser: accept and reject cookies in separate runs. Reopen settings from the footer and change the choice. Test keyboard/Escape, 375px width, a blocked-storage browser and storage changes in another tab. Confirm login/OTP still works after rejecting optional cookies.
6. Read public How it works, For families and For doctors on desktop/mobile. Check stacked-card behavior, the non-stacking onboarding journey, identical icon colors and whole-document/signed-page wording.

Tests in registration-and-cookie-preferences.test.tsx cover these state changes and failures; the existing doctor-bank-account, forms-billing, portal and public-page suites cover surrounding flows. The backend's new migration must run before using saved sections. No frontend environment additions are required.

Verified on 1 January 2027: all 328 frontend tests passed; the production build and formatting check passed. Browser checks covered the desktop cookie banner, the 375px banner/settings dialog, matching doctor onboarding icon colors and the expanded mobile How it works guide. The cookie dialog uses a body portal so the public footer's light text styles cannot reduce its contrast.

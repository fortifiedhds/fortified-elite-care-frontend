# Doctor wallet and payments interface

The doctor portal now has **Wallet**; the admin console has **Doctor payments**, restricted to `DOCTOR_PAYMENTS_MANAGE`. These are separate from the patient's subscription Payments page. No new frontend key or environment variable is needed.

See the [backend accounting, configuration, API and manual test runbook](../../fortified-elite-care-backend/docs/doctor-wallet-and-payouts.md) for the complete flow, exact ledger invariants, worker recovery, provider configuration, access controls, migrations and tests.

## Doctor experience

Available is the unreserved wallet balance. Eligible is the portion earned in prior months and available for withdrawal. Reserved is money already included in pending withdrawals. A new earning can be available without being eligible yet. Withdrawals are requested during the 1st–7th in Nigeria time, up to three confirmed requests per day and the configured gross daily limit.

The amount form starts an email OTP challenge; it does not debit the wallet. The OTP confirmation endpoint atomically rechecks identity, account-name tokens, verified bank snapshot, maturity, limits and balance before reserving money. Request keys survive retrying the same form and rotate after success/cancellation. Provider selection is an admin review action, not a doctor-supplied bank destination. Bank details come from the verified registration, and the server does not trust an account name typed into the browser.

The withdrawal list explains pending approval, Paystack processing, FEC review, direct-transfer processing, paid and returned-fund states. A doctor cannot change the payment method or mark their own payout paid. A direct transfer exposes **Report a missing transfer** only after 24 hours from staff confirmation. The modal requires a reason and a private PDF/image. Server-side timing, ownership and file checks remain authoritative even if client state is stale.

Activity records show credits, reserves, settlement and returned money with dates, reasons and record references. The latest 500 journals and 200 withdrawals are displayed; complete history remains in the backend. Times are labelled Nigeria time. Screens use plain brand-colour cards and a single-column layout on mobile, without gradients.

## Administrator experience

**Visit earnings** lists completed visits with signed reports that have not been credited. Standard is selected initially; Special uses the separately configured fixed rate and a reason. Each visit can be credited once. No clinical report contents are exposed through financial list responses.

**Withdrawals** provides approval with Paystack or direct transfer, or decline with a reason. Decline restores reserved funds once. Paystack is asynchronous: the UI never treats an initiation response as final payment. Refresh shows the durable server state. Uncertain transfers remain reserved, and the UI warns staff against sending another transfer for them.

For direct transfers, staff must enter the bank transaction reference, confirmation details and acknowledge that the transfer actually completed. An unsent transfer can be cancelled with a reason. Open disputes show private evidence and require a recorded review outcome. No automatic credit is created solely because a doctor complained.

**Additional credits & history** selects an approved doctor, permits an amount with a reason, and opens wallet history in a modal. The backend enforces the single-credit limit and next-month maturity. Request keys prevent the same submitted credit from being added twice after a retry.

## Implementation and verification

`src/features/wallet` contains presentation helpers, the doctor wallet, administrator payment reviews and scoped responsive styles. Existing `VerificationForm`, secure API/CSRF fetch and accessible `Modal` are reused. Generated OpenAPI types describe all amounts as kobo strings; formatting is visual only and money calculations remain on the server.

Navigation hides financial actions without the grant. Backend guards and transaction-level permission checks enforce actual access. Evidence links open an authorised endpoint in a new tab, which redirects to a short-lived private preview. Raw Cloudinary URLs and Paystack secrets are absent from UI responses.

`test/unit/wallet.test.tsx` covers balance distinctions, OTP payload/confirmation, window/count/eligibility disabling, friendly name errors, private evidence, standard/special remuneration, provider selection, confirmed manual transfers and role-specific navigation. Existing portal and agreement tests remain part of the full suite.

Deploy the migrated backend first, then the frontend. Use the runbook's end-to-end checklist with test merchant keys. The API defaults Paystack payout initiation to disabled until `DOCTOR_PAYSTACK_PAYOUTS_ENABLED=true`; this is a backend operational setting.

# Doctor bank details

The form now also offers explicit manual entry after lookup failures. See [registration recovery and cookie preferences](registration-progress-and-cookie-preferences.md) for the current fallback UI, submitted unverified notices, saved sections and verification before withdrawals. The automatic path below remains the default.

The fourth medical officer registration section uses `BankAccountFields` instead of free-text bank and account-name controls. It fetches `/doctors/banks` into a native bank selector. Account numbers use a numeric keyboard, retain leading zeroes and accept ten digits. The account name is read-only and filled from `/doctors/bank-account/resolve`.

The lookup waits 400 milliseconds after a complete bank/number pair. In-flight requests are cancelled when the pair changes or the component unmounts; late responses are ignored. A returned bank code/number must match the current pair before the name can be used. Changing the bank or number clears the prior name, verification state and accuracy acknowledgement. Submit stays disabled until the current details have been checked; Save registration draft remains available during provider failures. Retry controls recover a failed lookup or bank-list load.

The success message is **Account found. Please check that the name is correct.** The empty account-name field says **Your account name will appear here**. Loading says **Checking account details…**. The user still confirms the accuracy of the whole registration before submission.

Drafts send `bankCode` separately from answers. When resuming an older draft without a code, an exact bank-name match can restore the selector. The name is checked again before the browser enables final submission. The backend independently resolves the account on final submission and supplies canonical names; a successful browser check alone is not trusted.

Submitted registrations and admin review use the existing read-only summary. Admins see the submission date only; doctors also see guidance to contact the care team for corrections. The internal bank-check date and provider mode are not shown in either interface. These views do not load the bank list or trigger new enquiries. Older submitted registrations keep their original details without an invented verification date.

No frontend secret or additional environment setting is needed. The backend uses its existing `PAYSTACK_SECRET_KEY`. No database migration is needed. The backend retains check time and provider mode internally for troubleshooting; test-mode results do not establish live account ownership. See the backend's [API, persistence and provider reference](../../fortified-elite-care-backend/docs/doctor-bank-verification.md).

`test/unit/doctor-bank-account.test.tsx` verifies the actual registration section, readonly name, final payload, stale-response handling, invalidation, outage/retry, draft saving and admin reads using mocked API responses. Automated tests never perform real account enquiries.

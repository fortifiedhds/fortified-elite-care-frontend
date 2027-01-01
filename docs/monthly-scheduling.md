# Monthly visit scheduling

New patients choose an ordinal week and weekday, for example every third Friday. Supported weeks are first, second, third, fourth and last. Weekdays are Monday–Sunday. The backend calculates each month's actual appointment date from the stored preference. Second Friday in December 2026 is 11 December; third Friday in January 2027 is 15 January.

The database stores preferredWeek (1–4 or -1 for last) and preferredWeekday (ISO 1 Monday through 7 Sunday). No fifth-week option is offered because not every month has that occurrence. Existing preferredDayOfMonth values remain compatible, including their shorter-month last-day fallback. A newly saved ordinal pattern clears the legacy day field.

A preference is a requested schedule, not a confirmed time. Approval plus required care consent allocates the next routine request; signing a completed visit requests the following month. New requests are admin-only. Staff assign directly or release them for doctor claims; a claim needs admin approval before assignment and confirmed time. See [claim review](visit-claim-review.md). scheduledAt stores the UTC instant. FEC displays and calculates in Africa/Lagos.

The unique patient/standardMonth entitlement prevents duplicate routine visits. Preference edits affect future requests and never move an existing appointment. A patient's reschedule request requires admin approval and time confirmation; the original service-month entitlement remains attached to the moved visit. An approved request replaces reminder jobs and notifies both parties.

Both patient and doctor receive persisted dashboard/email reminders 24 hours and one hour before the confirmed time. Elapsed windows are skipped. Reassignment/rescheduling cancels unsent old jobs; stale jobs recheck schedule revision and completion before email delivery.

The additive migration is 20261202180000_enrolment_billing_and_visits. Preserve prior applied migrations and actual appointment dates. Run npm run db:migrate with the correct database URL; never reset a deployed database.

See [implementation reference](enrolment-payments-and-visits.md) for helpers, endpoints, validation, reminder delivery and operational limits. Unit tests cover ordinal dates, leap/short months, timezone instants and stale reminders; PostgreSQL integration tests exercise allocation, matching and rescheduling.

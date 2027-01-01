# Visit requests, admin release and claim approval

Patient preferred dates and monthly calculation are unchanged. A new request starts as **Awaiting care team** and is hidden from doctors until an admin chooses its next step.

## Admin: Visit management

The route is `/console-7c6e4b9f2a83/visits`; VISITS_MANAGE controls operational actions.

- On a new request, **Make available for doctors** releases its anonymous date/area to approved matching-area doctors.
- The existing **Assign doctor** control can assign directly without releasing the request. Staff confirm a future clock time in Africa/Lagos.
- **Doctor claim review** shows the doctor, patient, requested date/area and proposed time. Pending entries appear first.
- **Approve claim and assign** requires a confirmed appointment time, prefilled from the doctor’s proposal. Staff may adjust it after confirming availability.
- **Reject claim** changes the form to a required 5–500-character reason. The doctor will see the reason. Rejection does not assign or remove the visit from the available pool.
- Refresh claims reloads the review resource. A completed decision or direct assignment also refreshes claim/dashboard data. Failed or stale decisions retain the request and show a safe error.

Administrators without VISITS_MANAGE do not get release/claim decision controls. Backend permissions enforce the same restriction.

## Doctor: Available requests

The route remains `/portal/available`. Only admin-released requests appear; it does not show patient names or clinical records.

1. Select **Review request**, check the date/area and choose **Proposed appointment time (Africa/Lagos)**.
2. **Send claim request** submits the offer for admin approval. It does not move the visit to Assigned visits.
3. The card shows that the doctor’s pending claim is awaiting approval, disabling duplicate submissions.
4. **Your claim requests** lists pending, approved, not approved and closed offers. A rejected offer shows the care team’s reason. Approved entries link to Assigned visits.
5. Signed doctor documents and an approved account remain required. Pending doctors do not query private claim records; unavailable/missing document states keep claim actions disabled.

If another doctor is assigned or the appointment date changes, an old pending offer closes with an explanation. The doctor can consider an updated/new available request. A rejection is retained in history; it does not prevent a new offer while the visit remains open.

## Patient experience

Own requests remain visible as Awaiting care team, Open for doctor claims, Assigned or Completed. A proposed time does not become a confirmed appointment just because a doctor sends a claim. Assignment or approval sets the confirmed time and starts assignment notices and 24h/1h reminders. Reschedule approval and clinical summary release retain their existing separate controls.

## Code and contract

`src/features/scheduling/VisitClaims.tsx` owns shared claim loading, status/history rendering and admin decision forms. `AvailableVisits.tsx` manages doctor proposals and pending-card state. `VisitManagement.tsx` adds release/direct assignment controls. `VisitRow.tsx` supplies the new request status label.

Generated `src/shared/api/schema.ts` comes from backend OpenAPI. Regenerate using `npm run generate:api` after backend contract updates. The backend reference documents states, row locks, database uniqueness, permission enforcement, notification routing and both required migrations: [visit claim review](../../fortified-elite-care-backend/docs/visit-claim-review.md).

## Manual checks

Use the backend reference’s complete 10-step checklist. At minimum verify a hidden new request, direct assignment without publishing, release into the anonymous doctor pool, pending offers without assignment, rejection reason on the doctor screen, approval into Assigned visits, concurrent decisions, a date change closing old claims, and the next-month request being hidden again.

Component coverage in `test/unit/visit-claims.test.tsx` includes admin-only release, permission-limited controls, proposed-time submission, pending duplicate prevention, pending-doctor access, mandatory reasons, confirmed-time approval, stale-decision errors, doctor decision history and refresh/error states. Existing portal tests retain clinical workflows.

Deploy the migrated backend before this frontend. There are no additional frontend environment variables. Existing unassigned requests return to Awaiting care team during migration; existing assigned/completed appointments are preserved.

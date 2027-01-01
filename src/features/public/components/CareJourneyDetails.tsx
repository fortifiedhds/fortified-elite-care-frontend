export function CareJourneyDetails() {
  return (
    <section className="panel stack" aria-labelledby="care-journey-details">
      <div>
        <p className="eyebrow">From your first details to ongoing care</p>
        <h2 id="care-journey-details">A little preparation. A clearer plan.</h2>
      </div>
      <ol className="care-journey-details">
        <li>
          <h3>Enrol at your own pace</h3>
          <p>
            Create your patient account, verify your email and complete the
            registration sections. Save a draft whenever you need a break;
            return to the section you saved.
          </p>
        </li>
        <li>
          <h3>Choose your care and permissions</h3>
          <p>
            Choose Silver or Platinum and a payment period. Review your service
            agreement, complete and sign the applicable pages, and return your
            copy through the portal. Your care permissions and any sharing
            choices are recorded separately.
          </p>
        </li>
        <li>
          <h3>Make your payment</h3>
          <p>
            Pay securely through Paystack, or use the bank transfer details
            shown in Payments. Online payments are confirmed automatically;
            direct transfers can take up to 24 hours to confirm. Your receipt is
            available after confirmation. The care team then reviews your
            completed enrolment for approval.
          </p>
        </li>
        <li>
          <h3>Plan a day that works for you</h3>
          <p>
            Choose a recurring weekday and week of the month, such as every
            third Friday. The care team confirms your appointment time and
            doctor. Once confirmed, you and your doctor receive reminders 24
            hours and one hour before the visit. Need another date? Send a
            reschedule request for the team to review.
          </p>
        </li>
        <li>
          <h3>Build a picture of your health</h3>
          <p>
            After approval, complete your baseline self-report. Your assigned
            doctor reviews it and records their own assessment during the visit.
            Have your medicines and any relevant health information ready, along
            with the questions you would like to ask.
          </p>
        </li>
        <li>
          <h3>Stay connected between visits</h3>
          <p>
            Find appointment updates, receipts and released visit summaries in
            your portal. Your doctor records the consultation and the care team
            reviews the summary before it is shared. Family involvement and
            access to care information follow your permissions.
          </p>
        </li>
      </ol>
    </section>
  );
}

export function FamilyVisitGuidance() {
  return (
    <section className="panel two-columns" aria-label="Preparing for home care">
      <div className="stack">
        <h2>Make the first visit feel familiar.</h2>
        <p>
          Choose a quiet, comfortable place for the visit and keep your
          medicines and relevant health information nearby. Complete what you
          can in your baseline assessment; your doctor can discuss anything you
          are unsure about during the visit.
        </p>
        <p>
          If your availability changes, request a new date in Appointments. The
          care team must approve the change, so keep your existing appointment
          until you receive confirmation.
        </p>
      </div>
      <div className="stack">
        <h3>Support, with your permission</h3>
        <p>
          A relative or sponsor can help with arrangements or payment. That does
          not automatically give them access to your medical records. Use Care
          permissions to record who may receive updates, and speak to the care
          team if your wishes change.
        </p>
        <p className="muted">
          Home visits are planned routine care. For an emergency, seek immediate
          medical care rather than waiting for your next visit or a portal
          response.
        </p>
      </div>
    </section>
  );
}

export function DoctorVisitGuidance() {
  return (
    <section
      className="panel two-columns"
      aria-label="Your work after onboarding"
    >
      <div className="stack">
        <h2>From an available visit to ongoing care.</h2>
        <p>
          The care team may assign a visit directly or invite doctors to request
          it. Requesting a visit sends a claim for admin approval; it is
          confirmed only once the team assigns it to you.
        </p>
        <p>
          For an active assigned visit, review the patient’s baseline assessment
          to prepare. This access ends when the visit is completed. The
          confirmed date and time appear in your portal, with appointment
          reminders before the visit.
        </p>
      </div>
      <div className="stack">
        <h3>Leave a clear clinical record</h3>
        <p>
          On or after the visit date, complete the clinician assessment and
          consultation note. Save drafts as needed, review your record and sign
          when it is ready. Corrections to a signed note are recorded as
          addenda.
        </p>
        <p>
          The care team reviews the patient-facing summary before release. Keep
          clinical details in the portal and work within the scope of the FEC
          practice manual and your service agreement.
        </p>
      </div>
    </section>
  );
}

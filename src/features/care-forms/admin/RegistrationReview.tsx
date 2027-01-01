import { useCallback, useState } from "react";
import {
  api,
  pathParams as idParams,
  readResponse,
} from "../../../shared/api/client";
import { DraftWizard } from "../components/DraftWizard";
import { usePortalPath } from "../../portal/navigation";
import { UserFacingError } from "../../../shared/api/client";
import { Loading, Summary } from "../components/FormFields";
import { useDefinition, useLoad } from "../hooks/useFormResource";
import type { Registration } from "../types";
import { Link } from "react-router-dom";
import { money } from "../../billing/money";
import { billingDate, billingPeriod } from "../../billing/billing-dates";

export function RegistrationReview({ id }: { id: string }) {
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const portalPath = usePortalPath();
  const definition = useDefinition("REGISTRATION");
  const result = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.GET("/admin/registrations/{id}", {
            ...idParams(id),
            signal,
          }),
        ),
      [id],
    ),
  );
  if (!result.data)
    return <Loading error={result.error} retry={result.reload} />;
  if (editing && definition.data)
    return (
      <DraftWizard
        editableSubmitted
        definition={definition.data}
        initial={result.data}
        exit={portalPath("enrolments")}
        description="Correct the patient’s enrolment details. Changes are recorded against your administrator account. The sign-in email remains unchanged."
        submitLabel="Save enrolment corrections"
        aside={
          <label>
            Reason for correction
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              minLength={5}
              maxLength={500}
              required
            />
          </label>
        }
        onSave={async (body) => {
          if (reason.trim().length < 5)
            throw new UserFacingError(
              "Please enter a short reason for this correction.",
            );
          return readResponse(
            await api.PATCH("/admin/registrations/{id}/answers", {
              ...idParams(id),
              body: { ...body, reason },
            }),
          );
        }}
      />
    );
  return (
    <div className="form-shell">
      <section className="panel">
        <div className="list-row">
          <h2>
            {result.data.submittedAt
              ? "Submitted registration"
              : "Registration in progress"}
          </h2>
          <button
            className="button outline small"
            disabled={!definition.data}
            onClick={() => setEditing(true)}
          >
            Edit enrolment
          </button>
        </div>
        <Summary answers={result.data.answers} definition={definition.data} />
      </section>
      <AccountOverview id={id} registration={result.data} />
    </div>
  );
}

function AccountOverview({
  id,
  registration,
}: {
  id: string;
  registration: Registration;
}) {
  const portalPath = usePortalPath();
  const payment = registration.payment;
  const paid = payment?.status === "PAID";
  const paymentLabel = !payment
    ? "No payment recorded"
    : paid
      ? payment.currentCoverage
        ? "Paid"
        : "Paid — previous period"
      : payment.status === "TRANSFER_PENDING"
        ? "Awaiting transfer confirmation"
        : payment.status === "VOID"
          ? "Cancelled"
          : new Date(payment.dueAt) > new Date()
            ? "Upcoming payment"
            : "Payment due";
  const period = payment
    ? ({ 1: "Monthly", 3: "Quarterly", 6: "Six monthly", 12: "Yearly" }[
        payment.interval
      ] ?? `${payment.interval} months`)
    : "";
  return (
    <aside className="panel stack registration-overview">
      <h2>Account overview</h2>
      <dl>
        <dt>Client number</dt>
        <dd>{registration.clientNumber}</dd>
        <dt>Approval status</dt>
        <dd>
          {registration.approvalStatus === "APPROVED"
            ? "Approved"
            : "Awaiting approval"}
        </dd>
        <dt>
          {paid
            ? payment.currentCoverage
              ? "Paid package"
              : "Last paid package"
            : "Selected package"}
        </dt>
        <dd>{payment?.package ?? "Not selected"}</dd>
        <dt>Payment status</dt>
        <dd>{paymentLabel}</dd>
        {payment && (
          <>
            <dt>{paid ? "Amount paid" : "Invoice amount"}</dt>
            <dd>{money(payment.amount, payment.currency)}</dd>
            <dt>Payment period</dt>
            <dd>{period}</dd>
            {payment.coverageStart && payment.coverageEnd && (
              <>
                <dt>Coverage period</dt>
                <dd>
                  {billingPeriod(payment.coverageStart, payment.coverageEnd)}
                </dd>
              </>
            )}
            {payment.nextPaymentDueAt && (
              <>
                <dt>Next payment due</dt>
                <dd>{billingDate(payment.nextPaymentDueAt)}</dd>
              </>
            )}
          </>
        )}
      </dl>
      <Link
        className="button outline small"
        to={portalPath(`enrolments/${id}/payments`)}
      >
        View payment history
      </Link>
    </aside>
  );
}

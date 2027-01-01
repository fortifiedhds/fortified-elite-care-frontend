import { useCallback, useState } from "react";

import { Link } from "react-router-dom";

import {
  api,
  messageFor,
  pathParams,
  readResponse,
} from "../../shared/api/client";

import type { components } from "../../shared/api/schema";

import { ErrorMessage } from "../../shared/ui/Feedback";

import { dateLabel } from "../../shared/lib/dates";

import { useLoad } from "../care-forms/hooks/useFormResource";

type Claim = components["schemas"]["VisitClaimView"];

export const claimTime = (instant: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instant));

export function useVisitClaims(enabled = true) {
  return useLoad(
    useCallback(
      async (signal) =>
        enabled
          ? readResponse(await api.GET("/visit-claims", { signal }))
          : ([] as Claim[]),
      [enabled],
    ),
  );
}

type Resource = ReturnType<typeof useVisitClaims>;

const labels = {
  PENDING: "Awaiting admin approval",
  APPROVED: "Approved",
  REJECTED: "Not approved",
  SUPERSEDED: "Closed",
};

export function VisitClaims({
  resource,
  admin = false,
  onChanged,
}: {
  resource: Resource;
  admin?: boolean;
  onChanged?: () => void | Promise<unknown>;
}) {
  return (
    <section
      className="panel stack"
      aria-label={admin ? "Doctor claim review" : "Your claim requests"}
    >
      <div className="list-row">
        <h2>{admin ? "Doctor claim review" : "Your claim requests"}</h2>

        <button
          className="button outline small"
          onClick={() => resource.reload()}
        >
          Refresh claims
        </button>
      </div>

      <p>
        {admin
          ? "Review each doctor’s offer and confirm the appointment time. A claim does not assign a visit until you approve it."
          : "Your requests stay here while the care team reviews them. Only approved claims appear in Assigned visits."}
      </p>

      <ErrorMessage>{resource.error}</ErrorMessage>

      {!resource.data && !resource.error && (
        <p role="status">Loading claim requests…</p>
      )}

      {resource.data?.length === 0 && (
        <p className="muted">
          {admin
            ? "No doctor claims to review yet."
            : "You haven’t sent a claim request yet."}
        </p>
      )}

      {resource.data?.map((claim) => (
        <article className="record stack" key={claim.id}>
          <div className="list-row">
            <h3>
              {admin
                ? `${claim.doctorName} · ${claim.patientName}`
                : `${dateLabel(claim.date)} · ${claim.area}`}
            </h3>

            <span
              className={`status ${claim.status === "APPROVED" ? "assigned" : "available"}`}
            >
              {labels[claim.status]}
            </span>
          </div>

          <p>
            {admin && `${dateLabel(claim.date)} · ${claim.area} · `}Proposed
            time: {claimTime(claim.proposedAt)} · Africa/Lagos
          </p>

          {claim.decision && (
            <p className="preserve">
              <strong>Care team decision:</strong> {claim.decision}
            </p>
          )}

          {!admin && claim.status === "APPROVED" && (
            <Link
              to={`/portal/assigned/${claim.visitId}`}
              className="text-link"
            >
              View assigned visit
            </Link>
          )}

          {admin && claim.status === "PENDING" && (
            <ClaimDecision
              claim={claim}
              onChanged={async () => {
                resource.reload();
                await onChanged?.();
              }}
            />
          )}
        </article>
      ))}
    </section>
  );
}

function ClaimDecision({
  claim,
  onChanged,
}: {
  claim: Claim;
  onChanged: () => Promise<void>;
}) {
  const [action, setAction] = useState<"APPROVE" | "REJECT">("APPROVE");

  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);

        setBusy(true);
        setError("");

        try {
          readResponse(
            await api.POST("/admin/visit-claims/{id}/decision", {
              ...pathParams(claim.id),
              body:
                action === "REJECT"
                  ? { action, decision: String(form.get("decision")).trim() }
                  : { action, time: String(form.get("time")) },
            }),
          );
          await onChanged();
        } catch (error) {
          setError(messageFor(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Decision
        <select
          value={action}
          onChange={(event) => setAction(event.target.value as typeof action)}
          disabled={busy}
        >
          <option value="APPROVE">Approve and assign visit</option>
          <option value="REJECT">Reject claim</option>
        </select>
      </label>

      {action === "APPROVE" ? (
        <label>
          Confirmed time (Africa/Lagos)
          <input
            name="time"
            type="time"
            required
            defaultValue={claimTime(claim.proposedAt)}
            disabled={busy}
          />
        </label>
      ) : (
        <div>
          <label htmlFor={`claim-reason-${claim.id}`}>
            Reason for rejection
          </label>
          <textarea
            id={`claim-reason-${claim.id}`}
            aria-describedby={`claim-reason-help-${claim.id}`}
            name="decision"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            disabled={busy}
          />
          <small id={`claim-reason-help-${claim.id}`}>
            The doctor will see this reason.
          </small>
        </div>
      )}

      <ErrorMessage>{error}</ErrorMessage>
      <button className="button primary small" disabled={busy}>
        {action === "APPROVE" ? "Approve claim and assign" : "Reject claim"}
      </button>
    </form>
  );
}

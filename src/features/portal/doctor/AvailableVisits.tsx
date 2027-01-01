import { useVisitClaims, VisitClaims } from "../../scheduling/VisitClaims";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import type { Dashboard } from "../../../shared/api/client";
import { api, pathParams, readResponse } from "../../../shared/api/client";
import { dateLabel } from "../../../shared/lib/dates";
import { Empty } from "../../../shared/ui/Feedback";
import { Panel } from "../components/Panel";
import { VisitRow } from "../components/VisitRow";
import type { Action } from "../types";

export function AvailableVisits({
  data,
  act,
  busy,
}: {
  data: Dashboard;
  act: Action;
  busy: boolean;
}) {
  const [time, setTime] = useState("");
  const [reviewing, setReviewing] = useState<string | null>(null);
  const claims = useVisitClaims(data.account.reviewStatus === "APPROVED");
  return (
    <div className="stack">
      <Panel
        title="Requests in your service area"
        detail="These visits have been opened by the care team. Send a claim for approval; patient details become available after assignment."
      >
        {data.doctorDocumentsComplete === false && (
          <p className="feedback">
            Read the practice manual and medical officer service agreement, then
            upload their completed signed pages before accepting visits.{" "}
            <Link to="/portal/documents">Open Documents</Link>
          </p>
        )}
        {data.available.length ? (
          <div className="stack">
            {data.available.map((visit) => (
              <VisitRow visit={visit} key={visit.id}>
                {claims.data?.some(
                  (claim) =>
                    claim.visitId === visit.id && claim.status === "PENDING",
                ) ? (
                  <p className="feedback">
                    Your claim is awaiting admin approval.
                  </p>
                ) : reviewing === visit.id ? (
                  <div className="stack">
                    <p>
                      Confirm you can cover {visit.area} on{" "}
                      {dateLabel(visit.date)}.
                    </p>
                    <label>
                      Proposed appointment time (Africa/Lagos)
                      <input
                        type="time"
                        required
                        value={time}
                        onChange={(event) => setTime(event.target.value)}
                        disabled={busy}
                      />
                    </label>
                    <p className="muted">
                      The care team will review your claim and confirm the time.
                      Sending a request does not assign the visit to you.
                    </p>
                    <div className="actions">
                      <button
                        className="button outline small"
                        type="button"
                        disabled={busy}
                        onClick={() => setReviewing(null)}
                      >
                        Cancel
                      </button>
                      <button
                        className="button primary small"
                        type="button"
                        disabled={
                          busy ||
                          !time ||
                          data.doctorDocumentsComplete === false
                        }
                        onClick={async () => {
                          const saved = await act(
                            async () =>
                              readResponse(
                                await api.POST("/visits/{id}/claim", {
                                  ...pathParams(visit.id),
                                  body: { time },
                                }),
                              ),
                            "Your claim has been sent for admin approval.",
                          );
                          if (saved) {
                            claims.reload();
                            setReviewing(null);
                          }
                        }}
                      >
                        Send claim request
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="button primary small"
                    type="button"
                    disabled={
                      busy ||
                      !claims.data ||
                      data.account.reviewStatus !== "APPROVED" ||
                      data.doctorDocumentsComplete === false
                    }
                    onClick={() => {
                      setTime("");
                      setReviewing(visit.id);
                    }}
                  >
                    Review request <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
              </VisitRow>
            ))}
          </div>
        ) : (
          <Empty title="No requests available">
            {data.account.reviewStatus === "PENDING"
              ? "The care team is reviewing your application."
              : "Requests will appear here when the care team makes them available for doctors."}
          </Empty>
        )}
      </Panel>
      <VisitClaims resource={claims} />
    </div>
  );
}

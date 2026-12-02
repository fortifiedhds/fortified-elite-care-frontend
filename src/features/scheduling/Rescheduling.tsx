import { useCallback, useState } from "react";
import {
  api,
  messageFor,
  pathParams,
  readResponse,
} from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { useLoad } from "../care-forms/hooks/useFormResource";

export function Rescheduling({
  admin = false,
  visitId,
  currentDate,
  today,
  onChanged,
}: {
  admin?: boolean;
  visitId?: string;
  currentDate?: string;
  today?: string;
  onChanged?: () => void | Promise<unknown>;
}) {
  const resource = useLoad(
    useCallback(
      async (signal) => readResponse(await api.GET("/reschedules", { signal })),
      [],
    ),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const rows =
    resource.data?.filter((row) => !visitId || row.visitId === visitId) ?? [];
  async function act(request: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request();
      resource.reload();
      await onChanged?.();
      setNotice(
        admin
          ? "Your decision has been saved and the appointment is up to date."
          : "Your request has been sent to the care team.",
      );
    } catch (error) {
      setError(messageFor(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel stack">
      <h2>
        {admin ? "Visit date-change requests" : "Need a different visit date?"}
      </h2>
      <p>
        {admin
          ? "Confirm the new date and time with the assigned doctor before approving. Existing appointments stay in place until approval."
          : "Request another date and our team will check availability. Your existing appointment stays in place until the change is approved."}
      </p>
      <ErrorMessage>{error || resource.error}</ErrorMessage>
      {notice && (
        <p role="status" className="feedback success">
          {notice}
        </p>
      )}
      {!admin && visitId && !rows.some((row) => row.status === "PENDING") && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act(async () =>
              readResponse(
                await api.POST("/visits/{id}/reschedule", {
                  ...pathParams(visitId),
                  body: {
                    date: String(form.get("date")),
                    reason: String(form.get("reason")),
                  },
                }),
              ),
            );
          }}
        >
          <label>
            Requested new date
            <input
              name="date"
              type="date"
              min={today}
              required
              disabled={busy}
            />
          </label>
          <label>
            Reason for the change
            <textarea
              name="reason"
              required
              minLength={5}
              maxLength={500}
              rows={3}
              disabled={busy}
            />
          </label>
          <p className="muted">
            Current date: {currentDate}. This change applies to this visit only.
          </p>
          <button className="button outline" disabled={busy}>
            Request date change
          </button>
        </form>
      )}
      {rows.map((row) => (
        <article className="record stack" key={row.id}>
          <h3>{admin ? row.patientName : "Your date-change request"}</h3>
          <p>
            {row.originalDate} → {row.requestedDate}
          </p>
          <p>{row.reason}</p>
          <span className="status available">
            {row.status === "PENDING"
              ? "Awaiting approval"
              : row.status === "APPROVED"
                ? "Approved"
                : "Reviewed — contact the care team"}
          </span>
          {row.decision && <p>Care team: {row.decision}</p>}
          {admin && row.status === "PENDING" && (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const action = String(form.get("action")) as
                  "APPROVE" | "DECLINE";
                const time = String(form.get("time") ?? "");
                if (action === "APPROVE" && !time) {
                  setError(
                    "Choose the confirmed appointment time before approving.",
                  );
                  return;
                }
                void act(async () =>
                  readResponse(
                    await api.POST("/admin/reschedules/{id}/decision", {
                      ...pathParams(row.id),
                      body: {
                        action,
                        decision: String(form.get("decision")),
                        ...(action === "APPROVE" ? { time } : {}),
                      },
                    }),
                  ),
                );
              }}
            >
              <label>
                Decision
                <select name="action" required disabled={busy}>
                  <option value="APPROVE">Approve new date</option>
                  <option value="DECLINE">
                    Decline and discuss another date
                  </option>
                </select>
              </label>
              <label>
                Confirmed time (Africa/Lagos)
                <input name="time" type="time" disabled={busy} />
              </label>
              <label>
                Decision note
                <textarea
                  name="decision"
                  required
                  minLength={5}
                  maxLength={500}
                  disabled={busy}
                />
              </label>
              <button className="button primary" disabled={busy}>
                Save decision
              </button>
            </form>
          )}
        </article>
      ))}
      {admin && resource.data && !rows.length && (
        <p className="muted">No date-change requests yet.</p>
      )}
    </section>
  );
}

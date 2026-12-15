import { ArrowLeft, ExternalLink, Receipt } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  api,
  apiBase,
  messageFor,
  pathParams,
  readResponse,
} from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { Loading } from "../care-forms/components/FormFields";
import { useLoad } from "../care-forms/hooks/useFormResource";
import { usePortalPath } from "../portal/navigation";
import { billingDate, billingPeriod } from "./billing-dates";
import { InvoicePreview } from "./InvoicePreview";
import { money } from "./money";
import "./billing.css";

export function PatientPayments({ patientId }: { patientId: string }) {
  const resource = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.GET("/admin/patients/{id}/billing", {
            ...pathParams(patientId),
            signal,
          }),
        ),
      [patientId],
    ),
  );
  const [selectedId, setSelected] = useState<string>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const portalPath = usePortalPath();
  const location = useLocation();
  const search =
    typeof location.state?.enrolmentsSearch === "string"
      ? new URLSearchParams(location.state.enrolmentsSearch).toString()
      : "";

  async function confirmTransfer(
    event: FormEvent<HTMLFormElement>,
    invoiceId: string,
  ) {
    event.preventDefault();
    const note = String(
      new FormData(event.currentTarget).get("note") ?? "",
    ).trim();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      readResponse(
        await api.POST("/admin/invoices/{id}/confirm-transfer", {
          ...pathParams(invoiceId),
          body: { note },
        }),
      );
      setNotice(
        "Bank transfer confirmed. The receipt is ready and has been queued for email.",
      );
      resource.reload();
    } catch (error) {
      setError(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  const data = resource.data;
  if (!data) return <Loading error={resource.error} retry={resource.reload} />;
  const selected = data.invoices.find((invoice) => invoice.id === selectedId);
  return (
    <div className="stack">
      <Link
        className="text-link back-link"
        to={portalPath("enrolments") + (search ? "?" + search : "")}
      >
        <ArrowLeft size={18} aria-hidden="true" /> Back to enrolments
      </Link>
      <section className="panel stack">
        <div className="list-row">
          <div className="stack">
            <h2>Patient payments</h2>
            {data.patient && (
              <div>
                <h3>{data.patient.name}</h3>
                <p className="muted">{data.patient.email}</p>
              </div>
            )}
            <p className="muted">
              Review this patient’s package invoices and confirmed payments.
            </p>
          </div>
          <Receipt aria-hidden="true" />
        </div>
        <ErrorMessage>{error || resource.error}</ErrorMessage>
        {notice && (
          <p className="feedback success" role="status">
            {notice}
          </p>
        )}
        {!data.invoices.length ? (
          <p className="muted">
            No invoices or payments have been recorded for this patient yet.
          </p>
        ) : (
          data.invoices.map((invoice) => (
            <article
              className="record stack"
              key={invoice.id}
              aria-label={`Invoice ${invoice.number}`}
            >
              <div className="list-row">
                <h3 className="invoice-reference">{invoice.number}</h3>
                <span
                  className={`status ${invoice.status === "PAID" ? "completed" : "available"}`}
                >
                  {invoice.status === "PAID"
                    ? "Paid"
                    : invoice.status === "TRANSFER_PENDING"
                      ? "Transfer awaiting confirmation"
                      : invoice.status === "VOID"
                        ? "Cancelled"
                        : new Date(invoice.dueAt) > new Date()
                          ? "Upcoming"
                          : "Payment due"}
                </span>
              </div>
              <dl className="payment-history-facts">
                <div>
                  <dt>Care package</dt>
                  <dd>{invoice.package}</dd>
                </div>
                <div>
                  <dt>
                    {invoice.status === "PAID"
                      ? "Amount paid"
                      : "Invoice amount"}
                  </dt>
                  <dd>{money(invoice.amount, invoice.currency)}</dd>
                </div>
                <div>
                  <dt>Payment period</dt>
                  <dd>
                    {invoice.interval ?? 1}{" "}
                    {(invoice.interval ?? 1) === 1 ? "month" : "months"}
                  </dd>
                </div>
                <div>
                  <dt>Billing period</dt>
                  <dd>
                    {billingPeriod(invoice.coverageStart, invoice.coverageEnd)}
                  </dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd>{billingDate(invoice.dueAt)}</dd>
                </div>
                {invoice.beneficiaries?.length ? (
                  <div>
                    <dt>Patients covered</dt>
                    <dd>
                      {invoice.beneficiaries
                        .map((person) => person.name)
                        .join(" · ")}
                    </dd>
                  </div>
                ) : null}
                {invoice.method && (
                  <div>
                    <dt>Payment method</dt>
                    <dd>
                      {invoice.method === "BANK_TRANSFER"
                        ? "Direct bank transfer"
                        : invoice.method === "PAYSTACK"
                          ? "Paystack"
                          : invoice.method}
                    </dd>
                  </div>
                )}
                {invoice.status === "PAID" && invoice.receiptNumber && (
                  <div>
                    <dt>Receipt number</dt>
                    <dd>{invoice.receiptNumber}</dd>
                  </div>
                )}
                {invoice.status === "PAID" && invoice.paidAt && (
                  <div>
                    <dt>Paid on</dt>
                    <dd>{billingDate(invoice.paidAt)}</dd>
                  </div>
                )}
              </dl>
              <div className="actions">
                <button
                  className="button outline small"
                  onClick={() => setSelected(invoice.id)}
                >
                  View {invoice.status === "PAID" ? "receipt" : "invoice"}
                </button>
                <a
                  className="button outline small"
                  href={`${apiBase}/billing/invoices/${invoice.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={16} aria-hidden="true" /> Open{" "}
                  {invoice.status === "PAID" ? "receipt" : "invoice"} PDF
                </a>
              </div>
              {invoice.status === "TRANSFER_PENDING" && (
                <details className="transfer-review">
                  <summary>Review bank transfer</summary>
                  <div className="stack">
                    <p>
                      Match this transfer with FEC’s bank statement before
                      confirming the full amount of{" "}
                      <strong>{money(invoice.amount, invoice.currency)}</strong>
                      .
                    </p>
                    <p className="muted">
                      Patient’s transfer details:{" "}
                      {invoice.transferNote || "Not supplied"}
                    </p>
                    <form
                      className="stack"
                      onSubmit={(event) =>
                        void confirmTransfer(event, invoice.id)
                      }
                    >
                      <label>
                        Reconciliation reference
                        <input
                          name="note"
                          required
                          minLength={5}
                          maxLength={200}
                          disabled={busy}
                          placeholder="Reference checked against the bank statement"
                        />
                      </label>
                      <label className="form-choice">
                        <input type="checkbox" required disabled={busy} />I have
                        confirmed the full amount in FEC’s bank account.
                      </label>
                      <button className="button primary" disabled={busy}>
                        Confirm received payment
                      </button>
                    </form>
                  </div>
                </details>
              )}
            </article>
          ))
        )}
      </section>
      {selected && (
        <InvoicePreview
          invoice={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

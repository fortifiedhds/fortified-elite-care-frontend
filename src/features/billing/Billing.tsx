import { PackageSelection } from "./PackageSelection";

import {
  ArrowRight,
  CreditCard,
  ExternalLink,
  Landmark,
  Receipt,
} from "lucide-react";

import { useCallback, useState } from "react";

import { Link } from "react-router-dom";

import {
  api,
  apiBase,
  messageFor,
  pathParams,
  readResponse,
} from "../../shared/api/client";

import type { components } from "../../shared/api/schema";

import { careEmail } from "../../shared/lib/contact";

import { ErrorMessage } from "../../shared/ui/Feedback";

import { Loading } from "../care-forms/components/FormFields";

import { useLoad } from "../care-forms/hooks/useFormResource";

import { PackageCards } from "./PackageCards";
import { PaymentOptionsComparison } from "./PaymentOptionsComparison";
import { PatientPayments } from "./PatientPayments";

import { money } from "./money";

import { InvoicePreview } from "./InvoicePreview";

import { billingDate, billingPeriod } from "./billing-dates";

import "./billing.css";

export type Invoice = components["schemas"]["InvoiceView"];

export function Billing({ patientId }: { patientId?: string }) {
  return patientId ? (
    <PatientPayments patientId={patientId} />
  ) : (
    <PatientBilling />
  );
}

function PatientBilling() {
  const resource = useLoad(
    useCallback(
      async (signal) => readResponse(await api.GET("/billing", { signal })),

      [],
    ),
  );

  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");

  const [selectedId, setSelected] = useState<string>();

  const data = resource.data;

  async function act(operation: () => Promise<unknown>, message = "") {
    setBusy(true);

    setError("");

    setNotice("");

    try {
      await operation();

      setNotice(message);

      resource.reload();

      return true;
    } catch (error) {
      setError(messageFor(error));

      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Loading error={resource.error} retry={resource.reload} />;

  const selected = data.invoices.find((invoice) => invoice.id === selectedId);

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="list-row">
          <div>
            <p className="eyebrow">A stronger everyday</p>

            <h2>Your care, your payment options</h2>
          </div>

          <Receipt aria-hidden="true" />
        </div>

        <p>
          Choose a payment period that suits you. Renewals fall on the same
          calendar date. Shorter months use their last day, then return to your
          original billing date.
        </p>

        <p className="muted">
          Payment confirmation and care-team approval are separate steps. Your
          receipt is issued when payment is confirmed.
        </p>

        {!data.registrationComplete && (
          <p className="feedback">
            Complete the six enrolment steps before payment.{" "}
            <Link to="/portal/registration">
              Continue enrolment <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </p>
        )}

        <ErrorMessage>{error || resource.error}</ErrorMessage>

        {notice && (
          <p role="status" className="feedback success">
            {notice}
          </p>
        )}

        <PackageSelection
          preferredPackage={data.preferredPackage}
          onPreference={async (plan) => {
            setError("");
            try {
              readResponse(
                await api.PATCH("/billing/package-preference", {
                  body: { package: plan },
                }),
              );
              return true;
            } catch (cause) {
              setError(messageFor(cause));
              return false;
            }
          }}
          disabled={busy || !data.registrationComplete}
          issue={(input) =>
            act(
              async () =>
                readResponse(
                  await api.POST("/billing/invoices", { body: input }),
                ),
              "Your invoice is ready below.",
            )
          }
        />
        {data.invoices.some(
          (invoice) =>
            invoice.status === "DUE" || invoice.status === "TRANSFER_PENDING",
        ) && (
          <p className="muted">
            Your package choice is saved to your registration. Invoices already
            issued keep their agreed package and price. Contact the care team if
            an existing invoice needs to change.
          </p>
        )}

        {!data.prices.some((price) => price.amount) && (
          <p className="muted">
            Our care team will confirm your package price.{" "}
            <a href={`mailto:${careEmail}?subject=FEC%20package%20price`}>
              Ask about pricing
            </a>
            .
          </p>
        )}
      </section>

      <section className="panel stack">
        <h2>Invoices and receipts</h2>

        {data.invoices.length ? (
          data.invoices.map((invoice) => (
            <article className="record stack" key={invoice.id}>
              <div className="list-row">
                <div>
                  <h3>
                    {invoice.package} ·{" "}
                    {money(invoice.amount, invoice.currency)}
                  </h3>

                  <p className="invoice-reference">{invoice.number}</p>
                </div>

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

              <p className="muted">
                Due {billingDate(invoice.dueAt)}
                <br />
                Billing period:{" "}
                {billingPeriod(invoice.coverageStart, invoice.coverageEnd)}
              </p>

              {invoice.beneficiaries && (
                <p>
                  {invoice.beneficiaries
                    .map((person) => person.name)
                    .join(" · ")}{" "}
                  · {invoice.interval ?? 1}-month period
                </p>
              )}

              {data.viewerId && invoice.userId !== data.viewerId && (
                <p className="muted">
                  This joint invoice is managed by the patient who arranged the
                  payment. Your care coverage and receipt are available here.
                </p>
              )}

              <div className="actions">
                <button
                  className="button outline small"

                  onClick={() => setSelected(invoice.id)}
                >
                  <Receipt size={16} aria-hidden="true" />
                  View {invoice.status === "PAID" ? "receipt" : "invoice"}
                </button>

                <a
                  className="button outline small"

                  href={`${apiBase}/billing/invoices/${invoice.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={16} aria-hidden="true" />
                  Open {invoice.status === "PAID" ? "receipt" : "invoice"} PDF
                </a>
              </div>

              {invoice.status === "DUE" &&
                new Date(invoice.dueAt) <= new Date() &&
                (!data.viewerId || invoice.userId === data.viewerId) && (
                  <div className="payment-options">
                    <div className="payment-option stack">
                      <CreditCard aria-hidden="true" />

                      <h3>Pay with Paystack</h3>

                      <p>
                        Secure online checkout. Successful payments are
                        confirmed automatically.
                      </p>

                      <button
                        className="button primary"

                        disabled={busy || !data.paystackReady}

                        onClick={() =>
                          void act(async () => {
                            const checkout = readResponse(
                              await api.POST(
                                "/billing/invoices/{id}/checkout",

                                pathParams(invoice.id),
                              ),
                            );

                            window.location.assign(checkout.url);
                          })
                        }
                      >
                        Pay {money(invoice.amount)}
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>

                      {!data.paystackReady && (
                        <p className="muted">
                          Online checkout will be available soon.
                        </p>
                      )}
                    </div>

                    <div className="payment-option stack">
                      <Landmark aria-hidden="true" />

                      <h3>Direct bank transfer</h3>

                      <p>
                        Transfers can take up to <strong>24 hours</strong> to be
                        confirmed by our team.
                      </p>

                      <dl>
                        <dt>Bank</dt>

                        <dd>{data.bank.bankName}</dd>

                        <dt>Account name</dt>

                        <dd>{data.bank.accountName}</dd>

                        <dt>Account number</dt>

                        <dd>{data.bank.accountNumber}</dd>

                        <dt>Payment reference</dt>

                        <dd className="invoice-reference">{invoice.number}</dd>
                      </dl>

                      <form
                        className="stack"

                        onSubmit={(event) => {
                          event.preventDefault();

                          const note = String(
                            new FormData(event.currentTarget).get("note"),
                          );

                          void act(
                            async () =>
                              readResponse(
                                await api.POST(
                                  "/billing/invoices/{id}/transfer",

                                  { ...pathParams(invoice.id), body: { note } },
                                ),
                              ),

                            "Thank you. We’ll confirm your transfer within 24 hours.",
                          );
                        }}
                      >
                        <label>
                          Sender name and transaction reference
                          <input
                            name="note"

                            required

                            minLength={5}

                            maxLength={200}

                            disabled={busy || !data.bankReady}
                          />
                        </label>

                        <button
                          className="button outline"

                          disabled={busy || !data.bankReady}
                        >
                          I’ve made the transfer
                        </button>
                      </form>
                    </div>
                  </div>
                )}

              {invoice.status === "TRANSFER_PENDING" && (
                <p className="feedback">
                  Thank you. Our team is checking your transfer. We’ll email
                  your receipt once it is confirmed.
                </p>
              )}
            </article>
          ))
        ) : (
          <p className="muted">
            Your invoices and confirmed payment receipts will appear here.
          </p>
        )}
      </section>

      {selected && (
        <InvoicePreview
          invoice={selected}

          onClose={() => setSelected(undefined)}
        />
      )}

      <PackageCards />
      <PaymentOptionsComparison />
    </div>
  );
}

import { ExternalLink } from "lucide-react";

import { apiBase } from "../../shared/api/client";

import type { components } from "../../shared/api/schema";

import { Modal } from "../../shared/ui/Modal";

import { billingDate, billingPeriod } from "./billing-dates";

import { money } from "./money";

export function InvoicePreview({
  invoice,

  onClose,
}: {
  invoice: components["schemas"]["InvoiceView"];

  onClose: () => void;
}) {
  const paid = invoice.status === "PAID";

  const status = paid
    ? "Payment confirmed — thank you"
    : invoice.status === "TRANSFER_PENDING"
      ? "Transfer awaiting confirmation"
      : invoice.status === "VOID"
        ? "Cancelled"
        : new Date(invoice.dueAt) > new Date()
          ? "Upcoming invoice"
          : "Payment due";

  return (
    <Modal
      title={paid ? "Payment receipt" : "Invoice"}

      closeLabel="Close document"

      onClose={onClose}
    >
      <section className="stack payment-document" aria-label="Payment document">
        <p className="eyebrow">Fortified Elite Care</p>

        <h3>
          {invoice.package} · {invoice.interval ?? 1}-month care
        </h3>

        <dl>
          <dt>{paid ? "Receipt number" : "Invoice number"}</dt>

          <dd className="invoice-reference">
            {paid ? (invoice.receiptNumber ?? invoice.number) : invoice.number}
          </dd>

          {invoice.beneficiaries && (
            <>
              <dt>Patients covered</dt>
              <dd>
                {invoice.beneficiaries.map((person) => person.name).join(" · ")}
              </dd>
            </>
          )}

          <dt>Billing period</dt>

          <dd>{billingPeriod(invoice.coverageStart, invoice.coverageEnd)}</dd>

          <dt>Due date</dt>

          <dd>{billingDate(invoice.dueAt)}</dd>

          <dt>{paid ? "Total paid" : "Invoice total"}</dt>

          <dd className="payment-total">
            {money(invoice.amount, invoice.currency)}
          </dd>

          <dt>Status</dt>

          <dd>{status}</dd>

          {paid && invoice.paidAt && (
            <>
              <dt>Paid on</dt>

              <dd>{billingDate(invoice.paidAt)}</dd>
            </>
          )}

          {paid && invoice.coverageEnd && (
            <>
              <dt>Next invoice due</dt>

              <dd>{billingDate(invoice.coverageEnd)}</dd>
            </>
          )}

          {invoice.method && (
            <>
              <dt>Payment method</dt>

              <dd>
                {invoice.method === "PAYSTACK"
                  ? "Paystack"
                  : invoice.method === "BANK_TRANSFER"
                    ? "Direct bank transfer"
                    : invoice.method}
              </dd>
            </>
          )}
        </dl>

        <p>A little support. A stronger everyday.</p>

        <a
          className="button outline"

          href={`${apiBase}/billing/invoices/${invoice.id}/pdf`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={17} aria-hidden="true" />
          Open {paid ? "receipt" : "invoice"} PDF
        </a>
      </section>
    </Modal>
  );
}

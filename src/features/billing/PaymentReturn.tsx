import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, readResponse } from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { useLoad } from "../care-forms/hooks/useFormResource";
import { money } from "./money";
import "./billing.css";

export function PaymentReturn() {
  const [params] = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref") ?? "";
  const resource = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.POST("/billing/paystack/verify", {
            body: { reference },
            signal,
          }),
        ),
      [reference],
    ),
  );
  const paid = resource.data?.status === "PAID";
  return (
    <section className="panel payment-result stack">
      <span className="payment-result-icon">
        {paid ? (
          <CheckCircle2 size={44} aria-hidden="true" />
        ) : (
          <RefreshCw size={38} aria-hidden="true" />
        )}
      </span>
      <p className="eyebrow">Fortified Elite Care</p>
      <h2>
        {paid
          ? "Thank you. Your payment is confirmed."
          : resource.error
            ? "Let’s check your payment."
            : resource.data
              ? "Your payment is still processing."
              : "Confirming your payment…"}
      </h2>
      <p>
        {paid
          ? "Your receipt is ready, and we’ve queued a copy for your email. Our care team will guide you through the next step of your enrolment."
          : "We’ll show your confirmed payment status here. You can also check your invoice in Payments."}
      </p>
      <ErrorMessage>{resource.error}</ErrorMessage>
      {paid && resource.data && (
        <div className="payment-summary">
          <strong>{money(resource.data.amount)}</strong>
          <p>
            {resource.data.package} · {resource.data.interval ?? 1}-month care
          </p>
          <span className="invoice-reference">
            {resource.data.receiptNumber}
          </span>
        </div>
      )}
      <div className="actions">
        {!paid && (
          <button className="button outline" onClick={resource.reload}>
            Check again
          </button>
        )}
        <Link className="button primary" to="/portal/payments">
          {paid ? "View your receipt" : "Back to payments"}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

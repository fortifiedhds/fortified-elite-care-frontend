import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, messageFor, readResponse } from "../../shared/api/client";
import type { components } from "../../shared/api/schema";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { Modal } from "../../shared/ui/Modal";
import { PayoutDetails, WalletStatement } from "./DoctorWallet";
import { walletLabel, walletMoney } from "./presentation";
import "./wallet.css";
type View = components["schemas"]["AdminWalletView"];
type Action = (work: () => Promise<unknown>, notice: string) => Promise<void>;
function VisitCredit({
  visit,
  data,
  busy,
  act,
}: {
  visit: View["visits"][number];
  data: View;
  busy: boolean;
  act: Action;
}) {
  const [rate, setRate] = useState<"STANDARD" | "SPECIAL">("STANDARD"),
    [reason, setReason] = useState("");
  return (
    <article className="wallet-payout">
      <h3>{visit.doctorName}</h3>
      <p>Completed visit · {visit.date}</p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            () =>
              api
                .POST("/admin/doctor-payments/visits/{id}/credit", {
                  params: { path: { id: visit.visitId } },
                  body: { rate, reason },
                })
                .then(readResponse),
            "The visit earnings have been credited to the doctor’s wallet.",
          );
        }}
      >
        <label>
          Payment rate
          <select
            value={rate}
            onChange={(e) => setRate(e.target.value as typeof rate)}
          >
            <option value="STANDARD">
              Standard · {walletMoney(data.standardKobo)}
            </option>
            <option value="SPECIAL">
              Special · {walletMoney(data.specialKobo)}
            </option>
          </select>
        </label>
        <label>
          Approval reason
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            minLength={5}
            maxLength={500}
            placeholder={
              rate === "SPECIAL"
                ? "Explain the travel or short-notice arrangement"
                : "Confirm the completed visit and signed report"
            }
          />
        </label>
        <button className="button primary" disabled={busy}>
          Approve{" "}
          {walletMoney(
            rate === "SPECIAL" ? data.specialKobo : data.standardKobo,
          )}{" "}
          credit
        </button>
      </form>
    </article>
  );
}
function PayoutReview({
  payout,
  busy,
  act,
  paystackEnabled,
}: {
  payout: View["withdrawals"][number];
  busy: boolean;
  act: Action;
  paystackEnabled: boolean;
}) {
  const [decision, setDecision] = useState<
    "PAYSTACK" | "BANK_TRANSFER" | "REJECT"
  >(paystackEnabled ? "PAYSTACK" : "BANK_TRANSFER");
  const [reason, setReason] = useState(""),
    [bankReference, setBankReference] = useState("");
  const [outcome, setOutcome] = useState<
    "PAYMENT_CONFIRMED" | "CONFIRMED_UNPAID"
  >("PAYMENT_CONFIRMED");
  const decide = () =>
    act(
      () =>
        api
          .POST("/admin/doctor-payments/withdrawals/{id}/decision", {
            params: { path: { id: payout.id } },
            body: { decision, reason },
          })
          .then(readResponse),
      decision === "REJECT"
        ? "The withdrawal has been declined and its funds returned."
        : "The withdrawal has been approved.",
    );
  return (
    <article className="wallet-payout">
      <h3>{payout.doctorName}</h3>
      <PayoutDetails payout={payout} />
      {payout.status === "AWAITING_APPROVAL" && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void decide();
          }}
        >
          <label>
            Review decision
            <select
              value={decision}
              onChange={(e) => setDecision(e.target.value as typeof decision)}
            >
              <option value="PAYSTACK" disabled={!paystackEnabled}>
                Approve · Paystack{!paystackEnabled ? " (not enabled yet)" : ""}
              </option>
              <option value="BANK_TRANSFER">
                Approve · direct bank transfer
              </option>
              <option value="REJECT">Decline and return funds</option>
            </select>
          </label>
          <label>
            Reason
            <input
              required
              minLength={5}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy}>
            Confirm decision
          </button>
        </form>
      )}
      {payout.status === "MANUAL_PENDING" && (
        <>
          <p>
            Send this exact amount to the bank account shown above, then record
            the bank’s transaction reference. Confirm only after the bank
            transfer has actually been completed.
          </p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                () =>
                  api
                    .POST(
                      "/admin/doctor-payments/withdrawals/{id}/confirm-transfer",
                      {
                        params: { path: { id: payout.id } },
                        body: { bankReference, reason },
                      },
                    )
                    .then(readResponse),
                "The bank transfer has been recorded as completed.",
              );
            }}
          >
            <label>
              Bank transaction reference
              <input
                required
                minLength={5}
                maxLength={100}
                value={bankReference}
                onChange={(e) => setBankReference(e.target.value)}
              />
            </label>
            <label>
              Confirmation details
              <input
                required
                minLength={10}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <label className="checkbox">
              <input type="checkbox" required />I have checked that this
              transfer was completed.
            </label>
            <button className="button primary" disabled={busy}>
              Confirm completed bank transfer
            </button>
          </form>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                () =>
                  api
                    .POST("/admin/doctor-payments/withdrawals/{id}/decision", {
                      params: { path: { id: payout.id } },
                      body: { decision: "REJECT", reason },
                    })
                    .then(readResponse),
                "The unsent transfer has been cancelled and the funds returned.",
              );
            }}
          >
            <label className="checkbox">
              <input type="checkbox" required />
              No money was sent for this request. Return the reserved funds.
            </label>
            <button
              className="button outline"
              disabled={busy || reason.trim().length < 10}
            >
              Cancel unsent transfer
            </button>
          </form>
        </>
      )}
      {payout.status === "REVIEW_REQUIRED" && (
        <>
          <p className="feedback">
            Check this reference in the Paystack merchant dashboard. The
            platform will keep verifying its status. Funds remain reserved until
            a final result is confirmed. Do not send a separate bank transfer
            for this request.
          </p>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void act(
                () =>
                  api
                    .POST("/admin/doctor-payments/withdrawals/{id}/retry", {
                      params: { path: { id: payout.id } },
                      body: { reason },
                    })
                    .then(readResponse),
                "Paystack will be checked again using the same transfer reference.",
              );
            }}
          >
            <label>
              Checks completed and reason
              <textarea
                required
                minLength={10}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <p>
              After correcting merchant balance or approval settings, authorise
              another check. This keeps the same payment reference and does not
              release reserved money.
            </p>
            <button className="button outline" disabled={busy}>
              Recheck with Paystack
            </button>
          </form>
        </>
      )}
      {payout.disputeStatus === "OPEN" && payout.disputeId && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void act(
              () =>
                api
                  .POST("/admin/doctor-payments/disputes/{id}/decision", {
                    params: { path: { id: payout.disputeId! } },
                    body: { decision: outcome, reason },
                  })
                  .then(readResponse),
              "The dispute outcome has been recorded.",
            );
          }}
        >
          <label>
            Dispute outcome
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as typeof outcome)}
            >
              <option value="PAYMENT_CONFIRMED">
                Bank evidence confirms payment was received
              </option>
              <option value="CONFIRMED_UNPAID">
                Bank evidence confirms payment was not made · return funds
              </option>
            </select>
          </label>
          <label>
            Evidence checked and reason
            <textarea
              required
              minLength={10}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className="button primary" disabled={busy}>
            Record reviewed outcome
          </button>
        </form>
      )}
    </article>
  );
}
export function AdminDoctorPayments() {
  const [data, setData] = useState<View>(),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false),
    [tab, setTab] = useState("visits");
  const [doctorId, setDoctorId] = useState(""),
    [amount, setAmount] = useState(""),
    [reason, setReason] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [history, setHistory] = useState<components["schemas"]["WalletView"]>();
  const load = useCallback(async () => {
    setData(readResponse(await api.GET("/admin/doctor-payments")));
  }, []);
  useEffect(() => {
    void load().catch((e) => setError(messageFor(e)));
  }, [load]);
  const act: Action = async (work, message) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      setNotice(message);
      await load();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };
  async function credit(event: FormEvent) {
    event.preventDefault();
    await act(async () => {
      readResponse(
        await api.POST("/admin/doctor-payments/credits", {
          body: { doctorId, amount, reason, requestKey },
        }),
      );
      setRequestKey(crypto.randomUUID());
      setAmount("");
      setReason("");
    }, "The additional credit has been added to the doctor’s wallet.");
  }
  if (!data && error)
    return (
      <section className="panel">
        <ErrorMessage>{error}</ErrorMessage>
        <button
          className="button outline"
          onClick={() => {
            setError("");
            void load().catch((error) => setError(messageFor(error)));
          }}
        >
          Try again
        </button>
      </section>
    );
  return (
    <div className="stack wallet-page">
      <ErrorMessage>{error}</ErrorMessage>
      {notice && (
        <p className="feedback success" role="status">
          {notice}
        </p>
      )}
      <section className="panel">
        <div className="wallet-row">
          <h2>Review &amp; approve</h2>
          <button
            className="button outline small"
            disabled={busy}
            onClick={() => void load().catch((e) => setError(messageFor(e)))}
          >
            Refresh payments
          </button>
        </div>
        <p>
          Approve completed visit earnings, review withdrawals and keep a record
          of doctor payments.
        </p>
        <div className="actions">
          {[
            ["visits", "Visit earnings"],
            ["withdrawals", "Withdrawals"],
            ["credit", "Additional credits & history"],
          ].map(([value, label]) => (
            <button
              key={value}
              className={"button " + (tab === value ? "primary" : "outline")}
              aria-pressed={tab === value}
              onClick={() => setTab(value!)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      {!data ? (
        <p role="status">Loading doctor payments…</p>
      ) : tab === "visits" ? (
        <section className="panel">
          <h2>Completed visits awaiting payment approval</h2>
          <p>
            Approve the signed consultation report and select the agreed rate.
            The standard rate is selected by default. Each visit can be credited
            once.
          </p>
          {data.visits.length === 0 ? (
            <p>No completed visits are awaiting payment approval.</p>
          ) : (
            data.visits.map((visit) => (
              <VisitCredit
                key={visit.visitId}
                visit={visit}
                data={data}
                busy={busy}
                act={act}
              />
            ))
          )}
        </section>
      ) : tab === "withdrawals" ? (
        <section className="panel">
          <h2>Withdrawal requests</h2>
          {data.withdrawals.length === 0 ? (
            <p>No withdrawal requests yet.</p>
          ) : (
            data.withdrawals.map((payout) => (
              <PayoutReview
                key={payout.id}
                payout={payout}
                paystackEnabled={data.paystackEnabled ?? false}
                busy={busy}
                act={act}
              />
            ))
          )}
        </section>
      ) : (
        <section className="panel">
          <h2>Additional credit & wallet history</h2>
          <label>
            Doctor
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              required
            >
              <option value="">Choose a doctor</option>
              {data.doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                  {doctor.email ? " · " + doctor.email : ""}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button outline"
            disabled={busy || !doctorId}
            onClick={() =>
              void act(async () => {
                setHistory(
                  readResponse(
                    await api.GET("/admin/doctor-payments/doctors/{id}", {
                      params: { path: { id: doctorId } },
                    }),
                  ),
                );
              }, "Wallet history loaded.")
            }
          >
            View wallet history
          </button>
          <p>
            Use an additional credit only for an agreed payment outside the
            visit workflow. A reason is required. The amount becomes eligible
            for withdrawal the following month.
          </p>
          <form className="stack" onSubmit={credit}>
            <label>
              Additional credit (NGN)
              <input
                inputMode="decimal"
                pattern="[0-9]+([.][0-9]{1,2})?"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              Reason
              <textarea
                required
                minLength={10}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <button className="button primary" disabled={busy || !doctorId}>
              Add approved credit
            </button>
          </form>
        </section>
      )}
      {history && (
        <Modal
          title="Doctor wallet history"
          onClose={() => setHistory(undefined)}
        >
          <p>
            Available: {walletMoney(history.availableKobo)} · Reserved:{" "}
            {walletMoney(history.heldKobo)} · Eligible:{" "}
            {walletMoney(history.eligibleKobo)}
          </p>
          <WalletStatement wallet={history} />
          <section className="panel">
            <h2>Withdrawals</h2>
            {history.withdrawals.length === 0 ? (
              <p>No withdrawals.</p>
            ) : (
              history.withdrawals.map((p) => (
                <PayoutDetails key={p.id} payout={p} />
              ))
            )}
          </section>
        </Modal>
      )}
    </div>
  );
}

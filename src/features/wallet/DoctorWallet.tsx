import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  api,
  apiBase,
  messageFor,
  readResponse,
  secureFetch,
} from "../../shared/api/client";
import type { components } from "../../shared/api/schema";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { Modal } from "../../shared/ui/Modal";
import { VerificationForm, type Challenge } from "../auth/VerificationForm";
import { walletDate, walletLabel, walletMoney } from "./presentation";
import "./wallet.css";
type Wallet = components["schemas"]["WalletView"];
export type Payout = components["schemas"]["PayoutView"];

export function PayoutDetails({ payout }: { payout: Payout }) {
  return (
    <div className="wallet-transfer">
      <div className="wallet-row">
        <h3>{walletMoney(payout.amountKobo)}</h3>
        <strong>{walletLabel(payout.status)}</strong>
      </div>
      <p>
        {walletDate(payout.createdAt)} ·{" "}
        {payout.method === "BANK_TRANSFER"
          ? "Direct bank transfer"
          : payout.method === "PAYSTACK"
            ? "Paystack"
            : "Payment method chosen after approval"}
      </p>
      <p>
        {payout.bankName} · {payout.accountNumber} · {payout.accountName}
      </p>
      <p className="muted wallet-reference">Reference: {payout.reference}</p>
      {payout.bankReference && <p>Bank reference: {payout.bankReference}</p>}
      {payout.completedAt && <p>Confirmed {walletDate(payout.completedAt)}</p>}
      {payout.decisionReason && <p>{payout.decisionReason}</p>}
      {payout.disputeStatus && (
        <div className="feedback">
          <strong>Payment dispute: {walletLabel(payout.disputeStatus)}</strong>
          <p>{payout.disputeReason}</p>
          {payout.disputeDecision && <p>{payout.disputeDecision}</p>}
          {payout.disputeId && (
            <a
              href={
                apiBase + "/wallet/disputes/" + payout.disputeId + "/evidence"
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              Open supporting evidence
            </a>
          )}
        </div>
      )}
    </div>
  );
}
export function WalletStatement({ wallet }: { wallet: Wallet }) {
  return (
    <section className="panel">
      <h2>Wallet activity</h2>
      <p>
        Every credit, reserved withdrawal, payment and returned amount is
        recorded here. Times are shown in Nigeria time.
      </p>
      {wallet.entries.length === 0 ? (
        <p>No wallet activity yet.</p>
      ) : (
        <div className="wallet-statement">
          {wallet.entries.map((entry) => (
            <article key={entry.id}>
              <div className="wallet-row">
                <strong>{walletLabel(entry.kind)}</strong>
                <time dateTime={entry.createdAt}>
                  {walletDate(entry.createdAt)}
                </time>
              </div>
              <p>{entry.reason}</p>
              <p>
                Available balance:{" "}
                {Number(entry.availableDeltaKobo) > 0 ? "+" : ""}
                {walletMoney(entry.availableDeltaKobo)}
                {entry.heldDeltaKobo !== "0" && (
                  <>
                    {" "}
                    · Reserved: {Number(entry.heldDeltaKobo) > 0 ? "+" : ""}
                    {walletMoney(entry.heldDeltaKobo)}
                  </>
                )}
              </p>
              <small className="wallet-reference">Record: {entry.id}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
export function DoctorWallet() {
  const [wallet, setWallet] = useState<Wallet>();
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false),
    [amount, setAmount] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [challenge, setChallenge] = useState<Challenge>();
  const [dispute, setDispute] = useState<Payout>();
  const load = useCallback(async () => {
    setWallet(readResponse(await api.GET("/wallet")));
  }, []);
  useEffect(() => {
    void load().catch((e) => setError(messageFor(e)));
  }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setChallenge(
        readResponse(
          await api.POST("/wallet/withdrawals/request", {
            body: { amount, requestKey },
          }),
        ),
      );
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }
  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dispute) return;
    const form = event.currentTarget,
      file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0];
    if (!file) {
      setError("Attach a bank statement or screenshot.");
      return;
    }
    const body = new FormData();
    body.set("file", file);
    body.set("reason", String(new FormData(form).get("reason") ?? ""));
    setBusy(true);
    setError("");
    try {
      const response = await secureFetch(
        apiBase + "/wallet/withdrawals/" + dispute.id + "/dispute",
        { method: "POST", body, credentials: "include" },
      );
      readResponse({
        response,
        ...(response.ok ? { data: true } : { error: await response.json() }),
      });
      setDispute(undefined);
      setNotice("Your payment dispute has been sent to FEC for review.");
      await load();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }
  if (!wallet && error)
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
        <p role="status" className="feedback success">
          {notice}
        </p>
      )}
      {!wallet ? (
        <p role="status">Loading your wallet…</p>
      ) : (
        <>
          <div className="wallet-balances">
            <section className="panel">
              <p>Available balance</p>
              <h2>{walletMoney(wallet.availableKobo)}</h2>
            </section>
            <section className="panel">
              <p>Eligible for withdrawal</p>
              <h2>{walletMoney(wallet.eligibleKobo)}</h2>
            </section>
            <section className="panel">
              <p>Reserved for withdrawals</p>
              <h2>{walletMoney(wallet.heldKobo)}</h2>
            </section>
          </div>
          <section className="panel">
            <div className="wallet-row">
              <h2>Request a withdrawal</h2>
              <button
                className="button outline small"
                disabled={busy}
                onClick={() =>
                  void load().catch((e) => setError(messageFor(e)))
                }
              >
                Refresh wallet
              </button>
            </div>
            <p>
              Earnings become eligible the month after the visit. Additional
              credits become eligible the month after they are added. You can
              request withdrawals from the 1st–7th of each month, in Nigeria
              time.
            </p>
            <p>
              {wallet.windowOpen
                ? `The withdrawal window is open. ${wallet.requestsToday} of 3 requests used today.`
                : `The next withdrawal window opens ${walletDate(wallet.nextOpensAt)}.`}{" "}
              Daily limit: {walletMoney(wallet.dailyLimitKobo)}.
            </p>
            {challenge ? (
              <>
                <p>
                  Confirm your withdrawal of{" "}
                  <strong>
                    {walletMoney(String(Math.round(Number(amount) * 100)))}
                  </strong>
                  . Your verified bank account will be used.
                </p>
                <VerificationForm
                  initial={challenge}
                  label="Confirm withdrawal"
                  verify={async (code) => {
                    readResponse(
                      await api.POST("/wallet/withdrawals/confirm", {
                        body: { code },
                      }),
                    );
                    setChallenge(undefined);
                    setAmount("");
                    setRequestKey(crypto.randomUUID());
                    setNotice(
                      "Your withdrawal request is awaiting FEC approval.",
                    );
                    await load();
                  }}
                />
                <button
                  className="button outline"
                  onClick={() => {
                    setChallenge(undefined);
                    setRequestKey(crypto.randomUUID());
                  }}
                >
                  Cancel request
                </button>
              </>
            ) : (
              <form className="stack" onSubmit={submit}>
                <label>
                  Amount to withdraw (NGN)
                  <input
                    inputMode="decimal"
                    type="text"
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    required
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    disabled={busy || !wallet.windowOpen}
                  />
                </label>
                <p className="muted">
                  We’ll check that the bank account name matches your approved
                  doctor profile and send an OTP to your email. FEC reviews
                  every request before sending money. No payout fee is deducted
                  from your wallet.
                </p>
                <button
                  className="button primary"
                  disabled={
                    busy ||
                    !wallet.windowOpen ||
                    wallet.requestsToday >= 3 ||
                    Number(wallet.eligibleKobo) <= 0
                  }
                >
                  {busy ? "Checking…" : "Continue with email OTP"}
                </button>
              </form>
            )}
          </section>
          <section className="panel">
            <h2>Withdrawals</h2>
            {wallet.withdrawals.length === 0 ? (
              <p>No withdrawal requests yet.</p>
            ) : (
              wallet.withdrawals.map((payout) => (
                <article className="wallet-payout" key={payout.id}>
                  <PayoutDetails payout={payout} />
                  {payout.canDispute ? (
                    <button
                      className="button outline"
                      onClick={() => setDispute(payout)}
                    >
                      Report a missing transfer
                    </button>
                  ) : (
                    payout.method === "BANK_TRANSFER" &&
                    payout.status === "SUCCESS" &&
                    !payout.disputeId && (
                      <p className="muted">
                        If the money hasn’t arrived, you can report a missing
                        transfer 24 hours after FEC’s confirmation.
                      </p>
                    )
                  )}
                </article>
              ))
            )}
          </section>
          <WalletStatement wallet={wallet} />
        </>
      )}
      {dispute && (
        <Modal
          title="Report a missing transfer"
          onClose={() => {
            if (!busy) setDispute(undefined);
          }}
        >
          <p>
            Attach a screenshot or bank statement showing that this transfer has
            not arrived. Include only the information FEC needs to review your
            payment.
          </p>
          <ErrorMessage>{error}</ErrorMessage>
          <form className="stack" onSubmit={report}>
            <label>
              What happened?
              <textarea
                name="reason"
                required
                minLength={10}
                maxLength={1000}
              />
            </label>
            <label>
              Supporting evidence
              <input
                type="file"
                name="file"
                accept="application/pdf,image/png,image/jpeg"
                required
              />
            </label>
            <p>
              PDF, PNG or JPEG, up to 10 MB. Your evidence is private to you and
              authorised FEC payment reviewers.
            </p>
            <button className="button primary" disabled={busy}>
              {busy ? "Sending…" : "Send to FEC"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

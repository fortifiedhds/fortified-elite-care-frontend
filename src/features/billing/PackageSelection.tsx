import { useState } from "react";
import { api, messageFor, readResponse } from "../../shared/api/client";
import type { components } from "../../shared/api/schema";
import catalog from "./package-pricing.json";
import { money } from "./money";
type Input = components["schemas"]["InvoiceInput"];
export function PackageSelection({
  disabled,
  admin,
  issue,
}: {
  disabled: boolean;
  admin: boolean;
  issue: (input: Input & { amount?: string }) => Promise<unknown>;
}) {
  const [plan, setPlan] = useState<Input["package"]>("Silver"),
    [months, setMonths] = useState<NonNullable<Input["interval"]>>(1),
    [coverage, setCoverage] = useState<Input["coverageMode"]>("ONE_ADULT");
  const [email, setEmail] = useState(""),
    [person, setPerson] = useState<{ id: string; name: string }>(),
    [confirmed, setConfirmed] = useState(false),
    [searching, setSearching] = useState(false),
    [error, setError] = useState("");
  const pair = coverage !== "ONE_ADULT";
  const rate = catalog.packages.find((item) => item.name === plan)?.rates[
    coverage ?? "ONE_ADULT"
  ] as Record<string, number> | undefined;
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const amount = String(
          new FormData(event.currentTarget).get("amount") ?? "",
        );
        void issue({
          package: plan,
          interval: months,
          coverageMode: coverage,
          ...(pair && person
            ? { secondPatientId: person.id, secondPatientConfirmed: confirmed }
            : {}),
          ...(amount ? { amount } : {}),
        });
      }}
    >
      <div className="two-columns">
        <label>
          Care package
          <select
            name="package"
            value={plan}
            onChange={(e) => setPlan(e.target.value as Input["package"])}
            disabled={disabled}
          >
            {catalog.packages.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </select>
        </label>
        <label>
          Payment period
          <select
            value={months}
            onChange={(e) =>
              setMonths(
                Number(e.target.value) as NonNullable<Input["interval"]>,
              )
            }
            disabled={disabled}
          >
            {catalog.intervals.map((item) => (
              <option key={item.months} value={item.months}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Who is this payment for?
          <select
            value={coverage}
            onChange={(e) => {
              setCoverage(e.target.value as Input["coverageMode"]);
              setPerson(undefined);
              setConfirmed(false);
            }}
            disabled={disabled}
          >
            {catalog.coverage.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {pair && (
        <fieldset className="stack" disabled={disabled}>
          <legend>Second patient</legend>
          <p>
            Ask the second patient for the email used on their FEC account. Both
            patients must complete their enrolment.
          </p>
          <label>
            Second patient's email
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setPerson(undefined);
                setConfirmed(false);
              }}
              required
              maxLength={254}
            />
          </label>
          <button
            className="button outline"
            type="button"
            disabled={searching || !email}
            onClick={async () => {
              setSearching(true);
              setError("");
              try {
                setPerson(
                  readResponse(
                    await api.POST("/billing/patients/lookup", {
                      body: { email },
                    }),
                  ),
                );
                setConfirmed(false);
              } catch (cause) {
                setError(messageFor(cause));
              } finally {
                setSearching(false);
              }
            }}
          >
            {searching ? "Finding patient…" : "Find patient"}
          </button>
          {error && <p role="alert">{error}</p>}
          {person && (
            <label className="form-choice">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I confirm that {person.name} is the second patient I intend to pay
              for.
            </label>
          )}
          <p className="muted">
            This links payment coverage only. Medical records stay private.
          </p>
        </fieldset>
      )}
      <p className="payment-total">
        Total for {months} {months === 1 ? "month" : "months"}:{" "}
        {money(rate?.[String(months)] ?? 0)}
      </p>
      <p className="muted">
        The full period is paid upfront. Your next invoice falls on the same
        calendar date after this period; shorter months use their last day.
        Payments do not automatically debit your card.
      </p>
      {admin && (
        <label>
          Agreed total for this period (NGN)
          <input
            name="amount"
            type="number"
            min="1"
            max="20000000"
            step="0.01"
            disabled={disabled}
            placeholder="Leave blank for approved rate"
          />
        </label>
      )}
      <button
        className="button primary"
        disabled={disabled || (pair && (!person || !confirmed))}
      >
        {admin ? "Issue invoice" : "Continue to payment"}
      </button>
    </form>
  );
}

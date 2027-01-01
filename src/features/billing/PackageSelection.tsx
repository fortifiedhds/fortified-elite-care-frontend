import { useState } from "react";
import { api, messageFor, readResponse } from "../../shared/api/client";
import type { components } from "../../shared/api/schema";
import catalog from "./package-pricing.json";
import { money } from "./money";
type Input = components["schemas"]["InvoiceInput"];
export function PackageSelection({
  disabled,
  issue,
  preferredPackage = "Silver",
  onPreference,
}: {
  disabled: boolean;
  issue: (input: Input) => Promise<unknown>;
  preferredPackage?: string;
  onPreference?: (plan: Input["package"]) => Promise<boolean>;
}) {
  const [plan, setPlan] = useState<Input["package"]>(
      preferredPackage === "Platinum" ? "Platinum" : "Silver",
    ),
    [months, setMonths] = useState<NonNullable<Input["interval"]>>(1),
    [coverage, setCoverage] = useState<Input["coverageMode"]>("ONE_ADULT");
  const [email, setEmail] = useState(""),
    [person, setPerson] = useState<{ id: string; name: string }>(),
    [confirmed, setConfirmed] = useState(false),
    [searching, setSearching] = useState(false),
    [error, setError] = useState("");
  const pair = coverage !== "ONE_ADULT";
  const [savingPreference, setSavingPreference] = useState(false);
  const options = [...catalog.packages].sort(
    (a, b) =>
      Number(b.name === preferredPackage) - Number(a.name === preferredPackage),
  );
  const rate = catalog.packages.find((item) => item.name === plan)?.rates[
    coverage ?? "ONE_ADULT"
  ] as Record<string, number> | undefined;
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void issue({
          package: plan,
          interval: months,
          coverageMode: coverage,
          ...(pair && person
            ? { secondPatientId: person.id, secondPatientConfirmed: confirmed }
            : {}),
        });
      }}
    >
      <div className="two-columns">
        <label>
          Care package
          <select
            name="package"
            value={plan}
            onChange={async (e) => {
              const next = e.target.value as Input["package"];
              const previous = plan;
              setPlan(next);
              if (!onPreference) return;
              setSavingPreference(true);
              try {
                if (!(await onPreference(next))) setPlan(previous);
              } finally {
                setSavingPreference(false);
              }
            }}
            disabled={disabled || savingPreference}
          >
            {options.map((item) => (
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
      <button
        className="button primary"
        disabled={
          disabled || savingPreference || (pair && (!person || !confirmed))
        }
      >
        Continue to payment
      </button>
    </form>
  );
}

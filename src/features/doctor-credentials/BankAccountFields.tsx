import { useCallback, useEffect, useState } from "react";
import {
  api,
  messageFor,
  readResponse,
  UserFacingError,
} from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { useLoad } from "../care-forms/hooks/useFormResource";
import type { Answers } from "../care-forms/types";

export function BankAccountFields({
  answers,
  bankCode,
  onBankCode,
  update,
  onVerified,
  disabled,
  manual = false,
  allowFallback = false,
  onManual,
}: {
  answers: Answers;
  bankCode: string;
  onBankCode: (code: string) => void;
  update: (id: string, value: string | string[]) => void;
  onVerified: (verified: boolean) => void;
  disabled?: boolean;
  manual?: boolean;
  allowFallback?: boolean;
  onManual?: (manual: boolean) => void;
}) {
  const banks = useLoad(
    useCallback(
      async (signal) =>
        readResponse(await api.GET("/doctors/banks", { signal })),
      [],
    ),
  );
  const accountNumber =
    typeof answers["account-number"] === "string"
      ? answers["account-number"]
      : "";
  const [name, setName] = useState(""),
    [checking, setChecking] = useState(false),
    [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const bank = banks.data?.find((item) => item.code === bankCode);

  // Restore older drafts using an exact name from the current bank list.
  useEffect(() => {
    if (
      manual ||
      bankCode ||
      !banks.data ||
      typeof answers["bank-name"] !== "string"
    )
      return;
    const match = banks.data.find(
      (bank) =>
        bank.name.toLowerCase() ===
        String(answers["bank-name"]).trim().toLowerCase(),
    );
    if (match) onBankCode(match.code);
  }, [bankCode, banks.data, answers, onBankCode, manual]);

  useEffect(() => {
    setName("");
    setError("");
    onVerified(false);
    if (manual || !bank || !/^\d{10}$/.test(accountNumber)) {
      setChecking(false);
      return;
    }
    let active = true;
    const controller = new AbortController();
    setChecking(true);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const result = readResponse(
            await api.POST("/doctors/bank-account/resolve", {
              body: { bankCode: bank.code, accountNumber },
              signal: controller.signal,
            }),
          );
          if (!active) return;
          if (
            result.bankCode !== bank.code ||
            result.accountNumber !== accountNumber
          )
            throw new UserFacingError(
              "Please check the bank and account number, then try again.",
            );
          setName(result.accountName);
          update("bank-name", result.bankName);
          update("account-name", result.accountName);
          onVerified(true);
        } catch (error) {
          if (active && !controller.signal.aborted) setError(messageFor(error));
        } finally {
          if (active) setChecking(false);
        }
      })();
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [bank, accountNumber, retry, update, onVerified, manual]);

  function invalidate() {
    setName("");
    onVerified(false);
    update("account-name", "");
    update("confirmation", []);
  }
  return (
    <div className="stack">
      <div className="form-grid">
        <label>
          Bank name
          {manual && !banks.data ? (
            <input
              required
              maxLength={100}
              disabled={disabled}
              value={String(answers["bank-name"] ?? "")}
              onChange={(e) => {
                onBankCode("");
                update("bank-name", e.target.value);
                update("confirmation", []);
              }}
            />
          ) : (
            <select
              required
              value={bankCode}
              disabled={disabled || !banks.data}
              onChange={(e) => {
                invalidate();
                onBankCode(e.target.value);
                update(
                  "bank-name",
                  banks.data?.find((item) => item.code === e.target.value)
                    ?.name ?? "",
                );
              }}
            >
              <option value="">
                {banks.data ? "Choose a bank" : "Loading banks…"}
              </option>
              {banks.data?.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </select>
          )}
        </label>
        <label>
          Account number
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            pattern="[0-9]{10}"
            maxLength={10}
            value={accountNumber}
            disabled={disabled}
            onChange={(e) => {
              invalidate();
              update(
                "account-number",
                e.target.value.replace(/\D/g, "").slice(0, 10),
              );
            }}
          />
        </label>
        <label className="form-full">
          Account name
          <input
            readOnly={!manual}
            required={manual}
            maxLength={100}
            disabled={disabled}
            value={manual ? String(answers["account-name"] ?? "") : name}
            onChange={(e) => {
              update("account-name", e.target.value);
              update("confirmation", []);
            }}
            placeholder={
              manual
                ? "Enter the name on your bank account"
                : "Your account name will appear here"
            }
            aria-busy={checking}
          />
        </label>
      </div>
      {checking && (
        <p role="status" className="muted">
          Checking account details…
        </p>
      )}
      {!manual && !checking && name && (
        <p role="status" className="feedback success">
          Account found. Please check that the name is correct.
        </p>
      )}
      {manual && (
        <p className="feedback">
          Enter the details exactly as they appear on your bank account. Check
          the account name and number carefully before submitting.
        </p>
      )}
      {!manual && <ErrorMessage>{banks.error || error}</ErrorMessage>}
      {!manual && banks.error && (
        <button
          type="button"
          className="button outline small"
          onClick={banks.reload}
        >
          Reload bank list
        </button>
      )}
      {!manual && error && (
        <button
          type="button"
          className="button outline small"
          disabled={checking || disabled}
          onClick={() => setRetry((value) => value + 1)}
        >
          Check account again
        </button>
      )}
      {onManual && (manual || banks.error || error || allowFallback) && (
        <button
          type="button"
          className="button outline small"
          disabled={disabled}
          onClick={() => {
            invalidate();
            onManual(!manual);
          }}
        >
          {manual ? "Try automatic bank lookup" : "Enter bank details manually"}
        </button>
      )}
    </div>
  );
}

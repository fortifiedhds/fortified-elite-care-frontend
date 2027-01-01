import { useCallback, useEffect, useState } from "react";
import { api, messageFor, readResponse } from "../../shared/api/client";
import type { components } from "../../shared/api/schema";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { Fields, Loading, Summary } from "../care-forms/components/FormFields";
import { useLoad } from "../care-forms/hooks/useFormResource";
import type { Answers } from "../care-forms/types";
import { BankAccountFields } from "./BankAccountFields";
import { resumeSection } from "../care-forms/components/form-progress";

type Registration = components["schemas"]["DoctorRegistrationView"];
export function DoctorRegistrationForm({
  doctorId,
  onSubmitted,
}: {
  doctorId?: string;
  onSubmitted?: () => void;
}) {
  const resource = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          doctorId
            ? await api.GET("/admin/doctors/{id}/registration", {
                params: { path: { id: doctorId } },
                signal,
              })
            : await api.GET("/doctors/registration", { signal }),
        ),
      [doctorId],
    ),
  );
  const [data, setData] = useState<Registration>();
  const [answers, setAnswers] = useState<Answers>({});
  const [bankCode, setBankCode] = useState("");
  const [bankVerified, setBankVerified] = useState(false);
  const [bankEntryMode, setBankEntryMode] = useState<"AUTOMATIC" | "MANUAL">(
    "AUTOMATIC",
  );
  const [bankFallbackAllowed, setBankFallbackAllowed] = useState(false);
  const update = useCallback(
    (id: string, value: string | string[]) =>
      setAnswers((old) => ({ ...old, [id]: value })),
    [],
  );
  const [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (resource.data) {
      setData(resource.data);
      setAnswers(resource.data.answers as Answers);
      setBankCode(resource.data.bankCode ?? "");
      setStep(
        resumeSection(
          { version: resource.data.version, sections: resource.data.sections },
          resource.data.answers as Answers,
          resource.data.draftStep,
        ),
      );
      setBankEntryMode(
        resource.data.bankEntryMode === "MANUAL" ? "MANUAL" : "AUTOMATIC",
      );
    }
  }, [resource.data]);
  if (!data) return <Loading error={resource.error} retry={resource.reload} />;
  const readonly = Boolean(doctorId || data.submittedAt),
    section = data.sections[step];
  const bankSection = section.fields.some((field) => field.id === "bank-name");
  async function save(submit: boolean) {
    if (!data) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = readResponse(
        await api.PATCH("/doctors/registration", {
          body: {
            version: data.version,
            revision: data.revision,
            submit,
            answers,
            draftStep: step,
            bankEntryMode,
            ...(bankCode ? { bankCode } : {}),
          },
        }),
      );
      setData(saved);
      setNotice(
        submit
          ? "Your registration is submitted. Complete your supporting documents below."
          : "Your registration draft is saved.",
      );
      if (submit) onSubmitted?.();
    } catch (cause) {
      setError(messageFor(cause));
      if (submit) setBankFallbackAllowed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel stack">
      <h2>Medical officer registration</h2>
      <p>
        {doctorId
          ? "Review the registration submitted by this medical officer."
          : "Complete your medical officer registration. You can save a draft and return later."}
      </p>
      <p>
        <strong>Verified email:</strong> {data.email}
      </p>
      {data.recordedName && (!answers["first-name"] || !answers.surname) && (
        <p>
          <strong>Applicant's name:</strong> {data.recordedName}
        </p>
      )}
      {doctorId && !data.submittedAt && (
        <p className="feedback">
          This doctor has not submitted the medical officer registration.
        </p>
      )}
      {doctorId && data.needsNameDetails && (
        <p className="feedback">
          This doctor has not yet confirmed their first name and surname
          separately.
        </p>
      )}
      <ErrorMessage>{error}</ErrorMessage>
      {notice && <p role="status">{notice}</p>}
      {data.submittedAt && (
        <p className="feedback success">
          Submitted {new Date(data.submittedAt).toLocaleDateString("en-NG")}.
          {!doctorId && " Contact the care team if a correction is needed."}
        </p>
      )}
      {!doctorId && data.submittedAt && data.needsNameDetails && (
        <NameConfirmation
          data={data}
          onSaved={(saved) => {
            setData(saved);
            setAnswers(saved.answers as Answers);
            onSubmitted?.();
          }}
        />
      )}
      {readonly ? (
        <Summary
          answers={answers}
          definition={{ version: data.version, sections: data.sections }}
        />
      ) : (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (step < data.sections.length - 1) {
              setStep(step + 1);
              setError("");
            } else void save(true);
          }}
        >
          <p className="eyebrow">
            Section {step + 1} of {data.sections.length}
          </p>
          <h3>{section.title}</h3>
          <p className="muted">{section.description}</p>
          {bankSection && (
            <BankAccountFields
              answers={answers}
              bankCode={bankCode}
              onBankCode={setBankCode}
              update={update}
              onVerified={setBankVerified}
              disabled={busy}
              manual={bankEntryMode === "MANUAL"}
              allowFallback={bankFallbackAllowed}
              onManual={(manual) => {
                setBankEntryMode(manual ? "MANUAL" : "AUTOMATIC");
                setBankVerified(false);
              }}
            />
          )}
          <Fields
            fields={
              bankSection
                ? section.fields.filter(
                    (field) =>
                      !["bank-name", "account-name", "account-number"].includes(
                        field.id,
                      ),
                  )
                : section.fields
            }
            answers={answers}
            update={update}
            disabled={busy}
          />
          <div className="actions">
            {step > 0 && (
              <button
                type="button"
                className="button outline"
                onClick={() => setStep(step - 1)}
                disabled={busy}
              >
                Previous section
              </button>
            )}
            <button
              type="button"
              className="button outline"
              onClick={() => void save(false)}
              disabled={busy}
            >
              Save registration draft
            </button>
            <button
              className="button primary"
              disabled={
                busy ||
                (bankSection && !bankVerified && bankEntryMode !== "MANUAL")
              }
            >
              {busy
                ? "Saving…"
                : step < data.sections.length - 1
                  ? "Next section"
                  : "Submit registration"}
            </button>
          </div>
          <p className="muted">
            Your confirmation and submission date are recorded automatically.
          </p>
        </form>
      )}
    </section>
  );
}

function NameConfirmation({
  data,
  onSaved,
}: {
  data: Registration;
  onSaved: (saved: Registration) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="record stack"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
          const saved = readResponse(
            await api.PATCH("/doctors/registration/name", {
              body: {
                revision: data.revision,
                firstName: String(form.get("firstName")),
                lastName: String(form.get("lastName")),
                otherNames: String(form.get("otherNames") ?? ""),
              },
            }),
          );
          onSaved(saved);
        } catch (cause) {
          setError(messageFor(cause));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Confirm your name details</h3>
      <p>
        Enter your first name and surname separately. Your submitted
        registration and documents will be kept.
      </p>
      <ErrorMessage>{error}</ErrorMessage>
      <label>
        Surname (last name)
        <input
          name="lastName"
          required
          maxLength={80}
          defaultValue={String(data.answers.surname ?? "")}
          autoComplete="family-name"
          disabled={busy}
        />
      </label>
      <label>
        First name
        <input
          name="firstName"
          required
          maxLength={80}
          defaultValue={String(data.answers["first-name"] ?? "")}
          autoComplete="given-name"
          disabled={busy}
        />
      </label>
      <label>
        Other names (optional)
        <input
          name="otherNames"
          maxLength={100}
          autoComplete="additional-name"
          disabled={busy}
        />
      </label>
      <button className="button primary" disabled={busy}>
        Save name details
      </button>
    </form>
  );
}

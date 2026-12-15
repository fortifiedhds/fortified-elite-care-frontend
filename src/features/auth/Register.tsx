import { PasswordInput } from "../../shared/ui/PasswordInput";
import { ArrowLeft, ArrowRight, HeartPulse, Stethoscope } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import type { PatientInput } from "../../shared/api/client";
import { api, messageFor, readResponse } from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { AuthLayout } from "./components/AuthLayout";
import type { Props } from "./types";
import type { components } from "../../shared/api/schema";
import { MonthlyPatternField } from "../scheduling/MonthlyPatternField";

const consentChoices = [
  ["healthAssessment", "Routine health assessments"],
  ["homeVisits", "Scheduled home visits"],
  ["sampleCollection", "Sample collection"],
  ["education", "Health education and counselling"],
  ["referrals", "Referrals to other providers"],
  ["emergencyContact", "Contacting your emergency contact"],
] as const;

export function Register({
  account,
  onAccount,
  googleProfile,
}: Props & { googleProfile?: components["schemas"]["GoogleProfileView"] }) {
  const [params] = useSearchParams();
  const requestedRole = params.get("role");
  const [role, setRole] = useState<"patient" | "doctor" | null>(
    requestedRole === "patient" || requestedRole === "doctor"
      ? requestedRole
      : null,
  );
  const [step, setStep] = useState(1);
  const [details, setDetails] = useState({
    firstName: googleProfile?.firstName ?? "",
    lastName: googleProfile?.lastName ?? "",
    otherNames: "",
    email: googleProfile?.email ?? "",
    password: "",
    area: "",
    preferredWeek: "",
    preferredWeekday: "",
    sponsorName: "",
    credentialId: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [registeredPatient, setRegisteredPatient] = useState(false);
  const [verification, setVerification] = useState<{
    registrationRole: "patient" | "doctor";
  }>();
  if (verification)
    return <Navigate to="/verify-email" state={verification} replace />;
  if (account)
    return (
      <Navigate
        to={
          account.role === "DOCTOR" && account.reviewStatus === "PENDING"
            ? "/portal/credentials"
            : registeredPatient
              ? "/portal/registration"
              : "/portal"
        }
        replace
      />
    );

  function update(key: keyof typeof details, value: string) {
    setDetails({ ...details, [key]: value });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!role) {
      setError("Choose whether to enrol as a patient or apply as a doctor.");
      return;
    }
    if (role === "patient" && step === 1) {
      setStep(2);
      return;
    }
    const form = new FormData(event.currentTarget);
    const {
      email,
      password,
      firstName,
      lastName,
      otherNames,
      area,
      credentialId,
      preferredWeek,
      preferredWeekday,
      sponsorName,
    } = details;
    setBusy(true);
    try {
      const names = {
        firstName,
        lastName,
        ...(otherNames.trim() ? { otherNames: otherNames.trim() } : {}),
      };
      const base = { email, password, ...names, area };
      if (role === "doctor") {
        const result = readResponse(
          googleProfile
            ? await api.POST("/auth/google/register/doctor", {
                body: { ...names, area, credentialId },
              })
            : await api.POST("/auth/register/doctor", {
                body: { ...base, credentialId },
              }),
        );
        if (result.challenge) setVerification({ registrationRole: role });
        else if (result.account) onAccount(result.account);
      } else {
        const choices = Object.fromEntries(
          consentChoices.map(([key]) => [key, form.get(key) === "yes"]),
        ) as Pick<PatientInput, (typeof consentChoices)[number][0]>;
        const result = readResponse(
          googleProfile
            ? await api.POST("/auth/google/register/patient", {
                body: {
                  ...names,
                  area,
                  preferredWeek: Number(
                    preferredWeek,
                  ) as PatientInput["preferredWeek"],
                  preferredWeekday: Number(preferredWeekday),
                  sponsorName: sponsorName.trim() || undefined,
                  ...choices,
                },
              })
            : await api.POST("/auth/register/patient", {
                body: {
                  ...base,
                  preferredWeek: Number(
                    preferredWeek,
                  ) as PatientInput["preferredWeek"],
                  preferredWeekday: Number(preferredWeekday),
                  sponsorName: sponsorName.trim() || undefined,
                  ...choices,
                },
              }),
        );
        if (result.challenge) setVerification({ registrationRole: role });
        else if (result.account) {
          setRegisteredPatient(true);
          onAccount(result.account);
        }
      }
    } catch (error) {
      setError(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={
        step === 2
          ? "Care permissions"
          : role === "doctor"
            ? "Doctor application"
            : "Create an account"
      }
      subtitle={
        step === 2
          ? "Choose what you agree to. The care team will review your choices during enrolment."
          : role === "doctor"
            ? "Create your account to get started with Fortified Elite Care."
            : "Create your account to get started with Fortified Elite Care."
      }
    >
      <form className="stack" onSubmit={submit}>
        {step === 1 ? (
          <>
            <fieldset className="role-options">
              <legend>Account type</legend>
              <label>
                <input
                  type="radio"
                  name="role"
                  value="patient"
                  required
                  checked={role === "patient"}
                  onChange={() => setRole("patient")}
                />
                <HeartPulse size={20} aria-hidden="true" /> Patient
              </label>
              <label>
                <input
                  type="radio"
                  name="role"
                  value="doctor"
                  required
                  checked={role === "doctor"}
                  onChange={() => setRole("doctor")}
                />
                <Stethoscope size={20} aria-hidden="true" /> Doctor
              </label>
            </fieldset>
            {role && (
              <>
                {googleProfile && (
                  <p className="muted">
                    Google account: {googleProfile.name}. Check your name
                    details below.
                  </p>
                )}
                <label>
                  First name
                  <input
                    value={details.firstName}
                    onChange={(event) =>
                      update("firstName", event.target.value)
                    }
                    required
                    maxLength={80}
                    autoComplete="given-name"
                  />
                </label>
                <label>
                  Surname (last name)
                  <input
                    value={details.lastName}
                    onChange={(event) => update("lastName", event.target.value)}
                    required
                    maxLength={80}
                    autoComplete="family-name"
                  />
                </label>
                <label>
                  Other names <small>(optional)</small>
                  <input
                    value={details.otherNames}
                    onChange={(event) =>
                      update("otherNames", event.target.value)
                    }
                    maxLength={100}
                    autoComplete="additional-name"
                  />
                </label>
                <label>
                  Email address
                  <input
                    type="email"
                    autoComplete="username"
                    value={details.email}
                    onChange={(event) => update("email", event.target.value)}
                    required
                    maxLength={254}
                    readOnly={Boolean(googleProfile)}
                  />
                </label>
                {!googleProfile && (
                  <label>
                    Password
                    <PasswordInput
                      autoComplete="new-password"
                      value={details.password}
                      onChange={(event) =>
                        update("password", event.target.value)
                      }
                      minLength={12}
                      maxLength={128}
                      required
                    />
                    <small>Use at least 12 characters.</small>
                  </label>
                )}
                <label>
                  {role === "doctor"
                    ? "Area you cover for home visits"
                    : "Area where you live"}
                  <input
                    value={details.area}
                    onChange={(event) => update("area", event.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </label>
                {role === "doctor" ? (
                  <label>
                    MDCN Folio Number
                    <input
                      value={details.credentialId}
                      onChange={(event) =>
                        update("credentialId", event.target.value)
                      }
                      required
                      minLength={3}
                      maxLength={80}
                    />
                  </label>
                ) : (
                  <>
                    <MonthlyPatternField
                      week={details.preferredWeek}
                      weekday={details.preferredWeekday}
                      onWeek={(value) => update("preferredWeek", value)}
                      onWeekday={(value) => update("preferredWeekday", value)}
                    />
                    <label>
                      Sponsor name <small>(optional)</small>
                      <input
                        value={details.sponsorName}
                        onChange={(event) =>
                          update("sponsorName", event.target.value)
                        }
                        minLength={2}
                        maxLength={100}
                      />
                    </label>
                  </>
                )}
              </>
            )}
          </>
        ) : (
          <div className="consent-list">
            <p className="muted">
              These are care choices. You can review them or name contacts for
              sharing from your portal. Sponsor contact details do not grant
              access.
            </p>
            {consentChoices.map(([key, title]) => (
              <fieldset key={key}>
                <legend>{title}</legend>
                <label>
                  <input type="radio" name={key} value="yes" required /> Yes
                </label>
                <label>
                  <input type="radio" name={key} value="no" required /> No
                </label>
              </fieldset>
            ))}
          </div>
        )}
        <ErrorMessage>{error}</ErrorMessage>
        <div className="actions">
          {step === 2 && (
            <button
              type="button"
              className="button outline"
              onClick={() => {
                setError("");
                setStep(1);
              }}
              disabled={busy}
            >
              <ArrowLeft size={17} aria-hidden="true" /> Back
            </button>
          )}
          <button className="button primary" disabled={busy}>
            {busy
              ? "Creating account…"
              : role === "patient" && step === 1
                ? "Continue to care permissions"
                : role === "doctor"
                  ? googleProfile
                    ? "Continue registration"
                    : "Verify email and continue"
                  : "Submit application"}{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </form>
      <p className="form-footer">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

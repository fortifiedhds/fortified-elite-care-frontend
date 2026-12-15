import { FileText, Heart, ShieldCheck } from "lucide-react";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import type { Account } from "../../../shared/api/client";
import { api, readResponse } from "../../../shared/api/client";
import { Empty } from "../../../shared/ui/Feedback";
import { DraftWizard } from "../components/DraftWizard";
import { Loading } from "../components/FormFields";
import { useDefinition, useLoad } from "../hooks/useFormResource";

export function PatientForm({
  kind,
  account,
}: {
  kind: "REGISTRATION" | "BASELINE_SELF";
  account: Account;
}) {
  const definition = useDefinition(kind);
  const record = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.GET("/patients/forms/{kind}", {
            params: { path: { kind } },
            signal,
          }),
        ),
      [kind],
    ),
  );
  if (kind === "BASELINE_SELF" && account.reviewStatus !== "APPROVED")
    return (
      <div className="panel">
        <Empty title="Your enrolment is awaiting review">
          Once approved, you can complete this assessment or ask your doctor to
          help during your first visit.
        </Empty>
      </div>
    );
  if (!definition.data || !record.data)
    return (
      <Loading
        error={definition.error || record.error}
        retry={() => {
          definition.reload();
          record.reload();
        }}
      />
    );
  const initial =
    kind === "REGISTRATION" && record.data.revision === 0
      ? {
          ...record.data,
          answers: {
            "email-address": account.email,
            ...(account.firstName ? { "first-name": account.firstName } : {}),
            ...(account.lastName ? { surname: account.lastName } : {}),
            ...(account.otherNames
              ? { "middle-name": account.otherNames }
              : {}),
            ...record.data.answers,
          },
        }
      : record.data;
  return (
    <DraftWizard
      definition={definition.data}
      initial={initial}
      onSave={async (body) =>
        readResponse(
          await api.PATCH("/patients/forms/{kind}", {
            params: { path: { kind } },
            body,
          }),
        )
      }
      exit="/portal"
      afterSubmit={
        kind === "REGISTRATION"
          ? { to: "/portal/payments", label: "Continue to payment" }
          : undefined
      }
      description={
        kind === "REGISTRATION"
          ? "You can pause and come back. Sponsorship and report preferences do not grant anyone access."
          : "Tell your doctor how you are doing. Your doctor records home observations and clinical findings separately."
      }
      submitLabel={
        kind === "REGISTRATION"
          ? "Complete enrolment"
          : "Share with your care team"
      }
      aside={
        kind === "REGISTRATION" ? (
          <p className="muted">
            Complete all applicable fields before submitting. You can save a
            partial draft at any time. Care permissions are recorded separately.
          </p>
        ) : (
          <Link to="/contact">Ask for help</Link>
        )
      }
    />
  );
}

export function PatientFormsPanel() {
  return (
    <div className="three-columns">
      {[
        {
          path: "registration",
          label: "Registration",
          detail: "Complete your enrolment details.",
          Icon: FileText,
        },
        {
          path: "baseline",
          label: "Baseline assessment",
          detail: "Tell your doctor how you’re doing.",
          Icon: Heart,
        },
        {
          path: "consent",
          label: "Care permissions",
          detail: "Review and update your choices.",
          Icon: ShieldCheck,
        },
      ].map(({ path, label, detail, Icon }) => (
        <article className="panel" key={path}>
          <span className="icon-box">
            <Icon size={20} aria-hidden="true" />
          </span>
          <h3>{label}</h3>
          <p className="muted">{detail}</p>
          <Link to={"/portal/" + path} className="button outline small">
            Open form
          </Link>
        </article>
      ))}
    </div>
  );
}

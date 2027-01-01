import { DoctorResources } from "../doctor-documents/DoctorResources";
import { ArrowRight, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import type { Account } from "../../shared/api/client";

export function CareDocuments({ account }: { account: Account }) {
  const patient = account.role === "PATIENT";
  const approved = account.reviewStatus === "APPROVED";
  const records = patient
    ? [
        {
          title: "Client registration",
          detail: "Complete or review your registration in the enrolment form.",
          path: "registration",
        },
        {
          title: "Baseline health assessment",
          detail:
            "Complete your self-report. Your assigned clinician records their assessment separately.",
          path: "baseline",
          restricted: !approved,
        },
        {
          title: "Care permissions",
          detail:
            "Review or update your recorded consent choices and authorised contacts.",
          path: "consent",
        },
        {
          title: "Service agreement",
          detail:
            "Read, complete and sign the agreement, then upload the full copy or the completed and signed pages.",
          path: "agreement",
        },
        {
          title: "Released visit summaries",
          detail: "Read summaries approved for release by the care team.",
          path: "summaries",
        },
      ]
    : [
        {
          title: "Registration and supporting documents",
          detail:
            "Complete the medical officer form and upload or view your required supporting documents.",
          path: "credentials",
        },
        {
          title: "Consultation notes and assessments",
          detail:
            "Open an assigned visit to complete, save and sign its digital consultation note or baseline assessment.",
          path: "assigned",
          restricted: !approved,
        },
      ];
  return (
    <section className="panel stack">
      <h2>{patient ? "Your care records" : "Clinical forms and resources"}</h2>
      <p>
        {patient
          ? "Complete your registration and care forms in the portal. Download your service agreement separately, complete and sign it, then return your signed copy."
          : "Complete consultation notes directly in your assigned visits. Signed notes support addenda for later corrections."}
      </p>
      {!patient && approved && <DoctorResources />}
      <div className="stack">
        {records.map((record) => (
          <article className="record stack" key={record.path}>
            <h3>
              <FileText size={18} aria-hidden="true" /> {record.title}
            </h3>
            <p className="muted">{record.detail}</p>
            {record.restricted ? (
              <p className="muted">
                Available after your enrolment is approved.
              </p>
            ) : (
              <Link
                className="button outline small"
                to={"/portal/" + record.path}
              >
                Open {record.title.toLowerCase()}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

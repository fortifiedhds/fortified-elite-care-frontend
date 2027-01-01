import {
  BadgeCheck,
  ClipboardList,
  MailCheck,
  PenLine,
  ShieldCheck,
} from "lucide-react";
import { Start } from "./PublicContent";

const documents = [
  "University Medical Certificate",
  "MDCN Certificate of Registration",
  "Current practising licence",
  "Government-issued ID",
  "Curriculum vitae (CV)",
  "Professional indemnity certificate",
  "Passport photograph",
];

const milestones = [
  {
    icon: MailCheck,
    title: "Create your account",
    detail:
      "Sign up as a doctor and verify your email with the code we send. Your application will be ready for you in My application.",
  },
  {
    icon: ClipboardList,
    title: "Tell us about your practice",
    detail:
      "Complete your medical officer registration, including your MDCN Folio Number, professional background, visit locations and bank details. Upload your supporting documents.",
  },
  {
    icon: BadgeCheck,
    title: "Hear from our team",
    detail:
      "Our team reviews your registration and credentials and keeps you updated by email. Once approved, you can take the next step in your doctor portal.",
  },
  {
    icon: PenLine,
    title: "Read, sign and get ready",
    detail:
      "Open Documents for your welcome pack, practice manual and Medical Officer Service Agreement. Complete and sign the required documents, then upload either the filled and signed pages or each whole signed document.",
  },
];

export function DoctorOnboardingJourney() {
  return (
    <section className="doctor-journey" aria-labelledby="doctor-journey-title">
      <div className="doctor-journey-intro">
        {/* <p className="eyebrow">JOINING THE FEC TEAM</p> */}
        <h2 id="doctor-journey-title">Before your first visit</h2>
        <p>
          A clear path from your first application to caring for your first FEC
          client.
        </p>
      </div>
      <ol
        className="doctor-journey-list"
        aria-label="Doctor onboarding steps"
        role="list"
      >
        {milestones.map(({ icon: Icon, title, detail }, index) => (
          <li key={title}>
            <div className="doctor-journey-marker" aria-hidden="true">
              <Icon size={22} />
              <span>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <div className="doctor-journey-copy">
              <h3>{title}</h3>
              <p>{detail}</p>
              {index === 1 && (
                <details className="doctor-journey-documents">
                  <summary>{documents.length} documents to prepare</summary>
                  <ul>
                    {documents.map((document) => (
                      <li key={document}>{document}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="doctor-journey-footer">
        <p>
          {/* <ShieldCheck size={22} aria-hidden="true" /> */}
          <span>
            Once your application is approved and your required signed documents
            are received, you can request visits. The care team confirms each
            assignment.
          </span>
        </p>
        <Start role="doctor" label="Start your application" />
      </div>
    </section>
  );
}

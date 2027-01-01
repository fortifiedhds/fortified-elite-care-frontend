import { Link } from "react-router-dom";
import { PatientAgreements } from "./PatientAgreements";
export function ServiceAgreement() {
  return (
    <div className="stack">
      <PatientAgreements />
      <Link to="/portal/consent" className="text-link">
        Review care permissions
      </Link>
    </div>
  );
}

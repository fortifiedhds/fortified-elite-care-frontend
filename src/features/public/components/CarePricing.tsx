import {
  CalendarPlus,
  FlaskConical,
  HandHeart,
  Hospital,
  Stethoscope,
} from "lucide-react";
import { Link } from "react-router-dom";
import catalog from "../../billing/package-pricing.json";

const serviceDetails = [
  { title: "Extra doctor visits", icon: CalendarPlus },
  { title: "Specialist consultations", icon: Stethoscope },
  { title: "Nursing and personal support", icon: HandHeart },
  { title: "Tests and investigations", icon: FlaskConical },
  { title: "Hospital referrals", icon: Hospital },
];

export function CarePricing() {
  return (
    <section
      className="additional-care stack"
      aria-labelledby="additional-care-title"
    >
      <div className="section-intro">
        {/* <p className="eyebrow">ADDITIONAL CARE</p> */}
        <h2 id="additional-care-title">Other services we can arrange</h2>
        <p className="muted">
          These services are arranged at an extra cost. Contact our care team to
          discuss your needs, availability and a quote.
        </p>
      </div>
      <ul
        className="additional-care-list"
        aria-label="Additional care services"
      >
        {catalog.additionalServices.map((description, index) => {
          const { title, icon: Icon } = serviceDetails[index];
          return (
            <li key={description}>
              <span className="icon-box" aria-hidden="true">
                <Icon size={24} />
              </span>
              <div className="stack">
                <h3>{title}</h3>
                <p className="muted">{description.trim()}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div>
        <Link to="/contact" className="button outline">
          Ask about additional care
        </Link>
      </div>
    </section>
  );
}

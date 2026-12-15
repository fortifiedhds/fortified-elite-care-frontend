import {
  CalendarPlus,
  FlaskConical,
  HandHeart,
  Hospital,
  Stethoscope,
} from "lucide-react";
import { Link } from "react-router-dom";
import catalog from "../../billing/package-pricing.json";
import { money } from "../../billing/money";

type Coverage = keyof (typeof catalog.packages)[number]["rates"];
type Period = keyof (typeof catalog.packages)[number]["rates"][Coverage];

const serviceDetails = [
  { title: "Extra doctor visits", icon: CalendarPlus },
  { title: "Specialist consultations", icon: Stethoscope },
  { title: "Nursing and personal support", icon: HandHeart },
  { title: "Tests and investigations", icon: FlaskConical },
  { title: "Hospital referrals", icon: Hospital },
];

export function CarePricing() {
  return (
    <>
      <section
        id="pricing"
        className="care-pricing stack"
        aria-labelledby="care-pricing-title"
      >
        <div className="section-intro">
          {/* <p className="eyebrow">PRICING</p> */}
          <h2 id="care-pricing-title">Compare all payment options</h2>
          <p className="muted">
            All prices are in Nigerian naira (NGN). Each amount is the total for
            the selected payment period and number of adults.
          </p>
        </div>
        <p className="pricing-scroll-hint muted">
          Swipe or scroll across each table to see every payment period.
        </p>
        <div className="pricing-groups">
          {catalog.coverage.map((coverage) => (
            <section className="pricing-group" key={coverage.id}>
              <div className="pricing-group-heading">
                <h3>{coverage.label}</h3>
                {coverage.adults === 2 && (
                  <p className="muted">One combined price for both adults.</p>
                )}
              </div>
              <div
                className="pricing-table-scroll"
                role="region"
                aria-label={`${coverage.label} prices`}
                tabIndex={0}
              >
                <table className="pricing-table">
                  <caption className="sr-only">
                    {coverage.label} package prices
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Package</th>
                      {catalog.intervals.map((period) => (
                        <th scope="col" key={period.months}>
                          {period.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {catalog.packages.map((plan) => (
                      <tr key={plan.name}>
                        <th scope="row">{plan.name}</th>
                        {catalog.intervals.map((period) => (
                          <td key={period.months}>
                            {money(
                              plan.rates[coverage.id as Coverage][
                                String(period.months) as Period
                              ],
                              catalog.currency,
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      </section>
      <section
        className="additional-care stack"
        aria-labelledby="additional-care-title"
      >
        <div className="section-intro">
          {/* <p className="eyebrow">ADDITIONAL CARE</p> */}
          <h2 id="additional-care-title">Other services we can arrange</h2>
          <p className="muted">
            These services are arranged at an extra cost. Contact our care team
            to discuss your needs, availability and a quote.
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
    </>
  );
}

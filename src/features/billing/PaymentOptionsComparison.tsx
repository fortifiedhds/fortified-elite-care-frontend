import catalog from "./package-pricing.json";
import { money } from "./money";

type Coverage = keyof (typeof catalog.packages)[number]["rates"];
type Period = keyof (typeof catalog.packages)[number]["rates"][Coverage];

/** Full package price breakdown by adult coverage and billing interval for the patient payments view. */
export function PaymentOptionsComparison() {
  return (
    <section
      id="pricing"
      className="care-pricing stack"
      aria-labelledby="care-pricing-title"
    >
      <div className="section-intro">
        <h2 id="care-pricing-title">Package prices by payment period</h2>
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
  );
}

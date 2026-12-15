import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import catalog from "./package-pricing.json";
import { money } from "./money";
import { MobileCardStack } from "../../shared/ui/MobileCardStack";
export const packages = catalog.packages.map((plan) => ({
  ...plan,
  items: plan.features,
}));
export function PackageCards({
  mobileStack = false,
  learnMore = false,
}: {
  mobileStack?: boolean;
  learnMore?: boolean;
}) {
  return (
    <div className="stack">
      <MobileCardStack enabled={mobileStack} className="package-grid">
        {packages.map(({ name, subtitle, items, rates }, i) => (
          <article
            className={
              "package" + (name === "Platinum" ? " package-featured" : "")
            }
            key={name}
          >
            <p className="eyebrow">CARE PACKAGE 0{i + 1}</p>
            <h3>{name}</h3>
            <p>{subtitle}</p>
            <p className="package-rates">
              <span>
                <strong>{money(rates.ONE_ADULT["1"])} / month</strong> · one
                adult
              </span>
              <span>
                <strong>{money(rates.ONE_ADULT["12"])} / year</strong> · one
                adult
              </span>
            </p>
            <ul>
              {items.map((item) => (
                <li key={item}>
                  <Check size={17} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              className={"button " + (i === 1 ? "accent" : "outline")}
              to="/register"
            >
              Choose {name}
            </Link>
          </article>
        ))}
      </MobileCardStack>
      <p className="muted">
        Discounted quarterly, six-month and annual payment options are
        available, including plans for two adults at the same or separate
        locations. Extra visits, specialist care, nurses, carers, additional
        tests and hospital services are charged separately.{" "}
        {learnMore && (
          <Link to="/services" className="text-link">
            Learn more <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </p>
    </div>
  );
}

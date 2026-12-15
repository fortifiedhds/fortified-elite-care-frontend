import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { PublicPage } from "../../src/features/public/PublicPage";
import { PaymentOptionsComparison } from "../../src/features/billing/PaymentOptionsComparison";
import { view } from "../fixtures";

it("publishes all 24 approved prices with their payment periods and adult coverage on the patient payments view", () => {
  view(<PaymentOptionsComparison />, "/portal/payments");
  const rates = [
    {
      coverage: "One adult",
      Silver: ["85,000.00", "242,250.00", "459,000.00", "816,000.00"],
      Platinum: ["130,000.00", "370,500.00", "702,000.00", "1,248,000.00"],
    },
    {
      coverage: "Two adults in the same location",
      Silver: ["161,500.00", "448,163.00", "826,200.00", "1,428,000.00"],
      Platinum: ["247,000.00", "685,425.00", "1,263,600.00", "2,184,000.00"],
    },
    {
      coverage: "Two adults in separate locations",
      Silver: ["165,750.00", "460,275.00", "849,150.00", "1,468,800.00"],
      Platinum: ["253,500.00", "703,950.00", "1,298,700.00", "2,246,400.00"],
    },
  ];
  expect(screen.getAllByRole("table")).toHaveLength(3);
  for (const { coverage, Silver, Platinum } of rates) {
    const table = screen.getByRole("table", {
      name: `${coverage} package prices`,
    });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Package", "Monthly", "Quarterly", "Six monthly", "Yearly"]);
    const rows = within(table).getAllByRole("row").slice(1);
    for (const [index, prices] of [Silver, Platinum].entries()) {
      expect(within(rows[index]).getByRole("rowheader").textContent).toBe(
        index === 0 ? "Silver" : "Platinum",
      );
      expect(
        within(rows[index])
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(prices.map((price) => `₦${price}`));
    }
    expect(
      screen.getByRole("region", { name: `${coverage} prices` }).tabIndex,
    ).toBe(0);
  }
  expect(screen.getByText(/Each amount is the total for/)).toBeTruthy();
  expect(
    screen.getAllByText("One combined price for both adults."),
  ).toHaveLength(2);
});

it("lists all five additional services separately with a quote enquiry instead of invented fees", () => {
  view(<PublicPage page="services" signedIn={false} />, "/services");
  const section = screen.getByRole("region", {
    name: "Other services we can arrange",
  });
  const services = within(section).getByRole("list", {
    name: "Additional care services",
  });
  expect(within(services).getAllByRole("listitem")).toHaveLength(5);
  for (const text of [
    /Additional doctor visits outside the scheduled monthly consultation/,
    /Specialist\/Consultant home visit and assessment/,
    /Arrangement of nurses and carers to provide nursing care and personal support at home/,
    /Liaison with laboratory and diagnostic centres to arrange additional blood tests, imaging and other investigations as required/,
    /Liaison with hospitals for easy referrals and In-hospital consultation/,
  ])
    expect(within(services).getByText(text)).toBeTruthy();
  expect(within(section).getByText(/arranged at an extra cost/)).toBeTruthy();
  expect(
    within(section)
      .getByRole("link", { name: "Ask about additional care" })
      .getAttribute("href"),
  ).toBe("/contact");
  expect(screen.queryAllByRole("table")).toHaveLength(0);
  expect(screen.getByText(/₦85,000\.00 \/ month/)).toBeTruthy();
  expect(screen.getByText(/₦816,000\.00 \/ year/)).toBeTruthy();
  expect(screen.getByText(/₦130,000\.00 \/ month/)).toBeTruthy();
  expect(screen.getByText(/₦1,248,000\.00 \/ year/)).toBeTruthy();
});

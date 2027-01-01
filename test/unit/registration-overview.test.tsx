import { screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { RegistrationReview } from "../../src/features/care-forms/admin/RegistrationReview";
import { api } from "../../src/shared/api/client";
import { ok, fail, reply, view } from "../fixtures";

function open(payment?: object, approvalStatus = "PENDING") {
  reply("GET", {
    "/forms/{kind}/definition": ok({ version: "v1", sections: [] }),
    "/admin/registrations/{id}": ok({
      version: "v1",
      revision: 1,
      answers: {},
      clientNumber: "FEC-100001",
      approvalStatus,
      payment,
    }),
  });
  view(<RegistrationReview id="patient" />);
}
it("shows no invented package or payment for an incomplete unpaid enrolment", async () => {
  open();
  await screen.findByRole("heading", { name: "Account overview" });
  expect(screen.getByText("Not selected")).toBeTruthy();
  expect(screen.getByText("No payment recorded")).toBeTruthy();
  expect(screen.getByText("Awaiting approval")).toBeTruthy();
  expect(screen.queryByText("Silver")).toBeNull();
  expect(api.PATCH).not.toHaveBeenCalled();
});
it.each([
  [
    "TRANSFER_PENDING",
    "2000-01-01T00:00:00Z",
    "Awaiting transfer confirmation",
  ],
  ["DUE", "2000-01-01T00:00:00Z", "Payment due"],
  ["DUE", "2099-01-01T00:00:00Z", "Upcoming payment"],
])("shows %s invoices honestly", async (status, dueAt, label) => {
  open({
    package: "Platinum",
    status,
    amount: 11500000,
    currency: "NGN",
    interval: 1,
    invoiceNumber: "TEST",
    currentCoverage: false,
    dueAt,
  });
  await screen.findByText(label);
  expect(screen.getByText("₦115,000.00")).toBeTruthy();
  expect(screen.queryByText("Paid")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
});
it("formats the next invoice in Lagos time and excludes the next period's first day from coverage", async () => {
  open(
    {
      package: "Silver",
      status: "PAID",
      amount: 8500000,
      currency: "NGN",
      interval: 1,
      invoiceNumber: "TEST",
      dueAt: "2027-01-14T23:00:00Z",
      currentCoverage: true,
      coverageStart: "2027-01-15",
      coverageEnd: "2027-02-15",
      nextPaymentDueAt: "2027-02-14T23:00:00Z",
    },
    "APPROVED",
  );
  await screen.findByText("Paid");
  expect(screen.getByText("15 Jan 2027 – 14 Feb 2027")).toBeTruthy();
  expect(screen.getByText("15 Feb 2027")).toBeTruthy();
  expect(screen.getByText("Approved")).toBeTruthy();
});
it("shows a load error instead of asserting that a failed registration lookup is unpaid", async () => {
  reply("GET", {
    "/forms/{kind}/definition": ok({ version: "v1", sections: [] }),
    "/admin/registrations/{id}": fail(503, "Please try again shortly."),
  });
  view(<RegistrationReview id="patient" />);
  expect((await screen.findByRole("alert")).textContent).toContain(
    "We couldn’t complete your request. Please try again shortly.",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(
    screen.queryByRole("heading", { name: "Account overview" }),
  ).toBeNull();
  expect(screen.queryByText("No payment recorded")).toBeNull();
});

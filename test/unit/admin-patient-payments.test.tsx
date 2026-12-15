import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { Billing } from "../../src/features/billing/Billing";
import { api, apiBase } from "../../src/shared/api/client";
import { adminConsolePath } from "../../src/shared/lib/admin";
import { fail, ok, reply, view } from "../fixtures";

const invoice = {
  id: "invoice",
  userId: "patient",
  package: "Silver",
  number: "FEC-INV-TEST",
  amount: 8500000,
  currency: "NGN",
  status: "DUE",
  interval: 1,
  dueAt: "2099-06-15",
  coverageStart: "2099-06-15",
  coverageEnd: "2099-07-15",
};
const history = {
  patient: { id: "patient", name: "Ada Okafor", email: "ada@example.test" },
  invoices: [invoice],
  registrationComplete: true,
  viewerId: "admin",
  bank: {},
  prices: [],
  rateCard: {},
  paystackReady: true,
  bankReady: true,
};

it("shows patient payment information without package, price, invoice-creation or checkout controls", async () => {
  reply("GET", {
    "/admin/patients/{id}/billing": ok({
      ...history,
      invoices: [
        invoice,
        {
          ...invoice,
          id: "paid",
          number: "FEC-INV-PAID",
          status: "PAID",
          method: "PAYSTACK",
          receiptNumber: "FEC-RCT-PAID",
          paidAt: "2099-06-15",
        },
      ],
    }),
  });
  view(
    <Billing patientId="patient" />,
    adminConsolePath + "/enrolments/patient/payments",
  );
  await screen.findByRole("heading", { name: "Ada Okafor" });
  expect(screen.getByText("ada@example.test")).toBeTruthy();
  expect(screen.getByText("FEC-INV-TEST")).toBeTruthy();
  expect(screen.getByText("FEC-RCT-PAID")).toBeTruthy();
  expect(screen.getAllByText("₦85,000.00")).toHaveLength(2);
  expect(screen.getAllByText("Silver")).toHaveLength(2);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(
    screen.queryByRole("button", {
      name: /Issue invoice|Continue to payment|Pay ₦/,
    }),
  ).toBeNull();
  const receipt = screen.getByRole("link", { name: "Open receipt PDF" });
  expect(receipt.getAttribute("href")).toBe(
    apiBase + "/billing/invoices/paid/pdf",
  );
  expect(receipt.getAttribute("target")).toBe("_blank");
  expect(api.POST).not.toHaveBeenCalled();
  expect(
    screen
      .getByRole("link", { name: "Back to enrolments" })
      .getAttribute("href"),
  ).toBe(adminConsolePath + "/enrolments");
});

it("does not invent a package or invoice when the patient has not paid or chosen one", async () => {
  reply("GET", {
    "/admin/patients/{id}/billing": ok({
      ...history,
      registrationComplete: false,
      invoices: [],
    }),
  });
  view(<Billing patientId="patient" />);
  await screen.findByText(
    "No invoices or payments have been recorded for this patient yet.",
  );
  expect(screen.queryByText("Silver")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
});

it("allows only confirmation of an existing declared transfer and never submits a price or plan", async () => {
  let current = {
    ...history,
    invoices: [
      {
        ...invoice,
        status: "TRANSFER_PENDING",
        method: "BANK_TRANSFER",
        transferNote: "Sender Ada / TX123",
      },
    ],
  };
  reply("GET", { "/admin/patients/{id}/billing": () => ok(current) });
  const post = reply("POST", {
    "/admin/invoices/{id}/confirm-transfer": () => {
      current = {
        ...current,
        invoices: [{ ...current.invoices[0], status: "PAID" }],
      };
      return ok({ ...invoice, status: "PAID" });
    },
  });
  view(<Billing patientId="patient" />);
  const user = userEvent.setup();
  await user.click(await screen.findByText("Review bank transfer"));
  expect(screen.getByText(/Sender Ada \/ TX123/)).toBeTruthy();
  expect(screen.queryByRole("combobox")).toBeNull();
  await user.type(
    screen.getByLabelText("Reconciliation reference"),
    "BANK-REF-123",
  );
  await user.click(
    screen.getByRole("checkbox", { name: /confirmed the full amount/ }),
  );
  await user.click(
    screen.getByRole("button", { name: "Confirm received payment" }),
  );
  await screen.findByText(/Bank transfer confirmed. The receipt is ready/);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith("/admin/invoices/{id}/confirm-transfer", {
    params: { path: { id: "invoice" } },
    body: { note: "BANK-REF-123" },
  });
  await waitFor(() =>
    expect(screen.queryByText("Review bank transfer")).toBeNull(),
  );
  expect(screen.getByRole("link", { name: "Open receipt PDF" })).toBeTruthy();
});

it("keeps an unsuccessful transfer confirmation pending and displays the safe server message", async () => {
  reply("GET", {
    "/admin/patients/{id}/billing": ok({
      ...history,
      invoices: [{ ...invoice, status: "TRANSFER_PENDING" }],
    }),
  });
  reply("POST", {
    "/admin/invoices/{id}/confirm-transfer": fail(
      409,
      "This transfer has already been reviewed. Refresh the page.",
    ),
  });
  view(<Billing patientId="patient" />);
  const user = userEvent.setup();
  await user.click(await screen.findByText("Review bank transfer"));
  await user.type(
    screen.getByLabelText("Reconciliation reference"),
    "BANK-REF-456",
  );
  await user.click(
    screen.getByRole("checkbox", { name: /confirmed the full amount/ }),
  );
  await user.click(
    screen.getByRole("button", { name: "Confirm received payment" }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "already been reviewed",
  );
  expect(screen.getByText("Transfer awaiting confirmation")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Open receipt PDF" })).toBeNull();
});

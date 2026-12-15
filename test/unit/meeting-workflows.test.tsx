import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Billing } from "../../src/features/billing/Billing";
import { PaymentReturn } from "../../src/features/billing/PaymentReturn";
import type { Definition } from "../../src/features/care-forms/types";
import { DraftWizard } from "../../src/features/care-forms/components/DraftWizard";
import { Enrolments } from "../../src/features/portal/admin/Enrolments";
import { Rescheduling } from "../../src/features/scheduling/Rescheduling";
import { DoctorResources } from "../../src/features/doctor-documents/DoctorResources";
import {
  weekdayVisitDate,
  patternLabel,
} from "../../src/shared/lib/monthly-schedule";
import { api, apiBase } from "../../src/shared/api/client";
import { App } from "../../src/app/App";
import { authReturnPath } from "../../src/shared/lib/auth-return";
import { isAppRoute, adminConsolePath } from "../../src/shared/lib/routes";
import type { components } from "../../src/shared/api/schema";
import {
  admin,
  dashboard,
  ok,
  patient,
  reply,
  runAction,
  view,
} from "../fixtures";

const invoice: components["schemas"]["InvoiceView"] = {
  id: "invoice",
  number: "FEC-INV-TEST",
  userId: patient.id,
  package: "Silver",
  amount: 250000,
  currency: "NGN",
  status: "DUE",
  dueAt: "2026-01-01T00:00:00Z",
};
const billing = {
  prices: [{ name: "Silver", amount: 250000, currency: "NGN" }],
  bank: {
    bankName: "Test bank",
    accountName: "FEC Test Account",
    accountNumber: "1234567890",
  },
  bankReady: true,
  paystackReady: true,
  registrationComplete: true,
  invoices: [invoice],
};

describe("meeting requirements", () => {
  it("registers payment deep links and preserves only a validated Paystack reference through sign-in", () => {
    const reference = "FEC-12345678-1234-4234-8234-123456789abc";
    expect(isAppRoute("/portal/payments/return", "dashboard")).toBe(true);
    expect(
      isAppRoute(adminConsolePath + "/enrolments/patient/payments", "admin"),
    ).toBe(true);
    expect(
      authReturnPath("/portal/payments/return?reference=" + reference, false),
    ).toBe("/portal/payments/return?reference=" + reference);
    for (const value of [
      "/portal/payments/return?reference=forged",
      "/portal/payments/return?reference=" +
        reference +
        "&redirect=https://evil.test",
      "//evil.test/portal/payments/return?reference=" + reference,
    ])
      expect(authReturnPath(value, false)).toBeUndefined();
  });
  it("the complete app renders a signed-in payment callback rather than a 404", async () => {
    reply("GET", {
      "/auth/me": ok(patient),
      "/dashboard": ok(dashboard(patient)),
    });
    reply("POST", {
      "/billing/paystack/verify": ok({
        ...invoice,
        status: "PAID",
        receiptNumber: "FEC-RCT-TEST",
      }),
    });
    view(
      <App />,
      "/portal/payments/return?reference=FEC-12345678-1234-4234-8234-123456789abc",
    );
    await screen.findByRole(
      "heading",
      { name: "Thank you. Your payment is confirmed." },
      { timeout: 5000 },
    );
    expect(screen.queryByText("Page not found")).toBeNull();
  });
  it("previews ordinal weekdays accurately across month boundaries", () => {
    expect(weekdayVisitDate("2026-12", 2, 5)).toBe("2026-12-11");
    expect(weekdayVisitDate("2027-01", 3, 5)).toBe("2027-01-15");
    expect(weekdayVisitDate("2027-02", 3, 5)).toBe("2027-02-19");
    expect(weekdayVisitDate("2028-02", -1, 2)).toBe("2028-02-29");
    expect(patternLabel(3, 5)).toBe("Every third Friday");
    expect(weekdayVisitDate("2026-12", 5, 5)).toBeUndefined();
  });
  it("requires applicable inputs but allows saving a partial draft and clears hidden caregiver data", async () => {
    const definition: Definition = {
      version: "test",
      sections: [
        {
          title: "Home",
          description: "Contacts",
          fields: [
            {
              id: "caregiver",
              label: "Do you have a caregiver?",
              type: "select",
              options: ["Yes", "No"],
              required: true,
            },
            {
              id: "caregiver-name",
              label: "Caregiver name",
              type: "text",
              required: true,
              dependsOn: "caregiver",
              showWhen: ["Yes"],
            },
            {
              id: "next-kin",
              label: "Next of kin",
              type: "text",
              required: true,
            },
          ],
        },
      ],
    };
    const onSave = vi.fn(async (body) => ({ ...body, revision: 2 }));
    view(
      <DraftWizard
        definition={definition}
        initial={{
          version: "test",
          revision: 1,
          answers: { caregiver: "Yes", "caregiver-name": "Old caregiver" },
        }}
        onSave={onSave}
        exit="/portal"
        description="Enrolment"
        submitLabel="Complete enrolment"
      />,
    );
    expect(
      (screen.getByLabelText("Caregiver name") as HTMLInputElement).required,
    ).toBe(true);
    await userEvent
      .setup()
      .selectOptions(screen.getByLabelText("Do you have a caregiver?"), "No");
    expect(screen.queryByLabelText("Caregiver name")).toBeNull();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Save and exit" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ submit: false, answers: { caregiver: "No" } }),
    );
  });
  it("returns to an incomplete earlier section instead of submitting skipped required fields", async () => {
    const definition: Definition = {
      version: "test",
      sections: [
        {
          title: "First",
          description: "First",
          fields: [
            {
              id: "name",
              label: "Required name",
              type: "text",
              required: true,
            },
          ],
        },
        { title: "Last", description: "Last", fields: [] },
      ],
    };
    const onSave = vi.fn();
    view(
      <DraftWizard
        definition={definition}
        initial={{ version: "test", revision: 0, answers: {} }}
        onSave={onSave}
        exit="/portal"
        description="Enrolment"
        submitLabel="Complete enrolment"
      />,
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "2. Last" }));
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Complete enrolment" }));
    expect(screen.getByLabelText("Required name")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("required fields");
  });
  it("shows full identity, contact and payment status and blocks unpaid approval", async () => {
    const items = [
      {
        id: "unpaid",
        name: "Ada Complete Family Name",
        email: "ada@example.test",
        phone: "+2348012345678",
        role: "PATIENT" as const,
        area: "Central",
        reviewStatus: "PENDING" as const,
        registrationSubmitted: true,
        paid: false,
      },
    ];
    const get = reply("GET", {
      "/admin/enrolments": ok({ items, page: 1, pageSize: 25, total: 51 }),
    });
    view(<Enrolments data={dashboard(admin)} act={runAction} busy={false} />);
    await screen.findByRole("heading", { name: "Ada Complete Family Name" });
    expect(
      screen
        .getByRole("link", { name: "ada@example.test" })
        .getAttribute("href"),
    ).toBe("mailto:ada@example.test");
    expect(screen.getByRole("link", { name: "+2348012345678" })).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: "Approve Ada Complete Family Name",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/admin/enrolments",
        expect.objectContaining({
          params: { query: expect.objectContaining({ page: 2 }) },
        }),
      ),
    );
  });
  it("offers exactly Paystack and bank transfer and never treats a transfer declaration as paid", async () => {
    let state = billing;
    reply("GET", { "/billing": () => ok(state) });
    const post = reply("POST", {
      "/billing/invoices/{id}/transfer": () => {
        state = {
          ...billing,
          invoices: [{ ...invoice, status: "TRANSFER_PENDING" }],
        };
        return ok(true, 201);
      },
    });
    view(<Billing />);
    await screen.findByRole("heading", { name: "Pay with Paystack" });
    expect(
      screen.getByRole("heading", { name: "Direct bank transfer" }),
    ).toBeTruthy();
    expect(screen.queryByText(/^Cash$/i)).toBeNull();
    expect(screen.getByText("1234567890")).toBeTruthy();
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText("Sender name and transaction reference"),
      "Ada / bank-ref-123",
    );
    await user.click(
      screen.getByRole("button", { name: "I’ve made the transfer" }),
    );
    await screen.findByText("Transfer awaiting confirmation");
    expect(post).toHaveBeenCalledWith("/billing/invoices/{id}/transfer", {
      params: { path: { id: invoice.id } },
      body: { note: "Ada / bank-ref-123" },
    });
    expect(screen.queryByText("Payment confirmed — thank you")).toBeNull();
  });
  it("blocks payment until enrolment and configured prices are ready", async () => {
    reply("GET", {
      "/billing": ok({
        ...billing,
        registrationComplete: false,
        prices: [{ name: "Silver", currency: "NGN" }],
        invoices: [],
      }),
    });
    view(<Billing />);
    await screen.findByRole("heading", {
      name: "Your care, your payment options",
    });
    expect(
      (
        screen.getByRole("button", {
          name: "Continue to payment",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      screen.getByRole("link", { name: "Continue enrolment" }),
    ).toBeTruthy();
    expect(api.POST).not.toHaveBeenCalled();
  });
  it("Paystack return shows success only after the server confirms payment", async () => {
    const post = reply("POST", {
      "/billing/paystack/verify": ok({
        ...invoice,
        status: "PAID",
        receiptNumber: "FEC-RCT-TEST",
      }),
    });
    view(<PaymentReturn />, "/portal/payments/return?reference=FEC-reference");
    await screen.findByRole(
      "heading",
      { name: "Thank you. Your payment is confirmed." },
      { timeout: 5000 },
    );
    expect(post).toHaveBeenCalledWith(
      "/billing/paystack/verify",
      expect.objectContaining({ body: { reference: "FEC-reference" } }),
    );
    expect(
      screen.getByRole("link", { name: "View your receipt" }),
    ).toBeTruthy();
  });
  it("a pending Paystack verification cannot display a successful receipt", async () => {
    reply("POST", { "/billing/paystack/verify": ok(invoice) });
    view(<PaymentReturn />, "/portal/payments/return?reference=FEC-reference");
    await screen.findByRole("heading", {
      name: "Your payment is still processing.",
    });
    expect(
      screen.queryByRole("link", { name: "View your receipt" }),
    ).toBeNull();
  });
  it("links to authorised PDF invoices and confirmed receipts while escaping package text", async () => {
    reply("GET", {
      "/billing": ok({
        ...billing,
        invoices: [
          invoice,
          {
            ...invoice,
            id: "paid-invoice",
            status: "PAID",
            package: "<script>alert(1)</script>",
            receiptNumber: "FEC-RCT-TEST",
            paidAt: "2026-12-02",
          },
        ],
      }),
    });
    view(<Billing />);
    const unpaid = await screen.findByRole("link", {
      name: "Open invoice PDF",
    });
    expect(unpaid.getAttribute("href")).toBe(
      apiBase + "/billing/invoices/invoice/pdf",
    );
    expect(unpaid.getAttribute("target")).toBe("_blank");
    expect(unpaid.getAttribute("rel")).toBe("noopener noreferrer");
    expect(
      screen
        .getByRole("link", { name: "Open receipt PDF" })
        .getAttribute("href"),
    ).toBe(apiBase + "/billing/invoices/paid-invoice/pdf");
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByText(/<script>alert/)).toBeTruthy();
  });
  it("patients request a new date while the current appointment remains in place", async () => {
    reply("GET", { "/reschedules": ok([]) });
    const post = reply("POST", { "/visits/{id}/reschedule": ok(true, 201) });
    view(
      <Rescheduling
        visitId="visit"
        currentDate="2099-06-15"
        today="2099-06-01"
      />,
    );
    const user = userEvent.setup();
    fireEvent.change(screen.getByLabelText("Requested new date"), {
      target: { value: "2099-06-18" },
    });
    await user.type(
      screen.getByLabelText("Reason for the change"),
      "I will be away",
    );
    await user.click(
      screen.getByRole("button", { name: "Request date change" }),
    );
    expect(post).toHaveBeenCalledWith("/visits/{id}/reschedule", {
      params: { path: { id: "visit" } },
      body: { date: "2099-06-18", reason: "I will be away" },
    });
    expect(screen.getByText(/Current date: 2099-06-15/)).toBeTruthy();
  });
  it("admin reschedule approval requires a confirmed appointment time", async () => {
    reply("GET", {
      "/reschedules": ok([
        {
          id: "request",
          visitId: "visit",
          originalDate: "2099-06-15",
          requestedDate: "2099-06-18",
          reason: "Unavailable",
          status: "PENDING",
          patientName: patient.name,
        },
      ]),
    });
    const post = reply("POST", {
      "/admin/reschedules/{id}/decision": ok(true, 201),
    });
    view(<Rescheduling admin />);
    await screen.findByRole("heading", { name: patient.name });
    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText("Decision note"),
      "Confirmed with doctor",
    );
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("appointment time");
    fireEvent.change(screen.getByLabelText("Confirmed time (Africa/Lagos)"), {
      target: { value: "11:00" },
    });
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    expect(post).toHaveBeenCalledWith("/admin/reschedules/{id}/decision", {
      params: { path: { id: "request" } },
      body: {
        action: "APPROVE",
        decision: "Confirmed with doctor",
        time: "11:00",
      },
    });
  });
  it("approved doctor resources clearly distinguish signature returns from reference packs", async () => {
    reply("GET", {
      "/doctor-documents": ok([
        {
          id: "agreement",
          title: "FEC Doctor Agreement",
          version: 2,
          requiresSignature: true,
          createdAt: "2026-12-02",
        },
        {
          id: "welcome",
          title: "Welcome pack",
          version: 1,
          requiresSignature: false,
          createdAt: "2026-12-02",
        },
      ]),
    });
    view(<DoctorResources />);
    await screen.findByRole("heading", { name: "FEC Doctor Agreement" });
    expect(screen.getAllByLabelText("Signed copy")).toHaveLength(1);
    const downloads = screen.getAllByRole("link", {
      name: "Open document",
    });
    expect(downloads.map((link) => link.getAttribute("href"))).toEqual([
      apiBase + "/doctor-documents/agreement/download",
      apiBase + "/doctor-documents/welcome/download",
    ]);
    expect(
      downloads.every((link) => link.getAttribute("target") === "_blank"),
    ).toBe(true);
    expect(
      downloads.every(
        (link) => link.getAttribute("rel") === "noopener noreferrer",
      ),
    ).toBe(true);
    expect(
      screen.getByText("For your reference", { exact: false }),
    ).toBeTruthy();
    expect(
      screen.getByRole("checkbox", {
        name: /my signed copy of the document provided above/,
      }),
    ).toBeTruthy();
  });
});

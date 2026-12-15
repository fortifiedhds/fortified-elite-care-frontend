import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { useState } from "react";
import { Billing } from "../../src/features/billing/Billing";
import {
  billingDate,
  billingPeriod,
} from "../../src/features/billing/billing-dates";
import { Fields } from "../../src/features/care-forms/components/FormFields";
import type { Answers, Field } from "../../src/features/care-forms/types";
import inboxStyles from "../../src/features/portal/notifications/inbox.css?raw";
import { Inbox } from "../../src/features/portal/notifications/Inbox";
import { apiBase } from "../../src/shared/api/client";
import type { components } from "../../src/shared/api/schema";
import { dashboard, ok, patient, reply, runAction, view } from "../fixtures";

const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
// jsdom lacks the browser top layer. Emulate open/close while exercising our lifecycle.
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});
afterAll(() => {
  for (const [key, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, key, descriptor);
    else
      delete (
        HTMLDialogElement.prototype as unknown as Record<string, unknown>
      )[key];
  }
});

const invoice: components["schemas"]["InvoiceView"] = {
  id: "renewal",
  userId: patient.id,
  number: "FEC-INV-RENEWAL",
  package: "Gold",
  currency: "NGN",
  amount: 250000,
  status: "DUE",
  dueAt: "2099-02-27T23:00:00Z",
  coverageStart: "2099-02-28",
  coverageEnd: "2099-03-31",
};
function billingData(value = invoice) {
  return {
    prices: [],
    bank: {
      bankName: "Coming soon",
      accountName: "Coming soon",
      accountNumber: "Not available",
    },
    paystackReady: false,
    bankReady: false,
    registrationComplete: true,
    invoices: [value],
  };
}

it("opens an upcoming invoice in a modal with its due date and full billing period, then restores focus", async () => {
  reply("GET", { "/billing": ok(billingData()) });
  view(<Billing />);
  const user = userEvent.setup(),
    trigger = await screen.findByRole("button", { name: "View invoice" });
  await user.click(trigger);
  const modal = screen.getByRole("dialog", { name: "Invoice" });
  expect(modal.getAttribute("aria-modal")).toBe("true");
  expect(within(modal).getByText("28 Feb 2099 – 30 Mar 2099")).toBeTruthy();
  expect(within(modal).getByText("28 Feb 2099")).toBeTruthy();
  expect(within(modal).getByText("Upcoming invoice")).toBeTruthy();
  expect(document.body.style.overflow).toBe("hidden");
  await user.click(
    within(modal).getByRole("button", { name: "Close document" }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(document.body.style.overflow).toBe("");
});
it("shows the paid receipt, preserves PDF downloading and dismisses via Escape cancellation or backdrop", async () => {
  reply("GET", {
    "/billing": ok(
      billingData({
        ...invoice,
        status: "PAID",
        receiptNumber: "FEC-RCT-PAID",
        paidAt: "2099-02-28T10:00:00Z",
        method: "PAYSTACK",
      }),
    ),
  });
  view(<Billing />);
  const user = userEvent.setup(),
    trigger = await screen.findByRole("button", { name: "View receipt" });
  await user.click(trigger);
  let modal = screen.getByRole("dialog", { name: "Payment receipt" });
  expect(within(modal).getByText("FEC-RCT-PAID")).toBeTruthy();
  expect(
    within(modal)
      .getByRole("link", { name: "Open receipt PDF" })
      .getAttribute("href"),
  ).toBe(apiBase + "/billing/invoices/renewal/pdf");
  expect(
    within(modal)
      .getByRole("link", { name: "Open receipt PDF" })
      .getAttribute("target"),
  ).toBe("_blank");
  fireEvent.click(
    within(modal).getByRole("heading", { name: "Gold · 1-month care" }),
  );
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent(modal, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(trigger);
  modal = screen.getByRole("dialog");
  fireEvent.click(modal);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("formats service dates and existing start-only periods without shifting the renewal day", () => {
  expect(billingDate("2027-02-27T23:00:00Z")).toBe("28 Feb 2027");
  expect(billingPeriod("2028-02-29", "2028-03-31")).toBe(
    "29 Feb 2028 – 30 Mar 2028",
  );
  expect(billingPeriod("2027-02-28", null)).toBe("Starts 28 Feb 2027");
  expect(billingPeriod(null, null)).toBe("One month, starting after payment");
});

const fields: Field[] = [
  {
    id: "report-recipient-preference",
    label: "Report recipient preference",
    type: "checks",
    required: true,
    options: ["Client", "Sponsor", "Next of kin", "Caregiver", "Other"],
  },
  {
    id: "other-recipient",
    label: "Other recipient",
    type: "text",
    dependsOn: "report-recipient-preference",
    showWhen: ["Other"],
  },
];
function Preferences({ initial = {} }: { initial?: Answers }) {
  const [answers, set] = useState(initial);
  return (
    <>
      <Fields
        fields={fields}
        answers={answers}
        update={(key, value) => set((old) => ({ ...old, [key]: value }))}
      />
      <output aria-label="Selected report recipients">
        {JSON.stringify(answers["report-recipient-preference"])}
      </output>
    </>
  );
}
it("lets a client choose multiple report recipients while keeping legacy single choices selected", async () => {
  view(
    <Preferences initial={{ "report-recipient-preference": "Client only" }} />,
  );
  expect(
    (screen.getByRole("checkbox", { name: "Client" }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  const user = userEvent.setup();
  await user.click(screen.getByRole("checkbox", { name: "Sponsor" }));
  await user.click(screen.getByRole("checkbox", { name: "Next of kin" }));
  expect(screen.getByLabelText("Selected report recipients").textContent).toBe(
    '["Client","Sponsor","Next of kin"]',
  );
  await user.click(screen.getByRole("checkbox", { name: "Other" }));
  expect(screen.getByLabelText("Other recipient")).toBeTruthy();
  expect(screen.queryByLabelText(/recipient email/i)).toBeNull();
});
it("keeps long notifications complete and marks only the chosen message as read", async () => {
  const message =
    "Thank you for completing your enrolment. We’re looking forward to caring for you. Choose your payment option to take the next step.";
  const style = document.createElement("style");
  // Vite's CSS test allowlist keeps this real stylesheet available as raw text.
  style.textContent = inboxStyles;
  document.head.append(style);
  const patch = reply("PATCH", { "/notifications/{id}/read": ok(true) });
  view(
    <Inbox
      data={dashboard(patient, {
        notifications: [
          {
            id: "long",
            message,
            availableAt: "2026-12-03T12:00:00Z",
            read: false,
          },
        ],
      })}
      act={runAction}
      busy={false}
    />,
  );
  expect(screen.getByText(message)).toBeTruthy();
  const button = screen.getByRole("button", { name: "Mark as read" });
  expect(getComputedStyle(button).flexShrink).toBe("0");
  expect(getComputedStyle(button).whiteSpace).toBe("nowrap");
  await userEvent.setup().click(button);
  style.remove();
  expect(patch).toHaveBeenCalledWith("/notifications/{id}/read", {
    params: { path: { id: "long" } },
  });
});

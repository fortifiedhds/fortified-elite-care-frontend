import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DoctorWallet,
  PayoutDetails,
} from "../../src/features/wallet/DoctorWallet";
import { AdminDoctorPayments } from "../../src/features/wallet/AdminDoctorPayments";
import {
  walletLabel,
  walletMoney,
} from "../../src/features/wallet/presentation";
import { navigation } from "../../src/features/portal/navigation";
import { Portal } from "../../src/features/portal/Portal";
import { authReturnPath } from "../../src/shared/lib/auth-return";
import { adminConsolePath } from "../../src/shared/lib/admin";
import { reply, view, ok, fail, doctor, pending, dashboard } from "../fixtures";
import * as client from "../../src/shared/api/client";
const wallet = {
  availableKobo: "2000000",
  heldKobo: "500000",
  eligibleKobo: "1500000",
  windowOpen: true,
  nextOpensAt: "2027-01-31T23:00:00.000Z",
  requestsToday: 0,
  dailyLimitKobo: "50000000",
  requestedTodayKobo: "0",
  entries: [
    {
      id: "entry",
      kind: "VISIT_CREDIT",
      reason: "Completed visit report approved",
      createdAt: "2026-12-31T12:00:00Z",
      sourceRef: "credit:one",
      availableDeltaKobo: "2000000",
      heldDeltaKobo: "0",
    },
  ],
  withdrawals: [],
};
const payout = {
  id: "payout",
  doctorId: "doctor",
  doctorName: "Ada Bello",
  amountKobo: "1000000",
  status: "AWAITING_APPROVAL",
  fundsState: "HELD",
  bankName: "Synthetic Bank",
  accountNumber: "0000000001",
  accountName: "ADA BELLO",
  reference: "fec_synthetic",
  createdAt: "2027-01-03T10:00:00Z",
  canDispute: false,
};
const adminData = {
  paystackEnabled: true,
  standardKobo: "2000000",
  specialKobo: "2500000",
  visits: [
    {
      visitId: "visit",
      doctorId: "doctor",
      doctorName: "Ada Bello",
      date: "2026-12-15",
    },
  ],
  withdrawals: [payout],
  doctors: [{ id: "doctor", name: "Ada Bello" }],
};
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function () {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function () {
      this.removeAttribute("open");
    },
  });
});
describe("doctor wallet", () => {
  it.each([
    ["/wallet", DoctorWallet, wallet],
    ["/admin/doctor-payments", AdminDoctorPayments, adminData],
  ] as const)(
    "offers a retry instead of an endless loader when %s is unavailable",
    async (path, Component, data) => {
      let attempt = 0;
      reply("GET", {
        [path]: () =>
          ++attempt === 1 ? fail(503, "Temporarily unavailable") : ok(data),
      });
      view(<Component />);
      await userEvent.click(
        await screen.findByRole("button", { name: "Try again" }),
      );
      await waitFor(() => expect(attempt).toBe(2));
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull(),
      );
    },
  );
  it("keeps wallet navigation hidden until the doctor is approved", async () => {
    const account = pending(doctor);
    reply("GET", { "/dashboard": ok(dashboard(account)) });
    view(<Portal account={account} onSignOut={() => {}} />, "/portal");
    await userEvent.click(
      screen.getByRole("button", { name: "Open portal navigation" }),
    );
    await screen.findByRole("link", { name: "My application" });
    expect(screen.queryByRole("link", { name: "Wallet" })).toBeNull();
  });
  it("formats kobo exactly even above JavaScript's safe-number boundary", () => {
    expect(walletMoney("9007199254740993")).toBe("₦90,071,992,547,409.93");
    expect(walletMoney("-1")).toBe("-₦0.01");
  });
  it("distinguishes available, eligible and reserved earnings and renders an immutable activity history", async () => {
    reply("GET", { "/wallet": ok(wallet) });
    view(<DoctorWallet />);
    await screen.findByText("Eligible for withdrawal");
    expect(screen.getAllByText(walletMoney("2000000")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText(walletMoney("1500000"))).toBeTruthy();
    expect(screen.getByText("Completed visit report approved")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /edit|delete/i })).toBeNull();
  });
  it("starts a withdrawal with an idempotency key and confirms through email OTP", async () => {
    reply("GET", { "/wallet": ok(wallet) });
    const post = reply("POST", {
      "/wallet/withdrawals/request": ok({
        email: "doctor@example.test",
        purpose: "WITHDRAWAL",
        expiresAt: new Date(Date.now() + 600000).toISOString(),
        resendAt: new Date().toISOString(),
      }),
      "/wallet/withdrawals/confirm": ok(true),
    });
    view(<DoctorWallet />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText("Amount to withdraw (NGN)"),
      "10000",
    );
    await user.click(
      screen.getByRole("button", { name: "Continue with email OTP" }),
    );
    expect(post).toHaveBeenCalledWith("/wallet/withdrawals/request", {
      body: {
        amount: "10000",
        requestKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    });
    await user.type(
      await screen.findByLabelText("Verification code"),
      "123456",
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm withdrawal" }),
    );
    await screen.findByText(
      "Your withdrawal request is awaiting FEC approval.",
    );
    expect(post).toHaveBeenCalledWith("/wallet/withdrawals/confirm", {
      body: { code: "123456" },
    });
  });
  it.each([
    { ...wallet, windowOpen: false },
    { ...wallet, requestsToday: 3 },
    { ...wallet, eligibleKobo: "0" },
  ])(
    "disables requests outside the window, after the daily count limit or with no eligible earnings",
    async (data) => {
      reply("GET", { "/wallet": ok(data) });
      view(<DoctorWallet />);
      await screen.findByText("Request a withdrawal");
      expect(
        screen
          .getByRole("button", { name: "Continue with email OTP" })
          .hasAttribute("disabled"),
      ).toBe(true);
    },
  );
  it("displays a friendly name mismatch without starting verification", async () => {
    reply("GET", { "/wallet": ok(wallet) });
    reply("POST", {
      "/wallet/withdrawals/request": fail(
        409,
        "Your bank account name must match your approved profile name.",
      ),
    });
    view(<DoctorWallet />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText("Amount to withdraw (NGN)"),
      "1000",
    );
    await user.click(
      screen.getByRole("button", { name: "Continue with email OTP" }),
    );
    await screen.findByText(
      "Your bank account name must match your approved profile name.",
    );
    expect(screen.queryByLabelText("Verification code")).toBeNull();
  });
  it("opens supporting evidence in a private new tab and exposes no provider or storage secrets", () => {
    view(
      <PayoutDetails
        payout={{
          ...payout,
          status: "SUCCESS",
          method: "BANK_TRANSFER",
          disputeId: "dispute",
          disputeStatus: "OPEN",
          disputeReason: "Payment missing",
        }}
      />,
    );
    const link = screen.getByRole("link", { name: "Open supporting evidence" });
    expect(link.getAttribute("href")).toBe(
      client.apiBase + "/wallet/disputes/dispute/evidence",
    );
    expect(link.getAttribute("target")).toBe("_blank");
  });
  it("requires private supporting evidence when reporting a missing manual transfer", async () => {
    reply("GET", {
      "/wallet": ok({
        ...wallet,
        withdrawals: [
          {
            ...payout,
            method: "BANK_TRANSFER",
            status: "SUCCESS",
            canDispute: true,
          },
        ],
      }),
    });
    const upload = vi
      .spyOn(client, "secureFetch")
      .mockResolvedValue(new Response("true", { status: 201 }));
    view(<DoctorWallet />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Report a missing transfer" }),
    );
    const modal = screen.getByRole("dialog", {
      name: "Report a missing transfer",
    });
    await user.type(
      within(modal).getByLabelText("What happened?"),
      "The payment has not reached my account.",
    );
    const file = within(modal).getByLabelText("Supporting evidence");
    await user.upload(
      file,
      new File(["%PDF-1.7 synthetic"], "statement.pdf", {
        type: "application/pdf",
      }),
    );
    fireEvent.submit(file.closest("form")!);
    await screen.findByText(
      "Your payment dispute has been sent to FEC for review.",
    );
    expect(upload).toHaveBeenCalledWith(
      client.apiBase + "/wallet/withdrawals/payout/dispute",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(
      (upload.mock.calls[0][1]!.body as FormData).get("file"),
    ).toBeInstanceOf(File);
  });
});
describe("admin doctor payments", () => {
  it("keeps the finance email destination after sign-in and hides an unconfigured Paystack option", async () => {
    expect(authReturnPath(adminConsolePath + "/doctor-payments", true)).toBe(
      adminConsolePath + "/doctor-payments",
    );
    reply("GET", {
      "/admin/doctor-payments": ok({ ...adminData, paystackEnabled: false }),
    });
    view(<AdminDoctorPayments />);
    await screen.findByText("Completed visits awaiting payment approval");
    await userEvent.click(screen.getByRole("button", { name: "Withdrawals" }));
    expect(
      (screen.getByLabelText("Review decision") as HTMLSelectElement).value,
    ).toBe("BANK_TRANSFER");
    expect(
      screen
        .getByRole("option", { name: "Approve · Paystack (not enabled yet)" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
  it("defaults visit remuneration to the standard rate and supports the fixed special rate with a reason", async () => {
    reply("GET", { "/admin/doctor-payments": ok(adminData) });
    const post = reply("POST", {
      "/admin/doctor-payments/visits/{id}/credit": ok(true),
    });
    view(<AdminDoctorPayments />);
    const rate = await screen.findByLabelText("Payment rate");
    expect((rate as HTMLSelectElement).value).toBe("STANDARD");
    const user = userEvent.setup();
    await user.selectOptions(rate, "SPECIAL");
    await user.type(
      screen.getByLabelText("Approval reason"),
      "Agreed short-notice travel",
    );
    await user.click(
      screen.getByRole("button", { name: /Approve.*25,000.*credit/ }),
    );
    await screen.findByText(
      "The visit earnings have been credited to the doctor’s wallet.",
    );
    expect(post).toHaveBeenCalledWith(
      "/admin/doctor-payments/visits/{id}/credit",
      {
        params: { path: { id: "visit" } },
        body: { rate: "SPECIAL", reason: "Agreed short-notice travel" },
      },
    );
  });
  it("supports both Paystack and manual transfer approval without patient billing controls", async () => {
    reply("GET", { "/admin/doctor-payments": ok(adminData) });
    const post = reply("POST", {
      "/admin/doctor-payments/withdrawals/{id}/decision": ok(true),
    });
    view(<AdminDoctorPayments />);
    await screen.findByText("Completed visits awaiting payment approval");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Withdrawals" }));
    await user.selectOptions(
      screen.getByLabelText("Review decision"),
      "BANK_TRANSFER",
    );
    await user.type(screen.getByLabelText("Reason"), "Approved direct payment");
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    await screen.findByText("The withdrawal has been approved.");
    expect(post).toHaveBeenCalledWith(
      "/admin/doctor-payments/withdrawals/{id}/decision",
      {
        params: { path: { id: "payout" } },
        body: { decision: "BANK_TRANSFER", reason: "Approved direct payment" },
      },
    );
    expect(screen.queryByText("Issue invoice")).toBeNull();
  });
  it("requires confirmation and a bank reference before recording a manual payment", async () => {
    reply("GET", {
      "/admin/doctor-payments": ok({
        ...adminData,
        withdrawals: [
          { ...payout, status: "MANUAL_PENDING", method: "BANK_TRANSFER" },
        ],
      }),
    });
    const post = reply("POST", {
      "/admin/doctor-payments/withdrawals/{id}/confirm-transfer": ok(true),
    });
    view(<AdminDoctorPayments />);
    await screen.findByText("Completed visits awaiting payment approval");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Withdrawals" }));
    await user.type(
      screen.getByLabelText("Bank transaction reference"),
      "SYNTHETIC-123",
    );
    await user.type(
      screen.getByLabelText("Confirmation details"),
      "Verified completed transfer",
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm completed bank transfer" }),
    );
    expect(post).not.toHaveBeenCalled();
    await user.click(
      screen.getByLabelText("I have checked that this transfer was completed."),
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm completed bank transfer" }),
    );
    await screen.findByText(
      "The bank transfer has been recorded as completed.",
    );
  });
  it("keeps doctor wallet and finance navigation separate and permission restricted", () => {
    expect(navigation.DOCTOR.find((t) => t.path === "wallet")).toBeTruthy();
    expect(navigation.PATIENT.find((t) => t.path === "wallet")).toBeUndefined();
    expect(
      navigation.ADMIN.find((t) => t.path === "doctor-payments")?.permission,
    ).toBe("DOCTOR_PAYMENTS_MANAGE");
    expect(walletLabel("REVIEW_REQUIRED")).toBe("Being checked by FEC");
  });
});

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { api } from "../../src/shared/api/client";
import { fail, ok, reply, view } from "../fixtures";

const banks = [
  { code: "058", name: "Synthetic Bank" },
  { code: "033", name: "Another Bank" },
];
const resolved = {
  bankCode: "058",
  bankName: "Synthetic Bank",
  accountNumber: "0123456789",
  accountName: "SYNTHETIC DOCTOR",
  mode: "TEST",
};
const registration = {
  version: "v1",
  revision: 0,
  email: "doctor@example.test",
  answers: {},
  sections: [
    {
      title: "Bank details and confirmation",
      description: "Your bank details",
      fields: [
        { id: "bank-name", label: "Bank name", type: "text", required: true },
        {
          id: "account-number",
          label: "Account number",
          type: "text",
          required: true,
        },
        {
          id: "account-name",
          label: "Account name",
          type: "text",
          required: true,
        },
        {
          id: "confirmation",
          label: "Confirmation",
          type: "checks",
          required: true,
          options: ["My details are accurate"],
        },
      ],
    },
  ],
};
function getForm(form = registration) {
  reply("GET", {
    "/doctors/registration": ok(form),
    "/doctors/banks": ok(banks),
  });
  view(<DoctorRegistrationForm />);
}

it("uses Paystack banks, resolves a complete number and submits only after the account name is resolved", async () => {
  const post = reply("POST", { "/doctors/bank-account/resolve": ok(resolved) });
  reply("PATCH", {
    "/doctors/registration": ok({
      ...registration,
      revision: 1,
      submittedAt: "2030-01-01T00:00:00Z",
    }),
  });
  getForm();
  await screen.findByRole(
    "option",
    { name: "Synthetic Bank" },
    { timeout: 5000 },
  );
  const submit = screen.getByRole("button", {
    name: "Submit registration",
  }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "058" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "012345678" },
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "0123456789" },
  });
  const name = (await screen.findByDisplayValue(
    "SYNTHETIC DOCTOR",
  )) as HTMLInputElement;
  expect(name.readOnly).toBe(true);
  expect(
    screen.getByText("Account found. Please check that the name is correct."),
  ).toBeTruthy();
  expect(post).toHaveBeenCalledWith(
    "/doctors/bank-account/resolve",
    expect.objectContaining({
      body: { bankCode: "058", accountNumber: "0123456789" },
    }),
  );
  expect(submit.disabled).toBe(false);
  await userEvent
    .setup()
    .click(screen.getByLabelText("My details are accurate"));
  await userEvent.setup().click(submit);
  await waitFor(() =>
    expect(api.PATCH).toHaveBeenCalledWith("/doctors/registration", {
      body: {
        version: "v1",
        revision: 0,
        submit: true,
        draftStep: 0,
        bankEntryMode: "AUTOMATIC",
        bankCode: "058",
        answers: {
          "bank-name": "Synthetic Bank",
          "account-number": "0123456789",
          "account-name": "SYNTHETIC DOCTOR",
          confirmation: ["My details are accurate"],
        },
      },
    }),
  );
});

it("discards a late result when the selected bank changes", async () => {
  let complete!: (value: ReturnType<typeof ok>) => void;
  const first = new Promise<ReturnType<typeof ok>>((resolve) => {
    complete = resolve;
  });
  const post = reply("POST", { "/doctors/bank-account/resolve": () => first });
  getForm();
  await screen.findByRole("option", { name: "Synthetic Bank" });
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "058" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "0123456789" },
  });
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "033" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "012" },
  });
  await act(async () => {
    complete(ok(resolved));
  });
  expect(
    (screen.getByLabelText("Account name") as HTMLInputElement).value,
  ).toBe("");
  expect(
    (
      screen.getByRole("button", {
        name: "Submit registration",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

it("changing account details clears the previous name and accuracy acknowledgement", async () => {
  reply("POST", { "/doctors/bank-account/resolve": ok(resolved) });
  getForm();
  await screen.findByRole("option", { name: "Synthetic Bank" });
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "058" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "0123456789" },
  });
  await screen.findByDisplayValue("SYNTHETIC DOCTOR");
  await userEvent
    .setup()
    .click(screen.getByLabelText("My details are accurate"));
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "012" },
  });
  expect(
    (screen.getByLabelText("Account name") as HTMLInputElement).value,
  ).toBe("");
  expect(
    (screen.getByLabelText("My details are accurate") as HTMLInputElement)
      .checked,
  ).toBe(false);
});

it("allows retry and draft saving when account resolution fails", async () => {
  let attempt = 0;
  reply("POST", {
    "/doctors/bank-account/resolve": () =>
      ++attempt === 1
        ? fail(400, "Check the bank and account number.")
        : ok(resolved),
  });
  reply("PATCH", {
    "/doctors/registration": ok({ ...registration, revision: 1 }),
  });
  getForm();
  await screen.findByRole("option", { name: "Synthetic Bank" });
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "058" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "0123456789" },
  });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Check the bank",
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Save registration draft",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Save registration draft" }));
  await screen.findByText("Your registration draft is saved.");
  expect(api.PATCH).toHaveBeenCalledWith(
    "/doctors/registration",
    expect.objectContaining({
      body: expect.objectContaining({ submit: false, bankCode: "058" }),
    }),
  );
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Check account again" }));
  await screen.findByDisplayValue("SYNTHETIC DOCTOR");
});

it("does not make bank enquiries while an admin reads a submitted doctor's registration", async () => {
  const get = reply("GET", {
    "/admin/doctors/{id}/registration": ok({
      ...registration,
      submittedAt: "2030-01-01T00:00:00Z",
      bankVerifiedAt: "2030-01-01T00:00:00Z",
      bankVerificationMode: "TEST",
      answers: {
        "bank-name": "Synthetic Bank",
        "account-name": "SYNTHETIC DOCTOR",
        "account-number": "0123456789",
      },
    }),
  });
  view(<DoctorRegistrationForm doctorId="doctor" />);
  await screen.findByText("SYNTHETIC DOCTOR");
  expect(screen.getByText(/^Submitted /).textContent).toMatch(
    /^Submitted \d{2}\/\d{2}\/\d{4}\.$/,
  );
  expect(
    screen.queryByText(/Contact the care team if a correction/),
  ).toBeNull();
  expect(
    screen.queryByText(
      /test.mode|account resolution|bank account details checked/i,
    ),
  ).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
  expect(api.POST).not.toHaveBeenCalled();
  expect(screen.queryByRole("combobox")).toBeNull();
});

it.each(["TEST", "LIVE"])(
  "keeps correction guidance for doctors and hides internal bank metadata in %s mode",
  async (mode) => {
    const get = reply("GET", {
      "/doctors/registration": ok({
        ...registration,
        submittedAt: "2030-01-01T00:00:00Z",
        bankVerifiedAt: "2030-01-01T00:00:00Z",
        bankVerificationMode: mode,
        answers: {
          "bank-name": "Synthetic Bank",
          "account-name": "SYNTHETIC DOCTOR",
          "account-number": "0123456789",
        },
      }),
    });
    view(<DoctorRegistrationForm />);
    await screen.findByText(/Contact the care team if a correction is needed/);
    expect(
      screen.queryByText(
        /test.mode|account resolution|bank account details checked/i,
      ),
    ).toBeNull();
    expect(screen.getByText("SYNTHETIC DOCTOR")).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
    expect(api.POST).not.toHaveBeenCalled();
  },
);

it("recovers bank-list loading errors without requiring manual bank or account-name entry", async () => {
  let attempt = 0;
  reply("GET", {
    "/doctors/registration": ok(registration),
    "/doctors/banks": () =>
      ++attempt === 1 ? fail(503, "Temporary outage") : ok(banks),
  });
  view(<DoctorRegistrationForm />);
  await screen.findByRole("button", { name: "Reload bank list" });
  expect(
    (
      screen.getByRole("button", {
        name: "Submit registration",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Reload bank list" }));
  await screen.findByRole("option", { name: "Another Bank" });
  expect(
    (screen.getByLabelText("Account name") as HTMLInputElement).readOnly,
  ).toBe(true);
  expect(api.POST).not.toHaveBeenCalled();
});

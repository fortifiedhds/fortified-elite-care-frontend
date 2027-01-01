import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { DraftWizard } from "../../src/features/care-forms/components/DraftWizard";
import { resumeSection } from "../../src/features/care-forms/components/form-progress";
import type { Definition } from "../../src/features/care-forms/types";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { PackageSelection } from "../../src/features/billing/PackageSelection";
import { ClinicianBaseline } from "../../src/features/care-forms/doctor/ClinicianBaseline";
import { AssignedVisitDetail } from "../../src/features/portal/doctor/AssignedVisits";
import { CookiePreferences } from "../../src/features/public/components/CookiePreferences";
import {
  cookiePreferenceKey,
  cookiePreferenceLifetime,
  readCookiePreference,
  saveCookiePreference,
} from "../../src/features/public/components/cookie-preferences";
import { api } from "../../src/shared/api/client";
import { dashboard, doctor, fail, ok, reply, view, visit } from "../fixtures";

const definition: Definition = {
  version: "v1",
  sections: [
    {
      title: "About you",
      description: "Personal details",
      fields: [
        { id: "first-name", label: "First name", type: "text", required: true },
        { id: "email", label: "Email", type: "email", required: true },
      ],
    },
    {
      title: "Your preferences",
      description: "Care details",
      fields: [
        { id: "language", label: "Language", type: "text", required: true },
      ],
    },
    { title: "Review", description: "Check your details", fields: [] },
  ],
};
it("resumes older forms at the first incomplete section instead of skipping a partially filled section", () => {
  expect(
    resumeSection(definition, { "first-name": "Ada", language: "English" }),
  ).toBe(0);
  expect(
    resumeSection(definition, {
      "first-name": "Ada",
      email: "ada@example.test",
    }),
  ).toBe(1);
  expect(resumeSection(definition, {}, 1)).toBe(1);
  expect(resumeSection(definition, {}, 99)).toBe(0);
});
it("reopens a saved partial section, permits saving it, and validates before continuing or skipping ahead", async () => {
  const save = vi.fn(async (body) => ({ ...body, revision: 2 }));
  view(
    <DraftWizard
      definition={definition}
      initial={{
        version: "v1",
        revision: 1,
        draftStep: 1,
        answers: { "first-name": "Ada" },
      }}
      onSave={save}
      exit="/portal"
      description="Care form"
      submitLabel="Submit"
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Your preferences" }),
  ).toBeTruthy();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Continue" }));
  expect(
    screen.getByRole("heading", { name: "Your preferences" }),
  ).toBeTruthy();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "3. Review" }));
  expect(
    screen.getByRole("heading", { name: "Your preferences" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Save and exit" }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        draftStep: 1,
        submit: false,
        answers: { "first-name": "Ada" },
      }),
    ),
  );
});
it("saves the section during a session warning even if only the current section changed", async () => {
  const answers = { "first-name": "Ada", email: "ada@example.test" };
  const save = vi.fn(async (body) => ({ ...body, revision: 2 }));
  view(
    <DraftWizard
      definition={definition}
      initial={{ version: "v1", revision: 1, draftStep: 0, answers }}
      onSave={save}
      exit="/portal"
      description="Care form"
      submitLabel="Submit"
    />,
  );
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Continue" }));
  fireEvent(window, new Event("fec:session-warning"));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ draftStep: 1, answers, submit: false }),
    ),
  );
});
it("doctor registration resumes its saved section without requiring completed fields in a saved draft", async () => {
  reply("GET", {
    "/doctors/registration": ok({
      ...definition,
      email: doctor.email,
      revision: 2,
      draftStep: 1,
      answers: {},
    }),
  });
  reply("PATCH", {
    "/doctors/registration": ok({
      ...definition,
      email: doctor.email,
      revision: 3,
      draftStep: 1,
      answers: {},
    }),
  });
  view(<DoctorRegistrationForm />);
  await screen.findByRole("heading", { name: "Your preferences" });
  fireEvent.click(
    screen.getByRole("button", { name: "Save registration draft" }),
  );
  await waitFor(() =>
    expect(api.PATCH).toHaveBeenCalledWith(
      "/doctors/registration",
      expect.objectContaining({
        body: expect.objectContaining({ draftStep: 1, submit: false }),
      }),
    ),
  );
});
it("allows manual bank entry when the bank list fails and clearly records it as unverified", async () => {
  const form = {
    version: "v1",
    revision: 0,
    email: doctor.email,
    answers: {},
    sections: [
      {
        title: "Bank details",
        description: "Bank information",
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
        ],
      },
    ],
  };
  reply("GET", {
    "/doctors/registration": ok(form),
    "/doctors/banks": fail(502, "Banks temporarily unavailable."),
  });
  reply("PATCH", {
    "/doctors/registration": ok({
      ...form,
      revision: 1,
      submittedAt: "2027-01-01T10:00:00Z",
      bankEntryMode: "MANUAL",
    }),
  });
  view(<DoctorRegistrationForm />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Enter bank details manually" }),
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Bank name"), "Synthetic Bank");
  await user.type(screen.getByLabelText("Account number"), "0123456789");
  await user.type(screen.getByLabelText("Account name"), "SYNTHETIC DOCTOR");
  expect(
    (screen.getByLabelText("Account name") as HTMLInputElement).readOnly,
  ).toBe(false);
  expect(screen.queryByText(/Account found/)).toBeNull();
  await user.click(screen.getByRole("button", { name: "Submit registration" }));
  await waitFor(() =>
    expect(api.PATCH).toHaveBeenCalledWith(
      "/doctors/registration",
      expect.objectContaining({
        body: expect.objectContaining({
          bankEntryMode: "MANUAL",
          answers: expect.objectContaining({
            "account-name": "SYNTHETIC DOCTOR",
            "account-number": "0123456789",
          }),
        }),
      }),
    ),
  );
  expect(
    await screen.findByText(/Your registration is submitted/),
  ).toBeTruthy();
  expect(
    screen.queryByText(
      /have not been bank-verified|sent to the care team for review|Check these details with the doctor/,
    ),
  ).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
});
it("prefills the registration package first and persists a changed package before continuing", async () => {
  let finish!: (saved: boolean) => void;
  const onPreference = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
  );
  view(
    <PackageSelection
      disabled={false}
      preferredPackage="Platinum"
      onPreference={onPreference}
      issue={vi.fn()}
    />,
  );
  const select = screen.getByLabelText("Care package") as HTMLSelectElement;
  expect(select.value).toBe("Platinum");
  expect(select.options[0].text).toBe("Platinum");
  fireEvent.change(select, { target: { value: "Silver" } });
  expect(onPreference).toHaveBeenCalledWith("Silver");
  expect(
    (
      screen.getByRole("button", {
        name: "Continue to payment",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  finish(false);
  await waitFor(() => expect(select.value).toBe("Platinum"));
});
it("hides baseline access on completed visits and allows advance preparation on active assignments", () => {
  const rendered = view(
    <AssignedVisitDetail
      data={dashboard(doctor, { visits: [{ ...visit, date: "2099-12-01" }] })}
      id={visit.id}
      act={vi.fn()}
      busy={false}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Patient baseline assessment" }),
  ).toBeTruthy();
  rendered.unmount();
  view(
    <AssignedVisitDetail
      data={dashboard(doctor, {
        visits: [{ ...visit, status: "COMPLETED", hasSignedNote: true }],
      })}
      id={visit.id}
      act={vi.fn()}
      busy={false}
    />,
  );
  expect(
    screen.queryByRole("link", { name: "Patient baseline assessment" }),
  ).toBeNull();
});
it("shows an advance baseline read-only and clears it when renewed access is rejected", async () => {
  const get = reply("GET", {
    "/forms/{kind}/definition": ok(definition),
    "/visits/{id}/baseline": ok({
      version: "v1",
      revision: 0,
      answers: {},
      canDocument: false,
      selfReport: {
        version: "v1",
        revision: 1,
        answers: { "first-name": "Synthetic Patient" },
      },
    }),
  });
  view(<ClinicianBaseline id="visit" />);
  expect(await screen.findByText("Synthetic Patient")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save and exit" })).toBeNull();
  get.mockImplementation(async (path) =>
    path === "/visits/{id}/baseline"
      ? fail(404, "This baseline is available only during your assigned visit.")
      : ok(definition),
  );
  fireEvent(window, new Event("focus"));
  await screen.findByText(
    "This baseline is available only during your assigned visit.",
  );
  expect(screen.queryByText("Synthetic Patient")).toBeNull();
});

describe("cookie choices", () => {
  const show = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  const close = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "close",
  );
  beforeEach(() => {
    localStorage.removeItem(cookiePreferenceKey);
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value() {
        this.setAttribute("open", "");
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value() {
        this.removeAttribute("open");
      },
    });
  });
  afterEach(() => {
    localStorage.removeItem(cookiePreferenceKey);
    if (show)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
    else
      delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>)
        .showModal;
    if (close)
      Object.defineProperty(HTMLDialogElement.prototype, "close", close);
    else
      delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  });
  it.each(["Accept cookies", "Reject optional cookies"])(
    "remembers %s without enabling optional tracking or altering authentication cookies",
    async (label) => {
      document.cookie = "fec_test_security=retained; path=/";
      view(<CookiePreferences />);
      expect(
        screen.getByRole("complementary", { name: "Cookie preferences" }),
      ).toBeTruthy();
      await userEvent
        .setup()
        .click(screen.getByRole("button", { name: label }));
      expect(screen.queryByRole("complementary")).toBeNull();
      expect(readCookiePreference()).toEqual(
        expect.objectContaining({
          choice: label === "Accept cookies" ? "ACCEPT" : "REJECT",
          analytics: false,
          marketing: false,
        }),
      );
      expect(document.cookie).toContain("fec_test_security=retained");
      document.cookie = "fec_test_security=; max-age=0; path=/";
    },
  );
  it("offers a settings dialog and lets people change their choice", async () => {
    saveCookiePreference("ACCEPT");
    view(
      <footer className="public-footer">
        <CookiePreferences />
      </footer>,
    );
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Cookie settings" }));
    expect(
      screen.getByRole("dialog", { name: "Cookie preferences" }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("dialog", { name: "Cookie preferences" })
        .closest("footer"),
    ).toBeNull();
    expect(screen.getByText("Not used")).toBeTruthy();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Reject optional cookies" }));
    expect(readCookiePreference()?.choice).toBe("REJECT");
  });
  it("rejects malformed, old-policy, expired and future choices", () => {
    for (const value of [
      "{",
      JSON.stringify({ ...saveCookiePreference("ACCEPT"), version: 0 }),
      JSON.stringify({
        ...saveCookiePreference("ACCEPT"),
        savedAt: Date.now() - cookiePreferenceLifetime,
      }),
      JSON.stringify({
        ...saveCookiePreference("ACCEPT"),
        savedAt: Date.now() + 10000,
      }),
    ]) {
      localStorage.setItem(cookiePreferenceKey, value);
      expect(readCookiePreference()).toBeNull();
    }
  });
  it("keeps the current-page choice working when browser storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    view(<CookiePreferences />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Reject optional cookies" }));
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});

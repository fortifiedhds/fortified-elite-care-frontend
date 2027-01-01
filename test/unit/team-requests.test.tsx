import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PackageSelection } from "../../src/features/billing/PackageSelection";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { AdminDocuments } from "../../src/features/files/AdminDocuments";
import { AvailableVisits } from "../../src/features/portal/doctor/AvailableVisits";
import { DoctorResources } from "../../src/features/doctor-documents/DoctorResources";
import { api, apiBase } from "../../src/shared/api/client";
import { admin, doctor, dashboard, ok, reply, view, visit } from "../fixtures";
it("requires lookup and explicit second-patient confirmation before issuing the exact selected family option", async () => {
  reply("POST", {
    "/billing/patients/lookup": ok({ id: "second", name: "Ada Okafor" }),
  });
  const issue = vi.fn(async () => {});
  view(<PackageSelection disabled={false} issue={issue} />);
  fireEvent.change(screen.getByLabelText("Payment period"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("Who is this payment for?"), {
    target: { value: "TWO_SAME_LOCATION" },
  });
  const button = screen.getByRole("button", {
    name: "Continue to payment",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Second patient's email"), {
    target: { value: "ada@example.test" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Find patient" }));
  fireEvent.click(await screen.findByLabelText(/I confirm that Ada Okafor/));
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  await waitFor(() =>
    expect(issue).toHaveBeenCalledWith({
      package: "Silver",
      interval: 3,
      coverageMode: "TWO_SAME_LOCATION",
      secondPatientId: "second",
      secondPatientConfirmed: true,
    }),
  );
  fireEvent.change(screen.getByLabelText("Second patient's email"), {
    target: { value: "other@example.test" },
  });
  expect(button.disabled).toBe(true);
});
it("removes the second patient when switching back to one adult", async () => {
  const issue = vi.fn(async () => {});
  view(<PackageSelection disabled={false} issue={issue} />);
  fireEvent.change(screen.getByLabelText("Who is this payment for?"), {
    target: { value: "TWO_SEPARATE_LOCATIONS" },
  });
  fireEvent.change(screen.getByLabelText("Who is this payment for?"), {
    target: { value: "ONE_ADULT" },
  });
  expect(screen.queryByLabelText("Second patient's email")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() =>
    expect(issue).toHaveBeenCalledWith({
      package: "Silver",
      interval: 1,
      coverageMode: "ONE_ADULT",
    }),
  );
});
it("shows lookup errors without enabling joint payment", async () => {
  reply("POST", {
    "/billing/patients/lookup": {
      error: { message: "Check the email address and try again." },
      response: new Response(null, { status: 404 }),
    },
  });
  view(<PackageSelection disabled={false} issue={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Who is this payment for?"), {
    target: { value: "TWO_SAME_LOCATION" },
  });
  fireEvent.change(screen.getByLabelText("Second patient's email"), {
    target: { value: "wrong@example.test" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Find patient" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Check the email address and try again.",
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Continue to payment",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});
const registration = {
  draftStep: 0,
  version: "v1",
  revision: 2,
  submittedAt: null,
  email: "doctor@example.test",
  answers: { "first-name": "Ibikunle", surname: "Akerele" },
  sections: [
    {
      title: "Personal information",
      description: "Enter details",
      fields: [
        {
          id: "surname",
          label: "Surname (last name)",
          type: "text",
          required: true,
        },
        { id: "first-name", label: "First name", type: "text", required: true },
      ],
    },
    {
      title: "Bank details",
      description: "Enter bank details",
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
          options: ["My bank details are accurate"],
        },
      ],
    },
  ],
};
it("saves separate name fields and submits registration without repeating the applicant name", async () => {
  reply("GET", {
    "/doctors/registration": ok(registration),
    "/doctors/banks": ok([{ code: "058", name: "Test bank" }]),
  });
  reply("POST", {
    "/doctors/bank-account/resolve": ok({
      bankCode: "058",
      bankName: "Test bank",
      accountNumber: "0123456789",
      accountName: "ADA AKERELE",
      mode: "TEST",
    }),
  });
  reply("PATCH", {
    "/doctors/registration": ok({ ...registration, revision: 3 }),
  });
  view(<DoctorRegistrationForm />);
  fireEvent.change(await screen.findByLabelText("First name"), {
    target: { value: "Ada" },
  });
  expect(screen.getByLabelText("Surname (last name)")).toHaveProperty(
    "value",
    "Akerele",
  );
  expect(screen.queryByLabelText(/Applicant/)).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Save registration draft" }),
  );
  await screen.findByText("Your registration draft is saved.");
  expect(api.PATCH).toHaveBeenCalledWith("/doctors/registration", {
    body: {
      version: "v1",
      revision: 2,
      submit: false,
      draftStep: 0,
      bankEntryMode: "AUTOMATIC",
      answers: { "first-name": "Ada", surname: "Akerele" },
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Next section" }));
  await screen.findByRole("option", { name: "Test bank" });
  fireEvent.change(screen.getByLabelText("Bank name"), {
    target: { value: "058" },
  });
  fireEvent.change(screen.getByLabelText("Account number"), {
    target: { value: "0123456789" },
  });
  await screen.findByDisplayValue("ADA AKERELE");
  fireEvent.click(screen.getByLabelText("My bank details are accurate"));
  fireEvent.click(screen.getByRole("button", { name: "Submit registration" }));
  await waitFor(() =>
    expect(api.PATCH).toHaveBeenLastCalledWith("/doctors/registration", {
      body: {
        version: "v1",
        revision: 3,
        submit: true,
        draftStep: 1,
        bankEntryMode: "AUTOMATIC",
        bankCode: "058",
        answers: {
          "first-name": "Ada",
          surname: "Akerele",
          "bank-name": "Test bank",
          "account-number": "0123456789",
          "account-name": "ADA AKERELE",
          confirmation: ["My bank details are accurate"],
        },
      },
    }),
  );
});
it("opens doctor certificates directly from Documents and keeps FEC sources on a separate read-only tab", async () => {
  reply("GET", {
    "/admin/documents": ok([
      {
        id: "cert",
        kind: "DOCTOR_CERTIFICATE",
        title: "University Medical Certificate",
        personName: "Dr Ada",
        personRole: "DOCTOR",
        doctorId: "doctor",
        downloadPath:
          "/admin/doctors/doctor/credentials/MEDICAL_DEGREE/download",
        recordedAt: "2026-12-15",
        version: "Current file",
        status: "Uploaded",
      },
    ]),
  });
  view(<AdminDocuments account={admin} />);
  const link = await screen.findByRole("link", { name: "Open document" });
  expect(link.getAttribute("href")).toBe(
    apiBase + "/admin/doctors/doctor/credentials/MEDICAL_DEGREE/download",
  );
  expect(link.getAttribute("target")).toBe("_blank");
  expect(
    screen.queryByRole("heading", { name: "FEC reference documents" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "FEC reference documents" }),
  );
  expect(
    await screen.findByRole("heading", { name: "FEC reference documents" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Share document/ })).toBeNull();
});
it("prevents visit claims and links to signing when the manual acknowledgement is missing", () => {
  view(
    <AvailableVisits
      data={dashboard(doctor, {
        doctorDocumentsComplete: false,
        available: [{ ...visit, status: "AVAILABLE" }],
      })}
      act={vi.fn()}
      busy={false}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Open Documents" }).getAttribute("href"),
  ).toBe("/portal/documents");
  expect(
    (
      screen.getByRole("button", {
        name: /Review request/,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});
it("tells doctors to upload only the signed acknowledgement page and offers the welcome pack", async () => {
  reply("GET", {
    "/doctor-documents": ok([
      {
        id: "manual",
        title: "Practice manual",
        version: 1,
        requiresSignature: true,
        submitted: false,
        createdAt: "2026-12-15",
      },
    ]),
  });
  view(<DoctorResources />);
  expect(
    await screen.findByLabelText("Signed acknowledgement page"),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: /View your welcome pack/ })
      .getAttribute("href"),
  ).toBe(apiBase + "/resources/medical-officer-welcome");
  expect(
    screen.getByText(
      /Required signed documents must be submitted before you can accept visits/,
    ),
  ).toBeTruthy();
});

it("requires the online doctor registration as well as all seven supporting documents before admin approval", async () => {
  const specs = [
    {
      kind: "MEDICAL_DEGREE",
      field: "medicalDegree",
      title: "University Medical Certificate",
    },
    {
      kind: "MDCN_REGISTRATION",
      field: "mdcnRegistration",
      title: "MDCN Certificate of Registration",
    },
    {
      kind: "PRACTISING_LICENCE",
      field: "practisingLicence",
      title: "Practising licence",
    },
    { kind: "GOVERNMENT_ID", field: "governmentId", title: "Government ID" },
    { kind: "CURRICULUM_VITAE", field: "curriculumVitae", title: "CV" },
    {
      kind: "PROFESSIONAL_INDEMNITY",
      field: "professionalIndemnity",
      title: "Professional indemnity",
    },
    {
      kind: "PASSPORT_PHOTOGRAPH",
      field: "passportPhotograph",
      title: "Passport photograph",
    },
  ];
  reply("GET", {
    "/admin/doctors/{id}/registration": ok(registration),
    "/admin/doctors/{id}/credentials": ok({
      doctorId: doctor.id,
      name: doctor.name,
      credentialId: "FOLIO",
      reviewStatus: "PENDING",
      revision: 7,
      submittedAt: "2026-12-15",
      registrationSubmittedAt: null,
      requiredDocuments: specs.map((item) => ({
        ...item,
        detail: "Upload document",
      })),
      certificates: specs.map((item) => ({
        kind: item.kind,
        name: item.field + ".pdf",
        bytes: 100,
        format: "pdf",
      })),
    }),
  });
  const { DoctorCredentials } =
    await import("../../src/features/doctor-credentials/DoctorCredentials");
  view(<DoctorCredentials doctorId={doctor.id} />);
  await screen.findByRole("heading", { name: doctor.name });
  expect(screen.getAllByRole("link", { name: /Open / })).toHaveLength(7);
  expect(
    (
      screen.getByRole("button", {
        name: "Approve doctor",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

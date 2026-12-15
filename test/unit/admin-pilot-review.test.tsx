import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { DoctorResources } from "../../src/features/doctor-documents/DoctorResources";
import { AdminDocuments } from "../../src/features/files/AdminDocuments";
import { Register } from "../../src/features/auth/Register";
import { api } from "../../src/shared/api/client";
import { admin, doctor, ok, reply, view } from "../fixtures";
import { adminConsolePath } from "../../src/shared/lib/routes";
const sections = [
  {
    title: "Personal information",
    description: "Name details",
    fields: [
      {
        id: "surname",
        label: "Surname (last name)",
        type: "text",
        required: true,
      },
      { id: "first-name", label: "First name", type: "text", required: true },
      { id: "other-names", label: "Other names (optional)", type: "text" },
    ],
  },
];
const registration = {
  version: "internal-name-schema",
  revision: 3,
  email: doctor.email,
  recordedName: "Ibikunle Akerele",
  submittedAt: "2026-12-01T00:00:00Z",
  needsNameDetails: false,
  answers: { surname: "Akerele", "first-name": "Ibikunle" },
  sections,
};
it("shows surname and first name in their own correct rows without a duplicate applicant name", async () => {
  reply("GET", { "/admin/doctors/{id}/registration": ok(registration) });
  view(<DoctorRegistrationForm doctorId={doctor.id} />);
  expect(await screen.findByText("Akerele")).toBeTruthy();
  expect(screen.getByText("Ibikunle")).toBeTruthy();
  expect(screen.getByText("Surname (last name)").parentElement).toHaveProperty(
    "textContent",
    "Surname (last name)Akerele",
  );
  expect(screen.getByText("First name").parentElement).toHaveProperty(
    "textContent",
    "First nameIbikunle",
  );
  expect(screen.queryByText(/Applicant/)).toBeNull();
  expect(screen.queryByText(/Full name \(surname first\)/)).toBeNull();
  expect(screen.queryByText(/save a draft/i)).toBeNull();
});
it("identifies an unsubmitted registration as account prefills on the admin view", async () => {
  reply("GET", {
    "/admin/doctors/{id}/registration": ok({
      ...registration,
      submittedAt: null,
      answers: {},
      needsNameDetails: false,
    }),
  });
  view(<DoctorRegistrationForm doctorId={doctor.id} />);
  expect(await screen.findByText(/This doctor has not submitted/)).toBeTruthy();
  expect(screen.getByText("Ibikunle Akerele")).toBeTruthy();
});
it("lets an older submitted doctor confirm name parts without resubmitting their full form", async () => {
  reply("GET", {
    "/doctors/registration": ok({
      ...registration,
      answers: { qualification: "MBBS" },
      needsNameDetails: true,
    }),
  });
  reply("PATCH", {
    "/doctors/registration/name": ok({ ...registration, revision: 4 }),
  });
  view(<DoctorRegistrationForm />);
  fireEvent.change(await screen.findByLabelText("Surname (last name)"), {
    target: { value: "Akerele" },
  });
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value: "Ibikunle" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save name details" }));
  await waitFor(() =>
    expect(api.PATCH).toHaveBeenCalledWith("/doctors/registration/name", {
      body: {
        revision: 3,
        firstName: "Ibikunle",
        lastName: "Akerele",
        otherNames: "",
      },
    }),
  );
  expect(await screen.findByText("Akerele")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Submit registration" }),
  ).toBeNull();
});
it("keeps the source manual available before signing without showing technical version labels", async () => {
  reply("GET", {
    "/doctor-documents": ok([
      {
        id: "manual",
        title: "Practice manual",
        version: 2,
        requiresSignature: true,
        submitted: false,
        createdAt: "2026-12-15",
      },
    ]),
  });
  view(<DoctorResources />);
  expect(
    await screen.findByRole("link", { name: "Open document" }),
  ).toBeTruthy();
  expect(screen.getByLabelText("Signed acknowledgement page")).toBeTruthy();
  expect(screen.queryByText(/version 2/i)).toBeNull();
  expect(
    screen.getByLabelText(
      "This is my signed copy of the document provided above.",
    ),
  ).toBeTruthy();
});
it("shows signed returns in Documents only after a doctor submits one and supports enrolment-profile deep links", async () => {
  const row = {
    id: "signed",
    kind: "DOCTOR_SIGNED_DOCUMENT",
    title: "Practice manual · Signed acknowledgement",
    personName: doctor.name,
    personEmail: doctor.email,
    personRole: "DOCTOR",
    doctorId: doctor.id,
    recordedAt: "2026-12-15",
    status: "Returned signed copy",
    version: "Version 2",
  };
  const get = reply("GET", { "/admin/documents": ok([]) });
  view(
    <AdminDocuments account={admin} />,
    adminConsolePath + "/documents?search=" + encodeURIComponent(doctor.email),
  );
  expect(await screen.findByText("No matching records")).toBeTruthy();
  expect(screen.getByLabelText("Search records")).toHaveProperty(
    "value",
    doctor.email,
  );
  get.mockResolvedValue(ok([row]));
  fireEvent.click(screen.getByRole("button", { name: "Refresh records" }));
  const signedLink = await screen.findByRole("link", {
    name: "Open signed copy",
  });
  expect(signedLink.getAttribute("href")).toMatch(
    /\/doctor-document-submissions\/signed\/preview$/,
  );
  expect(signedLink.getAttribute("target")).toBe("_blank");
  expect(signedLink.getAttribute("rel")).toBe("noopener noreferrer");
  expect(screen.queryByText("Version 2")).toBeNull();
});
it("does not guess name parts from a Google display name when provider name parts are absent", () => {
  view(
    <Register
      account={null}
      onAccount={() => {}}
      googleProfile={{ name: "Ibikunle Akerele", email: doctor.email }}
    />,
    "/google/onboarding?role=doctor",
  );
  expect(screen.getByLabelText("First name")).toHaveProperty("value", "");
  expect(screen.getByLabelText("Surname (last name)")).toHaveProperty(
    "value",
    "",
  );
  expect(screen.getByText(/Google account: Ibikunle Akerele/)).toBeTruthy();
});

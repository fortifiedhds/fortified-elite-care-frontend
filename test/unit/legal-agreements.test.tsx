import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { LegalDocument } from "../../src/features/legal/LegalDocument";
import terms from "../../src/features/legal/website-terms.json";
import privacy from "../../src/features/legal/privacy-notice.json";
import { PatientAgreements } from "../../src/features/agreements/PatientAgreements";
import { DoctorResources } from "../../src/features/doctor-documents/DoctorResources";
import { AdminDocuments } from "../../src/features/files/AdminDocuments";
import * as client from "../../src/shared/api/client";
import { admin, patient, ok, fail, reply, view } from "../fixtures";
const agreement = {
  id: "patient-sla",
  title: "Fortified Elite Care Service Level Agreement",
  submitted: false,
};
describe("published legal documents", () => {
  it.each([
    ["terms", terms, 23],
    ["privacy", privacy, 17],
  ] as const)(
    "preserves every supplied %s section and paragraph with working contents anchors",
    (kind, document, count) => {
      view(<LegalDocument kind={kind} />);
      const article = screen.getByRole("article", { name: document.title });
      expect(document.sections).toHaveLength(count);
      expect(
        within(article).getAllByRole("heading", { level: 2 }),
      ).toHaveLength(count);
      const paragraphs = Array.from(article.querySelectorAll("p")).map(
        (p) => p.textContent,
      );
      for (const section of document.sections) {
        expect(article.querySelector(`#${section.id}`)).toBeTruthy();
        for (const paragraph of section.paragraphs)
          expect(paragraphs).toContain(paragraph);
      }
      const contents = screen.getByRole("navigation", {
        name: `${document.title} contents`,
      });
      expect(
        within(contents)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual(document.sections.map((s) => `#${s.id}`));
    },
  );
});
describe("agreement download and signed returns", () => {
  it("opens the patient PDF in a new tab and offers full-document or completed-page uploads", async () => {
    reply("GET", { "/patient-agreements": ok([agreement]) });
    view(<PatientAgreements />);
    const link = await screen.findByRole("link", {
      name: "Open agreement (PDF)",
    });
    expect(link.getAttribute("href")).toBe(
      `${client.apiBase}/patient-agreements/${agreement.id}/download`,
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(
      screen.getByText(/whole document or only the completed and signed pages/),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Completed and signed agreement"),
    ).toBeTruthy();
  });
  it("requires a file and confirmation before returning the agreement through secure multipart upload", async () => {
    let submitted = false;
    reply("GET", {
      "/patient-agreements": () =>
        ok([
          {
            ...agreement,
            submitted,
            submissionId: submitted ? "signed-copy" : undefined,
          },
        ]),
    });
    const upload = vi
      .spyOn(client, "secureFetch")
      .mockImplementation(async () => {
        submitted = true;
        return new Response("true", {
          status: 201,
          headers: { "content-type": "application/json" },
        });
      });
    view(<PatientAgreements />);
    const input = await screen.findByLabelText(
      "Completed and signed agreement",
    );
    const user = userEvent.setup();
    const file = new File(
      ["%PDF-1.7 completed signed pages"],
      "signed-pages.pdf",
      { type: "application/pdf" },
    );
    await user.upload(input, file);
    await user.click(
      screen.getByRole("button", { name: "Submit signed agreement" }),
    );
    expect(upload).not.toHaveBeenCalled();
    await user.click(screen.getByRole("checkbox"));
    fireEvent.submit(input.closest("form")!);
    await screen.findByText(/safely saved and shared with the care team/);
    const [path, options] = upload.mock.calls[0];
    expect(path).toBe(
      `${client.apiBase}/patient-agreements/${agreement.id}/signed`,
    );
    expect(options).toMatchObject({ method: "POST", credentials: "include" });
    expect((options?.body as FormData).get("file")).toBeInstanceOf(File);
    expect(
      (
        await screen.findByRole("link", { name: "Open your signed copy" })
      ).getAttribute("href"),
    ).toBe(
      `${client.apiBase}/patient-agreement-submissions/signed-copy/preview`,
    );
    expect(
      screen.queryByRole("button", { name: "Submit signed agreement" }),
    ).toBeNull();
  });
  it("retains the upload form after a provider error and offers retryable loading errors", async () => {
    reply("GET", { "/patient-agreements": ok([agreement]) });
    vi.spyOn(client, "secureFetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "The file could not be uploaded. Please try again.",
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      ),
    );
    view(<PatientAgreements />);
    const input = await screen.findByLabelText(
      "Completed and signed agreement",
    );
    const user = userEvent.setup();
    await user.upload(
      input,
      new File(["%PDF-1.7"], "signed.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("checkbox"));
    fireEvent.submit(input.closest("form")!);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Submit signed agreement" }),
    ).toBeTruthy();
  });
  it("provides read-only reference access to admins, with no upload controls", async () => {
    reply("GET", { "/patient-agreements": ok([agreement]) });
    view(<PatientAgreements admin />);
    await screen.findByRole("link", { name: "Open agreement (PDF)" });
    expect(
      screen.queryByLabelText("Completed and signed agreement"),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Submit signed agreement" }),
    ).toBeNull();
  });
  it("lists returned patient agreements in admin Documents and opens their secure preview", async () => {
    reply("GET", {
      "/admin/documents": ok([
        {
          id: "signed-copy",
          kind: "PATIENT_SIGNED_AGREEMENT",
          title: agreement.title,
          personName: patient.name,
          personEmail: patient.email,
          personRole: "PATIENT",
          patientId: patient.id,
          recordedAt: "2099-06-15T10:00:00Z",
          version: "1",
          status: "Returned signed copy",
          downloadPath: "/patient-agreement-submissions/signed-copy/preview",
        },
      ]),
    });
    view(<AdminDocuments account={admin} />);
    const link = await screen.findByRole("link", {
      name: "Open signed agreement",
    });
    expect(link.getAttribute("href")).toBe(
      `${client.apiBase}/patient-agreement-submissions/signed-copy/preview`,
    );
    expect(screen.getByText(patient.email)).toBeTruthy();
    await userEvent.selectOptions(
      screen.getByLabelText("Document type"),
      "PATIENT_SIGNED_AGREEMENT",
    );
    expect(screen.getByText(agreement.title)).toBeTruthy();
  });
  it("lets doctors reopen the exact returned signed document", async () => {
    reply("GET", {
      "/doctor-documents": ok([
        {
          id: "doctor-sla",
          title: "Medical Officer Agreement",
          version: 1,
          createdAt: "2099-06-01",
          requiresSignature: true,
          submitted: true,
          submissionId: "doctor-return",
        },
      ]),
    });
    view(<DoctorResources />);
    expect(
      (
        await screen.findByRole("link", { name: "Open your signed copy" })
      ).getAttribute("href"),
    ).toBe(
      `${client.apiBase}/doctor-document-submissions/doctor-return/preview`,
    );
  });
  it("shows an accessible retry option when agreements fail to load", async () => {
    reply("GET", {
      "/patient-agreements": fail(503, "Temporarily unavailable"),
    });
    view(<PatientAgreements />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

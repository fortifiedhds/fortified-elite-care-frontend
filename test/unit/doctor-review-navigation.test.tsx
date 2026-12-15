import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { Portal } from "../../src/features/portal/Portal";
import { DoctorResources } from "../../src/features/doctor-documents/DoctorResources";
import { adminConsolePath } from "../../src/shared/lib/routes";
import { admin, dashboard, doctor, fail, ok, reply, view } from "../fixtures";

const credentials = {
  doctorId: doctor.id,
  name: doctor.name,
  credentialId: "MDCN-TEST",
  reviewStatus: "APPROVED",
  revision: 1,
  submittedAt: "2026-12-14T10:00:00Z",
  certificates: [],
};

it.each([adminConsolePath, "/portal"])(
  "provides a safe doctor-list back link for a direct profile visit under %s, even when certificates fail to load",
  async (basePath) => {
    reply("GET", {
      "/dashboard": ok(dashboard(admin)),
      "/admin/doctors/{id}/credentials": fail(503, "Temporarily unavailable"),
    });
    view(
      <Portal account={admin} onSignOut={vi.fn()} basePath={basePath} />,
      basePath + "/enrolments/doctor/credentials",
    );
    expect(
      screen
        .getByRole("link", { name: "Back to enrolments" })
        .getAttribute("href"),
    ).toBe(basePath + "/enrolments?role=DOCTOR");
    await screen.findByText(/We couldn’t complete your request/);
    expect(
      screen.getByRole("link", { name: "Back to enrolments" }),
    ).toBeTruthy();
  },
);

it.each([
  ["APPROVED", "role=DOCTOR&status=APPROVED&search=Test&page=2"],
  ["PENDING", "role=DOCTOR&status=PENDING&search=Test&page=2"],
  ["APPROVED", ""],
] as const)(
  "returns from a %s doctor's profile to the original enrolment filters (%s)",
  async (reviewStatus, query) => {
    const get = reply("GET", {
      "/dashboard": ok(dashboard(admin)),
      "/admin/enrolments": ok({
        items: [
          {
            ...doctor,
            reviewStatus,
            area: "Central",
            credentialsSubmitted: true,
          },
        ],
        total: 30,
        page: query ? 2 : 1,
        pageSize: 25,
      }),
      "/admin/doctors/{id}/credentials": ok({ ...credentials, reviewStatus }),
    });
    const original =
      adminConsolePath + "/enrolments" + (query ? "?" + query : "");
    view(
      <Portal
        account={admin}
        onSignOut={vi.fn()}
        basePath={adminConsolePath}
      />,
      original,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("link", {
        name:
          reviewStatus === "APPROVED"
            ? "View registration and documents"
            : "Review registration and documents",
      }),
    );
    const back = await screen.findByRole("link", {
      name: "Back to enrolments",
    });
    expect(back.getAttribute("href")).toBe(original);
    await user.click(back);
    await screen.findByRole("heading", { name: doctor.name });
    expect(
      (screen.getByLabelText("Account type") as HTMLSelectElement).value,
    ).toBe(query ? "DOCTOR" : "ALL");
    expect((screen.getByLabelText("Show") as HTMLSelectElement).value).toBe(
      query ? reviewStatus : "ALL",
    );
    expect(
      (screen.getByLabelText("Find a person") as HTMLInputElement).value,
    ).toBe(query ? "Test" : "");
    await waitFor(() => {
      const listRequests = (
        get.mock.calls as unknown as [string, unknown][]
      ).filter(([path]) => path === "/admin/enrolments");
      expect(listRequests.length).toBeGreaterThan(1);
      expect(listRequests.at(-1)?.[1]).toEqual(
        expect.objectContaining({
          params: {
            query: expect.objectContaining({
              page: query ? 2 : 1,
              role: query ? "DOCTOR" : "ALL",
            }),
          },
        }),
      );
    });
  },
);

it("keeps original FEC documents in a clearly labelled reference section without implying a doctor signed them", async () => {
  const get = reply("GET", {});
  view(<DoctorResources admin />, adminConsolePath + "/documents");
  expect(
    screen.getByRole("heading", { name: "FEC reference documents" }),
  ).toBeTruthy();
  expect(
    screen.getByText(
      /Signed copies returned by doctors appear in Submitted records/,
    ),
  ).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /Signed copies/ })).toBeNull();
  expect(screen.queryByLabelText("Document title")).toBeNull();
  await screen.findByText("No FEC documents are available yet.");
  expect(
    (get.mock.calls as unknown as [string, unknown][]).some(
      ([path]) => path === "/admin/doctor-document-submissions",
    ),
  ).toBe(false);
});

it("makes FEC reference documents read-only", async () => {
  reply("GET", {});
  view(<DoctorResources admin />, adminConsolePath + "/documents");
  expect(screen.getByText(/Original documents provided by FEC/)).toBeTruthy();
  expect(screen.queryByLabelText("Document title")).toBeNull();
  expect(document.querySelector('input[type="file"]')).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Share document with doctors" }),
  ).toBeNull();
  await screen.findByText("No FEC documents are available yet.");
});

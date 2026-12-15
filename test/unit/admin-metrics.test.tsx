import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AdminMetrics } from "../../src/features/portal/admin/AdminMetrics";
import { Enrolments } from "../../src/features/portal/admin/Enrolments";
import { Portal } from "../../src/features/portal/Portal";
import {
  admin,
  dashboard,
  fail,
  ok,
  reply,
  runAction,
  view,
} from "../fixtures";

const population = {
  totalUsers: 1234,
  patients: 900,
  doctors: 300,
  approvedPatients: 600,
  approvedDoctors: 250,
  pendingPatients: 300,
  pendingDoctors: 50,
  incompleteRegistrations: 100,
  completedUnpaid: 150,
  completedPaid: 650,
};
const totals = { population, upcomingVisits: 140, extraRequestsInReview: 75 };
function count(label: string) {
  return screen.getByText(label).closest("article")!.querySelector("strong")!
    .textContent;
}

it("shows full totals and approval breakdowns independently of limited loaded dashboard rows", () => {
  view(<AdminMetrics data={dashboard(admin, { adminMetrics: totals })} />);
  expect(count("Total users")).toBe("1,234");
  expect(count("Patients")).toBe("900");
  expect(count("Doctors")).toBe("300");
  expect(count("Pending enrolments")).toBe("350");
  expect(count("Enrolment complete · unpaid")).toBe("150");
  expect(count("Upcoming visits")).toBe("140");
  expect(screen.getByText("600 approved · 300 pending")).toBeTruthy();
  expect(screen.getByText(/Includes administrator accounts/)).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Doctors" }).getAttribute("href"),
  ).toBe("/portal/enrolments?role=DOCTOR");
});
it("hides unauthorised categories even if a stale response contains population or extra-request totals", () => {
  view(
    <AdminMetrics
      data={dashboard(
        { ...admin, adminPermissions: ["VISITS_MANAGE"] },
        { adminMetrics: totals },
      )}
    />,
  );
  expect(screen.queryByText("Total users")).toBeNull();
  expect(screen.queryByText("Patients")).toBeNull();
  expect(screen.queryByText("Extra requests in review")).toBeNull();
  expect(count("Upcoming visits")).toBe("140");
});
it("displays valid zero totals and never invents totals from the recent account queue when totals are unavailable", () => {
  const empty = Object.fromEntries(
    Object.keys(population).map((key) => [key, 0]),
  ) as typeof population;
  const first = view(
    <AdminMetrics
      data={dashboard(admin, { adminMetrics: { population: empty } })}
    />,
  );
  expect(count("Patients")).toBe("0");
  first.unmount();
  view(<AdminMetrics data={dashboard(admin)} />);
  expect(screen.queryByText("Total users")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain(
    "totals are unavailable",
  );
});
it("dashboard payment metrics open the matching enrolment filter", async () => {
  const get = reply("GET", {
    "/dashboard": ok(dashboard(admin, { adminMetrics: totals })),
    "/admin/enrolments": ok({ items: [], total: 0, page: 1, pageSize: 25 }),
  });
  view(<Portal account={admin} onSignOut={vi.fn()} />, "/portal");
  await userEvent
    .setup()
    .click(
      await screen.findByRole("link", { name: "Enrolment complete · unpaid" }),
    );
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      "/admin/enrolments",
      expect.objectContaining({
        params: {
          query: expect.objectContaining({
            role: "PATIENT",
            progress: "UNPAID",
            page: 1,
          }),
        },
      }),
    ),
  );
  expect(
    (screen.getByLabelText("Enrolment progress") as HTMLSelectElement).value,
  ).toBe("UNPAID");
});
it("approved doctors remain searchable with identity and profile links, and filters survive the URL", async () => {
  const record = {
    id: "doctor",
    name: "Approved Full Doctor Name",
    email: "approved@example.test",
    role: "DOCTOR",
    reviewStatus: "APPROVED",
    area: "Central",
    credentialsSubmitted: true,
  };
  const get = reply("GET", {
    "/admin/enrolments": ok({
      items: [record],
      total: 1,
      page: 1,
      pageSize: 25,
    }),
  });
  view(
    <Enrolments data={dashboard(admin)} act={runAction} busy={false} />,
    "/portal/enrolments?role=DOCTOR&status=APPROVED",
  );
  await screen.findByRole("heading", { name: record.name });
  expect(
    screen.getByRole("link", { name: record.email }).getAttribute("href"),
  ).toBe("mailto:" + record.email);
  expect(
    screen
      .getByRole("link", { name: "View registration and documents" })
      .getAttribute("href"),
  ).toBe("/portal/enrolments/doctor/credentials");
  expect(get).toHaveBeenCalledWith(
    "/admin/enrolments",
    expect.objectContaining({
      params: {
        query: expect.objectContaining({ role: "DOCTOR", status: "APPROVED" }),
      },
    }),
  );
});
it("a failed full registry request does not substitute a misleading partial dashboard list", async () => {
  reply("GET", { "/admin/enrolments": fail(503, "Synthetic unavailable") });
  view(
    <Enrolments
      data={dashboard(admin, {
        enrolments: [
          {
            id: "partial",
            name: "Partial account that must not appear",
            role: "PATIENT",
            reviewStatus: "APPROVED",
            area: "Central",
          },
        ],
      })}
      act={runAction}
      busy={false}
    />,
  );
  await screen.findByRole("alert");
  expect(
    screen.queryByRole("heading", {
      name: "Partial account that must not appear",
    }),
  ).toBeNull();
  expect(screen.queryByText("No matching accounts")).toBeNull();
});

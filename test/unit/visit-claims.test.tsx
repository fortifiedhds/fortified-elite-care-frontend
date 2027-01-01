import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { AvailableVisits } from "../../src/features/portal/doctor/AvailableVisits";
import { AdminVisits } from "../../src/features/portal/admin/VisitManagement";
import {
  useVisitClaims,
  VisitClaims,
} from "../../src/features/scheduling/VisitClaims";
import {
  admin,
  doctor,
  patient,
  pending,
  dashboard,
  visit,
  view,
  reply,
  ok,
  fail,
  runAction,
} from "../fixtures";
const available = {
  ...visit,
  status: "AVAILABLE" as const,
  doctorId: undefined,
  doctorName: undefined,
};
const claim = {
  id: "claim",
  visitId: visit.id,
  doctorId: doctor.id,
  date: visit.date,
  area: visit.area,
  proposedAt: "2099-06-15T09:00:00Z",
  requestedAt: "2099-06-01T09:00:00Z",
  status: "PENDING" as const,
  doctorName: doctor.name,
  patientName: patient.name,
};
function Claims({ admin = false }: { admin?: boolean }) {
  const resource = useVisitClaims();
  return <VisitClaims resource={resource} admin={admin} />;
}
describe("visit claim approval", () => {
  it("only admins can release a requested visit, without requiring a doctor", async () => {
    reply("GET", {});
    const post = reply("POST", { "/admin/visits/{id}/open-claims": ok(true) });
    view(
      <AdminVisits
        data={dashboard(admin, {
          visits: [{ ...available, status: "REQUESTED" }],
        })}
        act={runAction}
        busy={false}
      />,
    );
    expect(screen.getByText("Awaiting care team")).toBeTruthy();
    await userEvent.click(
      screen.getByRole("button", { name: "Make available for doctors" }),
    );
    expect(post).toHaveBeenCalledWith("/admin/visits/{id}/open-claims", {
      params: { path: { id: visit.id } },
    });
  });
  it("hides release and claim review actions from administrators without visit permission", () => {
    reply("GET", {});
    view(
      <AdminVisits
        data={dashboard(
          { ...admin, adminPermissions: [] },
          { visits: [{ ...available, status: "REQUESTED" }] },
        )}
        act={runAction}
        busy={false}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Make available for doctors" }),
    ).toBeNull();
    expect(screen.queryByText("Doctor claim review")).toBeNull();
  });
  it("submits a proposed time for approval and then prevents a duplicate pending offer", async () => {
    let claims: (typeof claim)[] = [];
    reply("GET", { "/visit-claims": () => ok(claims) });
    const post = reply("POST", {
      "/visits/{id}/claim": () => {
        claims = [claim];
        return ok(true, 201);
      },
    });
    const act = vi.fn(async (fn: () => Promise<unknown>, _message: string) =>
      runAction(fn),
    );
    view(
      <AvailableVisits
        data={dashboard(doctor, { available: [available] })}
        act={act}
        busy={false}
      />,
    );
    const user = userEvent.setup();
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Review request",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    await user.click(screen.getByRole("button", { name: "Review request" }));
    fireEvent.change(
      screen.getByLabelText("Proposed appointment time (Africa/Lagos)"),
      { target: { value: "10:00" } },
    );
    await user.click(
      screen.getByRole("button", { name: "Send claim request" }),
    );
    expect(post).toHaveBeenCalledWith("/visits/{id}/claim", {
      params: { path: { id: visit.id } },
      body: { time: "10:00" },
    });
    expect(act.mock.calls[0][1]).toBe(
      "Your claim has been sent for admin approval.",
    );
    expect(
      await screen.findByText("Your claim is awaiting admin approval."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Review request" })).toBeNull();
    expect(screen.queryByText(patient.name)).toBeNull();
  });
  it("does not fetch private claim records or enable claims for pending doctors", async () => {
    const get = reply("GET", {});
    view(
      <AvailableVisits
        data={dashboard(pending(doctor), { available: [] })}
        act={runAction}
        busy={false}
      />,
    );
    await screen.findByText("You haven’t sent a claim request yet.");
    expect(get).not.toHaveBeenCalled();
  });
  it("requires a rejection reason and sends it to the claim decision endpoint", async () => {
    reply("GET", { "/visit-claims": ok([claim]) });
    const post = reply("POST", {
      "/admin/visit-claims/{id}/decision": ok(true),
    });
    view(<Claims admin />);
    await screen.findByText(`${doctor.name} · ${patient.name}`);
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Decision"), "REJECT");
    const reason = screen.getByLabelText(
      "Reason for rejection",
    ) as HTMLTextAreaElement;
    expect(reason.required).toBe(true);
    expect(reason.minLength).toBe(5);
    expect(screen.queryByLabelText("Confirmed time (Africa/Lagos)")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Reject claim" }));
    expect(post).not.toHaveBeenCalled();
    await user.type(reason, "Another doctor has been selected for this visit.");
    await user.click(screen.getByRole("button", { name: "Reject claim" }));
    expect(post).toHaveBeenCalledWith("/admin/visit-claims/{id}/decision", {
      params: { path: { id: claim.id } },
      body: {
        action: "REJECT",
        decision: "Another doctor has been selected for this visit.",
      },
    });
  });
  it("approves the claim using a confirmed appointment time", async () => {
    reply("GET", { "/visit-claims": ok([claim]) });
    const post = reply("POST", {
      "/admin/visit-claims/{id}/decision": ok(true),
    });
    view(<Claims admin />);
    const time = (await screen.findByLabelText(
      "Confirmed time (Africa/Lagos)",
    )) as HTMLInputElement;
    expect(time.value).toBe("10:00");
    fireEvent.change(time, { target: { value: "11:30" } });
    await userEvent.click(
      screen.getByRole("button", { name: "Approve claim and assign" }),
    );
    expect(post).toHaveBeenCalledWith("/admin/visit-claims/{id}/decision", {
      params: { path: { id: claim.id } },
      body: { action: "APPROVE", time: "11:30" },
    });
  });
  it("shows a failed or stale decision without removing the pending claim", async () => {
    reply("GET", { "/visit-claims": ok([claim]) });
    reply("POST", {
      "/admin/visit-claims/{id}/decision": fail(
        409,
        "This visit was assigned. Refresh the claim requests.",
      ),
    });
    view(<Claims admin />);
    await screen.findByText(`${doctor.name} · ${patient.name}`);
    await userEvent.click(
      screen.getByRole("button", { name: "Approve claim and assign" }),
    );
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "This visit was assigned. Refresh the claim requests.",
    );
    expect(screen.getByText("Awaiting admin approval")).toBeTruthy();
  });
  it("shows the rejection reason and approved-assignment link to the doctor", async () => {
    reply("GET", {
      "/visit-claims": ok([
        {
          ...claim,
          status: "REJECTED",
          decision: "We need a doctor closer to this address.",
        },
        { ...claim, id: "approved", status: "APPROVED" },
      ]),
    });
    view(<Claims />);
    expect(await screen.findByText(/We need a doctor closer/)).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "View assigned visit" })
        .getAttribute("href"),
    ).toBe(`/portal/assigned/${visit.id}`);
    expect(screen.queryByLabelText("Decision")).toBeNull();
  });
  it("keeps failed claim loading visible and offers a refresh", async () => {
    reply("GET", { "/visit-claims": fail(503, "Unavailable") });
    view(<Claims />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Refresh claims" })).toBeTruthy();
  });
});

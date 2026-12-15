import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SignedInDevices } from "../../src/features/settings/SignedInDevices";
import { Portal } from "../../src/features/portal/Portal";
import { adminConsolePath } from "../../src/shared/lib/admin";
import {
  admin,
  patient,
  doctor,
  dashboard,
  fail,
  ok,
  reply,
  view,
} from "../fixtures";

const sessions = [
  {
    device: "Chrome on Windows",
    current: true,
    signedInAt: "2026-12-15T10:00:00Z",
  },
  {
    device: "Safari on iPhone",
    current: false,
    signedInAt: "2026-12-15T09:00:00Z",
  },
];

it.each([patient, doctor, admin])(
  "shows signed-in browsers in $role settings before global sign-out",
  async (account) => {
    reply("GET", {
      "/dashboard": ok(dashboard(account)),
      "/auth/security": ok({
        hasPassword: true,
        googleLinked: false,
        emailVerified: true,
      }),
      "/auth/sessions": ok(sessions),
    });
    const basePath = account.role === "ADMIN" ? adminConsolePath : "/portal";
    view(
      <Portal account={account} onSignOut={vi.fn()} basePath={basePath} />,
      basePath + "/settings",
    );
    const device = await screen.findByText("Chrome on Windows");
    const row = device.closest("li")!;
    expect(within(row).getByText("This browser")).toBeTruthy();
    expect(row.querySelector("time")?.getAttribute("datetime")).toBe(
      sessions[0].signedInAt,
    );
    expect(
      within(screen.getByText("Safari on iPhone").closest("li")!).queryByText(
        "This browser",
      ),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Sign out all devices" }),
    ).toBeTruthy();
  },
);

it("refreshes the list after another browser is signed out", async () => {
  const get = reply("GET", { "/auth/sessions": ok(sessions) });
  view(<SignedInDevices />);
  await screen.findByText("Safari on iPhone");
  get.mockResolvedValue(ok([sessions[0]]));
  fireEvent.click(screen.getByRole("button", { name: "Refresh devices" }));
  await screen.findByText("Chrome on Windows");
  expect(screen.queryByText("Safari on iPhone")).toBeNull();
});

it("keeps legacy sessions readable without inventing sign-in dates", async () => {
  reply("GET", {
    "/auth/sessions": ok([
      { device: "Browser details unavailable", current: false },
    ]),
  });
  view(<SignedInDevices />);
  const row = (await screen.findByText("Browser details unavailable")).closest(
    "li",
  )!;
  expect(row.querySelector("time")).toBeNull();
  expect(row.textContent).not.toContain("Invalid Date");
});

it("offers retry with friendly feedback when devices cannot be loaded", async () => {
  const get = reply("GET", {
    "/auth/sessions": fail(503, "internal database failure"),
  });
  view(<SignedInDevices />);
  expect((await screen.findByRole("alert")).textContent).not.toMatch(
    /database|internal/,
  );
  get.mockResolvedValue(ok(sessions));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Chrome on Windows")).toBeTruthy();
});

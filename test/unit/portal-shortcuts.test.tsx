import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Portal } from "../../src/features/portal/Portal";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { adminConsolePath } from "../../src/shared/lib/routes";
import {
  admin,
  dashboard,
  doctor,
  ok,
  patient,
  pending,
  reply,
  view,
} from "../fixtures";

afterEach(() => vi.unstubAllGlobals());

it("recovers a viewport change between initial render and mobile-menu listener setup", async () => {
  const media = (matches: boolean) => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValueOnce(media(false)).mockReturnValue(media(true)),
  );
  reply("GET", { "/dashboard": ok(dashboard(doctor)) });
  view(
    <Portal account={doctor} onSignOut={vi.fn()} />,
    "/portal/notifications",
  );
  await screen.findByRole("heading", { name: "Notifications" });
  expect(
    within(header()).queryByRole("button", { name: "Sign out" }),
  ).toBeNull();
  fireEvent.click(
    within(header()).getByRole("button", { name: "Open portal navigation" }),
  );
  expect(
    within(document.getElementById("portal-navigation")!).getByRole("button", {
      name: "Sign out",
    }),
  ).toBeTruthy();
});
const notification = {
  id: "notice",
  message: "Your appointment is confirmed.",
  availableAt: "2026-12-01T12:00:00Z",
  read: false,
};
function header() {
  return screen
    .getByRole("link", { name: "Fortified Elite Care home" })
    .closest("header")!;
}
it.each([patient, doctor, admin])(
  "provides a role-correct notification shortcut and full accessible unread count for $role",
  async (account) => {
    const base = account.role === "ADMIN" ? adminConsolePath : "/portal";
    reply("GET", {
      "/dashboard": ok(
        dashboard(account, {
          unreadNotifications: 123,
          notifications: [notification],
        }),
      ),
    });
    view(
      <Portal account={account} onSignOut={vi.fn()} basePath={base} />,
      base + "/notifications",
    );
    const link = await within(header()).findByRole("link", {
      name: "Notifications, 123 unread",
    });
    expect(link.getAttribute("href")).toBe(base + "/notifications");
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(within(link).getByText("99+").getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(
      within(header()).queryByRole("link", { name: /wallet/i }),
    ).toBeNull();
  },
);
it("removes the badge after a notification is marked read", async () => {
  let read = false;
  reply("GET", {
    "/dashboard": () =>
      ok(
        dashboard(doctor, {
          unreadNotifications: read ? 0 : 1,
          notifications: [{ ...notification, read }],
        }),
      ),
  });
  reply("PATCH", {
    "/notifications/{id}/read": () => {
      read = true;
      return ok(true);
    },
  });
  view(
    <Portal account={doctor} onSignOut={vi.fn()} />,
    "/portal/notifications",
  );
  await within(header()).findByRole("link", {
    name: "Notifications, 1 unread",
  });
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "Mark as read" }));
  await waitFor(() =>
    expect(
      within(header())
        .getByRole("link", { name: "Notifications" })
        .querySelector(".portal-notification-badge"),
    ).toBeNull(),
  );
});
it("can clear older unread notifications outside the latest notification page", async () => {
  let unread = 41;
  reply("GET", {
    "/dashboard": () =>
      ok(
        dashboard(doctor, {
          unreadNotifications: unread,
          notifications: [{ ...notification, read: unread === 0 }],
        }),
      ),
  });
  const patch = reply("PATCH", {
    "/notifications/read-all": () => {
      unread = 0;
      return ok(true);
    },
  });
  view(
    <Portal account={doctor} onSignOut={vi.fn()} />,
    "/portal/notifications",
  );
  await within(header()).findByRole("link", {
    name: "Notifications, 41 unread",
  });
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Mark all as read" }));
  await waitFor(() =>
    expect(
      within(header())
        .getByRole("link", { name: "Notifications" })
        .querySelector(".portal-notification-badge"),
    ).toBeNull(),
  );
  expect(patch).toHaveBeenCalledWith("/notifications/read-all");
});
it("keeps the mobile hamburger last and closes its menu when the bell is used", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  reply("GET", {
    "/dashboard": ok(
      dashboard(doctor, {
        unreadNotifications: 1,
        notifications: [notification],
      }),
    ),
  });
  view(<Portal account={doctor} onSignOut={vi.fn()} />, "/portal/assigned");
  const bell = await within(header()).findByRole("link", {
    name: "Notifications, 1 unread",
  });
  const toggle = within(header()).getByRole("button", {
    name: "Open portal navigation",
  });
  expect(toggle.parentElement?.lastElementChild).toBe(toggle);
  expect(
    within(header()).queryByRole("button", { name: "Sign out" }),
  ).toBeNull();
  fireEvent.click(toggle);
  expect(document.getElementById("portal-navigation")?.hidden).toBe(false);
  fireEvent.click(bell);
  await screen.findByRole("heading", { name: "Notifications" });
  expect(document.getElementById("portal-navigation")?.hidden).toBe(true);
  expect(document.body.style.overflow).toBe("");
});
it.each([doctor, pending(doctor)])(
  "shows a wallet overview shortcut only to approved doctors ($reviewStatus)",
  async (account) => {
    reply("GET", { "/dashboard": ok(dashboard(account)) });
    view(<Portal account={account} onSignOut={vi.fn()} />);
    await screen.findByRole("heading", { name: "Welcome, " + account.name });
    const link = screen.queryByRole("link", { name: "Open wallet" });
    if (account.reviewStatus === "APPROVED")
      expect(link?.getAttribute("href")).toBe("/portal/wallet");
    else expect(link).toBeNull();
  },
);
it.each([undefined, "doctor-id"])(
  "does not add a bank review warning to a submitted registration (%s)",
  async (doctorId) => {
    const form = {
      version: "v1",
      revision: 1,
      submittedAt: "2027-01-01T10:00:00Z",
      bankEntryMode: "MANUAL",
      email: "doctor@example.test",
      answers: { "bank-name": "Synthetic Bank" },
      sections: [
        {
          title: "Bank details",
          description: "Details",
          fields: [{ id: "bank-name", label: "Bank name", type: "text" }],
        },
      ],
    };
    reply("GET", {
      "/doctors/registration": ok(form),
      "/admin/doctors/{id}/registration": ok(form),
    });
    view(<DoctorRegistrationForm doctorId={doctorId} />);
    await screen.findByText("Synthetic Bank");
    expect(
      screen.queryByText(
        /bank-verified|bank verification pending|Check these details with the doctor|care team may contact you to confirm/i,
      ),
    ).toBeNull();
  },
);

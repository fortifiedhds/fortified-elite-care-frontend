import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../../src/app/App";
import { AccountHelp } from "../../src/features/auth/AccountHelp";
import { Login } from "../../src/features/auth/Login";
import { Register } from "../../src/features/auth/Register";
import { PublicHome } from "../../src/features/public/PublicHome";
import { PublicPage } from "../../src/features/public/PublicPage";
import { api, messageFor, readResponse } from "../../src/shared/api/client";
import { dateLabel } from "../../src/shared/lib/dates";
import {
  dashboard,
  doctor,
  fail,
  ok,
  patient,
  pending,
  reply,
  signupChallenge,
  today,
  view,
} from "../fixtures";

describe("app entry and public navigation", () => {
  it("checks the session before redirecting an unauthenticated private route", async () => {
    let resolve: (result: ReturnType<typeof fail>) => void = () => {};
    reply("GET", {
      "/auth/me": () =>
        new Promise((done) => {
          resolve = done;
        }),
    });
    view(<App />, "/portal");
    expect(screen.getByRole("status").textContent).toMatch(
      /Checking your session/,
    );
    resolve(fail(401, "Sign in to continue."));
    await screen.findByRole("heading", { name: "Sign in to your portal." });
    expect(screen.getByLabelText("Current route").textContent).toBe("/login");
  });

  it("opens the role workspace for an authenticated session", async () => {
    reply("GET", { "/auth/me": ok(patient), "/dashboard": ok(dashboard()) });
    view(<App />, "/portal");
    await screen.findByRole("heading", { name: "Welcome, Test Patient" });
    expect(
      within(
        screen
          .getByRole("heading", { name: "Care permissions" })
          .closest("article")!,
      )
        .getByRole("link", { name: "Open form" })
        .getAttribute("href"),
    ).toBe("/portal/consent");
  });

  it("handles unknown routes with a link back to the homepage", () => {
    reply("GET", { "/auth/me": ok(null) });
    view(<App />, "/missing");
    expect(
      screen.getByRole("heading", { name: /Let’s get you.*back to care/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Back to home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("toggles mobile navigation and switches the account link when signed in", async () => {
    const user = userEvent.setup();
    view(<PublicHome signedIn />, "/");
    const menu = screen.getByRole("button", { name: "Open navigation" });
    await user.click(menu);
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByRole("link", { name: "My portal" }).getAttribute("href"),
    ).toBe("/portal");
    await user.click(screen.getByRole("button", { name: "Close navigation" }));
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(
      screen
        .getAllByRole("link", { name: "Start patient enrolment" })[0]
        .getAttribute("href"),
    ).toBe("/register?role=patient");
    const question = screen.getByText("Who is Fortified Elite Care for?");
    await user.click(question);
    expect(question.closest("details")?.open).toBe(true);
  });

  it.each([
    ["about", /Dignity and independence/],
    ["how-it-works", /From your first form/],
    ["services", /Care that meets you/],
    ["for-families", /A familiar place/],
    ["for-doctors", /Bring good care closer/],
    ["faq", /Frequently asked questions/],
    ["contact", /How can we help/],
    ["privacy", /Privacy and confidentiality/],
    ["terms", /Terms and service agreement/],
  ] as const)(
    "renders the %s public route with its page heading",
    (page, heading) => {
      view(<PublicPage page={page} signedIn={false} />, "/" + page);
      expect(
        screen.getByRole("heading", { level: 1, name: heading }),
      ).toBeTruthy();
      if (
        [
          "about",
          "how-it-works",
          "services",
          "for-families",
          "for-doctors",
        ].includes(page)
      ) {
        expect(document.querySelectorAll(".mobile-card-stack")).toHaveLength(1);
      }
    },
  );
});

describe("doctor preparation journey", () => {
  it("explains the four milestones in order and keeps the journey outside the scrolling deck", () => {
    view(<PublicPage page="for-doctors" signedIn={false} />, "/for-doctors");
    const journey = screen.getByRole("region", {
      name: "Before your first visit",
    });
    const list = within(journey).getByRole("list", {
      name: "Doctor onboarding steps",
    });
    expect(
      within(list)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Create your account",
      "Tell us about your practice",
      "Hear from our team",
      "Read, sign and get ready",
    ]);
    expect(journey.closest(".mobile-card-stack")).toBeNull();
    expect(journey.querySelector(".mobile-card-stack")).toBeNull();
    expect(within(journey).getByText(/MDCN Folio Number/)).toBeTruthy();
    expect(
      within(journey).getByText(
        /approved your application and received your signed acknowledgement/,
      ),
    ).toBeTruthy();
    expect(
      within(journey)
        .getByRole("link", { name: "Start your application" })
        .getAttribute("href"),
    ).toBe("/register?role=doctor");
  });

  it("lets doctors expand the required documents without leaving the preparation steps", async () => {
    const user = userEvent.setup();
    view(<PublicPage page="for-doctors" signedIn={false} />, "/for-doctors");
    const summary = screen.getByText("7 documents to prepare");
    const details = summary.closest("details")!;
    expect(details.open).toBe(false);
    await user.click(summary);
    expect(details.open).toBe(true);
    const items = within(details).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "University Medical Certificate",
      "MDCN Certificate of Registration",
      "Current practising licence",
      "Government-issued ID",
      "Curriculum vitae (CV)",
      "Professional indemnity certificate",
      "Passport photograph",
    ]);
    await user.click(summary);
    expect(details.open).toBe(false);
  });
});

describe("parent company attribution", () => {
  it("explains the purpose, ongoing care and non-emergency scope", () => {
    view(<PublicPage page="about" signedIn={false} />, "/about");
    expect(
      screen.getByRole("heading", { name: "Bringing routine care closer." }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Care that stays connected." }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /not an emergency service or a substitute for hospital care/,
      ),
    ).toBeTruthy();
    const parent = screen.getByRole("link", {
      name: /Meet our parent organisation/,
    });
    expect(parent.getAttribute("href")).toBe("https://www.fortifiedhds.com/");
    expect(parent.getAttribute("target")).toBe("_blank");
  });
  it("identifies the registered parent company in About and the shared footer", () => {
    view(<PublicPage page="about" signedIn={false} />, "/about");
    const company =
      /Fortified Health and Development Solutions Limited · RC 8235307/;
    const affiliation = within(
      screen.getByRole("region", { name: "Our approach and organisation" }),
    );
    expect(
      affiliation.getByRole("heading", {
        name: "Part of Fortified Health and Development Solutions Limited",
      }),
    ).toBeTruthy();
    expect(
      affiliation.getByText(
        /parent company, registered in Nigeria as RC 8235307/,
      ),
    ).toBeTruthy();
    expect(within(screen.getByRole("main")).queryByText(company)).toBeNull();
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toMatch(company);
    const parentLink = within(footer).getByRole("link", {
      name: "Fortified Health and Development Solutions Limited (opens in a new tab)",
    });
    expect(parentLink.getAttribute("href")).toBe(
      "https://www.fortifiedhds.com/",
    );
    expect(parentLink.getAttribute("target")).toBe("_blank");
    expect(parentLink.getAttribute("rel")).toBe("noopener noreferrer");
  });
});

describe("sign-in and enrolment", () => {
  it("submits credentials and passes the returned account to the app", async () => {
    const onAccount = vi.fn();
    const post = reply("POST", {
      "/auth/login": ok({ account: patient }, 201),
    });
    view(<Login account={null} onAccount={onAccount} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email address"), patient.email);
    await user.type(screen.getByLabelText("Password"), "synthetic passphrase");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(post).toHaveBeenCalledWith("/auth/login", {
      body: { email: patient.email, password: "synthetic passphrase" },
    });
    expect(onAccount).toHaveBeenCalledWith(patient);
  });

  it("shows a rejected login and leaves the form available for retry", async () => {
    reply("POST", {
      "/auth/login": fail(401, "Email or password is incorrect."),
    });
    view(<Login account={null} onAccount={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: patient.email },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "synthetic passphrase" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Sign in" }).closest("form")!,
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Email or password is incorrect.",
    );
    expect(
      (screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("links account help to the care team and back to sign-in", () => {
    view(<AccountHelp />);
    expect(
      screen
        .getByRole("link", { name: "Contact the care team" })
        .getAttribute("href"),
    ).toBe("/contact");
    expect(
      screen
        .getByRole("link", { name: "Back to sign in" })
        .getAttribute("href"),
    ).toBe("/login");
  });

  it("collects the patient's explicit choices before submitting and opens their registration draft", async () => {
    const account = pending(patient);
    reply("GET", {
      "/auth/me": fail(401, "Sign in to continue."),
      "/auth/challenge": ok(signupChallenge),
      "/dashboard": ok(dashboard(account)),
      "/forms/{kind}/definition": ok({
        version: "registration-v1",
        sections: [{ title: "About you", fields: [] }],
      }),
      "/patients/forms/{kind}": ok({
        version: "registration-v1",
        revision: 0,
        answers: {},
      }),
    });
    const post = reply("POST", {
      "/auth/register/patient": ok({ challenge: signupChallenge }, 201),
      "/auth/verify": ok({ account }, 201),
    });
    view(<App />, "/register?role=patient");
    for (const [label, value] of [
      ["First name", "Test"],
      ["Surname (last name)", "Patient"],
      ["Email address", patient.email],
      ["Password", "synthetic passphrase"],
      ["Area where you live", "Central"],
      ["Week of the month", "2"],
      ["Day of the week", "5"],
      [/Sponsor name/, "Test sponsor"],
    ] as const)
      fireEvent.change(
        screen.getByLabelText(label === "Password" ? /^Password/ : label),
        { target: { value } },
      );
    fireEvent.click(
      screen.getByRole("button", { name: /Continue to care permissions/ }),
    );
    expect(post).not.toHaveBeenCalled();
    const groups = screen.getAllByRole("group");
    expect(groups).toHaveLength(6);
    for (const [i, group] of groups.entries())
      fireEvent.click(
        within(group).getByRole("radio", { name: i === 2 ? "No" : "Yes" }),
      );
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    expect(post).toHaveBeenCalledWith("/auth/register/patient", {
      body: expect.objectContaining({
        preferredWeek: 2,
        preferredWeekday: 5,
        sponsorName: "Test sponsor",
        healthAssessment: true,
        homeVisits: true,
        sampleCollection: false,
        education: true,
        referrals: true,
        emergencyContact: true,
      }),
    });
    await screen.findByRole("heading", { name: "Check your email." });
    expect(screen.getByLabelText("Current route").textContent).toBe(
      "/verify-email",
    );
    fireEvent.change(await screen.findByLabelText("Verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Current route").textContent).toBe(
        "/portal/registration",
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "About you" }),
    ).toBeTruthy();
  });

  it("sends doctor credentials to the doctor endpoint without patient fields", async () => {
    const onAccount = vi.fn(),
      user = userEvent.setup();
    const post = reply("POST", {
      "/auth/register/doctor": ok({ challenge: signupChallenge }, 201),
    });
    view(
      <Register account={null} onAccount={onAccount} />,
      "/register?role=doctor",
    );
    for (const [label, value] of [
      ["First name", "Test"],
      ["Surname (last name)", "Doctor"],
      ["Email address", doctor.email],
      ["Password", "synthetic passphrase"],
      ["Area you cover for home visits", "Central"],
      ["MDCN Folio Number", "MDCN123"],
    ])
      fireEvent.change(
        screen.getByLabelText(label === "Password" ? /^Password/ : label),
        { target: { value } },
      );
    await user.click(
      screen.getByRole("button", { name: "Verify email and continue" }),
    );
    expect(post).toHaveBeenCalledWith("/auth/register/doctor", {
      body: {
        firstName: "Test",
        lastName: "Doctor",
        email: doctor.email,
        password: "synthetic passphrase",
        area: "Central",
        credentialId: "MDCN123",
      },
    });
    expect(onAccount).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByLabelText("Current route").textContent).toBe(
        "/verify-email",
      ),
    );
  });
});

describe("shared date and API formatting", () => {
  it("returns false/empty API data and formats validation and transport errors", () => {
    expect(readResponse(ok(false))).toBe(false);
    expect(readResponse(ok([]))).toEqual([]);
    expect(() =>
      readResponse(fail(400, ["Date required", "Invalid area"])),
    ).toThrow("Date required. Invalid area");
    expect(() =>
      readResponse({ response: new Response(null, { status: 500 }) }),
    ).toThrow(/couldn’t complete/);
    expect(messageFor(new TypeError("Failed to fetch"))).toMatch(
      /connect right now/,
    );
    expect(messageFor(new Error("Test"))).toBe(
      "We couldn’t complete your request. Please try again shortly.",
    );
    expect(messageFor(null)).toBe(
      "We couldn’t complete your request. Please try again shortly.",
    );
  });

  it("displays calendar dates without shifting the day", () => {
    expect(dateLabel("2026-01-01")).toMatch(/1 Jan 2026/);
    expect(api).toBeDefined();
  });
});

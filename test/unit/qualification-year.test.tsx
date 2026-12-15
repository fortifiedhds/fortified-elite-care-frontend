import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { useState } from "react";
import { DoctorRegistrationForm } from "../../src/features/doctor-credentials/DoctorRegistrationForm";
import { Fields } from "../../src/features/care-forms/components/FormFields";
import { api } from "../../src/shared/api/client";
import { ok, reply, view } from "../fixtures";

it("accepts a real qualification year and prevents future or fractional years from advancing the doctor wizard", async () => {
  const year = new Date().getUTCFullYear();
  const message = `Enter the year your qualification was awarded, as a whole year between 1900 and ${year}.`;
  reply("GET", {
    "/doctors/registration": ok({
      version: "v1",
      revision: 0,
      email: "doctor@example.test",
      answers: { "year-obtained": "2005" },
      sections: [
        {
          title: "Professional information",
          description: "Qualification",
          fields: [
            {
              id: "year-obtained",
              label: "Year obtained",
              type: "number",
              required: true,
              min: 1900,
              max: year,
              step: 1,
              validationMessage: message,
            },
          ],
        },
        { title: "Next section", description: "Continue", fields: [] },
      ],
    }),
  });
  view(<DoctorRegistrationForm />);
  const input = (await screen.findByLabelText(
    "Year obtained",
  )) as HTMLInputElement;
  expect(input.min).toBe("1900");
  expect(input.max).toBe(String(year));
  expect(input.step).toBe("1");
  expect(input.checkValidity()).toBe(true);
  const user = userEvent.setup();
  for (const invalid of ["1899", String(year + 1), "2005.5"]) {
    fireEvent.change(input, { target: { value: invalid } });
    await user.click(screen.getByRole("button", { name: "Next section" }));
    expect(input.checkValidity()).toBe(false);
    expect(input.validationMessage).toBe(message);
    expect(
      screen.getByRole("heading", { name: "Professional information" }),
    ).toBeTruthy();
  }
  fireEvent.change(input, { target: { value: String(year) } });
  expect(input.checkValidity()).toBe(true);
  await user.click(screen.getByRole("button", { name: "Next section" }));
  expect(screen.getByRole("heading", { name: "Next section" })).toBeTruthy();
  expect(api.PATCH).not.toHaveBeenCalled();
});

it("retains existing clinical number limits and decimal support when no specific bounds are provided", () => {
  function Form() {
    const [answers, setAnswers] = useState({ height: "1.75" });
    return (
      <Fields
        fields={[{ id: "height", label: "Height", type: "number" }]}
        answers={answers}
        update={(_, answer) => setAnswers({ height: String(answer) })}
      />
    );
  }
  view(<Form />);
  const input = screen.getByLabelText("Height") as HTMLInputElement;
  expect(input.min).toBe("0");
  expect(input.max).toBe("1000");
  expect(input.step).toBe("any");
  expect(input.checkValidity()).toBe(true);
  fireEvent.change(input, { target: { value: "1001" } });
  expect(input.checkValidity()).toBe(false);
});

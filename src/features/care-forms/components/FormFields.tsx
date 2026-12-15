import { ErrorMessage } from "../../../shared/ui/Feedback";
import type { Answers, Definition, Field } from "../types";

export function fieldVisible(field: Field, answers: Answers) {
  if (!field.dependsOn) return true;
  const answer = answers[field.dependsOn];
  return Array.isArray(answer)
    ? answer.some((value) => field.showWhen?.includes(value))
    : (field.showWhen?.includes(answer ?? "") ?? false);
}

export function Fields({
  fields,
  answers,
  update,
  disabled,
}: {
  fields: Field[];
  answers: Answers;
  update: (id: string, answer: string | string[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="form-grid">
      {fields
        .filter((field) => fieldVisible(field, answers))
        .map((field) => {
          const stored = answers[field.id];
          const value = typeof stored === "string" ? stored : "";
          const legacyChoice =
            field.id === "report-recipient-preference" &&
            stored === "Client only"
              ? "Client"
              : stored;
          const selected = Array.isArray(legacyChoice)
            ? legacyChoice
            : typeof legacyChoice === "string"
              ? [legacyChoice]
              : [];
          if (field.type === "checks")
            return (
              <fieldset
                key={field.id}
                className="form-full"
                disabled={disabled}
              >
                <legend>{field.label}</legend>
                <div className="form-options">
                  {field.options?.map((option) => (
                    <label className="form-choice" key={option}>
                      <input
                        type="checkbox"
                        checked={selected.includes(option)}
                        onChange={(e) =>
                          update(
                            field.id,
                            e.target.checked
                              ? [...selected, option]
                              : selected.filter((x) => x !== option),
                          )
                        }
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          return (
            <label
              key={field.id}
              className={field.type === "textarea" ? "form-full" : undefined}
            >
              {field.label}
              {field.type === "select" ? (
                <select
                  required={field.required}
                  disabled={disabled}
                  value={value}
                  onChange={(e) => update(field.id, e.target.value)}
                >
                  <option value="">Choose an option</option>
                  {field.options?.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  required={field.required}
                  disabled={disabled}
                  maxLength={2000}
                  rows={3}
                  value={value}
                  onChange={(e) => update(field.id, e.target.value)}
                />
              ) : (
                <input
                  required={field.required}
                  type={field.type}
                  disabled={disabled}
                  value={value}
                  onChange={(e) => {
                    e.target.setCustomValidity("");
                    update(field.id, e.target.value);
                  }}
                  onInvalid={(e) => {
                    if (
                      field.validationMessage &&
                      !e.currentTarget.validity.valueMissing
                    )
                      e.currentTarget.setCustomValidity(
                        field.validationMessage,
                      );
                  }}
                  maxLength={
                    field.type === "date" || field.type === "number"
                      ? undefined
                      : 254
                  }
                  min={field.type === "number" ? (field.min ?? 0) : undefined}
                  max={
                    field.type === "number" ? (field.max ?? 1000) : undefined
                  }
                  step={
                    field.type === "number" ? (field.step ?? "any") : undefined
                  }
                />
              )}
            </label>
          );
        })}
    </div>
  );
}

export function Summary({
  answers,
  definition,
}: {
  answers: Answers;
  definition?: Definition;
}) {
  const fields = new Map(
    definition?.sections.flatMap((section) =>
      section.fields.map((field) => [field.id, field] as const),
    ),
  );
  const rows = Object.entries(answers).filter(
    ([key, value]) =>
      value.length > 0 &&
      (!definition ||
        (fields.has(key) && fieldVisible(fields.get(key)!, answers))),
  );
  if (!rows.length) return <p className="muted">No answers yet.</p>;
  return (
    <dl>
      {rows.map(([key, val]) => (
        <div className="form-detail" key={key}>
          <dt>{fields.get(key)?.label ?? key.replaceAll("-", " ")}</dt>
          <dd className="preserve">
            {Array.isArray(val) ? val.join(", ") : val}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Loading({
  error,
  retry,
}: {
  error?: string;
  retry: () => void;
}) {
  return error ? (
    <div className="panel">
      <ErrorMessage>{error}</ErrorMessage>
      <button className="button outline" onClick={retry}>
        Try again
      </button>
    </div>
  ) : (
    <p role="status">Loading your form…</p>
  );
}

import type { Answers, Definition } from "../types";
import { fieldVisible } from "./FormFields";

export function firstIncompleteSection(
  definition: Definition,
  answers: Answers,
) {
  return definition.sections.findIndex((section) =>
    section.fields.some(
      (field) =>
        field.required &&
        fieldVisible(field, answers) &&
        !answers[field.id]?.length,
    ),
  );
}

export function resumeSection(
  definition: Definition,
  answers: Answers,
  savedStep?: number,
) {
  if (
    Number.isInteger(savedStep) &&
    savedStep! >= 0 &&
    savedStep! < definition.sections.length
  )
    return savedStep!;
  const incomplete = firstIncompleteSection(definition, answers);
  return incomplete < 0 ? 0 : incomplete;
}

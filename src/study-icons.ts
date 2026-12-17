import type { Improvement } from "./game";

export type StudyIcon = Improvement | "gemStrength";

/** The adjacent localized title supplies the accessible name. */
export function studyIcon(id: StudyIcon) {
  return `<img class="study-icon" data-study-icon="${id}" src="/icons/studies/${id}.png" width="28" height="28" alt="" draggable="false">`;
}

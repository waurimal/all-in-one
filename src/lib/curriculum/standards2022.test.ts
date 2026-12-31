import { describe, expect, it } from "vitest";
import {
  CURRICULUM_STANDARDS_2022,
  getSubjectsForLevel,
  searchCurriculumStandards,
} from "./standards2022";

describe("2022 Revised Curriculum Standards DB", () => {
  it("contains authentic standards for elementary, middle, and high school levels", () => {
    expect(getSubjectsForLevel("elementary").length).toBeGreaterThanOrEqual(4);
    expect(getSubjectsForLevel("middle").length).toBeGreaterThanOrEqual(5);
    expect(getSubjectsForLevel("high").length).toBeGreaterThanOrEqual(6);
    for (const item of CURRICULUM_STANDARDS_2022) {
      expect(item.code).toMatch(/^\[.+\]$/);
      expect(item.text.length).toBeGreaterThan(10);
      expect(item.suggestedPrompt.length).toBeGreaterThan(10);
    }
  });

  it("finds standards by exact code prefix, subject, or Korean concept keywords", () => {
    const byCode = searchCurriculumStandards({ query: "9사(일사)08-03" });
    expect(byCode[0]?.code).toBe("[9사(일사)08-03]");

    const byKeyword = searchCurriculumStandards({
      query: "조건부확률",
      schoolLevel: "high",
    });
    expect(byKeyword[0]?.code).toBe("[12확통02-03]");

    const byMultiToken = searchCurriculumStandards({
      query: "피타고라스 직각삼각형",
      schoolLevel: "middle",
    });
    expect(byMultiToken[0]?.code).toBe("[9수03-04]");
  });

  it("filters cleanly by schoolLevel and subject", () => {
    const elemScience = searchCurriculumStandards({
      schoolLevel: "elementary",
      subject: "과학",
    });
    expect(elemScience.length).toBeGreaterThan(0);
    expect(elemScience.every((s) => s.schoolLevel === "elementary" && s.subject === "과학")).toBe(
      true
    );
  });
});

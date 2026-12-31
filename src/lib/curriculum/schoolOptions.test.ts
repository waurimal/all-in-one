import { describe, expect, it } from "vitest";
import {
  getAllSubjectsForSchoolLevel,
  getGradesForSchoolLevel,
  isPresetSubject,
  resolveDefaultsOnSchoolLevelChange,
} from "./schoolOptions";

describe("School-level cascading grade and subject options", () => {
  it("provides accurate grade lists for elementary, middle, and high schools", () => {
    expect(getGradesForSchoolLevel("elementary")).toHaveLength(6);
    expect(getGradesForSchoolLevel("middle")).toHaveLength(3);
    expect(getGradesForSchoolLevel("high")).toHaveLength(3);
  });

  it("includes 2022 revised curriculum subjects for each school level", () => {
    expect(getAllSubjectsForSchoolLevel("elementary")).toContain("실과");
    expect(getAllSubjectsForSchoolLevel("middle")).toContain("정보");
    expect(getAllSubjectsForSchoolLevel("high")).toContain("통합사회");
    expect(getAllSubjectsForSchoolLevel("high")).toContain("공통국어");
    expect(getAllSubjectsForSchoolLevel("high")).toContain("확률과 통계");
  });

  it("coerces grade and subject automatically when switching school level", () => {
    const toHigh = resolveDefaultsOnSchoolLevelChange("high", "중학교 2학년", "사회");
    expect(toHigh.grade).toBe("고등학교 1학년");
    expect(toHigh.subject).toBe("통합사회");

    // Preserves subject if valid in target school level (e.g., '정보' exists in both middle and high)
    const keepSharedSubject = resolveDefaultsOnSchoolLevelChange("high", "중학교 2학년", "정보");
    expect(keepSharedSubject.grade).toBe("고등학교 1학년");
    expect(keepSharedSubject.subject).toBe("정보");

    const toElem = resolveDefaultsOnSchoolLevelChange("elementary", "고등학교 2학년", "물리학");
    expect(toElem.grade).toBe("초등학교 5학년");
    expect(toElem.subject).toBe("국어");
    expect(isPresetSubject("elementary", toElem.subject)).toBe(true);
  });
});

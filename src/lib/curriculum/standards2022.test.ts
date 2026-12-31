import { describe, expect, it } from "vitest";
import {
  CURRICULUM_STANDARDS_2022,
  getSubjectsForLevel,
  searchCurriculumStandards,
  searchCurriculumStandardsSmart,
} from "./standards2022";
import {
  getAllSubjectsForSchoolLevel,
} from "./schoolOptions";
import type { SchoolLevel } from "@/types/domain";

describe("2022 Revised Curriculum Standards DB", () => {
  it("covers 100% of every schoolLevel x subject preset in Step 1 dropdowns", () => {
    const levels: SchoolLevel[] = ["elementary", "middle", "high"];
    for (const lv of levels) {
      const presetSubjects = getAllSubjectsForSchoolLevel(lv);
      const dbSubjects = new Set(getSubjectsForLevel(lv));
      for (const subj of presetSubjects) {
        expect(dbSubjects.has(subj), `Missing 2022 standard for ${lv} / ${subj}`).toBe(true);
      }
    }

    for (const item of CURRICULUM_STANDARDS_2022) {
      expect(item.code).toMatch(/^\[.+\]$/);
      expect(item.text.length).toBeGreaterThan(10);
      expect(item.suggestedPrompt.length).toBeGreaterThan(10);
    }
  });

  it("finds standards by exact code, spacing-insensitive tokens, and Korean subject abbreviations", () => {
    const byCode = searchCurriculumStandards({ query: "9사(일사)08-03" });
    expect(byCode[0]?.code).toBe("[9사(일사)08-03]");

    // Whitespace-insensitive match ("이차 함수" -> "이차함수", "기후변화" -> "기후 변화")
    const noSpace = searchCurriculumStandards({ query: "이차 함수" });
    expect(noSpace[0]?.code).toBe("[10공수1-02-03]");

    // Korean abbreviation alias ("확통" -> "확률과 통계", "사문" -> "사회·문화")
    const byAlias1 = searchCurriculumStandards({ query: "확통", schoolLevel: "high" });
    expect(byAlias1[0]?.subject).toBe("확률과 통계");

    const byAlias2 = searchCurriculumStandards({ query: "사문", schoolLevel: "high" });
    expect(byAlias2[0]?.subject).toBe("사회·문화");
  });

  it("auto-expands search scope when user types a query from another subject or school level", () => {
    // Locked on middle + 사회, but teacher types "피타고라스" (middle 수학) -> expands to all_subjects
    const expandedSubj = searchCurriculumStandardsSmart({
      query: "피타고라스",
      schoolLevel: "middle",
      subject: "사회",
    });
    expect(expandedSubj.expandedScope).toBe("all_subjects");
    expect(expandedSubj.items[0]?.code).toBe("[9수03-04]");

    // Locked on middle + 사회, but teacher types "조건부확률" (high 확률과 통계) -> expands to all_levels
    const expandedLevel = searchCurriculumStandardsSmart({
      query: "조건부확률",
      schoolLevel: "middle",
      subject: "사회",
    });
    expect(expandedLevel.expandedScope).toBe("all_levels");
    expect(expandedLevel.items[0]?.code).toBe("[12확통02-03]");
  });

  it("returns authentic '의사소통' and competency synonym matches across elementary, middle, and high levels", () => {
    const elemComm = searchCurriculumStandardsSmart({
      query: "의사소통",
      schoolLevel: "elementary",
      subject: "all",
    });
    expect(elemComm.expandedScope).toBe("exact");
    expect(elemComm.items.length).toBeGreaterThanOrEqual(4);
    expect(elemComm.items.every((s) => s.schoolLevel === "elementary")).toBe(true);

    const midComm = searchCurriculumStandardsSmart({
      query: "의사소통",
      schoolLevel: "middle",
      subject: "all",
    });
    expect(midComm.expandedScope).toBe("exact");
    expect(midComm.items.length).toBeGreaterThanOrEqual(2);
    expect(midComm.items.every((s) => s.schoolLevel === "middle")).toBe(true);

    // Synonym match test ("글쓰기" matches elementary/high 쓰기·작문 standards)
    const elemWriting = searchCurriculumStandardsSmart({
      query: "글쓰기",
      schoolLevel: "elementary",
      subject: "all",
    });
    expect(elemWriting.expandedScope).toBe("exact");
    expect(elemWriting.items.length).toBeGreaterThanOrEqual(2);
  });

  it("filters cleanly by schoolLevel and subject when no fallback is needed", () => {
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

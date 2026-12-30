import { describe, expect, it } from "vitest";
import {
  calculateNeisBytes,
  detectClassRecordSimilarity,
  validateNeisRecord,
} from "./engine";

describe("NEIS deterministic validation engine", () => {
  it("calculates NEIS UTF-8 bytes accurately (Hangul 3B, ASCII 1B, newline 2B)", () => {
    expect(calculateNeisBytes("가나다")).toBe(9);
    expect(calculateNeisBytes("ABC 123")).toBe(7);
    expect(calculateNeisBytes("가\nA")).toBe(6); // 3 + 2 + 1
  });

  it("flags prohibited university, language test, private education, and non-nominal endings", () => {
    const sample =
      "서울대학교 진학을 목표로 TOEIC 900점을 취득하고 학원에서 열심히 공부했습니다.";
    const result = validateNeisRecord(sample, 1500);
    const categories = result.warnings.map((w) => w.category);

    expect(categories).toContain("university");
    expect(categories).toContain("language_test");
    expect(categories).toContain("private_education");
    expect(categories).toContain("ending_style");
  });

  it("detects over-limit byte counts cleanly", () => {
    const longText = "가".repeat(501); // 1503 bytes > 1500
    const result = validateNeisRecord(longText, 1500);
    expect(result.byteCount).toBe(1503);
    expect(result.isOverLimit).toBe(true);
  });

  it("flags overly similar student records across a class", () => {
    const alerts = detectClassRecordSimilarity([
      {
        studentSlotId: "STU_01",
        draftContent:
          "환경 문제의 원인을 다각도로 분석하고 근거 자료를 논리적으로 제시하며 모둠 토의를 주도적으로 이끌어 나감.",
      },
      {
        studentSlotId: "STU_02",
        draftContent:
          "환경 문제의 원인을 다각도로 분석하고 근거 자료를 논리적으로 제시하며 모둠 토의를 적극적으로 이끌어 나감.",
      },
      {
        studentSlotId: "STU_03",
        draftContent:
          "역사적 사료의 신뢰도를 비판적으로 검토하고 시대별 인과관계를 표로 구조화하여 발표함.",
      },
    ]);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].studentSlotIdA).toBe("STU_01");
    expect(alerts[0].studentSlotIdB).toBe("STU_02");
  });
});

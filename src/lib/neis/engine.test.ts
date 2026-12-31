import { describe, expect, it } from "vitest";
import {
  calculateNeisBytes,
  computeClassSimilarityMatrix,
  detectClassRecordSimilarity,
  extractSharedPhrases,
  normalizeToNominalEnding,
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

  it("auto-normalizes polite/narrative Korean endings into NEIS nominal endings", () => {
    const raw =
      "기후 변화 그래프를 분석했습니다. 모둠 토의에서 탁월한 역량을 보였습니다. 발표가 매우 인상적이다.";
    const normalized = normalizeToNominalEnding(raw);
    expect(normalized).toBe(
      "기후 변화 그래프를 분석함. 모둠 토의에서 탁월한 역량을 보임. 발표가 매우 인상적임."
    );
    const check = validateNeisRecord(normalized, 1500);
    expect(check.warnings.some((w) => w.category === "ending_style")).toBe(false);
  });

  it("detects over-limit byte counts cleanly", () => {
    const longText = "가".repeat(501); // 1503 bytes > 1500
    const result = validateNeisRecord(longText, 1500);
    expect(result.byteCount).toBe(1503);
    expect(result.isOverLimit).toBe(true);
  });

  it("builds full symmetric class similarity matrix and extracts shared phrases", () => {
    const drafts = [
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
    ];

    const alerts = detectClassRecordSimilarity(drafts);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].studentSlotIdA).toBe("STU_01");
    expect(alerts[0].studentSlotIdB).toBe("STU_02");
    expect(alerts[0].sharedPhrases.length).toBeGreaterThan(0);

    const matrixRes = computeClassSimilarityMatrix(drafts);
    expect(matrixRes.matrix[0][0]).toBe(1);
    expect(matrixRes.matrix[0][1]).toBe(matrixRes.matrix[1][0]);
    expect(matrixRes.matrix[0][1]).toBeGreaterThan(0.52);
    expect(matrixRes.matrix[0][2]).toBeLessThan(0.2);

    const shared = extractSharedPhrases(drafts[0].draftContent, drafts[1].draftContent);
    expect(shared).toContain("환경 문제의");
  });
});

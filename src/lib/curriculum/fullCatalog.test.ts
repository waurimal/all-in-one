import { describe, expect, it } from "vitest";
import {
  getFullCatalogStats,
  searchFullCurriculum2022,
} from "./fullCatalog";

describe("Full 2022 Revised Curriculum Search Engine (4,450+ standards)", () => {
  it("loads complete elementary, middle, and high official 2022 curriculum standards", () => {
    const stats = getFullCatalogStats();
    expect(stats.total).toBeGreaterThanOrEqual(4400);
    expect(stats.levelCounts.elementary).toBeGreaterThanOrEqual(620);
    expect(stats.levelCounts.middle).toBeGreaterThanOrEqual(710);
    expect(stats.levelCounts.high).toBeGreaterThanOrEqual(3100);
  });

  it("finds authentic standards for diverse Korean words across elementary, middle, and high levels", () => {
    // 1. Elementary "의사소통" (exact level, via competency synonym + English/Korean domains)
    const elemComm = searchFullCurriculum2022({
      query: "의사소통",
      schoolLevel: "elementary",
    });
    expect(elemComm.expandedScope).toBe("exact");
    expect(elemComm.totalMatched).toBeGreaterThanOrEqual(20);
    expect(elemComm.items.every((s) => s.schoolLevel === "elementary")).toBe(true);

    // 2. Elementary "분수의 나눗셈" (particle stripped + stem match -> [6수01-11])
    const elemFracDiv = searchFullCurriculum2022({
      query: "분수의 나눗셈",
      schoolLevel: "elementary",
      subject: "수학",
    });
    expect(elemFracDiv.expandedScope).toBe("exact");
    expect(elemFracDiv.items.some((s) => s.code === "[6수01-11]")).toBe(true);

    // 3. Elementary "자석" (science)
    const elemMagnet = searchFullCurriculum2022({
      query: "자석",
      schoolLevel: "elementary",
    });
    expect(elemMagnet.totalMatched).toBeGreaterThanOrEqual(3);

    // 4. Middle "광합성" & "피타고라스" & "삼국시대"
    expect(
      searchFullCurriculum2022({ query: "광합성", schoolLevel: "middle" }).totalMatched
    ).toBeGreaterThanOrEqual(2);
    expect(
      searchFullCurriculum2022({ query: "피타고라스", schoolLevel: "middle" }).items[0]?.subject
    ).toBe("수학");
    expect(
      searchFullCurriculum2022({ query: "삼국시대", schoolLevel: "middle" }).totalMatched
    ).toBeGreaterThanOrEqual(1);

    // 5. High "헌법", "시조", "인공지능", "확률", "화산폭발" (compound fuzzy)
    expect(
      searchFullCurriculum2022({ query: "헌법", schoolLevel: "high" }).totalMatched
    ).toBeGreaterThanOrEqual(5);
    expect(
      searchFullCurriculum2022({ query: "시조", schoolLevel: "high" }).totalMatched
    ).toBeGreaterThanOrEqual(1);
    expect(
      searchFullCurriculum2022({ query: "인공지능", schoolLevel: "high" }).totalMatched
    ).toBeGreaterThanOrEqual(20);
    expect(
      searchFullCurriculum2022({ query: "확률", schoolLevel: "high" }).totalMatched
    ).toBeGreaterThanOrEqual(20);
    expect(
      searchFullCurriculum2022({ query: "화산폭발", schoolLevel: "all" }).totalMatched
    ).toBeGreaterThanOrEqual(1);
  });

  it("matches grouped high-school subjects like '통합사회' -> 통합사회1/2 and '미적분Ⅰ'", () => {
    const tongsa = searchFullCurriculum2022({
      query: "",
      schoolLevel: "high",
      subject: "통합사회",
    });
    expect(tongsa.totalMatched).toBeGreaterThanOrEqual(20);
    expect(tongsa.items.every((s) => s.subject.includes("통합사회"))).toBe(true);

    const lang2 = searchFullCurriculum2022({
      query: "",
      schoolLevel: "middle",
      subject: "제2외국어",
    });
    expect(lang2.totalMatched).toBeGreaterThanOrEqual(20);
  });
});

import { describe, expect, it } from "vitest";
import {
  createSampleRosterTemplateBytes,
  extractRosterFromRows,
  parseRosterFileLocally,
} from "./rosterFileParser";

describe("Excel / NEIS Roster File Parser (Zero-Knowledge Browser-Local)", () => {
  it("round-trips generated NEIS-style .xlsx workbook cleanly", async () => {
    const bytes = await createSampleRosterTemplateBytes({
      grade: "고등학교 1학년",
      className: "2반",
      sampleNames: [
        { slotNumber: 1, name: "김민준" },
        { slotNumber: 2, name: "이서연" },
        { slotNumber: 3, name: "박도윤" },
      ],
    });
    const file = new File([bytes.buffer as ArrayBuffer], "2026_명렬표.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const parsed = await parseRosterFileLocally(file);
    expect(parsed.slots).toHaveLength(3);
    expect(parsed.rosterMap.STU_01).toEqual({ slotNumber: 1, name: "김민준" });
    expect(parsed.rosterMap.STU_03).toEqual({ slotNumber: 3, name: "박도윤" });
    expect(parsed.detectedColumnsSummary).toContain("번호");
    expect(parsed.detectedColumnsSummary).toContain("성명");
  });

  it("extracts students accurately from NEIS multi-column sheets with title rows, 5-digit student IDs, and footer totals", () => {
    const neisRows = [
      ["2026학년도 중학교 2학년 3반 학생 명렬표", "", "", "", ""],
      ["학교명: OO중학교", "담임: 홍길동", "", "", ""],
      ["학년", "반", "학번", "성명", "성별"],
      ["2", "3", "20301", "강서준", "남"],
      ["2", "3", "20302", "윤하은", "여"],
      ["2", "3", "20315", "조민서", "여"],
      ["합계", "", "", "3명", ""],
    ];

    const parsed = extractRosterFromRows(neisRows, "XLSX");
    expect(parsed.slots).toHaveLength(3);
    expect(parsed.slots.map((s) => s.slotNumber)).toEqual([1, 2, 15]);
    expect(parsed.rosterMap.STU_01.name).toBe("강서준");
    expect(parsed.rosterMap.STU_15.name).toBe("조민서");
  });

  it("handles headerless two-column sheets and UTF-8 CSV files", async () => {
    const csvContent = "\uFEFF번호,이름\r\n1,홍길동\r\n2,성춘향\r\n";
    const file = new File([csvContent], "roster.csv", { type: "text/csv" });
    const parsed = await parseRosterFileLocally(file);

    expect(parsed.slots).toHaveLength(2);
    expect(parsed.rosterMap.STU_01.name).toBe("홍길동");
    expect(parsed.rosterMap.STU_02.name).toBe("성춘향");
    expect(parsed.detectedFormat).toContain("UTF-8");

    const headerless = extractRosterFromRows(
      [
        ["1", "신지훈"],
        ["2", "한유진"],
      ],
      "CSV"
    );
    expect(headerless.slots).toHaveLength(2);
    expect(headerless.rosterMap.STU_02.name).toBe("한유진");
  });

  it("auto-decodes Korean EUC-KR CSV bytes exported from Windows Excel / NEIS", async () => {
    // EUC-KR bytes for: "번호,성명\n1,김민준\n"
    // 번(B9F8) 호(C8A3) ,(2C) 성(BCBA) 명(B8ED) \n(0A) 1(31) ,(2C) 김(B1E8) 민(B9CE) 준(C1D8) \n(0A)
    const eucKrBytes = new Uint8Array([
      0xb9, 0xf8, 0xc8, 0xa3, 0x2c, 0xbc, 0xba, 0xb8, 0xed, 0x0a,
      0x31, 0x2c, 0xb1, 0xe8, 0xb9, 0xce, 0xc1, 0xd8, 0x0a,
    ]);
    const file = new File([eucKrBytes], "neis_euckr.csv", { type: "text/csv" });
    const parsed = await parseRosterFileLocally(file);

    expect(parsed.slots).toHaveLength(1);
    expect(parsed.rosterMap.STU_01.name).toBe("김민준");
    expect(parsed.detectedFormat).toContain("EUC-KR");
  });
});

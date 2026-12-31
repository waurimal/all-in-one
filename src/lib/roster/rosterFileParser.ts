import type { RosterPlaintextMap, StudentSlot } from "@/types/domain";
import { formatAnonymousLabel, formatSlotId } from "@/lib/crypto/rosterVault";

export interface ParsedRosterFileResult {
  slots: StudentSlot[];
  rosterMap: RosterPlaintextMap;
  /** Tab-separated "번호\t이름" preview text for the editable textarea */
  previewText: string;
  detectedFormat: string;
  detectedColumnsSummary: string;
  skippedRowCount: number;
}

const NAME_HEADER_PATTERNS = [
  /^성명$/,
  /^이름$/,
  /^학생명$/,
  /^학생\s*이름$/,
  /^학생\s*성명$/,
  /^name$/i,
  /^student(\s*name)?$/i,
];

const NUMBER_HEADER_PATTERNS = [
  /^번호$/,
  /^출석\s*번호$/,
  /^학번$/,
  /^연번$/,
  /^순번$/,
  /^no\.?$/i,
  /^num(ber)?$/i,
];

const NON_NAME_WORDS = new Set([
  "성명",
  "이름",
  "학생명",
  "번호",
  "출석번호",
  "학번",
  "학년",
  "반",
  "성별",
  "남",
  "여",
  "비고",
  "합계",
  "계",
  "총계",
  "소계",
  "인원",
  "전출",
  "전입",
  "휴학",
  "유예",
  "명렬표",
  "학생명렬표",
]);

function normalizeCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).replace(/\uFEFF/g, "").trim();
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  const compact = text.replace(/\s+/g, "");
  return patterns.some((p) => p.test(text) || p.test(compact));
}

function isLikelyPersonName(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 24) return false;
  if (NON_NAME_WORDS.has(cleaned.replace(/\s+/g, ""))) return false;
  // Reject pure numbers, dates, or symbols
  if (/^[\d\s\-./:()]+$/.test(cleaned)) return false;
  // Reject school/document title lines
  if (/(명렬표|학년도|담임|학교|학급|합계|총원|인원)/.test(cleaned)) return false;
  // Korean name (2-6 Hangul chars, optional space) or alphabetic name
  return /^[가-힣]{2,6}$/.test(cleaned.replace(/\s+/g, "")) || /^[A-Za-z][A-Za-z\s.'-]{1,22}$/.test(cleaned);
}

function parseSlotNumberRaw(raw: string): number | null {
  const cleaned = raw.replace(/번$/u, "").replace(/[^\d]/g, "");
  if (!cleaned) return null;
  const num = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

/**
 * Decodes raw text bytes supporting both UTF-8 (with optional BOM) and Korean EUC-KR / CP949
 * commonly exported by NEIS and Windows Excel.
 */
export function decodeKoreanTextBytes(buffer: ArrayBuffer): {
  text: string;
  encoding: "utf-8" | "euc-kr";
} {
  const bytes = new Uint8Array(buffer);
  try {
    const utf8 = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { text: utf8.replace(/^\uFEFF/, ""), encoding: "utf-8" };
  } catch {
    try {
      const euckr = new TextDecoder("euc-kr").decode(bytes);
      return { text: euckr.replace(/^\uFEFF/, ""), encoding: "euc-kr" };
    } catch {
      const fallback = new TextDecoder("utf-8").decode(bytes);
      return { text: fallback.replace(/^\uFEFF/, ""), encoding: "utf-8" };
    }
  }
}

/**
 * Parses CSV/TSV text into a 2D cell array respecting quoted fields.
 */
export function parseDelimitedTextToRows(text: string): string[][] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const sampleLine = lines.find((l) => l.trim().length > 0) ?? "";
  const delimiter = sampleLine.includes("\t") ? "\t" : ",";

  const rows: string[][] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    if (delimiter === "\t") {
      rows.push(line.split("\t").map((c) => c.trim().replace(/^"|"$/g, "")));
      continue;
    }

    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

/**
 * Extracts student rows from a 2D table (from Excel or CSV/TSV), intelligently recognizing
 * Korean NEIS roster layouts such as [학년 | 반 | 번호 | 성명 | 성별] or [학번 | 이름].
 */
export function extractRosterFromRows(
  rows: unknown[][],
  detectedFormat: string
): ParsedRosterFileResult {
  const normalizedRows = rows
    .map((r) => (Array.isArray(r) ? r.map(normalizeCell) : []))
    .filter((r) => r.some((cell) => cell.length > 0));

  if (normalizedRows.length === 0) {
    throw new Error("파일에서 읽을 수 있는 학생 명렬표 데이터가 없습니다.");
  }

  // 1. Scan top 15 rows for an explicit NEIS/Excel header row
  let headerRowIdx = -1;
  let nameColIdx = -1;
  let numberColIdx = -1;

  const scanLimit = Math.min(15, normalizedRows.length);
  for (let r = 0; r < scanLimit; r += 1) {
    const row = normalizedRows[r];
    let foundName = -1;
    let foundNum = -1;
    for (let c = 0; c < row.length; c += 1) {
      const cell = row[c];
      if (!cell) continue;
      if (foundName === -1 && matchesAny(cell, NAME_HEADER_PATTERNS)) {
        foundName = c;
      } else if (foundNum === -1 && matchesAny(cell, NUMBER_HEADER_PATTERNS)) {
        foundNum = c;
      }
    }
    if (foundName !== -1) {
      headerRowIdx = r;
      nameColIdx = foundName;
      numberColIdx = foundNum;
      break;
    }
  }

  // 2. Fallback heuristic for headerless sheets (find column with highest person-name count)
  let detectedColumnsSummary = "";
  let startRow = headerRowIdx + 1;

  if (nameColIdx === -1) {
    startRow = 0;
    const maxCols = Math.max(...normalizedRows.map((r) => r.length));
    let bestNameCol = -1;
    let bestNameHits = 0;

    for (let c = 0; c < maxCols; c += 1) {
      let hits = 0;
      for (const row of normalizedRows) {
        if (isLikelyPersonName(row[c] ?? "")) hits += 1;
      }
      if (hits > bestNameHits) {
        bestNameHits = hits;
        bestNameCol = c;
      }
    }

    if (bestNameCol === -1 || bestNameHits === 0) {
      throw new Error(
        "학생 이름 열을 찾지 못했습니다. '번호', '성명(이름)' 열이 포함된 엑셀/CSV 파일인지 확인해 주세요."
      );
    }
    nameColIdx = bestNameCol;

    // Look for an integer number column (prefer column immediately to the left of nameColIdx)
    const candidateCols = [];
    if (nameColIdx > 0) candidateCols.push(nameColIdx - 1);
    for (let c = 0; c < maxCols; c += 1) {
      if (c !== nameColIdx && c !== nameColIdx - 1) candidateCols.push(c);
    }
    for (const c of candidateCols) {
      let numHits = 0;
      for (const row of normalizedRows) {
        if (isLikelyPersonName(row[nameColIdx] ?? "") && parseSlotNumberRaw(row[c] ?? "") !== null) {
          numHits += 1;
        }
      }
      if (numHits >= Math.ceil(bestNameHits * 0.6)) {
        numberColIdx = c;
        break;
      }
    }

    detectedColumnsSummary =
      numberColIdx !== -1
        ? `자동 감지 (${numberColIdx + 1}열 번호 · ${nameColIdx + 1}열 이름)`
        : `자동 감지 (${nameColIdx + 1}열 이름 · 번호 자동 부여)`;
  } else {
    const headerRow = normalizedRows[headerRowIdx];
    const nameLabel = headerRow[nameColIdx] || "성명";
    const numLabel = numberColIdx !== -1 ? headerRow[numberColIdx] : null;
    detectedColumnsSummary = numLabel
      ? `헤더 인식 (${numLabel} · ${nameLabel})`
      : `헤더 인식 (${nameLabel} · 번호 자동 부여)`;
  }

  // 3. Collect raw entries
  const rawEntries: Array<{ rawNumber: number | null; name: string }> = [];
  let skippedRowCount = 0;

  for (let r = startRow; r < normalizedRows.length; r += 1) {
    const row = normalizedRows[r];
    const name = (row[nameColIdx] ?? "").trim();
    if (!isLikelyPersonName(name)) {
      skippedRowCount += 1;
      continue;
    }
    const rawNumber = numberColIdx !== -1 ? parseSlotNumberRaw(row[numberColIdx] ?? "") : null;
    rawEntries.push({ rawNumber, name });
  }

  if (rawEntries.length === 0) {
    throw new Error("유효한 학생 이름을 1명 이상 추출하지 못했습니다.");
  }

  // 4. Normalize 4- or 5-digit Korean student IDs (e.g. 20301 -> 1, 20315 -> 15)
  const numericEntries = rawEntries.filter((e) => e.rawNumber !== null);
  const allLookLikeStudentId =
    numericEntries.length > 0 &&
    numericEntries.every((e) => (e.rawNumber ?? 0) >= 101 && (e.rawNumber ?? 0) <= 69999);

  const slots: StudentSlot[] = [];
  const rosterMap: RosterPlaintextMap = {};
  const usedNumbers = new Set<number>();
  let fallbackSeq = 1;

  for (const entry of rawEntries.slice(0, 60)) {
    let candidate = entry.rawNumber;
    if (candidate !== null && allLookLikeStudentId) {
      const tailTwo = candidate % 100;
      if (tailTwo >= 1 && tailTwo <= 60) {
        candidate = tailTwo;
      }
    }

    if (candidate === null || candidate < 1 || candidate > 60 || usedNumbers.has(candidate)) {
      while (usedNumbers.has(fallbackSeq) && fallbackSeq <= 60) {
        fallbackSeq += 1;
      }
      candidate = fallbackSeq;
    }
    usedNumbers.add(candidate);

    const studentSlotId = formatSlotId(candidate);
    slots.push({
      studentSlotId,
      slotNumber: candidate,
      anonymousLabel: formatAnonymousLabel(candidate),
      active: true,
    });
    rosterMap[studentSlotId] = {
      slotNumber: candidate,
      name: entry.name,
    };
  }

  slots.sort((a, b) => a.slotNumber - b.slotNumber);
  const previewText = slots
    .map((s) => `${s.slotNumber}\t${rosterMap[s.studentSlotId]?.name ?? ""}`)
    .join("\n");

  return {
    slots,
    rosterMap,
    previewText,
    detectedFormat,
    detectedColumnsSummary,
    skippedRowCount,
  };
}

/**
 * Parses an uploaded Excel (.xlsx / .xls / .ods) or delimited text (.csv / .tsv / .txt)
 * roster file 100% locally inside the browser (Zero-Knowledge).
 */
export async function parseRosterFileLocally(file: File): Promise<ParsedRosterFileResult> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith(".csv") || lowerName.endsWith(".tsv") || lowerName.endsWith(".txt")) {
    const { text, encoding } = decodeKoreanTextBytes(buffer);
    const rows = parseDelimitedTextToRows(text);
    const ext = lowerName.split(".").pop()?.toUpperCase() ?? "CSV";
    return extractRosterFromRows(rows, `${ext} (${encoding.toUpperCase()})`);
  }

  if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls") || lowerName.endsWith(".ods")) {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error("엑셀 파일에 시트가 존재하지 않습니다.");
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: "",
    });
    const ext = lowerName.split(".").pop()?.toUpperCase() ?? "XLSX";
    return extractRosterFromRows(rows, `${ext} (${firstSheetName})`);
  }

  throw new Error(
    "지원하지 않는 파일 형식입니다. 엑셀(.xlsx, .xls) 또는 CSV/텍스트(.csv, .txt) 파일을 올려주세요."
  );
}

/**
 * Generates a clean NEIS-style sample Excel (.xlsx) roster template locally in the browser
 * so teachers can inspect or fill out the recommended layout immediately.
 */
export async function createSampleRosterTemplateBytes(params: {
  grade: string;
  className: string;
  sampleNames?: Array<{ slotNumber: number; name: string }>;
}): Promise<Uint8Array> {
  const XLSX = await import("xlsx");
  const rows: Array<Array<string | number>> = [
    ["학년", "반", "번호", "성명"],
    ...(params.sampleNames && params.sampleNames.length > 0
      ? params.sampleNames
      : [
          { slotNumber: 1, name: "김민준" },
          { slotNumber: 2, name: "이서연" },
          { slotNumber: 3, name: "박도윤" },
          { slotNumber: 4, name: "최지우" },
          { slotNumber: 5, name: "정하준" },
        ]
    ).map((s) => [params.grade, params.className, s.slotNumber, s.name]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 14 }, { wch: 8 }, { wch: 8 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "명렬표");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Uint8Array(out);
}

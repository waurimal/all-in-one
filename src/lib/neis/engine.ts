import type { NeisCheckResult, NeisWarning, RecordCategory } from "@/types/domain";

export const NEIS_MAX_BYTES: Record<RecordCategory, number> = {
  subject_setuk: 1500, // 과목별 세부능력 및 특기사항 (500자 내외)
  elementary_subject: 1500, // 초등 교과학습발달상황
  creative_activity: 1500, // 자율·진로 등 창의적 체험활동 (동아리 1500 / 진로 2100 조절 가능)
  behavior_opinion: 1500, // 행동특성 및 종합의견
};

/**
 * Exact NEIS UTF-8 byte calculation:
 * - Korean/CJK/non-ASCII (code point > 0x7F): 3 bytes (NEIS standard for Hangul)
 * - ASCII (English, digits, spaces, punctuation): 1 byte
 * - Line break (\r\n or \n): counted as 2 bytes in NEIS (CRLF)
 */
export function calculateNeisBytes(text: string): number {
  if (!text) return 0;
  const normalized = text.replace(/\r\n/g, "\n");
  let bytes = 0;

  for (const ch of normalized) {
    if (ch === "\n") {
      bytes += 2;
    } else if (ch.charCodeAt(0) <= 0x7f) {
      bytes += 1;
    } else {
      bytes += 3;
    }
  }

  return bytes;
}

interface ProhibitedRule {
  category: NeisWarning["category"];
  severity: NeisWarning["severity"];
  pattern: RegExp;
  message: string;
  suggestion: string;
}

const PROHIBITED_RULES: ProhibitedRule[] = [
  {
    category: "university",
    severity: "error",
    pattern: /([가-힣]{2,10}대학교|서울대|연세대|고려대|카이스트|KAIST|포스텍|POSTECH|의대|한의대|약대|교대)/g,
    message: "특정 대학명 또는 진학 대학 계열 직접 기재 금지",
    suggestion: "대학명 대신 '관련 전공 분야', '심화 학문 영역' 등으로 순화하세요.",
  },
  {
    category: "language_test",
    severity: "error",
    pattern: /(TOEIC|토익|TOEFL|토플|TEPS|텝스|IELTS|아이엘츠|HSK|JLPT|OPIc|오픽|DELF|DELE)/gi,
    message: "공인어학시험 성적 및 응시 사실 기재 금지",
    suggestion: "시험명과 점수를 삭제하고 교내 교과 활동 과정에서의 외국어 활용 역량으로 서술하세요.",
  },
  {
    category: "external_award",
    severity: "error",
    pattern: /(교외\s*대회|전국\s*대회|올림피아드|경시대회|장관상|시장상|교육감상|외부\s*수상|특허\s*출원|논문\s*게재|도서\s*출간|ISBN)/g,
    message: "교외 수상·외부 대회·논문/출간/특허 기재 금지",
    suggestion: "교내 교육과정 내 탐구 과정과 학습 결과 중심으로 재작성하세요.",
  },
  {
    category: "institution_brand",
    severity: "warning",
    pattern: /(삼성|현대|네이버|카카오|구글|애플|마이크로소프트|유튜브|인스타그램|챗GPT|ChatGPT|K-MOOC|코세라|Coursera|EBS\s*강좌)/gi,
    message: "특정 기업·기관·상호명 또는 외부 플랫폼명 기재 주의",
    suggestion: "상호명 대신 '온라인 공개 강좌', '생성형 AI 도구', '관련 연구 기관' 등 일반 명사로 바꾸세요.",
  },
  {
    category: "private_education",
    severity: "error",
    pattern: /(학원|과외|어학연수|해외\s*캠프|유료\s*캠프|사교육)/g,
    message: "사교육 유발 요소(학원·과외·어학연수 등) 기재 금지",
    suggestion: "학교 수업 및 교내 활동에서 관찰된 자기주도적 학습 과정만 기록하세요.",
  },
  {
    category: "parent_info",
    severity: "error",
    pattern: /(부모님|아버지|어머니|부친|모친|집안|가정형편|부모의\s*직업)/g,
    message: "부모의 사회·경제적 지위 및 가족 관련 정보 기재 금지",
    suggestion: "가족 언급을 삭제하고 학생 본인의 교과 활동 및 성장 내용에 집중하세요.",
  },
  {
    category: "negative_label",
    severity: "warning",
    pattern: /(산만함|게으름|부족함만|포기함|능력이\s*떨어짐|이해력이\s*매우\s*낮|무성의함|최악)/g,
    message: "학생에 대한 부정적 단정 표현 주의",
    suggestion: "성장 가능성과 구체적 보완 과정('~에 어려움을 보였으나 교사의 안내를 바탕으로 점차 개선함')으로 전환하세요.",
  },
];

/**
 * Checks whether the draft uses NEIS-standard Korean nominal sentence endings (~함., ~음., ~임., ~됨., ~보임.).
 */
function checkNominalEndingStyle(text: string): NeisWarning[] {
  const warnings: NeisWarning[] = [];
  const trimmed = text.trim();
  if (!trimmed) return warnings;

  const politeOrNarrativeEndings = trimmed.match(/[^.\n]+(?:습니다|합니다|했어요|해요|이다|했다|한다)\./g);
  if (politeOrNarrativeEndings) {
    for (const sentence of politeOrNarrativeEndings.slice(0, 3)) {
      warnings.push({
        category: "ending_style",
        severity: "warning",
        matchedText: sentence.trim().slice(-20),
        message: "NEIS 문체 권고: 명사형 종결어미(~함., ~음., ~보임.) 사용을 권장합니다.",
        suggestion: "'~했습니다.'/'~했다.' 대신 '~함.', '~음.'으로 어미를 통일하세요.",
      });
    }
  }
  return warnings;
}

/**
 * Deterministic 1-click helper to normalize common polite/narrative Korean sentence endings
 * into NEIS nominal style (~함., ~음., ~임., ~됨., ~보임.).
 */
export function normalizeToNominalEnding(text: string): string {
  return text
    .replace(/하였습니다\./g, "함.")
    .replace(/했습니다\./g, "함.")
    .replace(/합니다\./g, "함.")
    .replace(/했어요\./g, "함.")
    .replace(/해요\./g, "함.")
    .replace(/하였다\./g, "함.")
    .replace(/했다\./g, "함.")
    .replace(/한다\./g, "함.")
    .replace(/되었습니다\./g, "됨.")
    .replace(/됐습니다\./g, "됨.")
    .replace(/됩니다\./g, "됨.")
    .replace(/되었다\./g, "됨.")
    .replace(/보였습니다\./g, "보임.")
    .replace(/보입니다\./g, "보임.")
    .replace(/보였다\./g, "보임.")
    .replace(/보인다\./g, "보임.")
    .replace(/있습니다\./g, "있음.")
    .replace(/있었다\./g, "있음.")
    .replace(/없습니다\./g, "없음.")
    .replace(/입니다\./g, "임.")
    .replace(/이다\./g, "임.");
}

/**
 * Deterministic NEIS validation engine (Rule-based, zero hallucination).
 */
export function validateNeisRecord(
  text: string,
  maxBytes: number = NEIS_MAX_BYTES.subject_setuk
): NeisCheckResult {
  const byteCount = calculateNeisBytes(text);
  const charCount = text.length;
  const warnings: NeisWarning[] = [];

  for (const rule of PROHIBITED_RULES) {
    rule.pattern.lastIndex = 0;
    let match = rule.pattern.exec(text);
    const seen = new Set<string>();
    while (match !== null) {
      const matchedText = match[0];
      if (!seen.has(matchedText)) {
        seen.add(matchedText);
        warnings.push({
          category: rule.category,
          severity: rule.severity,
          matchedText,
          message: rule.message,
          suggestion: rule.suggestion,
        });
      }
      match = rule.pattern.exec(text);
    }
  }

  warnings.push(...checkNominalEndingStyle(text));

  return {
    byteCount,
    charCount,
    maxBytes,
    isOverLimit: byteCount > maxBytes,
    warnings,
  };
}

function getCharacterBigrams(text: string): Set<string> {
  const cleaned = text.replace(/\s+/g, "").replace(/[.,!?~·()[\]"']/g, "");
  const grams = new Set<string>();
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    grams.add(cleaned.slice(i, i + 2));
  }
  return grams;
}

/**
 * Finds overlapping multi-word Korean phrases (2~3 consecutive words) between two drafts
 * to highlight copy-paste segments in the similarity matrix inspector.
 */
export function extractSharedPhrases(textA: string, textB: string, maxItems = 5): string[] {
  const wordsA = textA
    .replace(/[.,!?()[\]"'~]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const wordsB = textB
    .replace(/[.,!?()[\]"'~]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (wordsA.length < 2 || wordsB.length < 2) return [];

  const shinglesB = new Set<string>();
  for (let i = 0; i < wordsB.length - 1; i += 1) {
    shinglesB.add(`${wordsB[i]} ${wordsB[i + 1]}`);
  }

  const found: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < wordsA.length - 1; i += 1) {
    const phrase = `${wordsA[i]} ${wordsA[i + 1]}`;
    if (shinglesB.has(phrase) && !seen.has(phrase)) {
      seen.add(phrase);
      found.push(phrase);
      if (found.length >= maxItems) break;
    }
  }
  return found;
}

export interface SimilarityAlert {
  studentSlotIdA: string;
  studentSlotIdB: string;
  similarity: number; // 0..1
  sharedPhrases: string[];
}

export interface SimilarityMatrixResult {
  studentIds: string[];
  /** Symmetric matrix [i][j] in 0..1 (1 on diagonal) */
  matrix: number[][];
  alerts: SimilarityAlert[];
  maxPairSimilarity: number;
  averagePairSimilarity: number;
}

/**
 * Computes full pairwise Jaccard similarity matrix across a class's student record drafts
 * plus overlapping phrase hints and elevated pair alerts.
 */
export function computeClassSimilarityMatrix(
  drafts: Array<{ studentSlotId: string; draftContent: string }>,
  threshold = 0.52
): SimilarityMatrixResult {
  const n = drafts.length;
  const studentIds = drafts.map((d) => d.studentSlotId);
  const matrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
  const gramCache = drafts.map((d) => getCharacterBigrams(d.draftContent));
  const alerts: SimilarityAlert[] = [];

  let pairSum = 0;
  let pairCount = 0;
  let maxPairSimilarity = 0;

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const a = gramCache[i];
      const b = gramCache[j];
      let similarity = 0;
      if (a.size > 0 && b.size > 0) {
        let intersection = 0;
        for (const g of a) {
          if (b.has(g)) intersection += 1;
        }
        const union = a.size + b.size - intersection;
        similarity = union === 0 ? 0 : Math.round((intersection / union) * 100) / 100;
      }

      matrix[i][j] = similarity;
      matrix[j][i] = similarity;
      pairSum += similarity;
      pairCount += 1;
      if (similarity > maxPairSimilarity) maxPairSimilarity = similarity;

      if (similarity >= threshold) {
        alerts.push({
          studentSlotIdA: drafts[i].studentSlotId,
          studentSlotIdB: drafts[j].studentSlotId,
          similarity,
          sharedPhrases: extractSharedPhrases(drafts[i].draftContent, drafts[j].draftContent),
        });
      }
    }
  }

  return {
    studentIds,
    matrix,
    alerts: alerts.sort((a, b) => b.similarity - a.similarity),
    maxPairSimilarity,
    averagePairSimilarity: pairCount > 0 ? Math.round((pairSum / pairCount) * 100) / 100 : 0,
  };
}

/**
 * Computes Jaccard similarity over Korean character bigrams across a class's student record drafts
 * to warn teachers about copy-paste / overly repetitive phrasing.
 */
export function detectClassRecordSimilarity(
  drafts: Array<{ studentSlotId: string; draftContent: string }>,
  threshold = 0.52
): SimilarityAlert[] {
  return computeClassSimilarityMatrix(drafts, threshold).alerts;
}

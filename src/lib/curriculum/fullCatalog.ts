import type { SchoolLevel } from "@/types/domain";
import type { CurriculumStandard } from "./standards2022";
import { CURRICULUM_STANDARDS_2022 } from "./standards2022";
import rawFullData from "./data/standards2022.full.json";

type CompactTuple = [
  string, // 0: code
  "e" | "m" | "h", // 1: schoolLevel
  string, // 2: gradeBand
  string, // 3: subject
  string, // 4: area
  string, // 5: text
];

interface IndexedStandard {
  item: CurriculumStandard;
  codeCompact: string;
  subjectCompact: string;
  areaCompact: string;
  textCompact: string;
  gradeCompact: string;
  haystack: string;
  bigrams: Set<string>;
}

const LEVEL_CODE_MAP: Record<"e" | "m" | "h", SchoolLevel> = {
  e: "elementary",
  m: "middle",
  h: "high",
};

const QUERY_ALIASES: Record<string, string> = {
  통사: "통합사회",
  통과: "통합과학",
  과탐실: "과학탐구실험",
  공국: "공통국어",
  공수: "공통수학",
  공영: "공통영어",
  한사: "한국사",
  확통: "확률과 통계",
  사문: "사회·문화",
  윤사: "윤리와 사상",
  세사: "세계사",
  법사: "법과 사회",
  독작: "독서와 작문",
  화언: "화법과 언어",
  영독작: "영어 독해와 작문",
  물리: "물리학",
  생물: "생명과학",
  생과: "생명과학",
  지학: "지구과학",
  지과: "지구과학",
  기가: "기술·가정",
  창체: "창의적 체험활동",
  초등: "초등",
  중학: "중학교",
  중등: "중학교",
  고등: "고등학교",
};

const CONCEPT_SYNONYMS: Record<string, string[]> = {
  의사소통: ["소통", "대화", "담화", "듣기", "말하기", "토의", "토론", "발표", "경청", "표현", "의견", "언어"],
  소통: ["의사소통", "대화", "담화", "토의", "토론", "경청", "공감"],
  나눗셈: ["나누", "나눗", "몫", "분할"],
  곱셈: ["곱하", "곱셈", "곱", "배수"],
  덧셈: ["더하", "덧셈", "합"],
  뺄셈: ["빼", "뺄셈", "차"],
  삼국시대: ["삼국", "고구려", "백제", "신라", "가야", "고대"],
  광합성: ["광합성", "양분", "엽록체", "식물", "잎", "호흡"],
  시조: ["시조", "시가", "고전", "운율", "문학"],
  확률: ["확률", "가능성", "경우의수", "우연", "표본", "통계"],
  글쓰기: ["쓰기", "작문", "논술", "논설문", "문단", "에세이", "비평문", "글"],
  문제해결: ["해결", "대안", "알고리즘", "문제분해", "탐구"],
  토론: ["토의", "입론", "반박", "논증", "설득", "주장", "의사소통", "대화"],
  협력: ["협업", "모둠", "팀", "공동체", "타협", "배려", "페어플레이", "소통"],
  환경: ["기후", "생태계", "플라스틱", "탄소", "에너지", "지속가능", "온난화", "자연"],
  디지털: ["인공지능", "ai", "정보", "알고리즘", "온라인", "매체", "컴퓨팅", "소프트웨어", "데이터"],
  민주: ["민주주의", "인권", "헌법", "선거", "자치", "시민", "기본권", "정치"],
  통계: ["그래프", "자료", "확률", "평균", "표준편차", "데이터", "표본"],
  탐구: ["실험", "관찰", "조사", "분석", "사료", "변인", "가설"],
  비평: ["감상", "비판적", "해석", "평가", "문학", "작품"],
  건강: ["체력", "운동", "스포츠", "안전", "보건", "신체"],
  경제: ["시장", "금융", "소비", "생산", "무역", "물가", "화폐", "소득"],
};

const TRAILING_PARTICLE_REGEX =
  /(에서|으로|에게|까지|부터|처럼|보다|끼리|하기|하다|의|을|를|이|가|은|는|과|와|에|로|도|만)$/;

function normalizeRomanAndPunct(val: string): string {
  return val
    .replace(/Ⅰ/g, "1")
    .replace(/Ⅱ/g, "2")
    .replace(/Ⅲ/g, "3")
    .replace(/[·⋅ㆍ]/g, "")
    .toLowerCase();
}

export function compactSearchText(val: string): string {
  return normalizeRomanAndPunct(val).replace(/[\s\-()[\]>,./~]+/g, "");
}

function makeBigrams(compact: string): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i < compact.length - 1; i += 1) {
    grams.add(compact.slice(i, i + 2));
  }
  return grams;
}

function stripKoreanParticle(token: string): string {
  if (token.length <= 2) return token;
  const stripped = token.replace(TRAILING_PARTICLE_REGEX, "");
  return stripped.length >= 2 ? stripped : token;
}

function inferAreaIfMissing(code: string, subject: string, area: string): string {
  if (area.trim()) return area.trim();
  if (subject === "영어") {
    if (/영01-/.test(code)) return "이해(듣기·읽기·의사소통)";
    if (/영02-/.test(code)) return "표현(말하기·쓰기·의사소통)";
  }
  return subject;
}

function buildDynamicSuggestedPrompt(std: {
  schoolLevel: SchoolLevel;
  subject: string;
  area: string;
  code: string;
  text: string;
}): string {
  const cleanSummary = std.text.replace(/[.。]+$/, "");
  if (std.schoolLevel === "elementary") {
    return `[${std.subject} · ${std.area}] '${cleanSummary}'와 관련된 우리 주변의 사례나 경험을 하나 골라 구체적으로 설명하고, 자신의 생각이나 실천 다짐을 3~4문장으로 서술해 봅시다.`;
  }
  if (std.schoolLevel === "middle") {
    return `[${std.subject} · ${std.area}] '${cleanSummary}'의 핵심 개념을 근거와 함께 설명하고, 실생활 또는 자료 사례에 적용하여 자신의 관점을 200자 이상으로 서술하시오.`;
  }
  return `[${std.subject} · ${std.area}] '${cleanSummary}'와 관련된 핵심 원리를 체계적으로 분석하고, 구체적 사례·근거를 들어 논리적으로 서술하시오. (300자 이상)`;
}

// Lazy singleton in-memory index loaded ONCE on the server
let cachedIndex: IndexedStandard[] | null = null;
let cachedLevelCounts: { elementary: number; middle: number; high: number } | null = null;

function getFullIndex(): IndexedStandard[] {
  if (cachedIndex) return cachedIndex;

  // Map hand-crafted featured prompts by code so exemplary prompts remain intact
  const featuredPromptByCode = new Map<string, string>();
  for (const featured of CURRICULUM_STANDARDS_2022) {
    featuredPromptByCode.set(featured.code, featured.suggestedPrompt);
  }

  const tuples = rawFullData as CompactTuple[];
  const list: IndexedStandard[] = [];
  const counts = { elementary: 0, middle: 0, high: 0 };

  for (const [code, lvCode, gradeBand, subject, rawArea, text] of tuples) {
    const schoolLevel = LEVEL_CODE_MAP[lvCode];
    counts[schoolLevel] += 1;
    const area = inferAreaIfMissing(code, subject, rawArea);
    const suggestedPrompt =
      featuredPromptByCode.get(code) ??
      buildDynamicSuggestedPrompt({ schoolLevel, subject, area, code, text });

    const item: CurriculumStandard = {
      code,
      schoolLevel,
      gradeBand,
      subject,
      area,
      text,
      keywords: [],
      suggestedPrompt,
    };

    const codeCompact = compactSearchText(code);
    const subjectCompact = compactSearchText(subject);
    const areaCompact = compactSearchText(area);
    const textCompact = compactSearchText(text);
    const gradeCompact = compactSearchText(gradeBand);
    const haystack = `${codeCompact} ${subjectCompact} ${areaCompact} ${textCompact} ${gradeCompact}`;

    list.push({
      item,
      codeCompact,
      subjectCompact,
      areaCompact,
      textCompact,
      gradeCompact,
      haystack,
      bigrams: makeBigrams(`${subjectCompact}${areaCompact}${textCompact}`),
    });
  }

  cachedIndex = list;
  cachedLevelCounts = counts;
  return list;
}

export function getFullCatalogStats(): {
  total: number;
  levelCounts: { elementary: number; middle: number; high: number };
} {
  const index = getFullIndex();
  return {
    total: index.length,
    levelCounts: cachedLevelCounts ?? { elementary: 0, middle: 0, high: 0 },
  };
}

export function getFullSubjectsForLevel(schoolLevel?: SchoolLevel | "all"): string[] {
  const index = getFullIndex();
  const filtered =
    schoolLevel && schoolLevel !== "all"
      ? index.filter((entry) => entry.item.schoolLevel === schoolLevel)
      : index;
  return Array.from(new Set(filtered.map((entry) => entry.item.subject)));
}

function matchesSubjectFilter(entry: IndexedStandard, subjectFilter: string): boolean {
  if (!subjectFilter || subjectFilter === "all") return true;
  if (subjectFilter === "제2외국어") {
    return (
      entry.item.subject.startsWith("생활 ") ||
      /(일본어|중국어|독일어|프랑스어|스페인어|러시아어|아랍어|베트남어)/.test(entry.item.subject)
    );
  }
  const target = compactSearchText(subjectFilter);
  if (!target) return true;
  if (entry.subjectCompact === target) return true;
  if (entry.subjectCompact.includes(target)) return true;
  // Also allow e.g. "통합교과(바른생활...)" to match "통합교과"
  if (target.includes(entry.subjectCompact) && entry.subjectCompact.length >= 2) return true;
  return false;
}

function expandTokenVariants(rawToken: string): {
  directVariants: string[];
  synonymVariants: string[];
} {
  const cleaned = compactSearchText(rawToken);
  if (!cleaned) return { directVariants: [], synonymVariants: [] };

  const stemmed = stripKoreanParticle(cleaned);
  const directSet = new Set<string>([cleaned]);
  if (stemmed && stemmed !== cleaned) directSet.add(stemmed);

  const alias = QUERY_ALIASES[cleaned] ?? QUERY_ALIASES[stemmed];
  if (alias) directSet.add(compactSearchText(alias));

  const synSet = new Set<string>();
  for (const key of [cleaned, stemmed, alias ? compactSearchText(alias) : ""]) {
    if (!key) continue;
    const syns = CONCEPT_SYNONYMS[key];
    if (syns) {
      for (const s of syns) {
        const sc = compactSearchText(s);
        if (sc && !directSet.has(sc)) synSet.add(sc);
      }
    }
  }

  return {
    directVariants: Array.from(directSet),
    synonymVariants: Array.from(synSet),
  };
}

function scorePool(
  pool: IndexedStandard[],
  query: string
): IndexedStandard[] {
  const trimmed = query.trim();
  if (!trimmed) return pool;

  const rawTokens = trimmed.split(/\s+/).filter(Boolean);
  const tokenInfos = rawTokens
    .map(expandTokenVariants)
    .filter((t) => t.directVariants.length > 0);

  if (tokenInfos.length === 0) return pool;

  // Tier 1: Strict ALL-token match (direct + stem/synonym)
  const tier1: Array<{ entry: IndexedStandard; score: number }> = [];
  // Tier 2: Partial multi-token match (for long phrases)
  const tier2: Array<{ entry: IndexedStandard; score: number; matchedTokens: number }> = [];

  for (const entry of pool) {
    let totalScore = 0;
    let matchedCount = 0;

    for (const info of tokenInfos) {
      const hitDirect = (target: string) => info.directVariants.some((v) => target.includes(v));
      const hitSyn = (target: string) => info.synonymVariants.some((v) => target.includes(v));

      let tokScore = 0;
      if (hitDirect(entry.codeCompact)) tokScore += 20;
      if (hitDirect(entry.subjectCompact)) tokScore += 14;
      if (hitDirect(entry.areaCompact)) tokScore += 10;
      if (hitDirect(entry.textCompact)) tokScore += 8;
      if (hitDirect(entry.gradeCompact)) tokScore += 4;

      if (tokScore === 0 && info.synonymVariants.length > 0) {
        if (hitSyn(entry.areaCompact)) tokScore += 4;
        else if (hitSyn(entry.subjectCompact)) tokScore += 3;
        else if (hitSyn(entry.textCompact)) tokScore += 2;
      }

      if (tokScore > 0) {
        matchedCount += 1;
        totalScore += tokScore;
      }
    }

    if (matchedCount === tokenInfos.length) {
      tier1.push({ entry, score: totalScore });
    } else if (tokenInfos.length > 1 && matchedCount > 0) {
      tier2.push({ entry, score: totalScore, matchedTokens: matchedCount });
    }
  }

  if (tier1.length > 0) {
    tier1.sort((a, b) => b.score - a.score);
    return tier1.map((x) => x.entry);
  }

  if (tier2.length > 0) {
    tier2.sort((a, b) => b.matchedTokens - a.matchedTokens || b.score - a.score);
    return tier2.map((x) => x.entry);
  }

  // Tier 3: Korean character-bigram fuzzy fallback for compound words (e.g. "화산폭발", "민주화운동")
  const queryCompact = compactSearchText(trimmed);
  if (queryCompact.length >= 3) {
    const qGrams = makeBigrams(queryCompact);
    const minOverlap = Math.max(1, Math.floor(qGrams.size / 3));
    const fuzzy: Array<{ entry: IndexedStandard; overlap: number }> = [];

    for (const entry of pool) {
      let overlap = 0;
      for (const g of qGrams) {
        if (entry.bigrams.has(g)) overlap += 1;
      }
      if (overlap >= minOverlap) {
        fuzzy.push({ entry, overlap });
      }
    }

    if (fuzzy.length > 0) {
      fuzzy.sort((a, b) => b.overlap - a.overlap);
      return fuzzy.map((x) => x.entry);
    }
  }

  return [];
}

export interface FullSearchOptions {
  query?: string;
  schoolLevel?: SchoolLevel | "all";
  subject?: string;
  limit?: number;
}

export interface FullSearchResult {
  items: CurriculumStandard[];
  totalMatched: number;
  catalogTotal: number;
  levelCounts: { elementary: number; middle: number; high: number };
  expandedScope: "exact" | "all_subjects" | "all_levels";
}

/**
 * Full-catalog search across ALL 4,450 official 2022 Revised National Curriculum standards
 * with Korean particle stripping, morphological/competency synonym expansion, bigram fuzzy
 * fallback, and automatic scope expansion.
 */
export function searchFullCurriculum2022(options: FullSearchOptions = {}): FullSearchResult {
  const { query = "", schoolLevel = "all", subject = "all", limit = 30 } = options;
  const safeLimit = Math.max(1, Math.min(100, limit));
  const index = getFullIndex();
  const stats = getFullCatalogStats();

  const levelPool =
    schoolLevel === "all"
      ? index
      : index.filter((entry) => entry.item.schoolLevel === schoolLevel);

  const exactPool =
    subject && subject !== "all"
      ? levelPool.filter((entry) => matchesSubjectFilter(entry, subject))
      : levelPool;

  const exactMatches = scorePool(exactPool, query);
  if (exactMatches.length > 0 || !query.trim()) {
    return {
      items: exactMatches.slice(0, safeLimit).map((e) => e.item),
      totalMatched: exactMatches.length,
      catalogTotal: stats.total,
      levelCounts: stats.levelCounts,
      expandedScope: "exact",
    };
  }

  // Fallback 1: expand subject filter within the same school level
  if (subject && subject !== "all") {
    const sameLevelMatches = scorePool(levelPool, query);
    if (sameLevelMatches.length > 0) {
      return {
        items: sameLevelMatches.slice(0, safeLimit).map((e) => e.item),
        totalMatched: sameLevelMatches.length,
        catalogTotal: stats.total,
        levelCounts: stats.levelCounts,
        expandedScope: "all_subjects",
      };
    }
  }

  // Fallback 2: expand across all school levels
  if (schoolLevel !== "all") {
    const allLevelMatches = scorePool(index, query);
    if (allLevelMatches.length > 0) {
      return {
        items: allLevelMatches.slice(0, safeLimit).map((e) => e.item),
        totalMatched: allLevelMatches.length,
        catalogTotal: stats.total,
        levelCounts: stats.levelCounts,
        expandedScope: "all_levels",
      };
    }
  }

  return {
    items: [],
    totalMatched: 0,
    catalogTotal: stats.total,
    levelCounts: stats.levelCounts,
    expandedScope: "exact",
  };
}

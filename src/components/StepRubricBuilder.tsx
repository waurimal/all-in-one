"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  RubricCriterion,
  ScaleType,
  SchoolLevel,
} from "@/types/domain";
import {
  getSubjectsForLevel,
  searchCurriculumStandardsSmart,
  type CurriculumStandard,
} from "@/lib/curriculum/standards2022";
import { generateQrAnswerSheetPdf } from "@/lib/pdf/qrSheetGenerator";

interface StepRubricBuilderProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  onUpdateAssessment: (next: Assessment) => void;
  onNext: () => void;
}

const LEVEL_LABELS: Record<SchoolLevel | "all", string> = {
  all: "전체 학교급",
  elementary: "초등학교",
  middle: "중학교",
  high: "고등학교",
};

export default function StepRubricBuilder({
  classroom,
  rosterMap,
  assessment,
  onUpdateAssessment,
  onNext,
}: StepRubricBuilderProps) {
  const [generatingRubric, setGeneratingRubric] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [includeStudentNamesOnPdf, setIncludeStudentNamesOnPdf] = useState(true);
  const [includeRubricSummaryOnPdf, setIncludeRubricSummaryOnPdf] = useState(true);
  const [sheetMode, setSheetMode] = useState<"roster" | "blank">("roster");
  const [blankSheetCount, setBlankSheetCount] = useState(5);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 2022 Revised Curriculum Full DB (4,450+ standards via /api/curriculum/search) state
  const [stdBrowserOpen, setStdBrowserOpen] = useState(true);
  const [stdLevelFilter, setStdLevelFilter] = useState<SchoolLevel | "all">(classroom.schoolLevel);
  const [stdSubjectFilter, setStdSubjectFilter] = useState<string>("all");
  const [stdQuery, setStdQuery] = useState("");
  const [stdLimit, setStdLimit] = useState(30);
  const [lastSearchedQuery, setLastSearchedQuery] = useState<string | null>(null);
  const [appliedStdCode, setAppliedStdCode] = useState<string | null>(null);

  const [matchedStandards, setMatchedStandards] = useState<CurriculumStandard[]>([]);
  const [totalMatchedCount, setTotalMatchedCount] = useState<number>(0);
  const [catalogTotal, setCatalogTotal] = useState<number>(4450);
  const [levelCounts, setLevelCounts] = useState<{
    elementary: number;
    middle: number;
    high: number;
  }>({ elementary: 621, middle: 715, high: 3114 });
  const [catalogSubjects, setCatalogSubjects] = useState<string[]>([]);
  const [expandedScope, setExpandedScope] = useState<"exact" | "all_subjects" | "all_levels">(
    "exact"
  );
  const [searchingStandards, setSearchingStandards] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const quickSubjects = useMemo(() => {
    const presetList = getSubjectsForLevel(stdLevelFilter === "all" ? undefined : stdLevelFilter);
    return stdLevelFilter === "high" ? presetList.slice(0, 14) : presetList;
  }, [stdLevelFilter]);

  const fetchCurriculumStandards = useCallback(
    async (params: {
      query: string;
      level: SchoolLevel | "all";
      subject: string;
      limit: number;
    }) => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setSearchingStandards(true);

      try {
        const sp = new URLSearchParams({
          q: params.query,
          level: params.level,
          subject: params.subject,
          limit: String(params.limit),
        });
        const res = await fetch(`/api/curriculum/search?${sp.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("성취기준 검색 API 오류");
        const data = (await res.json()) as {
          items: CurriculumStandard[];
          totalMatched: number;
          catalogTotal: number;
          levelCounts: { elementary: number; middle: number; high: number };
          subjects: string[];
          expandedScope: "exact" | "all_subjects" | "all_levels";
        };
        setMatchedStandards(data.items);
        setTotalMatchedCount(data.totalMatched);
        setCatalogTotal(data.catalogTotal);
        if (data.levelCounts) setLevelCounts(data.levelCounts);
        if (Array.isArray(data.subjects)) setCatalogSubjects(data.subjects);
        setExpandedScope(data.expandedScope);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        // Graceful offline fallback using bundled featured subset
        const fallback = searchCurriculumStandardsSmart({
          query: params.query,
          schoolLevel: params.level,
          subject: params.subject,
          limit: params.limit,
        });
        setMatchedStandards(fallback.items);
        setTotalMatchedCount(fallback.items.length);
        setExpandedScope(fallback.expandedScope);
      } finally {
        if (!controller.signal.aborted) {
          setSearchingStandards(false);
        }
      }
    },
    []
  );

  // Sync 2022 curriculum browser filters automatically when classroom schoolLevel/subject
  // OR active assessment changes (e.g. clicking "+ 새 수행평가 추가")
  useEffect(() => {
    setStdLevelFilter(classroom.schoolLevel);
    setStdSubjectFilter(classroom.subject || "all");
    setStdBrowserOpen(true);
    setStdQuery("");
    setStdLimit(30);
    setLastSearchedQuery(null);
    setAppliedStdCode(null);
  }, [classroom.schoolLevel, classroom.subject, assessment.id]);

  // Debounced live fetch across full 4,450-standard 2022 catalog
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCurriculumStandards({
        query: stdQuery,
        level: stdLevelFilter,
        subject: stdSubjectFilter,
        limit: stdLimit,
      });
    }, stdQuery.trim() ? 180 : 0);

    return () => clearTimeout(timer);
  }, [stdQuery, stdLevelFilter, stdSubjectFilter, stdLimit, fetchCurriculumStandards]);

  function handleSearchStandardsSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = stdQuery.trim();
    setStdBrowserOpen(true);
    setStdLimit(30);
    setLastSearchedQuery(trimmed || null);
    void fetchCurriculumStandards({
      query: trimmed,
      level: stdLevelFilter,
      subject: stdSubjectFilter,
      limit: 30,
    });
  }

  function handleApplyStandard(std: CurriculumStandard, includePrompt: boolean) {
    onUpdateAssessment({
      ...assessment,
      achievementStandardCode: std.code,
      achievementStandardText: std.text,
      ...(includePrompt
        ? {
            promptQuestion: std.suggestedPrompt,
            title:
              assessment.title.trim().length === 0 || assessment.title.includes("수행평가")
                ? `${std.subject} ${std.area} 서·논술형 수행평가`
                : assessment.title,
          }
        : {}),
    });
    setAppliedStdCode(std.code);
    setStatusMessage(
      includePrompt
        ? `2022 개정 성취기준 ${std.code}과 예시 서·논술형 문항을 함께 적용했습니다.`
        : `2022 개정 성취기준 ${std.code}을 적용했습니다.`
    );
    setTimeout(() => setAppliedStdCode(null), 2000);
  }

  async function handleGenerateAiRubric() {
    setGeneratingRubric(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/ai/rubric", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolLevel: classroom.schoolLevel,
          grade: classroom.grade,
          subject: classroom.subject,
          achievementStandardCode: assessment.achievementStandardCode,
          achievementStandardText: assessment.achievementStandardText,
          promptQuestion: assessment.promptQuestion,
          scaleType: assessment.scaleType,
          totalMaxScore: assessment.rubric.totalMaxScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "루브릭 생성 실패");
      }
      onUpdateAssessment({
        ...assessment,
        rubric: data.rubric,
      });
      setStatusMessage(
        data.mode === "gemini"
          ? "Gemini AI가 성취기준 기반 루브릭 초안을 생성했습니다."
          : "로컬 데모 모드로 루브릭 초안을 생성했습니다. (.env.local에 GEMINI_API_KEY를 넣으면 실제 AI로 전환됩니다.)"
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "루브릭 생성 오류");
    } finally {
      setGeneratingRubric(false);
    }
  }

  async function handleDownloadQrPdf() {
    setGeneratingPdf(true);
    setErrorMessage(null);
    try {
      const pdfBytes = await generateQrAnswerSheetPdf({
        classroom,
        assessment,
        rosterMap,
        includeStudentNames: includeStudentNamesOnPdf,
        includeQr: sheetMode === "roster",
        includeRubricSummary: includeRubricSummaryOnPdf,
        sheetMode,
        blankCount: blankSheetCount,
      });

      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        sheetMode === "blank"
          ? `${classroom.grade}_${classroom.className}_공용답안지_${blankSheetCount}매.pdf`
          : `${classroom.grade}_${classroom.className}_QR답안지.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(
        sheetMode === "blank"
          ? `브라우저 로컬에서 공용 빈 답안지 ${blankSheetCount}명분 PDF를 생성했습니다.`
          : `브라우저 로컬에서 ${classroom.studentSlots.length}명분 전용 QR 답안지 PDF를 생성했습니다.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "PDF 생성 중 오류가 발생했습니다.");
    } finally {
      setGeneratingPdf(false);
    }
  }

  function updateCriterion(index: number, patch: Partial<RubricCriterion>) {
    const nextCriteria = assessment.rubric.criteria.map((c, idx) =>
      idx === index ? { ...c, ...patch } : c
    );
    const nextTotal = nextCriteria.reduce((sum, c) => sum + Number(c.maxScore || 0), 0);
    onUpdateAssessment({
      ...assessment,
      rubric: {
        ...assessment.rubric,
        totalMaxScore: nextTotal,
        criteria: nextCriteria,
      },
    });
  }

  function addCriterion() {
    const nextCriteria: RubricCriterion[] = [
      ...assessment.rubric.criteria,
      {
        id: `crit_${Date.now()}`,
        title: "새 평가 요소",
        maxScore: 2,
        keywords: [],
        levels: [
          { label: "상", score: 2, description: "기준을 충분히 충족함." },
          { label: "중", score: 1, description: "기준을 부분적으로 충족함." },
          { label: "하", score: 0, description: "보완이 필요함." },
        ],
      },
    ];
    onUpdateAssessment({
      ...assessment,
      rubric: {
        ...assessment.rubric,
        totalMaxScore: nextCriteria.reduce((s, c) => s + c.maxScore, 0),
        criteria: nextCriteria,
      },
    });
  }

  function removeCriterion(index: number) {
    if (assessment.rubric.criteria.length <= 1) return;
    const nextCriteria = assessment.rubric.criteria.filter((_, idx) => idx !== index);
    onUpdateAssessment({
      ...assessment,
      rubric: {
        ...assessment.rubric,
        totalMaxScore: nextCriteria.reduce((s, c) => s + c.maxScore, 0),
        criteria: nextCriteria,
      },
    });
  }

  return (
    <div className="space-y-6">
      {/* 2022 Revised Curriculum Embedded Instant Search Drawer/Card */}
      <section className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2022 개정 교육과정 성취기준 전체 검색 (총 {catalogTotal.toLocaleString()}종 · 초등{" "}
                {levelCounts.elementary} · 중등 {levelCounts.middle} · 고등{" "}
                {levelCounts.high.toLocaleString()})
              </h2>
              <p className="text-xs text-slate-500">
                교육부 2022 개정 초·중·고 전 교과 성취기준에서 어떤 단어·코드(예: 의사소통, 분수의 나눗셈, 광합성, 헌법, 시조, 자석)든 바로 검색해 원클릭 적용하세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={stdBrowserOpen}
            onClick={() => setStdBrowserOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-100"
          >
            {stdBrowserOpen ? (
              <>
                접기 <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                성취기준 검색 열기 <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        {stdBrowserOpen && (
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
            <form
              onSubmit={handleSearchStandardsSubmit}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="relative min-w-[220px] flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="std-search-input" className="visually-hidden">
                  2022 개정 성취기준 검색
                </label>
                <input
                  id="std-search-input"
                  type="search"
                  value={stdQuery}
                  onChange={(e) => {
                    setStdQuery(e.target.value);
                    if (!e.target.value.trim()) setLastSearchedQuery(null);
                  }}
                  placeholder="2022 개정 성취기준 모든 단어·코드 검색 (예: 의사소통, 분수의 나눗셈, 광합성, 삼국시대, 헌법, 자석)..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/60 py-2 pl-9 pr-3 text-xs focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={searchingStandards}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-70"
              >
                {searchingStandards ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                검색
              </button>

              {(stdQuery || stdSubjectFilter !== "all" || stdLevelFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setStdQuery("");
                    setStdLimit(30);
                    setLastSearchedQuery(null);
                    setStdLevelFilter("all");
                    setStdSubjectFilter("all");
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  필터 초기화
                </button>
              )}

              <div className="flex flex-wrap gap-1" role="group" aria-label="학교급 필터">
                {(["all", "elementary", "middle", "high"] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    aria-pressed={stdLevelFilter === lv}
                    onClick={() => {
                      setStdLevelFilter(lv);
                      setStdSubjectFilter("all");
                      setStdLimit(30);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      stdLevelFilter === lv
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {LEVEL_LABELS[lv]}
                  </button>
                ))}
              </div>
            </form>

            {/* Quick competency/topic keyword chips + live total matched badge */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-500">빠른 검색:</span>
              {["의사소통", "분수의 나눗셈", "광합성", "헌법", "인공지능", "확률", "자석", "토론"].map(
                (kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => {
                      setStdQuery(kw);
                      setStdLimit(30);
                      setLastSearchedQuery(kw);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 font-semibold transition ${
                      stdQuery === kw
                        ? "border-indigo-500 bg-indigo-100 text-indigo-900"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-800"
                    }`}
                  >
                    #{kw}
                  </button>
                )
              )}
              <span role="status" aria-live="polite" className="ml-auto flex items-center gap-2 font-semibold text-indigo-700">
                <span>
                  {searchingStandards
                    ? "전체 DB 검색 중..."
                    : lastSearchedQuery
                      ? `"${lastSearchedQuery}" 총 ${totalMatchedCount.toLocaleString()}건 검색됨 (${matchedStandards.length}건 표시)`
                      : `현재 조건 총 ${totalMatchedCount.toLocaleString()}건 (${matchedStandards.length}건 표시)`}
                </span>
                {!searchingStandards &&
                  stdQuery.trim().length > 0 &&
                  stdSubjectFilter !== "all" &&
                  expandedScope === "exact" && (
                    <button
                      type="button"
                      onClick={() => {
                        setStdSubjectFilter("all");
                        setStdLimit(30);
                      }}
                      className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                    >
                      {LEVEL_LABELS[stdLevelFilter]} 전체 교과에서 보기
                    </button>
                  )}
              </span>
            </div>

            {/* Subject filter chips + full elective subject picker */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={stdSubjectFilter === "all"}
                onClick={() => {
                  setStdSubjectFilter("all");
                  setStdLimit(30);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  stdSubjectFilter === "all"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                전체 교과
              </button>
              {quickSubjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  aria-pressed={stdSubjectFilter === subj}
                  onClick={() => {
                    setStdSubjectFilter(subj);
                    setStdLimit(30);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    stdSubjectFilter === subj
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {subj}
                </button>
              ))}
              {catalogSubjects.length > quickSubjects.length && (
                <div className="ml-auto flex items-center gap-1">
                  <label htmlFor="std-all-subjects-select" className="visually-hidden">
                    전체 과목 필터
                  </label>
                  <select
                    id="std-all-subjects-select"
                    value={catalogSubjects.includes(stdSubjectFilter) ? stdSubjectFilter : "all"}
                    onChange={(e) => {
                      setStdSubjectFilter(e.target.value);
                      setStdLimit(30);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    <option value="all">
                      세부 과목 전체 선택 ({catalogSubjects.length}개)...
                    </option>
                    {catalogSubjects.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Inline apply feedback & automatic search scope expansion notice */}
            {appliedStdCode && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800"
              >
                ✓ 성취기준 {appliedStdCode}이 현재 수행평가({assessment.title})에 즉시 반영되었습니다.
              </p>
            )}

            {expandedScope !== "exact" && matchedStandards.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-900">
                <span>
                  {expandedScope === "all_subjects"
                    ? `선택된 과목('${stdSubjectFilter}')에 일치 항목이 없어 '${LEVEL_LABELS[stdLevelFilter]} 전체 교과'로 자동 확장해 총 ${totalMatchedCount.toLocaleString()}건을 찾았습니다.`
                    : `현재 필터에 일치 항목이 없어 '전체 학교급·전체 교과'로 자동 확장해 총 ${totalMatchedCount.toLocaleString()}건을 찾았습니다.`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (expandedScope === "all_levels") setStdLevelFilter("all");
                    setStdSubjectFilter("all");
                  }}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  전체 필터로 고정
                </button>
              </div>
            )}

            {/* Matching results */}
            {matchedStandards.length > 0 ? (
              <div className="space-y-2.5">
                <ul className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                  {matchedStandards.map((std) => {
                    const isCurrent = assessment.achievementStandardCode === std.code;
                    const justApplied = appliedStdCode === std.code;
                    return (
                      <li
                        key={`${std.schoolLevel}_${std.code}`}
                        className={`flex flex-col justify-between rounded-xl border p-3 text-xs transition ${
                        isCurrent
                          ? "border-indigo-400 bg-indigo-50/60"
                          : "border-slate-200 bg-slate-50/40 hover:bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-900">
                            {std.code}
                          </span>
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {std.gradeBand} · {std.subject}
                          </span>
                          <span className="text-[10px] text-slate-500">{std.area}</span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-slate-800">{std.text}</p>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-200/60 pt-2">
                        <button
                          type="button"
                          onClick={() => handleApplyStandard(std, false)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {justApplied ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              적용됨
                            </span>
                          ) : (
                            "성취기준 적용"
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyStandard(std, true)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          + 예시 문항 함께 적용
                        </button>
                      </div>
                    </li>
                  );
                })}
                </ul>
                {totalMatchedCount > matchedStandards.length && stdLimit < 100 && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      disabled={searchingStandards}
                      onClick={() => setStdLimit((prev) => Math.min(100, prev + 30))}
                      className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                    >
                      검색 결과 더 보기 ({matchedStandards.length} / {totalMatchedCount.toLocaleString()}건)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 py-5 text-center text-xs text-slate-500">
                검색 조건에 맞는 2022 개정 성취기준이 없습니다. 학교급 필터를 &ldquo;전체 학교급&rdquo;으로 변경하거나 다른 키워드로 검색해 보세요.
              </p>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Assessment definition */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-5 w-5 text-blue-600" aria-hidden="true" />
            평가 문항 및 성취기준
          </h2>

          <div>
            <label htmlFor="asm-title" className="block text-xs font-semibold text-slate-600">
              수행평가 제목
            </label>
            <input
              id="asm-title"
              type="text"
              value={assessment.title}
              onChange={(e) => onUpdateAssessment({ ...assessment, title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-1">
              <label htmlFor="asm-code" className="block text-xs font-semibold text-slate-600">
                성취기준 코드
              </label>
              <input
                id="asm-code"
                type="text"
                value={assessment.achievementStandardCode}
                onChange={(e) =>
                  onUpdateAssessment({ ...assessment, achievementStandardCode: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="asm-scale" className="block text-xs font-semibold text-slate-600">
                채점 척도
              </label>
              <select
                id="asm-scale"
                value={assessment.scaleType}
                onChange={(e) =>
                  onUpdateAssessment({
                    ...assessment,
                    scaleType: e.target.value as ScaleType,
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="points">배점 + 부분점수형 (중·고 권장)</option>
                <option value="level_3">3단계 (상 / 중 / 하 — 초등 권장)</option>
                <option value="level_4">4단계 (매우잘함 ~ 노력요함)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="asm-std-text" className="block text-xs font-semibold text-slate-600">
              성취기준 내용
            </label>
            <textarea
              id="asm-std-text"
              rows={2}
              value={assessment.achievementStandardText}
              onChange={(e) =>
                onUpdateAssessment({ ...assessment, achievementStandardText: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="asm-prompt" className="block text-xs font-semibold text-slate-600">
              서·논술형 평가 문항 (수식은 $...$ LaTeX 입력 지원)
            </label>
            <textarea
              id="asm-prompt"
              rows={4}
              value={assessment.promptQuestion}
              onChange={(e) =>
                onUpdateAssessment({ ...assessment, promptQuestion: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerateAiRubric}
            disabled={generatingRubric}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {generatingRubric ? "AI 루브릭 생성 중..." : "AI로 채점기준표(루브릭) 초안 생성"}
          </button>

          {/* Local QR / Blank Answer Sheet PDF Generator */}
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                답안지 PDF 로컬 출력 (QR 개별형 · 공용 빈 양식)
              </h3>
              <p className="mt-1 text-xs text-emerald-800">
                스캔 정렬 코너 마커, 상단 자동 마스킹 구역, 성취기준 줄바꿈이 적용된 A4 PDF를 브라우저에서 바로 생성합니다.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={sheetMode === "roster"}
                onClick={() => setSheetMode("roster")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  sheetMode === "roster"
                    ? "bg-emerald-700 text-white"
                    : "border border-emerald-200 bg-white text-emerald-900"
                }`}
              >
                학생별 QR 답안지
              </button>
              <button
                type="button"
                aria-pressed={sheetMode === "blank"}
                onClick={() => setSheetMode("blank")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  sheetMode === "blank"
                    ? "bg-emerald-700 text-white"
                    : "border border-emerald-200 bg-white text-emerald-900"
                }`}
              >
                공용 빈 답안지
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex flex-col gap-1 font-medium text-emerald-950">
                학생당 쪽수
                <select
                  value={assessment.pagesPerStudent}
                  onChange={(e) =>
                    onUpdateAssessment({
                      ...assessment,
                      pagesPerStudent: Math.max(1, Number.parseInt(e.target.value, 10)),
                    })
                  }
                  className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs font-semibold"
                >
                  <option value={1}>1쪽 (단면)</option>
                  <option value={2}>2쪽 (양면/긴 논술)</option>
                  <option value={3}>3쪽</option>
                </select>
              </label>

              {sheetMode === "blank" && (
                <label className="flex flex-col gap-1 font-medium text-emerald-950">
                  공용 인쇄 매수
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={blankSheetCount}
                    onChange={(e) =>
                      setBlankSheetCount(
                        Math.max(1, Math.min(60, Number.parseInt(e.target.value || "1", 10)))
                      )
                    }
                    className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-xs font-semibold"
                  />
                </label>
              )}
            </div>

            <div className="space-y-1.5">
              {sheetMode === "roster" && (
                <label className="flex items-center gap-2 text-xs text-emerald-950">
                  <input
                    type="checkbox"
                    checked={includeStudentNamesOnPdf}
                    onChange={(e) => setIncludeStudentNamesOnPdf(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  복호화된 학생 이름을 상단 마스킹 영역에 미리 인쇄
                </label>
              )}
              <label className="flex items-center gap-2 text-xs text-emerald-950">
                <input
                  type="checkbox"
                  checked={includeRubricSummaryOnPdf}
                  onChange={(e) => setIncludeRubricSummaryOnPdf(e.target.checked)}
                  className="accent-emerald-600"
                />
                답안지 1쪽에 채점 기준표(루브릭) 요약 함께 인쇄
              </label>
            </div>

            <button
              type="button"
              onClick={handleDownloadQrPdf}
              disabled={generatingPdf}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {generatingPdf
                ? "PDF 생성 중..."
                : sheetMode === "blank"
                  ? `공용 빈 답안지 PDF 다운로드 (${blankSheetCount}명분)`
                  : `전용 QR 답안지 PDF 다운로드 (${classroom.studentSlots.length}명분)`}
            </button>
          </div>
        </section>

        {/* Editable Rubric table */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                채점기준표 (총점 {assessment.rubric.totalMaxScore}점)
              </h2>
              <p className="text-xs text-slate-500">
                교사가 직접 항목·배점·부분점수 가이드를 수정하면 AI 채점 프롬프트에 즉시 반영됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={addCriterion}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              요소 추가
            </button>
          </div>

          {statusMessage && (
            <p role="status" aria-live="polite" className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800">
              {statusMessage}
            </p>
          )}
          {errorMessage && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          )}

          <div className="space-y-3">
            {assessment.rubric.criteria.map((criterion, idx) => (
              <div
                key={criterion.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                    요소 {idx + 1}
                  </span>
                  <input
                    type="text"
                    aria-label={`평가 요소 ${idx + 1} 이름`}
                    value={criterion.title}
                    onChange={(e) => updateCriterion(idx, { title: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                  />
                  <div className="flex items-center gap-1">
                    <label htmlFor={`crit-score-${criterion.id}`} className="text-xs text-slate-600">
                      배점
                    </label>
                    <input
                      id={`crit-score-${criterion.id}`}
                      type="number"
                      min={1}
                      max={50}
                      value={criterion.maxScore}
                      onChange={(e) =>
                        updateCriterion(idx, {
                          maxScore: Math.max(1, Number.parseInt(e.target.value || "1", 10)),
                        })
                      }
                      className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCriterion(idx)}
                    aria-label={`평가 요소 ${idx + 1} 삭제`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {criterion.levels.map((lv, lvIdx) => (
                    <div
                      key={`${criterion.id}_${lv.label}`}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span>{lv.label}</span>
                        <span className="text-blue-700">{lv.score}점</span>
                      </div>
                      <textarea
                        rows={2}
                        aria-label={`${criterion.title} ${lv.label} 기준`}
                        value={lv.description}
                        onChange={(e) => {
                          const nextLevels = criterion.levels.map((item, i) =>
                            i === lvIdx ? { ...item, description: e.target.value } : item
                          );
                          updateCriterion(idx, { levels: nextLevels });
                        }}
                        className="mt-1 w-full rounded border border-slate-200 p-1.5 text-[11px] text-slate-700"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rubric-model" className="block text-xs font-semibold text-slate-600">
                모범답안
              </label>
              <textarea
                id="rubric-model"
                rows={3}
                value={assessment.rubric.modelAnswer}
                onChange={(e) =>
                  onUpdateAssessment({
                    ...assessment,
                    rubric: { ...assessment.rubric, modelAnswer: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="rubric-partial" className="block text-xs font-semibold text-slate-600">
                부분점수·유사표현 인정 가이드
              </label>
              <textarea
                id="rubric-partial"
                rows={3}
                value={assessment.rubric.partialCreditGuide}
                onChange={(e) =>
                  onUpdateAssessment({
                    ...assessment,
                    rubric: { ...assessment.rubric, partialCreditGuide: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          다음 단계: 로컬 PDF 분할 & 개인정보 마스킹 →
        </button>
      </div>
    </div>
  );
}

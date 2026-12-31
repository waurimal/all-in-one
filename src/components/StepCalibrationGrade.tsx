"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Keyboard,
  Play,
  Sigma,
  Sliders,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  Submission,
} from "@/types/domain";
import {
  formatAnonymousLabel,
  getUniqueClassesFromSlots,
  resolveDisplayName,
} from "@/lib/crypto/rosterVault";
import { containsMathNotation } from "@/lib/math/latexToHtml";
import MathText from "./MathText";

interface StepCalibrationGradeProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  submissions: Submission[];
  onUpdateSubmissions: (next: Submission[]) => void;
  onNext: () => void;
}

export default function StepCalibrationGrade({
  classroom,
  rosterMap,
  assessment,
  submissions,
  onUpdateSubmissions,
  onNext,
}: StepCalibrationGradeProps) {
  const [selectedId, setSelectedId] = useState<string>(submissions[0]?.id ?? "");
  const [filterMode, setFilterMode] = useState<"all" | "review" | "unconfirmed">("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [zoomed, setZoomed] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [showMathPreview, setShowMathPreview] = useState(true);
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [focusedCriterionIdx, setFocusedCriterionIdx] = useState(0);
  const [gradingBusy, setGradingBusy] = useState(false);
  const [progressInfo, setProgressInfo] = useState<{ done: number; total: number; label: string } | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const uniqueClasses = useMemo(
    () => getUniqueClassesFromSlots(classroom.studentSlots),
    [classroom.studentSlots]
  );

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      if (classFilter !== "all" && sub.className !== classFilter) return false;
      if (filterMode === "review") return Boolean(sub.grading?.needsTeacherReview);
      if (filterMode === "unconfirmed") return !sub.grading?.teacherConfirmed;
      return true;
    });
  }, [submissions, filterMode, classFilter]);

  const activeSubmission =
    filteredSubmissions.find((s) => s.id === selectedId) ??
    submissions.find((s) => s.id === selectedId) ??
    filteredSubmissions[0] ??
    submissions[0];

  const confirmedCalibrationSamples = useMemo(
    () => submissions.filter((s) => s.isCalibrationSample && s.grading?.teacherConfirmed),
    [submissions]
  );

  // Class-level grading stats
  const classStats = useMemo(() => {
    const graded = submissions.filter((s) => s.grading);
    if (graded.length === 0) {
      return { gradedCount: 0, avg: 0, max: 0, min: 0 };
    }
    const totals = graded.map((s) => s.grading!.totalScore);
    const sum = totals.reduce((a, b) => a + b, 0);
    return {
      gradedCount: graded.length,
      avg: Math.round((sum / graded.length) * 10) / 10,
      max: Math.max(...totals),
      min: Math.min(...totals),
    };
  }, [submissions]);

  const updateCriterionScore = useCallback(
    (submissionId: string, criterionId: string, nextScore: number) => {
      const next = submissions.map((sub) => {
        if (sub.id !== submissionId || !sub.grading) return sub;
        const updatedScores = sub.grading.criterionScores.map((cs) =>
          cs.criterionId === criterionId ? { ...cs, score: nextScore } : cs
        );
        const totalScore = updatedScores.reduce((acc, s) => acc + s.score, 0);
        return {
          ...sub,
          grading: {
            ...sub.grading,
            criterionScores: updatedScores,
            totalScore,
          },
        };
      });
      onUpdateSubmissions(next);
    },
    [submissions, onUpdateSubmissions]
  );

  const confirmSubmission = useCallback(
    (submissionId: string) => {
      const next = submissions.map((sub) =>
        sub.id === submissionId && sub.grading
          ? {
              ...sub,
              grading: {
                ...sub.grading,
                teacherConfirmed: true,
                needsTeacherReview: false,
              },
            }
          : sub
      );
      onUpdateSubmissions(next);

      const idx = filteredSubmissions.findIndex((s) => s.id === submissionId);
      if (idx >= 0 && idx < filteredSubmissions.length - 1) {
        setSelectedId(filteredSubmissions[idx + 1].id);
        setFocusedCriterionIdx(0);
      }
    },
    [submissions, filteredSubmissions, onUpdateSubmissions]
  );

  // Enhanced keyboard shortcuts:
  // J / K (next/prev student), [ / ] (prev/next criterion), 0-9 (score active criterion),
  // Enter / Ctrl+Enter (confirm & advance), Z (zoom toggle), ? (shortcut help)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && activeSubmission?.grading) {
          e.preventDefault();
          confirmSubmission(activeSubmission.id);
        }
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        setShowShortcutHelp((v) => !v);
        return;
      }

      if (e.key === "z" || e.key === "Z") {
        e.preventDefault();
        setZoomed((z) => !z);
        return;
      }

      if (e.key === "j" || e.key === "J") {
        const idx = filteredSubmissions.findIndex((s) => s.id === activeSubmission?.id);
        if (idx >= 0 && idx < filteredSubmissions.length - 1) {
          setSelectedId(filteredSubmissions[idx + 1].id);
          setFocusedCriterionIdx(0);
        }
        return;
      }

      if (e.key === "k" || e.key === "K") {
        const idx = filteredSubmissions.findIndex((s) => s.id === activeSubmission?.id);
        if (idx > 0) {
          setSelectedId(filteredSubmissions[idx - 1].id);
          setFocusedCriterionIdx(0);
        }
        return;
      }

      const criteriaCount = assessment.rubric.criteria.length;
      if (criteriaCount > 0 && (e.key === "[" || e.key === "]")) {
        e.preventDefault();
        setFocusedCriterionIdx((prev) =>
          e.key === "]" ? (prev + 1) % criteriaCount : (prev - 1 + criteriaCount) % criteriaCount
        );
        return;
      }

      if (/^[0-9]$/.test(e.key) && activeSubmission?.grading && criteriaCount > 0) {
        const val = Number.parseInt(e.key, 10);
        const safeIdx = Math.min(focusedCriterionIdx, criteriaCount - 1);
        const targetCrit = assessment.rubric.criteria[safeIdx];
        if (targetCrit && val <= targetCrit.maxScore) {
          e.preventDefault();
          updateCriterionScore(activeSubmission.id, targetCrit.id, val);
          // Auto-advance criterion focus for rapid multi-criterion scoring
          if (safeIdx < criteriaCount - 1) {
            setFocusedCriterionIdx(safeIdx + 1);
          }
        }
        return;
      }

      if (e.key === "Enter" && activeSubmission?.grading) {
        e.preventDefault();
        confirmSubmission(activeSubmission.id);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeSubmission,
    assessment.rubric.criteria,
    confirmSubmission,
    filteredSubmissions,
    focusedCriterionIdx,
    updateCriterionScore,
  ]);

  async function runGradingBatch(targetSubmissions: Submission[], useCalibration: boolean) {
    const gradable = targetSubmissions.filter((s) => s.pages.length > 0);
    if (gradable.length === 0) {
      setErrorMsg("채점할 스캔 답안 이미지가 없습니다. 이미 완료된 평가이거나 3단계에서 스캔을 진행해 주세요.");
      return;
    }
    setGradingBusy(true);
    setErrorMsg(null);

    const calibrationExamples = useCalibration
      ? confirmedCalibrationSamples
          .filter((s) => s.grading)
          .map((s) => ({
            anonymousLabel: formatAnonymousLabel(s.slotNumber, s.className),
            transcribedText: s.grading!.transcribedText,
            totalScore: s.grading!.totalScore,
            criterionScores: s.grading!.criterionScores.map((c) => ({
              criterionId: c.criterionId,
              score: c.score,
              reasoning: c.reasoning,
            })),
          }))
      : [];

    let working = [...submissions];

    try {
      for (let i = 0; i < gradable.length; i += 1) {
        const sub = gradable[i];
        setProgressInfo({
          done: i,
          total: gradable.length,
          label: useCalibration
            ? `확정 표본 ${calibrationExamples.length}건 기준으로 일괄 채점 중 (${formatAnonymousLabel(sub.slotNumber, sub.className)})`
            : `표본 답안 AI 초벌 채점 중 (${formatAnonymousLabel(sub.slotNumber, sub.className)})`,
        });

        const res = await fetch("/api/ai/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolLevel: classroom.schoolLevel,
            subject: classroom.subject,
            promptQuestion: assessment.promptQuestion,
            rubric: assessment.rubric,
            anonymousLabel: formatAnonymousLabel(sub.slotNumber, sub.className),
            maskedImageDataUrls: sub.pages.map((p) => p.maskedDataUrl),
            calibrationExamples,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "AI 채점 요청 실패");
        }

        working = working.map((item) =>
          item.id === sub.id
            ? {
                ...item,
                grading: {
                  ...data.grading,
                  teacherConfirmed: false,
                  gradedAt: new Date().toISOString(),
                },
              }
            : item
        );
        onUpdateSubmissions(working);
      }

      setProgressInfo({
        done: gradable.length,
        total: gradable.length,
        label: useCalibration
          ? `나머지 ${gradable.length}명 일괄 채점 완료! 검토 필요 답안부터 확인하세요.`
          : `표본 ${gradable.length}명 초벌 채점 완료! 점수를 보정하고 '확정'을 눌러주세요.`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "채점 중 오류가 발생했습니다.");
    } finally {
      setGradingBusy(false);
    }
  }

  function updateTranscript(submissionId: string, nextText: string) {
    onUpdateSubmissions(
      submissions.map((sub) =>
        sub.id === submissionId && sub.grading
          ? { ...sub, grading: { ...sub.grading, transcribedText: nextText } }
          : sub
      )
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        아직 분할 확정된 답안이 없습니다. 먼저 <strong>3단계(로컬 PDF 분할 & 마스킹)</strong>에서 스캔 파일 또는 샘플 PDF를 분할 확정해 주세요.
      </div>
    );
  }

  const calibrationTargets = submissions.filter((s) => s.isCalibrationSample);
  const remainingTargets = submissions.filter((s) => !s.isCalibrationSample);
  const confirmedCount = submissions.filter((s) => s.grading?.teacherConfirmed).length;
  const reviewNeededCount = submissions.filter((s) => s.grading?.needsTeacherReview).length;
  const transcriptHasMath = activeSubmission?.grading
    ? containsMathNotation(activeSubmission.grading.transcribedText)
    : false;

  return (
    <div className="space-y-5">
      {/* Calibration, Stats & Shortcut Control Bar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sliders className="h-5 w-5 text-blue-600" aria-hidden="true" />
              표본 캘리브레이션 → 일괄 멀티모달 채점
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              표본 {calibrationTargets.length}장을 먼저 채점·확정하면, 교사의 부분점수 기준을 고정한 채 나머지 {remainingTargets.length}명을 일관되게 채점합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={showShortcutHelp}
              onClick={() => setShowShortcutHelp((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
              단축키 (?)
            </button>
            <button
              type="button"
              disabled={gradingBusy || calibrationTargets.length === 0}
              onClick={() => runGradingBatch(calibrationTargets, false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              1) 표본 {calibrationTargets.length}장 초벌 채점
            </button>
            <button
              type="button"
              disabled={gradingBusy || remainingTargets.length === 0}
              onClick={() => runGradingBatch(remainingTargets, true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              2) 나머지 {remainingTargets.length}명 일괄 채점 (확정 표본 {confirmedCalibrationSamples.length}건)
            </button>
          </div>
        </div>

        {/* Compact Class Grading Stats Strip */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-xs sm:grid-cols-4">
          <div className="flex items-center gap-2 px-2">
            <BarChart3 className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <div>
              <span className="block text-[10px] text-slate-500">학급 평균</span>
              <strong className="font-mono text-sm text-slate-900">
                {classStats.gradedCount > 0
                  ? `${classStats.avg} / ${assessment.rubric.totalMaxScore}점`
                  : "채점 대기"}
              </strong>
            </div>
          </div>
          <div className="px-2">
            <span className="block text-[10px] text-slate-500">최고 / 최저</span>
            <strong className="font-mono text-sm text-slate-900">
              {classStats.gradedCount > 0 ? `${classStats.max}점 / ${classStats.min}점` : "-"}
            </strong>
          </div>
          <div className="px-2">
            <span className="block text-[10px] text-slate-500">교사 확정률</span>
            <strong className="font-mono text-sm text-emerald-700">
              {confirmedCount} / {submissions.length}명 (
              {Math.round((confirmedCount / Math.max(1, submissions.length)) * 100)}%)
            </strong>
          </div>
          <div className="px-2">
            <span className="block text-[10px] text-slate-500">우선 검토 필요</span>
            <strong
              className={`font-mono text-sm ${
                reviewNeededCount > 0 ? "text-amber-700" : "text-slate-700"
              }`}
            >
              {reviewNeededCount}건
            </strong>
          </div>
        </div>

        {/* Keyboard Shortcut Cheat Sheet */}
        {showShortcutHelp && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950">
            <p className="font-bold">고속 채점 키보드 단축키</p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <span>
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">J</kbd> /{" "}
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">K</kbd> 다음·이전 학생
              </span>
              <span>
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">[</kbd> /{" "}
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">]</kbd> 채점 요소 이동
              </span>
              <span>
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">0</kbd>~
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">9</kbd> 선택 요소 즉시 배점
              </span>
              <span>
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">Enter</kbd> 확정 후 다음 학생
              </span>
              <span>
                <kbd className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-bold">Z</kbd> 답안 이미지 확대/축소
              </span>
            </div>
          </div>
        )}

        {progressInfo && (
          <div role="status" aria-live="polite" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-blue-800">
              <span>{progressInfo.label}</span>
              <span>
                {progressInfo.done} / {progressInfo.total}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{
                  width: `${Math.round((progressInfo.done / Math.max(1, progressInfo.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
        {errorMsg && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Main Split View Review Area */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Student queue sidebar */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="text-xs font-bold text-slate-800">
              검수 큐 ({confirmedCount}/{submissions.length} 확정)
            </span>
            <span className="text-[11px] text-slate-400">J / K · 0-9</span>
          </div>

          <div className="mt-2.5 flex gap-1">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                filterMode === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              전체 ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("review")}
              className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                filterMode === "review" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-800"
              }`}
            >
              검토필요 ({reviewNeededCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("unconfirmed")}
              className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                filterMode === "unconfirmed"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              미확정
            </button>
          </div>

          {uniqueClasses.length >= 2 && (
            <div className="mt-2">
              <label htmlFor="grade-class-filter" className="visually-hidden">
                반별 필터
              </label>
              <select
                id="grade-class-filter"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="all">전체 반 보기 ({uniqueClasses.length}개 반)</option>
                {uniqueClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}만 보기
                  </option>
                ))}
              </select>
            </div>
          )}

          <ul className="mt-3 max-h-[540px] space-y-1.5 overflow-y-auto">
            {filteredSubmissions.map((sub) => {
              const slot = classroom.studentSlots.find((s) => s.studentSlotId === sub.studentSlotId);
              const isSelected = activeSubmission?.id === sub.id;
              return (
                <li key={sub.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(sub.id);
                      setFocusedCriterionIdx(0);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/80 font-bold text-blue-950"
                        : "border-slate-100 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <span className="block">
                        {slot ? resolveDisplayName(slot, rosterMap) : sub.studentSlotId}
                      </span>
                      <div className="mt-0.5 flex items-center gap-1">
                        {sub.isCalibrationSample && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.2 text-[10px] font-semibold text-indigo-800">
                            표본
                          </span>
                        )}
                        {sub.grading?.needsTeacherReview && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-900">
                            검토필요
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {sub.grading ? (
                        <span className="block font-mono text-xs font-bold text-slate-900">
                          {sub.grading.totalScore}/{assessment.rubric.totalMaxScore}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">미채점</span>
                      )}
                      {sub.grading?.teacherConfirmed && (
                        <span className="text-[10px] font-semibold text-emerald-600">확정</span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Split View: Left = Masked Answer Sheet + MathML Preview, Right = Rubric Scoring */}
        {activeSubmission && (
          <div className="grid grid-cols-1 gap-5 lg:col-span-9 xl:grid-cols-12">
            {/* Left: Answer Image + Editable OCR + MathML rendered preview */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  마스킹된 답안 ({formatAnonymousLabel(activeSubmission.slotNumber, activeSubmission.className)})
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeSubmission.pages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setZoomed((z) => !z)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {zoomed ? (
                        <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {zoomed ? "축소 (Z)" : "확대 (Z)"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowMathPreview((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      showMathPreview
                        ? "border-indigo-300 bg-indigo-50 text-indigo-900"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
                    수식 렌더링
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showTranscript ? "전사 숨김" : "전사 편집"}
                  </button>
                </div>
              </div>

              {activeSubmission.pages.length > 0 ? (
                <div className="max-h-[400px] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-2">
                  {activeSubmission.pages.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={p.id}
                      src={p.maskedDataUrl}
                      alt={`${formatAnonymousLabel(activeSubmission.slotNumber)} 답안 ${p.pageOrderForStudent}쪽`}
                      className={`mx-auto rounded transition-all ${zoomed ? "w-[145%] max-w-none" : "w-full"}`}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">텍스트/사전 완료 답안 기록</p>
                  <p className="mt-1">
                    스캔 이미지가 첨부되지 않은 완료 평가입니다. 아래 수식 렌더링 미리보기 및 전사 텍스트를 확인·보정할 수 있습니다.
                  </p>
                </div>
              )}

              {/* Rendered LaTeX/MathML Preview Card */}
              {showMathPreview && activeSubmission.grading && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-indigo-900">
                    <span className="flex items-center gap-1">
                      <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
                      전사 본문 & 수식(LaTeX → MathML) 렌더링 미리보기
                    </span>
                    {transcriptHasMath && (
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px]">
                        수식 감지됨
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-900">
                    <MathText text={activeSubmission.grading.transcribedText} />
                  </p>
                </div>
              )}

              {showTranscript && activeSubmission.grading && (
                <div>
                  <label
                    htmlFor="ocr-transcript"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    AI 손글씨 전사 텍스트 (오인식 글자·수식 $...$ 직접 수정 가능)
                  </label>
                  <textarea
                    id="ocr-transcript"
                    rows={4}
                    value={activeSubmission.grading.transcribedText}
                    onChange={(e) => updateTranscript(activeSubmission.id, e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs leading-relaxed text-slate-800"
                  />
                </div>
              )}
            </section>

            {/* Right: Rubric Criterion Scores & Evidence */}
            <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-6">
              {activeSubmission.grading ? (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <span className="text-xs font-semibold text-slate-500">총점</span>
                        <p className="text-2xl font-extrabold text-blue-700">
                          {activeSubmission.grading.totalScore}
                          <span className="text-sm font-medium text-slate-400">
                            {" "}
                            / {assessment.rubric.totalMaxScore}점
                          </span>
                        </p>
                      </div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={activeSubmission.isCalibrationSample}
                          onChange={(e) =>
                            onUpdateSubmissions(
                              submissions.map((s) =>
                                s.id === activeSubmission.id
                                  ? { ...s, isCalibrationSample: e.target.checked }
                                  : s
                              )
                            )
                          }
                          className="accent-indigo-600"
                        />
                        캘리브레이션 표본 포함
                      </label>
                    </div>

                    {activeSubmission.grading.needsTeacherReview && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                        <div>
                          <strong className="block font-bold">교사 우선 검토 필요</strong>
                          <span>{activeSubmission.grading.reviewReason}</span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      {assessment.rubric.criteria.map((criterion, cIdx) => {
                        const scoreObj = activeSubmission.grading?.criterionScores.find(
                          (cs) => cs.criterionId === criterion.id
                        );
                        const currentVal = scoreObj?.score ?? 0;
                        const isFocused = cIdx === focusedCriterionIdx;

                        return (
                          <div
                            key={criterion.id}
                            onClick={() => setFocusedCriterionIdx(cIdx)}
                            className={`rounded-xl border p-3 transition ${
                              isFocused
                                ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-200"
                                : "border-slate-200 bg-slate-50/70"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                {isFocused && (
                                  <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                                    숫자키 입력
                                  </span>
                                )}
                                {criterion.title}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {Array.from({ length: criterion.maxScore + 1 }, (_, n) => n).map(
                                  (val) => (
                                    <button
                                      key={val}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setFocusedCriterionIdx(cIdx);
                                        updateCriterionScore(activeSubmission.id, criterion.id, val);
                                      }}
                                      className={`h-7 min-w-7 rounded-lg px-2 text-xs font-bold transition ${
                                        currentVal === val
                                          ? "bg-blue-600 text-white"
                                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                      }`}
                                    >
                                      {val}
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                            {scoreObj && (
                              <div className="mt-2 space-y-1 text-[11px]">
                                <p className="rounded bg-white px-2 py-1 text-slate-600">
                                  <strong className="text-slate-800">답안 근거:</strong>{" "}
                                  <MathText text={scoreObj.evidenceQuote} />
                                </p>
                                <p className="text-slate-700">{scoreObj.reasoning}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-[11px] text-slate-400">
                      Enter로 확정하면 다음 학생으로 자동 이동합니다.
                    </span>
                    <button
                      type="button"
                      onClick={() => confirmSubmission(activeSubmission.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {activeSubmission.grading.teacherConfirmed ? "수정 내용 재확정" : "이 학생 채점 확정"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex h-full min-h-72 flex-col items-center justify-center text-center text-sm text-slate-500">
                  <p>아직 AI 채점이 실행되지 않은 답안입니다.</p>
                  <p className="mt-1 text-xs">
                    상단의 <strong>1) 표본 초벌 채점</strong> 또는 <strong>2) 일괄 채점</strong> 버튼을 눌러 시작하세요.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          다음 단계: 맞춤형 피드백 & 학생부 초안(NEIS 검증) →
        </button>
      </div>
    </div>
  );
}

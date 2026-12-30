"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Play,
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
import { formatAnonymousLabel, resolveDisplayName } from "@/lib/crypto/rosterVault";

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
  const [zoomed, setZoomed] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [gradingBusy, setGradingBusy] = useState(false);
  const [progressInfo, setProgressInfo] = useState<{ done: number; total: number; label: string } | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      if (filterMode === "review") return Boolean(sub.grading?.needsTeacherReview);
      if (filterMode === "unconfirmed") return !sub.grading?.teacherConfirmed;
      return true;
    });
  }, [submissions, filterMode]);

  const activeSubmission =
    filteredSubmissions.find((s) => s.id === selectedId) ??
    submissions.find((s) => s.id === selectedId) ??
    filteredSubmissions[0] ??
    submissions[0];

  const confirmedCalibrationSamples = submissions.filter(
    (s) => s.isCalibrationSample && s.grading?.teacherConfirmed
  );

  // Keyboard shortcuts for high-speed teacher review: J (next), K (prev), Ctrl+Enter (confirm)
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

      if (e.key === "j" || e.key === "J") {
        const idx = filteredSubmissions.findIndex((s) => s.id === activeSubmission?.id);
        if (idx >= 0 && idx < filteredSubmissions.length - 1) {
          setSelectedId(filteredSubmissions[idx + 1].id);
        }
      } else if (e.key === "k" || e.key === "K") {
        const idx = filteredSubmissions.findIndex((s) => s.id === activeSubmission?.id);
        if (idx > 0) {
          setSelectedId(filteredSubmissions[idx - 1].id);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  async function runGradingBatch(targetSubmissions: Submission[], useCalibration: boolean) {
    if (targetSubmissions.length === 0) return;
    setGradingBusy(true);
    setErrorMsg(null);

    const calibrationExamples = useCalibration
      ? confirmedCalibrationSamples
          .filter((s) => s.grading)
          .map((s) => ({
            anonymousLabel: formatAnonymousLabel(s.slotNumber),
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
      for (let i = 0; i < targetSubmissions.length; i += 1) {
        const sub = targetSubmissions[i];
        setProgressInfo({
          done: i,
          total: targetSubmissions.length,
          label: useCalibration
            ? `확정 표본 ${calibrationExamples.length}건 기준으로 일괄 채점 중 (${formatAnonymousLabel(sub.slotNumber)})`
            : `표본 답안 AI 초벌 채점 중 (${formatAnonymousLabel(sub.slotNumber)})`,
        });

        const res = await fetch("/api/ai/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolLevel: classroom.schoolLevel,
            subject: classroom.subject,
            promptQuestion: assessment.promptQuestion,
            rubric: assessment.rubric,
            anonymousLabel: formatAnonymousLabel(sub.slotNumber),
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
        done: targetSubmissions.length,
        total: targetSubmissions.length,
        label: useCalibration
          ? `나머지 ${targetSubmissions.length}명 일괄 채점 완료! 검토 필요 답안부터 확인하세요.`
          : `표본 ${targetSubmissions.length}명 초벌 채점 완료! 점수를 보정하고 '확정'을 눌러주세요.`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "채점 중 오류가 발생했습니다.");
    } finally {
      setGradingBusy(false);
    }
  }

  function updateCriterionScore(submissionId: string, criterionId: string, nextScore: number) {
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

  function confirmSubmission(submissionId: string) {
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

    // Move automatically to next unconfirmed item for fast teacher flow
    const idx = filteredSubmissions.findIndex((s) => s.id === submissionId);
    if (idx >= 0 && idx < filteredSubmissions.length - 1) {
      setSelectedId(filteredSubmissions[idx + 1].id);
    }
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

  return (
    <div className="space-y-5">
      {/* Calibration & Batch Grading Control Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sliders className="h-5 w-5 text-blue-600" />
              표본 캘리브레이션 → 일괄 멀티모달 채점
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              표본 {calibrationTargets.length}장을 먼저 채점·확정하면, 교사의 부분점수 기준을 고정한 채 나머지 {remainingTargets.length}명을 일관되게 채점합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={gradingBusy || calibrationTargets.length === 0}
              onClick={() => runGradingBatch(calibrationTargets, false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              1) 표본 {calibrationTargets.length}장 초벌 채점
            </button>
            <button
              type="button"
              disabled={gradingBusy || remainingTargets.length === 0}
              onClick={() => runGradingBatch(remainingTargets, true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              2) 나머지 {remainingTargets.length}명 일괄 채점 (확정 표본 {confirmedCalibrationSamples.length}건 반영)
            </button>
          </div>
        </div>

        {progressInfo && (
          <div role="status" aria-live="polite" className="mt-3 space-y-1.5">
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
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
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
            <span className="text-[11px] text-slate-400">단축키 J / K</span>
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

          <ul className="mt-3 max-h-[540px] space-y-1.5 overflow-y-auto">
            {filteredSubmissions.map((sub) => {
              const slot = classroom.studentSlots.find((s) => s.studentSlotId === sub.studentSlotId);
              const isSelected = activeSubmission?.id === sub.id;
              return (
                <li key={sub.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(sub.id)}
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

        {/* Split View: Left = Masked Answer Sheet, Right = Rubric Scoring */}
        {activeSubmission && (
          <div className="grid grid-cols-1 gap-5 lg:col-span-9 xl:grid-cols-12">
            {/* Left: Answer Image + Editable OCR */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  마스킹된 손글씨 답안 ({formatAnonymousLabel(activeSubmission.slotNumber)})
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    {zoomed ? "축소" : "확대"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showTranscript ? "전사 숨기기" : "AI 전사 보기"}
                  </button>
                </div>
              </div>

              <div className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-2">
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

              {showTranscript && activeSubmission.grading && (
                <div>
                  <label
                    htmlFor="ocr-transcript"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    AI 손글씨 전사 텍스트 (오인식 글자 직접 수정 가능)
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
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <div>
                          <strong className="block font-bold">교사 우선 검토 필요</strong>
                          <span>{activeSubmission.grading.reviewReason}</span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      {assessment.rubric.criteria.map((criterion) => {
                        const scoreObj = activeSubmission.grading?.criterionScores.find(
                          (cs) => cs.criterionId === criterion.id
                        );
                        const currentVal = scoreObj?.score ?? 0;

                        return (
                          <div
                            key={criterion.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {criterion.title}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {Array.from({ length: criterion.maxScore + 1 }, (_, n) => n).map(
                                  (val) => (
                                    <button
                                      key={val}
                                      type="button"
                                      onClick={() =>
                                        updateCriterionScore(activeSubmission.id, criterion.id, val)
                                      }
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
                                  {scoreObj.evidenceQuote}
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
                      확정하면 다음 학생으로 자동 이동합니다.
                    </span>
                    <button
                      type="button"
                      onClick={() => confirmSubmission(activeSubmission.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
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

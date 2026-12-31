"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCheck2,
  Layers,
  MessageSquareText,
  Printer,
  Sparkles,
  Wand2,
} from "lucide-react";
import type {
  Assessment,
  Classroom,
  FeedbackTone,
  RecordCategory,
  RosterPlaintextMap,
  StudentRecordDraft,
  Submission,
  TeacherMemo,
} from "@/types/domain";
import {
  formatAnonymousLabel,
  getUniqueClassesFromSlots,
  resolveDisplayName,
} from "@/lib/crypto/rosterVault";
import {
  NEIS_MAX_BYTES,
  normalizeToNominalEnding,
  validateNeisRecord,
} from "@/lib/neis/engine";
import {
  generateFeedbackCardsPdf,
  type FeedbackCardLayout,
} from "@/lib/pdf/feedbackCardGenerator";
import SimilarityMatrix from "./SimilarityMatrix";

interface StepFeedbackRecordsProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  assessments: Assessment[];
  submissions: Submission[];
  submissionsByAssessment: Record<string, Submission[]>;
  memos: TeacherMemo[];
  recordDrafts: StudentRecordDraft[];
  onUpdateSubmissions: (next: Submission[]) => void;
  onUpdateRecordDrafts: (next: StudentRecordDraft[]) => void;
}

export default function StepFeedbackRecords({
  classroom,
  rosterMap,
  assessment,
  assessments,
  submissions,
  submissionsByAssessment,
  memos,
  recordDrafts,
  onUpdateSubmissions,
  onUpdateRecordDrafts,
}: StepFeedbackRecordsProps) {
  const defaultTone: FeedbackTone =
    classroom.schoolLevel === "elementary"
      ? "elementary_warm"
      : classroom.schoolLevel === "high"
        ? "high_analytical"
        : "middle_coaching";

  const [activeTab, setActiveTab] = useState<"records" | "feedback">("records");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [tone, setTone] = useState<FeedbackTone>(defaultTone);
  const [category, setCategory] = useState<RecordCategory>(
    classroom.schoolLevel === "elementary" ? "elementary_subject" : "subject_setuk"
  );
  const [maxBytes, setMaxBytes] = useState<number>(NEIS_MAX_BYTES.subject_setuk);
  const [selectedAssessmentIds, setSelectedAssessmentIds] = useState<string[]>(() =>
    assessments.map((a) => a.id)
  );
  const [pdfLayout, setPdfLayout] = useState<FeedbackCardLayout>("two_per_page");
  const [printingPdf, setPrintingPdf] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const uniqueClasses = useMemo(
    () => getUniqueClassesFromSlots(classroom.studentSlots),
    [classroom.studentSlots]
  );

  const gradedSubmissions = submissions.filter((s) => s.grading);
  const visibleSubmissions = useMemo(
    () =>
      classFilter === "all"
        ? submissions
        : submissions.filter((s) => s.className === classFilter),
    [submissions, classFilter]
  );
  const visibleRecordDrafts = useMemo(
    () =>
      classFilter === "all"
        ? recordDrafts
        : recordDrafts.filter((d) => {
            const slot = classroom.studentSlots.find((s) => s.studentSlotId === d.studentSlotId);
            return (d.className ?? slot?.className) === classFilter;
          }),
    [recordDrafts, classFilter, classroom.studentSlots]
  );
  const feedbackReadySubmissions = visibleSubmissions.filter((s) => s.feedback);

  // Determine effective selected assessments (auto-includes any newly created assessment if none checked)
  const activeSelectedIds = useMemo(() => {
    const valid = selectedAssessmentIds.filter((id) => assessments.some((a) => a.id === id));
    return valid.length > 0 ? valid : assessments.map((a) => a.id);
  }, [selectedAssessmentIds, assessments]);

  // Students who have at least one graded submission across the selected assessments
  const synthesizableSlots = useMemo(() => {
    return classroom.studentSlots.filter((slot) =>
      activeSelectedIds.some((asmId) =>
        (submissionsByAssessment[asmId] ?? []).some(
          (s) => s.studentSlotId === slot.studentSlotId && Boolean(s.grading)
        )
      )
    );
  }, [classroom.studentSlots, activeSelectedIds, submissionsByAssessment]);

  function toggleAssessmentSelection(asmId: string) {
    setSelectedAssessmentIds((prev) => {
      const valid = prev.filter((id) => assessments.some((a) => a.id === id));
      if (valid.includes(asmId)) {
        if (valid.length <= 1) return valid; // Keep at least 1 selected
        return valid.filter((id) => id !== asmId);
      }
      return [...valid, asmId];
    });
  }

  async function handleGenerateAllFeedback() {
    if (gradedSubmissions.length === 0) {
      setStatusMsg("현재 선택된 수행평가에 채점된 답안이 없습니다. 4단계에서 채점을 완료하거나 상단에서 완료된 평가를 선택해 주세요.");
      return;
    }
    setBusy(true);
    setStatusMsg("학생별 맞춤형 피드백 일괄 생성 중...");
    let updated = [...submissions];

    try {
      for (const sub of gradedSubmissions) {
        if (!sub.grading) continue;
        const res = await fetch("/api/ai/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolLevel: classroom.schoolLevel,
            subject: classroom.subject,
            tone,
            anonymousLabel: formatAnonymousLabel(sub.slotNumber, sub.className),
            promptQuestion: assessment.promptQuestion,
            rubric: assessment.rubric,
            grading: {
              transcribedText: sub.grading.transcribedText,
              legibility: sub.grading.legibility,
              criterionScores: sub.grading.criterionScores,
              totalScore: sub.grading.totalScore,
              needsTeacherReview: sub.grading.needsTeacherReview,
              reviewReason: sub.grading.reviewReason,
            },
          }),
        });
        const data = await res.json();
        if (res.ok && data.feedback) {
          updated = updated.map((item) =>
            item.id === sub.id
              ? {
                  ...item,
                  feedback: {
                    ...data.feedback,
                    tone,
                    teacherConfirmed: false,
                  },
                }
              : item
          );
          onUpdateSubmissions(updated);
        }
      }
      setStatusMsg(`${gradedSubmissions.length}명 학생별 피드백 생성을 완료했습니다. 이제 인쇄용 피드백 카드 PDF를 다운로드할 수 있습니다.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadFeedbackPdf(targetSubs: Submission[], filenameSuffix: string) {
    setPrintingPdf(true);
    setStatusMsg(null);
    try {
      const pdfBytes = await generateFeedbackCardsPdf({
        classroom,
        assessment,
        submissions: targetSubs,
        rosterMap,
        layout: pdfLayout,
      });
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${classroom.grade}_${classroom.className}_피드백카드_${filenameSuffix}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(
        `브라우저 로컬에서 실명이 결합된 인쇄용 피드백 카드 PDF(${targetSubs.length}명분)를 생성했습니다.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "피드백 카드 PDF 생성 실패");
    } finally {
      setPrintingPdf(false);
    }
  }

  async function generateSingleRecordForSlot(
    studentSlotId: string,
    slotNumber: number,
    className: string | undefined,
    avoidPhrases: string[]
  ): Promise<StudentRecordDraft | null> {
    const assessmentsSummary: Array<{
      title: string;
      achievementStandard: string;
      transcribedText: string;
      totalScore: number;
      maxScore: number;
      evidenceNotes: string[];
    }> = [];
    const usedAssessmentIds: string[] = [];

    for (const asmId of activeSelectedIds) {
      const asm = assessments.find((a) => a.id === asmId);
      const sub = (submissionsByAssessment[asmId] ?? []).find(
        (s) => s.studentSlotId === studentSlotId && Boolean(s.grading)
      );
      if (asm && sub?.grading) {
        usedAssessmentIds.push(asm.id);
        assessmentsSummary.push({
          title: asm.title,
          achievementStandard: `${asm.achievementStandardCode} ${asm.achievementStandardText}`.trim(),
          transcribedText: sub.grading.transcribedText,
          totalScore: sub.grading.totalScore,
          maxScore: asm.rubric.totalMaxScore,
          evidenceNotes: sub.grading.criterionScores.map((c) => c.reasoning),
        });
      }
    }

    if (assessmentsSummary.length === 0) return null;

    const studentMemos = memos
      .filter((m) => m.studentSlotId === studentSlotId)
      .map((m) =>
        m.tags && m.tags.length > 0 ? `[${m.tags.join(", ")}] ${m.content}` : m.content
      );

    const res = await fetch("/api/ai/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schoolLevel: classroom.schoolLevel,
        subject: classroom.subject,
        category,
        anonymousLabel: formatAnonymousLabel(slotNumber, className),
        maxBytes,
        assessmentsSummary,
        teacherMemos: studentMemos,
        avoidPhrases,
      }),
    });
    const data = await res.json();
    if (!res.ok) return null;

    return {
      id: `rec_${classroom.id}_${studentSlotId}`,
      classroomId: classroom.id,
      studentSlotId,
      ...(className ? { className } : {}),
      slotNumber,
      category,
      sourceAssessmentIds: usedAssessmentIds,
      draftContent: data.draftContent,
      maxBytes,
      status: "draft",
      updatedAt: new Date().toISOString(),
    };
  }

  async function handleGenerateAllRecords() {
    if (synthesizableSlots.length === 0) {
      setStatusMsg("선택된 수행평가에 채점 결과가 없습니다. 4단계에서 채점을 완료하거나 채점이 완료된 평가를 체크해 주세요.");
      return;
    }
    setBusy(true);
    setStatusMsg(
      `선택된 ${activeSelectedIds.length}개 수행평가 + 관찰 메모 종합 NEIS 학생부 초안 일괄 생성 중...`
    );
    const nextDrafts: StudentRecordDraft[] = [];
    const usedOpenings: string[] = [];

    try {
      for (const slot of synthesizableSlots) {
        const draft = await generateSingleRecordForSlot(
          slot.studentSlotId,
          slot.slotNumber,
          slot.className,
          usedOpenings.slice(-3)
        );
        if (draft) {
          nextDrafts.push(draft);
          usedOpenings.push(draft.draftContent.slice(0, 28));
          onUpdateRecordDrafts([...nextDrafts]);
        }
      }
      setStatusMsg(
        `${nextDrafts.length}명 다중 수행평가 종합 학생부 초안 생성 및 NEIS 바이트·금지어·유사도 매트릭스 검증 완료!`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerateDistinct(studentSlotId: string) {
    const slot = classroom.studentSlots.find((s) => s.studentSlotId === studentSlotId);
    if (!slot) return;
    setBusy(true);
    const otherOpenings = recordDrafts
      .filter((d) => d.studentSlotId !== studentSlotId)
      .map((d) => d.draftContent.slice(0, 32));
    try {
      const regenerated = await generateSingleRecordForSlot(
        slot.studentSlotId,
        slot.slotNumber,
        slot.className,
        otherOpenings
      );
      if (regenerated) {
        onUpdateRecordDrafts(
          recordDrafts.map((d) => (d.studentSlotId === studentSlotId ? regenerated : d))
        );
        setStatusMsg("차별화된 표현과 문장 구조로 학생부 초안을 재생성했습니다.");
      }
    } finally {
      setBusy(false);
    }
  }

  function handleAutoNormalizeEnding(draftId: string) {
    onUpdateRecordDrafts(
      recordDrafts.map((d) =>
        d.id === draftId ? { ...d, draftContent: normalizeToNominalEnding(d.draftContent) } : d
      )
    );
    setStatusMsg("문장 종결어미를 NEIS 명사형(~함., ~음., ~보임.)으로 자동 보정했습니다.");
  }

  async function handleCopyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  /**
   * Exports UTF-8 BOM CSV locally inside the teacher's browser, combining anonymized
   * scores/feedback/NEIS records with the locally decrypted real student names.
   */
  function handleExportCsv() {
    const header = [
      "반",
      "번호",
      "이름",
      ...assessments.map((a) => `${a.title}(점수)`),
      "NEIS 바이트",
      "학생부 초안",
      "현재 평가 피드백",
    ];
    const targetSlots =
      classFilter === "all"
        ? classroom.studentSlots
        : classroom.studentSlots.filter((s) => s.className === classFilter);

    const rows = targetSlots.map((slot) => {
      const sub = submissions.find((s) => s.studentSlotId === slot.studentSlotId);
      const draft = recordDrafts.find((d) => d.studentSlotId === slot.studentSlotId);
      const name = rosterMap?.[slot.studentSlotId]?.name ?? slot.anonymousLabel;
      const neis = draft ? validateNeisRecord(draft.draftContent, draft.maxBytes) : null;

      const assessmentScoreCols = assessments.map((a) => {
        const s = (submissionsByAssessment[a.id] ?? []).find(
          (item) => item.studentSlotId === slot.studentSlotId
        );
        return s?.grading ? `${s.grading.totalScore}/${a.rubric.totalMaxScore}` : "";
      });

      return [
        slot.className ?? classroom.className,
        String(slot.slotNumber),
        name,
        ...assessmentScoreCols,
        neis ? `${neis.byteCount}/${neis.maxBytes}` : "",
        draft?.draftContent ?? "",
        sub?.feedback?.fullText ?? "",
      ]
        .map((cell) => `"${cell.replace(/"/g, '""')}"`)
        .join(",");
    });

    const csv = "\uFEFF" + [header.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const clsSuffix = classFilter === "all" ? classroom.className : classFilter;
    a.download = `${classroom.grade}_${clsSuffix}_${classroom.subject}_누적채점및학생부.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Top tab & export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="피드백 및 학생부 전환">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "records"}
            onClick={() => setActiveTab("records")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === "records"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            학생부 초안 & NEIS 검증 ({recordDrafts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "feedback"}
            onClick={() => setActiveTab("feedback")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === "feedback"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            개별 피드백 & 카드 PDF ({feedbackReadySubmissions.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          로컬 실명 결합 엑셀(CSV) 다운로드
        </button>
      </div>

      {/* Multi-class filter bar when 2+ classes are present */}
      {uniqueClasses.length >= 2 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <span className="font-bold text-slate-600">반별 보기/출력 필터:</span>
          <button
            type="button"
            aria-pressed={classFilter === "all"}
            onClick={() => setClassFilter("all")}
            className={`rounded-full px-3 py-1 font-semibold transition ${
              classFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            전체 ({uniqueClasses.length}개 반)
          </button>
          {uniqueClasses.map((cls) => (
            <button
              key={cls}
              type="button"
              aria-pressed={classFilter === cls}
              onClick={() => setClassFilter(cls)}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                classFilter === cls
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      )}

      {statusMsg && (
        <p role="status" aria-live="polite" className="rounded-xl bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800">
          {statusMsg}
        </p>
      )}

      {activeTab === "records" ? (
        <div className="space-y-5">
          {/* Multi-assessment accumulation selector + NEIS generator toolbar */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="space-y-2">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Layers className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                학생부 초안에 종합할 누적 수행평가 선택 (다중 평가 연계)
              </h2>
              <div className="flex flex-wrap gap-2">
                {assessments.map((asm) => {
                  const asmGradedCount = (submissionsByAssessment[asm.id] ?? []).filter(
                    (s) => s.grading
                  ).length;
                  const checked = activeSelectedIds.includes(asm.id);
                  return (
                    <label
                      key={asm.id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                        checked
                          ? "border-indigo-500 bg-indigo-50/70 font-semibold text-indigo-950"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAssessmentSelection(asm.id)}
                        className="accent-indigo-600"
                      />
                      <span>{asm.title}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          asmGradedCount > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        채점 {asmGradedCount}명
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="neis-cat" className="block text-xs font-semibold text-slate-600">
                    학생부 영역
                  </label>
                  <select
                    id="neis-cat"
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value as RecordCategory;
                      setCategory(nextCat);
                      setMaxBytes(NEIS_MAX_BYTES[nextCat]);
                    }}
                    className="mt-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="subject_setuk">과목별 세부능력 및 특기사항 (세특)</option>
                    <option value="elementary_subject">초등 교과학습발달상황</option>
                    <option value="creative_activity">창의적 체험활동 특기사항</option>
                    <option value="behavior_opinion">행동특성 및 종합의견</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="neis-max-bytes" className="block text-xs font-semibold text-slate-600">
                    NEIS 바이트 상한
                  </label>
                  <input
                    id="neis-max-bytes"
                    type="number"
                    min={500}
                    max={3000}
                    step={100}
                    value={maxBytes}
                    onChange={(e) =>
                      setMaxBytes(Math.max(300, Number.parseInt(e.target.value || "1500", 10)))
                    }
                    className="mt-1 w-28 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateAllRecords}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {busy
                  ? "다중 평가 학생부 생성 중..."
                  : `누적 평가(${activeSelectedIds.length}건) + 관찰 메모 종합 생성 (${synthesizableSlots.length}명)`}
              </button>
            </div>
          </section>

          {/* Class-wide Similarity Heatmap Matrix & Side-by-Side Inspector */}
          <SimilarityMatrix
            classroom={classroom}
            rosterMap={rosterMap}
            recordDrafts={visibleRecordDrafts}
            busy={busy}
            onRegenerateDistinct={handleRegenerateDistinct}
          />

          {/* Individual NEIS Draft Cards */}
          <div className="space-y-4">
            {visibleRecordDrafts.map((draft) => {
              const slot = classroom.studentSlots.find(
                (s) => s.studentSlotId === draft.studentSlotId
              );
              const check = validateNeisRecord(draft.draftContent, maxBytes);
              const pct = Math.min(100, Math.round((check.byteCount / Math.max(1, maxBytes)) * 100));
              const hasEndingWarning = check.warnings.some((w) => w.category === "ending_style");

              return (
                <article
                  key={draft.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {slot ? resolveDisplayName(slot, rosterMap) : draft.studentSlotId}
                      </h3>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                        연계 평가 {draft.sourceAssessmentIds.length}건
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {hasEndingWarning && (
                        <button
                          type="button"
                          onClick={() => handleAutoNormalizeEnding(draft.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                          어미 자동 보정 (~함.)
                        </button>
                      )}
                      <span
                        className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                          check.isOverLimit
                            ? "bg-red-100 text-red-700"
                            : "bg-slate-100 text-slate-800"
                        }`}
                      >
                        {check.byteCount} / {maxBytes} byte ({check.charCount}자)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyText(draft.id, draft.draftContent)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === draft.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            복사됨
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            NEIS 복사
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Byte progress bar */}
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all ${
                        check.isOverLimit
                          ? "bg-red-600"
                          : pct > 85
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <label htmlFor={`draft-${draft.id}`} className="visually-hidden">
                    학생부 초안 편집
                  </label>
                  <textarea
                    id={`draft-${draft.id}`}
                    rows={4}
                    value={draft.draftContent}
                    onChange={(e) =>
                      onUpdateRecordDrafts(
                        recordDrafts.map((d) =>
                          d.id === draft.id ? { ...d, draftContent: e.target.value } : d
                        )
                      )
                    }
                    className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-sm leading-relaxed text-slate-900"
                  />

                  {/* Real-time NEIS rule warnings */}
                  {check.warnings.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {check.warnings.map((w, idx) => (
                        <li
                          key={`${w.category}_${idx}`}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            w.severity === "error"
                              ? "border border-red-200 bg-red-50 text-red-900"
                              : "border border-amber-200 bg-amber-50 text-amber-900"
                          }`}
                        >
                          <strong className="font-bold">
                            [{w.severity === "error" ? "기재금지" : "주의"}] &ldquo;{w.matchedText}&rdquo;
                          </strong>{" "}
                          — {w.message}
                          <span className="mt-0.5 block text-[11px] opacity-85">
                            제안: {w.suggestion}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-emerald-700">
                      ✓ NEIS 기재 금지어·문체·바이트 기준 통과 (직접 텍스트를 수정해도 실시간 재검사됩니다.)
                    </p>
                  )}
                </article>
              );
            })}

            {recordDrafts.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                상단에서 종합할 수행평가를 선택한 뒤 <strong>누적 평가 종합 생성</strong> 버튼을 누르면 채점 근거와 수시 관찰 메모를 묶어 NEIS 초안을 작성합니다.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Individual Student Feedback + Printable Feedback Card PDF Tab */
        <div className="space-y-4">
          <section className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="fb-tone" className="block text-xs font-semibold text-slate-600">
                  학생 피드백 톤앤매너
                </label>
                <select
                  id="fb-tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as FeedbackTone)}
                  className="mt-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="elementary_warm">초등 친절·격려형</option>
                  <option value="middle_coaching">중등 강점·보완 코칭형</option>
                  <option value="high_analytical">고등 논리·심화 분석형</option>
                </select>
              </div>

              <div>
                <label htmlFor="fb-pdf-layout" className="block text-xs font-semibold text-slate-600">
                  인쇄 카드 PDF 양식
                </label>
                <select
                  id="fb-pdf-layout"
                  value={pdfLayout}
                  onChange={(e) => setPdfLayout(e.target.value as FeedbackCardLayout)}
                  className="mt-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="two_per_page">2명/쪽 (A4 반절 절취선 절약형)</option>
                  <option value="one_per_page">1명/쪽 (A4 루브릭 막대 상세 리포트)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateAllFeedback}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {busy ? "피드백 생성 중..." : `학생별 피드백 일괄 생성 (${gradedSubmissions.length}명)`}
              </button>

              <button
                type="button"
                disabled={printingPdf || feedbackReadySubmissions.length === 0}
                onClick={() =>
                  void handleDownloadFeedbackPdf(
                    feedbackReadySubmissions,
                    classFilter === "all" ? "전체" : classFilter
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                {printingPdf
                  ? "PDF 생성 중..."
                  : `${classFilter === "all" ? "전체" : classFilter} 피드백 카드 PDF (${feedbackReadySubmissions.length}명)`}
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleSubmissions.map((sub) => {
              if (!sub.feedback) return null;
              const slot = classroom.studentSlots.find((s) => s.studentSlotId === sub.studentSlotId);
              const displayName = slot ? resolveDisplayName(slot, rosterMap) : sub.studentSlotId;
              return (
                <article
                  key={sub.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{displayName}</h3>
                      {sub.grading && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                          {sub.grading.totalScore}/{assessment.rubric.totalMaxScore}점
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={printingPdf}
                        onClick={() => void handleDownloadFeedbackPdf([sub], `${sub.slotNumber}번`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        카드 PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(`fb_${sub.id}`, sub.feedback!.fullText)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === `fb_${sub.id}` ? "복사됨" : "복사"}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-950">
                      <strong className="block font-bold">잘한 점</strong>
                      <p className="mt-0.5">{sub.feedback.strength}</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5 text-amber-950">
                      <strong className="block font-bold">보완할 점</strong>
                      <p className="mt-0.5">{sub.feedback.improvement}</p>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-2.5 text-blue-950">
                      <strong className="block font-bold">다음 학습 팁</strong>
                      <p className="mt-0.5">{sub.feedback.tip}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

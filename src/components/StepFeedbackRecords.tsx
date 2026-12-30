"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck2,
  MessageSquareText,
  RefreshCw,
  Sparkles,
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
import { formatAnonymousLabel, resolveDisplayName } from "@/lib/crypto/rosterVault";
import {
  detectClassRecordSimilarity,
  NEIS_MAX_BYTES,
  validateNeisRecord,
} from "@/lib/neis/engine";

interface StepFeedbackRecordsProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  submissions: Submission[];
  memos: TeacherMemo[];
  recordDrafts: StudentRecordDraft[];
  onUpdateSubmissions: (next: Submission[]) => void;
  onUpdateRecordDrafts: (next: StudentRecordDraft[]) => void;
}

export default function StepFeedbackRecords({
  classroom,
  rosterMap,
  assessment,
  submissions,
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
  const [tone, setTone] = useState<FeedbackTone>(defaultTone);
  const [category, setCategory] = useState<RecordCategory>(
    classroom.schoolLevel === "elementary" ? "elementary_subject" : "subject_setuk"
  );
  const [maxBytes, setMaxBytes] = useState<number>(NEIS_MAX_BYTES.subject_setuk);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const gradedSubmissions = submissions.filter((s) => s.grading);

  const similarityAlerts = useMemo(() => {
    return detectClassRecordSimilarity(
      recordDrafts.map((d) => ({
        studentSlotId: d.studentSlotId,
        draftContent: d.draftContent,
      }))
    );
  }, [recordDrafts]);

  async function handleGenerateAllFeedback() {
    if (gradedSubmissions.length === 0) {
      setStatusMsg("먼저 4단계에서 채점을 완료해 주세요.");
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
            anonymousLabel: formatAnonymousLabel(sub.slotNumber),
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
      setStatusMsg(`${gradedSubmissions.length}명 학생별 피드백 생성을 완료했습니다.`);
    } finally {
      setBusy(false);
    }
  }

  async function generateSingleRecord(sub: Submission, avoidPhrases: string[]): Promise<StudentRecordDraft | null> {
    if (!sub.grading) return null;
    const studentMemos = memos
      .filter((m) => m.studentSlotId === sub.studentSlotId)
      .map((m) => m.content);

    const res = await fetch("/api/ai/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        schoolLevel: classroom.schoolLevel,
        subject: classroom.subject,
        category,
        anonymousLabel: formatAnonymousLabel(sub.slotNumber),
        maxBytes,
        assessmentsSummary: [
          {
            title: assessment.title,
            achievementStandard: `${assessment.achievementStandardCode} ${assessment.achievementStandardText}`,
            transcribedText: sub.grading.transcribedText,
            totalScore: sub.grading.totalScore,
            maxScore: assessment.rubric.totalMaxScore,
            evidenceNotes: sub.grading.criterionScores.map((c) => c.reasoning),
          },
        ],
        teacherMemos: studentMemos,
        avoidPhrases,
      }),
    });
    const data = await res.json();
    if (!res.ok) return null;

    return {
      id: `rec_${classroom.id}_${sub.studentSlotId}`,
      classroomId: classroom.id,
      studentSlotId: sub.studentSlotId,
      slotNumber: sub.slotNumber,
      category,
      sourceAssessmentIds: [assessment.id],
      draftContent: data.draftContent,
      maxBytes,
      status: "draft",
      updatedAt: new Date().toISOString(),
    };
  }

  async function handleGenerateAllRecords() {
    if (gradedSubmissions.length === 0) {
      setStatusMsg("먼저 4단계에서 채점을 완료해 주세요.");
      return;
    }
    setBusy(true);
    setStatusMsg("채점 근거 + 관찰 메모 기반 NEIS 학생부 초안 일괄 생성 중...");
    const nextDrafts: StudentRecordDraft[] = [];
    const usedOpenings: string[] = [];

    try {
      for (const sub of gradedSubmissions) {
        const draft = await generateSingleRecord(sub, usedOpenings.slice(-3));
        if (draft) {
          nextDrafts.push(draft);
          usedOpenings.push(draft.draftContent.slice(0, 28));
          onUpdateRecordDrafts([...nextDrafts]);
        }
      }
      setStatusMsg(
        `${nextDrafts.length}명 학생부 초안 생성 및 NEIS 바이트·금지어·유사도 자동 검증 완료!`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerateDistinct(studentSlotId: string) {
    const sub = gradedSubmissions.find((s) => s.studentSlotId === studentSlotId);
    if (!sub) return;
    setBusy(true);
    const otherOpenings = recordDrafts
      .filter((d) => d.studentSlotId !== studentSlotId)
      .map((d) => d.draftContent.slice(0, 32));
    try {
      const regenerated = await generateSingleRecord(sub, otherOpenings);
      if (regenerated) {
        onUpdateRecordDrafts(
          recordDrafts.map((d) => (d.studentSlotId === studentSlotId ? regenerated : d))
        );
        setStatusMsg("차별화된 표현으로 학생부 초안을 재생성했습니다.");
      }
    } finally {
      setBusy(false);
    }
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
    const header = ["번호", "이름", "총점", "NEIS 바이트", "학생부 초안", "개별 피드백"];
    const rows = classroom.studentSlots.map((slot) => {
      const sub = submissions.find((s) => s.studentSlotId === slot.studentSlotId);
      const draft = recordDrafts.find((d) => d.studentSlotId === slot.studentSlotId);
      const name = rosterMap?.[slot.studentSlotId]?.name ?? slot.anonymousLabel;
      const neis = draft ? validateNeisRecord(draft.draftContent, draft.maxBytes) : null;

      return [
        String(slot.slotNumber),
        name,
        sub?.grading ? `${sub.grading.totalScore}/${assessment.rubric.totalMaxScore}` : "",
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
    a.download = `${classroom.grade}_${classroom.className}_${classroom.subject}_채점및학생부.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Top tab & export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex gap-2" role="tablist" aria-label="피드백 및 학생부 전환">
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
            <FileCheck2 className="h-4 w-4" />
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
            <MessageSquareText className="h-4 w-4" />
            학생별 개별 피드백 ({submissions.filter((s) => s.feedback).length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
        >
          <Download className="h-4 w-4" />
          로컬 실명 결합 엑셀(CSV) 다운로드
        </button>
      </div>

      {statusMsg && (
        <p role="status" aria-live="polite" className="rounded-xl bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800">
          {statusMsg}
        </p>
      )}

      {activeTab === "records" ? (
        <div className="space-y-5">
          {/* NEIS generator toolbar */}
          <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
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
              <Sparkles className="h-4 w-4" />
              {busy
                ? "학생부 초안 생성 중..."
                : `채점 근거 + 관찰 메모로 학생부 일괄 생성 (${gradedSubmissions.length}명)`}
            </button>
          </section>

          {/* Class-wide Similarity Alert */}
          {similarityAlerts.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                학급 내 표현 유사도 주의 ({similarityAlerts.length}쌍 감지)
              </p>
              <ul className="mt-2 space-y-1">
                {similarityAlerts.map((alert) => {
                  const slotA = classroom.studentSlots.find(
                    (s) => s.studentSlotId === alert.studentSlotIdA
                  );
                  const slotB = classroom.studentSlots.find(
                    (s) => s.studentSlotId === alert.studentSlotIdB
                  );
                  return (
                    <li key={`${alert.studentSlotIdA}_${alert.studentSlotIdB}`} className="flex items-center gap-2">
                      <span>
                        <strong>{slotA ? resolveDisplayName(slotA, rosterMap) : alert.studentSlotIdA}</strong> ↔{" "}
                        <strong>{slotB ? resolveDisplayName(slotB, rosterMap) : alert.studentSlotIdB}</strong>{" "}
                        (유사도 {Math.round(alert.similarity * 100)}%)
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRegenerateDistinct(alert.studentSlotIdB)}
                        className="inline-flex items-center gap-1 rounded bg-amber-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-800"
                      >
                        <RefreshCw className="h-3 w-3" />
                        차별화 재생성
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Individual NEIS Draft Cards */}
          <div className="space-y-4">
            {recordDrafts.map((draft) => {
              const slot = classroom.studentSlots.find(
                (s) => s.studentSlotId === draft.studentSlotId
              );
              const sub = submissions.find((s) => s.studentSlotId === draft.studentSlotId);
              const check = validateNeisRecord(draft.draftContent, maxBytes);
              const pct = Math.min(100, Math.round((check.byteCount / Math.max(1, maxBytes)) * 100));

              return (
                <article
                  key={draft.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {slot ? resolveDisplayName(slot, rosterMap) : draft.studentSlotId}
                      </h3>
                      {sub?.grading && (
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          {sub.grading.totalScore}/{assessment.rubric.totalMaxScore}점
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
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
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            복사됨
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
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
                상단의 <strong>학생부 일괄 생성</strong> 버튼을 누르면 확정된 채점 근거와 수시 관찰 메모를 종합해 NEIS 초안을 작성합니다.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Individual Student Feedback Tab */
        <div className="space-y-4">
          <section className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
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
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateAllFeedback}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "피드백 생성 중..." : `학생별 피드백 일괄 생성 (${gradedSubmissions.length}명)`}
            </button>
          </section>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {submissions.map((sub) => {
              if (!sub.feedback) return null;
              const slot = classroom.studentSlots.find((s) => s.studentSlotId === sub.studentSlotId);
              return (
                <article
                  key={sub.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      {slot ? resolveDisplayName(slot, rosterMap) : sub.studentSlotId}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopyText(`fb_${sub.id}`, sub.feedback!.fullText)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === `fb_${sub.id}` ? "복사됨" : "피드백 복사"}
                    </button>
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

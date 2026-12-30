"use client";

import { useState } from "react";
import { Download, FileText, Plus, Sparkles, Trash2 } from "lucide-react";
import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  RubricCriterion,
  ScaleType,
} from "@/types/domain";
import { generateQrAnswerSheetPdf } from "@/lib/pdf/qrSheetGenerator";

interface StepRubricBuilderProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  onUpdateAssessment: (next: Assessment) => void;
  onNext: () => void;
}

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
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
        includeQr: true,
      });

      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${classroom.grade}_${classroom.className}_QR답안지.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(
        `브라우저 로컬에서 ${classroom.studentSlots.length}명분 전용 QR 답안지 PDF를 생성했습니다.`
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
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Assessment definition */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-5 w-5 text-blue-600" />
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
              서·논술형 평가 문항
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
            <Sparkles className="h-4 w-4" />
            {generatingRubric ? "AI 루브릭 생성 중..." : "AI로 채점기준표(루브릭) 초안 생성"}
          </button>

          {/* Local QR Answer Sheet PDF Generator */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <h3 className="text-sm font-bold text-emerald-950">
              전용 QR 답안지 PDF 로컬 출력 (Phase 1 포함)
            </h3>
            <p className="mt-1 text-xs text-emerald-800">
              상단 이름란(자동 마스킹 구역)과 학생별 자동 분할 QR 코드가 포함된 A4 답안지를 브라우저에서 바로 생성합니다.
            </p>
            <label className="mt-2.5 flex items-center gap-2 text-xs text-emerald-950">
              <input
                type="checkbox"
                checked={includeStudentNamesOnPdf}
                onChange={(e) => setIncludeStudentNamesOnPdf(e.target.checked)}
                className="accent-emerald-600"
              />
              복호화된 학생 이름을 답안지 상단 마스킹 영역에 미리 인쇄
            </label>
            <button
              type="button"
              onClick={handleDownloadQrPdf}
              disabled={generatingPdf}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {generatingPdf
                ? "PDF 생성 중..."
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
              <Plus className="h-3.5 w-3.5" />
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
                    <Trash2 className="h-4 w-4" />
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

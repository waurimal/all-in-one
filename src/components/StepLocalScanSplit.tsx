"use client";

import { useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  Crop,
  Eye,
  EyeOff,
  FileUp,
  QrCode,
  RotateCw,
  ScanSearch,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  Assessment,
  Classroom,
  MaskRegion,
  RosterPlaintextMap,
  ScannedPage,
  SplitMode,
  Submission,
} from "@/types/domain";
import {
  compareClassNames,
  getUniqueClassesFromSlots,
  resolveDisplayName,
} from "@/lib/crypto/rosterVault";
import {
  applySplitAssignment,
  cropMaskRegionDataUrl,
  processBatchPdfLocally,
  processImageFilesLocally,
  resolveHeaderMatchLocally,
  updatePageMaskAndRotation,
} from "@/lib/pdf/localScanEngine";
import {
  DEFAULT_QR_MASK_REGION,
  generateSampleBatchScanBundle,
} from "@/lib/pdf/qrSheetGenerator";
import InteractiveMaskEditor from "./InteractiveMaskEditor";

interface StepLocalScanSplitProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  assessment: Assessment;
  scannedPages: ScannedPage[];
  onUpdateAssessment: (next: Assessment) => void;
  onUpdateScannedPages: (pages: ScannedPage[]) => void;
  onConfirmSubmissions: (submissions: Submission[]) => void;
}

export default function StepLocalScanSplit({
  classroom,
  rosterMap,
  assessment,
  scannedPages,
  onUpdateAssessment,
  onUpdateScannedPages,
  onConfirmSubmissions,
}: StepLocalScanSplitProps) {
  const [processing, setProcessing] = useState(false);
  const [detectingHeaders, setDetectingHeaders] = useState(false);
  const [applyingMask, setApplyingMask] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [showMasked, setShowMasked] = useState(true);
  const [showDragMaskEditor, setShowDragMaskEditor] = useState(false);
  const [maskRegion, setMaskRegion] = useState<MaskRegion>(
    scannedPages[0]?.maskRegion ?? DEFAULT_QR_MASK_REGION
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    setProgressText("교사 브라우저 로컬에서 스캔 파일을 읽는 중...");

    try {
      const files = Array.from(fileList);
      const pdfFile = files.find(
        (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
      );

      let pages: ScannedPage[];
      if (pdfFile) {
        pages = await processBatchPdfLocally({
          file: pdfFile,
          slots: classroom.studentSlots,
          splitMode: assessment.splitMode,
          pagesPerStudent: assessment.pagesPerStudent,
          maskRegion,
          onProgress: (cur, total) => {
            setProgressText(
              `로컬 PDF 스트리밍 처리 중: ${cur} / ${total}쪽 (QR 판독 · 이름란 마스킹)`
            );
          },
        });
      } else {
        pages = await processImageFilesLocally({
          files,
          slots: classroom.studentSlots,
          splitMode: assessment.splitMode,
          pagesPerStudent: assessment.pagesPerStudent,
          maskRegion,
        });
      }

      onUpdateScannedPages(pages);
      setProgressText(
        `총 ${pages.length}쪽 로컬 처리 완료! (원본 PDF는 서버에 업로드되지 않았습니다.)`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "PDF 로컬 처리 중 오류가 발생했습니다.");
      setProgressText(null);
    } finally {
      setProcessing(false);
    }
  }

  async function handleRunSamplePdf(options: { includeQr: boolean; shuffled?: boolean }) {
    setProcessing(true);
    setErrorMsg(null);
    const nextSplitMode: SplitMode = options.includeQr ? "qr" : "fixed_pages";
    onUpdateAssessment({ ...assessment, splitMode: nextSplitMode, pagesPerStudent: 1 });
    setProgressText(
      options.includeQr
        ? "테스트용 QR 일괄 스캔 PDF(5명) 생성 및 로컬 QR 자동 분할 실행 중..."
        : options.shuffled
          ? "순서가 뒤섞인 일반 답안지 샘플 PDF(5명) 생성 중..."
          : "테스트용 일반 일괄 스캔 PDF(5명) 생성 및 고정 페이지 분할 실행 중..."
    );

    try {
      const bundle = await generateSampleBatchScanBundle({
        classroom,
        assessment,
        rosterMap,
        includeQr: options.includeQr,
        shuffled: options.shuffled,
      });

      const pages = await processBatchPdfLocally({
        file: bundle.file,
        slots: classroom.studentSlots,
        splitMode: nextSplitMode,
        pagesPerStudent: 1,
        maskRegion,
        demoHintClassNames: bundle.pageHintClassNames,
        demoHintSlotNumbers: bundle.pageHintSlotNumbers,
        onProgress: (cur, total) => {
          setProgressText(`샘플 스캔 PDF 로컬 처리 중: ${cur} / ${total}쪽`);
        },
      });
      onUpdateScannedPages(pages);
      setProgressText(
        options.shuffled
          ? `순서가 섞인 일반 답안지 ${pages.length}쪽 분할 완료! 이제 '상단 학번 크롭 AI 보조 인식' 버튼을 눌러 뒤섞인 학생을 자동 매칭해 보세요.`
          : `샘플 ${pages.length}쪽 로컬 분할 & 상단 이름란 마스킹 완료! 아래에서 결과를 확인하세요.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "샘플 스캔 PDF 생성 오류");
      setProgressText(null);
    } finally {
      setProcessing(false);
    }
  }

  function handleChangeSplitMode(mode: SplitMode, pagesPerStudent = assessment.pagesPerStudent) {
    onUpdateAssessment({ ...assessment, splitMode: mode, pagesPerStudent });
    if (scannedPages.length > 0) {
      const reassigned = applySplitAssignment(
        scannedPages,
        classroom.studentSlots,
        mode,
        pagesPerStudent
      );
      onUpdateScannedPages(reassigned);
    }
  }

  async function handleApplyMaskRegionToAll(nextRegion: MaskRegion) {
    setMaskRegion(nextRegion);
    if (scannedPages.length === 0) return;
    setApplyingMask(true);
    try {
      const updated = await Promise.all(
        scannedPages.map((p) => updatePageMaskAndRotation(p, p.rotation, nextRegion))
      );
      onUpdateScannedPages(updated);
      setProgressText(
        `커스텀 마스킹 영역(X:${Math.round(nextRegion.x * 100)}%, Y:${Math.round(nextRegion.y * 100)}%, W:${Math.round(nextRegion.width * 100)}%, H:${Math.round(nextRegion.height * 100)}%)을 ${updated.length}쪽 전체에 반영했습니다.`
      );
    } finally {
      setApplyingMask(false);
    }
  }

  /**
   * Phase 2 Header-Crop Assisted Recognition:
   * Crops ONLY the tiny masking box (~15KB) locally, asks Gemini Flash to read the student number / text
   * without sending any classroom roster, then resolves exact slot/local-name matches inside browser memory.
   */
  async function handleRunHeaderCropRecognition() {
    if (scannedPages.length === 0) return;
    setDetectingHeaders(true);
    setErrorMsg(null);

    const validSlotNumbers = Array.from(new Set(classroom.studentSlots.map((s) => s.slotNumber)));
    const validClassNames = getUniqueClassesFromSlots(classroom.studentSlots);
    let working = [...scannedPages];
    let matchedCount = 0;

    try {
      for (let i = 0; i < working.length; i += 1) {
        const page = working[i];
        setProgressText(
          `상단 반·학번 크롭 영역 AI 보조 인식 중: ${i + 1} / ${working.length}쪽 (명렬표 미전송)`
        );

        const cropImageDataUrl = await cropMaskRegionDataUrl(page);
        const res = await fetch("/api/ai/detect-header", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cropImageDataUrl,
            validSlotNumbers,
            validClassNames: validClassNames.length > 0 ? validClassNames : undefined,
            demoHintClassName: page.demoHintClassName,
            demoHintSlotNumber: page.demoHintSlotNumber,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "상단 크롭 인식 실패");
        }

        const det = data.detection as {
          detectedClassName?: string | null;
          detectedSlotNumber: number | null;
          extractedHeaderText: string;
          confidence: "high" | "medium" | "low";
          reason: string;
        };

        const resolved = resolveHeaderMatchLocally({
          detectedClassName: det.detectedClassName,
          detectedSlotNumber: det.detectedSlotNumber,
          extractedHeaderText: det.extractedHeaderText,
          slots: classroom.studentSlots,
          rosterMap,
        });

        if (resolved.matchedSlotId) matchedCount += 1;

        working = working.map((p) =>
          p.id === page.id
            ? {
                ...p,
                assignedSlotId: resolved.matchedSlotId ?? p.assignedSlotId,
                headerDetection: {
                  detectedClassName: resolved.matchedClassName ?? det.detectedClassName ?? null,
                  detectedSlotNumber: resolved.matchedSlotNumber ?? det.detectedSlotNumber,
                  extractedHeaderText: det.extractedHeaderText,
                  matchedBy: resolved.matchedBy,
                  confidence: det.confidence,
                  reason: det.reason,
                },
              }
            : p
        );
        onUpdateScannedPages(working);
      }

      setProgressText(
        `상단 크롭 보조 인식 완료: ${matchedCount} / ${working.length}쪽 자동 매칭됨! 필요시 '번호순 정렬'을 눌러 검수하세요.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "상단 크롭 인식 중 오류가 발생했습니다.");
    } finally {
      setDetectingHeaders(false);
    }
  }

  function handleSortByAssignedSlot() {
    const slotMap = new Map(classroom.studentSlots.map((s) => [s.studentSlotId, s]));
    const sorted = [...scannedPages].sort((a, b) => {
      const sa = a.assignedSlotId ? slotMap.get(a.assignedSlotId) : undefined;
      const sb = b.assignedSlotId ? slotMap.get(b.assignedSlotId) : undefined;
      if (!sa && !sb) return a.pageNumberInPdf - b.pageNumberInPdf;
      if (!sa) return 1;
      if (!sb) return -1;
      const clsCmp = compareClassNames(sa.className, sb.className);
      if (clsCmp !== 0) return clsCmp;
      if (sa.slotNumber !== sb.slotNumber) return sa.slotNumber - sb.slotNumber;
      return a.pageNumberInPdf - b.pageNumberInPdf;
    });
    onUpdateScannedPages(sorted);
    setProgressText("배정된 반·번호순으로 페이지 목록을 정렬했습니다.");
  }

  async function handleRotatePage(pageId: string) {
    const target = scannedPages.find((p) => p.id === pageId);
    if (!target) return;
    const nextRot = (((target.rotation + 90) % 360) as 0 | 90 | 180 | 270);
    const updatedPage = await updatePageMaskAndRotation(target, nextRot, target.maskRegion);
    onUpdateScannedPages(scannedPages.map((p) => (p.id === pageId ? updatedPage : p)));
  }

  function handleDeletePage(pageId: string) {
    onUpdateScannedPages(scannedPages.filter((p) => p.id !== pageId));
  }

  function handleReassignSlot(pageId: string, nextSlotId: string) {
    onUpdateScannedPages(
      scannedPages.map((p) =>
        p.id === pageId ? { ...p, assignedSlotId: nextSlotId || null } : p
      )
    );
  }

  function handleConfirmAndProceed() {
    const grouped = new Map<string, ScannedPage[]>();
    for (const page of scannedPages) {
      if (!page.assignedSlotId) continue;
      const list = grouped.get(page.assignedSlotId) ?? [];
      list.push(page);
      grouped.set(page.assignedSlotId, list);
    }

    const submissions: Submission[] = [];
    let index = 0;
    for (const slot of classroom.studentSlots) {
      const pages = grouped.get(slot.studentSlotId);
      if (!pages || pages.length === 0) continue;
      pages.sort((a, b) => a.pageOrderForStudent - b.pageOrderForStudent);
      submissions.push({
        id: `sub_${assessment.id}_${slot.studentSlotId}`,
        assessmentId: assessment.id,
        classroomId: classroom.id,
        studentSlotId: slot.studentSlotId,
        className: slot.className,
        slotNumber: slot.slotNumber,
        // Pre-select first 3 students as calibration samples
        isCalibrationSample: index < 3,
        splitVerified: true,
        pages,
      });
      index += 1;
    }

    if (submissions.length === 0) {
      setErrorMsg("학생에게 매칭된 답안 페이지가 없습니다. 먼저 PDF를 업로드하거나 샘플을 실행해 주세요.");
      return;
    }
    onConfirmSubmissions(submissions);
  }

  const assignedCount = scannedPages.filter((p) => p.assignedSlotId).length;
  const qrDetectedCount = scannedPages.filter((p) => p.detectedQr?.slotNumber).length;
  const headerDetectedCount = scannedPages.filter(
    (p) => p.headerDetection && p.headerDetection.matchedBy !== "unmatched"
  ).length;

  return (
    <div className="space-y-6">
      {/* Mode & Upload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. 일괄 스캔 분할 방식 선택 (양방향 + 크롭 보조 인식)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                원본 대용량 PDF는 서버로 보내지 않고 브라우저에서 1쪽씩 안전하게 분할·마스킹합니다.
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="visually-hidden">답안지 분할 모드</legend>
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                  assessment.splitMode === "qr"
                    ? "border-blue-600 bg-blue-50/70"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="splitMode"
                  value="qr"
                  checked={assessment.splitMode === "qr"}
                  onChange={() => handleChangeSplitMode("qr")}
                  className="mt-1 accent-blue-600"
                />
                <span>
                  <strong className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <QrCode className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    전용 QR 답안지 자동 분할 (권장)
                  </strong>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    브라우저가 각 페이지 QR을 즉시 판독해 번호·쪽수를 99% 자동 매칭합니다.
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                  assessment.splitMode === "fixed_pages"
                    ? "border-blue-600 bg-blue-50/70"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="splitMode"
                  value="fixed_pages"
                  checked={assessment.splitMode === "fixed_pages"}
                  onChange={() => handleChangeSplitMode("fixed_pages")}
                  className="mt-1 accent-blue-600"
                />
                <span className="flex-1">
                  <strong className="block font-semibold text-slate-900">
                    일반 자체 답안지 (고정 분할 + 상단 크롭 학번 인식)
                  </strong>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    기존 HWP/워드 답안지를 분할하고, 순서가 섞인 경우 상단 이름·학번 칸만 크롭해 AI 보조 매칭할 수 있습니다.
                  </span>
                  {assessment.splitMode === "fixed_pages" && (
                    <div className="mt-2 flex items-center gap-2">
                      <label htmlFor="pages-per-student" className="text-xs font-medium text-slate-700">
                        학생당 페이지 수:
                      </label>
                      <input
                        id="pages-per-student"
                        type="number"
                        min={1}
                        max={6}
                        value={assessment.pagesPerStudent}
                        onChange={(e) =>
                          handleChangeSplitMode(
                            "fixed_pages",
                            Math.max(1, Number.parseInt(e.target.value || "1", 10))
                          )
                        }
                        className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-bold"
                      />
                      <span className="text-xs text-slate-500">쪽</span>
                    </div>
                  )}
                </span>
              </label>
            </fieldset>

            {/* Instant synthetic test buttons */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                스캔 파일 없이 바로 체험하기
              </p>
              <p className="mt-0.5 text-[11px] text-indigo-800">
                실제 5명분 A4 PDF를 브라우저에서 즉석 생성해 QR 분할, 커스텀 마스킹, 뒤섞인 일반 답안지 학번 인식을 바로 테스트합니다.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRunSamplePdf({ includeQr: true })}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  QR 샘플 PDF
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRunSamplePdf({ includeQr: false })}
                  className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60"
                >
                  일반 샘플 PDF
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRunSamplePdf({ includeQr: false, shuffled: true })}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  순서 섞인 일반 샘플
                </button>
              </div>
            </div>
          </div>

          {/* Dropzone + Masking controls */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <label
              htmlFor="batch-pdf-upload"
              className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50/30"
            >
              <FileUp className="h-9 w-9 text-blue-600" aria-hidden="true" />
              <span className="mt-3 text-sm font-bold text-slate-900">
                반 전체 일괄 스캔 PDF 또는 이미지(JPG/PNG) 선택
              </span>
              <span className="mt-1 text-xs text-slate-500">
                학교 복합기에서 스캔한 30~60쪽 PDF도 브라우저 메모리 보호 모드로 안전하게 분할됩니다.
              </span>
              <input
                id="batch-pdf-upload"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                multiple
                disabled={processing}
                onChange={(e) => handleFiles(e.target.files)}
                className="visually-hidden"
              />
            </label>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Shield className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  로컬 개인정보(이름란) 마스킹 & 크롭 설정
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={scannedPages.length === 0}
                    onClick={() => setShowDragMaskEditor((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                      showDragMaskEditor
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                    }`}
                  >
                    <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                    {showDragMaskEditor ? "드래그 편집기 닫기" : "드래그로 마스킹 영역 지정"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMasked((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {showMasked ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {showMasked ? "마스킹 적용 보기" : "로컬 원본 보기"}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label htmlFor="mask-height-slider" className="text-xs text-slate-600">
                  빠른 상단 높이 ({Math.round(maskRegion.height * 100)}%)
                </label>
                <input
                  id="mask-height-slider"
                  type="range"
                  min={8}
                  max={28}
                  value={Math.round(maskRegion.height * 100)}
                  onChange={(e) =>
                    void handleApplyMaskRegionToAll({
                      ...maskRegion,
                      height: Number.parseInt(e.target.value, 10) / 100,
                    })
                  }
                  className="flex-1 accent-emerald-600"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                ※ 검은 박스로 가려진 이미지만 Firebase Storage와 Gemini AI로 전송됩니다. 일반 답안지 크롭 인식 시에도 명렬표는 서버로 보내지 않습니다.
              </p>
            </div>
          </div>
        </div>

        {progressText && (
          <p role="status" aria-live="polite" className="mt-4 rounded-xl bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800">
            {progressText}
          </p>
        )}
        {errorMsg && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Interactive Drag-to-Select Custom Mask Region Editor */}
      {showDragMaskEditor && scannedPages.length > 0 && (
        <InteractiveMaskEditor
          previewDataUrl={scannedPages[0].localPreviewDataUrl}
          maskRegion={maskRegion}
          applying={applyingMask}
          onApplyMaskRegion={handleApplyMaskRegionToAll}
        />
      )}

      {/* Split Review Thumbnail Grid */}
      {scannedPages.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. 분할 결과 검수 ({assignedCount} / {scannedPages.length}쪽 매칭됨
                {qrDetectedCount > 0 ? ` · QR ${qrDetectedCount}쪽` : ""}
                {headerDetectedCount > 0 ? ` · 상단크롭 ${headerDetectedCount}쪽` : ""})
              </h2>
              <p className="text-xs text-slate-500">
                일반 답안지의 번호순이 섞였을 때는 상단 영역만 잘라 Gemini Flash로 학번을 자동 인식할 수 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={detectingHeaders || processing}
                onClick={() => void handleRunHeaderCropRecognition()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-900 hover:bg-indigo-100 disabled:opacity-60"
              >
                <ScanSearch className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                {detectingHeaders ? "상단 크롭 인식 중..." : "상단 학번 크롭 AI 보조 인식"}
              </button>

              <button
                type="button"
                onClick={handleSortByAssignedSlot}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                번호순 정렬
              </button>

              <button
                type="button"
                onClick={handleConfirmAndProceed}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                분할·마스킹 확정 후 채점 →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {scannedPages.map((page) => {
              const matchedSlot = classroom.studentSlots.find(
                (s) => s.studentSlotId === page.assignedSlotId
              );
              return (
                <article
                  key={page.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-1 border-b border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-slate-700">PDF {page.pageNumberInPdf}쪽</span>
                    {page.detectedQr?.slotNumber ? (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                        QR {page.detectedQr.className ? `${page.detectedQr.className} ` : ""}#{page.detectedQr.slotNumber}
                      </span>
                    ) : page.headerDetection && page.headerDetection.matchedBy !== "unmatched" ? (
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-800">
                        크롭 {page.headerDetection.detectedClassName ? `${page.headerDetection.detectedClassName} ` : ""}#{page.headerDetection.detectedSlotNumber}
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                        고정분할
                      </span>
                    )}
                  </div>

                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={showMasked ? page.maskedDataUrl : page.localPreviewDataUrl}
                      alt={`스캔 ${page.pageNumberInPdf}쪽 ${showMasked ? "마스킹 적용" : "로컬 원본"}`}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="space-y-2 p-2.5">
                    {page.headerDetection && (
                      <p className="rounded-lg bg-indigo-50 px-2 py-1 text-[10px] leading-snug text-indigo-900">
                        <strong>판독:</strong>{" "}
                        {page.headerDetection.extractedHeaderText || page.headerDetection.reason}
                        {page.headerDetection.matchedBy === "local_name" && " (로컬 실명 대조)"}
                      </p>
                    )}

                    <label htmlFor={`slot-select-${page.id}`} className="visually-hidden">
                      학생 지정
                    </label>
                    <select
                      id={`slot-select-${page.id}`}
                      value={page.assignedSlotId ?? ""}
                      onChange={(e) => handleReassignSlot(page.id, e.target.value)}
                      className={`w-full rounded-lg border px-2 py-1.5 text-xs font-semibold ${
                        matchedSlot
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-amber-400 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <option value="">(미배정 — 학생 선택)</option>
                      {classroom.studentSlots.map((slot) => (
                        <option key={slot.studentSlotId} value={slot.studentSlotId}>
                          {resolveDisplayName(slot, rosterMap)}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleRotatePage(page.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        90° 회전
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePage(page.id)}
                        aria-label={`${page.pageNumberInPdf}쪽 삭제`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

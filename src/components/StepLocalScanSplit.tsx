"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  QrCode,
  RotateCw,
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
import { resolveDisplayName } from "@/lib/crypto/rosterVault";
import {
  applySplitAssignment,
  processBatchPdfLocally,
  processImageFilesLocally,
  updatePageMaskAndRotation,
} from "@/lib/pdf/localScanEngine";
import {
  DEFAULT_QR_MASK_REGION,
  generateSampleBatchScanPdf,
} from "@/lib/pdf/qrSheetGenerator";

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
  const [progressText, setProgressText] = useState<string | null>(null);
  const [showMasked, setShowMasked] = useState(true);
  const [maskHeightPct, setMaskHeightPct] = useState(
    Math.round(DEFAULT_QR_MASK_REGION.height * 100)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentMaskRegion: MaskRegion = {
    ...DEFAULT_QR_MASK_REGION,
    height: maskHeightPct / 100,
  };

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
          maskRegion: currentMaskRegion,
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
          maskRegion: currentMaskRegion,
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

  async function handleRunSamplePdf(includeQr: boolean) {
    setProcessing(true);
    setErrorMsg(null);
    const nextSplitMode: SplitMode = includeQr ? "qr" : "fixed_pages";
    onUpdateAssessment({ ...assessment, splitMode: nextSplitMode, pagesPerStudent: 1 });
    setProgressText(
      includeQr
        ? "테스트용 QR 일괄 스캔 PDF(5명) 생성 및 로컬 QR 자동 분할 실행 중..."
        : "테스트용 일반 일괄 스캔 PDF(5명) 생성 및 고정 페이지 분할 실행 중..."
    );

    try {
      const sampleFile = await generateSampleBatchScanPdf({
        classroom,
        assessment,
        rosterMap,
        includeQr,
      });

      const pages = await processBatchPdfLocally({
        file: sampleFile,
        slots: classroom.studentSlots,
        splitMode: nextSplitMode,
        pagesPerStudent: 1,
        maskRegion: currentMaskRegion,
        onProgress: (cur, total) => {
          setProgressText(`샘플 스캔 PDF 로컬 처리 중: ${cur} / ${total}쪽`);
        },
      });
      onUpdateScannedPages(pages);
      setProgressText(
        `샘플 ${pages.length}쪽 로컬 분할 & 상단 이름란 마스킹 완료! 아래에서 결과를 확인하세요.`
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

  async function handleApplyMaskHeightToAll(nextPct: number) {
    setMaskHeightPct(nextPct);
    if (scannedPages.length === 0) return;
    const nextRegion: MaskRegion = { ...DEFAULT_QR_MASK_REGION, height: nextPct / 100 };
    const updated = await Promise.all(
      scannedPages.map((p) => updatePageMaskAndRotation(p, p.rotation, nextRegion))
    );
    onUpdateScannedPages(updated);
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

  return (
    <div className="space-y-6">
      {/* Mode & Upload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. 일괄 스캔 분할 방식 선택 (Phase 1 양방향 지원)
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
                    <QrCode className="h-4 w-4 text-blue-600" />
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
                    일반 자체 답안지 (고정 페이지 수 분할)
                  </strong>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    기존 HWP/워드 답안지를 학생당 일정 페이지 수로 나누어 번호순 자동 매칭합니다.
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
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                스캔 파일 없이 바로 체험하기
              </p>
              <p className="mt-0.5 text-[11px] text-indigo-800">
                실제 5명분 A4 PDF를 브라우저에서 즉석 생성해 로컬 QR 분할 및 이름란 마스킹을 바로 테스트합니다.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRunSamplePdf(true)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  QR 샘플 스캔 PDF 실행
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRunSamplePdf(false)}
                  className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60"
                >
                  일반 답안지 샘플 PDF 실행
                </button>
              </div>
            </div>
          </div>

          {/* Dropzone + Masking controls */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <label
              htmlFor="batch-pdf-upload"
              className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50/30"
            >
              <FileUp className="h-9 w-9 text-blue-600" />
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

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Shield className="h-4 w-4 text-emerald-600" />
                  로컬 개인정보(이름란) 마스킹 설정
                </span>
                <button
                  type="button"
                  onClick={() => setShowMasked((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {showMasked ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {showMasked ? "마스킹된 전송용 이미지 보기 중" : "원본 로컬 이미지 보기 중"}
                </button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <label htmlFor="mask-height-slider" className="text-xs text-slate-600">
                  상단 마스킹 높이 ({maskHeightPct}%)
                </label>
                <input
                  id="mask-height-slider"
                  type="range"
                  min={8}
                  max={24}
                  value={maskHeightPct}
                  onChange={(e) => handleApplyMaskHeightToAll(Number.parseInt(e.target.value, 10))}
                  className="flex-1 accent-emerald-600"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                ※ 검은 박스로 가려진 이미지만 Firebase Storage와 Gemini AI로 전송됩니다.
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

      {/* Split Review Thumbnail Grid */}
      {scannedPages.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. 분할 결과 검수 ({assignedCount} / {scannedPages.length}쪽 매칭됨
                {qrDetectedCount > 0 ? ` · QR 자동 인식 ${qrDetectedCount}쪽` : ""})
              </h2>
              <p className="text-xs text-slate-500">
                기울어진 페이지를 회전하거나 빈 페이지를 삭제하고, 잘못 매칭된 학생만 빠르게 수정하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConfirmAndProceed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              분할·마스킹 확정 후 채점 단계로 →
            </button>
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
                  <div className="flex items-center justify-between border-b border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-slate-700">PDF {page.pageNumberInPdf}쪽</span>
                    {page.detectedQr?.slotNumber ? (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                        QR #{page.detectedQr.slotNumber}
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
                        <RotateCw className="h-3 w-3" />
                        90° 회전
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePage(page.id)}
                        aria-label={`${page.pageNumberInPdf}쪽 삭제`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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

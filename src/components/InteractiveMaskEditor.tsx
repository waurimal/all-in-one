"use client";

import { useRef, useState } from "react";
import { Check, Crop, RotateCcw } from "lucide-react";
import type { MaskRegion } from "@/types/domain";
import { DEFAULT_QR_MASK_REGION } from "@/lib/pdf/qrSheetGenerator";

interface InteractiveMaskEditorProps {
  previewDataUrl: string;
  maskRegion: MaskRegion;
  applying?: boolean;
  onApplyMaskRegion: (region: MaskRegion) => Promise<void> | void;
}

const PRESETS: Array<{ label: string; region: MaskRegion }> = [
  { label: "전용 QR 좌상단", region: DEFAULT_QR_MASK_REGION },
  { label: "일반 답안지 상단 전체", region: { x: 0.03, y: 0.02, width: 0.94, height: 0.14 } },
  { label: "우측 상단 학번란", region: { x: 0.54, y: 0.02, width: 0.43, height: 0.14 } },
  { label: "좌측 상단 소형", region: { x: 0.03, y: 0.02, width: 0.46, height: 0.13 } },
];

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function normalizeRegion(r: MaskRegion): MaskRegion {
  const x = clamp01(r.x);
  const y = clamp01(r.y);
  const width = Math.max(0.06, Math.min(1 - x, r.width));
  const height = Math.max(0.04, Math.min(1 - y, r.height));
  return {
    x: Math.round(x * 1000) / 1000,
    y: Math.round(y * 1000) / 1000,
    width: Math.round(width * 1000) / 1000,
    height: Math.round(height * 1000) / 1000,
  };
}

export default function InteractiveMaskEditor({
  previewDataUrl,
  maskRegion,
  applying = false,
  onApplyMaskRegion,
}: InteractiveMaskEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<MaskRegion>(maskRegion);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);

  function getRelativePoint(e: React.PointerEvent<HTMLDivElement>): { x: number; y: number } | null {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clamp01((e.clientX - rect.left) / rect.width),
      y: clamp01((e.clientY - rect.top) / rect.height),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const pt = getRelativePoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragOrigin(pt);
    setDraft(normalizeRegion({ x: pt.x, y: pt.y, width: 0.06, height: 0.04 }));
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragOrigin) return;
    const pt = getRelativePoint(e);
    if (!pt) return;
    const x = Math.min(dragOrigin.x, pt.x);
    const y = Math.min(dragOrigin.y, pt.y);
    const width = Math.abs(pt.x - dragOrigin.x);
    const height = Math.abs(pt.y - dragOrigin.y);
    setDraft(normalizeRegion({ x, y, width, height }));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragOrigin) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragOrigin(null);
  }

  function updateNumericField(field: keyof MaskRegion, pct: number) {
    const next = normalizeRegion({ ...draft, [field]: pct / 100 });
    setDraft(next);
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-950">
            <Crop className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            커스텀 드래그 마스킹 영역 편집기
          </h3>
          <p className="mt-0.5 text-xs text-emerald-900/80">
            아래 1쪽 미리보기 위에서 마우스·터치로 이름/학번 기입란을 드래그하면 마스킹 박스(및 학번 크롭 인식 구역)가 즉시 지정됩니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setDraft(preset.region)}
              className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Drag Canvas Stage */}
        <div className="lg:col-span-7">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: "none" }}
            className="relative mx-auto max-w-[440px] cursor-crosshair select-none overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-xs"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewDataUrl}
              alt="1쪽 원본 답안지 — 드래그하여 개인정보 마스킹 영역 지정"
              draggable={false}
              className="block w-full pointer-events-none"
            />
            {/* Mask rectangle overlay */}
            <div
              aria-hidden="true"
              style={{
                left: `${draft.x * 100}%`,
                top: `${draft.y * 100}%`,
                width: `${draft.width * 100}%`,
                height: `${draft.height * 100}%`,
              }}
              className="pointer-events-none absolute flex items-center justify-center border-2 border-dashed border-emerald-400 bg-slate-950/75 text-[11px] font-bold text-white shadow-sm"
            >
              <span className="rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px]">
                PII 마스킹 / 크롭 구역
              </span>
            </div>
          </div>
        </div>

        {/* Accessible Numeric Precision Controls */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5">
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-800">영역 좌표 미세 조정 (키보드/접근성 지원)</p>

            {(
              [
                { key: "x", label: "좌측 시작 (X)", min: 0, max: 90 },
                { key: "y", label: "상단 시작 (Y)", min: 0, max: 90 },
                { key: "width", label: "마스킹 너비 (W)", min: 8, max: 100 },
                { key: "height", label: "마스킹 높이 (H)", min: 5, max: 45 },
              ] as const
            ).map((ctrl) => {
              const val = Math.round(draft[ctrl.key] * 100);
              return (
                <div key={ctrl.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`mask-${ctrl.key}`} className="font-medium text-slate-700">
                      {ctrl.label}
                    </label>
                    <span className="font-mono font-bold text-emerald-700">{val}%</span>
                  </div>
                  <input
                    id={`mask-${ctrl.key}`}
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={val}
                    onChange={(e) => updateNumericField(ctrl.key, Number.parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={applying}
              onClick={() => void onApplyMaskRegion(draft)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {applying ? "전체 페이지 마스킹 재적용 중..." : "이 영역을 전체 페이지에 일괄 적용"}
            </button>
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_QR_MASK_REGION)}
              className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              기본 QR 마스킹 영역으로 초기화
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

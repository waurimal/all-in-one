"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Grid3X3, RefreshCw } from "lucide-react";
import type { Classroom, RosterPlaintextMap, StudentRecordDraft } from "@/types/domain";
import { resolveDisplayName } from "@/lib/crypto/rosterVault";
import {
  computeClassSimilarityMatrix,
  extractSharedPhrases,
} from "@/lib/neis/engine";

interface SimilarityMatrixProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  recordDrafts: StudentRecordDraft[];
  busy: boolean;
  onRegenerateDistinct: (studentSlotId: string) => void;
}

function getCellTone(sim: number, isDiagonal: boolean): string {
  if (isDiagonal) return "bg-slate-100 text-slate-400";
  if (sim >= 0.52) return "bg-rose-600 text-white font-bold hover:bg-rose-700";
  if (sim >= 0.35) return "bg-amber-200 text-amber-950 font-semibold hover:bg-amber-300";
  return "bg-emerald-50 text-emerald-900 hover:bg-emerald-100";
}

export default function SimilarityMatrix({
  classroom,
  rosterMap,
  recordDrafts,
  busy,
  onRegenerateDistinct,
}: SimilarityMatrixProps) {
  const [selectedPair, setSelectedPair] = useState<[number, number] | null>(null);

  const matrixResult = useMemo(() => {
    return computeClassSimilarityMatrix(
      recordDrafts.map((d) => ({
        studentSlotId: d.studentSlotId,
        draftContent: d.draftContent,
      }))
    );
  }, [recordDrafts]);

  if (recordDrafts.length < 2) {
    return null;
  }

  const labelForSlotId = (slotId: string, short = false) => {
    const slot = classroom.studentSlots.find((s) => s.studentSlotId === slotId);
    if (!slot) return slotId;
    if (short) {
      const name = rosterMap?.[slotId]?.name;
      const clsPrefix = slot.className ? `${slot.className.replace(/반$/, "")}-` : "";
      return name ? `${clsPrefix}${slot.slotNumber}.${name}` : `${clsPrefix}${slot.slotNumber}번`;
    }
    return resolveDisplayName(slot, rosterMap);
  };

  const inspectedDraftA = selectedPair ? recordDrafts[selectedPair[0]] : null;
  const inspectedDraftB = selectedPair ? recordDrafts[selectedPair[1]] : null;
  const inspectedSim =
    selectedPair && matrixResult.matrix[selectedPair[0]]
      ? matrixResult.matrix[selectedPair[0]][selectedPair[1]]
      : 0;
  const inspectedShared =
    inspectedDraftA && inspectedDraftB
      ? extractSharedPhrases(inspectedDraftA.draftContent, inspectedDraftB.draftContent, 6)
      : [];

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Grid3X3 className="h-4 w-4 text-blue-600" aria-hidden="true" />
            학급 내 학생부 표현 유사도 매트릭스 (복붙 위험 시각화)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            셀을 클릭하면 두 학생의 초안과 중복 구절을 나란히 비교하고 바로 차별화 재생성할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
            평균 {Math.round(matrixResult.averagePairSimilarity * 100)}%
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 ${
              matrixResult.maxPairSimilarity >= 0.52
                ? "bg-rose-100 text-rose-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            최고 {Math.round(matrixResult.maxPairSimilarity * 100)}%
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-200" /> 안전(&lt;35%)
            <span className="ml-1 inline-block h-2.5 w-2.5 rounded-xs bg-amber-300" /> 보통(35~51%)
            <span className="ml-1 inline-block h-2.5 w-2.5 rounded-xs bg-rose-600" /> 주의(≥52%)
          </span>
        </div>
      </div>

      {/* Elevated Pair Alerts Strip */}
      {matrixResult.alerts.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-950">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            표현 유사도 52% 이상 주의 쌍 ({matrixResult.alerts.length}쌍)
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {matrixResult.alerts.map((alert) => {
              const idxA = recordDrafts.findIndex((d) => d.studentSlotId === alert.studentSlotIdA);
              const idxB = recordDrafts.findIndex((d) => d.studentSlotId === alert.studentSlotIdB);
              return (
                <li
                  key={`${alert.studentSlotIdA}_${alert.studentSlotIdB}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5"
                >
                  <span>
                    <strong>{labelForSlotId(alert.studentSlotIdA)}</strong> ↔{" "}
                    <strong>{labelForSlotId(alert.studentSlotIdB)}</strong>{" "}
                    <span className="font-mono font-bold text-rose-700">
                      ({Math.round(alert.similarity * 100)}%)
                    </span>
                    {alert.sharedPhrases.length > 0 && (
                      <span className="ml-2 text-[11px] text-slate-600">
                        중복 구절: &ldquo;{alert.sharedPhrases.slice(0, 2).join("\", \"")}&rdquo;
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedPair([idxA, idxB])}
                      className="rounded border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-50"
                    >
                      나란히 비교
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRegenerateDistinct(alert.studentSlotIdB)}
                      className="inline-flex items-center gap-1 rounded bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      차별화 재생성
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Accessible Scrollable Pairwise Heatmap Table */}
      <div
        role="region"
        aria-label="학급 내 학생부 표현 유사도 매트릭스"
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-slate-200"
      >
        <table className="w-full border-collapse text-center text-[11px]">
          <caption className="visually-hidden">
            학생 간 학생부 초안 바이그램 유사도 백분율 표
          </caption>
          <thead>
            <tr className="bg-slate-50 text-slate-600">
              <th scope="col" className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-2.5 py-2 text-left">
                학생
              </th>
              {recordDrafts.map((d) => (
                <th
                  key={d.studentSlotId}
                  scope="col"
                  className="min-w-16 border-b border-slate-200 px-2 py-2 font-semibold"
                >
                  {labelForSlotId(d.studentSlotId, true)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recordDrafts.map((rowDraft, i) => (
              <tr key={rowDraft.studentSlotId} className="border-b border-slate-100 last:border-b-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-slate-200 bg-white px-2.5 py-2 text-left font-semibold text-slate-800 whitespace-nowrap"
                >
                  {labelForSlotId(rowDraft.studentSlotId, true)}
                </th>
                {recordDrafts.map((colDraft, j) => {
                  const sim = matrixResult.matrix[i][j];
                  const isDiag = i === j;
                  const isSelected =
                    selectedPair !== null &&
                    ((selectedPair[0] === i && selectedPair[1] === j) ||
                      (selectedPair[0] === j && selectedPair[1] === i));
                  return (
                    <td key={colDraft.studentSlotId} className="p-1">
                      {isDiag ? (
                        <span className="inline-flex h-7 w-full items-center justify-center rounded bg-slate-100 font-mono text-slate-400">
                          —
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedPair([Math.min(i, j), Math.max(i, j)])}
                          aria-label={`${labelForSlotId(rowDraft.studentSlotId)}와 ${labelForSlotId(colDraft.studentSlotId)} 유사도 ${Math.round(sim * 100)}퍼센트 비교`}
                          className={`inline-flex h-7 w-full items-center justify-center rounded font-mono transition ${getCellTone(
                            sim,
                            false
                          )} ${isSelected ? "ring-2 ring-blue-600 ring-offset-1" : ""}`}
                        >
                          {Math.round(sim * 100)}%
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Side-by-Side Comparison Panel */}
      {inspectedDraftA && inspectedDraftB && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 pb-2">
            <strong className="text-blue-950">
              나란히 비교: {labelForSlotId(inspectedDraftA.studentSlotId)} ↔{" "}
              {labelForSlotId(inspectedDraftB.studentSlotId)} (유사도{" "}
              {Math.round(inspectedSim * 100)}%)
            </strong>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => onRegenerateDistinct(inspectedDraftB.studentSlotId)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {labelForSlotId(inspectedDraftB.studentSlotId, true)} 차별화 재생성
              </button>
              <button
                type="button"
                onClick={() => setSelectedPair(null)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              >
                닫기
              </button>
            </div>
          </div>

          {inspectedShared.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-600">공통 표현:</span>
              {inspectedShared.map((phrase) => (
                <span
                  key={phrase}
                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                >
                  {phrase}
                </span>
              ))}
            </div>
          )}

          <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <span className="block font-bold text-slate-800">
                {labelForSlotId(inspectedDraftA.studentSlotId)}
              </span>
              <p className="mt-1 leading-relaxed text-slate-700">{inspectedDraftA.draftContent}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2.5">
              <span className="block font-bold text-slate-800">
                {labelForSlotId(inspectedDraftB.studentSlotId)}
              </span>
              <p className="mt-1 leading-relaxed text-slate-700">{inspectedDraftB.draftContent}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

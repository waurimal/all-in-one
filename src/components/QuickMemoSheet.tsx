"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, Plus, Search, StickyNote, Trash2, X } from "lucide-react";
import type { Classroom, RosterPlaintextMap, TeacherMemo } from "@/types/domain";
import {
  getUniqueClassesFromSlots,
  pseudonymizeText,
  resolveDisplayName,
} from "@/lib/crypto/rosterVault";

export const QUICK_MEMO_TAGS = [
  "적극참여",
  "근거제시",
  "모둠협력",
  "자기주도",
  "발표우수",
  "심화탐구",
  "질문탐색",
  "도움필요",
] as const;

interface QuickMemoSheetProps {
  open: boolean;
  onClose: () => void;
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  memos: TeacherMemo[];
  onAddMemo: (memo: TeacherMemo) => void;
  onDeleteMemo: (memoId: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function formatMemoTimestampKst(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const kst = new Date(ms + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${y}.${m}.${d} ${hh}:${mm}`;
}

export default function QuickMemoSheet({
  open,
  onClose,
  classroom,
  rosterMap,
  memos,
  onAddMemo,
  onDeleteMemo,
}: QuickMemoSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [selectedSlotId, setSelectedSlotId] = useState(
    classroom.studentSlots[0]?.studentSlotId ?? ""
  );
  const [classFilter, setClassFilter] = useState<string>("all");
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [memoText, setMemoText] = useState("");
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Keep selected slot valid if roster changes
  useEffect(() => {
    if (
      classroom.studentSlots.length > 0 &&
      !classroom.studentSlots.some((s) => s.studentSlotId === selectedSlotId)
    ) {
      setSelectedSlotId(classroom.studentSlots[0].studentSlotId);
    }
  }, [classroom.studentSlots, selectedSlotId]);

  const uniqueClasses = useMemo(
    () => getUniqueClassesFromSlots(classroom.studentSlots),
    [classroom.studentSlots]
  );

  const filteredSlots = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return classroom.studentSlots.filter((slot) => {
      if (classFilter !== "all" && slot.className !== classFilter) return false;
      if (!q) return true;
      const display = resolveDisplayName(slot, rosterMap).toLowerCase();
      return display.includes(q) || String(slot.slotNumber) === q;
    });
  }, [classroom.studentSlots, rosterMap, studentQuery, classFilter]);

  const studentMemos = useMemo(
    () => memos.filter((m) => m.studentSlotId === selectedSlotId),
    [memos, selectedSlotId]
  );

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleToggleSpeech() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) return;

    const rec = new SpeechCtor();
    rec.lang = "ko-KR";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setMemoText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function saveCurrentMemo() {
    const trimmed = memoText.trim();
    if (!trimmed && selectedTags.length === 0) return;

    const rawText =
      trimmed ||
      `수업 활동 중 ${selectedTags.join(", ")} 측면에서 의미 있는 태도를 보임.`;
    const safeContent = rosterMap ? pseudonymizeText(rawText, rosterMap) : rawText;

    onAddMemo({
      id: `memo_${Date.now()}`,
      studentSlotId: selectedSlotId,
      content: safeContent,
      tags: selectedTags.length > 0 ? [...selectedTags] : undefined,
      createdAt: new Date().toISOString(),
    });
    setMemoText("");
    setSelectedTags([]);
    const slot = classroom.studentSlots.find((s) => s.studentSlotId === selectedSlotId);
    setSavedFeedback(
      `${slot ? resolveDisplayName(slot, rosterMap) : selectedSlotId} 관찰 메모를 저장했습니다. (실명 자동 익명화)`
    );
    setTimeout(() => setSavedFeedback(null), 2200);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    saveCurrentMemo();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="quick-memo-title"
      onClose={onClose}
      className="quick-memo-dialog rounded-2xl shadow-2xl"
    >
      <div className="flex max-h-[88dvh] flex-col rounded-2xl border border-slate-200 bg-white text-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <StickyNote className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 id="quick-memo-title" className="text-base font-bold text-slate-900">
                수업 중 빠른 관찰 메모 (모바일 최적화)
              </h1>
              <p className="text-xs text-slate-500">
                학생 칩을 탭해 바로 기록하면 학생부 초안 생성에 자동 반영됩니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="빠른 관찰 메모 닫기"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Student 1-tap picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">1. 학생 선택 (원탭)</span>
              <div className="relative w-40">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="quick-memo-student-search" className="visually-hidden">
                  학생 검색
                </label>
                <input
                  id="quick-memo-student-search"
                  type="search"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="번호·이름 검색"
                  className="w-full rounded-lg border border-slate-200 py-1 pl-7 pr-2 text-xs"
                />
              </div>
            </div>

            {uniqueClasses.length >= 2 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={classFilter === "all"}
                  onClick={() => setClassFilter("all")}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    classFilter === "all"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  전체 반
                </button>
                {uniqueClasses.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    aria-pressed={classFilter === cls}
                    onClick={() => setClassFilter(cls)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      classFilter === cls
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {filteredSlots.map((slot) => {
                const active = slot.studentSlotId === selectedSlotId;
                const count = memos.filter((m) => m.studentSlotId === slot.studentSlotId).length;
                return (
                  <button
                    key={slot.studentSlotId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedSlotId(slot.studentSlotId)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                    }`}
                  >
                    <span>{resolveDisplayName(slot, rosterMap)}</span>
                    {count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                          active ? "bg-white/25 text-white" : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preset Observation Tag Chips */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-slate-700">2. 빠른 관찰 태그 (선택)</span>
            {uniqueClasses.length >= 2 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={classFilter === "all"}
                  onClick={() => setClassFilter("all")}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    classFilter === "all"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  전체 반
                </button>
                {uniqueClasses.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    aria-pressed={classFilter === cls}
                    onClick={() => setClassFilter(cls)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      classFilter === cls
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {QUICK_MEMO_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTag(tag)}
                    className={`min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-amber-500 bg-amber-100 text-amber-950"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Memo Entry Form */}
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="quick-memo-textarea" className="text-xs font-bold text-slate-700">
                3. 관찰 내용 입력
              </label>
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    listening
                      ? "bg-rose-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {listening ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      음성 인식 중지
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      음성으로 받아쓰기
                    </>
                  )}
                </button>
              )}
            </div>

            <textarea
              id="quick-memo-textarea"
              rows={3}
              value={memoText}
              onChange={(e) => setMemoText(e.target.value)}
              placeholder="예: 모둠 토의에서 통계 그래프 이상치를 먼저 발견하고 근거를 정리해 발표함."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />

            {savedFeedback && (
              <p role="status" aria-live="polite" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {savedFeedback}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              관찰 메모 저장
            </button>
          </form>

          {/* Recent memos for selected student */}
          <div className="border-t border-slate-100 pt-3">
            <h2 className="text-xs font-bold text-slate-700">
              선택한 학생 누적 메모 ({studentMemos.length}건)
            </h2>
            {studentMemos.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {studentMemos.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="space-y-1">
                      {m.tags && m.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {m.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-full bg-amber-100 px-2 py-0.2 text-[10px] font-bold text-amber-900"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-slate-800">{m.content}</p>
                      <span className="block text-[10px] text-slate-400">
                        {formatMemoTimestampKst(m.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(m.id)}
                      aria-label="메모 삭제"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">
                아직 이 학생의 관찰 메모가 없습니다. 위에서 태그나 내용을 입력해 바로 남겨보세요.
              </p>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

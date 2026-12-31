"use client";

import { useState } from "react";
import { Lock, Plus, ShieldCheck, StickyNote, Trash2, Users } from "lucide-react";
import type {
  Classroom,
  RosterPlaintextMap,
  SchoolLevel,
  TeacherMemo,
} from "@/types/domain";
import {
  parseRosterInput,
  pseudonymizeText,
  resolveDisplayName,
} from "@/lib/crypto/rosterVault";
import { QUICK_MEMO_TAGS } from "./QuickMemoSheet";

interface StepRosterVaultProps {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap | null;
  memos: TeacherMemo[];
  onUpdateClassroom: (next: Classroom, nextRoster?: RosterPlaintextMap) => void;
  onAddMemo: (memo: TeacherMemo) => void;
  onDeleteMemo: (memoId: string) => void;
  onOpenVaultDialog: () => void;
  onOpenQuickMemo: () => void;
  onNext: () => void;
}

export default function StepRosterVault({
  classroom,
  rosterMap,
  memos,
  onUpdateClassroom,
  onAddMemo,
  onDeleteMemo,
  onOpenVaultDialog,
  onOpenQuickMemo,
  onNext,
}: StepRosterVaultProps) {
  const initialPaste = classroom.studentSlots
    .map((s) => `${s.slotNumber}\t${rosterMap?.[s.studentSlotId]?.name ?? ""}`)
    .join("\n");

  const [rosterInput, setRosterInput] = useState(initialPaste);
  const [selectedSlotId, setSelectedSlotId] = useState(
    classroom.studentSlots[0]?.studentSlotId ?? "STU_01"
  );
  const [memoFilterSlot, setMemoFilterSlot] = useState<string>("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [memoText, setMemoText] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  function handleApplyRoster(e: React.FormEvent) {
    e.preventDefault();
    const { slots, rosterMap: parsedMap } = parseRosterInput(rosterInput);
    if (slots.length === 0) {
      setFeedbackMsg("유효한 학생 명렬표를 1명 이상 입력해 주세요.");
      return;
    }
    onUpdateClassroom({ ...classroom, studentSlots: slots }, parsedMap);
    setSelectedSlotId(slots[0].studentSlotId);
    setFeedbackMsg(
      `${slots.length}명 명렬표를 익명 부호(STU_01~STU_${String(slots.length).padStart(2, "0")})로 분리했습니다.`
    );
  }

  function submitMemo() {
    const trimmed = memoText.trim();
    if (!trimmed && selectedTags.length === 0) return;
    const rawText =
      trimmed ||
      `수업 활동 중 ${selectedTags.join(", ")} 역량이 돋보임.`;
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
  }

  function handleSaveMemo(e: React.FormEvent) {
    e.preventDefault();
    submitMemo();
  }

  function handleMemoKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // IME-safe Enter check (Korean composition guard per modern-web-guidance)
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      submitMemo();
    }
  }

  const visibleMemos =
    memoFilterSlot === "all"
      ? memos
      : memos.filter((m) => m.studentSlotId === memoFilterSlot);

  const schoolLevels: Array<{ value: SchoolLevel; label: string; desc: string }> = [
    { value: "elementary", label: "초등학교", desc: "과정중심·서술형 교과발달" },
    { value: "middle", label: "중학교", desc: "성취평가제·과목별 세특" },
    { value: "high", label: "고등학교", desc: "심화 서·논술·입시 세특" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
          <div className="text-sm text-blue-950">
            <p className="font-semibold">
              Zero-Knowledge 보안 상태:{" "}
              {classroom.privacyMode === "local_only"
                ? "완전 로컬 모드 (서버에 실명 미저장)"
                : classroom.rosterVault
                  ? "AES-256-GCM 암호화 완료 (암호문만 동기화)"
                  : "로컬 가명 부호화 활성 (PIN 암호화 설정 권장)"}
            </p>
            <p className="mt-0.5 text-xs text-blue-800">
              AI 채점 및 학생부 생성 시 모든 학생은 익명 토큰(STU_01~)으로 처리되며, 실명은 교사 브라우저에서만 결합됩니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenVaultDialog}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          보안 금고 설정
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Classroom meta & roster paste */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="h-5 w-5 text-blue-600" aria-hidden="true" />
            학급 기본 정보 & 명렬표 부호화
          </h2>

          <fieldset>
            <legend className="text-xs font-semibold text-slate-600">대상 학교급</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {schoolLevels.map((lv) => (
                <label
                  key={lv.value}
                  className={`cursor-pointer rounded-xl border p-2.5 text-center transition ${
                    classroom.schoolLevel === lv.value
                      ? "border-blue-600 bg-blue-50/70 text-blue-900"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="schoolLevel"
                    value={lv.value}
                    checked={classroom.schoolLevel === lv.value}
                    onChange={() =>
                      onUpdateClassroom({ ...classroom, schoolLevel: lv.value })
                    }
                    className="visually-hidden"
                  />
                  <span className="block text-sm font-bold">{lv.label}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">{lv.desc}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="cls-grade" className="block text-xs font-semibold text-slate-600">
                학년
              </label>
              <input
                id="cls-grade"
                type="text"
                value={classroom.grade}
                onChange={(e) => onUpdateClassroom({ ...classroom, grade: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cls-name" className="block text-xs font-semibold text-slate-600">
                반
              </label>
              <input
                id="cls-name"
                type="text"
                value={classroom.className}
                onChange={(e) => onUpdateClassroom({ ...classroom, className: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cls-subject" className="block text-xs font-semibold text-slate-600">
                과목
              </label>
              <input
                id="cls-subject"
                type="text"
                value={classroom.subject}
                onChange={(e) => onUpdateClassroom({ ...classroom, subject: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <form onSubmit={handleApplyRoster} className="space-y-2.5 border-t border-slate-100 pt-4">
            <label htmlFor="roster-paste" className="block text-xs font-semibold text-slate-700">
              엑셀/나이스 명렬표 붙여넣기 (형식: <code className="rounded bg-slate-100 px-1">번호[탭]이름</code> 또는 한 줄에 한 명)
            </label>
            <textarea
              id="roster-paste"
              rows={6}
              value={rosterInput}
              onChange={(e) => setRosterInput(e.target.value)}
              placeholder={"1\t김민준\n2\t이서연\n3\t박도윤"}
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                명렬표 익명 부호화 적용 ({classroom.studentSlots.length}명)
              </button>
              {feedbackMsg && (
                <span role="status" aria-live="polite" className="text-xs font-medium text-emerald-700">
                  {feedbackMsg}
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Right: Anonymized slot mapping preview & Teacher observation memos */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">익명 부호 매핑 (로컬 ↔ 클라우드)</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              서버와 AI에는 우측 익명 부호만 전송됩니다.
            </p>
            <div className="mt-3 max-h-44 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <caption className="visually-hidden">학생 실명과 익명 부호 매핑 표</caption>
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th scope="col" className="px-3 py-2">로컬 표시(교사 전용)</th>
                    <th scope="col" className="px-3 py-2">클라우드/AI 부호</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classroom.studentSlots.map((slot) => (
                    <tr key={slot.studentSlotId}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {resolveDisplayName(slot, rosterMap)}
                      </td>
                      <td className="px-3 py-2 font-mono text-blue-700">
                        {slot.studentSlotId} ({slot.anonymousLabel})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">수시 관찰 메모 ({memos.length}건)</h3>
              <button
                type="button"
                onClick={onOpenQuickMemo}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
              >
                <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                모바일 빠른 입력 열기
              </button>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              메모 속 학생 이름은 저장 시 자동으로 익명 부호로 치환됩니다.
            </p>
            <form onSubmit={handleSaveMemo} className="mt-3 space-y-2">
              <label htmlFor="memo-student" className="block text-xs font-medium text-slate-600">
                대상 학생
              </label>
              <select
                id="memo-student"
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {classroom.studentSlots.map((slot) => (
                  <option key={slot.studentSlotId} value={slot.studentSlotId}>
                    {resolveDisplayName(slot, rosterMap)}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-1">
                {QUICK_MEMO_TAGS.slice(0, 6).map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedTags((prev) =>
                          prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                        )
                      }
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                        active
                          ? "bg-amber-200 text-amber-950"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>

              <label htmlFor="memo-content" className="block text-xs font-medium text-slate-600">
                관찰 내용 (Enter로 저장, Shift+Enter 줄바꿈)
              </label>
              <div className="flex gap-2">
                <textarea
                  id="memo-content"
                  rows={2}
                  value={memoText}
                  onChange={(e) => setMemoText(e.target.value)}
                  onKeyDown={handleMemoKeyDown}
                  placeholder="예: 모둠 토의에서 근거 자료를 주도적으로 정리하여 발표함."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  aria-label="관찰 메모 추가"
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-3 text-white hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Student filter for memo list */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <label htmlFor="memo-filter" className="text-[11px] font-semibold text-slate-500">
                메모 보기 필터
              </label>
              <select
                id="memo-filter"
                value={memoFilterSlot}
                onChange={(e) => setMemoFilterSlot(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium"
              >
                <option value="all">전체 학생 ({memos.length})</option>
                {classroom.studentSlots.map((slot) => (
                  <option key={slot.studentSlotId} value={slot.studentSlotId}>
                    {resolveDisplayName(slot, rosterMap)}
                  </option>
                ))}
              </select>
            </div>

            <ul className="mt-2 max-h-44 space-y-2 overflow-y-auto">
              {visibleMemos.map((m) => {
                const slot = classroom.studentSlots.find((s) => s.studentSlotId === m.studentSlotId);
                return (
                  <li
                    key={m.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-blue-700">
                          {slot ? resolveDisplayName(slot, rosterMap) : m.studentSlotId}
                        </span>
                        {m.tags?.map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-900"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      <p className="mt-0.5 text-slate-700">{m.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(m.id)}
                      aria-label="메모 삭제"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          다음 단계: 루브릭 설계 & 전용 QR 답안지 출력 →
        </button>
      </div>
    </div>
  );
}

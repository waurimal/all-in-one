"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  CloudOff,
  FileCheck2,
  FileSpreadsheet,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sliders,
  Sparkles,
  StickyNote,
  Trash2,
  Users,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  Assessment,
  Classroom,
  EncryptedRosterVault,
  PrivacyMode,
  RosterPlaintextMap,
  ScannedPage,
  StudentRecordDraft,
  Submission,
  TeacherMemo,
} from "@/types/domain";
import { createDemoWorkspace, createNewBlankAssessment } from "@/lib/seed/demoData";
import {
  clearLocalWorkspace,
  loadLocalRosterOnly,
  loadWorkspaceLocal,
  saveLocalRosterOnly,
  saveWorkspaceLocal,
} from "@/lib/storage/localStore";
import {
  getFirebaseAuth,
  isFirebaseConfigured,
  signInTeacherWithGoogle,
  signOutTeacher,
} from "@/lib/firebase/client";
import {
  syncAssessmentAndSubmissionsToFirestore,
  syncClassroomToFirestore,
  syncRecordDraftsToFirestore,
} from "@/lib/firebase/sync";
import { calculateNeisBytes } from "@/lib/neis/engine";
import { getUniqueClassesFromSlots } from "@/lib/crypto/rosterVault";
import PrivacyVaultDialog from "./PrivacyVaultDialog";
import QuickMemoSheet from "./QuickMemoSheet";
import StepRosterVault from "./StepRosterVault";
import StepRubricBuilder from "./StepRubricBuilder";
import StepLocalScanSplit from "./StepLocalScanSplit";
import StepCalibrationGrade from "./StepCalibrationGrade";
import StepFeedbackRecords from "./StepFeedbackRecords";

const STEPS = [
  { id: 1, title: "1. 학급·명렬표 보안", icon: Users },
  { id: 2, title: "2. 루브릭·QR 답안지", icon: FileSpreadsheet },
  { id: 3, title: "3. 로컬 PDF 분할·마스킹", icon: ScanLine },
  { id: 4, title: "4. 표본 보정·고속 채점", icon: Sliders },
  { id: 5, title: "5. 피드백·학생부(NEIS)", icon: FileCheck2 },
] as const;

export default function TeacherStudio() {
  const [initial] = useState(() => createDemoWorkspace());

  const [step, setStep] = useState<number>(1);
  const [classroom, setClassroom] = useState<Classroom>(initial.classroom);
  const [rosterMap, setRosterMap] = useState<RosterPlaintextMap | null>(initial.rosterMap);
  const [assessments, setAssessments] = useState<Assessment[]>(initial.assessments);
  const [activeAssessmentId, setActiveAssessmentId] = useState<string>(initial.assessment.id);
  const [scannedPagesByAssessment, setScannedPagesByAssessment] = useState<
    Record<string, ScannedPage[]>
  >({});
  const [submissionsByAssessment, setSubmissionsByAssessment] = useState<
    Record<string, Submission[]>
  >(initial.submissionsByAssessment);
  const [memos, setMemos] = useState<TeacherMemo[]>(initial.memos);
  const [recordDrafts, setRecordDrafts] = useState<StudentRecordDraft[]>([]);

  const [hydrated, setHydrated] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [quickMemoOpen, setQuickMemoOpen] = useState(false);
  const [geminiReady, setGeminiReady] = useState<boolean | null>(null);
  const [firebaseEnabled, setFirebaseEnabled] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const activeAssessment =
    assessments.find((a) => a.id === activeAssessmentId) ?? assessments[0];
  const activeScannedPages = scannedPagesByAssessment[activeAssessment.id] ?? [];
  const activeSubmissions = submissionsByAssessment[activeAssessment.id] ?? [];
  const uniqueClasses = getUniqueClassesFromSlots(classroom.studentSlots);
  const headerClassSummary =
    uniqueClasses.length >= 2
      ? `${uniqueClasses.slice(0, 4).join("·")}${uniqueClasses.length > 4 ? ` 외 ${uniqueClasses.length - 4}개 반` : ""} (통합)`
      : classroom.className;

  // Hydrate from local IndexedDB (supports transparent v1 -> v2 migration) & check Gemini/Firebase status
  useEffect(() => {
    setFirebaseEnabled(isFirebaseConfigured());

    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setGeminiReady(Boolean(d.geminiConfigured)))
      .catch(() => setGeminiReady(false));

    loadWorkspaceLocal()
      .then(async (saved) => {
        if (saved && saved.assessments && saved.assessments.length > 0) {
          setClassroom(saved.classroom);
          setAssessments(saved.assessments);
          setActiveAssessmentId(saved.activeAssessmentId || saved.assessments[0].id);
          setScannedPagesByAssessment(saved.scannedPagesByAssessment ?? {});
          setSubmissionsByAssessment(saved.submissionsByAssessment ?? {});
          setMemos(saved.memos ?? []);
          setRecordDrafts(saved.recordDrafts ?? []);

          const localRoster = await loadLocalRosterOnly(saved.classroom.id);
          if (localRoster) {
            setRosterMap(localRoster);
          } else if (saved.classroom.rosterVault) {
            setRosterMap(null);
          }
        }
      })
      .finally(() => setHydrated(true));

    const auth = getFirebaseAuth();
    if (auth) {
      return auth.onAuthStateChanged((u) => setUser(u));
    }
  }, []);

  // Auto-save anonymized multi-assessment workspace state locally in IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    void saveWorkspaceLocal({
      version: 2,
      classroom,
      assessments,
      activeAssessmentId,
      scannedPagesByAssessment,
      submissionsByAssessment,
      memos,
      recordDrafts,
      updatedAt: new Date().toISOString(),
    });
  }, [
    hydrated,
    classroom,
    assessments,
    activeAssessmentId,
    scannedPagesByAssessment,
    submissionsByAssessment,
    memos,
    recordDrafts,
  ]);

  // Save plaintext roster ONLY in local IndexedDB (never Firestore)
  useEffect(() => {
    if (!hydrated || !rosterMap) return;
    void saveLocalRosterOnly(classroom.id, rosterMap);
  }, [hydrated, classroom.id, rosterMap]);

  function handleUpdateActiveAssessment(next: Assessment) {
    setAssessments((prev) => prev.map((a) => (a.id === next.id ? next : a)));
  }

  function handleUpdateActiveScannedPages(pages: ScannedPage[]) {
    setScannedPagesByAssessment((prev) => ({
      ...prev,
      [activeAssessment.id]: pages,
    }));
  }

  function handleUpdateActiveSubmissions(nextSubs: Submission[]) {
    setSubmissionsByAssessment((prev) => ({
      ...prev,
      [activeAssessment.id]: nextSubs,
    }));
  }

  function handleAddAssessment() {
    const nextNum = assessments.length + 1;
    const created = createNewBlankAssessment(classroom, nextNum);
    setAssessments((prev) => [...prev, created]);
    setActiveAssessmentId(created.id);
    setStep(2);
    setSyncMsg(`새 수행평가 '${created.title}'를 추가했습니다. 2022 개정 성취기준을 검색해 바로 설정해 보세요.`);
  }

  function handleDeleteActiveAssessment() {
    if (assessments.length <= 1) return;
    const targetId = activeAssessment.id;
    const remaining = assessments.filter((a) => a.id !== targetId);
    setAssessments(remaining);
    setActiveAssessmentId(remaining[0].id);
    setScannedPagesByAssessment((prev) => {
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setSubmissionsByAssessment((prev) => {
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setSyncMsg("선택한 수행평가를 삭제했습니다.");
  }

  async function handleCloudSync() {
    if (!user) {
      setSyncMsg("Firebase 동기화를 위해 먼저 Google 로그인을 진행해 주세요.");
      return;
    }
    setSyncMsg("Zero-Knowledge 익명 데이터 및 다중 수행평가 동기화 중...");
    try {
      await syncClassroomToFirestore(user.uid, classroom);
      for (const asm of assessments) {
        await syncAssessmentAndSubmissionsToFirestore(
          user.uid,
          asm,
          submissionsByAssessment[asm.id] ?? []
        );
      }
      const byteCounts = Object.fromEntries(
        recordDrafts.map((d) => [d.id, calculateNeisBytes(d.draftContent)])
      );
      await syncRecordDraftsToFirestore(user.uid, recordDrafts, byteCounts);
      setSyncMsg(
        `Firebase 동기화 완료! (수행평가 ${assessments.length}건 동기화, 학생 실명은 평문 전송되지 않았습니다.)`
      );
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : "Firebase 동기화 실패");
    }
  }

  async function handleResetDemo() {
    await clearLocalWorkspace();
    const fresh = createDemoWorkspace();
    setClassroom(fresh.classroom);
    setRosterMap(fresh.rosterMap);
    setAssessments(fresh.assessments);
    setActiveAssessmentId(fresh.assessment.id);
    setScannedPagesByAssessment({});
    setSubmissionsByAssessment(fresh.submissionsByAssessment);
    setMemos(fresh.memos);
    setRecordDrafts([]);
    setStep(1);
    setSyncMsg("로컬 데모 데이터(누적 수행평가 2건 포함)를 초기 상태로 복원했습니다.");
  }

  function handleEncryptedVault(vault: EncryptedRosterVault) {
    setClassroom((prev) => ({ ...prev, rosterVault: vault }));
  }

  function handleChangePrivacyMode(mode: PrivacyMode) {
    setClassroom((prev) => ({
      ...prev,
      privacyMode: mode,
      rosterVault: mode === "local_only" ? undefined : prev.rosterVault,
    }));
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                All-in-One <span className="font-medium text-slate-400">|</span>{" "}
                <span className="text-blue-700">수행평가 채점 · 학생부 스튜디오</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                {classroom.grade} {headerClassSummary} · {classroom.subject} ({classroom.studentSlots.length}명 · 누적 평가 {assessments.length}건)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Observation Memo button */}
            <button
              type="button"
              onClick={() => setQuickMemoOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
            >
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              관찰 메모 ({memos.length})
            </button>

            {/* Gemini Status Badge */}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                geminiReady
                  ? "bg-indigo-50 text-indigo-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {geminiReady ? "Gemini 연결됨" : "AI 로컬 데모 모드"}
            </span>

            {/* Vault Button */}
            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                rosterMap
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              {rosterMap ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {rosterMap ? "명렬표 복호화됨" : "명렬표 잠김 (PIN 입력)"}
            </button>

            {/* Firebase Auth & Sync */}
            {firebaseEnabled ? (
              user ? (
                <>
                  <button
                    type="button"
                    onClick={handleCloudSync}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    클라우드 동기화
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOutTeacher()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    로그아웃
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInTeacherWithGoogle()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Google 로그인
                </button>
              )
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <CloudOff className="h-3 w-3" aria-hidden="true" />
                로컬 IndexedDB 모드
              </span>
            )}

            <button
              type="button"
              onClick={handleResetDemo}
              aria-label="데모 초기화"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              초기화
            </button>
          </div>
        </div>

        {/* 5-Step Accessible Progress Stepper */}
        <nav
          aria-label="수행평가 진행 단계"
          className="border-t border-slate-100 bg-slate-50/70"
        >
          <ol className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6">
            {STEPS.map((item) => {
              const Icon = item.icon;
              const isCurrent = step === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    onClick={() => setStep(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      isCurrent
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-white hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Multi-Assessment Accumulator & Switcher Bar */}
        <div className="border-t border-slate-100 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-slate-600">
                <Layers className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                작업 중인 수행평가:
              </span>
              <label htmlFor="active-assessment-select" className="visually-hidden">
                수행평가 선택
              </label>
              <select
                id="active-assessment-select"
                value={activeAssessment.id}
                onChange={(e) => setActiveAssessmentId(e.target.value)}
                className="max-w-md rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-900"
              >
                {assessments.map((asm, idx) => {
                  const gradedCnt = (submissionsByAssessment[asm.id] ?? []).filter(
                    (s) => s.grading
                  ).length;
                  return (
                    <option key={asm.id} value={asm.id}>
                      {idx + 1}. {asm.title} (채점 {gradedCnt}/{classroom.studentSlots.length}명)
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleAddAssessment}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-900 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                새 수행평가 추가
              </button>
              {assessments.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteActiveAssessment}
                  aria-label="현재 수행평가 삭제"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {syncMsg && (
          <p role="status" aria-live="polite" className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900">
            {syncMsg}
          </p>
        )}

        {step === 1 && (
          <StepRosterVault
            classroom={classroom}
            rosterMap={rosterMap}
            memos={memos}
            onUpdateClassroom={(nextCls, nextRoster, slotIdRemap) => {
              setClassroom(nextCls);
              if (nextRoster) setRosterMap(nextRoster);
              if (slotIdRemap && Object.keys(slotIdRemap).length > 0) {
                const mapId = (id: string) => slotIdRemap[id] ?? id;
                setMemos((prev) =>
                  prev.map((m) => ({ ...m, studentSlotId: mapId(m.studentSlotId) }))
                );
                setScannedPagesByAssessment((prev) => {
                  const updated: Record<string, ScannedPage[]> = {};
                  for (const [k, pages] of Object.entries(prev)) {
                    updated[k] = pages.map((p) => ({
                      ...p,
                      assignedSlotId: p.assignedSlotId ? mapId(p.assignedSlotId) : null,
                    }));
                  }
                  return updated;
                });
                setSubmissionsByAssessment((prev) => {
                  const updated: Record<string, Submission[]> = {};
                  for (const [k, subs] of Object.entries(prev)) {
                    updated[k] = subs.map((s) => {
                      const nextId = mapId(s.studentSlotId);
                      const matchedSlot = nextCls.studentSlots.find(
                        (sl) => sl.studentSlotId === nextId
                      );
                      return {
                        ...s,
                        studentSlotId: nextId,
                        className: matchedSlot?.className ?? s.className,
                      };
                    });
                  }
                  return updated;
                });
                setRecordDrafts((prev) =>
                  prev.map((d) => {
                    const nextId = mapId(d.studentSlotId);
                    const matchedSlot = nextCls.studentSlots.find(
                      (sl) => sl.studentSlotId === nextId
                    );
                    return {
                      ...d,
                      studentSlotId: nextId,
                      className: matchedSlot?.className ?? d.className,
                    };
                  })
                );
              }
            }}
            onAddMemo={(m) => setMemos((prev) => [m, ...prev])}
            onDeleteMemo={(id) => setMemos((prev) => prev.filter((m) => m.id !== id))}
            onOpenVaultDialog={() => setVaultOpen(true)}
            onOpenQuickMemo={() => setQuickMemoOpen(true)}
            onNext={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <StepRubricBuilder
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={activeAssessment}
            onUpdateAssessment={handleUpdateActiveAssessment}
            onNext={() => setStep(3)}
          />
        )}

        {step === 3 && (
          <StepLocalScanSplit
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={activeAssessment}
            scannedPages={activeScannedPages}
            onUpdateAssessment={handleUpdateActiveAssessment}
            onUpdateScannedPages={handleUpdateActiveScannedPages}
            onConfirmSubmissions={(nextSubs) => {
              handleUpdateActiveSubmissions(nextSubs);
              handleUpdateActiveAssessment({ ...activeAssessment, status: "calibrating" });
              setStep(4);
            }}
          />
        )}

        {step === 4 && (
          <StepCalibrationGrade
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={activeAssessment}
            submissions={activeSubmissions}
            onUpdateSubmissions={handleUpdateActiveSubmissions}
            onNext={() => setStep(5)}
          />
        )}

        {step === 5 && (
          <StepFeedbackRecords
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={activeAssessment}
            assessments={assessments}
            submissions={activeSubmissions}
            submissionsByAssessment={submissionsByAssessment}
            memos={memos}
            recordDrafts={recordDrafts}
            onUpdateSubmissions={handleUpdateActiveSubmissions}
            onUpdateRecordDrafts={setRecordDrafts}
          />
        )}
      </main>

      {/* Mobile-friendly floating Quick Observation Memo trigger (safe-area aware, >=44px target) */}
      <button
        type="button"
        onClick={() => setQuickMemoOpen(true)}
        aria-label="빠른 관찰 메모 열기"
        className="mobile-fab fixed right-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-4 py-3 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-400 sm:hidden"
      >
        <StickyNote className="h-4 w-4" aria-hidden="true" />
        관찰 메모
      </button>

      <PrivacyVaultDialog
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        privacyMode={classroom.privacyMode}
        vault={classroom.rosterVault}
        rosterMap={rosterMap}
        onEncrypted={handleEncryptedVault}
        onDecrypted={(decrypted) => setRosterMap(decrypted)}
        onChangeMode={handleChangePrivacyMode}
      />

      <QuickMemoSheet
        open={quickMemoOpen}
        onClose={() => setQuickMemoOpen(false)}
        classroom={classroom}
        rosterMap={rosterMap}
        memos={memos}
        onAddMemo={(m) => setMemos((prev) => [m, ...prev])}
        onDeleteMemo={(id) => setMemos((prev) => prev.filter((m) => m.id !== id))}
      />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  CloudOff,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sliders,
  Sparkles,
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
import { createDemoWorkspace } from "@/lib/seed/demoData";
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
import PrivacyVaultDialog from "./PrivacyVaultDialog";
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
  const initial = createDemoWorkspace();

  const [step, setStep] = useState<number>(1);
  const [classroom, setClassroom] = useState<Classroom>(initial.classroom);
  const [rosterMap, setRosterMap] = useState<RosterPlaintextMap | null>(initial.rosterMap);
  const [assessment, setAssessment] = useState<Assessment>(initial.assessment);
  const [scannedPages, setScannedPages] = useState<ScannedPage[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [memos, setMemos] = useState<TeacherMemo[]>(initial.memos);
  const [recordDrafts, setRecordDrafts] = useState<StudentRecordDraft[]>([]);

  const [hydrated, setHydrated] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [geminiReady, setGeminiReady] = useState<boolean | null>(null);
  const [firebaseEnabled, setFirebaseEnabled] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  // Hydrate from local IndexedDB & check Gemini/Firebase status
  useEffect(() => {
    setFirebaseEnabled(isFirebaseConfigured());

    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setGeminiReady(Boolean(d.geminiConfigured)))
      .catch(() => setGeminiReady(false));

    loadWorkspaceLocal()
      .then(async (saved) => {
        if (saved) {
          setClassroom(saved.classroom);
          setAssessment(saved.assessment);
          setScannedPages(saved.scannedPages ?? []);
          setSubmissions(saved.submissions ?? []);
          setMemos(saved.memos ?? []);
          setRecordDrafts(saved.recordDrafts ?? []);

          const localRoster = await loadLocalRosterOnly(saved.classroom.id);
          if (localRoster) {
            setRosterMap(localRoster);
          } else if (saved.classroom.rosterVault) {
            // Encrypted vault exists, wait for PIN unlock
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

  // Auto-save anonymized workspace state locally in IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    void saveWorkspaceLocal({
      classroom,
      assessment,
      scannedPages,
      submissions,
      memos,
      recordDrafts,
      updatedAt: new Date().toISOString(),
    });
  }, [hydrated, classroom, assessment, scannedPages, submissions, memos, recordDrafts]);

  // Save plaintext roster ONLY in local IndexedDB (never Firestore)
  useEffect(() => {
    if (!hydrated || !rosterMap) return;
    void saveLocalRosterOnly(classroom.id, rosterMap);
  }, [hydrated, classroom.id, rosterMap]);

  async function handleCloudSync() {
    if (!user) {
      setSyncMsg("Firebase 동기화를 위해 먼저 Google 로그인을 진행해 주세요.");
      return;
    }
    setSyncMsg("Zero-Knowledge 익명 데이터 및 암호화 금고 동기화 중...");
    try {
      await syncClassroomToFirestore(user.uid, classroom);
      await syncAssessmentAndSubmissionsToFirestore(user.uid, assessment, submissions);
      const byteCounts = Object.fromEntries(
        recordDrafts.map((d) => [d.id, calculateNeisBytes(d.draftContent)])
      );
      await syncRecordDraftsToFirestore(user.uid, recordDrafts, byteCounts);
      setSyncMsg("Firebase(Firestore · Storage) 동기화 완료! (학생 실명은 평문 전송되지 않았습니다.)");
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : "Firebase 동기화 실패");
    }
  }

  async function handleResetDemo() {
    await clearLocalWorkspace();
    const fresh = createDemoWorkspace();
    setClassroom(fresh.classroom);
    setRosterMap(fresh.rosterMap);
    setAssessment(fresh.assessment);
    setMemos(fresh.memos);
    setScannedPages([]);
    setSubmissions([]);
    setRecordDrafts([]);
    setStep(1);
    setSyncMsg("로컬 데모 데이터를 초기 상태로 복원했습니다.");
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
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                All-in-One <span className="font-medium text-slate-400">|</span>{" "}
                <span className="text-blue-700">수행평가 채점 · 학생부 스튜디오</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                {classroom.grade} {classroom.className} · {classroom.subject} ({classroom.studentSlots.length}명)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Gemini Status Badge */}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                geminiReady
                  ? "bg-indigo-50 text-indigo-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <Sparkles className="h-3 w-3" />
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
              {rosterMap ? <ShieldCheck className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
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
                    <Cloud className="h-3.5 w-3.5" />
                    클라우드 동기화
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOutTeacher()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    로그아웃
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInTeacherWithGoogle()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Google 로그인
                </button>
              )
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <CloudOff className="h-3 w-3" />
                로컬 IndexedDB 모드
              </span>
            )}

            <button
              type="button"
              onClick={handleResetDemo}
              title="데모 초기화"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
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
                    <Icon className="h-3.5 w-3.5" />
                    {item.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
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
            onUpdateClassroom={(nextCls, nextRoster) => {
              setClassroom(nextCls);
              if (nextRoster) setRosterMap(nextRoster);
            }}
            onAddMemo={(m) => setMemos((prev) => [m, ...prev])}
            onDeleteMemo={(id) => setMemos((prev) => prev.filter((m) => m.id !== id))}
            onOpenVaultDialog={() => setVaultOpen(true)}
            onNext={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <StepRubricBuilder
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={assessment}
            onUpdateAssessment={setAssessment}
            onNext={() => setStep(3)}
          />
        )}

        {step === 3 && (
          <StepLocalScanSplit
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={assessment}
            scannedPages={scannedPages}
            onUpdateAssessment={setAssessment}
            onUpdateScannedPages={setScannedPages}
            onConfirmSubmissions={(nextSubs) => {
              setSubmissions(nextSubs);
              setAssessment((prev) => ({ ...prev, status: "calibrating" }));
              setStep(4);
            }}
          />
        )}

        {step === 4 && (
          <StepCalibrationGrade
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={assessment}
            submissions={submissions}
            onUpdateSubmissions={setSubmissions}
            onNext={() => setStep(5)}
          />
        )}

        {step === 5 && (
          <StepFeedbackRecords
            classroom={classroom}
            rosterMap={rosterMap}
            assessment={assessment}
            submissions={submissions}
            memos={memos}
            recordDrafts={recordDrafts}
            onUpdateSubmissions={setSubmissions}
            onUpdateRecordDrafts={setRecordDrafts}
          />
        )}
      </main>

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
    </div>
  );
}

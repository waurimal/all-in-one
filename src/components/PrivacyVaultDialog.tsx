"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, ShieldCheck, Unlock, X } from "lucide-react";
import type { EncryptedRosterVault, PrivacyMode, RosterPlaintextMap } from "@/types/domain";
import { decryptRosterVault, encryptRosterVault } from "@/lib/crypto/rosterVault";

interface PrivacyVaultDialogProps {
  open: boolean;
  onClose: () => void;
  privacyMode: PrivacyMode;
  vault?: EncryptedRosterVault;
  rosterMap: RosterPlaintextMap | null;
  onEncrypted: (vault: EncryptedRosterVault) => void;
  onDecrypted: (rosterMap: RosterPlaintextMap) => void;
  onChangeMode: (mode: PrivacyMode) => void;
}

export default function PrivacyVaultDialog({
  open,
  onClose,
  privacyMode,
  vault,
  rosterMap,
  onEncrypted,
  onDecrypted,
  onChangeMode,
}: PrivacyVaultDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isLocked = Boolean(vault && !rosterMap);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (pin.trim().length < 4) {
      setError("보안 PIN은 최소 4자 이상 입력해 주세요.");
      return;
    }

    setBusy(true);
    try {
      if (isLocked && vault) {
        const decrypted = await decryptRosterVault(vault, pin);
        onDecrypted(decrypted);
        setStatusMsg("로컬 복호화 완료! 학생 실명이 브라우저 메모리에 복원되었습니다.");
        setPin("");
        setTimeout(onClose, 500);
      } else if (rosterMap) {
        const encrypted = await encryptRosterVault(rosterMap, pin);
        onEncrypted(encrypted);
        setStatusMsg("AES-256-GCM 암호화 완료! 서버에는 암호문만 저장됩니다.");
        setPin("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "암호화/복호화 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="vault-dialog-title"
      onClose={onClose}
      className="rounded-2xl shadow-2xl"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              {isLocked ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </span>
            <div>
              <h1 id="vault-dialog-title" className="text-lg font-bold text-slate-900">
                Zero-Knowledge 명렬표 보안 금고
              </h1>
              <p className="text-xs text-slate-500">
                Web Crypto API (PBKDF2 + AES-256-GCM) 브라우저 로컬 암호화
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="보안 금고 닫기"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <fieldset className="mt-4 space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            개인정보 보관 방식
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                privacyMode === "e2ee"
                  ? "border-blue-500 bg-blue-50/60"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="privacyMode"
                value="e2ee"
                checked={privacyMode === "e2ee"}
                onChange={() => onChangeMode("e2ee")}
                className="mt-1 accent-blue-600"
              />
              <span>
                <strong className="block font-semibold text-slate-900">클라우드 E2EE 동기화</strong>
                <span className="text-xs text-slate-600">
                  명렬표를 로컬 암호화해 동기화 (교무실·집 PC 연동)
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                privacyMode === "local_only"
                  ? "border-emerald-500 bg-emerald-50/60"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="privacyMode"
                value="local_only"
                checked={privacyMode === "local_only"}
                onChange={() => onChangeMode("local_only")}
                className="mt-1 accent-emerald-600"
              />
              <span>
                <strong className="block font-semibold text-slate-900">완전 로컬 모드 (Zero-PII)</strong>
                <span className="text-xs text-slate-600">
                  암호문조차 서버 미저장, 브라우저 IndexedDB에만 보관
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        {privacyMode === "e2ee" ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <div>
              <label htmlFor="vault-pin-input" className="block text-sm font-medium text-slate-700">
                {isLocked ? "명렬표 복호화 보안 PIN 입력" : "명렬표 암호화 보안 PIN 설정 (4자 이상)"}
              </label>
              <input
                id="vault-pin-input"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="예: 2026"
                required
                minLength={4}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base tracking-widest"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                ※ 보안 PIN은 서버로 전송되지 않습니다. PIN을 잊어도 채점·세특 데이터는 번호순으로 안전하게 유지되며 명렬표를 다시 붙여넣어 복구할 수 있습니다.
              </p>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
            {statusMsg && (
              <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {statusMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                닫기
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {busy ? "처리 중..." : isLocked ? "로컬 복호화" : "로컬 AES-256 암호화"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
            <p className="font-semibold">완전 로컬 모드 활성화됨</p>
            <p className="mt-1 leading-relaxed">
              학생 실명은 현재 브라우저의 IndexedDB에만 저장됩니다. Firestore와 Gemini에는 익명 부호(STU_01~)와 번호만 전달됩니다.
            </p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                확인
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

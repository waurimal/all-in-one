import type { EncryptedRosterVault, RosterPlaintextMap, StudentSlot } from "@/types/domain";

const PBKDF2_ITERATIONS = 210_000;

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error("Web Crypto API is not available in this environment.");
}

function getRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(pin: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts the plaintext student roster (slotId <-> real name) locally using AES-256-GCM.
 * The teacher's PIN never leaves the browser.
 */
export async function encryptRosterVault(
  roster: RosterPlaintextMap,
  pin: string
): Promise<EncryptedRosterVault> {
  if (pin.trim().length < 4) {
    throw new Error("보안 PIN은 최소 4자 이상 입력해야 합니다.");
  }
  const subtle = getSubtleCrypto();
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const key = await deriveAesKey(pin, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(roster));
  const encrypted = await subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plaintext);

  return {
    version: 1,
    algorithm: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(encrypted)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Decrypts a synced EncryptedRosterVault locally in the teacher's browser.
 */
export async function decryptRosterVault(
  vault: EncryptedRosterVault,
  pin: string
): Promise<RosterPlaintextMap> {
  const subtle = getSubtleCrypto();
  const salt = base64ToBytes(vault.saltBase64);
  const iv = base64ToBytes(vault.ivBase64);
  const ciphertext = base64ToBytes(vault.ciphertextBase64);
  const key = await deriveAesKey(pin, salt, vault.iterations);

  try {
    const decrypted = await subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const json = new TextDecoder().decode(decrypted);
    return JSON.parse(json) as RosterPlaintextMap;
  } catch {
    throw new Error("보안 PIN이 일치하지 않거나 암호화 데이터가 손상되었습니다.");
  }
}

export function formatSlotId(slotNumber: number): string {
  return `STU_${String(slotNumber).padStart(2, "0")}`;
}

export function formatAnonymousLabel(slotNumber: number): string {
  return `학생_${String(slotNumber).padStart(2, "0")}`;
}

/**
 * Parses teacher-pasted roster text (Excel/CSV/newline separated: "1\t김민준" or "1, 김민준" or "김민준")
 * into anonymized StudentSlots (cloud-safe) and a local RosterPlaintextMap (browser-only).
 */
export function parseRosterInput(rawText: string): {
  slots: StudentSlot[];
  rosterMap: RosterPlaintextMap;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const slots: StudentSlot[] = [];
  const rosterMap: RosterPlaintextMap = {};
  let nextAutoNumber = 1;

  for (const line of lines) {
    // Support formats: "1\t김민준", "1, 김민준", "1. 김민준", "1 김민준", or just "김민준"
    const match = line.match(/^(\d{1,2})[\t,.\s]+(.+)$/);
    let slotNumber: number;
    let name: string;

    if (match) {
      slotNumber = Number.parseInt(match[1], 10);
      name = match[2].trim();
    } else {
      slotNumber = nextAutoNumber;
      name = line;
    }

    if (!name || slotNumber < 1 || slotNumber > 60) {
      continue;
    }

    nextAutoNumber = Math.max(nextAutoNumber + 1, slotNumber + 1);
    const studentSlotId = formatSlotId(slotNumber);

    if (!rosterMap[studentSlotId]) {
      slots.push({
        studentSlotId,
        slotNumber,
        anonymousLabel: formatAnonymousLabel(slotNumber),
        active: true,
      });
    }
    rosterMap[studentSlotId] = { slotNumber, name };
  }

  slots.sort((a, b) => a.slotNumber - b.slotNumber);
  return { slots, rosterMap };
}

/**
 * Replaces anonymous tokens ("학생_01", "STU_01") with student real names locally when needed,
 * or strips real names back into anonymous labels before calling external AI.
 */
export function pseudonymizeText(text: string, rosterMap: RosterPlaintextMap): string {
  let result = text;
  const entries = Object.entries(rosterMap).sort((a, b) => b[1].name.length - a[1].name.length);
  for (const [slotId, info] of entries) {
    if (!info.name) continue;
    const escaped = info.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(escaped, "g"), formatAnonymousLabel(info.slotNumber));
    void slotId;
  }
  return result;
}

export function resolveDisplayName(
  slot: StudentSlot,
  rosterMap: RosterPlaintextMap | null
): string {
  const entry = rosterMap?.[slot.studentSlotId];
  if (entry?.name) {
    return `${slot.slotNumber}번 ${entry.name}`;
  }
  return `${slot.slotNumber}번 (${slot.anonymousLabel})`;
}

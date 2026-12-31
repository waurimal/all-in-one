import type { EncryptedRosterVault, RosterPlaintextMap, StudentSlot } from "@/types/domain";

const PBKDF2_ITERATIONS = 210_000;

export const MULTI_CLASS_LABEL = "여러 반 통합";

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

/**
 * Normalizes Korean class labels: "3" / "03반" / "3반" -> "3반".
 * Returns undefined for empty or aggregate labels like "여러 반 통합".
 */
export function normalizeClassName(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === MULTI_CLASS_LABEL || trimmed.includes("통합")) {
    return undefined;
  }
  const numMatch = trimmed.match(/^0*(\d{1,2})\s*반?$/);
  if (numMatch) {
    const n = Number.parseInt(numMatch[1], 10);
    if (n >= 1 && n <= 30) {
      return `${n}반`;
    }
  }
  return trimmed.endsWith("반") ? trimmed : `${trimmed}반`;
}

export function extractClassNumber(className?: string): number | null {
  if (!className) return null;
  const m = className.match(/(\d{1,2})/);
  return m ? Number.parseInt(m[1], 10) : null;
}

export function compareClassNames(a?: string, b?: string): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const na = extractClassNumber(a);
  const nb = extractClassNumber(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  return a.localeCompare(b, "ko");
}

export function getUniqueClassesFromSlots(slots: StudentSlot[]): string[] {
  const set = new Set<string>();
  for (const s of slots) {
    const norm = normalizeClassName(s.className);
    if (norm) set.add(norm);
  }
  return Array.from(set).sort(compareClassNames);
}

/**
 * Generates a unique, Zero-PII student slot ID safe for Firestore paths and QR payloads.
 * - With className ("3반", 1) -> "C03_STU_01" (globally unique across multiple classes!)
 * - Without className (1)     -> "STU_01" (backwards-compatible)
 */
export function formatSlotId(slotNumber: number, className?: string): string {
  const numPart = String(slotNumber).padStart(2, "0");
  const norm = normalizeClassName(className);
  if (!norm) {
    return `STU_${numPart}`;
  }
  const clsNum = extractClassNumber(norm);
  if (clsNum !== null) {
    return `C${String(clsNum).padStart(2, "0")}_STU_${numPart}`;
  }
  const safeCode = norm
    .replace(/반$/, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  return `C${safeCode || "X"}_STU_${numPart}`;
}

export function formatAnonymousLabel(slotNumber: number, className?: string): string {
  const numPart = String(slotNumber).padStart(2, "0");
  const norm = normalizeClassName(className);
  if (!norm) {
    return `학생_${numPart}`;
  }
  return `${norm}_학생_${numPart}`;
}

/**
 * Extracts (className, slotNumber) from 4- or 5-digit Korean student IDs:
 * - "20305" (2학년 03반 05번) -> { className: "3반", slotNumber: 5 }
 * - "2305"  (2학년 3반 05번)  -> { className: "3반", slotNumber: 5 }
 */
export function parseKoreanStudentIdCode(rawNum: number): {
  className: string;
  slotNumber: number;
} | null {
  if (!Number.isInteger(rawNum) || rawNum < 1101 || rawNum > 69960) {
    return null;
  }
  const slotNumber = rawNum % 100;
  if (slotNumber < 1 || slotNumber > 60) return null;
  const withoutSlot = Math.floor(rawNum / 100);
  // 5-digit: GCCNN -> withoutSlot is GCC (e.g. 203 -> class 3); 4-digit: GCNN -> withoutSlot is GC (e.g. 23 -> class 3)
  const clsNum = rawNum >= 10000 ? withoutSlot % 100 : withoutSlot % 10;
  if (clsNum < 1 || clsNum > 30) return null;
  return {
    className: `${clsNum}반`,
    slotNumber,
  };
}

/**
 * Parses teacher-pasted roster text into anonymized StudentSlots (cloud-safe) and a local
 * RosterPlaintextMap (browser-only). Supports both single-class and multi-class lines:
 * - "1반\t1\t김민준" / "1반, 1, 김민준" / "2학년 3반 5번 김민준"
 * - "3-1\t김민준" (반-번호)
 * - "20301\t김민준" (5자리 학번 -> 3반 1번)
 * - "1\t김민준" / "1, 김민준" / "1. 김민준" / "김민준"
 */
export function parseRosterInput(
  rawText: string,
  options?: { defaultClassName?: string }
): {
  slots: StudentSlot[];
  rosterMap: RosterPlaintextMap;
  detectedClasses: string[];
} {
  const defaultClass = normalizeClassName(options?.defaultClassName);
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const slots: StudentSlot[] = [];
  const rosterMap: RosterPlaintextMap = {};
  const nextAutoNumberByClass = new Map<string, number>();

  for (const line of lines) {
    let className: string | undefined = defaultClass;
    let slotNumber: number | null = null;
    let name = "";

    // 1) "2학년 3반 5번 김민준" or "3반\t5\t김민준" or "3반, 5, 김민준"
    const classNumNameMatch = line.match(
      /^(?:\d+학년[\t,\s]+)?(\d{1,2})\s*반[\t,.\s]+(\d{1,2})\s*번?[\t,.\s]+(.+)$/
    );
    // 2) "3-5\t김민준" (반-번호)
    const dashPairMatch = !classNumNameMatch
      ? line.match(/^(\d{1,2})-(\d{1,2})[\t,.\s]+(.+)$/)
      : null;
    // 3) 4~5 digit student ID "20305\t김민준"
    const studentIdMatch =
      !classNumNameMatch && !dashPairMatch
        ? line.match(/^(\d{4,5})[\t,.\s]+(.+)$/)
        : null;
    // 4) Standard single-class "1\t김민준", "1, 김민준", "1. 김민준", "1번 김민준"
    const numNameMatch =
      !classNumNameMatch && !dashPairMatch && !studentIdMatch
        ? line.match(/^(\d{1,2})\s*번?[\t,.\s]+(.+)$/)
        : null;

    if (classNumNameMatch) {
      className = normalizeClassName(classNumNameMatch[1]);
      slotNumber = Number.parseInt(classNumNameMatch[2], 10);
      name = classNumNameMatch[3].trim();
    } else if (dashPairMatch) {
      className = normalizeClassName(dashPairMatch[1]);
      slotNumber = Number.parseInt(dashPairMatch[2], 10);
      name = dashPairMatch[3].trim();
    } else if (studentIdMatch) {
      const parsedId = parseKoreanStudentIdCode(Number.parseInt(studentIdMatch[1], 10));
      if (parsedId) {
        className = parsedId.className;
        slotNumber = parsedId.slotNumber;
        name = studentIdMatch[2].trim();
      }
    } else if (numNameMatch) {
      slotNumber = Number.parseInt(numNameMatch[1], 10);
      name = numNameMatch[2].trim();
    } else {
      const clsKey = className ?? "__default__";
      slotNumber = nextAutoNumberByClass.get(clsKey) ?? 1;
      name = line;
    }

    if (!name || slotNumber === null || slotNumber < 1 || slotNumber > 60) {
      continue;
    }

    const clsKey = className ?? "__default__";
    nextAutoNumberByClass.set(
      clsKey,
      Math.max((nextAutoNumberByClass.get(clsKey) ?? 1) + 1, slotNumber + 1)
    );

    const studentSlotId = formatSlotId(slotNumber, className);
    const anonymousLabel = formatAnonymousLabel(slotNumber, className);

    if (!rosterMap[studentSlotId]) {
      slots.push({
        studentSlotId,
        ...(className ? { className } : {}),
        slotNumber,
        anonymousLabel,
        active: true,
      });
    }
    rosterMap[studentSlotId] = {
      ...(className ? { className } : {}),
      slotNumber,
      name,
    };
  }

  slots.sort((a, b) => {
    const clsCmp = compareClassNames(a.className, b.className);
    if (clsCmp !== 0) return clsCmp;
    return a.slotNumber - b.slotNumber;
  });

  return {
    slots,
    rosterMap,
    detectedClasses: getUniqueClassesFromSlots(slots),
  };
}

/**
 * Strips accidental student real names back into class-aware anonymous labels before calling external AI.
 */
export function pseudonymizeText(text: string, rosterMap: RosterPlaintextMap): string {
  let result = text;
  const entries = Object.entries(rosterMap).sort((a, b) => b[1].name.length - a[1].name.length);
  for (const [slotId, info] of entries) {
    if (!info.name) continue;
    const escaped = info.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(
      new RegExp(escaped, "g"),
      formatAnonymousLabel(info.slotNumber, info.className)
    );
    void slotId;
  }
  return result;
}

export function resolveDisplayName(
  slot: StudentSlot,
  rosterMap: RosterPlaintextMap | null
): string {
  const entry = rosterMap?.[slot.studentSlotId];
  const classPrefix = slot.className ? `${slot.className} ` : "";
  if (entry?.name) {
    return `${classPrefix}${slot.slotNumber}번 ${entry.name}`;
  }
  return `${classPrefix}${slot.slotNumber}번 (${slot.anonymousLabel})`;
}

import { describe, expect, it } from "vitest";
import {
  decryptRosterVault,
  encryptRosterVault,
  parseRosterInput,
  pseudonymizeText,
} from "./rosterVault";

describe("rosterVault (Zero-Knowledge E2EE + Pseudonymization)", () => {
  it("parses Excel/tab/newline student lists into anonymized slots and local map", () => {
    const raw = `1\t김민준\n2, 이서연\n3. 박도윤\n최지우`;
    const { slots, rosterMap } = parseRosterInput(raw);

    expect(slots).toHaveLength(4);
    expect(slots[0]).toEqual({
      studentSlotId: "STU_01",
      slotNumber: 1,
      anonymousLabel: "학생_01",
      active: true,
    });
    expect(rosterMap.STU_01.name).toBe("김민준");
    expect(rosterMap.STU_04.name).toBe("최지우");
  });

  it("encrypts and decrypts roster locally with AES-256-GCM and rejects wrong PIN", async () => {
    const { rosterMap } = parseRosterInput("1\t김민준\n2\t이서연");
    const vault = await encryptRosterVault(rosterMap, "2026");

    expect(vault.ciphertextBase64).not.toContain("김민준");
    expect(vault.algorithm).toBe("AES-GCM");

    const decrypted = await decryptRosterVault(vault, "2026");
    expect(decrypted).toEqual(rosterMap);

    await expect(decryptRosterVault(vault, "9999")).rejects.toThrow();
  });

  it("pseudonymizes accidental student names in teacher notes before AI calls", () => {
    const { rosterMap } = parseRosterInput("1\t김민준\n2\t이서연");
    const safe = pseudonymizeText("김민준 학생이 이서연과 함께 발표함.", rosterMap);
    expect(safe).toBe("학생_01 학생이 학생_02과 함께 발표함.");
  });
});

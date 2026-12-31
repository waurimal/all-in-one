import { describe, expect, it } from "vitest";
import {
  decryptRosterVault,
  encryptRosterVault,
  parseRosterInput,
  pseudonymizeText,
  resolveDisplayName,
} from "./rosterVault";

describe("rosterVault (Zero-Knowledge E2EE + Multi-Class Pseudonymization)", () => {
  it("parses Excel/tab/newline single-class student lists into anonymized slots and local map", () => {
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

  it("maps multiple classes cleanly without slot number collisions", () => {
    const raw = [
      "1반\t1\t김민준",
      "2반\t1\t박도윤",
      "20305\t이서연",
      "1-2\t최지우",
    ].join("\n");

    const { slots, rosterMap, detectedClasses } = parseRosterInput(raw);
    expect(detectedClasses).toEqual(["1반", "2반", "3반"]);
    expect(slots).toHaveLength(4);
    expect(slots.map((s) => s.studentSlotId)).toEqual([
      "C01_STU_01",
      "C01_STU_02",
      "C02_STU_01",
      "C03_STU_05",
    ]);
    expect(resolveDisplayName(slots[0], rosterMap)).toBe("1반 1번 김민준");
    expect(resolveDisplayName(slots[2], rosterMap)).toBe("2반 1번 박도윤");
    expect(pseudonymizeText("김민준과 박도윤이 발표함.", rosterMap)).toBe(
      "1반_학생_01과 2반_학생_01이 발표함."
    );
  });

  it("encrypts and decrypts roster locally with AES-256-GCM and rejects wrong PIN", async () => {
    const { rosterMap } = parseRosterInput("1반\t1\t김민준\n2반\t1\t이서연");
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

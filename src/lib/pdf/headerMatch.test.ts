import { describe, expect, it } from "vitest";
import { parseRosterInput } from "@/lib/crypto/rosterVault";
import { resolveHeaderMatchLocally } from "./localScanEngine";
import { decodeQrPayload, encodeQrPayload } from "./qrSheetGenerator";
import { normalizeWorkspaceSnapshot, type WorkspaceSnapshot } from "@/lib/storage/localStore";
import { createDemoWorkspace } from "@/lib/seed/demoData";

describe("Multi-Class QR v2, Local Header-Crop Matching & Snapshot Migration", () => {
  it("encodes and decodes both v2 (class-aware) and legacy v1 QR payloads", () => {
    const v2Raw = encodeQrPayload({
      assessmentId: "asm_1",
      className: "3반",
      slotNumber: 5,
      pageIndex: 1,
    });
    expect(v2Raw).toBe("AIO|v2|asm_1|3반|5|1");
    expect(decodeQrPayload(v2Raw)).toEqual({
      assessmentId: "asm_1",
      className: "3반",
      slotNumber: 5,
      pageIndex: 1,
    });

    const v1Decoded = decodeQrPayload("AIO|v1|asm_1|5|1");
    expect(v1Decoded).toEqual({
      assessmentId: "asm_1",
      slotNumber: 5,
      pageIndex: 1,
    });
  });

  it("matches multi-class students accurately by (className + slotNumber) without cross-class collisions", () => {
    const { slots, rosterMap } = parseRosterInput(
      "1반\t1\t김민준\n2반\t1\t박도윤\n2반\t2\t이서연"
    );

    const exactClassSlot = resolveHeaderMatchLocally({
      detectedClassName: "2반",
      detectedSlotNumber: 1,
      extractedHeaderText: "2학년 2반 1번",
      slots,
      rosterMap,
    });
    expect(exactClassSlot).toEqual({
      matchedSlotId: "C02_STU_01",
      matchedClassName: "2반",
      matchedSlotNumber: 1,
      matchedBy: "class_and_slot",
    });

    // When two classes both have #1 and detectedClassName is missing, falls back to local name match safely
    const ambiguousNumResolvedByName = resolveHeaderMatchLocally({
      detectedClassName: null,
      detectedSlotNumber: 1,
      extractedHeaderText: "1번 박 도 윤",
      slots,
      rosterMap,
    });
    expect(ambiguousNumResolvedByName.matchedSlotId).toBe("C02_STU_01");
    expect(ambiguousNumResolvedByName.matchedBy).toBe("local_name");

    // Unambiguous number (only 2반 has #2) still matches cleanly
    const uniqueNum = resolveHeaderMatchLocally({
      detectedClassName: null,
      detectedSlotNumber: 2,
      extractedHeaderText: "2번",
      slots,
      rosterMap,
    });
    expect(uniqueNum.matchedSlotId).toBe("C02_STU_02");
    expect(uniqueNum.matchedBy).toBe("slot_number");
  });

  it("transparently migrates legacy v1 single-assessment snapshots to v2 multi-assessment format", () => {
    const demo = createDemoWorkspace();
    const legacySnapshot = {
      classroom: demo.classroom,
      assessment: demo.assessment,
      scannedPages: [],
      submissions: [],
      memos: demo.memos,
      recordDrafts: [],
      updatedAt: new Date().toISOString(),
    } as unknown as WorkspaceSnapshot;

    const migrated = normalizeWorkspaceSnapshot(legacySnapshot);
    expect(migrated.version).toBe(2);
    expect(migrated.assessments).toHaveLength(1);
    expect(migrated.activeAssessmentId).toBe(demo.assessment.id);
    expect(migrated.submissionsByAssessment[demo.assessment.id]).toEqual([]);
  });
});

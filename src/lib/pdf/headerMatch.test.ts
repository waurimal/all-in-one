import { describe, expect, it } from "vitest";
import { parseRosterInput } from "@/lib/crypto/rosterVault";
import { resolveHeaderMatchLocally } from "./localScanEngine";
import { normalizeWorkspaceSnapshot, type WorkspaceSnapshot } from "@/lib/storage/localStore";
import { createDemoWorkspace } from "@/lib/seed/demoData";

describe("Local Header-Crop Matching & Multi-Assessment Snapshot Migration", () => {
  it("matches by slot number first and falls back to local decrypted roster name without sending PII", () => {
    const { slots, rosterMap } = parseRosterInput("1\t김민준\n2\t이서연\n3\t박도윤");

    const byNumber = resolveHeaderMatchLocally({
      detectedSlotNumber: 3,
      extractedHeaderText: "2학년 3반 3번",
      slots,
      rosterMap,
    });
    expect(byNumber).toEqual({
      matchedSlotId: "STU_03",
      matchedSlotNumber: 3,
      matchedBy: "slot_number",
    });

    const byLocalName = resolveHeaderMatchLocally({
      detectedSlotNumber: null,
      extractedHeaderText: "2학년 3반 이 서 연",
      slots,
      rosterMap,
    });
    expect(byLocalName).toEqual({
      matchedSlotId: "STU_02",
      matchedSlotNumber: 2,
      matchedBy: "local_name",
    });

    const unmatched = resolveHeaderMatchLocally({
      detectedSlotNumber: null,
      extractedHeaderText: "판독불가",
      slots,
      rosterMap,
    });
    expect(unmatched.matchedBy).toBe("unmatched");
    expect(unmatched.matchedSlotId).toBeNull();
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

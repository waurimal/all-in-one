import { openDB, type IDBPDatabase } from "idb";
import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  ScannedPage,
  StudentRecordDraft,
  Submission,
  TeacherMemo,
} from "@/types/domain";

const DB_NAME = "all-in-one-teacher-studio";
const DB_VERSION = 1;

export interface WorkspaceSnapshot {
  version?: 2;
  classroom: Classroom;
  /** Primary list of all assessments in this classroom */
  assessments: Assessment[];
  activeAssessmentId: string;
  scannedPagesByAssessment: Record<string, ScannedPage[]>;
  submissionsByAssessment: Record<string, Submission[]>;
  memos: TeacherMemo[];
  recordDrafts: StudentRecordDraft[];
  updatedAt: string;
  /** Legacy v1 fields retained optionally for transparent migration */
  assessment?: Assessment;
  scannedPages?: ScannedPage[];
  submissions?: Submission[];
}

interface StudioDBSchema {
  workspace: {
    key: string;
    value: WorkspaceSnapshot;
  };
  localRoster: {
    key: string; // classroomId
    value: {
      classroomId: string;
      rosterMap: RosterPlaintextMap;
      updatedAt: string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<StudioDBSchema>> | null = null;

function getDb() {
  if (typeof window === "undefined") {
    return null;
  }
  if (!dbPromise) {
    dbPromise = openDB<StudioDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workspace")) {
          db.createObjectStore("workspace");
        }
        if (!db.objectStoreNames.contains("localRoster")) {
          db.createObjectStore("localRoster");
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Normalizes legacy v1 single-assessment snapshots into v2 multi-assessment snapshots seamlessly.
 */
export function normalizeWorkspaceSnapshot(raw: WorkspaceSnapshot): WorkspaceSnapshot {
  if (raw.assessments && raw.assessments.length > 0 && raw.activeAssessmentId) {
    return {
      ...raw,
      version: 2,
      scannedPagesByAssessment: raw.scannedPagesByAssessment ?? {},
      submissionsByAssessment: raw.submissionsByAssessment ?? {},
      memos: raw.memos ?? [],
      recordDrafts: raw.recordDrafts ?? [],
    };
  }

  if (raw.assessment) {
    const legacyId = raw.assessment.id;
    return {
      version: 2,
      classroom: raw.classroom,
      assessments: [raw.assessment],
      activeAssessmentId: legacyId,
      scannedPagesByAssessment: { [legacyId]: raw.scannedPages ?? [] },
      submissionsByAssessment: { [legacyId]: raw.submissions ?? [] },
      memos: raw.memos ?? [],
      recordDrafts: raw.recordDrafts ?? [],
      updatedAt: raw.updatedAt,
    };
  }

  return raw;
}

export async function saveWorkspaceLocal(snapshot: WorkspaceSnapshot): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put("workspace", { ...snapshot, version: 2 }, "current");
}

export async function loadWorkspaceLocal(): Promise<WorkspaceSnapshot | null> {
  const db = await getDb();
  if (!db) return null;
  const saved = await db.get("workspace", "current");
  return saved ? normalizeWorkspaceSnapshot(saved) : null;
}

export async function saveLocalRosterOnly(
  classroomId: string,
  rosterMap: RosterPlaintextMap
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put(
    "localRoster",
    { classroomId, rosterMap, updatedAt: new Date().toISOString() },
    classroomId
  );
}

export async function loadLocalRosterOnly(
  classroomId: string
): Promise<RosterPlaintextMap | null> {
  const db = await getDb();
  if (!db) return null;
  const record = await db.get("localRoster", classroomId);
  return record?.rosterMap ?? null;
}

export async function clearLocalWorkspace(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.clear("workspace");
  await db.clear("localRoster");
}

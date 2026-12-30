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
  classroom: Classroom;
  assessment: Assessment;
  scannedPages: ScannedPage[];
  submissions: Submission[];
  memos: TeacherMemo[];
  recordDrafts: StudentRecordDraft[];
  updatedAt: string;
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

export async function saveWorkspaceLocal(snapshot: WorkspaceSnapshot): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put("workspace", snapshot, "current");
}

export async function loadWorkspaceLocal(): Promise<WorkspaceSnapshot | null> {
  const db = await getDb();
  if (!db) return null;
  return (await db.get("workspace", "current")) ?? null;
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

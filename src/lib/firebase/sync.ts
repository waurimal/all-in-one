import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import type { Assessment, Classroom, StudentRecordDraft, Submission } from "@/types/domain";
import { getFirebaseDb, getFirebaseStorage } from "./client";

/**
 * Syncs ONLY Zero-Knowledge classroom metadata + optional AES-256-GCM encrypted roster vault.
 * Plaintext student names are NEVER passed to this function.
 */
export async function syncClassroomToFirestore(
  teacherId: string,
  classroom: Classroom
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;

  const classroomRef = doc(db, "teachers", teacherId, "classrooms", classroom.id);
  const payload: Record<string, unknown> = {
    teacherId,
    year: classroom.year,
    semester: classroom.semester,
    schoolLevel: classroom.schoolLevel,
    grade: classroom.grade,
    className: classroom.className,
    subject: classroom.subject,
    studentCount: classroom.studentSlots.length,
    updatedAt: serverTimestamp(),
  };

  // Only include encrypted vault in E2EE mode; omit completely in local_only mode
  if (classroom.privacyMode === "e2ee" && classroom.rosterVault) {
    payload.rosterVault = {
      mode: "e2ee",
      salt: classroom.rosterVault.saltBase64,
      iv: classroom.rosterVault.ivBase64,
      ciphertext: classroom.rosterVault.ciphertextBase64,
    };
  }

  await setDoc(classroomRef, payload, { merge: true });

  // Sync anonymized student slots (no plaintext names)
  await Promise.all(
    classroom.studentSlots.map((slot) =>
      setDoc(
        doc(db, "teachers", teacherId, "classrooms", classroom.id, "studentSlots", slot.studentSlotId),
        {
          teacherId,
          classroomId: classroom.id,
          slotNumber: slot.slotNumber,
          anonymousLabel: slot.anonymousLabel,
          active: slot.active,
        },
        { merge: true }
      )
    )
  );

  return true;
}

/**
 * Uploads ONLY locally PII-masked lightweight images to Firebase Storage
 * and persists anonymized submission & grading results to Firestore.
 */
export async function syncAssessmentAndSubmissionsToFirestore(
  teacherId: string,
  assessment: Assessment,
  submissions: Submission[]
): Promise<boolean> {
  const db = getFirebaseDb();
  const storage = getFirebaseStorage();
  if (!db) return false;

  await setDoc(
    doc(db, "teachers", teacherId, "classrooms", assessment.classroomId, "assessments", assessment.id),
    {
      teacherId,
      classroomId: assessment.classroomId,
      title: assessment.title,
      achievementStandardCode: assessment.achievementStandardCode,
      achievementStandardText: assessment.achievementStandardText,
      promptQuestion: assessment.promptQuestion,
      scaleType: assessment.scaleType,
      splitMode: assessment.splitMode,
      status: assessment.status,
      rubric: assessment.rubric,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  for (const sub of submissions) {
    const uploadedPages: Array<{ pageOrder: number; storagePath: string; downloadUrl?: string }> = [];

    if (storage) {
      for (const page of sub.pages) {
        const storagePath = `teachers/${teacherId}/classrooms/${assessment.classroomId}/assessments/${assessment.id}/submissions/${sub.studentSlotId}/page_${page.pageOrderForStudent}.jpg`;
        const storageRef = ref(storage, storagePath);
        await uploadString(storageRef, page.maskedDataUrl, "data_url", {
          contentType: "image/jpeg",
        });
        const downloadUrl = await getDownloadURL(storageRef);
        uploadedPages.push({
          pageOrder: page.pageOrderForStudent,
          storagePath,
          downloadUrl,
        });
      }
    }

    await setDoc(
      doc(
        db,
        "teachers",
        teacherId,
        "classrooms",
        assessment.classroomId,
        "assessments",
        assessment.id,
        "submissions",
        sub.id
      ),
      {
        teacherId,
        classroomId: assessment.classroomId,
        assessmentId: assessment.id,
        studentSlotId: sub.studentSlotId,
        slotNumber: sub.slotNumber,
        isCalibrationSample: sub.isCalibrationSample,
        splitVerified: sub.splitVerified,
        pages: uploadedPages,
        ...(sub.grading ? { grading: sub.grading } : {}),
        ...(sub.feedback ? { feedback: sub.feedback } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  return true;
}

export async function syncRecordDraftsToFirestore(
  teacherId: string,
  drafts: StudentRecordDraft[],
  byteCounts: Record<string, number>
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;

  await Promise.all(
    drafts.map((draft) =>
      setDoc(
        doc(
          db,
          "teachers",
          teacherId,
          "classrooms",
          draft.classroomId,
          "studentSlots",
          draft.studentSlotId,
          "recordDrafts",
          draft.id
        ),
        {
          teacherId,
          classroomId: draft.classroomId,
          studentSlotId: draft.studentSlotId,
          category: draft.category,
          sourceAssessmentIds: draft.sourceAssessmentIds,
          draftContent: draft.draftContent,
          byteCount: byteCounts[draft.id] ?? 0,
          status: draft.status,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    )
  );

  return true;
}

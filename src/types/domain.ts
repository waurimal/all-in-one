export type SchoolLevel = "elementary" | "middle" | "high";

export type ScaleType = "level_3" | "level_4" | "points";

export type SplitMode = "qr" | "fixed_pages";

export type PrivacyMode = "e2ee" | "local_only";

export type FeedbackTone = "elementary_warm" | "middle_coaching" | "high_analytical";

export type RecordCategory =
  | "subject_setuk"
  | "elementary_subject"
  | "creative_activity"
  | "behavior_opinion";

export interface StudentSlot {
  studentSlotId: string; // e.g., "C03_STU_01" (class-aware) or legacy "STU_01"
  className?: string; // e.g., "3반" (supports multi-class rosters in one workspace)
  slotNumber: number; // 1..60 (attendance number within the class)
  anonymousLabel: string; // e.g., "3반_학생_01" or legacy "학생_01"
  active: boolean;
}

/**
 * Local-only plaintext mapping (NEVER sent to Firestore/Gemini in plaintext).
 */
export interface RosterPlaintextMap {
  [studentSlotId: string]: {
    className?: string;
    slotNumber: number;
    name: string;
  };
}

/**
 * Client-side AES-256-GCM encrypted vault safe to sync to Firestore.
 */
export interface EncryptedRosterVault {
  version: 1;
  algorithm: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  updatedAt: string;
}

export interface Classroom {
  id: string;
  year: number;
  semester: 1 | 2;
  schoolLevel: SchoolLevel;
  grade: string;
  className: string;
  subject: string;
  privacyMode: PrivacyMode;
  studentSlots: StudentSlot[];
  rosterVault?: EncryptedRosterVault;
}

export interface RubricLevel {
  label: string; // 예: "상", "중", "하" 또는 "만점", "부분점수", "미흡"
  score: number;
  description: string;
}

export interface RubricCriterion {
  id: string;
  title: string;
  maxScore: number;
  keywords: string[];
  levels: RubricLevel[];
}

export interface Rubric {
  totalMaxScore: number;
  modelAnswer: string;
  partialCreditGuide: string;
  criteria: RubricCriterion[];
}

export interface Assessment {
  id: string;
  classroomId: string;
  title: string;
  achievementStandardCode: string;
  achievementStandardText: string;
  promptQuestion: string;
  scaleType: ScaleType;
  splitMode: SplitMode;
  pagesPerStudent: number;
  rubric: Rubric;
  status: "draft" | "scanned" | "calibrating" | "grading" | "reviewing" | "completed";
  createdAt: string;
}

export interface MaskRegion {
  /** Normalized 0..1 coordinates from top-left */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HeaderDetectionInfo {
  detectedClassName?: string | null;
  detectedSlotNumber: number | null;
  extractedHeaderText: string;
  matchedBy: "class_and_slot" | "slot_number" | "local_name" | "unmatched";
  confidence: "high" | "medium" | "low";
  reason: string;
}

export interface ScannedPage {
  id: string;
  pageNumberInPdf: number;
  rotation: 0 | 90 | 180 | 270;
  /** Original preview data URL (kept locally in browser memory/IndexedDB only) */
  localPreviewDataUrl: string;
  /** Masked lightweight WebP/JPEG data URL safe for Storage & Gemini */
  maskedDataUrl: string;
  detectedQr?: {
    assessmentId?: string;
    className?: string;
    slotNumber?: number;
    pageIndex?: number;
    raw: string;
  };
  /** Optional header-crop AI recognition result for non-QR sheets */
  headerDetection?: HeaderDetectionInfo;
  /** Internal demo-only hints for synthetic shuffled sample PDFs (ignored when real Gemini is active) */
  demoHintClassName?: string;
  demoHintSlotNumber?: number;
  assignedSlotId: string | null;
  pageOrderForStudent: number;
  maskRegion: MaskRegion;
  width: number;
  height: number;
}

export interface CriterionScore {
  criterionId: string;
  score: number;
  evidenceQuote: string;
  reasoning: string;
}

export interface GradingResult {
  transcribedText: string;
  legibility: "high" | "medium" | "low";
  criterionScores: CriterionScore[];
  totalScore: number;
  needsTeacherReview: boolean;
  reviewReason: string;
  teacherConfirmed: boolean;
  gradedAt: string;
}

export interface StudentFeedback {
  strength: string;
  improvement: string;
  tip: string;
  fullText: string;
  tone: FeedbackTone;
  teacherConfirmed: boolean;
}

export interface Submission {
  id: string;
  assessmentId: string;
  classroomId: string;
  studentSlotId: string;
  className?: string;
  slotNumber: number;
  isCalibrationSample: boolean;
  splitVerified: boolean;
  pages: ScannedPage[];
  grading?: GradingResult;
  feedback?: StudentFeedback;
}

export interface TeacherMemo {
  id: string;
  studentSlotId: string;
  content: string;
  tags?: string[];
  createdAt: string;
}

export interface NeisWarning {
  category:
    | "university"
    | "external_award"
    | "language_test"
    | "institution_brand"
    | "private_education"
    | "parent_info"
    | "negative_label"
    | "ending_style";
  severity: "error" | "warning";
  matchedText: string;
  message: string;
  suggestion: string;
}

export interface NeisCheckResult {
  byteCount: number;
  charCount: number;
  maxBytes: number;
  isOverLimit: boolean;
  warnings: NeisWarning[];
}

export interface StudentRecordDraft {
  id: string;
  classroomId: string;
  studentSlotId: string;
  className?: string;
  slotNumber: number;
  category: RecordCategory;
  sourceAssessmentIds: string[];
  draftContent: string;
  maxBytes: number;
  status: "draft" | "reviewed" | "final";
  updatedAt: string;
}

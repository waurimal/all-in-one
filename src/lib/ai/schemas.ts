import { z } from "zod";

export const RubricRequestSchema = z.object({
  schoolLevel: z.enum(["elementary", "middle", "high"]),
  grade: z.string().min(1),
  subject: z.string().min(1),
  achievementStandardCode: z.string().default(""),
  achievementStandardText: z.string().min(2),
  promptQuestion: z.string().min(5),
  scaleType: z.enum(["level_3", "level_4", "points"]),
  totalMaxScore: z.number().min(3).max(100).default(10),
});

export const RubricResponseSchema = z.object({
  totalMaxScore: z.number(),
  modelAnswer: z.string(),
  partialCreditGuide: z.string(),
  criteria: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      maxScore: z.number(),
      keywords: z.array(z.string()),
      levels: z.array(
        z.object({
          label: z.string(),
          score: z.number(),
          description: z.string(),
        })
      ),
    })
  ),
});

export const GradeRequestSchema = z.object({
  schoolLevel: z.enum(["elementary", "middle", "high"]),
  subject: z.string(),
  promptQuestion: z.string(),
  rubric: RubricResponseSchema,
  anonymousLabel: z.string(),
  maskedImageDataUrls: z.array(z.string()).min(1).max(6),
  calibrationExamples: z
    .array(
      z.object({
        anonymousLabel: z.string(),
        transcribedText: z.string(),
        totalScore: z.number(),
        criterionScores: z.array(
          z.object({
            criterionId: z.string(),
            score: z.number(),
            reasoning: z.string(),
          })
        ),
      })
    )
    .default([]),
});

export const GradeResponseSchema = z.object({
  transcribedText: z.string(),
  legibility: z.enum(["high", "medium", "low"]),
  criterionScores: z.array(
    z.object({
      criterionId: z.string(),
      score: z.number(),
      evidenceQuote: z.string(),
      reasoning: z.string(),
    })
  ),
  totalScore: z.number(),
  needsTeacherReview: z.boolean(),
  reviewReason: z.string(),
});

export const FeedbackRequestSchema = z.object({
  schoolLevel: z.enum(["elementary", "middle", "high"]),
  subject: z.string(),
  tone: z.enum(["elementary_warm", "middle_coaching", "high_analytical"]),
  anonymousLabel: z.string(),
  promptQuestion: z.string(),
  rubric: RubricResponseSchema,
  grading: GradeResponseSchema,
});

export const FeedbackResponseSchema = z.object({
  strength: z.string(),
  improvement: z.string(),
  tip: z.string(),
  fullText: z.string(),
});

export const StudentRecordRequestSchema = z.object({
  schoolLevel: z.enum(["elementary", "middle", "high"]),
  subject: z.string(),
  category: z.enum([
    "subject_setuk",
    "elementary_subject",
    "creative_activity",
    "behavior_opinion",
  ]),
  anonymousLabel: z.string(),
  maxBytes: z.number().min(300).max(3000).default(1500),
  assessmentsSummary: z.array(
    z.object({
      title: z.string(),
      achievementStandard: z.string(),
      transcribedText: z.string(),
      totalScore: z.number(),
      maxScore: z.number(),
      evidenceNotes: z.array(z.string()),
    })
  ),
  teacherMemos: z.array(z.string()).default([]),
  avoidPhrases: z.array(z.string()).default([]),
});

export const StudentRecordResponseSchema = z.object({
  draftContent: z.string(),
});

export const DetectHeaderRequestSchema = z.object({
  cropImageDataUrl: z.string().min(20),
  validSlotNumbers: z.array(z.number().int().min(1).max(60)).min(1).max(60),
  validClassNames: z.array(z.string().min(1).max(20)).max(30).optional(),
  /** Demo-only hints used exclusively when GEMINI_API_KEY is not configured */
  demoHintClassName: z.string().optional(),
  demoHintSlotNumber: z.number().int().min(1).max(60).optional(),
});

export const DetectHeaderResponseSchema = z.object({
  detectedClassName: z.string().nullable().optional(),
  detectedSlotNumber: z.number().int().min(1).max(60).nullable(),
  extractedHeaderText: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  reason: z.string(),
});

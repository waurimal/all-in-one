import type { SchoolLevel } from "@/types/domain";

export interface SubjectOptionGroup {
  label: string;
  subjects: string[];
}

export interface SchoolLevelPreset {
  level: SchoolLevel;
  label: string;
  description: string;
  grades: string[];
  defaultGrade: string;
  subjectGroups: SubjectOptionGroup[];
  defaultSubject: string;
}

export const CUSTOM_SUBJECT_VALUE = "__custom__";

export const CLASS_NUMBER_OPTIONS: string[] = Array.from({ length: 15 }, (_, i) => `${i + 1}반`);

export const MULTI_CLASS_VALUE = "여러 반 통합";

/**
 * 2022 개정 교육과정 기준 초·중·고 학교급별 학년 및 과목 풀다운 프리셋
 */
export const SCHOOL_LEVEL_PRESETS: Record<SchoolLevel, SchoolLevelPreset> = {
  elementary: {
    level: "elementary",
    label: "초등학교",
    description: "과정중심·서술형 교과발달",
    grades: [
      "초등학교 1학년",
      "초등학교 2학년",
      "초등학교 3학년",
      "초등학교 4학년",
      "초등학교 5학년",
      "초등학교 6학년",
    ],
    defaultGrade: "초등학교 5학년",
    defaultSubject: "국어",
    subjectGroups: [
      {
        label: "기본 교과",
        subjects: ["국어", "수학", "사회", "과학", "도덕", "실과", "영어"],
      },
      {
        label: "예체능 · 통합 · 창체",
        subjects: [
          "음악",
          "미술",
          "체육",
          "통합교과(바른생활·슬기로운생활·즐거운생활)",
          "창의적 체험활동",
        ],
      },
    ],
  },
  middle: {
    level: "middle",
    label: "중학교",
    description: "성취평가제·과목별 세특",
    grades: ["중학교 1학년", "중학교 2학년", "중학교 3학년"],
    defaultGrade: "중학교 2학년",
    defaultSubject: "사회",
    subjectGroups: [
      {
        label: "주요 교과",
        subjects: ["국어", "수학", "영어", "사회", "역사", "도덕", "과학"],
      },
      {
        label: "기술·정보·예체능·선택",
        subjects: [
          "기술·가정",
          "정보",
          "음악",
          "미술",
          "체육",
          "한문",
          "제2외국어",
          "진로와 직업",
          "창의적 체험활동",
        ],
      },
    ],
  },
  high: {
    level: "high",
    label: "고등학교",
    description: "심화 서·논술·입시 세특",
    grades: ["고등학교 1학년", "고등학교 2학년", "고등학교 3학년"],
    defaultGrade: "고등학교 1학년",
    defaultSubject: "통합사회",
    subjectGroups: [
      {
        label: "공통 과목 (2022 개정)",
        subjects: [
          "공통국어",
          "공통수학",
          "공통영어",
          "통합사회",
          "통합과학",
          "한국사",
          "과학탐구실험",
          "정보",
        ],
      },
      {
        label: "국어 · 수학 · 영어 선택",
        subjects: [
          "문학",
          "독서와 작문",
          "화법과 언어",
          "대수",
          "미적분Ⅰ",
          "확률과 통계",
          "미적분Ⅱ",
          "기하",
          "영어Ⅰ",
          "영어Ⅱ",
          "영어 독해와 작문",
        ],
      },
      {
        label: "사회 · 과학 선택",
        subjects: [
          "정치",
          "법과 사회",
          "경제",
          "사회·문화",
          "세계사",
          "윤리와 사상",
          "물리학",
          "화학",
          "생명과학",
          "지구과학",
        ],
      },
      {
        label: "예체능 · 창체",
        subjects: ["체육", "음악", "미술", "창의적 체험활동"],
      },
    ],
  },
};

export function getGradesForSchoolLevel(level: SchoolLevel): string[] {
  return SCHOOL_LEVEL_PRESETS[level].grades;
}

export function getAllSubjectsForSchoolLevel(level: SchoolLevel): string[] {
  return SCHOOL_LEVEL_PRESETS[level].subjectGroups.flatMap((g) => g.subjects);
}

export function isPresetSubject(level: SchoolLevel, subject: string): boolean {
  return getAllSubjectsForSchoolLevel(level).includes(subject);
}

/**
 * When the teacher switches schoolLevel, automatically coerces grade and subject
 * to valid presets for the target school level while preserving already-valid selections.
 */
export function resolveDefaultsOnSchoolLevelChange(
  nextLevel: SchoolLevel,
  currentGrade: string,
  currentSubject: string
): { grade: string; subject: string } {
  const preset = SCHOOL_LEVEL_PRESETS[nextLevel];
  const validGrade = preset.grades.includes(currentGrade)
    ? currentGrade
    : preset.defaultGrade;
  const validSubject = isPresetSubject(nextLevel, currentSubject)
    ? currentSubject
    : preset.defaultSubject;

  return {
    grade: validGrade,
    subject: validSubject,
  };
}

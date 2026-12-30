import type { Assessment, Classroom, RosterPlaintextMap, TeacherMemo } from "@/types/domain";
import { parseRosterInput } from "@/lib/crypto/rosterVault";

export function createDemoWorkspace(): {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap;
  assessment: Assessment;
  memos: TeacherMemo[];
} {
  const sampleRosterText = [
    "1\t김민준",
    "2\t이서연",
    "3\t박도윤",
    "4\t최지우",
    "5\t정하준",
  ].join("\n");

  const { slots, rosterMap } = parseRosterInput(sampleRosterText);

  const classroom: Classroom = {
    id: "cls_2026_1_mid2_soc",
    year: 2026,
    semester: 1,
    schoolLevel: "middle",
    grade: "중학교 2학년",
    className: "3반",
    subject: "사회",
    privacyMode: "e2ee",
    studentSlots: slots,
  };

  const assessment: Assessment = {
    id: "asm_plastic_essay_01",
    classroomId: classroom.id,
    title: "일회용 플라스틱 문제와 지속 가능한 해결 방안 논술",
    achievementStandardCode: "[9사(일사)08-03]",
    achievementStandardText:
      "일상생활에서 발생하는 환경 문제를 탐구하고, 개인적·사회적 차원의 해결 방안을 논리적으로 제시할 수 있다.",
    promptQuestion:
      "우리 주변의 일회용 플라스틱 사용 증가로 인해 발생하는 환경 문제를 설명하고, 이를 해결하기 위한 개인적 차원과 사회적(제도적) 차원의 실천 방안을 구체적 근거와 함께 서술하시오. (200자 이상)",
    scaleType: "points",
    splitMode: "qr",
    pagesPerStudent: 1,
    status: "draft",
    createdAt: new Date().toISOString(),
    rubric: {
      totalMaxScore: 10,
      modelAnswer:
        "일회용 플라스틱의 과잉 사용은 토양·해양 오염과 미세플라스틱 축적을 유발한다. 이를 해결하기 위해 개인 차원에서는 다회용기 사용과 올바른 분리배출을 실천해야 하며, 사회적 차원에서는 포장재 재질 단일화 규제와 다회용기 보증금제 등 제도적 유인을 마련해야 한다.",
      partialCreditGuide:
        "환경 문제 원인이 다소 추상적이더라도 핵심 키워드(오염/재활용/생태계) 중 1개 이상이 문맥상 타당하면 부분점수를 인정한다. 개인/사회 중 한 차원만 제시한 경우 해결 방안 항목에서 부분점수 2점을 부여한다.",
      criteria: [
        {
          id: "crit_1",
          title: "환경 문제 인식 및 원인 분석",
          maxScore: 3,
          keywords: ["플라스틱", "오염", "미세플라스틱", "생태계", "분리배출"],
          levels: [
            {
              label: "상",
              score: 3,
              description: "플라스틱 문제의 원인과 생태·사회적 영향을 구체적 근거로 정확히 서술함.",
            },
            {
              label: "중",
              score: 2,
              description: "환경 문제를 언급했으나 원인 또는 영향 설명이 다소 일반적임.",
            },
            {
              label: "하",
              score: 1,
              description: "문제 제기가 단편적이거나 문항의 핵심과 거리가 있음.",
            },
          ],
        },
        {
          id: "crit_2",
          title: "개인적·사회적 해결 방안의 구체성",
          maxScore: 4,
          keywords: ["다회용기", "규제", "보증금제", "제도", "친환경", "캠페인"],
          levels: [
            {
              label: "상",
              score: 4,
              description: "개인 실천 방안과 사회적(제도/기업) 해결 방안을 모두 구체적으로 제시함.",
            },
            {
              label: "중",
              score: 2,
              description: "두 차원 중 한 가지만 제시하거나 실행 방안이 추상적임.",
            },
            {
              label: "하",
              score: 1,
              description: "해결 방안이 모호하거나 단순 구호 수준에 그침.",
            },
          ],
        },
        {
          id: "crit_3",
          title: "논리 전개 및 근거 타당성",
          maxScore: 3,
          keywords: ["첫째", "둘째", "실제로", "근거", "결과"],
          levels: [
            {
              label: "상",
              score: 3,
              description: "문제-해결 구조가 명확하고 사례나 근거가 설득력 있게 연결됨.",
            },
            {
              label: "중",
              score: 2,
              description: "전반적 흐름은 이해되나 근거 연결이 일부 부족함.",
            },
            {
              label: "하",
              score: 1,
              description: "문장 간 연결이 어색하고 논리적 구조가 미흡함.",
            },
          ],
        },
      ],
    },
  };

  const memos: TeacherMemo[] = [
    {
      id: "memo_1",
      studentSlotId: "STU_01",
      content: "모둠 토의에서 급식실 텀블러 캠페인 사례를 조사해 발표하며 적극적으로 의견을 조율함.",
      createdAt: new Date().toISOString(),
    },
    {
      id: "memo_2",
      studentSlotId: "STU_03",
      content: "환경 관련 시사 기사를 스스로 스크랩해 와서 기업 포장재 규제 사례를 심화 탐구함.",
      createdAt: new Date().toISOString(),
    },
  ];

  return { classroom, rosterMap, assessment, memos };
}

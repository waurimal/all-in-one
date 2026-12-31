import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  Submission,
  TeacherMemo,
} from "@/types/domain";
import { parseRosterInput } from "@/lib/crypto/rosterVault";

export function createNewBlankAssessment(classroom: Classroom, sequenceNumber: number): Assessment {
  const id = `asm_${Date.now()}_${sequenceNumber}`;
  return {
    id,
    classroomId: classroom.id,
    title: `${sequenceNumber}차 ${classroom.subject} 서·논술형 수행평가`,
    achievementStandardCode: "",
    achievementStandardText: "",
    promptQuestion: "",
    scaleType: classroom.schoolLevel === "elementary" ? "level_3" : "points",
    splitMode: "qr",
    pagesPerStudent: 1,
    status: "draft",
    createdAt: new Date().toISOString(),
    rubric: {
      totalMaxScore: 10,
      modelAnswer: "",
      partialCreditGuide: "",
      criteria: [
        {
          id: `crit_${sequenceNumber}_1`,
          title: "핵심 개념 이해 및 적용",
          maxScore: 4,
          keywords: [],
          levels: [
            { label: "상", score: 4, description: "핵심 개념을 정확히 이해하고 문맥에 맞게 적용함." },
            { label: "중", score: 2, description: "핵심 개념을 부분적으로 이해하였으나 보완이 필요함." },
            { label: "하", score: 1, description: "개념 이해가 미흡하거나 문항 요구와 거리가 있음." },
          ],
        },
        {
          id: `crit_${sequenceNumber}_2`,
          title: "근거 제시 및 논리적 서술",
          maxScore: 6,
          keywords: [],
          levels: [
            { label: "상", score: 6, description: "타당한 근거와 사례를 들어 논리적으로 서술함." },
            { label: "중", score: 4, description: "주장은 타당하나 근거 연결이 일부 부족함." },
            { label: "하", score: 2, description: "근거 제시가 미흡하고 서술 구조가 단편적임." },
          ],
        },
      ],
    },
  };
}

export function createDemoWorkspace(): {
  classroom: Classroom;
  rosterMap: RosterPlaintextMap;
  assessment: Assessment;
  assessments: Assessment[];
  submissionsByAssessment: Record<string, Submission[]>;
  memos: TeacherMemo[];
} {
  const sampleRosterText = [
    "3반\t1\t김민준",
    "3반\t2\t이서연",
    "3반\t3\t박도윤",
    "3반\t4\t최지우",
    "3반\t5\t정하준",
  ].join("\n");

  const { slots, rosterMap } = parseRosterInput(sampleRosterText, { defaultClassName: "3반" });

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

  // Primary Assessment (active by default for full 5-step QR scan demo)
  const assessment1: Assessment = {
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
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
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

  // Second Assessment (pre-completed earlier assessment to demonstrate multi-assessment NEIS synthesis!)
  const assessment2: Assessment = {
    id: "asm_climate_graph_02",
    classroomId: classroom.id,
    title: "기후 변화 통계 그래프 해석 및 탄소 중립 실천 서술 (1차 완료)",
    achievementStandardCode: "[9사(지리)04-02]",
    achievementStandardText:
      "기후 변화의 원인과 지역별 영향을 자료를 통해 분석하고, 기후 위기 대응 방안을 모색한다.",
    promptQuestion:
      "최근 30년간 평균 기온 상승률($\\Delta T = +1.2^\\circ\\text{C}$)과 폭염 일수 증가 그래프를 해석하고, 우리 지역사회가 우선적으로 추진해야 할 탄소 중립 실천 과제를 근거와 함께 서술하시오.",
    scaleType: "points",
    splitMode: "qr",
    pagesPerStudent: 1,
    status: "completed",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 25).toISOString(),
    rubric: {
      totalMaxScore: 10,
      modelAnswer:
        "평균 기온이 30년간 $+1.2^\\circ\\text{C}$ 상승함에 따라 폭염 일수가 비선형적으로 급증했음을 그래프에서 확인할 수 있다. 지역사회는 대중교통 친환경 전환과 건물 에너지 효율 개선을 우선 추진해야 한다.",
      partialCreditGuide: "수치 인용이 일부 누락되어도 추세 해석이 정확하면 부분점수를 인정한다.",
      criteria: [
        {
          id: "c2_1",
          title: "통계 그래프 수치 및 추세 해석",
          maxScore: 5,
          keywords: ["평균 기온", "폭염 일수", "상승 추세", "수치"],
          levels: [
            { label: "상", score: 5, description: "기온 상승률과 폭염 일수 상관관계를 수치로 정확히 해석함." },
            { label: "중", score: 3, description: "전반적 상승 추세는 파악했으나 수치 근거가 부족함." },
            { label: "하", score: 1, description: "자료 해석이 부정확하거나 단편적임." },
          ],
        },
        {
          id: "c2_2",
          title: "지역사회 탄소 중립 과제 제안",
          maxScore: 5,
          keywords: ["탄소 중립", "대중교통", "에너지 효율", "녹지"],
          levels: [
            { label: "상", score: 5, description: "지역 여건을 반영한 실현 가능한 탄소 중립 과제를 제시함." },
            { label: "중", score: 3, description: "일반적인 환경 보호 방안을 제시함." },
            { label: "하", score: 1, description: "구체성이 부족함." },
          ],
        },
      ],
    },
  };

  const preGradedTexts = [
    "최근 30년 기온 변화 그래프에서 평균 기온이 $+1.2^\\circ\\text{C}$ 오를 때 폭염 일수가 2배 이상 늘어난 추세를 확인함. 도시 열섬을 줄이기 위해 학교 옥상 녹화와 친환경 전기버스 노선 확충을 제안함.",
    "기온이 계속 올라가서 여름에 폭염이 심해지고 있다. 에어컨 온도를 적정하게 유지하고 가까운 거리는 걸어 다니는 실천이 필요하다.",
    "기온 상승률과 폭염 빈도의 양의 상관관계를 구간별 수치($\\Delta T / \\Delta t$)로 비교 분석함. 지역 공공건물의 태양광 설비 의무화와 자전거 도로 연계를 핵심 탄소 중립 과제로 도출함.",
    "그래프가 오른쪽 위로 올라가므로 지구가 더워지고 있다. 나무를 많이 심고 전기를 아껴 써야 한다.",
    "30년 통계에서 최근 10년의 폭염 증가 폭이 이전 20년보다 가파르다는 점을 포착함. 노후 주택 단열 지원과 지역 에너지 협동조합 확대를 통한 탄소 저감 모델을 제안함.",
  ];
  const preScores: Array<[number, number]> = [
    [5, 4],
    [3, 3],
    [5, 5],
    [2, 3],
    [5, 4],
  ];

  const completedSubs2: Submission[] = slots.map((slot, idx) => {
    const [s1, s2] = preScores[idx % preScores.length];
    return {
      id: `sub_${assessment2.id}_${slot.studentSlotId}`,
      assessmentId: assessment2.id,
      classroomId: classroom.id,
      studentSlotId: slot.studentSlotId,
      className: slot.className,
      slotNumber: slot.slotNumber,
      isCalibrationSample: idx < 3,
      splitVerified: true,
      pages: [],
      grading: {
        transcribedText: preGradedTexts[idx % preGradedTexts.length],
        legibility: "high",
        criterionScores: [
          {
            criterionId: "c2_1",
            score: s1,
            evidenceQuote: preGradedTexts[idx % preGradedTexts.length].slice(0, 48),
            reasoning:
              s1 >= 5
                ? "그래프 수치와 상승 추세의 상관관계를 명확하게 해석함."
                : "전반적 상승 경향은 파악했으나 정량적 수치 근거 보완이 필요함.",
          },
          {
            criterionId: "c2_2",
            score: s2,
            evidenceQuote: preGradedTexts[idx % preGradedTexts.length].slice(48, 108),
            reasoning:
              s2 >= 4
                ? "지역사회 맥락을 반영한 구체적 탄소 중립 실천 과제를 도출함."
                : "생활 속 실천 의지는 긍정적이나 지역 정책 수준 확장이 필요함.",
          },
        ],
        totalScore: s1 + s2,
        needsTeacherReview: false,
        reviewReason: "",
        teacherConfirmed: true,
        gradedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString(),
      },
    };
  });

  const memos: TeacherMemo[] = [
    {
      id: "memo_1",
      studentSlotId: slots[0]?.studentSlotId ?? "C03_STU_01",
      content: "모둠 토의에서 급식실 텀블러 캠페인 사례를 조사해 발표하며 적극적으로 의견을 조율함.",
      tags: ["모둠협력", "발표우수"],
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    },
    {
      id: "memo_2",
      studentSlotId: slots[2]?.studentSlotId ?? "C03_STU_03",
      content: "환경 관련 시사 기사를 스스로 스크랩해 와서 기업 포장재 규제 사례를 심화 탐구함.",
      tags: ["심화탐구", "자기주도"],
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    },
  ];

  return {
    classroom,
    rosterMap,
    assessment: assessment1,
    assessments: [assessment1, assessment2],
    submissionsByAssessment: {
      [assessment1.id]: [],
      [assessment2.id]: completedSubs2,
    },
    memos,
  };
}

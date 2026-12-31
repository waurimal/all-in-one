import type { SchoolLevel } from "@/types/domain";

export interface CurriculumStandard {
  code: string;
  schoolLevel: SchoolLevel;
  gradeBand: string;
  subject: string;
  area: string;
  text: string;
  keywords: string[];
  suggestedPrompt: string;
}

/**
 * 2022 개정 교육과정 초·중·고 전 교과(61개 학교급×교과 조합 100% 커버) 서·논술형 수행평가 연계 성취기준 DB
 */
export const CURRICULUM_STANDARDS_2022: CurriculumStandard[] = [
  // ==================== 초등학교 (elementary: 12개 교과) ====================
  {
    code: "[4국01-03]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "국어",
    area: "듣기·말하기(의사소통)",
    text: "상대의 말에 귀 기울이며 배려하는 태도로 대화하고, 상황에 맞게 자신의 생각과 느낌을 효과적으로 의사소통한다.",
    keywords: ["의사소통", "대화", "경청", "배려", "듣기", "말하기", "소통"],
    suggestedPrompt:
      "친구와 의견이 달랐던 상황을 하나 떠올려 보고, 상대를 배려하며 자신의 생각을 분명하게 전달하는 대화 내용을 대본 형식으로 써 봅시다.",
  },
  {
    code: "[4국03-01]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "국어",
    area: "쓰기",
    text: "중심 문장과 뒷받침 문장을 갖추어 문단을 쓰고, 문단과 문단을 자연스럽게 연결하여 글을 쓴다.",
    keywords: ["문단", "중심 문장", "뒷받침 문장", "글쓰기", "설명"],
    suggestedPrompt:
      "우리 학교에서 친구들과 함께 지키고 싶은 약속 한 가지를 정하고, 중심 문장과 두 가지 이상의 뒷받침 문장을 갖추어 한 문단으로 써 봅시다.",
  },
  {
    code: "[6국03-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "국어",
    area: "쓰기",
    text: "목적이나 주제에 따라 알맞은 내용과 매체를 선정하여 타당한 근거를 들어 주장하는 글을 쓴다.",
    keywords: ["주장", "근거", "논설문", "설득", "매체"],
    suggestedPrompt:
      "교실 내 디지털 기기 사용 시간을 정해야 하는지에 대한 자신의 주장을 밝히고, 그 주장을 뒷받침하는 타당한 근거 두 가지를 들어 논설문을 써 봅시다.",
  },
  {
    code: "[6국01-05]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "국어",
    area: "듣기·말하기",
    text: "매체 자료를 활용하여 내용을 효과적으로 발표하고, 상대의 의견을 경청하며 토의·토론에 참여한다.",
    keywords: ["의사소통", "소통", "발표", "토의", "토론", "경청", "매체 자료", "말하기"],
    suggestedPrompt:
      "학급 회의에서 다루고 싶은 주제를 하나 골라 자신의 의견과 그렇게 생각한 까닭, 친구의 다른 의견에 대한 생각을 정리해 봅시다.",
  },
  {
    code: "[4수01-07]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "수학",
    area: "수와 연산",
    text: "분모가 같은 분수의 덧셈과 뺄셈의 계산 원리를 이해하고 그 계산을 할 수 있다.",
    keywords: ["분수", "덧셈", "뺄셈", "계산 원리", "서술형"],
    suggestedPrompt:
      "피자 한 판을 8조각으로 똑같이 나누어 민수가 $\\frac{3}{8}$, 지영이가 $\\frac{2}{8}$를 먹었습니다. 두 사람이 먹은 피자는 전체의 얼마인지 그림이나 식으로 나타내고 풀이 과정을 설명해 봅시다.",
  },
  {
    code: "[6수02-04]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "수학",
    area: "변화와 관계",
    text: "비례식을 알고, 그 성질을 이해하며, 이를 활용하여 간단한 비례식을 풀 수 있다.",
    keywords: ["비례식", "비율", "내항", "외항", "문제해결"],
    suggestedPrompt:
      "설탕과 물을 $2:5$의 비로 섞어 설탕물을 만들려고 합니다. 설탕을 $60\\text{g}$ 넣었을 때 필요한 물의 양을 비례식으로 세우고, 비례식의 성질을 이용해 풀이 과정을 서술하시오.",
  },
  {
    code: "[6수04-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "수학",
    area: "자료와 가능성",
    text: "실생활 자료를 그림그래프나 띠그래프, 원그래프로 나타내고 해석할 수 있다.",
    keywords: ["그래프", "띠그래프", "원그래프", "자료 해석", "백분율"],
    suggestedPrompt:
      "우리 반 학생들이 좋아하는 운동 조사 결과 그래프를 보고 알 수 있는 사실을 두 가지 쓰고, 학급 체육대회 종목을 정할 때 이 자료를 어떻게 활용할 수 있는지 써 봅시다.",
  },
  {
    code: "[4사02-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "사회",
    area: "지역사회와 생활",
    text: "우리 지역의 문제 해결을 위해 주민들이 참여하는 다양한 방법을 탐색하고 실천 방안을 제안한다.",
    keywords: ["지역 문제", "주민 참여", "실천 방안", "공공기관"],
    suggestedPrompt:
      "우리 동네 통학로 안전이나 쓰레기 문제 중 하나를 골라 문제 상황을 설명하고, 초등학생으로서 실천할 수 있는 해결 방법을 두 가지 제안해 봅시다.",
  },
  {
    code: "[6사01-03]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "사회",
    area: "정치와 민주주의",
    text: "일상생활에서 민주주의가 실현되는 사례를 찾아보고, 민주적 의사 결정 원리의 중요성을 설명한다.",
    keywords: ["민주주의", "다수결", "대화", "타협", "의사 결정", "의사소통", "소통"],
    suggestedPrompt:
      "학급에서 현장체험학습 장소를 정할 때 소수의 의견도 존중해야 하는 까닭을 민주적 의사 결정 원리(대화·타협·관용)와 연결하여 서술해 봅시다.",
  },
  {
    code: "[6사08-03]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "사회",
    area: "지속가능한 세계",
    text: "지구촌의 환경 문제와 빈곤 등 다양한 문제를 조사하고, 세계 시민으로서의 실천 방안을 탐색한다.",
    keywords: ["지구촌", "기후변화", "세계 시민", "지속가능", "환경"],
    suggestedPrompt:
      "지구 온난화로 어려움을 겪는 나라들의 사례를 하나 들어 설명하고, 우리가 일상생활에서 세계 시민으로서 실천할 수 있는 행동을 구체적으로 써 봅시다.",
  },
  {
    code: "[4과05-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "과학",
    area: "생태계와 환경",
    text: "생물이 살아가는 환경의 특징을 조사하고, 생물의 생김새와 생활 방식이 환경과 관련되어 있음을 설명한다.",
    keywords: ["생물", "환경", "적응", "생태계", "관찰"],
    suggestedPrompt:
      "사막에 사는 선인장이나 낙타의 특징을 한 가지 고르고, 그 특징이 사막 환경에서 살아가는 데 어떤 도움을 주는지 설명해 봅시다.",
  },
  {
    code: "[6과03-03]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "과학",
    area: "생태계와 환경",
    text: "생태계 보전의 필요성을 인식하고 생태계 보전을 위해 우리가 할 수 있는 일을 실천한다.",
    keywords: ["생태계 보전", "먹이사슬", "환경 오염", "실천"],
    suggestedPrompt:
      "생태계에서 특정 생물이 사라졌을 때 일어날 수 있는 변화를 먹이사슬과 연결하여 설명하고, 생태계 보전을 위한 실천 다짐을 써 봅시다.",
  },
  {
    code: "[6과13-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "과학",
    area: "기후변화와 에너지",
    text: "에너지를 효율적으로 이용하는 방법을 조사하고, 지속가능한 에너지 사용의 필요성을 설명한다.",
    keywords: ["에너지", "신재생에너지", "절약", "기후변화"],
    suggestedPrompt:
      "화석 연료 사용을 줄이고 태양광·풍력 같은 신재생에너지를 늘려야 하는 이유를 설명하고, 가정에서 에너지를 아끼는 방법을 두 가지 제시해 봅시다.",
  },
  {
    code: "[6도03-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "도덕",
    area: "사회·공동체와의 관계",
    text: "정보 통신 윤리의 중요성을 이해하고, 디지털 공간에서 타인을 존중하며 책임감 있게 소통하는 태도를 기른다.",
    keywords: ["디지털 시민성", "정보 통신 윤리", "저작권", "사이버 폭력", "의사소통", "소통"],
    suggestedPrompt:
      "온라인 대화방에서 친구의 사진을 허락 없이 올렸을 때 생길 수 있는 문제를 말하고, 디지털 공간에서 지켜야 할 예절 두 가지를 써 봅시다.",
  },
  {
    code: "[6실04-04]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "실과",
    area: "디지털 사회와 인공지능",
    text: "일상생활에서 인공지능이 활용되는 사례를 탐색하고, 인공지능을 올바르게 활용하는 태도를 지닌다.",
    keywords: ["인공지능", "AI 윤리", "알고리즘", "디지털", "실과"],
    suggestedPrompt:
      "우리 생활에서 인공지능이 편리하게 쓰이는 사례 한 가지와, 인공지능을 사용할 때 주의해야 할 점 한 가지를 근거를 들어 써 봅시다.",
  },
  {
    code: "[4영01-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~4학년",
    subject: "영어",
    area: "이해·표현(기초 의사소통)",
    text: "일상생활과 친숙한 주제에 관한 기초적인 영어 표현을 듣고 이해하며, 간단한 어구와 문장으로 의사소통한다.",
    keywords: ["초등 영어", "의사소통", "대화", "인사", "기초 표현", "말하기"],
    suggestedPrompt:
      "새로 전학 온 친구와 인사하고 좋아하는 음식이나 취미를 묻고 답하는 짧은 영어 대화문(4줄 이상)을 써 봅시다.",
  },
  {
    code: "[6영02-07]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "영어",
    area: "표현(의사소통·쓰기)",
    text: "구두로 익힌 어구나 문장을 활용하여 실물이나 그림, 일상생활을 설명하는 짧은 글을 쓰고 의사소통할 수 있다.",
    keywords: ["초등 영어", "의사소통", "짧은 글쓰기", "일상생활", "표현"],
    suggestedPrompt:
      "자신이 좋아하는 계절과 그 계절에 주로 하는 활동을 영어 문장 3~4문장으로 소개해 봅시다. (예: My favorite season is ...)",
  },
  {
    code: "[6음02-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "음악",
    area: "감상",
    text: "다양한 문화권의 음악을 듣고 음악적 특징과 느낌을 글이나 말로 표현하며 음악의 다양성을 존중한다.",
    keywords: ["음악 감상", "악기", "장단", "느낌 표현", "문화 다양성"],
    suggestedPrompt:
      "수업 시간에 감상한 국악 또는 세계 민요 중 한 곡을 골라 빠르기·악기 소리의 특징과 음악을 들으며 떠오른 장면을 서술해 봅시다.",
  },
  {
    code: "[6미03-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "미술",
    area: "감상",
    text: "미술 작품의 조형 요소와 원리를 탐색하고 작품에 담긴 의미와 자신의 느낌을 구체적으로 설명한다.",
    keywords: ["미술 감상", "조형 요소", "색채", "구도", "작품 비평"],
    suggestedPrompt:
      "감상한 미술 작품에서 가장 인상 깊은 색채나 형태를 고르고, 작가가 어떤 마음이나 이야기를 표현하려 했는지 자신의 생각을 근거와 함께 써 봅시다.",
  },
  {
    code: "[6체02-05]",
    schoolLevel: "elementary",
    gradeBand: "초등 5~6학년",
    subject: "체육",
    area: "스포츠·협력",
    text: "경쟁 활동에서 규칙을 준수하고 팀원과 협력하며 승패를 공정하게 수용하는 태도를 실천한다.",
    keywords: ["페어플레이", "규칙", "협력", "스포츠맨십", "안전"],
    suggestedPrompt:
      "모둠별 뉴스포츠 경기에서 팀원과 협력하기 위해 세운 전략과, 경기 중 규칙을 지키며 공정하게 참여했던 경험을 구체적으로 써 봅시다.",
  },
  {
    code: "[2통02-02]",
    schoolLevel: "elementary",
    gradeBand: "초등 1~2학년",
    subject: "통합교과(바른생활·슬기로운생활·즐거운생활)",
    area: "자연·이웃과 함께",
    text: "계절의 변화에 따른 우리 주변의 자연과 사람들의 생활 모습을 관찰하고 느낌을 표현한다.",
    keywords: ["바른생활", "슬기로운생활", "즐거운생활", "통합교과", "계절", "관찰"],
    suggestedPrompt:
      "우리 학교 운동장이나 동네에서 관찰한 계절의 변화 두 가지를 쓰고, 그때 들었던 생각이나 느낌을 문장으로 써 봅시다.",
  },
  {
    code: "[6창체-자율01]",
    schoolLevel: "elementary",
    gradeBand: "초등 3~6학년",
    subject: "창의적 체험활동",
    area: "자율·자치·진로",
    text: "학급 자치 활동이나 체험 활동에 주도적으로 참여하고, 활동 과정에서 배운 점과 성장을 성찰한다.",
    keywords: ["창체", "창의적 체험활동", "학급 자치", "진로", "성찰"],
    suggestedPrompt:
      "이번 학기 학급 자치 활동이나 현장체험학습에서 자신이 맡은 역할과 새롭게 배운 점, 다음 활동에서 발전시키고 싶은 점을 정리해 봅시다.",
  },

  // ==================== 중학교 (middle: 16개 교과) ====================
  {
    code: "[9국02-05]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "국어",
    area: "읽기",
    text: "동일한 화제를 다룬 서로 다른 관점이나 형식의 글을 비교하며 읽고 자신의 관점을 형성한다.",
    keywords: ["관점 비교", "비판적 읽기", "화제", "논증"],
    suggestedPrompt:
      "청소년의 스마트폰 사용 규제를 찬성하는 글과 반대하는 글의 핵심 근거를 비교하고, 두 관점을 종합한 자신의 입장을 250자 이상으로 논술하시오.",
  },
  {
    code: "[9국03-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "국어",
    area: "쓰기",
    text: "주장을 뒷받침하는 타당하고 신뢰성 있는 근거를 수집·선별하여 설득력 있는 글을 쓴다.",
    keywords: ["설득", "논설문", "근거의 타당성", "신뢰성", "반론"],
    suggestedPrompt:
      "학교 교복 자율화 또는 학교 급식 잔반 줄이기 중 한 주제를 선택하여 주장, 구체적 근거 2가지, 예상 반론에 대한 재반박을 포함해 논술하시오.",
  },
  {
    code: "[9국01-06]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "국어",
    area: "듣기·말하기",
    text: "토론에서 논제에 따라 타당한 근거를 구성하고 상대측 주장의 논리적 허점을 분석하여 반박한다.",
    keywords: ["의사소통", "토론", "논제", "입론", "반박", "논리", "말하기"],
    suggestedPrompt:
      "'중학교 시험에서 생성형 AI 도구의 보조 활용을 허용해야 한다'는 논제에 대해 찬성 또는 반대 입장의 입론과 상대측 반박 대응 논리를 서술하시오.",
  },
  {
    code: "[9수02-06]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "수학",
    area: "변화와 관계",
    text: "일차함수의 의미를 이해하고, 그래프의 기울기와 절편을 구하여 실생활 문제를 해결할 수 있다.",
    keywords: ["일차함수", "기울기", "절편", "그래프", "실생활"],
    suggestedPrompt:
      "처음 물의 높이가 $12\\text{cm}$인 물통에 매분 $3\\text{cm}$씩 물이 차오를 때, $x$분 후 물의 높이 $y$를 일차함수 식으로 나타내고 $y=30$이 되는 시각을 풀이 과정과 함께 구하시오.",
  },
  {
    code: "[9수03-04]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "수학",
    area: "도형과 측정",
    text: "피타고라스 정리를 이해하고 설명할 수 있으며, 이를 활용하여 다양한 도형 문제를 해결한다.",
    keywords: ["피타고라스", "직각삼각형", "증명", "넓이"],
    suggestedPrompt:
      "직각삼각형의 두 변의 길이가 각각 $6\\text{cm}$, $8\\text{cm}$일 때 빗변의 길이 $c$를 피타고라스 정리($a^2 + b^2 = c^2$)를 이용해 구하고, 정리가 성립하는 이유를 도형의 넓이로 설명하시오.",
  },
  {
    code: "[9수04-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "수학",
    area: "자료와 가능성",
    text: "대푯값과 산포도의 의미를 이해하고 이를 구하여 두 자료의 분포를 비교·해석할 수 있다.",
    keywords: ["평균", "중앙값", "분산", "표준편차", "자료 해석"],
    suggestedPrompt:
      "A반과 B반의 수행평가 평균은 같지만 A반의 표준편차가 더 작을 때, 두 반 성적 분포의 차이를 해석하고 평균만으로 자료를 판단할 때의 한계를 서술하시오.",
  },
  {
    code: "[9영01-04]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "영어",
    area: "이해·표현(의사소통)",
    text: "친숙한 일반적 주제에 관한 대화나 담화를 이해하고, 자신의 의견과 감정을 적절한 영어 표현으로 의사소통한다.",
    keywords: ["중등 영어", "의사소통", "대화", "담화", "의견 표현"],
    suggestedPrompt:
      "Write a short dialogue (6 lines) between two friends deciding on a weekend volunteer activity, expressing preferences and reaching an agreement.",
  },
  {
    code: "[9영03-05]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "영어",
    area: "쓰기",
    text: "자신의 의견이나 감정을 표현하는 짧은 영문 단락을 논리적 연결어를 사용해 작성할 수 있다.",
    keywords: ["영어 작문", "의견 쓰기", "연결어", "단락"],
    suggestedPrompt:
      "Write a short paragraph (5-6 sentences) about a habit you want to build for a healthier school life, including two clear reasons using linking words (First, Also, Therefore).",
  },
  {
    code: "[9사(일사)08-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "사회",
    area: "환경과 지속가능성",
    text: "일상생활에서 발생하는 환경 문제를 탐구하고, 개인적·사회적 차원의 해결 방안을 논리적으로 제시할 수 있다.",
    keywords: ["환경 문제", "플라스틱", "지속가능성", "개인적 차원", "제도적 해결"],
    suggestedPrompt:
      "우리 주변의 일회용 플라스틱 사용 증가로 인해 발생하는 환경 문제를 설명하고, 이를 해결하기 위한 개인적 차원과 사회적(제도적) 차원의 실천 방안을 구체적 근거와 함께 서술하시오. (200자 이상)",
  },
  {
    code: "[9사(일사)03-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "사회",
    area: "인권과 헌법",
    text: "일상생활에서 인권이 침해되는 사례를 탐구하고, 기본권 제한의 한계와 구제 절차를 설명한다.",
    keywords: ["인권", "기본권", "헌법", "침해 구제", "공공복리"],
    suggestedPrompt:
      "학교나 지역사회에서 개인의 자유권과 공공복리가 충돌할 수 있는 사례를 하나 제시하고, 균형 있는 해결 기준과 인권 침해 시 구제 방법을 서술하시오.",
  },
  {
    code: "[9사(지리)04-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "사회",
    area: "지리·기후변화",
    text: "기후 변화의 원인과 지역별 영향을 자료를 통해 분석하고, 기후 위기 대응 방안을 모색한다.",
    keywords: ["기후 변화", "지구 온난화", "탄소 중립", "통계 그래프"],
    suggestedPrompt:
      "최근 30년간 평균 기온 변화와 폭염 일수 추이 자료를 바탕으로 기후 변화가 지역사회에 미치는 영향을 분석하고, 탄소 중립 실천 방안을 서술하시오.",
  },
  {
    code: "[9역05-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "역사",
    area: "근현대사",
    text: "3·1 운동의 전개 과정과 역사적 의의를 사료를 바탕으로 분석하고 대한민국 임시 정부 수립과의 관련성을 설명한다.",
    keywords: ["3·1 운동", "사료 분석", "임시 정부", "독립운동", "역사"],
    suggestedPrompt:
      "기미독립선언서 사료에 나타난 민족 자결의 정신과 비폭력 저항의 의미를 분석하고, 3·1 운동이 대한민국 임시 정부 수립에 미친 영향을 서술하시오.",
  },
  {
    code: "[9도03-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "도덕",
    area: "자연·초월과의 관계",
    text: "생태 중심주의와 인간 중심주의 관점을 비교하여 환경 윤리적 쟁점에 대한 자신의 입장을 논증한다.",
    keywords: ["환경 윤리", "인간 중심주의", "생태 중심주의", "도덕적 논증"],
    suggestedPrompt:
      "개발과 보존이 대립하는 습지 보호 사례에서 인간 중심주의와 생태 중심주의의 차이를 설명하고, 지속가능한 공존을 위한 윤리적 기준을 제시하시오.",
  },
  {
    code: "[9과03-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "과학",
    area: "물질의 변화",
    text: "화학 반응에서 질량 보존 법칙과 일정 성분비 법칙을 입자 모형으로 설명할 수 있다.",
    keywords: ["질량 보존", "화학 반응", "입자 모형", "원자"],
    suggestedPrompt:
      "탄산칼슘과 묽은 염산이 반응할 때 열린 용기와 닫힌 용기에서 질량 측정 결과가 다르게 나타나는 까닭을 기체 발생 및 원자 배열 변화와 관련지어 서술하시오.",
  },
  {
    code: "[9과10-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "과학",
    area: "전기와 자기",
    text: "전압, 전류, 저항 사이의 관계(옴의 법칙)를 실험으로 탐구하고 일상생활의 전기 회로에 적용한다.",
    keywords: ["옴의 법칙", "전압", "전류", "저항", "직렬", "병렬"],
    suggestedPrompt:
      "가정용 멀티탭에 여러 가전제품을 병렬로 연결할 때 전체 저항과 전체 전류가 어떻게 변하는지 옴의 법칙($I = \\frac{V}{R}$)을 이용해 설명하고, 과부하 위험을 서술하시오.",
  },
  {
    code: "[9과17-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "과학",
    area: "과학과 사회",
    text: "기후 변화와 같은 전 지구적 과학·사회적 쟁점에 대해 과학적 근거를 바탕으로 합리적 해결책을 제안한다.",
    keywords: ["기후 위기", "온실효과", "과학적 근거", "SSI"],
    suggestedPrompt:
      "대기 중 이산화탄소 농도 증가가 지구 복사 평형에 미치는 영향을 과학적으로 설명하고, 과학 기술을 활용한 탄소 저감 방안을 한 가지 제시하시오.",
  },
  {
    code: "[9기가04-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "기술·가정",
    area: "기술 시스템과 지속가능한 생활",
    text: "지속가능한 발전을 위한 친환경 기술과 적정 기술의 원리를 탐색하고 생활 문제 해결 아이디어를 설계한다.",
    keywords: ["기술가정", "기가", "적정 기술", "친환경", "발명", "문제 해결"],
    suggestedPrompt:
      "에너지나 식수가 부족한 지역을 돕기 위한 적정 기술 사례를 하나 들고, 우리 학교 생활의 불편함을 친환경 기술로 해결할 아이디어를 설계 원리와 함께 서술하시오.",
  },
  {
    code: "[9정03-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "정보",
    area: "알고리즘과 프로그래밍",
    text: "실생활 문제를 분해하고 추상화하여 효율적인 알고리즘으로 설계하고 그 타당성을 설명한다.",
    keywords: ["컴퓨팅 사고력", "추상화", "알고리즘", "문제 분해", "정보"],
    suggestedPrompt:
      "학교 급식실 대기 시간을 줄이기 위한 문제를 하위 문제로 분해하고, 핵심 데이터와 처리 절차를 단계별 알고리즘으로 설계하여 서술하시오.",
  },
  {
    code: "[9음02-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "음악",
    area: "감상과 비평",
    text: "시대와 문화적 맥락 속에서 음악 작품의 구성 요소와 표현 의도를 분석하여 비평문을 작성한다.",
    keywords: ["음악 비평", "화성", "형식", "시대적 배경", "감상"],
    suggestedPrompt:
      "수업에서 감상한 시대별 음악 작품 한 곡을 선정해 가락·리듬·악기 편성의 특징이 작품의 분위기와 주제를 어떻게 드러내는지 비평하시오.",
  },
  {
    code: "[9미03-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "미술",
    area: "감상과 비평",
    text: "미술 작품과 시각 문화를 사회적·문화적 맥락과 연결하여 해석하고 자신의 관점을 비평적으로 서술한다.",
    keywords: ["시각 문화", "미술 비평", "조형 원리", "디자인", "해석"],
    suggestedPrompt:
      "일상 속 공익 광고나 현대 미술 작품 한 점을 골라 시각적 표현 요소(색채·구도·상징)가 전달하는 사회적 메시지를 분석하고 자신의 해석을 논술하시오.",
  },
  {
    code: "[9체01-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "체육",
    area: "운동과 건강 관리",
    text: "자신의 체력 수준을 진단하고 과학적 운동 원리(과부하·점진성·개별성)를 적용한 맞춤형 운동 계획을 설계한다.",
    keywords: ["체력 진단", "운동 처방", "과부하", "건강 관리", "체육"],
    suggestedPrompt:
      "자신의 PAPS 체력 측정 결과를 바탕으로 보완할 체력 요소를 정하고, 운동 원리(빈도·강도·시간)를 적용한 4주 맞춤형 운동 계획과 실천 전략을 서술하시오.",
  },
  {
    code: "[9한02-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "한문",
    area: "한문 기록의 이해와 성어",
    text: "성어와 짧은 한문 기록에 담긴 선인들의 지혜와 가치관을 이해하고 오늘날의 삶에 적용하여 서술한다.",
    keywords: ["한문", "고사성어", "한자", "전통 가치", "성찰"],
    suggestedPrompt:
      "학습한 성어(예: 역지사지, 온고지신, 과유불급) 중 하나를 골라 글자의 짜임과 유래를 풀이하고, 현대 청소년의 일상생활에 적용할 수 있는 교훈을 서술하시오.",
  },
  {
    code: "[9제2외02-03]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "제2외국어",
    area: "문화 이해와 표현",
    text: "해당 언어권의 일상 문화와 우리 문화를 비교하고, 기초 표현을 활용해 자기소개나 문화 소감을 작성한다.",
    keywords: ["제2외국어", "일본어", "중국어", "문화 비교", "기초 표현"],
    suggestedPrompt:
      "학습 중인 언어권의 식생활·인사·학교 문화 중 한 가지를 우리 문화와 비교해 공통점과 차이점을 설명하고, 문화 다양성을 존중하는 태도를 서술하시오.",
  },
  {
    code: "[9진02-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "진로와 직업",
    area: "진로 탐색과 설계",
    text: "자신의 흥미·적성·가치관을 바탕으로 변화하는 미래 직업 세계를 탐색하고 진로 설계 계획을 수립한다.",
    keywords: ["진로", "직업 탐색", "적성", "미래 사회", "진로 설계"],
    suggestedPrompt:
      "자신의 강점과 흥미를 연결해 관심 있는 미래 직업 분야를 하나 정하고, 디지털 전환 시대에 그 분야에서 요구되는 핵심 역량과 중학교 시기 실천 계획을 서술하시오.",
  },
  {
    code: "[9창체-동아리01]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "창의적 체험활동",
    area: "자율·동아리·진로",
    text: "동아리·자치 탐구 활동에서 공동의 문제를 협력적으로 해결하고 활동 성찰을 통해 진로 역량을 확장한다.",
    keywords: ["창체", "창의적 체험활동", "동아리", "학생 자치", "진로 탐구"],
    suggestedPrompt:
      "동아리 또는 학생 자치 프로젝트에서 자신이 주도한 탐구 과정과 협업 중 어려움을 해결한 경험, 이를 통해 성장한 역량을 구체적으로 서술하시오.",
  },

  // ==================== 고등학교 (high: 33개 교과 전부 커버) ====================
  {
    code: "[10공국1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통국어",
    area: "쓰기",
    text: "논증의 타당성과 자료의 신뢰성을 점검하며 사회적 쟁점에 대해 설득력 있는 비평문이나 논설문을 작성한다.",
    keywords: ["공국", "논증", "비평문", "사회적 쟁점", "신뢰성", "타당성"],
    suggestedPrompt:
      "생성형 AI가 만든 창작물의 저작권 인정 여부를 둘러싼 쟁점을 정리하고, 창작자 권리와 기술 혁신의 균형 관점에서 자신의 논지를 500자 내외로 논술하시오.",
  },
  {
    code: "[10공국2-02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통국어",
    area: "문학",
    text: "문학 작품이 사회·문화적 맥락과 맺는 관계를 탐구하고, 작품의 주제를 오늘날의 관점에서 비판적으로 재해석한다.",
    keywords: ["공국", "문학 비평", "사회문화적 맥락", "주제 재해석", "서술형"],
    suggestedPrompt:
      "제시된 현대 소설의 인물 갈등이 당대 사회 구조와 어떻게 연결되는지 분석하고, 오늘날 우리 사회의 문제와 비교하여 작품의 현재적 의의를 논술하시오.",
  },
  {
    code: "[10공수1-02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통수학",
    area: "방정식과 부등식",
    text: "이차함수의 그래프와 직선의 위치 관계를 판별식을 활용하여 분석하고 조건을 만족하는 미지수의 범위를 구한다.",
    keywords: ["공수", "이차함수", "판별식", "직선", "위치 관계", "수학 논술"],
    suggestedPrompt:
      "이차함수 $y = x^2 - 4x + k$의 그래프가 직선 $y = 2x - 1$과 서로 다른 두 점에서 만나기 위한 실수 $k$의 값의 범위를 판별식 $D > 0$을 이용해 풀이 과정과 함께 논리적으로 서술하시오.",
  },
  {
    code: "[10공수2-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통수학",
    area: "함수와 그래프",
    text: "함수의 합성 및 역함수의 의미를 이해하고, 역함수가 존재할 조건(일대일대응)을 그래프와 수식으로 논증한다.",
    keywords: ["공수", "역함수", "일대일대응", "합성함수", "증명"],
    suggestedPrompt:
      "함수 $f(x)$가 역함수를 갖기 위해 일대일대응이어야 하는 이유를 정의역과 공역의 대응 관계로 설명하고, $f(x) = 2x + 3$의 역함수 $f^{-1}(x)$를 구하는 과정을 서술하시오.",
  },
  {
    code: "[10공영1-03-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통영어",
    area: "쓰기",
    text: "사회적·학술적 주제에 대해 자신의 주장을 뒷받침하는 근거와 예시를 갖춘 영문 에세이를 작성한다.",
    keywords: ["공영", "영어 에세이", "논증 글쓰기", "주장", "근거"],
    suggestedPrompt:
      "Write an argumentative paragraph (100-130 words) discussing whether schools should adopt AI tutoring systems, supporting your thesis with two specific reasons and one counterargument.",
  },
  {
    code: "[10통사1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합사회",
    area: "자연환경과 인간",
    text: "기후 변화와 생태계 파괴 등 환경 문제 해결을 위한 정부·기업·시민사회의 역할을 분석하고 정책 대안을 제시한다.",
    keywords: ["통사", "통합사회", "환경 정책", "ESG", "탄소세", "시민사회"],
    suggestedPrompt:
      "탄소국경조정제도(CBAM)와 탄소세 도입이 국내 산업과 소비자에게 미치는 영향을 분석하고, 정의로운 전환을 위한 정부·기업·시민의 협력 방안을 논술하시오.",
  },
  {
    code: "[10통사2-02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합사회",
    area: "사회 정의와 불평등",
    text: "다양한 정의관(자유주의적·공동체주의적 정의관)의 특징을 비교하고, 사회 불평등 문제 해결에 적용한다.",
    keywords: ["통사", "정의관", "롤스", "차등의 원칙", "사회 불평등", "복지"],
    suggestedPrompt:
      "지역 간 교육·의료 인프라 격차 문제를 롤스의 정의론(기회균등과 차등의 원칙) 관점에서 분석하고, 공정한 자원 배분 정책을 제안하시오.",
  },
  {
    code: "[10통사2-04-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합사회",
    area: "시장경제와 지속가능발전",
    text: "시장 실패의 원인을 파악하고, 외부 효과와 공공재 문제 해결을 위한 정부 개입의 필요성과 한계를 평가한다.",
    keywords: ["통사", "시장 실패", "외부 효과", "공공재", "정부 개입"],
    suggestedPrompt:
      "환경 오염을 부정적 외부 효과로 설명하고, 배출권 거래제와 환경세 중 더 효과적이라고 판단하는 정책 수단을 근거와 한계까지 포함해 비교 논술하시오.",
  },
  {
    code: "[10통과1-02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합과학",
    area: "물질과 규칙성",
    text: "이온 결합과 공유 결합의 형성 원리를 전자 배치로 설명하고, 결합 방식에 따른 물질의 성질 차이를 비교한다.",
    keywords: ["통과", "화학 결합", "이온 결합", "공유 결합", "옥텟 규칙", "전기 전도성"],
    suggestedPrompt:
      "염화나트륨($\\text{NaCl}$)과 설탕($\\text{C}_{12}\\text{H}_{22}\\text{O}_{11}$) 수용액의 전기 전도성 차이를 화학 결합 방식과 수용액 내 입자 상태로 비교하여 설명하시오.",
  },
  {
    code: "[10통과2-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합과학",
    area: "생태계와 환경",
    text: "지구 환경 변화(엘니뇨·지구 온난화)의 메커니즘을 대기·해양 상호작용으로 분석하고 생태계 영향을 예측한다.",
    keywords: ["통과", "엘니뇨", "대기 대순환", "온실가스", "에너지 평형"],
    suggestedPrompt:
      "엘니뇨 발생 시 동태평양과 서태평양의 무역풍·해수면 온도·강수량 변화를 대기-해양 상호작용 원리로 설명하고, 어업 및 농업에 미치는 영향을 서술하시오.",
  },
  {
    code: "[10통과2-04-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합과학",
    area: "발전과 신재생에너지",
    text: "전자기 유도 현상을 바탕으로 발전기의 원리를 설명하고, 신재생에너지 전환 과정의 기술적·사회적 과제를 평가한다.",
    keywords: ["통과", "전자기 유도", "패러데이", "발전기", "에너지 전환", "ESS"],
    suggestedPrompt:
      "풍력·태양광 발전의 간헐성 문제를 해결하기 위한 에너지 저장 장치(ESS) 및 스마트 그리드의 역할을 설명하고, 전력망 전환의 기술적 과제를 논술하시오.",
  },
  {
    code: "[10한사1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "한국사",
    area: "근대 국민 국가 수립",
    text: "개항 이후 근대화 추진 세력(개화파·위정척사파·동학 농민군)의 지향점을 사료로 비교하고 역사적 의의를 평가한다.",
    keywords: ["한사", "한국사", "개화파", "동학 농민 운동", "근대화", "사료 비평"],
    suggestedPrompt:
      "갑신정변의 개혁 정강과 동학 농민군의 폐정 개혁안을 비교하여 두 운동이 지향한 사회 변혁의 성격과 역사적 한계를 사료 근거를 들어 논술하시오.",
  },
  {
    code: "[10과탐1-02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "과학탐구실험",
    area: "생활 속 과학 탐구",
    text: "생활 속 문제를 과학적으로 탐구하기 위해 변인을 통제한 실험을 설계하고, 오차 원인을 분석하여 결론을 도출한다.",
    keywords: ["과탐실", "과학탐구실험", "변인 통제", "가설 설정", "오차 분석", "실험 보고서"],
    suggestedPrompt:
      "일상생활의 탐구 주제(예: 용기 재질별 보온 효과 비교)에 대해 독립변인·종속변인·통제변인을 명확히 설계하고, 예상되는 실험 오차와 개선 방안을 서술하시오.",
  },
  {
    code: "[10정03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "정보",
    area: "인공지능과 데이터",
    text: "기계학습 모델의 편향성 원인을 데이터 수집·전처리 관점에서 분석하고 공정한 AI 설계 방안을 제안한다.",
    keywords: ["정보", "기계학습", "데이터 편향", "AI 공정성", "데이터 과학", "인공지능"],
    suggestedPrompt:
      "채용이나 추천 알고리즘에서 학습 데이터 편향이 사회적 불공정을 유발하는 과정을 설명하고, 데이터 수집 및 평가 지표 개선 방안을 서술하시오.",
  },

  // --- 고등학교 국어·수학·영어 선택 ---
  {
    code: "[12문학02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "문학",
    area: "문학의 수용과 생산",
    text: "문학 작품의 서사·표현 방식과 시대적 맥락을 유기적으로 분석하여 주체적인 비평적 관점을 서술한다.",
    keywords: ["문학", "시", "소설", "화자", "서술자", "작품 비평"],
    suggestedPrompt:
      "제시된 현대 시의 화자가 대상에 취하는 태도와 역설·반어 표현의 효과를 분석하고, 작품이 오늘날 독자에게 던지는 성찰의 의미를 논술하시오.",
  },
  {
    code: "[12독작02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "독서와 작문",
    area: "주제 통합적 독서와 논증 작문",
    text: "동일한 화제를 다룬 여러 글을 비교·통합하여 읽고, 신뢰할 수 있는 자료를 인용해 논리적인 보고서나 논설문을 쓴다.",
    keywords: ["독작", "독서와 작문", "주제 통합적 독서", "비평", "논설문"],
    suggestedPrompt:
      "기후 기술 낙관론과 소비 절감 중심론의 두 제시문을 비교·요약하고, 두 관점의 한계를 보완하는 통합적 대안을 논리적으로 서술하시오.",
  },
  {
    code: "[12화언01-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "화법과 언어",
    area: "의사소통과 담화 분석",
    text: "담화 맥락과 청중을 고려하여 설득 전략을 분석하고, 언어 표현의 정확성과 윤리성을 점검하여 논증적으로 표현한다.",
    keywords: ["화언", "화법과 언어", "담화", "설득 전략", "논리적 오류", "언어 윤리"],
    suggestedPrompt:
      "제시된 연설문 또는 토론 발언에 사용된 설득 전략(이성·감성·신뢰)과 논리적 오류를 찾아 분석하고, 더 공정하고 설득력 있는 표현으로 수정·제안하시오.",
  },
  {
    code: "[12대수01-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "대수",
    area: "지수함수와 로그함수",
    text: "지수함수와 로그함수의 성질을 이해하고, 반감기·복리·pH 등 실생활 변화 모델을 수식으로 해석한다.",
    keywords: ["대수", "지수함수", "로그함수", "반감기", "수열", "모델링"],
    suggestedPrompt:
      "방사성 동위원소의 잔존량이 $N(t) = N_0 \\left(\\frac{1}{2}\\right)^{\\frac{t}{T}}$로 줄어들 때, 잔존량이 처음의 $25\\%$가 되는 시간 $t$를 로그 성질을 이용해 유도하고 의미를 설명하시오.",
  },
  {
    code: "[12미적Ⅰ02-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "미적분Ⅰ",
    area: "미분법의 활용",
    text: "도함수를 활용하여 함수의 증가·감소와 극대·극소를 판정하고, 실생활 최적화 문제를 논리적으로 해결한다.",
    keywords: ["미적분1", "미적분Ⅰ", "도함수", "극값", "최적화", "평균변화율"],
    suggestedPrompt:
      "둘레가 $40\\text{m}$인 직사각형 텃밭의 넓이 $S(x) = x(20-x)$가 최대가 되는 가로 길이 $x$를 도함수 $S'(x) = 0$ 및 부호 변화를 이용해 증명하고 풀이 과정을 서술하시오.",
  },
  {
    code: "[12확통02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "확률과 통계",
    area: "조건부확률",
    text: "조건부확률의 의미를 이해하고, 이를 활용하여 의학 진단·데이터 분석 등 실생활 의사 결정 문제를 해결한다.",
    keywords: ["확통", "조건부확률", "베이즈 정리", "기저율", "통계적 추론"],
    suggestedPrompt:
      "유병률이 $1\\%$인 질병에 대해 민감도 $95\\%$, 특이도 $90\\%$인 진단 키트에서 양성 판정을 받았을 때 실제 질병에 걸렸을 조건부확률 $P(D|+)$를 구하고, 그 결과가 갖는 통계적 의미를 해석하시오.",
  },
  {
    code: "[12미적Ⅱ02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "미적분Ⅱ",
    area: "여러 가지 함수의 미분과 적분",
    text: "지수·로그·삼각함수의 미분법과 정적분을 활용하여 곡선의 넓이나 변화율 문제를 정밀하게 논증한다.",
    keywords: ["미적분2", "미적분Ⅱ", "초월함수", "정적분", "변화율", "치환적분"],
    suggestedPrompt:
      "함수 $f(x) = e^{-x}\\sin x$의 도함수를 곱의 미분법으로 구하고, 구간 $[0, \\pi]$에서 함수의 증감과 극값을 풀이 과정과 함께 논리적으로 서술하시오.",
  },
  {
    code: "[12기하02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "기하",
    area: "평면벡터와 공간도형",
    text: "벡터의 내적과 이차곡선의 기하학적 성질을 이해하고, 도형이나 물리적 힘의 합성을 논리적으로 설명한다.",
    keywords: ["기하", "벡터", "내적", "이차곡선", "포물선", "공간도형"],
    suggestedPrompt:
      "두 평면벡터 $\\vec{a}, \\vec{b}$가 수직일 필요충분조건이 $\\vec{a} \\cdot \\vec{b} = 0$임을 내적의 정의로 설명하고, 포물선의 반사 성질이 실생활(안테나·조명)에 활용되는 원리를 서술하시오.",
  },
  {
    code: "[12영Ⅰ02-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "영어Ⅰ",
    area: "읽기와 쓰기 통합",
    text: "다양한 주제의 영문 지문에서 핵심 논지와 세부 근거를 파악하고, 요약 및 자신의 견해를 영어로 논리적으로 작성한다.",
    keywords: ["영어1", "영어Ⅰ", "영문 요약", "비판적 읽기", "영작"],
    suggestedPrompt:
      "Summarize the main argument of the passage about digital minimalism in 2 sentences, and write your own opinion (60-80 words) with one concrete example from daily life.",
  },
  {
    code: "[12영Ⅱ02-05]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "영어Ⅱ",
    area: "심화 에세이 쓰기",
    text: "학술적·글로벌 쟁점에 대한 영문 자료를 분석하고, 반론을 고려한 설득력 있는 영문 에세이를 작성한다.",
    keywords: ["영어2", "영어Ⅱ", "글로벌 쟁점", "에세이", "반론"],
    suggestedPrompt:
      "Write a well-structured paragraph (100-130 words) evaluating the benefits and risks of autonomous vehicles, including a balanced conclusion.",
  },
  {
    code: "[12영독02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "영어 독해와 작문",
    area: "비판적 독해와 논증 작문",
    text: "복합적인 영문 텍스트의 논리 구조를 분석하고, 통계·사례 근거를 통합하여 설득력 있는 영문 글을 작성한다.",
    keywords: ["영독작", "영어 독해와 작문", "논증 작문", "데이터 해석", "에세이"],
    suggestedPrompt:
      "Based on the given chart on renewable energy adoption, write a short analytical report (100-140 words) describing the key trend and proposing one policy recommendation.",
  },

  // --- 고등학교 사회·과학 선택 ---
  {
    code: "[12정치02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "정치",
    area: "민주주의와 정치 과정",
    text: "선거 제도와 정당·시민 참여의 원리를 분석하고, 대표성과 책임성을 높이기 위한 제도 개선 방안을 논증한다.",
    keywords: ["정치", "선거 제도", "비례대표", "민주주의", "시민 참여"],
    suggestedPrompt:
      "소선거구제와 비례대표제가 유권자 표심의 대표성과 정국 안정성에 미치는 영향을 비교하고, 청년·시민의 정치 참여를 확대할 제도적 방안을 논술하시오.",
  },
  {
    code: "[12법사02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "법과 사회",
    area: "기본권과 법적 분쟁 해결",
    text: "헌법상 기본권 충돌 사례와 민사·형사 법 원리를 적용하여 합리적이고 공정한 법적 해결 기준을 논증한다.",
    keywords: ["법과 사회", "법사", "기본권", "표현의 자유", "개인정보", "죄형법정주의"],
    suggestedPrompt:
      "온라인 플랫폼에서 표현의 자유와 타인의 인격권(명예·개인정보)이 충돌하는 사례를 들고, 과잉금지 원칙을 적용해 균형 있는 법적 판단 기준을 서술하시오.",
  },
  {
    code: "[12경제02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "경제",
    area: "시장 균형과 거시경제 정책",
    text: "수요·공급의 가격 탄력성과 통화·재정 정책의 파급 경로를 분석하여 경제 현안의 대안을 평가한다.",
    keywords: ["경제", "수요 공급", "탄력성", "인플레이션", "금리", "재정 정책"],
    suggestedPrompt:
      "물가 상승(인플레이션) 국면에서 중앙은행의 기준금리 인상이 소비·투자·가계부채에 미치는 영향을 분석하고, 취약계층 충격을 완화할 보완 정책을 논술하시오.",
  },
  {
    code: "[12사문02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "사회·문화",
    area: "사회 불평등과 사회 변동",
    text: "기능론과 갈등론 관점에서 사회 불평등 현상을 비교 분석하고, 자료 해석을 통해 사회 이동성과 복지 정책을 평가한다.",
    keywords: ["사문", "사회문화", "사회·문화", "기능론", "갈등론", "사회 계층", "복지"],
    suggestedPrompt:
      "세대 간 계층 이동성 통계 자료를 기능론과 갈등론의 관점에서 각각 해석하고, 디지털 격차로 인한 신빈곤 문제를 완화할 사회 보장 정책을 논술하시오.",
  },
  {
    code: "[12세사03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "세계사",
    area: "근대 세계의 형성과 교류",
    text: "산업 혁명과 시민 혁명이 근대 사회 구조와 국제 질서에 미친 영향을 사료를 바탕으로 다각도로 분석한다.",
    keywords: ["세계사", "세사", "산업 혁명", "시민 혁명", "인권 선언", "제국주의"],
    suggestedPrompt:
      "프랑스 인권 선언 사료에 담긴 자유·평등 이념의 역사적 의의와 당대 적용상의 한계를 분석하고, 산업 혁명 이후 노동권 확장 운동과의 연관성을 서술하시오.",
  },
  {
    code: "[12윤사02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로선택",
    subject: "윤리와 사상",
    area: "동서양 윤리 사상과 현대 적용",
    text: "칸트 의무론과 공리주의(또는 유교·불교·도가 윤리)의 도덕 판단 원리를 비교하고 현대 윤리 쟁점에 적용한다.",
    keywords: ["윤사", "윤리와 사상", "칸트", "공리주의", "의무론", "도덕 철학"],
    suggestedPrompt:
      "자율주행차의 긴급 회피 알고리즘 설계 문제를 칸트의 의무론과 밀의 공리주의 관점에서 비교 분석하고, 자신이 지지하는 윤리적 원칙을 논증하시오.",
  },
  {
    code: "[12물리01-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "물리학",
    area: "역학과 에너지",
    text: "운동량 보존 법칙과 충격량을 이해하고 충돌 현상에서 안전장치의 작동 원리를 정량적으로 설명한다.",
    keywords: ["물리", "물리학", "운동량", "충격량", "에너지 보존", "안전장치"],
    suggestedPrompt:
      "자동차 에어백과 범퍼가 탑승자가 받는 평균 힘 $F = \\frac{\\Delta p}{\\Delta t}$를 줄이는 원리를 충격량과 충돌 시간의 관계로 설명하고, 운동량 보존과의 차이를 서술하시오.",
  },
  {
    code: "[12화학02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "화학",
    area: "화학 평형",
    text: "르샤틀리에 원리를 적용하여 농도·온도·압력 변화에 따른 화학 평형 이동 방향을 예측하고 산업 공정에 적용한다.",
    keywords: ["화학", "화학 평형", "르샤틀리에", "하버-보슈", "반응 속도"],
    suggestedPrompt:
      "암모니아 합성 반응($\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3, \\Delta H < 0$)에서 높은 수득률을 얻기 위한 온도·압력 조건을 르샤틀리에 원리로 설명하고, 실제 공정에서 적정 온도를 유지하는 이유를 반응 속도와 연관 지어 서술하시오.",
  },
  {
    code: "[12생과03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "생명과학",
    area: "항상성과 몸의 조절",
    text: "호르몬의 음성 피드백 조절 원리를 이해하고 혈당량·체온·삼투압 유지 과정을 통합적으로 설명한다.",
    keywords: ["생명과학", "생물", "생과", "항상성", "음성 피드백", "인슐린", "호르몬"],
    suggestedPrompt:
      "식사 직후 혈당량이 상승했을 때 이자와 간에서 일어나는 인슐린의 작용과 음성 피드백 조절 과정을 단계적으로 서술하고, 제1형·제2형 당뇨병의 기전 차이를 비교하시오.",
  },
  {
    code: "[12지과02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "지구과학",
    area: "판 구조론과 기후 변화",
    text: "판의 경계에서 일어나는 지질 현상과 지구의 복사 평형·기후 변화 요인을 관측 자료로 해석하여 설명한다.",
    keywords: ["지구과학", "지학", "지과", "판 구조론", "복사 평형", "기후 변화", "해류"],
    suggestedPrompt:
      "극지방 빙하 면적 감소가 지표 반사율(알베도)과 지구 복사 평형에 미치는 양의 피드백 과정을 설명하고, 심층 해류 순환 약화가 중위도 기후에 줄 수 있는 영향을 서술하시오.",
  },

  // --- 고등학교 예체능·창체 ---
  {
    code: "[12체01-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "체육",
    area: "스포츠 과학과 평생 건강",
    text: "운동 생리학·역학 원리를 스포츠 수행에 적용하고, 공정성과 공동체 가치를 실천하는 스포츠 문화를 성찰한다.",
    keywords: ["체육", "스포츠 과학", "운동 역학", "트레이닝", "페어플레이"],
    suggestedPrompt:
      "자신이 선택한 스포츠 종목의 핵심 동작에 작용하는 운동 역학 원리(무게중심·작용반작용 등)를 설명하고, 부상 예방 및 경기력 향상 훈련 계획을 서술하시오.",
  },
  {
    code: "[12음02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "음악",
    area: "음악 비평과 사회",
    text: "음악이 시대적·사회적 맥락과 맺는 관계를 탐구하고, 음악적 요소를 근거로 깊이 있는 비평문을 작성한다.",
    keywords: ["음악", "음악 비평", "매체 음악", "대중음악", "사회적 맥락"],
    suggestedPrompt:
      "영화 음악이나 시대적 메시지를 담은 음악 작품 한 곡을 선정해 선율·화성·음색의 변화가 서사와 감정 전달에 어떤 역할을 하는지 구체적으로 비평하시오.",
  },
  {
    code: "[12미03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 일반선택",
    subject: "미술",
    area: "시각 문화 비평과 디자인",
    text: "현대 미술 및 공공 디자인의 사회적 역할을 탐구하고, 미적 가치와 지속가능성 관점에서 작품을 비평한다.",
    keywords: ["미술", "공공 디자인", "현대 미술", "유니버설 디자인", "비평"],
    suggestedPrompt:
      "유니버설 디자인이나 친환경 공공 디자인 사례를 하나 분석하고, 우리 학교나 지역사회 공간을 개선하기 위한 디자인 기획 의도와 조형 원리를 서술하시오.",
  },
  {
    code: "[12창체-진로01]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "창의적 체험활동",
    area: "자율·동아리·진로 탐구",
    text: "자신의 진로·학업 관심 분야와 연계된 심화 탐구 주제를 설정하고, 탐구 과정과 사회적 의의를 논리적으로 성찰한다.",
    keywords: ["창체", "창의적 체험활동", "진로 탐구", "동아리", "자율활동", "세특"],
    suggestedPrompt:
      "자신의 진로 관심 분야와 연결해 이번 학기 수행한 자율·동아리 탐구 주제의 문제의식, 탐구 방법, 핵심 결론 및 후속 탐구 계획을 400자 내외로 서술하시오.",
  },
];

const QUERY_ALIASES: Record<string, string> = {
  통사: "통합사회",
  통과: "통합과학",
  과탐실: "과학탐구실험",
  공국: "공통국어",
  공수: "공통수학",
  공영: "공통영어",
  한사: "한국사",
  확통: "확률과 통계",
  사문: "사회·문화",
  윤사: "윤리와 사상",
  세사: "세계사",
  법사: "법과 사회",
  독작: "독서와 작문",
  화언: "화법과 언어",
  영독작: "영어 독해와 작문",
  물리: "물리학",
  생물: "생명과학",
  생과: "생명과학",
  지학: "지구과학",
  지과: "지구과학",
  기가: "기술·가정",
  창체: "창의적 체험활동",
  초등: "초등",
  중학: "중학교",
  중등: "중학교",
  고등: "고등학교",
};

const CONCEPT_SYNONYMS: Record<string, string[]> = {
  의사소통: ["소통", "대화", "토의", "토론", "발표", "경청", "말하기", "듣기", "담화", "표현"],
  소통: ["의사소통", "대화", "토의", "토론", "경청", "공감"],
  글쓰기: ["쓰기", "작문", "논술", "논설문", "문단", "에세이", "비평문"],
  문제해결: ["해결방안", "해결방법", "대안", "알고리즘", "문제분해"],
  토론: ["토의", "입론", "반박", "논증", "설득", "주장", "의사소통"],
  협력: ["협업", "모둠", "팀", "공동체", "타협", "배려", "페어플레이"],
  환경: ["기후", "생태계", "플라스틱", "탄소", "에너지", "지속가능", "온난화"],
  디지털: ["인공지능", "ai", "정보", "알고리즘", "온라인", "매체", "컴퓨팅"],
  민주: ["민주주의", "인권", "헌법", "선거", "자치", "시민", "기본권"],
  통계: ["그래프", "자료", "확률", "평균", "표준편차", "데이터"],
  탐구: ["실험", "관찰", "조사", "분석", "사료", "변인"],
  비평: ["감상", "비판적", "해석", "평가", "문학"],
  건강: ["체력", "운동", "스포츠", "트레이닝", "안전"],
};

function compactText(val: string): string {
  return val.toLowerCase().replace(/[\s·\-()[\]]+/g, "");
}

export function getSubjectsForLevel(schoolLevel?: SchoolLevel): string[] {
  const filtered = schoolLevel
    ? CURRICULUM_STANDARDS_2022.filter((s) => s.schoolLevel === schoolLevel)
    : CURRICULUM_STANDARDS_2022;
  return Array.from(new Set(filtered.map((s) => s.subject)));
}

export interface SearchStandardsOptions {
  query?: string;
  schoolLevel?: SchoolLevel | "all";
  subject?: string;
  limit?: number;
}

export interface SmartSearchStandardsResult {
  items: CurriculumStandard[];
  expandedScope: "exact" | "all_subjects" | "all_levels";
}

function runRawSearch(
  pool: CurriculumStandard[],
  query: string,
  limit: number
): CurriculumStandard[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return pool.slice(0, limit);
  }

  const rawTokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const scored = pool
    .map((item) => {
      const codeCompact = compactText(item.code);
      const subjectCompact = compactText(item.subject);
      const areaCompact = compactText(item.area);
      const textCompact = compactText(item.text);
      const kwCompact = compactText(item.keywords.join(" "));
      const gradeCompact = compactText(item.gradeBand);
      const promptCompact = compactText(item.suggestedPrompt);
      const haystack = `${codeCompact} ${subjectCompact} ${areaCompact} ${textCompact} ${kwCompact} ${gradeCompact} ${promptCompact}`;

      let score = 0;
      for (const rawTok of rawTokens) {
        const mapped = QUERY_ALIASES[rawTok] ?? rawTok;
        const tokCompact = compactText(rawTok);
        const mappedCompact = compactText(mapped);
        if (!tokCompact) continue;

        const synonyms = (
          CONCEPT_SYNONYMS[tokCompact] ??
          CONCEPT_SYNONYMS[mappedCompact] ??
          []
        ).map(compactText);

        const matchesDirect = (target: string) =>
          target.includes(tokCompact) ||
          (mappedCompact !== tokCompact && target.includes(mappedCompact));

        const matchesSynonym = (target: string) =>
          synonyms.some((syn) => syn && target.includes(syn));

        if (!matchesDirect(haystack) && !matchesSynonym(haystack)) {
          return { item, score: -1 };
        }

        if (matchesDirect(codeCompact)) score += 14;
        if (matchesDirect(subjectCompact)) score += 10;
        if (matchesDirect(areaCompact)) score += 7;
        if (matchesDirect(kwCompact)) score += 7;
        if (matchesDirect(textCompact)) score += 5;
        if (matchesDirect(promptCompact)) score += 2;

        // Lower-weight semantic synonym matches keep direct hits on top while surfacing related standards
        if (!matchesDirect(haystack) && matchesSynonym(haystack)) {
          if (matchesSynonym(areaCompact) || matchesSynonym(kwCompact)) score += 3;
          else score += 2;
        }
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.item);
}

/**
 * Smart search with automatic scope expansion:
 * 1) Searches within (schoolLevel + subject)
 * 2) If query is non-empty and 0 matches found in a specific subject, expands to all subjects in schoolLevel
 * 3) If still 0 matches found in a specific schoolLevel, expands to all school levels
 */
export function searchCurriculumStandardsSmart(
  options: SearchStandardsOptions = {}
): SmartSearchStandardsResult {
  const { query = "", schoolLevel = "all", subject = "all", limit = 30 } = options;

  const filterByLevel = (lv: SchoolLevel | "all") =>
    lv === "all"
      ? CURRICULUM_STANDARDS_2022
      : CURRICULUM_STANDARDS_2022.filter((item) => item.schoolLevel === lv);

  const filterBySubject = (pool: CurriculumStandard[], subj: string) => {
    if (!subj || subj === "all") return pool;
    const subjCompact = compactText(subj);
    return pool.filter((item) => compactText(item.subject).includes(subjCompact));
  };

  const levelPool = filterByLevel(schoolLevel);
  const exactPool = filterBySubject(levelPool, subject);
  const exactItems = runRawSearch(exactPool, query, limit);

  if (exactItems.length > 0 || !query.trim()) {
    return { items: exactItems, expandedScope: "exact" };
  }

  // Fallback 1: expand subject filter within the same schoolLevel
  if (subject && subject !== "all") {
    const sameLevelItems = runRawSearch(levelPool, query, limit);
    if (sameLevelItems.length > 0) {
      return { items: sameLevelItems, expandedScope: "all_subjects" };
    }
  }

  // Fallback 2: expand across all school levels
  if (schoolLevel !== "all") {
    const allLevelItems = runRawSearch(CURRICULUM_STANDARDS_2022, query, limit);
    if (allLevelItems.length > 0) {
      return { items: allLevelItems, expandedScope: "all_levels" };
    }
  }

  return { items: [], expandedScope: "exact" };
}

/**
 * Deterministic instant search over embedded 2022 Revised Korean National Curriculum standards.
 */
export function searchCurriculumStandards(
  options: SearchStandardsOptions = {}
): CurriculumStandard[] {
  const { query = "", schoolLevel = "all", subject = "", limit = 30 } = options;

  let pool = CURRICULUM_STANDARDS_2022;
  if (schoolLevel !== "all") {
    pool = pool.filter((item) => item.schoolLevel === schoolLevel);
  }
  if (subject && subject !== "all") {
    const subjCompact = compactText(subject);
    pool = pool.filter((item) => compactText(item.subject).includes(subjCompact));
  }

  return runRawSearch(pool, query, limit);
}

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
 * 2022 개정 교육과정 초·중·고 핵심 서·논술형 평가 연계 성취기준 내장 DB
 */
export const CURRICULUM_STANDARDS_2022: CurriculumStandard[] = [
  // ==================== 초등학교 (elementary) ====================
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
    keywords: ["발표", "토의", "토론", "경청", "매체 자료"],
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
    keywords: ["민주주의", "다수결", "대화", "타협", "의사 결정"],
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
    keywords: ["디지털 시민성", "정보 통신 윤리", "저작권", "사이버 폭력"],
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
    keywords: ["인공지능", "AI 윤리", "알고리즘", "디지털"],
    suggestedPrompt:
      "우리 생활에서 인공지능이 편리하게 쓰이는 사례 한 가지와, 인공지능을 사용할 때 주의해야 할 점 한 가지를 근거를 들어 써 봅시다.",
  },

  // ==================== 중학교 (middle) ====================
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
    keywords: ["토론", "논제", "입론", "반박", "논리"],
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
    code: "[9사(역사)05-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "역사",
    area: "근현대사",
    text: "3·1 운동의 전개 과정과 역사적 의의를 사료를 바탕으로 분석하고 대한민국 임시 정부 수립과의 관련성을 설명한다.",
    keywords: ["3·1 운동", "사료 분석", "임시 정부", "독립운동"],
    suggestedPrompt:
      "기미독립선언서 사료에 나타난 민족 자결의 정신과 비폭력 저항의 의미를 분석하고, 3·1 운동이 대한민국 임시 정부 수립에 미친 영향을 서술하시오.",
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
    code: "[9정03-02]",
    schoolLevel: "middle",
    gradeBand: "중학교 1~3학년",
    subject: "정보",
    area: "알고리즘과 프로그래밍",
    text: "실생활 문제를 분해하고 추상화하여 효율적인 알고리즘으로 설계하고 그 타당성을 설명한다.",
    keywords: ["컴퓨팅 사고력", "추상화", "알고리즘", "문제 분해"],
    suggestedPrompt:
      "학교 급식실 대기 시간을 줄이기 위한 문제를 하위 문제로 분해하고, 핵심 데이터와 처리 절차를 단계별 알고리즘으로 설계하여 서술하시오.",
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

  // ==================== 고등학교 (high) ====================
  {
    code: "[10공국1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통국어",
    area: "쓰기",
    text: "논증의 타당성과 자료의 신뢰성을 점검하며 사회적 쟁점에 대해 설득력 있는 비평문이나 논설문을 작성한다.",
    keywords: ["논증", "비평문", "사회적 쟁점", "신뢰성", "타당성"],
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
    keywords: ["문학 비평", "사회문화적 맥락", "주제 재해석", "서술형"],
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
    keywords: ["이차함수", "판별식", "직선", "위치 관계", "수학 논술"],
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
    keywords: ["역함수", "일대일대응", "합성함수", "증명"],
    suggestedPrompt:
      "함수 $f(x)$가 역함수를 갖기 위해 일대일대응이어야 하는 이유를 정의역과 공역의 대응 관계로 설명하고, $f(x) = 2x + 3$의 역함수 $f^{-1}(x)$를 구하는 과정을 서술하시오.",
  },
  {
    code: "[10통사1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "통합사회",
    area: "자연환경과 인간",
    text: "기후 변화와 생태계 파괴 등 환경 문제 해결을 위한 정부·기업·시민사회의 역할을 분석하고 정책 대안을 제시한다.",
    keywords: ["통합사회", "환경 정책", "ESG", "탄소세", "시민사회"],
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
    keywords: ["정의관", "롤스", "차등의 원칙", "사회 불평등", "복지"],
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
    keywords: ["시장 실패", "외부 효과", "공공재", "정부 개입"],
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
    keywords: ["화학 결합", "이온 결합", "공유 결합", "옥텟 규칙", "전기 전도성"],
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
    keywords: ["엘니뇨", "대기 대순환", "온실가스", "에너지 평형"],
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
    keywords: ["전자기 유도", "패러데이", "발전기", "에너지 전환", "ESS"],
    suggestedPrompt:
      "풍력·태양광 발전의 간헐성 문제를 해결하기 위한 에너지 저장 장치(ESS) 및 스마트 그리드의 역할을 설명하고, 전력망 전환의 기술적 과제를 논술하시오.",
  },
  {
    code: "[10공영1-03-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "공통영어",
    area: "쓰기",
    text: "사회적·학술적 주제에 대해 자신의 주장을 뒷받침하는 근거와 예시를 갖춘 영문 에세이를 작성한다.",
    keywords: ["영어 에세이", "논증 글쓰기", "주장", "근거"],
    suggestedPrompt:
      "Write an argumentative paragraph (100-130 words) discussing whether schools should adopt AI tutoring systems, supporting your thesis with two specific reasons and one counterargument.",
  },
  {
    code: "[10한사1-03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "한국사",
    area: "근대 국민 국가 수립",
    text: "개항 이후 근대화 추진 세력(개화파·위정척사파·동학 농민군)의 지향점을 사료로 비교하고 역사적 의의를 평가한다.",
    keywords: ["개화파", "동학 농민 운동", "근대화", "사료 비평"],
    suggestedPrompt:
      "갑신정변의 개혁 정강과 동학 농민군의 폐정 개혁안을 비교하여 두 운동이 지향한 사회 변혁의 성격과 역사적 한계를 사료 근거를 들어 논술하시오.",
  },
  {
    code: "[10정03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 공통",
    subject: "정보",
    area: "인공지능과 데이터",
    text: "기계학습 모델의 편향성 원인을 데이터 수집·전처리 관점에서 분석하고 공정한 AI 설계 방안을 제안한다.",
    keywords: ["기계학습", "데이터 편향", "AI 공정성", "데이터 과학"],
    suggestedPrompt:
      "채용이나 추천 알고리즘에서 학습 데이터 편향이 사회적 불공정을 유발하는 과정을 설명하고, 데이터 수집 및 평가 지표 개선 방안을 서술하시오.",
  },
  {
    code: "[12확통02-03]",
    schoolLevel: "high",
    gradeBand: "고등학교 진로/선택",
    subject: "확률과 통계",
    area: "조건부확률",
    text: "조건부확률의 의미를 이해하고, 이를 활용하여 의학 진단·데이터 분석 등 실생활 의사 결정 문제를 해결한다.",
    keywords: ["조건부확률", "베이즈 정리", "기저율", "통계적 추론"],
    suggestedPrompt:
      "유병률이 $1\\%$인 질병에 대해 민감도 $95\\%$, 특이도 $90\\%$인 진단 키트에서 양성 판정을 받았을 때 실제 질병에 걸렸을 조건부확률 $P(D|+) $를 구하고, 그 결과가 갖는 통계적 의미를 해석하시오.",
  },
  {
    code: "[12물리01-04]",
    schoolLevel: "high",
    gradeBand: "고등학교 선택",
    subject: "물리학",
    area: "역학과 에너지",
    text: "운동량 보존 법칙과 충격량을 이해하고 충돌 현상에서 안전장치의 작동 원리를 정량적으로 설명한다.",
    keywords: ["운동량", "충격량", "에너지 보존", "안전장치"],
    suggestedPrompt:
      "자동차 에어백과 범퍼가 탑승자가 받는 평균 힘 $F = \\frac{\\Delta p}{\\Delta t}$를 줄이는 원리를 충격량과 충돌 시간의 관계로 설명하고, 운동량 보존과의 차이를 서술하시오.",
  },
  {
    code: "[12화학02-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 선택",
    subject: "화학",
    area: "화학 평형",
    text: "르샤틀리에 원리를 적용하여 농도·온도·압력 변화에 따른 화학 평형 이동 방향을 예측하고 산업 공정에 적용한다.",
    keywords: ["화학 평형", "르샤틀리에", "하버-보슈", "반응 속도"],
    suggestedPrompt:
      "암모니아 합성 반응($\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3, \\Delta H < 0$)에서 높은 수득률을 얻기 위한 온도·압력 조건을 르샤틀리에 원리로 설명하고, 실제 공정에서 적정 온도를 유지하는 이유를 반응 속도와 연관 지어 서술하시오.",
  },
  {
    code: "[12생과03-02]",
    schoolLevel: "high",
    gradeBand: "고등학교 선택",
    subject: "생명과학",
    area: "항상성과 몸의 조절",
    text: "호르몬의 음성 피드백 조절 원리를 이해하고 혈당량·체온·삼투압 유지 과정을 통합적으로 설명한다.",
    keywords: ["항상성", "음성 피드백", "인슐린", "글루카곤", "호르몬"],
    suggestedPrompt:
      "식사 직후 혈당량이 상승했을 때 이자와 간에서 일어나는 인슐린의 작용과 음성 피드백 조절 과정을 단계적으로 서술하고, 제1형·제2형 당뇨병의 기전 차이를 비교하시오.",
  },
];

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

/**
 * Deterministic instant search over embedded 2022 Revised Korean National Curriculum standards.
 */
export function searchCurriculumStandards(
  options: SearchStandardsOptions = {}
): CurriculumStandard[] {
  const { query = "", schoolLevel = "all", subject = "", limit = 20 } = options;

  let pool = CURRICULUM_STANDARDS_2022;
  if (schoolLevel !== "all") {
    pool = pool.filter((item) => item.schoolLevel === schoolLevel);
  }
  if (subject && subject !== "all") {
    const subjLower = subject.trim().toLowerCase();
    pool = pool.filter((item) => item.subject.toLowerCase().includes(subjLower));
  }

  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return pool.slice(0, limit);
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const scored = pool
    .map((item) => {
      const codeLower = item.code.toLowerCase();
      const subjectLower = item.subject.toLowerCase();
      const areaLower = item.area.toLowerCase();
      const textLower = item.text.toLowerCase();
      const kwJoined = item.keywords.join(" ").toLowerCase();
      const haystack = `${codeLower} ${subjectLower} ${areaLower} ${textLower} ${kwJoined} ${item.gradeBand.toLowerCase()}`;

      let score = 0;
      for (const tok of tokens) {
        if (!haystack.includes(tok)) {
          return { item, score: -1 };
        }
        if (codeLower.includes(tok)) score += 10;
        if (subjectLower.includes(tok)) score += 6;
        if (areaLower.includes(tok)) score += 4;
        if (kwJoined.includes(tok)) score += 4;
        if (textLower.includes(tok)) score += 2;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.item);
}

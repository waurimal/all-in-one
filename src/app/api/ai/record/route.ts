import { NextResponse } from "next/server";
import {
  extractJsonFromText,
  getGeminiClient,
  getProModelName,
} from "@/lib/ai/gemini";
import { StudentRecordRequestSchema, StudentRecordResponseSchema } from "@/lib/ai/schemas";
import { validateNeisRecord } from "@/lib/neis/engine";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = StudentRecordRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "학생부 초안 요청 데이터가 올바르지 않습니다.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const client = getGeminiClient();

    if (!client) {
      const summaries = input.assessmentsSummary;
      const mainAssessment = summaries[0];
      const avgRatio =
        summaries.length > 0
          ? summaries.reduce((acc, s) => acc + s.totalScore / Math.max(1, s.maxScore), 0) /
            summaries.length
          : 0.8;

      const slotNumMatch = input.anonymousLabel.match(/\d+/);
      const slotNum = slotNumMatch ? Number.parseInt(slotNumMatch[0], 10) : 1;
      const avoidCount = input.avoidPhrases.length;
      const variant = (slotNum + avoidCount) % 5;

      const titleList = summaries
        .slice(0, 2)
        .map((s) => `'${s.title.replace(/\s*\(1차 완료\)/, "")}'`)
        .join(" 및 ");

      const openingVariants = [
        `${input.subject} 교과 탐구 과정 중 ${titleList || "서·논술형 수행평가"}에서 핵심 성취기준을 일상 문제와 긴밀히 연결하여 다각도로 분석함.`,
        `${titleList || "핵심 탐구 과제"} 활동에 성실히 참여하여 교과 개념을 정밀하게 적용하고 자신의 논지를 체계적으로 구조화함.`,
        `${input.subject} 수행평가(${titleList || "교과 논술"})에서 자료와 통계적 근거를 비판적으로 해석하며 현안의 구조적 원인을 탐색함.`,
        `학기 중 진행된 ${titleList || "서술형 탐구 평가"}에서 문제 상황을 스스로 분해하고 실현 가능한 대안을 논리적으로 도출하는 역량을 보임.`,
        `${titleList || "주제 탐구 활동"}을 통해 ${input.subject}의 핵심 원리를 실생활 맥락에 적용하고 타당한 근거로 설득력 있게 서술함.`,
      ];

      const multiGrowthClause =
        summaries.length >= 2
          ? ` 특히 ${summaries.length}차례의 누적 수행평가를 거치며 자료 해석과 논거 제시의 정밀도가 한층 심화되는 성장 과정을 보임.`
          : "";

      const bodyVariantsHigh = [
        "구체적 사례와 정량적 근거를 토대로 개인적 실천과 제도적 대안을 균형 있게 제시하며 탁월한 문제 해결 역량을 발휘함.",
        "주장과 근거 사이의 논리적 인과 관계를 명료하게 구성하고 교과 개념을 지역사회 맥락으로 확장하는 깊이가 돋보임.",
        "제시된 자료의 추세와 핵심 원인을 정확히 포착하여 설득력 있는 대안을 체계적으로 서술하는 교과 문해력이 우수함.",
      ];

      const bodyVariantsMid = [
        "핵심 개념을 중심으로 문제 상황을 이해하고 일상 속 실천 방안을 스스로 탐색하여 표현함. 교사의 피드백을 수용하여 근거의 구체성을 보완하려는 적극적인 태도와 점진적인 성장 가능성을 보임.",
        "주어진 탐구 질문의 요지를 파악하고 생활 주변의 사례를 연결해 자신의 생각을 성실히 정리함. 보완 안내를 바탕으로 사회적·제도적 관점으로 시야를 넓혀 가는 발전적 학습 태도를 보임.",
      ];

      const bodyText =
        avgRatio >= 0.82
          ? bodyVariantsHigh[(slotNum + avoidCount) % bodyVariantsHigh.length]
          : bodyVariantsMid[(slotNum + avoidCount) % bodyVariantsMid.length];

      const memoSnippet =
        input.teacherMemos.length > 0
          ? ` 또한 수업 활동 중 ${input.teacherMemos
              .slice(0, 2)
              .map((m) => m.replace(/[.함음임]+$/, ""))
              .join(", ")}하는 등 자기주도적 탐구 태도가 드러남.`
          : "";

      const draftContent =
        `${openingVariants[variant]} ${bodyText}${multiGrowthClause}${memoSnippet}`.trim();
      const neisCheck = validateNeisRecord(draftContent, input.maxBytes);

      return NextResponse.json({
        mode: "demo",
        draftContent,
        neisCheck,
      });
    }

    const categoryMap = {
      subject_setuk: "과목별 세부능력 및 특기사항(세특)",
      elementary_subject: "초등 교과학습발달상황",
      creative_activity: "창의적 체험활동 특기사항",
      behavior_opinion: "행동특성 및 종합의견",
    };

    const targetMinBytes = Math.round(input.maxBytes * 0.55);
    const targetMaxBytes = Math.round(input.maxBytes * 0.92);

    const prompt = `당신은 대한민국 초·중·고 학교생활기록부(NEIS) 기재요령을 완벽히 숙지한 교육 전문가입니다.
아래 익명 학생(${input.anonymousLabel})의 누적 수행평가 결과(${input.assessmentsSummary.length}건)와 교사 관찰 메모를 종합하여 '${categoryMap[input.category]}' 초안을 작성하세요.

[필수 준수 규칙 — 반드시 지키세요]
1. 문체: 반드시 명사형 종결어미('~함.', '~음.', '~보임.', '~드러냄.')로 끝맺고, 주어(학생 이름, '학생은')를 생략해 자연스럽게 서술하세요.
2. 분량: NEIS UTF-8 바이트 기준(한글 3byte, 영문·공백 1byte) 약 ${targetMinBytes}~${targetMaxBytes} byte 이내 (절대 ${input.maxBytes} byte 초과 금지).
3. 기재 금지사항 절대 배제: 특정 대학명, 공인어학시험(TOEIC 등), 교외 수상/외부 대회, 학원·과외 등 사교육, 특정 기업·상호명, 부모 직업/가족 정보, 부정적 단정 표현.
4. 추측 금지 및 다중 평가 종합: 아래 여러 수행평가 전사 답안, 채점 근거, 교사 수시 관찰 메모에 실제로 나타난 구체적 역량과 학기 중 성장 흐름을 유기적으로 엮어 작성하세요.
${
  input.avoidPhrases.length > 0
    ? `5. 차별화: 같은 반 다른 학생과 중복되지 않도록 다음 표현 패턴은 피해서 완전히 새로운 어휘와 문장 구조로 서술하세요: ${input.avoidPhrases.join(" / ")}`
    : ""
}

[과목] ${input.subject}
[누적 수행평가 근거]
${JSON.stringify(input.assessmentsSummary, null, 2)}
[교사 수시 관찰 메모]
${JSON.stringify(input.teacherMemos, null, 2)}

[출력 JSON 형식]
{
  "draftContent": "NEIS 기재요령을 준수한 학생부 초안 본문"
}`;

    const response = await client.models.generateContent({
      model: getProModelName(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.55,
      },
    });

    const json = extractJsonFromText(response.text ?? "");
    const validated = StudentRecordResponseSchema.parse(json);
    const neisCheck = validateNeisRecord(validated.draftContent, input.maxBytes);

    return NextResponse.json({
      mode: "gemini",
      draftContent: validated.draftContent,
      neisCheck,
    });
  } catch (error) {
    console.error("[API /ai/record]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "학생부 초안 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

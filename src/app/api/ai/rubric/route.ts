import { NextResponse } from "next/server";
import {
  extractJsonFromText,
  getFlashModelName,
  getGeminiClient,
} from "@/lib/ai/gemini";
import { RubricRequestSchema, RubricResponseSchema } from "@/lib/ai/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RubricRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "루브릭 요청 형식이 올바르지 않습니다.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const client = getGeminiClient();

    if (!client) {
      // Local demo mode fallback so the workflow runs smoothly before setting GEMINI_API_KEY
      const c1 = Math.max(1, Math.round(input.totalMaxScore * 0.3));
      const c2 = Math.max(1, Math.round(input.totalMaxScore * 0.4));
      const c3 = Math.max(1, input.totalMaxScore - c1 - c2);

      const demoRubric = {
        totalMaxScore: input.totalMaxScore,
        modelAnswer: `[모범답안 초안] ${input.subject} 성취기준(${input.achievementStandardCode || "핵심 개념"})에 근거하여 문항의 핵심 원인을 명확히 밝히고, 구체적인 사례와 논리적 근거를 들어 해결 방안 또는 주장을 타당하게 서술한다.`,
        partialCreditGuide:
          "핵심 용어와 표현이 정확히 일치하지 않더라도 문맥상 개념 이해가 확인되면 중간 단계 부분점수를 인정한다. 근거가 1가지만 제시된 경우 논리 전개 항목에서 부분점수를 부여한다.",
        criteria: [
          {
            id: "crit_1",
            title: "핵심 개념 이해 및 문제 인식",
            maxScore: c1,
            keywords: ["핵심 개념", "원인", "근거"],
            levels: [
              { label: "상", score: c1, description: "성취기준의 핵심 개념과 문항의 요구사항을 정확하게 파악하여 서술함." },
              { label: "중", score: Math.max(1, Math.round(c1 * 0.6)), description: "기본 개념은 이해했으나 설명이 다소 일반적이거나 일부 누락됨." },
              { label: "하", score: 0, description: "핵심 개념 이해가 부족하거나 문항 의도와 맞지 않음." },
            ],
          },
          {
            id: "crit_2",
            title: "구체적 내용 전개 및 적용",
            maxScore: c2,
            keywords: ["구체적 사례", "해결 방안", "적용"],
            levels: [
              { label: "상", score: c2, description: "문항에서 요구한 조건을 모두 충족하며 구체적 사례나 방안을 타당하게 제시함." },
              { label: "중", score: Math.max(1, Math.round(c2 * 0.5)), description: "조건 중 일부만 충족하거나 실행·설명 내용이 추상적임." },
              { label: "하", score: 0, description: "단편적 진술에 그치거나 조건을 충족하지 못함." },
            ],
          },
          {
            id: "crit_3",
            title: "논리성 및 표현의 명확성",
            maxScore: c3,
            keywords: ["인과관계", "구조화", "타당성"],
            levels: [
              { label: "상", score: c3, description: "주장과 근거가 논리적으로 긴밀하게 연결되고 문장이 명료함." },
              { label: "중", score: Math.max(1, Math.round(c3 * 0.6)), description: "전반적 흐름은 이해되나 근거 연결이 부분적으로 약함." },
              { label: "하", score: 0, description: "문장 간 논리적 비약이 크거나 완결성이 부족함." },
            ],
          },
        ],
      };

      return NextResponse.json({ mode: "demo", rubric: demoRubric });
    }

    const schoolMap = { elementary: "초등학교", middle: "중학교", high: "고등학교" };
    const prompt = `당신은 대한민국 ${schoolMap[input.schoolLevel]} 교육과정 및 서·논술형 수행평가 전문가입니다.
아래 평가 정보를 바탕으로 공정하고 일관성 있는 채점기준표(루브릭)를 JSON으로 작성하세요.

[평가 정보]
- 학교급/학년: ${schoolMap[input.schoolLevel]} ${input.grade}
- 과목: ${input.subject}
- 성취기준: ${input.achievementStandardCode} ${input.achievementStandardText}
- 평가 문항: ${input.promptQuestion}
- 척도 유형: ${input.scaleType}
- 총점: ${input.totalMaxScore}점

[출력 JSON 형식 — 반드시 아래 키를 정확히 지키세요]
{
  "totalMaxScore": ${input.totalMaxScore},
  "modelAnswer": "모범답안 (한국어)",
  "partialCreditGuide": "부분점수 및 유사 표현 인정 가이드",
  "criteria": [
    {
      "id": "crit_1",
      "title": "평가 요소명",
      "maxScore": 숫자,
      "keywords": ["핵심키워드1", "핵심키워드2"],
      "levels": [
        { "label": "상", "score": 숫자, "description": "구체적 관찰 가능한 기준" },
        { "label": "중", "score": 숫자, "description": "구체적 관찰 가능한 기준" },
        { "label": "하", "score": 숫자, "description": "구체적 관찰 가능한 기준" }
      ]
    }
  ]
}
반드시 criteria의 maxScore 합이 totalMaxScore(${input.totalMaxScore})와 정확히 일치해야 합니다.`;

    const response = await client.models.generateContent({
      model: getFlashModelName(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    });

    const rawText = response.text ?? "";
    const json = extractJsonFromText(rawText);
    const validated = RubricResponseSchema.parse(json);

    return NextResponse.json({ mode: "gemini", rubric: validated });
  } catch (error) {
    console.error("[API /ai/rubric]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "루브릭 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

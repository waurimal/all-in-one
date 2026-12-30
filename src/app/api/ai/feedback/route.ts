import { NextResponse } from "next/server";
import {
  extractJsonFromText,
  getFlashModelName,
  getGeminiClient,
} from "@/lib/ai/gemini";
import { FeedbackRequestSchema, FeedbackResponseSchema } from "@/lib/ai/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = FeedbackRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "피드백 요청 데이터가 올바르지 않습니다.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const client = getGeminiClient();

    if (!client) {
      const ratio = input.grading.totalScore / Math.max(1, input.rubric.totalMaxScore);
      const tonePrefix =
        input.tone === "elementary_warm"
          ? "스스로 생각을 차근차근 글로 잘 정리했어요! "
          : input.tone === "high_analytical"
            ? "논제의 핵심 쟁점을 구조적으로 파악한 점이 돋보입니다. "
            : "문항의 핵심 주제를 이해하고 자신의 생각을 잘 서술했습니다. ";

      const strength =
        ratio >= 0.85
          ? `${tonePrefix}특히 원인 분석과 구체적인 해결 방안을 근거와 연결해 설득력 있게 표현한 점이 매우 우수합니다.`
          : `${tonePrefix}문제의 핵심을 정확히 짚어내고 실천 방안을 자신의 언어로 표현하려는 시도가 좋습니다.`;

      const improvement =
        ratio >= 0.85
          ? "제시한 해결 방안의 실행 과정에서 발생할 수 있는 한계나 반론까지 함께 검토하면 한 단계 더 깊이 있는 논술이 됩니다."
          : "개인적 실천뿐 아니라 제도·정책 등 사회적 차원의 구체적 사례를 한 가지 더 덧붙이면 근거가 훨씬 탄탄해집니다.";

      const tip =
        input.tone === "elementary_warm"
          ? "다음 글쓰기에서는 '왜 그렇게 생각했는지' 이유를 한 문장 더 적어 보세요!"
          : "주장-근거-구체적 사례 3단 구조로 개요를 먼저 잡고 서술하는 연습을 권장합니다.";

      return NextResponse.json({
        mode: "demo",
        feedback: {
          strength,
          improvement,
          tip,
          fullText: `[잘한 점] ${strength}\n[보완할 점] ${improvement}\n[학습 팁] ${tip}`,
        },
      });
    }

    const toneGuide = {
      elementary_warm: "초등학생 눈높이에 맞춰 따뜻하고 쉬운 존댓말 격려 톤으로 작성",
      middle_coaching: "중학생에게 강점을 인정하고 구체적 개선 방법을 안내하는 코칭 톤으로 작성",
      high_analytical: "고등학생에게 논리 구조, 근거 타당성, 심화 탐구 방향을 제시하는 분석적 톤으로 작성",
    };

    const prompt = `당신은 대한민국 ${input.subject} 교사입니다. 아래 채점 근거를 바탕으로 학생에게 전달할 개별 피드백을 JSON으로 작성하세요.
학생 실명 대신 자연스러운 2인칭(학생/여러분 없이 자연스럽게)으로 작성하세요.

[피드백 톤] ${toneGuide[input.tone]}
[문항] ${input.promptQuestion}
[채점 결과] 총점 ${input.grading.totalScore}/${input.rubric.totalMaxScore}
[전사 답안] ${input.grading.transcribedText}
[항목별 채점 근거] ${JSON.stringify(input.grading.criterionScores)}

[출력 JSON 형식]
{
  "strength": "잘한 점 (답안 근거 기반 1~2문장)",
  "improvement": "보완할 점 (루브릭 미충족 요소 기반 1~2문장)",
  "tip": "다음 학습을 위한 실천 팁 (1문장)",
  "fullText": "학생에게 바로 전달할 수 있는 자연스러운 종합 피드백 문단"
}`;

    const response = await client.models.generateContent({
      model: getFlashModelName(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    });

    const json = extractJsonFromText(response.text ?? "");
    const validated = FeedbackResponseSchema.parse(json);

    return NextResponse.json({ mode: "gemini", feedback: validated });
  } catch (error) {
    console.error("[API /ai/feedback]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "피드백 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

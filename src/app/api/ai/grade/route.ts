import { NextResponse } from "next/server";
import {
  extractJsonFromText,
  getGeminiClient,
  getProModelName,
  parseDataUrlToInlinePart,
} from "@/lib/ai/gemini";
import { GradeRequestSchema, GradeResponseSchema } from "@/lib/ai/schemas";

const DEMO_TRANSCRIPTS = [
  "플라스틱 쓰레기 문제는 일회용품의 무분별한 사용과 분리배출 미흡에서 비롯된다. 첫째, 학교와 지역사회에서 다회용기 사용을 의무화해야 한다. 둘째, 분리배출 표기를 직관적으로 개선해 재활용률을 높여야 한다. 실제로 급식실과 매점에서 텀블러 캠페인을 운영한 결과 일회용 컵 배출량이 크게 줄어들었다.",
  "환경 오염의 원인은 사람들이 플라스틱을 너무 많이 쓰기 때문이다. 그래서 다회용기를 쓰고 분리수거를 잘 해야 한다. 정부도 규제를 강화하면 좋을 것 같다.",
  "미세플라스틱은 해양 생태계를 파괴하고 먹이사슬을 통해 인간의 건강까지 위협한다. 해결 방안으로 첫째, 생분해성 친환경 포장재에 대한 세제 혜택을 확대해 기업 참여를 이끌어야 한다. 둘째, 소비자 차원에서 리필 스테이션 이용을 일상화하고 과대포장 제품 불매로 시장 변화를 유도해야 한다.",
  "플라스틱은 편리하지만 썩지 않아서 문제다. 재활용을 열심히 하고 일회용 빨대를 쓰지 말아야 한다. (후반부 필체 흐림으로 판독 주의 필요)",
  "일회용 플라스틱의 과잉 소비는 온실가스 배출과 토양·해양 오염을 동시에 가속한다. 이를 해결하려면 생산 단계에서 재질 단일화를 의무화하고, 소비 단계에서는 보증금제를 확대하여 회수율을 높여야 한다. 또한 청소년 대상 환경 실천 교육을 정규 교과와 연계해 지속 가능한 습관을 길러야 한다.",
];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = GradeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "채점 요청 데이터가 올바르지 않습니다.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const client = getGeminiClient();

    if (!client) {
      // Deterministic demo mode grading aligned to the teacher's rubric & calibration count
      const slotNumMatch = input.anonymousLabel.match(/\d+/);
      const slotIdx = slotNumMatch ? (Number.parseInt(slotNumMatch[0], 10) - 1) % 5 : 0;
      const transcript = DEMO_TRANSCRIPTS[Math.max(0, slotIdx)];
      const tierRatios = [0.95, 0.62, 1.0, 0.55, 0.92];
      const ratio = tierRatios[Math.max(0, slotIdx)];

      const criterionScores = input.rubric.criteria.map((c, idx) => {
        const score = Math.min(c.maxScore, Math.max(0, Math.round(c.maxScore * ratio)));
        const quote =
          transcript.split(".")[idx]?.trim() || transcript.slice(0, 42).trim();
        return {
          criterionId: c.id,
          score,
          evidenceQuote: `"${quote}"`,
          reasoning:
            ratio >= 0.9
              ? `${c.title} 항목의 핵심 요구사항과 구체적 근거가 명확히 드러남.`
              : ratio >= 0.6
                ? `${c.title} 항목의 기본 방향은 타당하나 구체적 근거 또는 사회적 차원 보완이 필요함.`
                : `${c.title} 항목 서술이 간략하고 필체 판독이 일부 모호하여 교사 확인이 필요함.`,
        };
      });

      const totalScore = criterionScores.reduce((acc, s) => acc + s.score, 0);
      const needsTeacherReview = slotIdx === 1 || slotIdx === 3;
      const result = {
        transcribedText: transcript,
        legibility: slotIdx === 3 ? ("low" as const) : ("high" as const),
        criterionScores,
        totalScore,
        needsTeacherReview,
        reviewReason:
          slotIdx === 3
            ? "후반부 손글씨 흐림 및 경계선 부분점수 여부 교사 확인 권장"
            : slotIdx === 1
              ? "사회적(제도적) 해결 방안의 구체성이 경계선에 있어 부분점수 확인 권장"
              : "",
      };

      return NextResponse.json({
        mode: "demo",
        calibrationAppliedCount: input.calibrationExamples.length,
        grading: result,
      });
    }

    const calibrationSection =
      input.calibrationExamples.length > 0
        ? `\n[교사 확정 캘리브레이션 표본 (반드시 이 엄격도와 부분점수 기준을 일관되게 따르세요)]\n${JSON.stringify(
            input.calibrationExamples,
            null,
            2
          )}\n`
        : "";

    const promptText = `당신은 대한민국 교사의 서·논술형 수행평가 채점을 보조하는 공정한 평가 전문가입니다.
첨부된 이미지는 상단 개인정보(이름/학번)가 마스킹된 ${input.anonymousLabel}의 손글씨 답안입니다.
손글씨 문장뿐만 아니라 수식(LaTeX로 표기)이나 도표가 있다면 함께 정확히 판독해 채점하세요.

[과목] ${input.subject}
[평가 문항] ${input.promptQuestion}
[루브릭]
${JSON.stringify(input.rubric, null, 2)}
${calibrationSection}
[지침]
1. 답안 이미지의 내용을 최대한 원문 그대로 전사(transcribedText)하세요. 판독이 불확실한 글자는 [판독불확실]로 표시하세요.
2. 각 루브릭 criterionId마다 답안에서 근거 문구(evidenceQuote)를 인용하고, 부여 점수(score)와 사유(reasoning)를 작성하세요.
3. 악필·흐림으로 판독이 모호하거나 부분점수 경계선에 해당하는 경우 반드시 needsTeacherReview를 true로 설정하고 reviewReason을 구체적으로 적으세요.
4. 학생 실명을 추측하거나 기재하지 마세요.

[출력 JSON 형식]
{
  "transcribedText": "손글씨 전사 텍스트",
  "legibility": "high" | "medium" | "low",
  "criterionScores": [
    {
      "criterionId": "crit_1",
      "score": 숫자,
      "evidenceQuote": "답안에서 인용한 표현",
      "reasoning": "점수 부여 근거"
    }
  ],
  "totalScore": 숫자,
  "needsTeacherReview": true | false,
  "reviewReason": "교사 검토 필요 사유 (불필요 시 빈 문자열)"
}`;

    const imageParts = input.maskedImageDataUrls.map(parseDataUrlToInlinePart);
    const response = await client.models.generateContent({
      model: getProModelName(),
      contents: [{ role: "user", parts: [{ text: promptText }, ...imageParts] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.15,
      },
    });

    const json = extractJsonFromText(response.text ?? "");
    const validated = GradeResponseSchema.parse(json);

    return NextResponse.json({
      mode: "gemini",
      calibrationAppliedCount: input.calibrationExamples.length,
      grading: validated,
    });
  } catch (error) {
    console.error("[API /ai/grade]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 채점 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

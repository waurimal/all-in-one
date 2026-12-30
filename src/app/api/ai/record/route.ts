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
      const mainAssessment = input.assessmentsSummary[0];
      const scoreRatio = mainAssessment
        ? mainAssessment.totalScore / Math.max(1, mainAssessment.maxScore)
        : 0.8;
      const memoSnippet =
        input.teacherMemos.length > 0
          ? ` 또한 수업 활동 중 ${input.teacherMemos[0].replace(/\.$/, "")}하는 등 자기주도적 탐구 태도가 돋보임.`
          : "";

      const slotNumMatch = input.anonymousLabel.match(/\d+/);
      const variant = slotNumMatch ? Number.parseInt(slotNumMatch[0], 10) % 3 : 0;

      const openingVariants = [
        `${input.subject} 서·논술형 수행평가에서 '${mainAssessment?.title ?? "교과 탐구 주제"}'를 바탕으로 일상의 문제를 성취기준과 연계해 다각도로 분석함.`,
        `'${mainAssessment?.title ?? "핵심 탐구 과제"}' 활동에 성실히 참여하여 핵심 개념을 정확히 적용하고 자신의 관점을 체계적으로 정리함.`,
        `${input.subject} 교과 탐구 과정에서 자료를 비판적으로 해석하며 '${mainAssessment?.title ?? "환경·사회 현안"}'의 구조적 원인을 탐색함.`,
      ];

      const bodyText =
        scoreRatio >= 0.85
          ? "구체적 사례와 논리적 근거를 토대로 개인적 실천과 제도적 대안을 균형 있게 제시하며 높은 문제 해결 역량을 발휘함. 근거와 주장을 명료하게 연결하는 서술력이 우수하며 교과 개념을 실생활 맥락으로 확장하는 깊이를 보임."
          : "핵심 개념을 중심으로 문제 상황을 이해하고 일상 속 실천 방안을 스스로 탐색하여 표현함. 교사의 피드백을 수용하여 사회적·제도적 차원의 근거를 보완하려는 적극적인 학습 태도와 점진적인 성장 가능성을 보임.";

      const draftContent = `${openingVariants[variant]} ${bodyText}${memoSnippet}`.trim();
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
아래 익명 학생(${input.anonymousLabel})의 수행평가 결과와 교사 관찰 메모를 종합하여 '${categoryMap[input.category]}' 초안을 작성하세요.

[필수 준수 규칙 — 반드시 지키세요]
1. 문체: 반드시 명사형 종결어미('~함.', '~음.', '~보임.', '~드러냄.')로 끝맺고, 주어(학생 이름, '학생은')를 생략해 자연스럽게 서술하세요.
2. 분량: NEIS UTF-8 바이트 기준(한글 3byte, 영문·공백 1byte) 약 ${targetMinBytes}~${targetMaxBytes} byte 이내 (절대 ${input.maxBytes} byte 초과 금지).
3. 기재 금지사항 절대 배제: 특정 대학명, 공인어학시험(TOEIC 등), 교외 수상/외부 대회, 학원·과외 등 사교육, 특정 기업·상호명, 부모 직업/가족 정보, 부정적 단정 표현.
4. 추측 금지: 아래 수행평가 전사 답안과 채점 근거, 교사 관찰 메모에 실제로 나타난 구체적 역량과 탐구 내용만 근거로 작성하세요.
${
  input.avoidPhrases.length > 0
    ? `5. 차별화: 같은 반 다른 학생과 중복되지 않도록 다음 표현 패턴은 피해서 새로운 어휘로 서술하세요: ${input.avoidPhrases.join(" / ")}`
    : ""
}

[과목] ${input.subject}
[수행평가 종합 근거]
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

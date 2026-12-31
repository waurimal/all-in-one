import { NextResponse } from "next/server";
import {
  extractJsonFromText,
  getFlashModelName,
  getGeminiClient,
  parseDataUrlToInlinePart,
} from "@/lib/ai/gemini";
import {
  DetectHeaderRequestSchema,
  DetectHeaderResponseSchema,
} from "@/lib/ai/schemas";
import { normalizeClassName } from "@/lib/crypto/rosterVault";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = DetectHeaderRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "상단 크롭 인식 요청 데이터가 올바르지 않습니다.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const client = getGeminiClient();

    if (!client) {
      const validSet = new Set(input.validSlotNumbers);
      if (input.demoHintSlotNumber && validSet.has(input.demoHintSlotNumber)) {
        const cls = normalizeClassName(input.demoHintClassName) ?? null;
        return NextResponse.json({
          mode: "demo",
          detection: {
            detectedClassName: cls,
            detectedSlotNumber: input.demoHintSlotNumber,
            extractedHeaderText: cls
              ? `${cls} ${input.demoHintSlotNumber}번`
              : `번호: ${input.demoHintSlotNumber}번`,
            confidence: "high" as const,
            reason: "로컬 데모 모드: 상단 크롭 영역에서 반·출석번호를 판독했습니다.",
          },
        });
      }

      return NextResponse.json({
        mode: "demo",
        detection: {
          detectedClassName: null,
          detectedSlotNumber: null,
          extractedHeaderText: "",
          confidence: "low" as const,
          reason:
            "로컬 데모 모드에서는 실제 손글씨 크롭 OCR 대신 샘플 PDF 시뮬레이션만 지원합니다. GEMINI_API_KEY를 연결하면 실제 스캔본 반·학번을 자동 인식합니다.",
        },
      });
    }

    const minSlot = Math.min(...input.validSlotNumbers);
    const maxSlot = Math.max(...input.validSlotNumbers);
    const classGuide =
      input.validClassNames && input.validClassNames.length > 0
        ? `허용 반 목록은 [${input.validClassNames.join(", ")}]입니다.`
        : "반 정보가 보이면 '3반' 형식으로 추출하세요.";

    const prompt = `당신은 학교 수행평가 답안지의 상단 학번·반·이름 기입란 크롭 이미지를 판독하는 보조 AI입니다.
첨부된 이미지는 전체 답안지 중 상단 기입란만 작게 잘라낸 크롭 이미지입니다.

[목표]
1. 이미지에서 학생의 반(detectedClassName, 예: "3반")과 출석번호(detectedSlotNumber, 정수)를 각각 추출하세요.
   - 예: "2학년 3반 5번" -> detectedClassName: "3반", detectedSlotNumber: 5
   - 예: "20305" 또는 "2-3-05" -> detectedClassName: "3반", detectedSlotNumber: 5
   - ${classGuide}
   - 유효한 출석번호 범위는 ${minSlot}~${maxSlot}번이며, 허용 목록은 [${input.validSlotNumbers.join(", ")}]입니다.
2. 반이나 번호가 보이지 않거나 불명확하면 억지로 추측하지 말고 null로 반환하세요.
3. 상단 기입란에 적힌 원문 텍스트를 extractedHeaderText에 그대로 옮겨 적으세요. (브라우저 로컬에서만 명렬표와 대조합니다.)

[출력 JSON 형식]
{
  "detectedClassName": "3반" 또는 null,
  "detectedSlotNumber": 정수 또는 null,
  "extractedHeaderText": "기입란에서 읽은 텍스트",
  "confidence": "high" | "medium" | "low",
  "reason": "판독 근거 1줄 요약"
}`;

    const imagePart = parseDataUrlToInlinePart(input.cropImageDataUrl);
    const response = await client.models.generateContent({
      model: getFlashModelName(),
      contents: [{ role: "user", parts: [{ text: prompt }, imagePart] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const json = extractJsonFromText(response.text ?? "");
    const validated = DetectHeaderResponseSchema.parse(json);

    const validSet = new Set(input.validSlotNumbers);
    const safeSlotNumber =
      validated.detectedSlotNumber !== null && validSet.has(validated.detectedSlotNumber)
        ? validated.detectedSlotNumber
        : null;
    const normClass = normalizeClassName(validated.detectedClassName) ?? null;

    return NextResponse.json({
      mode: "gemini",
      detection: {
        ...validated,
        detectedClassName: normClass,
        detectedSlotNumber: safeSlotNumber,
      },
    });
  } catch (error) {
    console.error("[API /ai/detect-header]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "상단 학번 크롭 인식 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

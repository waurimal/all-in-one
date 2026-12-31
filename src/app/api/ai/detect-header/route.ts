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
      // Demo fallback (zero API key): if synthetic shuffled sample provides a demo hint, simulate Flash header crop recognition.
      const validSet = new Set(input.validSlotNumbers);
      if (input.demoHintSlotNumber && validSet.has(input.demoHintSlotNumber)) {
        return NextResponse.json({
          mode: "demo",
          detection: {
            detectedSlotNumber: input.demoHintSlotNumber,
            extractedHeaderText: `번호: ${input.demoHintSlotNumber}번`,
            confidence: "high" as const,
            reason: "로컬 데모 모드: 상단 크롭 영역에서 학생 출석번호를 판독했습니다.",
          },
        });
      }

      return NextResponse.json({
        mode: "demo",
        detection: {
          detectedSlotNumber: null,
          extractedHeaderText: "",
          confidence: "low" as const,
          reason:
            "로컬 데모 모드에서는 실제 손글씨 크롭 OCR 대신 샘플 PDF 시뮬레이션만 지원합니다. GEMINI_API_KEY를 연결하면 실제 스캔본 학번을 자동 인식합니다.",
        },
      });
    }

    const minSlot = Math.min(...input.validSlotNumbers);
    const maxSlot = Math.max(...input.validSlotNumbers);

    const prompt = `당신은 학교 수행평가 답안지의 상단 학번·이름 기입란 크롭 이미지를 판독하는 보조 AI입니다.
첨부된 이미지는 전체 답안지 중 상단 기입란만 작게 잘라낸 크롭 이미지입니다.

[목표]
1. 이미지에서 학생의 출석번호(번호)를 찾아 detectedSlotNumber(정수)로 추출하세요.
   - 예: "3번" -> 3, "20305" 또는 "2-3-05" -> 끝 두 자리 번호 5, "No.12" -> 12.
   - 유효한 출석번호 범위는 ${minSlot}~${maxSlot}번이며, 허용 목록은 [${input.validSlotNumbers.join(", ")}]입니다.
2. 번호가 안 보이거나 불명확하면 억지로 추측하지 말고 detectedSlotNumber를 null로 반환하세요.
3. 상단 기입란에 적힌 원문 텍스트(번호·이름 등)를 extractedHeaderText에 그대로 옮겨 적으세요. (브라우저 로컬에서만 명렬표와 대조합니다.)

[출력 JSON 형식]
{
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

    // Guard: ensure returned slot number actually exists in the classroom's valid list
    const validSet = new Set(input.validSlotNumbers);
    const safeSlotNumber =
      validated.detectedSlotNumber !== null && validSet.has(validated.detectedSlotNumber)
        ? validated.detectedSlotNumber
        : null;

    return NextResponse.json({
      mode: "gemini",
      detection: {
        ...validated,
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

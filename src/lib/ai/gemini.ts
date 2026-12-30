import { GoogleGenAI } from "@google/genai";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) {
    return null;
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

export function getFlashModelName(): string {
  return process.env.GEMINI_FLASH_MODEL || "gemini-2.5-flash";
}

export function getProModelName(): string {
  return process.env.GEMINI_PRO_MODEL || "gemini-2.5-pro";
}

export function parseDataUrlToInlinePart(dataUrl: string): {
  inlineData: { mimeType: string; data: string };
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("유효한 Base64 이미지 데이터 형식이 아닙니다.");
  }
  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

export function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : trimmed;
  return JSON.parse(candidate);
}

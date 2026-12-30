import { NextResponse } from "next/server";
import { getFlashModelName, getProModelName, isGeminiConfigured } from "@/lib/ai/gemini";

export async function GET() {
  return NextResponse.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    flashModel: getFlashModelName(),
    proModel: getProModelName(),
  });
}

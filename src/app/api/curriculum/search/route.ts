import { NextResponse } from "next/server";
import type { SchoolLevel } from "@/types/domain";
import {
  getFullSubjectsForLevel,
  searchFullCurriculum2022,
} from "@/lib/curriculum/fullCatalog";

const VALID_LEVELS = new Set(["all", "elementary", "middle", "high"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").slice(0, 120);
    const rawLevel = searchParams.get("level") ?? "all";
    const schoolLevel = (VALID_LEVELS.has(rawLevel) ? rawLevel : "all") as
      | SchoolLevel
      | "all";
    const subject = (searchParams.get("subject") ?? "all").slice(0, 60);
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "30", 10);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 30;

    const result = searchFullCurriculum2022({
      query,
      schoolLevel,
      subject,
      limit,
    });

    const subjects = getFullSubjectsForLevel(schoolLevel);

    return NextResponse.json(
      {
        ...result,
        subjects,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      }
    );
  } catch (error) {
    console.error("[API /curriculum/search]", error);
    return NextResponse.json(
      { error: "2022 개정 성취기준 검색 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

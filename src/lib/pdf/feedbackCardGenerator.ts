import { PDFDocument } from "pdf-lib";
import type {
  Assessment,
  Classroom,
  RosterPlaintextMap,
  Submission,
} from "@/types/domain";
import { resolveDisplayName } from "@/lib/crypto/rosterVault";
import { wrapKoreanLines } from "./qrSheetGenerator";

export type FeedbackCardLayout = "two_per_page" | "one_per_page";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawFeedbackCardSection(params: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  w: number;
  h: number;
  classroom: Classroom;
  assessment: Assessment;
  submission: Submission;
  displayName: string;
  compact: boolean;
}) {
  const { ctx, x, y, w, h, classroom, assessment, submission, displayName, compact } = params;
  const fontStack = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const feedback = submission.feedback;
  const grading = submission.grading;
  if (!feedback) return;

  // Card outer frame
  drawRoundedRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header band
  const headerH = compact ? 96 : 120;
  drawRoundedRect(ctx, x, y, w, headerH, 18);
  ctx.fillStyle = "#1e3a8a";
  ctx.fill();
  // Square bottom corners of header
  ctx.fillRect(x, y + headerH - 18, w, 18);

  const slotClass = submission.className ?? classroom.className;
  ctx.fillStyle = "#bfdbfe";
  ctx.font = `600 ${compact ? 17 : 20}px ${fontStack}`;
  ctx.fillText(
    `${classroom.year}학년도 ${classroom.semester}학기  |  ${classroom.grade} ${slotClass}  |  ${classroom.subject}`,
    x + 28,
    y + (compact ? 32 : 40)
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${compact ? 28 : 34}px ${fontStack}`;
  ctx.fillText(`${displayName}  맞춤형 수행평가 피드백`, x + 28, y + (compact ? 74 : 92));

  // Score badge on header right
  if (grading) {
    const badgeW = compact ? 156 : 186;
    const badgeH = compact ? 54 : 66;
    const bx = x + w - badgeW - 24;
    const by = y + Math.round((headerH - badgeH) / 2);
    drawRoundedRect(ctx, bx, by, badgeW, badgeH, 12);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${compact ? 26 : 32}px ${fontStack}`;
    ctx.fillText(
      `${grading.totalScore} / ${assessment.rubric.totalMaxScore}점`,
      bx + 20,
      by + (compact ? 37 : 44)
    );
  }

  let cy = y + headerH + (compact ? 26 : 36);

  // Assessment Title + Achievement Standard
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 ${compact ? 21 : 25}px ${fontStack}`;
  const titleLines = wrapKoreanLines(ctx, `평가명: ${assessment.title}`, w - 56);
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, x + 28, cy);
    cy += compact ? 28 : 34;
  }

  if (assessment.achievementStandardCode || assessment.achievementStandardText) {
    ctx.fillStyle = "#475569";
    ctx.font = `500 ${compact ? 16 : 19}px ${fontStack}`;
    const stdLines = wrapKoreanLines(
      ctx,
      `성취기준: ${assessment.achievementStandardCode} ${assessment.achievementStandardText}`,
      w - 56
    );
    for (const line of stdLines.slice(0, 2)) {
      ctx.fillText(line, x + 28, cy);
      cy += compact ? 22 : 26;
    }
  }
  cy += compact ? 10 : 18;

  // Rubric Criterion Breakdown (shown cleanly in both modes, detailed in 1-per-page)
  if (grading && assessment.rubric.criteria.length > 0) {
    const criteria = assessment.rubric.criteria;
    if (compact) {
      // Compact horizontal chips
      ctx.fillStyle = "#f8fafc";
      drawRoundedRect(ctx, x + 28, cy, w - 56, 56, 10);
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const colW = (w - 84) / Math.max(1, criteria.length);
      criteria.forEach((c, idx) => {
        const score = grading.criterionScores.find((cs) => cs.criterionId === c.id)?.score ?? 0;
        const cx = x + 42 + idx * colW;
        ctx.fillStyle = "#475569";
        ctx.font = `600 15px ${fontStack}`;
        ctx.fillText(c.title.slice(0, 14), cx, cy + 23);
        ctx.fillStyle = "#1d4ed8";
        ctx.font = `700 17px ${fontStack}`;
        ctx.fillText(`${score} / ${c.maxScore}점`, cx, cy + 45);
      });
      cy += 74;
    } else {
      // Detailed breakdown rows with progress bars
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 21px ${fontStack}`;
      ctx.fillText("채점 요소별 도달 현황", x + 28, cy);
      cy += 22;

      for (const c of criteria) {
        const scoreObj = grading.criterionScores.find((cs) => cs.criterionId === c.id);
        const score = scoreObj?.score ?? 0;
        const pct = Math.min(1, Math.max(0, score / Math.max(1, c.maxScore)));

        drawRoundedRect(ctx, x + 28, cy, w - 56, 86, 12);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#0f172a";
        ctx.font = `700 19px ${fontStack}`;
        ctx.fillText(c.title, x + 44, cy + 30);

        ctx.fillStyle = "#1d4ed8";
        ctx.font = `800 20px ${fontStack}`;
        ctx.fillText(`${score} / ${c.maxScore}점`, x + w - 148, cy + 30);

        // Progress bar
        ctx.fillStyle = "#e2e8f0";
        drawRoundedRect(ctx, x + 44, cy + 42, w - 88, 10, 5);
        ctx.fill();
        ctx.fillStyle = pct >= 0.8 ? "#10b981" : pct >= 0.5 ? "#3b82f6" : "#f59e0b";
        drawRoundedRect(ctx, x + 44, cy + 42, Math.max(10, Math.round((w - 88) * pct)), 10, 5);
        ctx.fill();

        if (scoreObj?.reasoning) {
          ctx.fillStyle = "#475569";
          ctx.font = `500 16px ${fontStack}`;
          ctx.fillText(scoreObj.reasoning.slice(0, 62), x + 44, cy + 74);
        }

        cy += 98;
      }
      cy += 12;
    }
  }

  // Three structured coaching boxes: Strength / Improvement / Study Tip
  const boxes = [
    {
      label: "잘한 점 (강점)",
      body: feedback.strength,
      bg: "#ecfdf5",
      border: "#a7f3d0",
      titleColor: "#065f46",
      textColor: "#064e3b",
    },
    {
      label: "보완할 점 (성장 포인트)",
      body: feedback.improvement,
      bg: "#fffbeb",
      border: "#fde68a",
      titleColor: "#92400e",
      textColor: "#78350f",
    },
    {
      label: "다음 학습 팁",
      body: feedback.tip,
      bg: "#eff6ff",
      border: "#bfdbfe",
      titleColor: "#1e40af",
      textColor: "#1e3a8a",
    },
  ];

  const remainingH = y + h - 66 - cy;
  const boxGap = compact ? 12 : 18;
  const eachBoxH = Math.max(compact ? 112 : 148, Math.floor((remainingH - boxGap * 2) / 3));

  for (const box of boxes) {
    drawRoundedRect(ctx, x + 28, cy, w - 56, eachBoxH, 12);
    ctx.fillStyle = box.bg;
    ctx.fill();
    ctx.strokeStyle = box.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = box.titleColor;
    ctx.font = `700 ${compact ? 18 : 21}px ${fontStack}`;
    ctx.fillText(box.label, x + 46, cy + (compact ? 30 : 36));

    ctx.fillStyle = box.textColor;
    ctx.font = `500 ${compact ? 17 : 20}px ${fontStack}`;
    const lines = wrapKoreanLines(ctx, box.body, w - 92);
    const lineH = compact ? 25 : 30;
    const maxLines = Math.max(2, Math.floor((eachBoxH - (compact ? 42 : 52)) / lineH));
    let ly = cy + (compact ? 58 : 70);
    for (const line of lines.slice(0, maxLines)) {
      ctx.fillText(line, x + 46, ly);
      ly += lineH;
    }

    cy += eachBoxH + boxGap;
  }

  // Footer
  const today = new Date().toLocaleDateString("ko-KR");
  ctx.fillStyle = "#64748b";
  ctx.font = `500 ${compact ? 15 : 17}px ${fontStack}`;
  ctx.fillText(`발급일: ${today}   |   담당 교사 확인: (서명)`, x + 28, y + h - 24);
  ctx.fillText("All-in-One 수행평가 스튜디오", x + w - (compact ? 228 : 248), y + h - 24);
}

/**
 * Generates printable Korean A4 individual or class-wide student feedback card PDFs
 * strictly inside the teacher's browser using locally decrypted real names (Zero-Knowledge).
 */
export async function generateFeedbackCardsPdf(params: {
  classroom: Classroom;
  assessment: Assessment;
  submissions: Submission[];
  rosterMap: RosterPlaintextMap | null;
  layout?: FeedbackCardLayout;
}): Promise<Uint8Array> {
  const targets = params.submissions.filter((s) => s.feedback);
  if (targets.length === 0) {
    throw new Error("피드백이 생성된 학생이 없습니다. 먼저 피드백 일괄 생성을 실행해 주세요.");
  }

  const layout = params.layout ?? "two_per_page";
  const pdfDoc = await PDFDocument.create();
  const W = 1240;
  const H = 1754;

  const resolveName = (sub: Submission) => {
    const slot = params.classroom.studentSlots.find((s) => s.studentSlotId === sub.studentSlotId);
    return slot ? resolveDisplayName(slot, params.rosterMap) : `${sub.slotNumber}번`;
  };

  if (layout === "one_per_page") {
    for (const sub of targets) {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable.");

      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, 0, W, H);

      drawFeedbackCardSection({
        ctx,
        x: 52,
        y: 52,
        w: W - 104,
        h: H - 104,
        classroom: params.classroom,
        assessment: params.assessment,
        submission: sub,
        displayName: resolveName(sub),
        compact: false,
      });

      const jpegUrl = canvas.toDataURL("image/jpeg", 0.9);
      canvas.width = 0;
      canvas.height = 0;

      const jpegImage = await pdfDoc.embedJpg(jpegUrl);
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(jpegImage, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
    return pdfDoc.save();
  }

  // Two-per-page (A4 half-sheet cuttable cards)
  for (let i = 0; i < targets.length; i += 2) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const cardH = 796;
    drawFeedbackCardSection({
      ctx,
      x: 52,
      y: 44,
      w: W - 104,
      h: cardH,
      classroom: params.classroom,
      assessment: params.assessment,
      submission: targets[i],
      displayName: resolveName(targets[i]),
      compact: true,
    });

    // Dashed cutting line in the exact vertical center
    const midY = Math.round(H / 2);
    ctx.strokeStyle = "#94a3b8";
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(36, midY);
    ctx.lineTo(W - 36, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(W / 2 - 64, midY - 14, 128, 28);
    ctx.fillStyle = "#64748b";
    ctx.font = '600 15px "Malgun Gothic", sans-serif';
    ctx.fillText("✂  절 취 선", W / 2 - 42, midY + 5);

    if (targets[i + 1]) {
      drawFeedbackCardSection({
        ctx,
        x: 52,
        y: midY + 38,
        w: W - 104,
        h: cardH,
        classroom: params.classroom,
        assessment: params.assessment,
        submission: targets[i + 1],
        displayName: resolveName(targets[i + 1]),
        compact: true,
      });
    }

    const jpegUrl = canvas.toDataURL("image/jpeg", 0.9);
    canvas.width = 0;
    canvas.height = 0;

    const jpegImage = await pdfDoc.embedJpg(jpegUrl);
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawImage(jpegImage, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }

  return pdfDoc.save();
}

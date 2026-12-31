import { PDFDocument } from "pdf-lib";
import QRCode from "qrcode";
import type { Assessment, Classroom, RosterPlaintextMap } from "@/types/domain";
import { formatSlotId, normalizeClassName } from "@/lib/crypto/rosterVault";

export const DEFAULT_QR_MASK_REGION = {
  x: 0.04,
  y: 0.03,
  width: 0.66,
  height: 0.125,
};

export interface QrPayload {
  assessmentId: string;
  className?: string;
  slotNumber: number;
  pageIndex: number;
}

/**
 * Encodes QR payload:
 * - v2 (class-aware, supports multi-class scanning): AIO|v2|<assessmentId>|<className>|<slotNumber>|<pageIndex>
 * - v1 (single-class legacy): AIO|v1|<assessmentId>|<slotNumber>|<pageIndex>
 */
export function encodeQrPayload(payload: QrPayload): string {
  const normClass = normalizeClassName(payload.className);
  if (normClass) {
    return `AIO|v2|${payload.assessmentId}|${normClass}|${payload.slotNumber}|${payload.pageIndex}`;
  }
  return `AIO|v1|${payload.assessmentId}|${payload.slotNumber}|${payload.pageIndex}`;
}

export function decodeQrPayload(raw: string): QrPayload | null {
  const parts = raw.trim().split("|");
  if (parts[0] !== "AIO") return null;

  if (parts[1] === "v2" && parts.length === 6) {
    const slotNumber = Number.parseInt(parts[4], 10);
    const pageIndex = Number.parseInt(parts[5], 10);
    if (!Number.isFinite(slotNumber) || !Number.isFinite(pageIndex)) return null;
    return {
      assessmentId: parts[2],
      className: normalizeClassName(parts[3]) ?? parts[3],
      slotNumber,
      pageIndex,
    };
  }

  if (parts[1] === "v1" && parts.length === 5) {
    const slotNumber = Number.parseInt(parts[3], 10);
    const pageIndex = Number.parseInt(parts[4], 10);
    if (!Number.isFinite(slotNumber) || !Number.isFinite(pageIndex)) return null;
    return {
      assessmentId: parts[2],
      slotNumber,
      pageIndex,
    };
  }

  return null;
}

export function wrapKoreanLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawCornerFiducials(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const m = 34;
  const len = 24;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W - m - len, m);
  ctx.lineTo(W - m, m);
  ctx.lineTo(W - m, m + len);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(m, H - m - len);
  ctx.lineTo(m, H - m);
  ctx.lineTo(m + len, H - m);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W - m - len, H - m);
  ctx.lineTo(W - m, H - m);
  ctx.lineTo(W - m, H - m - len);
  ctx.stroke();
}

async function renderSheetPageCanvas(params: {
  classroom: Classroom;
  assessment: Assessment;
  studentClassName?: string;
  slotNumber: number | null;
  studentSlotId?: string;
  studentName?: string;
  pageIndex: number;
  totalPages: number;
  includeQr: boolean;
  includeRubricSummary?: boolean;
  simulatedHandwriting?: string;
}): Promise<HTMLCanvasElement> {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const fontStack = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const effectiveClass = normalizeClassName(params.studentClassName) ?? normalizeClassName(params.classroom.className);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  drawCornerFiducials(ctx, W, H);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // Top PII header zone (matches DEFAULT_QR_MASK_REGION)
  const piiX = Math.round(W * DEFAULT_QR_MASK_REGION.x);
  const piiY = Math.round(H * DEFAULT_QR_MASK_REGION.y);
  const piiW = Math.round(W * DEFAULT_QR_MASK_REGION.width);
  const piiH = Math.round(H * DEFAULT_QR_MASK_REGION.height);

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(piiX, piiY, piiW, piiH);
  ctx.strokeStyle = "#64748b";
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(piiX, piiY, piiW, piiH);
  ctx.setLineDash([]);

  ctx.fillStyle = "#475569";
  ctx.font = `600 17px ${fontStack}`;
  ctx.fillText(
    "개인정보 기입란 (스캔 시 교사 브라우저에서 자동 마스킹되는 구역)",
    piiX + 18,
    piiY + 32
  );

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 27px ${fontStack}`;
  const classLabel = effectiveClass ?? "____반";
  const headerInfo = `${params.classroom.grade} ${classLabel}  |  ${params.classroom.subject}`;
  ctx.fillText(headerInfo, piiX + 18, piiY + 82);

  ctx.font = `600 27px ${fontStack}`;
  const nameDisplay =
    params.slotNumber !== null
      ? params.studentName
        ? `${effectiveClass ? `${effectiveClass} ` : ""}${params.slotNumber}번   ${params.studentName}`
        : `${effectiveClass ? `${effectiveClass} ` : ""}번호: ${params.slotNumber}번      이름: ___________________`
      : "반: ____반    번호: ____번    이름: _______________";
  ctx.fillText(nameDisplay, piiX + 18, piiY + 142);

  ctx.fillStyle = "#64748b";
  ctx.font = `500 17px ${fontStack}`;
  const slotIdLabel =
    params.studentSlotId ??
    (params.slotNumber !== null ? formatSlotId(params.slotNumber, effectiveClass) : null);
  const slotBadge = slotIdLabel
    ? `익명 식별 부호: ${slotIdLabel}`
    : "공용 답안지 (상단 반·번호 인식/고정분할용)";
  ctx.fillText(
    `${slotBadge}   (${params.pageIndex}/${params.totalPages}쪽)`,
    piiX + 18,
    piiY + 188
  );

  // Top-right QR block
  if (params.includeQr && params.slotNumber !== null) {
    const qrPayload = encodeQrPayload({
      assessmentId: params.assessment.id,
      className: effectiveClass,
      slotNumber: params.slotNumber,
      pageIndex: params.pageIndex,
    });
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, qrPayload, {
      width: 210,
      margin: 2,
      errorCorrectionLevel: "M",
    });
    const qrX = W - 275;
    const qrY = piiY;
    ctx.drawImage(qrCanvas, qrX, qrY, 210, 210);
    ctx.fillStyle = "#334155";
    ctx.font = `600 15px ${fontStack}`;
    ctx.fillText(
      `QR ${effectiveClass ? `${effectiveClass} ` : ""}#${params.slotNumber}-${params.pageIndex}`,
      qrX + 12,
      qrY + 230
    );
    qrCanvas.width = 0;
    qrCanvas.height = 0;
  } else {
    const boxX = W - 275;
    const boxY = piiY;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(boxX, boxY, 210, piiH);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, 210, piiH);
    ctx.fillStyle = "#475569";
    ctx.font = `600 17px ${fontStack}`;
    ctx.fillText("채점 확인란", boxX + 60, boxY + 36);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = `700 32px ${fontStack}`;
    ctx.fillText(`/ ${params.assessment.rubric.totalMaxScore}점`, boxX + 94, boxY + 148);
  }

  let cursorY = piiY + piiH + 46;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 30px ${fontStack}`;
  const titleLines = wrapKoreanLines(ctx, params.assessment.title, W - 140);
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, 68, cursorY);
    cursorY += 38;
  }

  if (params.assessment.achievementStandardCode || params.assessment.achievementStandardText) {
    ctx.fillStyle = "#475569";
    ctx.font = `500 19px ${fontStack}`;
    const stdFull = `성취기준: ${params.assessment.achievementStandardCode} ${params.assessment.achievementStandardText}`.trim();
    const stdLines = wrapKoreanLines(ctx, stdFull, W - 140);
    for (const line of stdLines.slice(0, 2)) {
      ctx.fillText(line, 68, cursorY);
      cursorY += 27;
    }
    cursorY += 8;
  }

  ctx.fillStyle = "#eff6ff";
  ctx.fillRect(68, cursorY, W - 136, 42);
  ctx.strokeStyle = "#bfdbfe";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, cursorY, W - 136, 42);
  ctx.fillStyle = "#1d4ed8";
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(
    "※ 개인정보 보호 안내: 아래 답안 본문에는 본인이나 친구의 실명을 적지 마세요.",
    86,
    cursorY + 28
  );
  cursorY += 62;

  if (params.pageIndex === 1) {
    ctx.font = `500 20px ${fontStack}`;
    const promptLines = wrapKoreanLines(ctx, params.assessment.promptQuestion, W - 180);
    const boxHeight = Math.max(96, promptLines.length * 30 + 48);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(68, cursorY, W - 136, boxHeight);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(68, cursorY, W - 136, boxHeight);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText("[평가 문항]", 88, cursorY + 32);

    ctx.font = `500 20px ${fontStack}`;
    let lineY = cursorY + 64;
    for (const line of promptLines) {
      ctx.fillText(line, 88, lineY);
      lineY += 30;
    }
    cursorY += boxHeight + 22;

    if (params.includeRubricSummary && params.assessment.rubric.criteria.length > 0) {
      const criteria = params.assessment.rubric.criteria.slice(0, 4);
      const rowH = 30;
      const rubH = 40 + criteria.length * rowH;
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(68, cursorY, W - 136, rubH);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(68, cursorY, W - 136, rubH);

      ctx.fillStyle = "#1e293b";
      ctx.font = `700 18px ${fontStack}`;
      ctx.fillText(
        `[채점 기준 요약 — 총 ${params.assessment.rubric.totalMaxScore}점]`,
        86,
        cursorY + 26
      );

      ctx.font = `500 17px ${fontStack}`;
      criteria.forEach((c, idx) => {
        const ry = cursorY + 56 + idx * rowH;
        const topDesc = c.levels[0]?.description ?? "";
        const summary = `${idx + 1}. ${c.title} (${c.maxScore}점) — ${topDesc}`.slice(0, 62);
        ctx.fillStyle = "#334155";
        ctx.fillText(summary, 86, ry);
      });
      cursorY += rubH + 24;
    } else {
      cursorY += 10;
    }
  }

  ctx.fillStyle = "#334155";
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillText("[서·논술형 답안 작성란]", 68, cursorY);
  cursorY += 18;

  const lineSpacing = 52;
  const maxLineY = H - 106;
  const lineStartY = cursorY + 34;

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  for (let y = lineStartY; y <= maxLineY; y += lineSpacing) {
    ctx.beginPath();
    ctx.moveTo(68, y);
    ctx.lineTo(W - 68, y);
    ctx.stroke();
  }

  if (params.simulatedHandwriting) {
    ctx.fillStyle = "#1e293b";
    ctx.font = `italic 500 24px ${fontStack}`;
    const hwLines = wrapKoreanLines(ctx, params.simulatedHandwriting, W - 180);
    let y = lineStartY - 11;
    for (const line of hwLines) {
      if (y > maxLineY - 10) break;
      ctx.fillText(line, 84, y);
      y += lineSpacing;
    }
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = `500 15px ${fontStack}`;
  ctx.fillText(
    `All-in-One 수행평가 스튜디오  |  ${params.classroom.year}학년도 ${params.classroom.semester}학기  |  ${params.pageIndex} / ${params.totalPages}쪽`,
    68,
    H - 64
  );

  return canvas;
}

/**
 * Generates a printable multi-page A4 QR or blank answer sheet PDF locally in the browser,
 * printing each student's exact className & unique class-aware QR code.
 */
export async function generateQrAnswerSheetPdf(params: {
  classroom: Classroom;
  assessment: Assessment;
  rosterMap: RosterPlaintextMap | null;
  includeStudentNames: boolean;
  includeQr?: boolean;
  includeRubricSummary?: boolean;
  sheetMode?: "roster" | "blank";
  blankCount?: number;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const pagesPerStudent = Math.max(1, params.assessment.pagesPerStudent);
  const sheetMode = params.sheetMode ?? "roster";

  if (sheetMode === "blank") {
    const count = Math.max(1, Math.min(60, params.blankCount ?? 5));
    for (let i = 0; i < count; i += 1) {
      for (let p = 1; p <= pagesPerStudent; p += 1) {
        const canvas = await renderSheetPageCanvas({
          classroom: params.classroom,
          assessment: params.assessment,
          slotNumber: null,
          pageIndex: p,
          totalPages: pagesPerStudent,
          includeQr: false,
          includeRubricSummary: params.includeRubricSummary,
        });
        const jpegUrl = canvas.toDataURL("image/jpeg", 0.9);
        canvas.width = 0;
        canvas.height = 0;
        const jpegImage = await pdfDoc.embedJpg(jpegUrl);
        const page = pdfDoc.addPage([595.28, 841.89]);
        page.drawImage(jpegImage, { x: 0, y: 0, width: 595.28, height: 841.89 });
      }
    }
    return pdfDoc.save();
  }

  for (const slot of params.classroom.studentSlots) {
    const studentName = params.includeStudentNames
      ? params.rosterMap?.[slot.studentSlotId]?.name
      : undefined;

    for (let p = 1; p <= pagesPerStudent; p += 1) {
      const canvas = await renderSheetPageCanvas({
        classroom: params.classroom,
        assessment: params.assessment,
        studentClassName: slot.className,
        slotNumber: slot.slotNumber,
        studentSlotId: slot.studentSlotId,
        studentName,
        pageIndex: p,
        totalPages: pagesPerStudent,
        includeQr: params.includeQr ?? true,
        includeRubricSummary: params.includeRubricSummary,
      });

      const jpegUrl = canvas.toDataURL("image/jpeg", 0.9);
      canvas.width = 0;
      canvas.height = 0;

      const jpegImage = await pdfDoc.embedJpg(jpegUrl);
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(jpegImage, {
        x: 0,
        y: 0,
        width: 595.28,
        height: 841.89,
      });
    }
  }

  return pdfDoc.save();
}

const SAMPLE_ANSWERS = [
  "플라스틱 쓰레기 문제는 일회용품의 무분별한 사용과 분리배출 미흡에서 비롯된다. 첫째, 학교와 지역사회에서 다회용기 사용을 의무화해야 한다. 둘째, 분리배출 표기를 직관적으로 개선해 재활용률을 높여야 한다. 실제로 우리 반 급식실과 매점에서 텀블러 캠페인을 운영한 결과 일회용 컵 배출량이 크게 줄어들었다.",
  "환경 오염의 원인은 사람들이 플라스틱을 너무 많이 쓰기 때문이다. 그래서 다회용기를 쓰고 분리수거를 잘 해야 한다. 정부도 규제를 강화하면 좋을 것 같다.",
  "미세플라스틱은 해양 생태계를 파괴하고 먹이사슬을 통해 결국 인간의 건강까지 위협한다. 해결 방안으로 첫째, 생분해성 친환경 포장재에 대한 세제 혜택을 확대해 기업 참여를 이끌어야 한다. 둘째, 소비자 차원에서 리필 스테이션 이용을 일상화하고 과대포장 제품 불매로 시장 변화를 유도해야 한다.",
  "플라스틱은 편리하지만 썩지 않아서 문제다. 재활용을 열심히 하고 일회용 빨대를 쓰지 말아야 한다. (글씨가 다소 흘려 쓰여 마지막 문장 판독 모호)",
  "일회용 플라스틱의 과잉 소비는 온실가스 배출과 토양·해양 오염을 동시에 가속한다. 이를 해결하려면 생산 단계에서 재질 단일화를 의무화하고, 소비 단계에서는 보증금제를 확대하여 회수율을 높여야 한다. 또한 청소년 대상 환경 실천 교육을 정규 교과와 연계해 지속 가능한 습관을 길러야 한다.",
];

export interface SampleBatchScanBundle {
  file: File;
  pageHintClassNames: Array<string | undefined>;
  pageHintSlotNumbers: number[];
}

export async function generateSampleBatchScanBundle(params: {
  classroom: Classroom;
  assessment: Assessment;
  rosterMap: RosterPlaintextMap | null;
  includeQr: boolean;
  shuffled?: boolean;
}): Promise<SampleBatchScanBundle> {
  const pdfDoc = await PDFDocument.create();
  const baseSlots = params.classroom.studentSlots.slice(0, 5);
  const shuffleOrder = [2, 0, 4, 1, 3];
  const sampleSlots = params.shuffled
    ? shuffleOrder
        .filter((idx) => idx < baseSlots.length)
        .map((idx) => baseSlots[idx])
    : baseSlots;

  const pageHintClassNames: Array<string | undefined> = [];
  const pageHintSlotNumbers: number[] = [];

  for (let i = 0; i < sampleSlots.length; i += 1) {
    const slot = sampleSlots[i];
    pageHintClassNames.push(slot.className);
    pageHintSlotNumbers.push(slot.slotNumber);
    const studentName = params.rosterMap?.[slot.studentSlotId]?.name ?? `샘플학생${slot.slotNumber}`;
    const answerIdx = (slot.slotNumber - 1) % SAMPLE_ANSWERS.length;

    const canvas = await renderSheetPageCanvas({
      classroom: params.classroom,
      assessment: params.assessment,
      studentClassName: slot.className,
      slotNumber: slot.slotNumber,
      studentSlotId: slot.studentSlotId,
      studentName,
      pageIndex: 1,
      totalPages: 1,
      includeQr: params.includeQr,
      simulatedHandwriting: SAMPLE_ANSWERS[Math.max(0, answerIdx)],
    });

    const jpegUrl = canvas.toDataURL("image/jpeg", 0.88);
    canvas.width = 0;
    canvas.height = 0;

    const jpegImage = await pdfDoc.embedJpg(jpegUrl);
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawImage(jpegImage, {
      x: 0,
      y: 0,
      width: 595.28,
      height: 841.89,
    });
  }

  const bytes = await pdfDoc.save();
  const filename = params.includeQr
    ? "sample_batch_scan_qr.pdf"
    : params.shuffled
      ? "sample_batch_scan_shuffled_standard.pdf"
      : "sample_batch_scan_standard.pdf";

  return {
    file: new File([bytes.buffer as ArrayBuffer], filename, { type: "application/pdf" }),
    pageHintClassNames,
    pageHintSlotNumbers,
  };
}

export async function generateSampleBatchScanPdf(params: {
  classroom: Classroom;
  assessment: Assessment;
  rosterMap: RosterPlaintextMap | null;
  includeQr: boolean;
}): Promise<File> {
  const bundle = await generateSampleBatchScanBundle(params);
  return bundle.file;
}

import { PDFDocument } from "pdf-lib";
import QRCode from "qrcode";
import type { Assessment, Classroom, RosterPlaintextMap } from "@/types/domain";

export const DEFAULT_QR_MASK_REGION = {
  x: 0.04,
  y: 0.03,
  width: 0.66,
  height: 0.125,
};

export interface QrPayload {
  assessmentId: string;
  slotNumber: number;
  pageIndex: number;
}

export function encodeQrPayload(payload: QrPayload): string {
  return `AIO|v1|${payload.assessmentId}|${payload.slotNumber}|${payload.pageIndex}`;
}

export function decodeQrPayload(raw: string): QrPayload | null {
  const parts = raw.trim().split("|");
  if (parts.length !== 5 || parts[0] !== "AIO" || parts[1] !== "v1") {
    return null;
  }
  const slotNumber = Number.parseInt(parts[3], 10);
  const pageIndex = Number.parseInt(parts[4], 10);
  if (!Number.isFinite(slotNumber) || !Number.isFinite(pageIndex)) {
    return null;
  }
  return {
    assessmentId: parts[2],
    slotNumber,
    pageIndex,
  };
}

function wrapKoreanLines(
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

async function renderSheetPageCanvas(params: {
  classroom: Classroom;
  assessment: Assessment;
  slotNumber: number;
  studentName?: string;
  pageIndex: number;
  totalPages: number;
  includeQr: boolean;
  simulatedHandwriting?: string;
}): Promise<HTMLCanvasElement> {
  // Crisp A4 proportion (~150 DPI for fast browser generation & sharp QR scan)
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const fontStack = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  // White paper background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Outer page guide border
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // Top PII header zone (matches DEFAULT_QR_MASK_REGION: x=0.04, y=0.03, w=0.66, h=0.125)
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
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(
    "개인정보 기입란 (스캔 시 브라우저에서 자동 마스킹되는 영역)",
    piiX + 18,
    piiY + 34
  );

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 28px ${fontStack}`;
  const headerInfo = `${params.classroom.grade} ${params.classroom.className}  |  ${params.classroom.subject}`;
  ctx.fillText(headerInfo, piiX + 18, piiY + 84);

  ctx.font = `600 28px ${fontStack}`;
  const nameDisplay = params.studentName
    ? `${params.slotNumber}번  ${params.studentName}`
    : `번호: ${params.slotNumber}번      이름: ___________________`;
  ctx.fillText(nameDisplay, piiX + 18, piiY + 144);

  ctx.fillStyle = "#64748b";
  ctx.font = `500 18px ${fontStack}`;
  ctx.fillText(
    `익명 식별 부호: STU_${String(params.slotNumber).padStart(2, "0")}  (${params.pageIndex}/${params.totalPages}쪽)`,
    piiX + 18,
    piiY + 190
  );

  // Top-right QR block (outside masking zone so QR remains readable or scanned before masking)
  if (params.includeQr) {
    const qrPayload = encodeQrPayload({
      assessmentId: params.assessment.id,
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
    ctx.font = `600 16px ${fontStack}`;
    ctx.fillText(`QR 자동분할 #${params.slotNumber}-${params.pageIndex}`, qrX + 16, qrY + 230);
    qrCanvas.width = 0;
    qrCanvas.height = 0;
  }

  // Assessment title & privacy reminder banner
  let cursorY = piiY + piiH + 46;
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(params.assessment.title, 68, cursorY);
  cursorY += 36;

  ctx.fillStyle = "#475569";
  ctx.font = `500 20px ${fontStack}`;
  ctx.fillText(
    `성취기준: [${params.assessment.achievementStandardCode}] ${params.assessment.achievementStandardText}`.slice(
      0,
      68
    ),
    68,
    cursorY
  );
  cursorY += 34;

  // Privacy notice banner
  ctx.fillStyle = "#eff6ff";
  ctx.fillRect(68, cursorY, W - 136, 44);
  ctx.strokeStyle = "#bfdbfe";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, cursorY, W - 136, 44);
  ctx.fillStyle = "#1d4ed8";
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(
    "※ 개인정보 보호 안내: 아래 답안 본문에는 본인이나 친구의 실명을 적지 마세요.",
    86,
    cursorY + 29
  );
  cursorY += 68;

  // Prompt question box (on page 1)
  if (params.pageIndex === 1) {
    const promptLines = wrapKoreanLines(ctx, params.assessment.promptQuestion, W - 180);
    const boxHeight = Math.max(110, promptLines.length * 32 + 50);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(68, cursorY, W - 136, boxHeight);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(68, cursorY, W - 136, boxHeight);

    ctx.fillStyle = "#0f172a";
    ctx.font = `700 21px ${fontStack}`;
    ctx.fillText("[평가 문항]", 88, cursorY + 34);

    ctx.font = `500 21px ${fontStack}`;
    let lineY = cursorY + 68;
    for (const line of promptLines) {
      ctx.fillText(line, 88, lineY);
      lineY += 32;
    }
    cursorY += boxHeight + 36;
  }

  // Answer writing lines
  ctx.fillStyle = "#334155";
  ctx.font = `700 21px ${fontStack}`;
  ctx.fillText("[서·논술형 답안 작성란]", 68, cursorY);
  cursorY += 22;

  const lineSpacing = 54;
  const maxLineY = H - 100;
  const lineStartY = cursorY + 34;

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  for (let y = lineStartY; y <= maxLineY; y += lineSpacing) {
    ctx.beginPath();
    ctx.moveTo(68, y);
    ctx.lineTo(W - 68, y);
    ctx.stroke();
  }

  // Optional simulated handwriting for sample test PDF generation
  if (params.simulatedHandwriting) {
    ctx.fillStyle = "#1e293b";
    ctx.font = `italic 500 25px ${fontStack}`;
    const hwLines = wrapKoreanLines(ctx, params.simulatedHandwriting, W - 180);
    let y = lineStartY - 12;
    for (const line of hwLines) {
      if (y > maxLineY - 10) break;
      ctx.fillText(line, 84, y);
      y += lineSpacing;
    }
  }

  return canvas;
}

/**
 * Generates a printable multi-page A4 QR answer sheet PDF locally in the browser.
 * Includes every student slot (optionally with decrypted local student names printed on the header).
 */
export async function generateQrAnswerSheetPdf(params: {
  classroom: Classroom;
  assessment: Assessment;
  rosterMap: RosterPlaintextMap | null;
  includeStudentNames: boolean;
  includeQr?: boolean;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const pagesPerStudent = Math.max(1, params.assessment.pagesPerStudent);

  for (const slot of params.classroom.studentSlots) {
    const studentName = params.includeStudentNames
      ? params.rosterMap?.[slot.studentSlotId]?.name
      : undefined;

    for (let p = 1; p <= pagesPerStudent; p += 1) {
      const canvas = await renderSheetPageCanvas({
        classroom: params.classroom,
        assessment: params.assessment,
        slotNumber: slot.slotNumber,
        studentName,
        pageIndex: p,
        totalPages: pagesPerStudent,
        includeQr: params.includeQr ?? true,
      });

      const jpegUrl = canvas.toDataURL("image/jpeg", 0.9);
      canvas.width = 0;
      canvas.height = 0;

      const jpegImage = await pdfDoc.embedJpg(jpegUrl);
      const page = pdfDoc.addPage([595.28, 841.89]); // A4 points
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

/**
 * Generates a realistic synthetic batch-scanned class PDF (5 students) locally in the browser
 * so teachers/developers can immediately test QR auto-split, fixed-page split, and Canvas PII masking.
 */
export async function generateSampleBatchScanPdf(params: {
  classroom: Classroom;
  assessment: Assessment;
  rosterMap: RosterPlaintextMap | null;
  includeQr: boolean;
}): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  const sampleSlots = params.classroom.studentSlots.slice(0, 5);

  for (let i = 0; i < sampleSlots.length; i += 1) {
    const slot = sampleSlots[i];
    const studentName = params.rosterMap?.[slot.studentSlotId]?.name ?? `샘플학생${slot.slotNumber}`;
    const canvas = await renderSheetPageCanvas({
      classroom: params.classroom,
      assessment: params.assessment,
      slotNumber: slot.slotNumber,
      studentName,
      pageIndex: 1,
      totalPages: 1,
      includeQr: params.includeQr,
      simulatedHandwriting: SAMPLE_ANSWERS[i % SAMPLE_ANSWERS.length],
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
    : "sample_batch_scan_standard.pdf";
  return new File([bytes.buffer as ArrayBuffer], filename, { type: "application/pdf" });
}

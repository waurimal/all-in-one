import jsQR from "jsqr";
import type {
  MaskRegion,
  RosterPlaintextMap,
  ScannedPage,
  SplitMode,
  StudentSlot,
} from "@/types/domain";
import { decodeQrPayload, DEFAULT_QR_MASK_REGION } from "./qrSheetGenerator";

let workerConfigured = false;

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!workerConfigured && typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    workerConfigured = true;
  }
  return pdfjs;
}

function drawRotatedSource(
  sourceCanvas: HTMLCanvasElement,
  rotation: 0 | 90 | 180 | 270
): HTMLCanvasElement {
  const isRotated90 = rotation === 90 || rotation === 270;
  const outW = isRotated90 ? sourceCanvas.height : sourceCanvas.width;
  const outH = isRotated90 ? sourceCanvas.width : sourceCanvas.height;

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);
  ctx.restore();
  return canvas;
}

function createMaskedCanvas(
  sourceCanvas: HTMLCanvasElement,
  rotation: 0 | 90 | 180 | 270,
  maskRegion: MaskRegion
): { maskedDataUrl: string; width: number; height: number } {
  const canvas = drawRotatedSource(sourceCanvas, rotation);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const outW = canvas.width;
  const outH = canvas.height;

  // Apply local PII masking box (solid slate-900 + crisp label) BEFORE upload
  const mx = Math.round(outW * maskRegion.x);
  const my = Math.round(outH * maskRegion.y);
  const mw = Math.round(outW * maskRegion.width);
  const mh = Math.round(outH * maskRegion.height);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = "#f8fafc";
  ctx.font = `bold ${Math.max(14, Math.min(22, Math.round(mh * 0.22)))}px sans-serif`;
  ctx.fillText("PII MASKED LOCALLY", mx + 14, my + Math.max(24, mh / 2 + 6));

  const maskedDataUrl = canvas.toDataURL("image/jpeg", 0.82);
  canvas.width = 0;
  canvas.height = 0;
  return { maskedDataUrl, width: outW, height: outH };
}

function scanQrFromCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  // Fast scan: check top-right quadrant first where our QR sheet places the QR code
  const qx = Math.floor(canvas.width * 0.62);
  const qy = 0;
  const qw = canvas.width - qx;
  const qh = Math.floor(canvas.height * 0.35);

  const topRightData = ctx.getImageData(qx, qy, qw, qh);
  const quickResult = jsQR(topRightData.data, topRightData.width, topRightData.height, {
    inversionAttempts: "dontInvert",
  });
  if (quickResult?.data) {
    return quickResult.data;
  }

  // Fallback: scan full page in case the sheet was scanned upside down or rotated
  const fullData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const fullResult = jsQR(fullData.data, fullData.width, fullData.height, {
    inversionAttempts: "attemptBoth",
  });
  return fullResult?.data ?? null;
}

/**
 * Streams a multi-page class PDF locally inside the browser, rendering 1 page at a time
 * and freeing Canvas memory immediately to protect low-spec school PCs.
 */
export async function processBatchPdfLocally(params: {
  file: File;
  slots: StudentSlot[];
  splitMode: SplitMode;
  pagesPerStudent: number;
  maskRegion?: MaskRegion;
  demoHintSlotNumbers?: number[];
  onProgress?: (current: number, total: number) => void;
}): Promise<ScannedPage[]> {
  const pdfjs = await loadPdfJs();
  const arrayBuffer = await params.file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const maskRegion = params.maskRegion ?? DEFAULT_QR_MASK_REGION;
  const pages: ScannedPage[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    params.onProgress?.(pageNum, pdf.numPages);
    const pdfPage = await pdf.getPage(pageNum);

    // Normalize width to ~1240px for crisp handwriting + low RAM usage
    const unscaledViewport = pdfPage.getViewport({ scale: 1 });
    const targetScale = Math.min(2.0, Math.max(1.2, 1240 / unscaledViewport.width));
    const viewport = pdfPage.getViewport({ scale: targetScale });

    const renderCanvas = document.createElement("canvas");
    renderCanvas.width = Math.round(viewport.width);
    renderCanvas.height = Math.round(viewport.height);
    const ctx = renderCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    await pdfPage.render({ canvasContext: ctx, viewport }).promise;

    // 1. Scan QR locally BEFORE masking
    const rawQr = scanQrFromCanvas(renderCanvas);
    const decodedQr = rawQr ? decodeQrPayload(rawQr) : null;

    // 2. Keep lightweight local preview (never uploaded)
    const localPreviewDataUrl = renderCanvas.toDataURL("image/jpeg", 0.78);

    // 3. Create PII-masked version ready for cloud upload / Gemini grading
    const { maskedDataUrl, width, height } = createMaskedCanvas(renderCanvas, 0, maskRegion);

    // 4. Immediately release Canvas & PDF page memory
    renderCanvas.width = 0;
    renderCanvas.height = 0;
    pdfPage.cleanup();

    pages.push({
      id: `page_${pageNum}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pageNumberInPdf: pageNum,
      rotation: 0,
      localPreviewDataUrl,
      maskedDataUrl,
      detectedQr: rawQr
        ? {
            raw: rawQr,
            assessmentId: decodedQr?.assessmentId,
            slotNumber: decodedQr?.slotNumber,
            pageIndex: decodedQr?.pageIndex,
          }
        : undefined,
      demoHintSlotNumber: params.demoHintSlotNumbers?.[pageNum - 1],
      assignedSlotId: null,
      pageOrderForStudent: 1,
      maskRegion,
      width,
      height,
    });
  }

  await pdf.destroy();

  return applySplitAssignment(pages, params.slots, params.splitMode, params.pagesPerStudent);
}

/**
 * Supports BOTH Phase 1 split modes:
 * - "qr": matches pages via local QR code payload (falls back to unassigned if missing)
 * - "fixed_pages": splits evenly by pagesPerStudent in roster order
 */
export function applySplitAssignment(
  pages: ScannedPage[],
  slots: StudentSlot[],
  splitMode: SplitMode,
  pagesPerStudent: number
): ScannedPage[] {
  const safePagesPerStudent = Math.max(1, pagesPerStudent);

  if (splitMode === "qr") {
    const slotByNumber = new Map(slots.map((s) => [s.slotNumber, s.studentSlotId]));
    const countBySlot = new Map<string, number>();

    return pages.map((page) => {
      const slotNum = page.detectedQr?.slotNumber;
      const matchedSlotId = slotNum ? slotByNumber.get(slotNum) ?? null : null;
      let order = page.detectedQr?.pageIndex ?? 1;
      if (matchedSlotId) {
        const nextCount = (countBySlot.get(matchedSlotId) ?? 0) + 1;
        countBySlot.set(matchedSlotId, nextCount);
        order = page.detectedQr?.pageIndex ?? nextCount;
      }
      return {
        ...page,
        assignedSlotId: matchedSlotId,
        pageOrderForStudent: order,
      };
    });
  }

  // Fixed-page split mode
  return pages.map((page, index) => {
    const studentIndex = Math.floor(index / safePagesPerStudent);
    const pageOrder = (index % safePagesPerStudent) + 1;
    const targetSlot = slots[studentIndex] ?? null;
    return {
      ...page,
      assignedSlotId: targetSlot ? targetSlot.studentSlotId : null,
      pageOrderForStudent: pageOrder,
    };
  });
}

/**
 * Re-renders the masked image locally when the teacher rotates a page or adjusts the PII masking region.
 */
export async function updatePageMaskAndRotation(
  page: ScannedPage,
  rotation: 0 | 90 | 180 | 270,
  maskRegion: MaskRegion
): Promise<ScannedPage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const src = document.createElement("canvas");
      src.width = img.naturalWidth;
      src.height = img.naturalHeight;
      const ctx = src.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const { maskedDataUrl, width, height } = createMaskedCanvas(src, rotation, maskRegion);
      src.width = 0;
      src.height = 0;
      resolve({
        ...page,
        rotation,
        maskRegion,
        maskedDataUrl,
        width,
        height,
      });
    };
    img.onerror = () => reject(new Error("페이지 이미지를 다시 불러오지 못했습니다."));
    img.src = page.localPreviewDataUrl;
  });
}

/**
 * Crops ONLY the selected header/masking region into a tiny (~15KB) JPEG data URL
 * so Gemini Flash can read student numbers on shuffled non-QR answer sheets
 * without ever sending the classroom roster to the server.
 */
export async function cropMaskRegionDataUrl(page: ScannedPage): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const src = document.createElement("canvas");
      src.width = img.naturalWidth;
      src.height = img.naturalHeight;
      const srcCtx = src.getContext("2d");
      if (!srcCtx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      srcCtx.drawImage(img, 0, 0);
      const rotated = drawRotatedSource(src, page.rotation);
      src.width = 0;
      src.height = 0;

      const sx = Math.max(0, Math.round(rotated.width * page.maskRegion.x));
      const sy = Math.max(0, Math.round(rotated.height * page.maskRegion.y));
      const sw = Math.max(16, Math.min(rotated.width - sx, Math.round(rotated.width * page.maskRegion.width)));
      const sh = Math.max(16, Math.min(rotated.height - sy, Math.round(rotated.height * page.maskRegion.height)));

      const scale = Math.min(1, 560 / Math.max(sw, 1));
      const cropCanvas = document.createElement("canvas");
      cropCanvas.width = Math.max(16, Math.round(sw * scale));
      cropCanvas.height = Math.max(16, Math.round(sh * scale));
      const cropCtx = cropCanvas.getContext("2d");
      if (!cropCtx) {
        rotated.width = 0;
        rotated.height = 0;
        reject(new Error("Crop Canvas unavailable"));
        return;
      }

      cropCtx.drawImage(rotated, sx, sy, sw, sh, 0, 0, cropCanvas.width, cropCanvas.height);
      const dataUrl = cropCanvas.toDataURL("image/jpeg", 0.76);

      rotated.width = 0;
      rotated.height = 0;
      cropCanvas.width = 0;
      cropCanvas.height = 0;
      resolve(dataUrl);
    };
    img.onerror = () => reject(new Error("상단 영역 크롭 중 이미지를 불러오지 못했습니다."));
    img.src = page.localPreviewDataUrl;
  });
}

/**
 * Matches a header-crop detection result against the classroom's student slots strictly inside
 * the teacher's browser (matching by slotNumber first, then locally matching extractedHeaderText
 * against decrypted rosterMap without ever sending the roster to the server).
 */
export function resolveHeaderMatchLocally(params: {
  detectedSlotNumber: number | null;
  extractedHeaderText: string;
  slots: StudentSlot[];
  rosterMap: RosterPlaintextMap | null;
}): {
  matchedSlotId: string | null;
  matchedSlotNumber: number | null;
  matchedBy: "slot_number" | "local_name" | "unmatched";
} {
  if (params.detectedSlotNumber !== null) {
    const byNum = params.slots.find((s) => s.slotNumber === params.detectedSlotNumber);
    if (byNum) {
      return {
        matchedSlotId: byNum.studentSlotId,
        matchedSlotNumber: byNum.slotNumber,
        matchedBy: "slot_number",
      };
    }
  }

  // Fallback: local-only real-name substring match inside browser memory
  const normalizedHeader = params.extractedHeaderText.replace(/\s+/g, "");
  if (normalizedHeader && params.rosterMap) {
    for (const slot of params.slots) {
      const name = params.rosterMap[slot.studentSlotId]?.name?.trim();
      if (name && name.length >= 2 && normalizedHeader.includes(name)) {
        return {
          matchedSlotId: slot.studentSlotId,
          matchedSlotNumber: slot.slotNumber,
          matchedBy: "local_name",
        };
      }
    }
  }

  return {
    matchedSlotId: null,
    matchedSlotNumber: null,
    matchedBy: "unmatched",
  };
}

/**
 * Also supports direct image file uploads (JPG/PNG) in addition to batch PDFs.
 */
export async function processImageFilesLocally(params: {
  files: File[];
  slots: StudentSlot[];
  splitMode: SplitMode;
  pagesPerStudent: number;
  maskRegion?: MaskRegion;
}): Promise<ScannedPage[]> {
  const maskRegion = params.maskRegion ?? DEFAULT_QR_MASK_REGION;
  const pages: ScannedPage[] = [];

  for (let i = 0; i < params.files.length; i += 1) {
    const file = params.files[i];
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("이미지 파일 읽기 실패"));
      reader.readAsDataURL(file);
    });

    const page = await new Promise<ScannedPage>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const rawQr = scanQrFromCanvas(canvas);
        const decodedQr = rawQr ? decodeQrPayload(rawQr) : null;
        const localPreviewDataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const { maskedDataUrl, width, height } = createMaskedCanvas(canvas, 0, maskRegion);
        canvas.width = 0;
        canvas.height = 0;

        resolve({
          id: `img_${i + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          pageNumberInPdf: i + 1,
          rotation: 0,
          localPreviewDataUrl,
          maskedDataUrl,
          detectedQr: rawQr
            ? {
                raw: rawQr,
                assessmentId: decodedQr?.assessmentId,
                slotNumber: decodedQr?.slotNumber,
                pageIndex: decodedQr?.pageIndex,
              }
            : undefined,
          assignedSlotId: null,
          pageOrderForStudent: 1,
          maskRegion,
          width,
          height,
        });
      };
      img.onerror = () => reject(new Error("이미지 디코딩 실패"));
      img.src = dataUrl;
    });

    pages.push(page);
  }

  return applySplitAssignment(pages, params.slots, params.splitMode, params.pagesPerStudent);
}

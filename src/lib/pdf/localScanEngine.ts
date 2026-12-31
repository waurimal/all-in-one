import jsQR from "jsqr";
import type {
  MaskRegion,
  RosterPlaintextMap,
  ScannedPage,
  SplitMode,
  StudentSlot,
} from "@/types/domain";
import { normalizeClassName } from "@/lib/crypto/rosterVault";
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
  demoHintClassNames?: Array<string | undefined>;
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

    const unscaledViewport = pdfPage.getViewport({ scale: 1 });
    const targetScale = Math.min(2.0, Math.max(1.2, 1240 / unscaledViewport.width));
    const viewport = pdfPage.getViewport({ scale: targetScale });

    const renderCanvas = document.createElement("canvas");
    renderCanvas.width = Math.round(viewport.width);
    renderCanvas.height = Math.round(viewport.height);
    const ctx = renderCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    await pdfPage.render({ canvasContext: ctx, viewport }).promise;

    const rawQr = scanQrFromCanvas(renderCanvas);
    const decodedQr = rawQr ? decodeQrPayload(rawQr) : null;
    const localPreviewDataUrl = renderCanvas.toDataURL("image/jpeg", 0.78);
    const { maskedDataUrl, width, height } = createMaskedCanvas(renderCanvas, 0, maskRegion);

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
            className: decodedQr?.className,
            slotNumber: decodedQr?.slotNumber,
            pageIndex: decodedQr?.pageIndex,
          }
        : undefined,
      demoHintClassName: params.demoHintClassNames?.[pageNum - 1],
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
 * Supports BOTH split modes with class-aware matching:
 * - "qr": matches pages via (className, slotNumber) first (QR v2), falling back to slotNumber (QR v1)
 * - "fixed_pages": splits evenly by pagesPerStudent in sorted roster order
 */
export function applySplitAssignment(
  pages: ScannedPage[],
  slots: StudentSlot[],
  splitMode: SplitMode,
  pagesPerStudent: number
): ScannedPage[] {
  const safePagesPerStudent = Math.max(1, pagesPerStudent);

  if (splitMode === "qr") {
    const slotByClassAndNumber = new Map<string, string>();
    const slotsByNumber = new Map<number, StudentSlot[]>();

    for (const s of slots) {
      const normCls = normalizeClassName(s.className);
      if (normCls) {
        slotByClassAndNumber.set(`${normCls}::${s.slotNumber}`, s.studentSlotId);
      }
      const list = slotsByNumber.get(s.slotNumber) ?? [];
      list.push(s);
      slotsByNumber.set(s.slotNumber, list);
    }

    const countBySlot = new Map<string, number>();

    return pages.map((page) => {
      const qrSlotNum = page.detectedQr?.slotNumber;
      const qrClass = normalizeClassName(page.detectedQr?.className);
      let matchedSlotId: string | null = null;

      if (qrSlotNum !== undefined) {
        if (qrClass) {
          matchedSlotId = slotByClassAndNumber.get(`${qrClass}::${qrSlotNum}`) ?? null;
        }
        if (!matchedSlotId) {
          const sameNumSlots = slotsByNumber.get(qrSlotNum) ?? [];
          // Only fall back to bare slotNumber when unambiguous (single matching slot)
          if (sameNumSlots.length === 1) {
            matchedSlotId = sameNumSlots[0].studentSlotId;
          }
        }
      }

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
 * Matches a header-crop detection result against single-class or multi-class student slots
 * strictly inside the teacher's browser (Zero-Knowledge: roster is NEVER sent to the server).
 */
export function resolveHeaderMatchLocally(params: {
  detectedClassName?: string | null;
  detectedSlotNumber: number | null;
  extractedHeaderText: string;
  slots: StudentSlot[];
  rosterMap: RosterPlaintextMap | null;
}): {
  matchedSlotId: string | null;
  matchedClassName: string | null;
  matchedSlotNumber: number | null;
  matchedBy: "class_and_slot" | "slot_number" | "local_name" | "unmatched";
} {
  const normDetectedClass = normalizeClassName(params.detectedClassName);

  // 1. Exact (className + slotNumber) match for multi-class batches
  if (normDetectedClass && params.detectedSlotNumber !== null) {
    const exact = params.slots.find(
      (s) =>
        normalizeClassName(s.className) === normDetectedClass &&
        s.slotNumber === params.detectedSlotNumber
    );
    if (exact) {
      return {
        matchedSlotId: exact.studentSlotId,
        matchedClassName: exact.className ?? normDetectedClass,
        matchedSlotNumber: exact.slotNumber,
        matchedBy: "class_and_slot",
      };
    }
  }

  // 2. Unambiguous slotNumber match (single-class roster or unique number)
  if (params.detectedSlotNumber !== null) {
    const sameNumber = params.slots.filter((s) => s.slotNumber === params.detectedSlotNumber);
    if (sameNumber.length === 1) {
      return {
        matchedSlotId: sameNumber[0].studentSlotId,
        matchedClassName: sameNumber[0].className ?? null,
        matchedSlotNumber: sameNumber[0].slotNumber,
        matchedBy: "slot_number",
      };
    }
  }

  // 3. Local-only real-name match inside browser memory (disambiguated by className when available)
  const normalizedHeader = params.extractedHeaderText.replace(/\s+/g, "");
  if (normalizedHeader && params.rosterMap) {
    const prioritizedSlots = normDetectedClass
      ? [
          ...params.slots.filter((s) => normalizeClassName(s.className) === normDetectedClass),
          ...params.slots.filter((s) => normalizeClassName(s.className) !== normDetectedClass),
        ]
      : params.slots;

    for (const slot of prioritizedSlots) {
      const name = params.rosterMap[slot.studentSlotId]?.name?.trim();
      if (name && name.length >= 2 && normalizedHeader.includes(name)) {
        return {
          matchedSlotId: slot.studentSlotId,
          matchedClassName: slot.className ?? null,
          matchedSlotNumber: slot.slotNumber,
          matchedBy: "local_name",
        };
      }
    }
  }

  return {
    matchedSlotId: null,
    matchedClassName: null,
    matchedSlotNumber: null,
    matchedBy: "unmatched",
  };
}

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
                className: decodedQr?.className,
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

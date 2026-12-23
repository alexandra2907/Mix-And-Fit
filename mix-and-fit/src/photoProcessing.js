const MAX_BASE = 1600; // the photo is shrunk to this size first (faster and lighter)
const FRAME = 800; // size of the square card used for cut-outs
const PADDING = 0.1; // empty space around the product
const ORIGINAL_MAX = 1200; // size limit for photos kept as they are
const MODEL_FLAG = "mixfit-model-ready";

export const STYLES = [
  { id: "plain", label: "Plain" },
  { id: "shadow", label: "Soft shadow" },
  { id: "sticker", label: "Sticker outline" },
];

export const DEFAULT_OPTIONS = {
  rotation: 0,
  flip: false,
  useCutout: true,
  style: "shadow",
  enhance: false,
};

// True once the cleaning model was downloaded on this device
export function modelWasLoadedBefore() {
  try {
    return localStorage.getItem(MODEL_FLAG) === "1";
  } catch {
    return false;
  }
}

function rememberModel() {
  try {
    localStorage.setItem(MODEL_FLAG, "1");
  } catch {
    // not important
  }
}

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image"));
    };
    img.src = url;
  });
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Reads the photo and shrinks it
async function toBaseCanvas(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_BASE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = makeCanvas(
    Math.round(img.naturalWidth * scale),
    Math.round(img.naturalHeight * scale)
  );
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Step 1: read the photo (fast)
export async function prepareSource(file) {
  return { base: await toBaseCanvas(file), cutout: null };
}

// Step 2: remove the background (slow the first time). The result is kept,
// so switching it on and off, rotating or changing the look is instant.
export async function ensureCutout(source, onProgress) {
  if (source.cutout) return source;

  // loaded only when needed, so the main app stays small
  const library = await import("@imgly/background-removal");
  const removeBackground = library.removeBackground || library.default;
  if (typeof removeBackground !== "function") {
    throw new Error("the background removal library did not load");
  }

  const input = await toBlob(source.base, "image/jpeg", 0.92);
  const cutoutBlob = await removeBackground(input, {
    progress: (key, current, total) => {
      if (onProgress && total) onProgress(Math.round((current / total) * 100));
    },
  });
  const img = await loadImage(cutoutBlob);
  const cutout = makeCanvas(img.naturalWidth, img.naturalHeight);
  cutout.getContext("2d").drawImage(img, 0, 0);
  rememberModel();
  return { ...source, cutout };
}

// Rotates and mirrors (the mirror is always left-right as you see it)
function transform(canvas, rotation, flip, enhance) {
  const turned = rotation === 90 || rotation === 270;
  const out = makeCanvas(
    turned ? canvas.height : canvas.width,
    turned ? canvas.width : canvas.height
  );
  const ctx = out.getContext("2d");
  ctx.translate(out.width / 2, out.height / 2);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate((rotation * Math.PI) / 180);
  if (enhance) ctx.filter = "contrast(1.06) saturate(1.1) brightness(1.03)";
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

// Finds the box that contains the product (the pixels that are not transparent)
function findBounds(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Crops to the product and puts it in a square card with the chosen look
function composeCutout(turned, style) {
  const box = findBounds(turned);
  if (!box) throw new Error("No product found in the photo");

  const piece = makeCanvas(box.w, box.h);
  piece
    .getContext("2d")
    .drawImage(turned, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);

  const frame = makeCanvas(FRAME, FRAME);
  const ctx = frame.getContext("2d");
  const inner = FRAME * (1 - 2 * PADDING);
  const scale = Math.min(inner / box.w, inner / box.h);
  const w = Math.round(box.w * scale);
  const h = Math.round(box.h * scale);
  const x = Math.round((FRAME - w) / 2);
  const y = Math.round((FRAME - h) / 2);

  if (style === "sticker") {
    // a white copy of the product, drawn around it in a circle = the outline
    const silhouette = makeCanvas(w, h);
    const sctx = silhouette.getContext("2d");
    sctx.drawImage(piece, 0, 0, w, h);
    sctx.globalCompositeOperation = "source-in";
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, w, h);

    const ring = makeCanvas(FRAME, FRAME);
    const rctx = ring.getContext("2d");
    const radius = Math.round(FRAME * 0.014);
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * Math.PI * 2;
      rctx.drawImage(
        silhouette,
        x + Math.cos(angle) * radius,
        y + Math.sin(angle) * radius
      );
    }
    ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(ring, 0, 0);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.drawImage(piece, x, y, w, h);
  } else if (style === "shadow") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(piece, x, y, w, h);
  } else {
    ctx.drawImage(piece, x, y, w, h);
  }
  return frame;
}

// A photo that keeps its background: only rotated and made smaller
function composeOriginal(turned) {
  const scale = Math.min(1, ORIGINAL_MAX / Math.max(turned.width, turned.height));
  const out = makeCanvas(Math.round(turned.width * scale), Math.round(turned.height * scale));
  out.getContext("2d").drawImage(turned, 0, 0, out.width, out.height);
  return out;
}

// Step 3: produces the final file from the saved source and the chosen options
export async function renderPhoto(source, options) {
  const useCutout = options.useCutout && source.cutout;
  const layer = useCutout ? source.cutout : source.base;
  const turned = transform(layer, options.rotation, options.flip, options.enhance);

  if (useCutout) {
    const frame = composeCutout(turned, options.style);
    const blob = await toBlob(frame, "image/webp", 0.9);
    const type = blob && blob.type ? blob.type : "image/png";
    return new File([blob], "item." + (type === "image/webp" ? "webp" : "png"), { type });
  }

  const plain = composeOriginal(turned);
  const blob = await toBlob(plain, "image/jpeg", 0.88);
  return new File([blob], "item.jpg", { type: "image/jpeg" });
}
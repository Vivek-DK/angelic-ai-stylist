// Clothing recolour ("try-on") for the Results page. Ported from the approved
// prototype in design/recolor.js.
//
// 1. MediaPipe "selfie_multiclass_256x256" finds the clothes in the browser
//    (classes: 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others).
// 2. Each clothes pixel keeps its own lightness (folds, shadows, knit, weave);
//    only hue and chroma change, in CIE Lab.
// 3. The garment's average lightness moves to the target colour's lightness.
// 4. The mask is soft and feathered so edges at the neck and beard blend.
//
// The photo never leaves the browser. MediaPipe is loaded lazily (own chunk);
// its WASM runtime and the model are fetched on first use.

const TASKS_VISION_VERSION = "0.10.14"; // keep in sync with package.json
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";
const CLOTHES = 4;

// Below this share of the photo we treat it as "no clothes found".
export const MIN_CLOTHES_COVERAGE = 0.03;

let segmenterPromise = null;

export const getSegmenter = () => {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(WASM_URL);
      return ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
        runningMode: "IMAGE",
        outputCategoryMask: false,
        outputConfidenceMasks: true
      });
    })().catch((err) => {
      segmenterPromise = null; // allow a retry on the next visit
      throw err;
    });
  }
  return segmenterPromise;
};


// ---------- colour maths (sRGB D65 <-> CIE Lab) ----------

const TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

const XN = 0.95047;
const YN = 1;
const ZN = 1.08883;

const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

const fInv = (t) => {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
};

const toByte = (c) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
};

export const rgbToLab = (r, g, b) => {
  const R = TO_LINEAR[r];
  const G = TO_LINEAR[g];
  const B = TO_LINEAR[b];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / XN;
  const y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / YN;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / ZN;
  const fy = f(y);
  return [116 * fy - 16, 500 * (f(x) - fy), 200 * (fy - f(z))];
};

const labToRgb = (L, a, b, out) => {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = fInv(fx) * XN;
  const y = fInv(fy) * YN;
  const z = fInv(fz) * ZN;
  out[0] = toByte(x * 3.2406 + y * -1.5372 + z * -0.4986);
  out[1] = toByte(x * -0.9689 + y * 1.8758 + z * 0.0415);
  out[2] = toByte(x * 0.0557 + y * -0.204 + z * 1.057);
};

const hexToRgb = (hex) => {
  let h = hex.trim().replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};


// ---------- mask helpers ----------

const boxBlur = (src, w, h, r) => {
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);
  const d = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let x = -r; x <= r; x++) s += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / d;
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = s / d;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return dst;
};

const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};


// ---------- public API ----------

// Draws the image on the canvas, finds the clothes and precomputes lightness.
// Returns the state used by renderColour().
export const prepareRecolour = async (img, canvas, maxWidth = 900) => {
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const original = ctx.getImageData(0, 0, w, h);

  const segmenter = await getSegmenter();
  const result = segmenter.segment(canvas);
  const mask = result.confidenceMasks[CLOTHES];
  let conf = mask.getAsFloat32Array().slice();
  const mw = mask.width;
  const mh = mask.height;
  result.confidenceMasks.forEach((m) => m.close?.());

  if (mw !== w || mh !== h) {
    const resized = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        resized[y * w + x] = conf[Math.floor((y * mh) / h) * mw + Math.floor((x * mw) / w)];
      }
    }
    conf = resized;
  }

  for (let i = 0; i < conf.length; i++) conf[i] = smoothstep(0.22, 0.62, conf[i]);
  const alpha = boxBlur(conf, w, h, Math.max(1, Math.round(w / 300)));

  const L = new Float32Array(w * h);
  const d = original.data;
  let weight = 0;
  let sumL = 0;
  for (let i = 0, p = 0; i < L.length; i++, p += 4) {
    if (alpha[i] < 0.01) continue;
    const lab = rgbToLab(d[p], d[p + 1], d[p + 2]);
    L[i] = lab[0];
    weight += alpha[i];
    sumL += alpha[i] * lab[0];
  }
  const meanL = weight ? sumL / weight : 50;
  let variance = 0;
  for (let i = 0; i < L.length; i++) {
    if (alpha[i] >= 0.01) variance += alpha[i] * (L[i] - meanL) ** 2;
  }
  const sdL = weight ? Math.sqrt(variance / weight) : 0;

  return { ctx, w, h, original, alpha, L, meanL, sdL, coverage: weight / (w * h) };
};

// Recolours the clothes on the state's canvas. Returns the time taken in ms.
export const renderColour = (state, hex) => {
  const start = performance.now();
  const { ctx, w, h, original, alpha, L, meanL, sdL } = state;
  const out = ctx.createImageData(w, h);
  const o = out.data;
  const d = original.data;
  const [tr, tg, tb] = hexToRgb(hex);
  const [Lt, at, bt] = rgbToLab(tr, tg, tb);
  // Keep the fold contrast, but don't let a flat or dark garment get noisy.
  const k = sdL > 0 ? Math.min(1.25, Math.max(0.75, 9 / sdL)) : 1;
  const px = [0, 0, 0];

  for (let i = 0, p = 0; i < alpha.length; i++, p += 4) {
    const a = alpha[i];
    if (a < 0.01) {
      o[p] = d[p];
      o[p + 1] = d[p + 1];
      o[p + 2] = d[p + 2];
      o[p + 3] = 255;
      continue;
    }
    let nL = Lt + (L[i] - meanL) * k;
    nL = nL < 0 ? 0 : nL > 100 ? 100 : nL;
    // Shadows hold less colour; never more vivid than the swatch itself.
    const s = Lt > 4 ? Math.min(1, Math.max(0.45, nL / Lt)) : 1;
    labToRgb(nL, at * s, bt * s, px);
    o[p] = d[p] * (1 - a) + px[0] * a;
    o[p + 1] = d[p + 1] * (1 - a) + px[1] * a;
    o[p + 2] = d[p + 2] * (1 - a) + px[2] * a;
    o[p + 3] = 255;
  }

  ctx.putImageData(out, 0, 0);
  return Math.round(performance.now() - start);
};

export const showOriginal = (state) => {
  state.ctx.putImageData(state.original, 0, 0);
};

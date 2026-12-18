// Generates a PDF of a rendered report element with the existing
// html2pdf.js dependency, loaded only when this function is called.
//
// Cross-origin images (e.g. S3 photo URLs): each one is fetched once with
// CORS and cache: "no-store", converted to a data URL and inlined into the
// cloned document, so html2canvas never re-requests it (a browser-cached,
// non-CORS copy of the visible <img> would otherwise block it and leave the
// photo blank — P5.9B). Images that cannot be fetched are replaced by a
// same-size placeholder instead of failing the whole export. Returns
// { omittedImages } so the caller can tell the user.
//
// html2canvas (bundled in html2pdf.js) has rendering gaps, so the cloned
// document it draws from is adjusted — the live page is never changed:
// - text inside inline-flex elements is not drawn → use inline-block;
// - inset box-shadows are drawn far too thick → use an equivalent border.
//
// Layout of the PDF itself (one A4 page per report page, no entrance
// animation) comes from the `.html2pdf__container` rules in
// Components/StyledReport/StyledReport.css.

const isInlineOrSameOrigin = (src) =>
  src.startsWith("data:") ||
  src.startsWith("blob:") ||
  new URL(src, window.location.href).origin === window.location.origin;

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// Returns a data URL for the image, or null if it cannot be fetched with CORS.
const fetchImageAsDataUrl = async (src) => {
  try {
    const response = await fetch(src, { mode: "cors", cache: "no-store" });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) return null;
    return await blobToDataUrl(blob);
  } catch {
    return null;
  }
};

// The cloned document holds both the page's report and html2pdf's own copy
// (the one actually drawn), so every marked root is adjusted.
const adjustClone = (clonedDocument, inlineImages) => {
  clonedDocument
    .querySelectorAll("[data-pdf-root]")
    .forEach((root) => adjustRoot(clonedDocument, root, inlineImages));
};

const adjustRoot = (clonedDocument, root, inlineImages) => {
  const view = clonedDocument.defaultView;

  root.querySelectorAll("*").forEach((node) => {
    const style = view.getComputedStyle(node);

    if (style.display === "inline-flex") {
      node.style.display = "inline-block";
    }

    if (style.boxShadow.includes("inset")) {
      const edge = style.boxShadow.match(/rgba?\([^)]*\)/);
      node.style.boxShadow = "none";
      node.style.border = `1px solid ${edge ? edge[0] : "transparent"}`;
      node.style.boxSizing = "border-box";
    }
  });

  // Swap fetched external images for their inlined data URLs.
  root.querySelectorAll("img[data-pdf-inline]").forEach((image) => {
    const dataUrl = inlineImages[Number(image.dataset.pdfInline)];
    if (!dataUrl) return;
    image.removeAttribute("srcset");
    image.src = dataUrl;
  });

  root.querySelectorAll('img[data-pdf-omit="true"]').forEach((image) => {
    const placeholder = clonedDocument.createElement("div");
    placeholder.className = image.className;
    placeholder.textContent = "Photo not included";
    // Fills the report's photo frame (U4 spread), like the scaled photo.
    Object.assign(placeholder.style, {
      width: "100%",
      height: "100%",
      maxWidth: "none",
      maxHeight: "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "var(--ag-surface-muted)",
      color: "var(--ag-text-muted)",
      fontSize: "14px"
    });
    image.replaceWith(placeholder);
  });
};

const downloadReportPdf = async (element, filename = "angelic-report.pdf") => {
  if (!element) throw new Error("Report is not ready yet.");

  const images = Array.from(element.querySelectorAll("img"));
  const omitted = [];
  const inlined = [];
  const inlineImages = [];

  for (const image of images) {
    const src = image.currentSrc || image.src;
    if (!src || isInlineOrSameOrigin(src)) continue;
    const dataUrl = await fetchImageAsDataUrl(src);
    if (dataUrl) {
      image.dataset.pdfInline = String(inlineImages.length);
      inlineImages.push(dataUrl);
      inlined.push(image);
    } else {
      image.dataset.pdfOmit = "true";
      omitted.push(image);
    }
  }

  element.dataset.pdfRoot = "true";

  try {
    const { default: html2pdf } = await import("html2pdf.js");

    await html2pdf()
      .set({
        margin: 10,
        filename,
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: getComputedStyle(element).backgroundColor || "#ffffff",
          onclone: (clonedDocument) => adjustClone(clonedDocument, inlineImages)
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] }
      })
      .from(element)
      .save();
  } finally {
    delete element.dataset.pdfRoot;
    omitted.forEach((image) => delete image.dataset.pdfOmit);
    inlined.forEach((image) => delete image.dataset.pdfInline);
  }

  return { omittedImages: omitted.length };
};

export default downloadReportPdf;

// Sample data for marketing and decorative surfaces only (Home, auth art,
// 404). These are the app's real "Medium" palettes from backend/python/main.py,
// never shown as a user's own result.

export const SAMPLE_SUIT = [
  { name: "Emerald Green", hex: "#50C878" },
  { name: "Sapphire Blue", hex: "#0F52BA" },
  { name: "Ruby Red", hex: "#E0115F" },
  { name: "Dark Brown", hex: "#3B2F2F" },
  { name: "Black", hex: "#000000" },
  { name: "Olive Green", hex: "#6B8E23" },
  { name: "Terracotta", hex: "#E2725B" },
  { name: "Rich Brown", hex: "#654321" },
  { name: "Coral", hex: "#FF7F50" },
  { name: "Warm Orange", hex: "#FF8C00" },
  { name: "Warm Blue", hex: "#4682B4" },
  { name: "Muted Lavender", hex: "#D8BFD8" }
];

export const SAMPLE_AVOID = [
  { name: "Neon Green", hex: "#39FF14" },
  { name: "Neon Red", hex: "#FF073A" },
  { name: "Neon Yellow", hex: "#FFFF33" },
  { name: "Pale Lavender", hex: "#E6E6FA" }
];

// Face-shape outlines (viewBox 0 0 54 68), shared by Home and Results.
export const FACE_SHAPE_PATHS = {
  Heart: "M27 64 C10 50 4 36 4 22 C4 10 14 4 27 10 C40 4 50 10 50 22 C50 36 44 50 27 64Z",
  Oblong: "M12 8 H42 Q48 8 48 16 V54 Q48 64 27 64 Q6 64 6 54 V16 Q6 8 12 8Z",
  Oval: "M27 4 C44 4 50 20 50 34 C50 52 40 64 27 64 C14 64 4 52 4 34 C4 20 10 4 27 4Z",
  Round: "M27 6 C42 6 50 18 50 34 C50 52 40 62 27 62 C14 62 4 52 4 34 C4 18 12 6 27 6Z",
  Square: "M8 8 H46 Q50 8 50 12 V52 Q50 62 40 62 H14 Q4 62 4 52 V12 Q4 8 8 8Z"
};

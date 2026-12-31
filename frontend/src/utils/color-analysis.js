// sRGB (D65) -> CIELAB. These coordinates describe the photo, including its lighting.
export function lab(rgb) {
  const [r, g, b] = rgb
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const f = (v) => (v > (6 / 29) ** 3 ? Math.cbrt(v) : (v * 841) / 108 + 4 / 29);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function median(values) {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}
const center = (samples) => [0, 1, 2].map((i) => median(samples.map((s) => s[i])));
const jaw = [
  234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454,
];

// Conservative capture checks, not thresholds for classifying skin tones.
export function readPortrait({ data, width, height }, points) {
  const p = points.map(({ x, y }) => [x * width, y * height]);
  const [left, ly] = p[234],
    [right, ry] = p[454];
  const span = right - left;
  if (span < 135) throw Error("small");
  if (left < 0 || right >= width || p[10][1] < 0 || p[152][1] + span * 0.14 > height) throw Error("frame");
  if (Math.abs(ly - ry) > span * 0.15 || Math.abs((p[1][0] - left) / span - 0.5) > 0.115) throw Error("pose");
  // Check for distinct edges around the eyes, independent of cheek texture.
  const step = Math.max(1, Math.round(span / 220));
  const luminance = (k) => (data[k] + 2 * data[k + 1] + data[k + 2]) / 4;
  let edges = 0,
    total = 0;
  for (const id of [159, 386]) {
    const [cx, cy] = p[id].map(Math.round);
    const radius = Math.round(span * 0.09);
    if (cx - radius < 0 || cy - radius < 0 || cx + radius + step >= width || cy + radius + step >= height)
      throw Error("frame");
    for (let y = cy - radius; y < cy + radius; y += step)
      for (let x = cx - radius; x < cx + radius; x += step) {
        const k = (y * width + x) * 4;
        const v = luminance(k);
        if (
          Math.max(Math.abs(v - luminance(k + 4 * step)), Math.abs(v - luminance(k + 4 * width * step))) > 14
        )
          edges++;
        total++;
      }
  }
  if (edges < total * 0.01) throw Error("blur");
  const sample = (a, b, t, r = 0.043, feature = false) => {
    const x = Math.round(p[a][0] * (1 - t) + p[b][0] * t);
    const y = Math.round(p[a][1] * (1 - t) + p[b][1] * t);
    const radius = Math.round(span * r);
    const pixels = [];
    let clipped = 0;
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        if (i * i + j * j > radius * radius) continue;
        if (x + i < 0 || x + i >= width || y + j < 0 || y + j >= height) throw Error("frame");
        const k = ((y + j) * width + x + i) * 4;
        const rgb = [data[k], data[k + 1], data[k + 2]];
        if (Math.max(...rgb) >= 253 || Math.max(...rgb) <= 12) clipped++;
        pixels.push(rgb);
      }
    if (!feature && clipped > pixels.length * 0.35) throw Error("exposure");
    return center(pixels);
  };
  const regions = [
    sample(50, 205, 0.55),
    sample(280, 425, 0.55),
    sample(10, 9, 0.62),
    sample(172, 61, 0.54, 0.03),
    sample(397, 291, 0.54, 0.03),
  ];
  const labs = regions.map(lab);
  if (Math.abs(labs[0][0] - labs[1][0]) > 14 || Math.abs(labs[3][0] - labs[4][0]) > 17) throw Error("shadow");
  const rgb = center(regions);
  const [light, a, b] = lab(rgb);
  if (light < 7 || light > 97) throw Error("exposure");
  const brows = [sample(105, 66, 0.5, 0.022, true), sample(334, 296, 0.5, 0.022, true)];
  const contrast = medianContrast(light, brows);
  // Bright parts of the eye openings are a warning for strong casts, not a white card.
  const eyeLight = (outer, inner, top, bottom) => {
    const w = Math.abs(p[outer][0] - p[inner][0]);
    const h = p[bottom][1] - p[top][1];
    if (h < w * 0.12 || w < 12) throw Error("eyes");
    const pixels = [];
    for (let i = 1; i < 20; i++) {
      const t = i / 20;
      const x = Math.round(p[outer][0] * (1 - t) + p[inner][0] * t);
      const y0 = (p[top][1] + p[bottom][1]) / 2 + (t - 0.5) * (p[inner][1] - p[outer][1]);
      for (let j = -2; j <= 2; j++) {
        const y = Math.round(y0 + j * h * 0.1);
        if (x < 0 || x >= width || y < 0 || y >= height) throw Error("frame");
        const k = (y * width + x) * 4;
        pixels.push([data[k], data[k + 1], data[k + 2]]);
      }
    }
    pixels.sort((a, b) => b[1] - a[1]);
    return lab(center(pixels.slice(5, 24)));
  };
  const eyes = [eyeLight(33, 133, 159, 145), eyeLight(263, 362, 386, 374)];
  checkLighting(labs, eyes);
  const style = suggestSeason(labs, contrast);
  const { path } = fabricShape(points, width, height);
  return {
    width,
    height,
    path,
    light,
    a,
    b,
    chroma: Math.hypot(a, b),
    regions,
    style,
    contrast,
    hex: "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join(""),
  };
}

function medianContrast(light, brows) {
  const [l, r] = brows.map((rgb) => lab(rgb)[0]);
  return Math.abs(light - (l + r) / 2);
}

export function checkLighting(regions, eyes) {
  const [l, a, b] = center(regions);
  if (l < 14 || l > 94 || eyes.every(([v]) => v < 36)) throw Error("exposure");
  if (
    Math.hypot(a, b) < 5 ||
    a < -2 ||
    b < -3 ||
    eyes.every(([, x, y]) => Math.abs(x) > 17 || Math.abs(y) > 19)
  )
    throw Error("cast");
  for (const [i, j] of [
    [0, 1],
    [3, 4],
  ]) {
    if (Math.hypot(regions[i][1] - regions[j][1], regions[i][2] - regions[j][2]) > 12) throw Error("mixed");
  }
}

// Styling heuristics in photo space, not calibrated biological classifications.
// Prefer the median hue angle so one flushed cheek doesn't drive temperature.
export function suggestSeason(regions, contrast) {
  const hue = median(regions.map(([, a, b]) => (Math.atan2(b, a) * 180) / Math.PI));
  const chroma = median(regions.map(([, a, b]) => Math.hypot(a, b)));
  const warm = hue >= 50;
  const tone = hue > 55 ? 0 : hue < 45 ? 1 : 2;
  const vivid = contrast >= 26 || (chroma >= 29 && contrast >= 17);
  const season = warm ? (vivid ? "spring" : "autumn") : vivid ? "winter" : "summer";
  const depth = contrast >= 32 ? 1 : contrast < 15 ? 0 : 2;
  const intensity = vivid ? 0 : 1;
  return {
    tone,
    season,
    choices: [tone, depth, intensity, tone],
    palette: paletteFor([warm ? 0 : 1, depth, intensity, tone]),
  };
}

// Winter 2026 edit. Each season has its own order and shade of the featured colors.
const wardrobe = {
  spring: "9B3C38 794635 FFF1D6 98CFE1 92953E D95632 007970 EAB559 935073 374459",
  autumn: "593327 7B302E 70733B EEDDC2 64384A 38645F A65435 C99860 394552 99B6BF",
  summer: "A6C7E2 754257 594044 F4F1EC 866282 536075 92A291 517D83 B57586 88858D",
  winter: "731F3D 34233E 232530 F7F8FC 9BCFF7 412E32 004F62 173366 BE2247 425946",
};
const basics = [
  "F6E9D1 E6CDB1 D1AE82 B68B65 8B674B 654C40 47382B 313834 242829 171513",
  "F8F7FA E0DFE6 C9CED8 AAA9B5 828393 636478 474558 343746 202638 141419",
];
export function paletteFor([warm, depth, intensity, metal]) {
  const season = warm === 0 ? (intensity === 0 ? "spring" : "autumn") : intensity === 0 ? "winter" : "summer";
  const hues =
    warm === 0
      ? [9, 23, 42, 78, 166, 350]
      : warm === 1
        ? [340, 310, 263, 217, 185, 355]
        : [355, 28, 150, 178, 216, 310];
  const saturation = [70, 27, 46][intensity];
  const levels = [
    [84, 73, 62],
    [44, 32, 22],
    [77, 54, 30],
  ][depth];
  return [
    ...[wardrobe[season], basics[warm === 0 ? 0 : 1]].flatMap((row) =>
      row.split(" ").map((hex) => "#" + hex),
    ),
    ...levels.flatMap((l) => hues.map((h) => "hsl(" + h + " " + saturation + "% " + l + "%)")),
    ...[
      ["#eac878", "#ae7937"],
      ["#e1e4e9", "#9099a6"],
      ["#eac878", "#c5ccd6"],
    ][metal],
  ];
}

export function fabricShape(points, width, height) {
  const p = points.map(({ x, y }) => [x * width, y * height]);
  const [left, ly] = p[234],
    [right, ry] = p[454],
    span = right - left;
  // Use the detected contour rather than a fixed cutout. Leave clearance below the chin.
  const edge = jaw.map((i) => [p[i][0], p[i][1] + span * 0.024]);
  const path =
    "M0 " +
    (ly + span * 0.22) +
    " Q" +
    left +
    " " +
    ly +
    " " +
    edge.join(" L") +
    " Q" +
    right +
    " " +
    ry +
    " " +
    width +
    " " +
    (ry + span * 0.22) +
    " V" +
    height +
    " H0 Z";
  return { width, height, path };
}

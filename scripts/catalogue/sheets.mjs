/**
 * Khaka sheet renderer — hand-traced line work, not a flat illustration.
 *
 * The reference khakas an atelier works from are pencil-and-ink tracings on
 * paper: fine black line work, mirror-symmetric about the centre, dense vines
 * and flower sprays, scalloped necklines with fringe, stacked border bands,
 * drop motifs and jaal nets. This module draws in that language.
 *
 * Every sheet is built from its own listing: the motif family comes from the
 * design's motif style, the compositions from the garment part it covers, and
 * the legend records that listing's cloth and metal so the tracing is tied to
 * the product it belongs to.
 *
 * These remain CONCEPT tracings — a faithful drawing made from the
 * specification, not a scan of a traced production master — and every sheet
 * says so in its title block.
 */

const PAPER = "#F7F3E8";
const INK = "#23211C";
const GUIDE = "#C07386";
const CONCEPT_TAG = "CONCEPT TRACING · AWAITING TECHNICAL VERIFICATION";

const CLOTH = {
  black: "#17171A", "black with gold": "#17171A", "blush pink": "#E8C3C6", burgundy: "#5A1330",
  champagne: "#E4D3B4", "champagne gold": "#DCC79C", charcoal: "#3A3A3E", "charcoal grey": "#3A3A3E",
  "deep emerald": "#12453A", "deep maroon": "#4A0F1E", "deep purple": "#341046", "deep red": "#7A0E1B",
  "deep teal": "#123F47", emerald: "#1B5E4A", "gold on crimson": "#8E1220", "gold on maroon": "#54101C",
  "indigo with red border": "#20305C", ivory: "#EFE6D3", "ivory and gold": "#EFE6D3",
  "ivory with gold": "#EFE6D3", magenta: "#A3134C", maroon: "#5C101B", "midnight blue": "#182545",
  "midnight indigo": "#171E3F", mustard: "#C89230", "off-white": "#F2EEE3", olive: "#5E6B3A",
  "pale pistachio": "#D6DFA8", "peacock blue": "#116B86", "peacock green": "#0F6152",
  "powder blue": "#C4D5E4", "powder pink": "#EFD3D8", "rani pink": "#C2175B", "red with gold": "#A6121F",
  "royal blue": "#1C2E7A", "royal purple": "#4A1560", "rust orange": "#A94E24", "sage green": "#93A379",
  "sea green": "#2E7F6B", "slate blue": "#45607E", teal: "#146069", "temple red": "#9E1B22", wine: "#5B1030",
};

const METAL = {
  zari: { main: "#A8842F", name: "gold zari" },
  zardozi: { main: "#A8842F", name: "gold zardozi" },
  aari: { main: "#9A5B34", name: "aari chain-stitch" },
  thread: { main: "#6E7266", name: "thread work" },
  sequins: { main: "#8F959D", name: "sequin and badla" },
  beads: { main: "#A07F45", name: "dabka and bead" },
  mixed: { main: "#A8842F", name: "zari, dabka and sequin" },
};

const BANDS = new Set([
  "cuff", "sleeve-border", "daman", "hem-band", "border", "border-left", "border-right",
  "border-top", "border-bottom", "waistband",
]);

export const isBand = (type) => BANDS.has(type);
export const sheetSize = (type) => (isBand(type) ? { w: 1400, h: 620 } : { w: 1000, h: 1400 });

export function paletteFor(spec) {
  return { cloth: CLOTH[spec.colour] ?? "#3B3F63", metal: METAL[spec.work] ?? METAL.zari };
}

const seedOf = (code) => {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
};

/* ── line primitives ────────────────────────────────────────────────────── */

const n = (v) => Math.round(v * 10) / 10;
const stroke = (w = 1.15, o = 0.92, c = INK) =>
  `fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round" stroke-linejoin="round"`;

function dot(x, y, r = 2.4) {
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${INK}" opacity="0.85"/>`;
}

/** A five- or six-petal flower, outline only, the everyday unit of a tracing. */
function flower(x, y, r, petals = 5, rot = 0) {
  let s = "";
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.62;
    const py = y + Math.sin(a) * r * 0.62;
    const deg = (a * 180) / Math.PI + 90;
    s += `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(r * 0.42)}" ry="${n(r * 0.26)}" ${stroke(1, 0.95)} transform="rotate(${n(deg)} ${n(px)} ${n(py)})"/>`;
  }
  s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.2)}" ${stroke(1, 0.9)}/>`;
  s += dot(x, y, Math.max(1.2, r * 0.1));
  return s;
}

/** A spiral rose — the dense centre every floral border is built around. */
function rose(x, y, r) {
  let s = "";
  const turns = 2.4;
  const steps = 44;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns;
    const rad = r * (0.16 + 0.84 * t);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad * 0.94;
    d += `${i === 0 ? "M" : "L"} ${n(px)} ${n(py)} `;
  }
  s += `<path d="${d}" ${stroke(1.05, 0.95)}/>`;
  // two outer petals that open the spiral into a rose
  for (const a of [0.6, 3.4]) {
    s += `<path d="M ${n(x + Math.cos(a) * r * 0.55)} ${n(y + Math.sin(a) * r * 0.55)} Q ${n(x + Math.cos(a + 0.35) * r * 1.12)} ${n(y + Math.sin(a + 0.35) * r * 1.12)} ${n(x + Math.cos(a + 0.85) * r * 0.6)} ${n(y + Math.sin(a + 0.85) * r * 0.6)}" ${stroke(0.85, 0.7)}/>`;
  }
  return s;
}

function leaf(x, y, s, angle) {
  const d = `M ${n(x)} ${n(y)} C ${n(x + s * 0.55)} ${n(y - s * 0.55)} ${n(x + s * 1.05)} ${n(y - s * 0.2)} ${n(x + s)} ${n(y)} C ${n(x + s * 0.9)} ${n(y + s * 0.5)} ${n(x + s * 0.35)} ${n(y + s * 0.45)} ${n(x)} ${n(y)} Z`;
  return `<path d="${d}" ${stroke(0.95, 0.9)} transform="rotate(${n(angle)} ${n(x)} ${n(y)})"/><path d="M ${n(x)} ${n(y)} L ${n(x + s * 0.92)} ${n(y)}" ${stroke(0.7, 0.6)} transform="rotate(${n(angle)} ${n(x)} ${n(y)})"/>`;
}

/** The little spiral curl that fills the gaps in hand tracings. */
function curl(x, y, r, dir = 1) {
  const a0 = 0;
  let d = "";
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const a = a0 + dir * t * Math.PI * 2.1;
    const rad = r * (1 - t * 0.86);
    d += `${i === 0 ? "M" : "L"} ${n(x + Math.cos(a) * rad)} ${n(y + Math.sin(a) * rad)} `;
  }
  return `<path d="${d}" ${stroke(0.9, 0.8)}/>`;
}

/**
 * A drawn stem: a cubic S-curve with leaves alternating along it, flowers at the
 * joints and a curl at the tip — the way an atelier draws a flowering vine.
 */
function vine(x1, y1, x2, y2, opts = {}) {
  const { curve = 60, flowers = 5, flowerR = 12, leafS = 15, dense = 1, curlTip = true } = opts;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const c1x = x1 + dx * 0.33 + nx * curve;
  const c1y = y1 + dy * 0.33 + ny * curve;
  const c2x = x1 + dx * 0.66 - nx * curve * 0.55;
  const c2y = y1 + dy * 0.66 - ny * curve * 0.55;
  const at = (t) => {
    const u = 1 - t;
    return [
      u * u * u * x1 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x2,
      u * u * u * y1 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y2,
    ];
  };
  let s = `<path d="M ${n(x1)} ${n(y1)} C ${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(x2)} ${n(y2)}" ${stroke(1.05, 0.9)}/>`;
  const total = Math.max(2, Math.round(flowers * dense));
  for (let i = 0; i <= total; i++) {
    const t = (i + 0.5) / (total + 1);
    const [bx, by] = at(t);
    const dir = i % 2 === 0 ? 1 : -1;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    s += leaf(bx + nx * dir * 4, by + ny * dir * 4, leafS, angle + dir * 42);
    s += flower(bx + nx * dir * flowerR * 1.9, by + ny * dir * flowerR * 1.9, flowerR * (0.92 + (i % 3) * 0.06), 5, i * 0.7);
    if (i % 2 === 0) s += curl(bx - nx * dir * flowerR * 2.4, by - ny * dir * flowerR * 2.4, flowerR * 0.85, dir);
  }
  if (curlTip) {
    const [ex, ey] = at(1);
    s += curl(ex + nx * 12, ey + ny * 12, flowerR * 1.1, 1);
  }
  return s;
}

/**
 * A spray: a short stem that branches, each branch ending in a flower. Used to
 * mass the embroidery where a real garment is dense — the neckline and shoulder.
 */
function spray(x, y, len, angle, size = 1) {
  const rad = (angle * Math.PI) / 180;
  const ex = x + Math.cos(rad) * len;
  const ey = y + Math.sin(rad) * len;
  let s = vine(x, y, ex, ey, { curve: len * 0.22 * size, flowers: 3, flowerR: 10 * size, leafS: 13 * size });
  for (let i = 0; i < 3; i++) {
    const a = angle + (i - 1) * 26;
    const r2 = (a * Math.PI) / 180;
    const bx = x + Math.cos(rad) * len * 0.45;
    const by = y + Math.sin(rad) * len * 0.45;
    const lx = bx + Math.cos(r2) * len * 0.55;
    const ly = by + Math.sin(r2) * len * 0.55;
    s += vine(bx, by, lx, ly, { curve: len * 0.16 * size, flowers: 2, flowerR: 8.5 * size, leafS: 11 * size });
  }
  return s;
}

/** Mughal drop, with the bead fringe a khaka always draws beneath it. */
function drop(x, y, r) {
  const d = `M ${n(x)} ${n(y - r)} C ${n(x + r * 0.9)} ${n(y - r * 0.55)} ${n(x + r * 0.78)} ${n(y + r * 0.5)} ${n(x)} ${n(y + r)} C ${n(x - r * 0.78)} ${n(y + r * 0.5)} ${n(x - r * 0.9)} ${n(y - r * 0.55)} ${n(x)} ${n(y - r)} Z`;
  let s = `<path d="${d}" ${stroke(1.2, 0.95)}/>`;
  s += `<path d="M ${n(x)} ${n(y - r * 0.62)} C ${n(x + r * 0.5)} ${n(y - r * 0.1)} ${n(x + r * 0.34)} ${n(y + r * 0.5)} ${n(x)} ${n(y + r * 0.72)} C ${n(x - r * 0.34)} ${n(y + r * 0.5)} ${n(x - r * 0.5)} ${n(y - r * 0.1)} ${n(x)} ${n(y - r * 0.62)} Z" ${stroke(0.9, 0.85)}/>`;
  s += leaf(x - r * 0.55, y - r * 0.82, r * 0.5, -150);
  s += leaf(x + r * 0.55, y - r * 0.82, r * 0.5, -30);
  for (let i = 0; i < 5; i++) {
    const t = -0.55 + i * 0.28;
    s += dot(x + Math.sin(i * 1.7) * r * 0.28, y + r * t, 2.1);
  }
  for (let i = 0; i < 5; i++) {
    const px = x - r * 0.5 + i * r * 0.25;
    s += `<path d="M ${n(px)} ${n(y + r * 0.92)} l 0 ${n(r * 0.2 + (i % 2) * r * 0.08)}" ${stroke(0.8, 0.7)}/>`;
    s += dot(px, y + r * 1.2 + (i % 2) * r * 0.08, 1.9);
  }
  return s;
}

/**
 * A packed mass of scrollwork — how the neckline and yoke area of a real khaka
 * looks: flowers, curls and leaves touching each other, row offset from row.
 */
function mass(x, y, w, h, step = 44, seed = 0, spec = null) {
  let s = "";
  const unit = spec ? unitFor(spec) : null;
  let row = 0;
  for (let cy = y; cy <= y + h; cy += step * 0.86, row++) {
    for (let cx = x + (row % 2 ? step * 0.5 : 0); cx <= x + w; cx += step) {
      const pick = (row + Math.round((cx - x) / step) + seed) % 4;
      if (pick === 0 && unit) s += unit(cx, cy, step * 0.3);
      else if (pick === 1) s += curl(cx, cy, step * 0.28, row % 2 ? 1 : -1);
      else s += flower(cx, cy, step * 0.3, pick === 2 ? 5 : 6, row * 0.6 + cx * 0.01);
      if (pick !== 1) s += leaf(cx + step * 0.28, cy + step * 0.16, step * 0.3, -24);
    }
  }
  return s;
}

/**
 * A fan of massed scrollwork spreading out from a neckline: each row is wider
 * than the one above it, so the work follows the edge of the opening.
 */
function fanMass(cx, yTop, yBot, halfTop, halfBot, step = 46, seed = 0, spec = null) {
  let s = "";
  const unit = spec ? unitFor(spec) : null;
  let row = 0;
  for (let y = yTop; y <= yBot; y += step * 0.84, row++) {
    const t = (y - yTop) / Math.max(1, yBot - yTop);
    const half = halfTop + (halfBot - halfTop) * t;
    const cols = Math.max(1, Math.round((half * 2) / step));
    for (let i = 0; i <= cols; i++) {
      const x = cx - half + (i / cols) * half * 2;
      const pick = (row + i * 3 + seed) % 5;
      if (pick === 0 && unit) s += unit(x, y, step * 0.32);
      else if (pick === 1) s += curl(x, y, step * 0.3, i % 2 ? 1 : -1);
      else if (pick === 2) s += rose(x, y, step * 0.34);
      else s += flower(x, y, step * 0.3, pick === 3 ? 6 : 5, row * 0.7 + i);
      if (pick !== 1) s += leaf(x + step * 0.3, y + step * 0.14, step * 0.32, i % 2 ? -28 : 28);
    }
  }
  return s;
}

/** An even field grid: repeating buta, the way a traced panel fills its ground. */
function grid(x, y, w, h, cols, rows, draw, r, offsetRow = true) {
  let s = "";
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cx = x + (w / Math.max(1, cols - 1)) * i + (offsetRow && j % 2 ? w / (cols - 1) / 2 : 0);
      const cy = y + (h / Math.max(1, rows - 1)) * j;
      s += draw(cx, cy, r);
    }
  }
  return s;
}

/** All-over net: small flowers on a diagonal lattice. */
let jaalClipId = 0;

function jaal(x, y, w, h, step, r = 8) {
  // A jaal net drawn on the diagonal with a flower at every crossing. The ruled
  // net is clipped to its field; the flowers sit inside the edge, never cut.
  const cols = Math.ceil(w / step) + 2;
  const rows = Math.ceil(h / step) + 2;
  const id = `jaal-clip-${++jaalClipId}`;
  let lines = "";
  for (let k = -rows; k <= cols; k++) {
    lines += `<path d="M ${n(x + k * step)} ${n(y)} L ${n(x + k * step + h)} ${n(y + h)}" ${stroke(0.6, 0.32)}/>`;
    lines += `<path d="M ${n(x + k * step)} ${n(y + h)} L ${n(x + k * step + h)} ${n(y)}" ${stroke(0.6, 0.32)}/>`;
  }
  let blooms = "";
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cx = x + (i + (j % 2 ? 0.5 : 0)) * step;
      const cy = y + j * step;
      if (cx < x + r * 1.8 || cx > x + w - r * 1.8) continue;
      if (cy < y + r * 1.8 || cy > y + h - r * 1.8) continue;
      blooms += flower(cx, cy, r, 6, (i + j) * 0.35);
      blooms += leaf(cx + r * 1.4, cy + r * 1.1, r * 1.1, -30);
      blooms += leaf(cx - r * 1.4, cy - r * 1.1, r * 1.1, 150);
    }
  }
  return `<defs><clipPath id="${id}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath></defs><g clip-path="url(#${id})">${lines}</g>${blooms}`;
}


function border(x, y, w, h, opts = {}) {
  const { dense = 1, fringe = true, motifs = true } = opts;
  let s = `<path d="M ${n(x)} ${n(y)} L ${n(x + w)} ${n(y)} M ${n(x)} ${n(y + h)} L ${n(x + w)} ${n(y + h)}" ${stroke(1.5, 0.95)}/>`;
  s += `<path d="M ${n(x)} ${n(y + 7)} L ${n(x + w)} ${n(y + 7)} M ${n(x)} ${n(y + h - 7)} L ${n(x + w)} ${n(y + h - 7)}" ${stroke(0.8, 0.8)}/>`;
  // a running scroll drawn inside the rules, the way a worked border is traced
  let scroll = `M ${n(x)} ${n(y + h * 0.5)}`;
  const bumps = Math.max(2, Math.round(w / 54));
  for (let i = 1; i <= bumps; i++) {
    const px = x + (w / bumps) * i;
    const dir = i % 2 ? -1 : 1;
    scroll += ` Q ${n(px - w / bumps / 2)} ${n(y + h * 0.5 + dir * h * 0.26)} ${n(px)} ${n(y + h * 0.5)}`;
  }
  s += `<path d="${scroll}" ${stroke(0.75, 0.6)}/>`;
  const unit = Math.max(46, h * 1.9);
  const count = Math.max(3, Math.round(w / unit));
  const step = w / count;
  for (let i = 0; i < count && motifs; i++) {
    const cx = x + step * (i + 0.5);
    s += rose(cx, y + h * 0.52, Math.min(step * 0.3, h * 0.3) * (0.95 + (i % 3) * 0.05));
    s += leaf(cx + step * 0.3, y + h * 0.5, h * 0.26, -18);
    s += leaf(cx - step * 0.3, y + h * 0.5, h * 0.26, 198);
    if (dense > 0.5) s += curl(cx + step * 0.42, y + h * 0.34, h * 0.12, 1) + curl(cx - step * 0.42, y + h * 0.66, h * 0.12, -1);
  }
  if (fringe) {
    for (let i = 0; i < count * 2; i++) {
      const px = x + (w / (count * 2)) * (i + 0.5);
      s += `<path d="M ${n(px)} ${n(y + h)} l 0 9" ${stroke(0.7, 0.6)}/>` + dot(px, y + h + 11, 1.6);
    }
  }
  return s;
}

/** Neckline: an arc with a scalloped worked edge, fringe, and drops below. */
function neckArc(x0, x1, y, dropDepth) {
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  let s = `<path d="M ${n(x0)} ${n(y)} Q ${n(cx)} ${n(y + dropDepth)} ${n(x1)} ${n(y)}" ${stroke(1.5, 0.95)}/>`;
  s += `<path d="M ${n(x0)} ${n(y - 16)} Q ${n(cx)} ${n(y + dropDepth - 16)} ${n(x1)} ${n(y - 16)}" ${stroke(1, 0.85)}/>`;
  const scallops = 12;
  for (let i = 0; i < scallops; i++) {
    const t0 = i / scallops;
    const t1 = (i + 1) / scallops;
    const px = (t) => x0 + w * t;
    const py = (t) => y + dropDepth * 2 * t * (1 - t);
    s += `<path d="M ${n(px(t0))} ${n(py(t0) - 16)} Q ${n(px((t0 + t1) / 2))} ${n(py((t0 + t1) / 2) + 8)} ${n(px(t1))} ${n(py(t1) - 16)}" ${stroke(0.85, 0.8)}/>`;
    const mx = px((t0 + t1) / 2);
    const my = py((t0 + t1) / 2);
    s += flower(mx, my - 26, 7, 6, i * 0.4);
    s += `<path d="M ${n(mx)} ${n(my - 16)} l 0 12" ${stroke(0.7, 0.7)}/>` + dot(mx, my - 4, 1.7);
  }
  return s;
}

/** Stacked chevron borders, the way a lehenga gore is finished. */
function chevrons(x, y, w, h, rows) {
  let s = "";
  for (let r = 0; r < rows; r++) {
    const ry = y + r * (h / rows);
    const lift = h / rows / 2;
    s += `<path d="M ${n(x)} ${n(ry)} L ${n(x + w / 2)} ${n(ry + lift)} L ${n(x + w)} ${n(ry)}" ${stroke(1.2, 0.9)}/>`;
    s += `<path d="M ${n(x)} ${n(ry + 5)} L ${n(x + w / 2)} ${n(ry + lift + 5)} L ${n(x + w)} ${n(ry + 5)}" ${stroke(0.7, 0.7)}/>`;
    const count = Math.max(3, Math.round(w / 62));
    for (let i = 0; i < count; i++) {
      const px = x + (w / count) * (i + 0.5);
      const py = ry + lift * (1 - Math.abs((i + 0.5) / count - 0.5) * 2) + 2;
      s += flower(px, py + lift * 0.5, 8, 5, i);
      s += leaf(px + 16, py + lift * 0.5, 11, -30);
    }
  }
  return s;
}

function medallion(x, y, r) {
  let s = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${stroke(1.2, 0.9)}/>`;
  s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.72)}" ${stroke(0.8, 0.8)}/>`;
  s += rose(x, y, r * 0.56);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    s += flower(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.17, 5, a);
  }
  return s;
}

/* ── motif families ─────────────────────────────────────────────────────── */

function peacockLine(x, y, r) {
  let s = `<ellipse cx="${n(x)}" cy="${n(y + r * 0.5)}" rx="${n(r * 0.33)}" ry="${n(r * 0.45)}" ${stroke(1.05, 0.9)}/>`;
  s += `<path d="M ${n(x)} ${n(y + r * 0.15)} q ${n(r * 0.32)} ${n(-r * 0.3)} ${n(r * 0.05)} ${n(-r * 0.6)}" ${stroke(1.05, 0.9)}/>`;
  s += `<circle cx="${n(x + r * 0.05)}" cy="${n(y - r * 0.48)}" r="${n(r * 0.13)}" ${stroke(1, 0.9)}/>`;
  s += `<path d="M ${n(x + r * 0.05)} ${n(y - r * 0.6)} l 0 ${n(-r * 0.17)}" ${stroke(0.9, 0.8)}/>` + dot(x + r * 0.05, y - r * 0.8, 1.8);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i / 4) * Math.PI;
    const ex = x + Math.cos(a) * r * 0.85;
    const ey = y + r * 0.45 + Math.sin(a) * r * 0.72;
    s += `<path d="M ${n(x)} ${n(y + r * 0.62)} Q ${n((x + ex) / 2)} ${n((y + ey) / 2 - r * 0.34)} ${n(ex)} ${n(ey)}" ${stroke(0.85, 0.85)}/>`;
    s += `<circle cx="${n(ex)}" cy="${n(ey)}" r="${n(r * 0.12)}" ${stroke(0.9, 0.9)}/>` + dot(ex, ey, 1.5);
  }
  return s;
}

function geometricUnit(x, y, r) {
  const dia = (k) => `${n(x)} ${n(y - k)} ${n(x + k)} ${n(y)} ${n(x)} ${n(y + k)} ${n(x - k)} ${n(y)}`;
  return (
    `<polygon points="${dia(r)}" ${stroke(1.05, 0.9)}/>` +
    `<polygon points="${dia(r * 0.64)}" ${stroke(0.85, 0.85)}/>` +
    `<polygon points="${dia(r * 0.3)}" ${stroke(0.75, 0.8)}/>` +
    dot(x, y, 1.8)
  );
}

function eyeletUnit(x, y, r) {
  let s = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.55)}" ${stroke(1.05, 0.9)}/>`;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    s += `<path d="M ${n(x + Math.cos(a) * r * 0.55)} ${n(y + Math.sin(a) * r * 0.55)} L ${n(x + Math.cos(a) * r)} ${n(y + Math.sin(a) * r)}" ${stroke(0.8, 0.8)}/>`;
    s += dot(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.7);
  }
  return s;
}

function mukaishUnit(x, y, r) {
  let s = "";
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    s += `<path d="M ${n(x + Math.cos(a) * r * 0.35)} ${n(y + Math.sin(a) * r * 0.35)} L ${n(x + Math.cos(a) * r)} ${n(y + Math.sin(a) * r)}" ${stroke(0.85, 0.85)}/>`;
  }
  return s + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.28)}" ${stroke(1, 0.9)}/>` + dot(x, y, 1.6);
}

/** The unit a design repeats, chosen by its own motif style. */
function unitFor(spec) {
  switch (spec.motif) {
    case "peacock": return peacockLine;
    case "geometric": return geometricUnit;
    case "cutwork": return eyeletUnit;
    case "mughal":
    case "traditional":
    case "paisley":
      return (x, y, r) => drop(x, y, r * 0.95);
    default:
      return spec.work === "sequins" ? mukaishUnit : rose;
  }
}

const motifName = (spec) =>
  ({ floral: "floral rose", mughal: "Mughal buta", traditional: "traditional buta", peacock: "peacock",
     geometric: "geometric", cutwork: "cutwork eyelet", modern: "modern floral", paisley: "paisley" }[spec.motif] ??
   "floral");

/** Small filler flowers between the main units, so the tracing reads dense. */
function scatter(x0, y0, x1, y1, cols, rows, r, spec, seed, jitter = 18) {
  let s = "";
  const unit = unitFor(spec);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if ((i + j + seed) % 3 === 0) continue;
      const x = x0 + ((x1 - x0) / Math.max(1, cols - 1)) * i + ((i + j) % 2 ? jitter / 2 : -jitter / 2);
      const y = y0 + ((y1 - y0) / Math.max(1, rows - 1)) * j;
      s += (i + j) % 2 ? flower(x, y, r * 0.62, 6, i) : unit(x, y, r);
    }
  }
  return s;
}

/* ── technical furniture ────────────────────────────────────────────────── */

function frame(W, H) {
  const t = 24;
  return (
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${PAPER}"/>` +
    `<rect x="${t}" y="${t}" width="${W - t * 2}" height="${H - t * 2}" ${stroke(1.1, 0.5)}/>` +
    `<rect x="${t + 6}" y="${t + 6}" width="${W - t * 2 - 12}" height="${H - t * 2 - 12}" ${stroke(0.5, 0.35)}/>`
  );
}

function titleBlock(spec, component, W, H) {
  const metal = METAL[spec.work] ?? METAL.zari;
  return `
  <rect x="52" y="${H - 148}" width="${W - 104}" height="94" ${stroke(1.1, 0.65)}/>
  <text x="76" y="${H - 110}" font-family="Georgia, serif" font-size="26" fill="${INK}">${component.label}</text>
  <text x="76" y="${H - 76}" font-family="Georgia, 'Times New Roman', serif" font-size="14" fill="${INK}" opacity="0.72">${motifName(spec)} · ${metal.name} · SCALE 1:4</text>
  <text x="${W - 76}" y="${H - 110}" text-anchor="end" font-family="Georgia, serif" font-size="19" fill="${INK}" opacity="0.85">${spec.code}</text>
  <text x="${W - 76}" y="${H - 76}" text-anchor="end" font-family="Georgia, serif" font-size="12" fill="${GUIDE}" letter-spacing="1.4">${CONCEPT_TAG}</text>`;
}

function legend(spec, W) {
  const cloth = CLOTH[spec.colour] ?? "#3B3F63";
  const metal = METAL[spec.work] ?? METAL.zari;
  return `
  <rect x="52" y="44" width="${W - 104}" height="54" ${stroke(0.8, 0.45)}/>
  <rect x="68" y="54" width="30" height="32" fill="${cloth}" stroke="${INK}" stroke-width="0.8"/>
  <rect x="104" y="54" width="30" height="32" fill="${metal.main}" stroke="${INK}" stroke-width="0.8"/>
  <text x="150" y="70" font-family="Georgia, serif" font-size="15" fill="${INK}">${spec.colour.toUpperCase()} · ${metal.name.toUpperCase()}</text>
  <text x="150" y="88" font-family="Georgia, serif" font-size="11.5" fill="${GUIDE}" letter-spacing="1.1">${CONCEPT_TAG}</text>`;
}

/* ── garment geometry ───────────────────────────────────────────────────── */

function panelPath(W, H, opts = {}) {
  const { shoulder = 34, neck = 78, hemFlare = 22, hem = 210 } = opts;
  const l = 74;
  const r = W - 74;
  const t = 150;
  const b = H - hem;
  return {
    l, r, t, b,
    d: `M ${l + 44} ${t} L ${W / 2 - 92} ${t} Q ${W / 2} ${t + neck} ${W / 2 + 92} ${t} L ${r - 44} ${t} L ${r} ${t + shoulder + 52} L ${r + hemFlare} ${b} L ${l - hemFlare} ${b} L ${l} ${t + shoulder + 52} Z`,
  };
}

/* ── compositions ───────────────────────────────────────────────────────── */

function frontPanel(spec, W, H, seed) {
  const short = spec.garment === "lehenga" || spec.garment === "blouse";
  const deep = short ? 128 : spec.garment === "sherwani" ? 86 : 74;
  const p = panelPath(W, H, short ? { neck: deep, hemFlare: 34, hem: 470 } : { neck: deep });
  const unit = unitFor(spec);
  const cx = W / 2;
  let s = `<path d="${p.d}" ${stroke(1.3, 0.5)}/>`;
  s += `<path d="M ${cx} ${p.t + 78} L ${cx} ${p.b}" stroke="${GUIDE}" stroke-width="0.9" opacity="0.42" stroke-dasharray="12 7 3 7"/>`;

  // Neckline, then the massed yoke that a real sherwani khaka fills under it.
  s += neckArc(cx - 92, cx + 92, p.t, deep);
  s += mass(cx - 250, p.t + deep + 18, 500, 188, 44, seed, spec);
  // the yoke is closed with a scalloped ledge; the mass stops exactly on it
  const ledgeY = p.t + 286;
  s += `<path d="M ${cx - 254} ${ledgeY} Q ${cx} ${ledgeY + 44} ${cx + 254} ${ledgeY}" ${stroke(1.1, 0.85)}/>`;
  const ledge = (t) => ledgeY + 44 * 2 * t * (1 - t);
  for (let i = 0; i < 11; i++) {
    const t0 = i / 11;
    const t1 = (i + 1) / 11;
    s += `<path d="M ${n(cx - 254 + 508 * t0)} ${n(ledge(t0))} Q ${n(cx - 254 + 508 * (t0 + t1) / 2)} ${n(ledge((t0 + t1) / 2) + 14)} ${n(cx - 254 + 508 * t1)} ${n(ledge(t1))}" ${stroke(0.8, 0.7)}/>`;
  }

  // Placket border, tight and continuous down the centre front.
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 34;
    s += `<path d="M ${bx} ${p.t + 330} L ${bx} ${p.b - 150}" ${stroke(1.05, 0.8)}/>`;
    for (let i = 0; i < 14; i++) {
      const y = p.t + 360 + i * ((p.b - 520 - p.t) / 13);
      s += i % 2 ? flower(bx + dir * 22, y, 11, 5, i * 0.5) : curl(bx + dir * 20, y, 11, dir);
    }
  }
  for (let i = 0; i < 9; i++) {
    const y = p.t + 380 + i * ((p.b - 560 - p.t) / 8);
    s += (i % 2 ? unit : rose)(cx, y, 13 + (i / 8) * 8);
  }

  // Side-seam borders with scrolls, the flat worked edge on both sides.
  for (const dir of [-1, 1]) {
    const sx = dir < 0 ? p.l + 40 : p.r - 40;
    s += `<path d="M ${sx} ${p.t + 170} L ${sx} ${p.b - 150}" ${stroke(1.05, 0.8)}/>`;
    s += `<path d="M ${sx + dir * 26} ${p.t + 170} L ${sx + dir * 26} ${p.b - 150}" ${stroke(0.75, 0.7)}/>`;
    for (let i = 0; i < 12; i++) {
      const y = p.t + 200 + i * ((p.b - 380 - p.t) / 11);
      s += i % 2 ? curl(sx + dir * 13, y, 11, dir) : flower(sx + dir * 13, y, 11, 6, i);
    }
  }

  // Field: repeating buta on an even grid, thinning nothing — a tracing fills it.
  // Field: buta in a staggered net, each alternate row stepped half a repeat.
  for (const dir of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 3; col++) {
        const x = cx + dir * (86 + col * 118 + (row % 2 ? 58 : 0));
        const y = p.t + 372 + row * ((p.b - 620 - p.t) / 5);
        if (x > p.r - 120) continue;
        s += (row + col) % 2 ? (unit === rose ? flower(x, y, 15, 6, row) : unit(x, y, 14)) : flower(x, y, 15, 5, row * 0.8);
        s += leaf(x + 22, y + 10, 14, -26);
      }
    }
  }

  // Hem: two stacked borders and fringe, all inside the cut line.
  s += border(96, p.b - 250, W - 192, 104, { dense: 1 });
  s += border(96, p.b - 128, W - 192, 94, { dense: 0.8, fringe: false });

  // Sleeve-cap seams.
  s += `<path d="M ${p.l + 18} ${p.t + 60} Q ${p.l + 96} ${p.t + 116} ${p.l + 150} ${p.t + 268}" ${stroke(0.85, 0.45)}/>`;
  s += `<path d="M ${p.r - 18} ${p.t + 60} Q ${p.r - 96} ${p.t + 116} ${p.r - 150} ${p.t + 268}" ${stroke(0.85, 0.45)}/>`;
  return short ? `<g transform="translate(0 168)">${s}</g>` : s;
}

function backPanel(spec, W, H, seed) {
  const p = panelPath(W, H, { neck: 54 });
  const unit = unitFor(spec);
  const cx = W / 2;
  let s = `<path d="${p.d}" ${stroke(1.3, 0.5)}/>`;
  s += `<path d="M ${cx} ${p.t + 56} L ${cx} ${p.b}" stroke="${GUIDE}" stroke-width="0.9" opacity="0.4" stroke-dasharray="12 7 3 7"/>`;
  s += neckArc(cx - 92, cx + 92, p.t, 40);
  // yoke massed across the back neck, then the big back medallion
  s += mass(cx - 232, p.t + 62, 464, 178, 42, seed + 2, spec);
  s += medallion(cx, p.t + 396, 100);
  for (let i = 0; i < 4; i++) {
    const a2 = (i / 4) * Math.PI * 2 + Math.PI / 4;
    s += (i % 2 ? flower : unit)(cx + Math.cos(a2) * 196, p.t + 396 + Math.sin(a2) * 196, 20);
    s += curl(cx + Math.cos(a2 + 0.4) * 250, p.t + 396 + Math.sin(a2 + 0.4) * 250, 14, i % 2 ? 1 : -1);
  }
  // scrolls falling from the medallion, and a buta net under them
  for (const dir of [-1, 1]) {
    s += vine(cx + dir * 120, p.t + 520, cx + dir * 210, p.b - 300, { curve: -54, flowers: 4, flowerR: 12, leafS: 13 });
  }
  s += grid(p.l + 210, p.t + 620, W - 2 * (p.l + 120), p.b - 900 - p.t, 3, 3, (x, y, r) => (unit === rose ? flower(x, y, r, 5, 2) : unit(x, y, r)), 14, false);
  // side seam borders
  for (const dir of [-1, 1]) {
    const sx = dir < 0 ? p.l + 42 : p.r - 42;
    s += `<path d="M ${sx} ${p.t + 170} L ${sx} ${p.b - 150}" ${stroke(1.05, 0.8)}/>`;
    for (let i = 0; i < 12; i++) {
      const y = p.t + 200 + i * ((p.b - 380 - p.t) / 11);
      s += i % 2 ? curl(sx + dir * 14, y, 11, dir) : flower(sx + dir * 14, y, 11, 6, i);
    }
  }
  s += border(96, p.b - 250, W - 192, 104);
  s += border(96, p.b - 128, W - 192, 94, { dense: 0.8, fringe: false });
  return s;
}

function halfFront(spec, W, H, seed, side) {
  // One side of a front opening: massed at the neck, bordered along the placket,
  // filled with a repeating buta grid, finished with the same double hem border.
  const p = panelPath(W, H);
  const unit = unitFor(spec);
  const cx = W / 2;
  const placketX = side === "left" ? W - 210 : 210;
  let s = `<path d="${p.d}" ${stroke(1.3, 0.5)}/>`;
  s += `<path d="M ${cx} ${p.t + 78} L ${cx} ${p.b}" ${stroke(0.85, 0.45)} stroke-dasharray="10 6"/>`;
  s += neckArc(cx - 92, cx + 92, p.t, 78);
  const sideSign = side === "left" ? 1 : -1;
  s += mass(placketX - 150 * 1, p.t + 96, 300, 170, 42, seed + 4, spec);
  s += spray(cx + sideSign * 210, p.t + 70, 130, sideSign > 0 ? -20 : 200, 0.95);

  // Placket border on the opening edge
  for (const off of [0, 30, 60]) {
    s += `<path d="M ${placketX + sideSign * -off} ${p.t + 300} L ${placketX + sideSign * -off} ${p.b - 160}" ${stroke(off === 0 ? 1.1 : 0.7, off === 0 ? 0.85 : 0.6)}/>`;
  }
  for (let i = 0; i < 13; i++) {
    const y = p.t + 330 + i * ((p.b - 500 - p.t) / 12);
    s += i % 2 ? flower(placketX + sideSign * -45, y, 12, 5, i) : curl(placketX + sideSign * -45, y, 12, sideSign);
    s += i % 3 === 0 ? (unit)(placketX + sideSign * -110, y + 20, 12) : "";
  }

  // Field grid
  const fx = sideSign > 0 ? 200 : cx + 60;
  s += grid(fx, p.t + 360, Math.abs(placketX - fx) - 90, p.b - 560 - p.t, 2, 5, (x, y, r) => (unit === rose ? flower(x, y, r, 6, 2) : unit(x, y, r)), 13);

  // Side seam border
  const sx = sideSign > 0 ? p.r - 40 : p.l + 40;
  s += `<path d="M ${sx} ${p.t + 170} L ${sx} ${p.b - 150}" ${stroke(1.05, 0.8)}/>`;
  for (let i = 0; i < 12; i++) {
    const y = p.t + 200 + i * ((p.b - 380 - p.t) / 11);
    s += i % 2 ? curl(sx - sideSign * 14, y, 11, -sideSign) : flower(sx - sideSign * 14, y, 11, 6, i);
  }

  s += border(96, p.b - 250, W - 192, 104);
  s += border(96, p.b - 128, W - 192, 94, { dense: 0.8, fringe: false });
  return s;
}

function sleeve(spec, W, H, seed) {
  const l = 150;
  const r = W - 150;
  const t = 170;
  const b = H - 240;
  const d = `M ${l + 60} ${t} Q ${W / 2} ${t - 40} ${r - 60} ${t} L ${r - 20} ${b} L ${l + 20} ${b} Z`;
  const unit = unitFor(spec);
  let s = `<path d="${d}" ${stroke(1.3, 0.55)}/>`;
  s += `<path d="M ${W / 2} ${t - 10} L ${W / 2} ${b}" ${stroke(0.85, 0.45)} stroke-dasharray="10 7"/>`;
  // sleeve head massed, then a repeating buta field, then a worked cuff
  s += mass(l + 105, t + 40, W - 2 * (l + 105), 130, 40, seed, spec);
  s += medallion(W / 2, t + 320, 84);
  s += grid(l + 120, t + 450, W - 2 * (l + 120), b - 660 - t, 3, 3, (x, y, r) => (unit === rose ? flower(x, y, r, 6, 3) : unit(x, y, r)), 14);
  // a curled trail either side of the centre line
  s += vine(W / 2 - 26, t + 260, W / 2 - 26, b - 150, { curve: 34, flowers: 5, flowerR: 11, leafS: 12 });
  s += vine(W / 2 + 26, t + 260, W / 2 + 26, b - 150, { curve: -34, flowers: 5, flowerR: 11, leafS: 12 });
  s += `<path d="M ${l + 46} ${b - 150} L ${r - 46} ${b - 150}" ${stroke(0.9, 0.5)} stroke-dasharray="10 7"/>`;
  s += border(l + 42, b - 132, W - 2 * (l + 42), 82, { dense: 0.95 });
  return s;
}

function kali(spec, W, H, seed) {
  const cx = W / 2;
  const t = 160;
  const b = H - 240;
  const topHalf = 104;
  const botHalf = 372;
  const d = `M ${cx - topHalf} ${t} L ${cx + topHalf} ${t} L ${cx + botHalf} ${b} L ${cx - botHalf} ${b} Z`;
  const unit = unitFor(spec);
  let s = `<path d="${d}" ${stroke(1.3, 0.55)}/>`;
  s += `<path d="M ${cx} ${t} L ${cx} ${b}" ${stroke(0.85, 0.45)} stroke-dasharray="10 7"/>`;
  // the gore: polished medallion at the waist, drop column down the centre,
  // buta grid spreading with the panel, chevrons stacking to the hem
  s += medallion(cx, t + 210, 82);
  s += chevrons(cx - botHalf + 26, b - 246, botHalf * 2 - 52, 196, 4);
  for (let i = 0; i < 4; i++) {
    s += drop(cx, t + 360 + i * 116, 28);
    s += flower(cx - 74, t + 378 + i * 116, 12, 5, i);
    s += flower(cx + 74, t + 378 + i * 116, 12, 5, i + 2);
    s += curl(cx - 128, t + 410 + i * 116, 12, -1);
    s += curl(cx + 128, t + 410 + i * 116, 12, 1);
  }
  s += grid(cx - 230, t + 300, 460, 470, 4, 5, (x, y, r) => (unit === rose ? flower(x, y, r, 5, (y / 40) % 3) : unit(x, y, r)), 12);
  // side seam borders, converging with the gore
  for (const dir of [-1, 1]) {
    const xTop = cx + dir * (topHalf - 18);
    const xBot = cx + dir * (botHalf - 22);
    s += `<path d="M ${xTop} ${t + 24} L ${xBot} ${b - 250}" ${stroke(1.1, 0.85)}/>`;
    s += `<path d="M ${xTop + dir * -22} ${t + 24} L ${xBot + dir * -22} ${b - 250}" ${stroke(0.7, 0.6)}/>`;
    for (let i = 0; i < 10; i++) {
      const q = (i + 0.5) / 10;
      const x = xTop + (xBot - xTop) * q - dir * 11;
      const y = t + 40 + (b - 280 - t) * q;
      s += (i % 2 ? flower : unit)(x, y, 10.5);
    }
  }
  s += `<path d="M ${cx - 92} ${b - 268} L ${cx + 92} ${b - 268}" ${stroke(0.9, 0.6)}/>`;
  return s;
}

function pallu(spec, W, H, seed) {
  // The pallu is traced flat: the net at the shoulder, a medallion, the worked
  // end with its fall of borders, and side borders up both selvedges.
  const l = 96;
  const r = W - 96;
  const t = 160;
  const b = H - 250;
  const unit = unitFor(spec);
  let s = `<rect x="${l}" y="${t}" width="${r - l}" height="${b - t}" ${stroke(1.3, 0.55)}/>`;
  s += `<path d="M ${W / 2} ${t} L ${W / 2} ${b}" ${stroke(0.85, 0.45)} stroke-dasharray="10 7"/>`;
  for (const dir of [-1, 1]) {
    const sx = dir > 0 ? r - 44 : l + 44;
    s += `<path d="M ${sx} ${t + 20} L ${sx} ${b - 20}" ${stroke(1.05, 0.8)}/>`;
    for (let i = 0; i < 12; i++) {
      const y = t + 44 + i * ((b - 90 - t) / 11);
      s += i % 2 ? curl(sx - dir * 15, y, 10, -dir) : flower(sx - dir * 15, y, 10, 6, i);
    }
  }
  s += jaal(l + 84, t + 40, W - 2 * (l + 84), 300, 76, 8);
  s += medallion(W / 2, t + 430, 88);
  for (let i = 0; i < 4; i++) {
    const a2 = (i / 4) * Math.PI * 2 + Math.PI / 4;
    s += drop(W / 2 + Math.cos(a2) * 176, t + 430 + Math.sin(a2) * 176, 24);
  }
  s += grid(l + 150, t + 580, W - 2 * (l + 150), 220, 4, 3, (x, y, r2) => (unit === rose ? flower(x, y, r2, 5, 1) : unit(x, y, r2)), 13);
  s += mass(l + 96, b - 372, W - 2 * (l + 96), 84, 40, seed + 3, spec);
  s += border(l + 46, b - 276, W - 2 * (l + 46), 100, { dense: 1 });
  s += border(l + 46, b - 158, W - 2 * (l + 46), 96, { dense: 0.85, fringe: false });
  for (let i = 0; i < 10; i++) {
    const x0 = l + 46 + (i / 10) * (W - 2 * (l + 46));
    const x1 = l + 46 + ((i + 1) / 10) * (W - 2 * (l + 46));
    s += `<path d="M ${n(x0)} ${n(b - 44)} Q ${n((x0 + x1) / 2)} ${n(b - 22)} ${n(x1)} ${n(b - 44)}" ${stroke(0.8, 0.7)}/>`;
  }
  return s;
}

function necklineSheet(spec, W, H, seed) {
  // A bodice tracing: shoulders, armhole scoops, the neck edge banded and
  // fringed, the bib under it massed, corner sprays, and a worked hem.
  const l = 96;
  const r = W - 96;
  const t = 190;
  const b = H - 240;
  const cx = W / 2;
  const unit = unitFor(spec);
  const neckHalf = 236;
  const neckDrop = 430;
  const d = [
    `M ${l + 56} ${t}`,
    `L ${cx - neckHalf} ${t}`,
    `Q ${cx} ${t + neckDrop} ${cx + neckHalf} ${t}`,
    `L ${r - 56} ${t}`,
    `Q ${r + 16} ${t + 150} ${r + 22} ${t + 340}`,
    `L ${r + 30} ${b}`,
    `L ${l - 30} ${b}`,
    `L ${l - 22} ${t + 340}`,
    `Q ${l - 16} ${t + 150} ${l + 56} ${t}`,
    "Z",
  ].join(" ");
  let s = `<path d="${d}" ${stroke(1.35, 0.55)}/>`;
  s += `<path d="M ${cx} ${t + 30} L ${cx} ${b}" stroke="${GUIDE}" stroke-width="0.9" opacity="0.4" fill="none" stroke-dasharray="12 7 3 7"/>`;

  // neck edge: cut line, band, scallops and fringe
  s += `<path d="M ${cx - neckHalf} ${t} Q ${cx} ${t + neckDrop} ${cx + neckHalf} ${t}" ${stroke(1.5, 0.95)}/>`;
  // the worked band that runs inside the neck edge, 30 deep
  s += `<path d="M ${cx - neckHalf} ${t + 30} Q ${cx} ${t + neckDrop + 30} ${cx + neckHalf} ${t + 30}" ${stroke(1.15, 0.85)}/>`;
  const sc = 14;
  const px = (q) => cx - neckHalf + 2 * neckHalf * q;
  const pyCut = (q) => t + neckDrop * 2 * q * (1 - q);
  const pyIn = (q) => t + 30 + (neckDrop + 30) * 2 * q * (1 - q);
  for (let i = 0; i < sc; i++) {
    const q0 = i / sc;
    const q1 = (i + 1) / sc;
    // scallops on the band's inner edge, then a fringe of beads hanging from them
    s += `<path d="M ${n(px(q0))} ${n(pyIn(q0))} Q ${n(px((q0 + q1) / 2))} ${n(pyIn((q0 + q1) / 2) + 12)} ${n(px(q1))} ${n(pyIn(q1))}" ${stroke(0.85, 0.8)}/>`;
    const mx = px((q0 + q1) / 2);
    const my = pyIn((q0 + q1) / 2);
    s += flower(mx, (pyCut((q0 + q1) / 2) + my) / 2, 7.5, 6, i * 0.4);
    s += `<path d="M ${n(mx)} ${n(my + 4)} l 0 12" ${stroke(0.7, 0.7)}/>` + dot(mx, my + 18, 1.8);
  }

  // bib massed under the neckline: a fan that widens as it falls, closed with a
  // scalloped edge, exactly mirrored about the centre front
  const halfTop = 150;
  const halfBot = 300;
  const yTop = t + 300;
  const yBot = t + 540;
  const bib = fanMass(cx, yTop, yBot, halfTop, halfBot, 46, seed, spec) +
    drop(cx, yBot + 86, 40) +
    flower(cx + 150, yBot + 150, 14, 5, 2) +
    curl(cx + 210, yBot + 120, 13, 1) +
    flower(cx + 300, yBot + 60, 12, 6, 1);
  s += `<g>${bib}</g><g transform="translate(${W} 0) scale(-1 1)">${bib}</g>`;
  const sc2 = 9;
  for (let i = 0; i < sc2; i++) {
    const q0 = i / sc2;
    const q1 = (i + 1) / sc2;
    const ex = (q) => cx - halfBot + 2 * halfBot * q;
    const ey = (q) => yBot + 22 + 30 * Math.sin(Math.PI * q);
    s += `<path d="M ${n(ex(q0))} ${n(ey(q0))} Q ${n(ex((q0 + q1) / 2))} ${n(ey((q0 + q1) / 2) + 16)} ${n(ex(q1))} ${n(ey(q1))}" ${stroke(0.85, 0.75)}/>`;
  }

  // side seams worked
  for (const dir of [-1, 1]) {
    const sx = dir > 0 ? r - 46 : l + 46;
    s += `<path d="M ${sx} ${t + 360} L ${sx} ${b - 130}" ${stroke(1.05, 0.8)}/>`;
    for (let i = 0; i < 10; i++) {
      const y = t + 390 + i * ((b - 540 - t) / 9);
      s += i % 2 ? curl(sx - dir * 16, y, 11, -dir) : flower(sx - dir * 16, y, 11, 6, i);
    }
  }

  // lower field: repeating buta, then the hem border
  // two dart lines, marked but not worked, and a light row of filler flowers
  for (const dir of [-1, 1]) {
    s += `<path d="M ${cx + dir * 250} ${yBot + 40} L ${cx + dir * 190} ${b - 190}" ${stroke(0.7, 0.4)} stroke-dasharray="9 7"/>`;
  }
  for (let i = 0; i < 5; i++) {
    s += flower(cx - 300 + i * 150, b - 210, 12, 5, i);
  }
  s += border(l + 24, b - 150, W - 2 * (l + 24), 84);
  s += border(l + 24, b - 58, W - 2 * (l + 24), 44, { dense: 0.7, fringe: false });
  return s;
}

function band(spec, W, H, seed) {
  // A band is traced as a strip: rules, a running scroll, one repeat bracketed,
  // and the count called out for the karigar.
  const x = 110;
  const w = W - 220;
  const h = 186;
  const y = 158;
  const count = 9;
  const step = w / count;
  const unit = unitFor(spec);
  let s = "";
  s += `<text x="${n(x + w / 2)}" y="${n(y - 34)}" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="${INK}" opacity="0.72" letter-spacing="1.2">REPEAT THE UNIT ${count} TIMES ACROSS THE BAND - MIRROR AT THE CENTRE</text>`;
  s += `<path d="M ${x - 14} ${y - 18} L ${x + w + 14} ${y - 18} M ${x - 14} ${y + h + 18} L ${x + w + 14} ${y + h + 18}" stroke="${GUIDE}" stroke-width="1" opacity="0.6" stroke-dasharray="14 8"/>`;
  s += border(x, y, w, h, { dense: 1, motifs: false });
  for (let i = 0; i < count; i++) {
    const cx = x + step * (i + 0.5);
    s += (i % 2 ? unit : rose)(cx, y + h * 0.5, 22);
    s += leaf(cx + 34, y + h * 0.5, 20, -22);
    s += leaf(cx - 34, y + h * 0.5, 20, 202);
  }
  for (let i = 0; i <= count; i++) {
    const px = x + step * i;
    s += `<path d="M ${n(px)} ${n(y - 12)} L ${n(px)} ${n(y + h + 12)}" stroke="${GUIDE}" stroke-width="0.9" opacity="0.5" stroke-dasharray="8 7"/>`;
  }
  const by = y + h + 48;
  s += `<path d="M ${n(x)} ${n(by)} L ${n(x + step)} ${n(by)} M ${n(x)} ${n(by - 8)} l 0 16 M ${n(x + step)} ${n(by - 8)} l 0 16" ${stroke(1, 0.9)}/>`;
  s += `<text x="${n(x + step / 2)}" y="${n(by + 22)}" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="${INK}" opacity="0.75">ONE REPEAT</text>`;
  s += `<text x="${n(x + w)}" y="${n(by + 22)}" text-anchor="end" font-family="Georgia, serif" font-size="13" fill="${GUIDE}" letter-spacing="0.8">FINISHED WIDTH CONFIRMED BY THE ATELIER</text>`;
  return s;
}

function jaalSheet(spec, W, H, seed) {
  const l = 96;
  const r = W - 96;
  const t = 190;
  const b = H - 240;
  let s = `<rect x="${l}" y="${t}" width="${r - l}" height="${b - t}" ${stroke(1.2, 0.5)}/>`;
  s += jaal(l + 30, t + 30, W - 2 * (l + 30), b - t - 60, 82, 10);
  return s;
}

function yokeSheet(spec, W, H, seed) {
  const l = 96;
  const r = W - 96;
  const t = 190;
  const b = H - 240;
  const unit = unitFor(spec);
  let s = `<rect x="${l}" y="${t}" width="${r - l}" height="${b - t}" ${stroke(1.2, 0.5)}/>`;
  s += neckArc(W / 2 - 96, W / 2 + 96, t, 92);
  const half = () => {
    let h = "";
    h += vine(W / 2 - 120, t + 210, l + 80, t + 430, { bulge: 46, flowers: 5, flowerR: 12, leafS: 15 });
    h += vine(W / 2 - 80, t + 430, l + 120, b - 70, { bulge: -24, flowers: 5, flowerR: 11, leafS: 14 });
    return h;
  };
  s += `<g>${half()}</g><g transform="translate(${W} 0) scale(-1 1)">${half()}</g>`;
  s += medallion(W / 2, t + 330, 66);
  s += scatter(150, t + 470, W - 150, b - 60, 4, 3, 11, spec, seed + 2);
  return s;
}

function motifSheet(spec, W, H, seed) {
  const unit = unitFor(spec);
  let s = `<circle cx="${W / 2}" cy="${H / 2 - 40}" r="250" stroke="${GUIDE}" stroke-width="0.8" fill="none" opacity="0.4" stroke-dasharray="8 8"/>`;
  s += unit(W / 2, H / 2 - 40, spec.motif === "floral" || spec.motif === "modern" ? 150 : 170);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    s += flower(W / 2 + Math.cos(a) * 330, H / 2 - 40 + Math.sin(a) * 330, 16, 6, a);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    s += curl(W / 2 + Math.cos(a) * 210, H / 2 - 40 + Math.sin(a) * 210, 20, i % 2 ? 1 : -1);
  }
  return s;
}

/* ── public ─────────────────────────────────────────────────────────────── */

export function sheetNote(spec, component) {
  const metal = METAL[spec.work] ?? METAL.zari;
  return `Concept tracing — ${component.label} drawn from the ${spec.colour} ${spec.garment} specification (${motifName(spec)} in ${metal.name}); mirrored, scaled 1:4, repeat and placement confirmed by the atelier before release`;
}

export function sheetSvg(spec, component) {
  const { w: W, h: H } = sheetSize(component.t);
  const seed = seedOf(spec.code);

  let art = "";
  switch (component.t) {
    case "front-panel": art = frontPanel(spec, W, H, seed); break;
    case "back-panel": art = backPanel(spec, W, H, seed); break;
    case "left-front":
    case "right-front": art = halfFront(spec, W, H, seed, component.t === "left-front" ? "left" : "right"); break;
    case "sleeve-left":
    case "sleeve-right": art = sleeve(spec, W, H, seed); break;
    case "kali-a":
    case "kali-b": art = kali(spec, W, H, seed); break;
    case "pallu":
    case "central": art = pallu(spec, W, H, seed); break;
    case "neckline":
    case "back-neckline":
    case "collar": art = necklineSheet(spec, W, H, seed); break;
    case "jaal": art = jaalSheet(spec, W, H, seed); break;
    case "yoke":
    case "back-yoke": art = yokeSheet(spec, W, H, seed); break;
    case "motif":
    case "buta": art = motifSheet(spec, W, H, seed); break;
    default:
      art = isBand(component.t) ? band(spec, W, H, seed) : yokeSheet(spec, W, H, seed);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${frame(W, H)}
  ${legend(spec, W)}
  <g>${art}</g>
  ${titleBlock(spec, component, W, H)}
</svg>`;
}

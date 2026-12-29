/**
 * Khaka sheet renderer.
 *
 * Every sheet is drawn from the design's own specification — its cloth colour,
 * its metal (zari / zardozi / aari / thread / sequin), its motif family and the
 * part of the garment the sheet belongs to. Nothing here is shared between two
 * designs: the palette comes from the design row and the motif vocabulary from
 * that design's motif style, so a sheet can be recognised as belonging to its
 * listing before you read the code in the title block.
 *
 * These are CONCEPT sheets: clean drawings made from the specification, not
 * photographs of a traced production pattern. Every sheet carries that label
 * until the atelier verifies the set.
 */

const PAPER = "#FBF6EC";
const INK = "#2B2F52";
const INK_SOFT = "#6C7090";
const CONCEPT_TAG = "CONCEPT KHAKA · AWAITING TECHNICAL VERIFICATION";

/** Cloth colours, straight from the specification vocabulary. */
const CLOTH = {
  black: "#17171A",
  "black with gold": "#17171A",
  "blush pink": "#E8C3C6",
  burgundy: "#5A1330",
  champagne: "#E4D3B4",
  "champagne gold": "#DCC79C",
  charcoal: "#3A3A3E",
  "charcoal grey": "#3A3A3E",
  "deep emerald": "#12453A",
  "deep maroon": "#4A0F1E",
  "deep purple": "#341046",
  "deep red": "#7A0E1B",
  "deep teal": "#123F47",
  emerald: "#1B5E4A",
  "gold on crimson": "#8E1220",
  "gold on maroon": "#54101C",
  "indigo with red border": "#20305C",
  ivory: "#EFE6D3",
  "ivory and gold": "#EFE6D3",
  "ivory with gold": "#EFE6D3",
  magenta: "#A3134C",
  maroon: "#5C101B",
  "midnight blue": "#182545",
  "midnight indigo": "#171E3F",
  mustard: "#C89230",
  "off-white": "#F2EEE3",
  olive: "#5E6B3A",
  "pale pistachio": "#D6DFA8",
  "peacock blue": "#116B86",
  "peacock green": "#0F6152",
  "powder blue": "#C4D5E4",
  "powder pink": "#EFD3D8",
  "rani pink": "#C2175B",
  "red with gold": "#A6121F",
  "royal blue": "#1C2E7A",
  "royal purple": "#4A1560",
  "rust orange": "#A94E24",
  "sage green": "#93A379",
  "sea green": "#2E7F6B",
  "slate blue": "#45607E",
  teal: "#146069",
  "temple red": "#9E1B22",
  wine: "#5B1030",
};

/** The metal of the work — what the embroidery is actually stitched in. */
const METAL = {
  zari: { main: "#B08A34", alt: "#D8C08A", name: "gold zari" },
  zardozi: { main: "#B08A34", alt: "#D8C08A", name: "gold zardozi" },
  aari: { main: "#A2603A", alt: "#C98F5F", name: "aari chain-stitch" },
  thread: { main: "#6E7266", alt: "#9AA091", name: "thread work" },
  sequins: { main: "#9BA1A8", alt: "#D6DAE0", name: "sequin and badla" },
  beads: { main: "#A8894E", alt: "#D2BA8A", name: "dabka and bead" },
  mixed: { main: "#B08A34", alt: "#A2603A", name: "zari, dabka and sequin" },
};

const BANDS = new Set([
  "cuff",
  "sleeve-border",
  "daman",
  "hem-band",
  "border",
  "border-left",
  "border-right",
  "border-top",
  "border-bottom",
  "waistband",
]);

export const isBand = (type) => BANDS.has(type);

/** Small deterministic variation per design so no two sets share a rhythm. */
function seedOf(code) {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
}

const light = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) + 60;
  const g = ((n >> 8) & 255) + 60;
  const b = (n & 255) + 60;
  const c = (v) => Math.min(255, v).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
};

const isLightCloth = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
};

export function paletteFor(spec) {
  const cloth = CLOTH[spec.colour] ?? "#3B3F63";
  const metal = METAL[spec.work] ?? METAL.zari;
  return { cloth, metal, onCloth: isLightCloth(cloth) ? INK : light(cloth) };
}

/* ── motifs ─────────────────────────────────────────────────────────────── */

/** A five-petal rose with a ringed centre — the basic floral unit. */
function rose(cx, cy, r, c) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r * 0.34}" fill="none" stroke="${c.main}" stroke-width="${r * 0.13}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.12}" fill="${c.main}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * r * 0.62;
    const py = cy + Math.sin(a) * r * 0.62;
    s += `<ellipse cx="${px}" cy="${py}" rx="${r * 0.34}" ry="${r * 0.24}" fill="none" stroke="${c.main}" stroke-width="${r * 0.1}" transform="rotate(${(a * 180) / Math.PI + 90} ${px} ${py})"/>`;
  }
  return s;
}

/** Mughal buta — teardrop body, curled tip, petal core. */
function buta(cx, cy, r, c) {
  const d = `M ${cx} ${cy - r} C ${cx + r * 0.95} ${cy - r * 0.5} ${cx + r * 0.9} ${cy + r * 0.55} ${cx} ${cy + r} C ${cx - r * 0.9} ${cy + r * 0.55} ${cx - r * 0.95} ${cy - r * 0.5} ${cx} ${cy - r} Z`;
  let s = `<path d="${d}" fill="none" stroke="${c.main}" stroke-width="${r * 0.11}"/>`;
  s += `<path d="M ${cx} ${cy - r * 0.55} q ${r * 0.28} ${r * 0.3} 0 ${r * 0.72} q ${-r * 0.28} ${-r * 0.42} 0 ${-r * 0.72} Z" fill="${c.main}" opacity="0.55"/>`;
  s += `<path d="M ${cx} ${cy - r} q ${r * 0.5} ${-r * 0.3} ${r * 0.62} ${-r * 0.62}" fill="none" stroke="${c.main}" stroke-width="${r * 0.1}"/>`;
  s += `<path d="M ${cx - r * 0.5} ${cy + r * 0.55} q ${r * 0.5} ${r * 0.3} ${r} 0" fill="none" stroke="${c.alt}" stroke-width="${r * 0.06}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + ((i - 2) * Math.PI) / 6;
    s += `<circle cx="${cx + Math.cos(a) * r * 0.52}" cy="${cy + Math.sin(a) * r * 0.52}" r="${r * 0.09}" fill="${c.alt}"/>`;
  }
  // flanking curls, the way a buta is usually dressed
  for (const dir of [-1, 1]) {
    s += `<path d="M ${cx + dir * r * 0.2} ${cy + r * 0.75} q ${dir * r * 0.5} ${-r * 0.2} ${dir * r * 0.62} ${-r * 0.55}" fill="none" stroke="${c.main}" stroke-width="${r * 0.07}"/>`;
    s += `<circle cx="${cx + dir * r * 0.86}" cy="${cy + r * 0.2}" r="${r * 0.08}" fill="${c.main}"/>`;
  }
  return s;
}

/** A peacock: body, crest, and a fan tail with eyes. */
function peacock(cx, cy, r, c) {
  let s = `<ellipse cx="${cx}" cy="${cy + r * 0.55}" rx="${r * 0.34}" ry="${r * 0.44}" fill="none" stroke="${c.main}" stroke-width="${r * 0.1}"/>`;
  s += `<path d="M ${cx} ${cy + r * 0.2} q ${r * 0.3} ${-r * 0.35} ${r * 0.06} ${-r * 0.66}" fill="none" stroke="${c.main}" stroke-width="${r * 0.1}"/>`;
  s += `<circle cx="${cx + r * 0.06}" cy="${cy - r * 0.5}" r="${r * 0.14}" fill="none" stroke="${c.main}" stroke-width="${r * 0.09}"/>`;
  s += `<path d="M ${cx + r * 0.06} ${cy - r * 0.64} l 0 ${-r * 0.2}" stroke="${c.main}" stroke-width="${r * 0.08}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i / 4) * Math.PI;
    const ex = cx + Math.cos(a) * r * 0.8;
    const ey = cy + r * 0.5 + Math.sin(a) * r * 0.7;
    s += `<path d="M ${cx} ${cy + r * 0.7} Q ${(cx + ex) / 2} ${(cy + ey) / 2 - r * 0.3} ${ex} ${ey}" fill="none" stroke="${c.main}" stroke-width="${r * 0.07}"/>`;
    s += `<circle cx="${ex}" cy="${ey}" r="${r * 0.11}" fill="none" stroke="${c.alt}" stroke-width="${r * 0.07}"/>`;
    s += `<circle cx="${ex}" cy="${ey}" r="${r * 0.045}" fill="${c.alt}"/>`;
  }
  return s;
}

/** Stepped diamond — the geometric family. */
function steppedDiamond(cx, cy, r, c) {
  const s1 = r;
  const s2 = r * 0.62;
  const s3 = r * 0.3;
  const pts = (k) => `${cx} ${cy - k} ${cx + k} ${cy} ${cx} ${cy + k} ${cx - k} ${cy}`;
  return (
    `<polygon points="${pts(s1)}" fill="none" stroke="${c.main}" stroke-width="${r * 0.09}"/>` +
    `<polygon points="${pts(s2)}" fill="none" stroke="${c.alt}" stroke-width="${r * 0.07}"/>` +
    `<polygon points="${pts(s3)}" fill="${c.main}" opacity="0.7"/>`
  );
}

/** Cutwork eyelet with thread bars — the lace family. */
function eyelet(cx, cy, r, c) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="none" stroke="${c.main}" stroke-width="${r * 0.12}"/>`;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    s += `<line x1="${cx + Math.cos(a) * r * 0.55}" y1="${cy + Math.sin(a) * r * 0.55}" x2="${cx + Math.cos(a) * r}" y2="${cy + Math.sin(a) * r}" stroke="${c.main}" stroke-width="${r * 0.09}"/>`;
    s += `<circle cx="${cx + Math.cos(a) * r}" cy="${cy + Math.sin(a) * r}" r="${r * 0.08}" fill="${c.alt}"/>`;
  }
  return s;
}

function mukaish(cx, cy, r, c) {
  return (
    `<path d="M ${cx - r * 0.7} ${cy} L ${cx + r * 0.7} ${cy} M ${cx} ${cy - r * 0.7} L ${cx} ${cy + r * 0.7}" stroke="${c.main}" stroke-width="${r * 0.16}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="${c.alt}"/>`
  );
}

function templeTriangle(cx, cy, r, c) {
  let s = `<path d="M ${cx - r} ${cy + r * 0.6} L ${cx} ${cy - r * 0.6} L ${cx + r} ${cy + r * 0.6} Z" fill="none" stroke="${c.main}" stroke-width="${r * 0.1}"/>`;
  s += `<path d="M ${cx - r * 0.55} ${cy + r * 0.6} L ${cx} ${cy - r * 0.1} L ${cx + r * 0.55} ${cy + r * 0.6}" fill="none" stroke="${c.alt}" stroke-width="${r * 0.08}"/>`;
  return s;
}

/** Leaves either side of a stem — used to bind a vine together. */
function leaf(x, y, s, rot, c) {
  return `<path d="M ${x} ${y} q ${s * 0.55} ${-s * 0.5} ${s} 0 q ${-s * 0.45} ${s * 0.5} ${-s} 0 Z" fill="${c.main}" opacity="0.5" transform="rotate(${rot} ${x} ${y})"/>`;
}

const MOTIF = {
  floral: rose,
  mughal: buta,
  traditional: buta,
  peacock: peacock,
  geometric: steppedDiamond,
  cutwork: eyelet,
  modern: rose,
  paisley: buta,
  sequins: mukaish,
};

/** Which motif a design uses, from its own motif style. */
export function motifFor(spec) {
  if (spec.work === "sequins") return mukaish;
  return MOTIF[spec.motif] ?? rose;
}

const motifName = (spec) =>
  ({
    floral: "floral",
    mughal: "Mughal buta",
    traditional: "traditional buta",
    peacock: "peacock",
    geometric: "geometric",
    cutwork: "cutwork eyelet",
    modern: "modern floral",
    paisley: "paisley",
  })[spec.motif] ?? "floral";

/* ── technical furniture ────────────────────────────────────────────────── */

function frame(W, H, metal) {
  const t = 26;
  return (
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${PAPER}"/>` +
    `<rect x="${t}" y="${t}" width="${W - t * 2}" height="${H - t * 2}" fill="none" stroke="${metal.main}" stroke-width="1.1" opacity="0.55"/>` +
    `<rect x="${t + 7}" y="${t + 7}" width="${W - t * 2 - 14}" height="${H - t * 2 - 14}" fill="none" stroke="${metal.main}" stroke-width="0.5" opacity="0.4"/>` +
    [
      [t, t],
      [W - t, t],
      [t, H - t],
      [W - t, H - t],
    ]
      .map(
        ([x, y]) =>
          `<path d="M ${x - 12} ${y} L ${x + 12} ${y} M ${x} ${y - 12} L ${x} ${y + 12}" stroke="${metal.main}" stroke-width="1.4" opacity="0.8"/>`,
      )
      .join("")
  );
}

function repeatArrows(x, y, w, text) {
  return (
    `<path d="M ${x} ${y} L ${x + w} ${y}" stroke="${INK_SOFT}" stroke-width="1.1" marker-start="url(#arrowStart)" marker-end="url(#arrowEnd)"/>` +
    `<text x="${x + w / 2}" y="${y - 7}" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">${text}</text>`
  );
}

function defs() {
  return `<defs>
    <marker id="arrowEnd" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8" fill="none" stroke="${INK_SOFT}" stroke-width="1"/></marker>
    <marker id="arrowStart" markerWidth="8" markerHeight="8" refX="1" refY="4" orient="auto"><path d="M8 0 L0 4 L8 8" fill="none" stroke="${INK_SOFT}" stroke-width="1"/></marker>
    <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 L6 0" stroke="${INK_SOFT}" stroke-width="0.35" opacity="0.16"/></pattern>
  </defs>`;
}

/** The garment-piece outline for a given part, drawn to fill the sheet. */
function part(type, W, H) {
  const l = 96;
  const r = W - 96;
  const t = 150;
  const b = H - 210;
  switch (type) {
    case "front-panel":
    case "left-front":
    case "right-front":
    case "back-panel": {
      const neckDrop = type === "back-panel" ? 58 : 86;
      const shoulder = type === "back-panel" ? 0 : 26;
      return {
        outline:
          `M ${l + 46} ${t} L ${W / 2 - 84} ${t} Q ${W / 2} ${t + neckDrop} ${W / 2 + 84} ${t} ` +
          `L ${r - 46} ${t} L ${r} ${t + shoulder + 60} L ${r + 18} ${b} L ${l - 18} ${b} L ${l} ${t + shoulder + 60} Z`,
        extras:
          type === "back-panel"
            ? `<path d="M ${l} ${t + 190} Q ${W / 2} ${t + 260} ${r} ${t + 190}" fill="none" stroke="${INK_SOFT}" stroke-width="1.2" stroke-dasharray="7 6"/>`
            : `<path d="M ${W / 2} ${t + neckDrop} L ${W / 2} ${b}" stroke="${INK_SOFT}" stroke-width="1.4" stroke-dasharray="14 6 3 6"/>`,
      };
    }
    case "sleeve-left":
    case "sleeve-right":
      return {
        outline: `M ${l + 60} ${t + 40} Q ${W / 2} ${t - 10} ${r - 60} ${t + 40} L ${r - 24} ${b} L ${l + 24} ${b} Z`,
        extras: `<path d="M ${l + 46} ${b - 130} L ${r - 46} ${b - 130}" stroke="${INK_SOFT}" stroke-width="1.2" stroke-dasharray="7 6"/>`,
      };
    case "neckline":
    case "back-neckline": {
      const drop = type === "neckline" ? 230 : 300;
      return {
        outline: `M ${l} ${t + 60} Q ${W / 2} ${t + 60 + drop} ${r} ${t + 60} L ${r} ${b} L ${l} ${b} Z`,
        extras: `M ${l + 34} ${t + 60} Q ${W / 2} ${t + 60 + drop + 34} ${r - 34} ${t + 60}`,
      };
    }
    case "collar":
      return {
        outline: `M ${l + 30} ${b - 60} Q ${W / 2} ${t + 120} ${r - 30} ${b - 60} L ${r - 30} ${b - 20} Q ${W / 2} ${t + 180} ${l + 30} ${b - 20} Z`,
        extras: "",
      };
    case "button-panel":
      return {
        outline: `M ${W / 2 - 150} ${t} L ${W / 2 + 150} ${t} L ${W / 2 + 150} ${b} L ${W / 2 - 150} ${b} Z`,
        extras: `<path d="M ${W / 2} ${t} L ${W / 2} ${b}" stroke="${INK_SOFT}" stroke-width="1.3" stroke-dasharray="14 6 3 6"/>`,
      };
    case "kali-a":
    case "kali-b":
      return {
        outline: `M ${W / 2 - 110} ${t} L ${W / 2 + 110} ${t} L ${r + 10} ${b} L ${l - 10} ${b} Z`,
        extras: `<path d="M ${W / 2} ${t} L ${W / 2} ${b}" stroke="${INK_SOFT}" stroke-width="1.2" stroke-dasharray="10 8"/>`,
      };
    case "pallu":
      return {
        outline: `M ${l} ${t} L ${r} ${t} L ${r} ${b - 120} L ${W / 2} ${b} L ${l} ${b - 120} Z`,
        extras: "",
      };
    case "central":
    case "jaal":
    case "yoke":
    case "back-yoke":
      return {
        outline: `M ${l} ${t} L ${r} ${t} L ${r} ${b} L ${l} ${b} Z`,
        extras: `<path d="M ${W / 2} ${t} L ${W / 2} ${b}" stroke="${INK_SOFT}" stroke-width="1.1" stroke-dasharray="12 8"/>`,
      };
    default:
      return { outline: `M ${l} ${t} L ${r} ${t} L ${r} ${b} L ${l} ${b} Z`, extras: "" };
  }
}

/** A worked band: rule lines, repeat units, fringe, repeat arrows. */
function workedBand(x, y, w, h, draw, c, count, seed) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#weave)" opacity="0.5"/>`;
  s += `<path d="M ${x} ${y} L ${x + w} ${y} M ${x} ${y + h} L ${x + w} ${y + h}" stroke="${c.main}" stroke-width="2.4"/>`;
  s += `<path d="M ${x} ${y + 10} L ${x + w} ${y + 10} M ${x} ${y + h - 10} L ${x + w} ${y + h - 10}" stroke="${c.alt}" stroke-width="1"/>`;
  const step = w / count;
  for (let i = 0; i < count; i++) {
    s += draw(x + step * (i + 0.5), y + h * 0.5, Math.min(step * 0.34, h * (0.3 + (seed % 3) * 0.03)), c);
    if (i < count - 1) {
      s += `<path d="M ${x + step * (i + 1)} ${y + 4} L ${x + step * (i + 1)} ${y + h - 4}" stroke="${INK_SOFT}" stroke-width="0.8" stroke-dasharray="5 5" opacity="0.7"/>`;
    }
  }
  return s;
}

/* ── the sheet ──────────────────────────────────────────────────────────── */

export function sheetSize(type) {
  return isBand(type) ? { w: 1400, h: 620 } : { w: 1000, h: 1400 };
}

/** A short, part-specific technical note for the database row. */
export function sheetNote(spec, component) {
  const size = isBand(component.t) ? "band sheet" : "garment-part sheet";
  return `Concept Khaka — ${component.label} ${size} drawn from the ${spec.colour} ${spec.garment} specification (${motifName(spec)} in ${METAL[spec.work]?.name ?? "zari"}); repeat and placement confirmed by the atelier before release`;
}

export function sheetSvg(spec, component) {
  const { w: W, h: H } = sheetSize(component.t);
  const c = paletteFor(spec);
  const draw = motifFor(spec);
  const seed = seedOf(spec.code);
  const band = isBand(component.t);
  const scale = 0.9 + (seed % 5) * 0.07;

  let art = "";
  let marks = "";

  if (band) {
    const count = 8 + (seed % 5);
    const x = 90;
    const y = 138;
    const bw = W - 180;
    const bh = 196;
    // the band is worked on the design's own cloth, so the sheet matches its garment
    art += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${c.cloth}" fill-opacity="0.92"/>`;
    art += workedBand(x, y, bw, bh, draw, c.metal, count, seed);
    marks += repeatArrows(x, y + bh + 44, bw / count, `ONE REPEAT · ${(1.6 + (seed % 4) * 0.3).toFixed(1)} in`);
    marks += `<text x="${x}" y="${y + bh + 86}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">Repeat the unit ${count}× across the ${component.label.toLowerCase()}; mirror at the centre; finished width to be confirmed by the atelier.</text>`;
  } else {
    const p = part(component.t, W, H);
    art += `<path d="${p.outline}" fill="${c.cloth}" fill-opacity="0.9" stroke="${INK}" stroke-width="2.2"/>`;
    art += `<path d="${p.outline}" fill="url(#weave)" opacity="0.35"/>`;
    if (p.extras) {
      art += p.extras.trim().startsWith("<")
        ? p.extras
        : `<path d="${p.extras}" fill="none" stroke="${INK_SOFT}" stroke-width="1.3"/>`;
    }

    // Seam allowance, drawn just inside the cut line.
    art += `<path d="${p.outline}" fill="none" stroke="${INK_SOFT}" stroke-width="1" stroke-dasharray="8 6" opacity="0.55"/>`;

    const top = 200;
    const bottom = H - 250;
    const midX = W / 2;

    switch (component.t) {
      case "front-panel":
      case "left-front":
      case "right-front": {
        // Placket column of motifs, then a scatter that thins towards the chest.
        const colX = component.t === "left-front" ? W - 210 : component.t === "right-front" ? 210 : midX;
        // A stem running the placket, so the column reads as one continuous vine.
        art += `<path d="M ${colX} ${top} C ${colX + 26} ${top + 220} ${colX - 26} ${top + 460} ${colX} ${bottom - 120}" fill="none" stroke="${c.metal.alt}" stroke-width="${2.4 * scale}" opacity="0.8"/>`;
        for (let i = 0; i < 7; i++) {
          art += draw(colX, top + i * ((bottom - top - 120) / 6), 34 * scale, c.metal);
          if (i < 6) art += leaf(colX + 34, top + i * ((bottom - top - 120) / 6) + 60, 30, 22, c.metal);
        }
        for (let i = 0; i < 5; i++) {
          for (let j = 0; j < 2; j++) {
            const x = 190 + j * (W - 380) + (i % 2 ? 30 : 0);
            const y = top + 60 + i * ((bottom - top - 180) / 4);
            art += draw(x, y, 24 * scale, c.metal);
            art += leaf(x + 30, y + 10, 28, 18, c.metal);
          }
        }
        // Side-seam borders, the way a worked panel is usually finished.
        for (const sx of [128, W - 128]) {
          art += `<path d="M ${sx} ${top + 60} L ${sx} ${bottom - 130}" stroke="${c.metal.main}" stroke-width="2" opacity="0.75"/>`;
          const run = Math.max(3, Math.floor((bottom - 210 - (top + 60)) / 110));
          for (let i = 0; i < run; i++) art += draw(sx, top + 100 + i * 110, 12 * scale, c.metal);
        }
        art += workedBand(130, bottom - 100, W - 260, 74, draw, c.metal, 7, seed);
        break;
      }
      case "back-panel": {
        art += draw(midX, top + 150, 84 * scale, c.metal);
        for (let i = 0; i < 5; i++) {
          for (let j = 0; j < 2; j++) {
            art += draw(250 + j * (W - 500), top + 330 + i * 120, 24 * scale, c.metal);
          }
        }
        art += workedBand(130, bottom - 100, W - 260, 74, draw, c.metal, 7, seed);
        break;
      }
      case "sleeve-left":
      case "sleeve-right": {
        for (let i = 0; i < 4; i++) {
          art += draw(midX, top + 20 + i * 190, 26 * scale, c.metal);
        }
        art += workedBand(150, bottom - 40, W - 300, 84, draw, c.metal, 6, seed);
        marks += `<text x="120" y="${top + 40}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">SLEEVE HEAD</text>`;
        marks += `<text x="120" y="${bottom + 70}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">CUFF EDGE</text>`;
        break;
      }
      case "neckline":
      case "back-neckline": {
        const drop = component.t === "neckline" ? 230 : 300;
        const path = `M ${110} ${top} Q ${midX} ${top + drop} ${W - 110} ${top}`;
        art += `<path d="${path}" fill="none" stroke="${c.metal.main}" stroke-width="16"/>`;
        art += `<path d="${path}" fill="none" stroke="${c.metal.alt}" stroke-width="4" stroke-dasharray="6 10"/>`;
        for (let i = 0; i < 9; i++) {
          const x = 130 + i * ((W - 260) / 8);
          const t0 = (x - 110) / (W - 220);
          const y = top + drop * (2 * t0 * (1 - t0));
          art += draw(x, y + 44, 18 * scale, c.metal);
        }
        marks += `<text x="120" y="${top - 22}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">NECKLINE DEPTH</text>`;
        break;
      }
      case "collar": {
        for (let i = 0; i < 7; i++) {
          art += draw(150 + i * ((W - 300) / 6), H / 2 - 20, 22 * scale, c.metal);
        }
        break;
      }
      case "button-panel": {
        for (let i = 0; i < 7; i++) {
          art += draw(midX, top + 40 + i * ((bottom - top) / 6), 28 * scale, c.metal);
        }
        art += `<circle cx="${midX}" cy="${top + 10}" r="7" fill="${c.metal.main}"/>`;
        break;
      }
      case "kali-a":
      case "kali-b": {
        for (let i = 0; i < 6; i++) {
          art += draw(midX, top + 100 + i * ((bottom - top - 200) / 5), (component.t === "kali-a" ? 46 : 34) * scale, c.metal);
        }
        for (let i = 0; i < 3; i++) {
          art += draw(midX - 210 + i * 210, top + 150 + i * 90, 18 * scale, c.metal);
        }
        art += workedBand(W / 2 - 200, bottom - 150, 400, 70, draw, c.metal, 3, seed);
        marks += `<text x="110" y="${bottom + 70}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">GORE — CUT ON THE GRAIN</text>`;
        break;
      }
      case "pallu": {
        art += draw(midX, top + 190, 104 * scale, c.metal);
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            const x = 250 + j * ((W - 500) / 2) + (i % 2 ? 36 : 0);
            const y = top + 400 + i * 140;
            art += draw(x, y, 30 * scale, c.metal);
          }
        }
        art += workedBand(150, H - 500, W - 300, 86, draw, c.metal, 9, seed);
        break;
      }
      case "jaal": {
        for (let i = 0; i < 5; i++) {
          for (let j = 0; j < 6; j++) {
            art += draw(180 + i * ((W - 360) / 4), top + 40 + j * ((bottom - top - 40) / 5), 24 * scale, c.metal);
          }
        }
        marks += repeatArrows(180, top + 10, (W - 360) / 4, "REPEAT");
        break;
      }
      case "central":
      case "yoke":
      case "back-yoke": {
        art += draw(midX, (top + bottom) / 2, 110 * scale, c.metal);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          art += draw(midX + Math.cos(a) * 180, (top + bottom) / 2 + Math.sin(a) * 200, 26 * scale, c.metal);
        }
        break;
      }
      case "motif":
      case "buta": {
        art += `<circle cx="${midX}" cy="${H / 2 - 40}" r="250" fill="none" stroke="${INK_SOFT}" stroke-width="1" stroke-dasharray="6 8"/>`;
        art += draw(midX, H / 2 - 40, 150 * scale, c.metal);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          art += draw(midX + Math.cos(a) * 330, H / 2 - 40 + Math.sin(a) * 330, 30 * scale, c.metal);
        }
        marks += `<path d="M ${midX} ${H / 2 - 340} L ${midX} ${H / 2 + 260} M ${midX - 300} ${H / 2 - 40} L ${midX + 300} ${H / 2 - 40}" stroke="${INK_SOFT}" stroke-width="0.9" stroke-dasharray="10 8"/>`;
        break;
      }
      default:
        art += draw(midX, (top + bottom) / 2, 90 * scale, c.metal);
    }
  }

  const totalNote = `${spec.code} · SHEET`;
  const titleBlock = `
  <rect x="60" y="${H - 150}" width="${W - 120}" height="96" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>
  <path d="M 60 ${H - 150} L ${W - 60} ${H - 150}" stroke="${INK}" stroke-width="1.2"/>
  <text x="84" y="${H - 112}" font-family="Georgia, serif" font-size="26" fill="${INK}">${component.label}</text>
  <text x="84" y="${H - 76}" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">${totalNote} · ${motifName(spec).toUpperCase()} · ${(METAL[spec.work]?.name ?? "zari").toUpperCase()}</text>
  <text x="${W - 84}" y="${H - 112}" text-anchor="end" font-family="Georgia, serif" font-size="20" fill="${c.metal.main}">${spec.code}</text>
  <text x="${W - 84}" y="${H - 76}" text-anchor="end" font-family="Georgia, serif" font-size="15" fill="${INK_SOFT}">SCALE 1:4 · CONCEPT</text>`;

  const legend = `
  <rect x="60" y="46" width="${W - 120}" height="62" fill="none" stroke="${INK_SOFT}" stroke-width="0.8" opacity="0.7"/>
  <rect x="76" y="58" width="38" height="38" fill="${c.cloth}" stroke="${INK}" stroke-width="1"/>
  <rect x="122" y="58" width="38" height="38" fill="${c.metal.main}" stroke="${INK}" stroke-width="1"/>
  <text x="176" y="76" font-family="Georgia, serif" font-size="16" fill="${INK}">${spec.colour.toUpperCase()} · ${(METAL[spec.work]?.name ?? "zari").toUpperCase()}</text>
  <text x="176" y="96" font-family="Georgia, serif" font-size="13" fill="${INK_SOFT}">${CONCEPT_TAG}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  ${frame(W, H, c.metal)}
  ${legend}
  <g stroke-linecap="round" stroke-linejoin="round">${art}</g>
  <g>${marks}</g>
  ${titleBlock}
</svg>`;
}

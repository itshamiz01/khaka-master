/**
 * How many listings are actually drawn?
 *
 * Counts, from the files on disk and not from anyone's memory:
 *   - every listing folder in public/catalogue/v2/ that has pattern sheets,
 *   - how many sheets each folder holds,
 *   - how many of those are drawn (image) rather than code (vector),
 *   - what drawn.json claims, so a stale list shows up instead of hiding.
 *
 * Drawn vs code is measured from the pixels, not from a list. A vector sheet is
 * built from flat fills, so it uses very few distinct colours for its area; a
 * sheet that came out of the image model is a photograph of paper and ink, so
 * almost every sample lands on a different colour. The two populations do not
 * overlap: drawn sheets sit near 0.1 % distinct samples, code sheets above 0.5 %.
 *
 * Run: node scripts/catalogue/drawn-status.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = "public/catalogue/v2";
const DRAWN_BELOW = 0.003; // distinct-colour ratio; below this the sheet was drawn
const STEP = 3 * 7; // sample every seventh pixel

async function distinctRatio(file) {
  const { data } = await sharp(file)
    .flatten({ background: "#ffffff" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const seen = new Set();
  let samples = 0;
  for (let i = 0; i < data.length; i += STEP) {
    seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    samples += 1;
  }
  return seen.size / samples;
}

const dirs = fs
  .readdirSync(ROOT)
  .filter((d) => fs.statSync(path.join(ROOT, d)).isDirectory())
  .sort();

let listings = 0;
let complete = 0;
let sheetTotal = 0;
let drawnTotal = 0;
const untouched = [];

for (const d of dirs) {
  const dir = path.join(ROOT, d);
  const sheets = fs
    .readdirSync(dir)
    .filter((f) => /khaka.*\.png$/.test(f))
    .sort();
  if (!sheets.length) continue;
  listings += 1;
  sheetTotal += sheets.length;

  let drawn = 0;
  for (const f of sheets) {
    if ((await distinctRatio(path.join(dir, f))) < DRAWN_BELOW) drawn += 1;
  }
  drawnTotal += drawn;

  const listed = fs.existsSync(path.join(dir, "drawn.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "drawn.json"), "utf8")).length
    : 0;

  if (drawn === sheets.length) {
    complete += 1;
    if (listed !== sheets.length) {
      console.log(`stale drawn.json  ${d}: lists ${listed}, folder holds ${sheets.length}`);
    }
  } else if (drawn === 0) {
    untouched.push(d);
  } else {
    console.log(`mixed             ${d}: ${drawn}/${sheets.length} drawn`);
  }
}

console.log("");
console.log(`listings with pattern sheets   ${listings}`);
console.log(`fully drawn                    ${complete}`);
console.log(`not yet drawn                  ${listings - complete}`);
console.log(`sheets in total                ${sheetTotal}`);
console.log(`sheets drawn                   ${drawnTotal}`);
console.log(`sheets still code-drawn        ${sheetTotal - drawnTotal}`);
if (untouched.length) {
  console.log("");
  console.log("still on code-drawn sheets:");
  for (const line of untouched) console.log(`  ${line}`);
}

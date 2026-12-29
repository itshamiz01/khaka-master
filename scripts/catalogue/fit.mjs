/**
 * Fit a drawn khaka sheet to its paper: trim dead white from the edges, but only
 * when doing so keeps at least half the sheet — a sheet whose drawing sits inside
 * a printed frame is left alone rather than cropped into a fragment.
 */
import sharp from "sharp";
import path from "node:path";

export async function fit(file) {
  const meta = await sharp(file).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  const trimmed = await sharp(file).trim({ background: "#ffffff", threshold: 10 }).toBuffer({ resolveWithObject: true });
  const { width, height } = trimmed.info;
  if (width * height < w * h * 0.5) return { file, width: w, height: h, changed: false };
  const buf = await sharp(trimmed.data)
    .extend({ top: 56, bottom: 56, left: 56, right: 56, background: "#ffffff" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await sharp(buf).toFile(file);
  return { file, width: width + 112, height: height + 112, changed: true };
}

if (process.argv[2]) {
  for (const file of process.argv.slice(2)) {
    const r = await fit(path.resolve(file));
    console.log(r.changed ? "fitted" : "left as drawn", path.basename(r.file), `${r.width}x${r.height}`);
  }
}

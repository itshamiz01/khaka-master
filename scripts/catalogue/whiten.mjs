/**
 * Clean a drawn khaka sheet: drop the paper tint to white, keep the ink black.
 *
 * The drawings come out of the image model on cream stock. The house style is
 * plain white paper with black ink, so every generated sheet is levelled:
 * anything brighter than PAPER becomes pure white, anything darker than INK
 * becomes pure black, and the line work in between keeps its antialiasing.
 */
import sharp from "sharp";
import path from "node:path";

// Plain white stock, black ink. The curve is deliberately gentle: the paper is
// pushed to white while fine line work keeps its weight and its antialiasing.
const SCALE = 1.35;
const OFFSET = -20;

export async function whiten(file) {
  const image = sharp(file).grayscale().linear(SCALE, OFFSET);
  const buf = await image.png({ compressionLevel: 9 }).toBuffer();
  await sharp(buf).toFile(file);
  return file;
}

if (process.argv[2]) {
  for (const file of process.argv.slice(2)) {
    await whiten(path.resolve(file));
    console.log("whitened", path.basename(file));
  }
}

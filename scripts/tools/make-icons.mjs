/**
 * Build every icon the app serves from the supplied Khaka Master badge.
 *
 * The artwork is a rounded-square badge with a gold frame, delivered on a solid black
 * field. The black is not part of the mark — it is the pasteboard the badge was drawn
 * on — so it is cut away here and the corners are left transparent. Flood fill from the
 * border is used rather than a rounded-rectangle mask because the fill stops exactly at
 * the gold frame, at whatever radius the artist actually drew, instead of at a radius
 * guessed in code. The frame is bright and continuous, so the dark red interior cannot
 * be reached from outside.
 *
 * Source: /tmp/arena-coding-uploads/file_0000000037c092089d60642dbb380d98.png
 * Run:    node scripts/tools/make-icons.mjs
 */
import sharp from "sharp";
import path from "node:path";

const SRC = "/tmp/arena-coding-uploads/file_0000000037c092089d60642dbb380d98.png";
const BRAND = "public/brand/khaka-mark.png";

/** Anything darker than this, reachable from the border, is pasteboard. */
const DARK = 62;

async function transparentMaster() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const total = width * height;

  const lum = new Uint8Array(total);
  for (let i = 0, p = 0; i < total; i++, p += channels) {
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    lum[i] = Math.max(r, g, b);
  }

  // Breadth-first over the pasteboard, seeded from every border pixel.
  const cut = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const seed = (i) => {
    if (!cut[i] && lum[i] < DARK) {
      cut[i] = 1;
      queue[tail++] = i;
    }
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0) seed(i - 1);
    if (x < width - 1) seed(i + 1);
    if (y > 0) seed(i - width);
    if (y < height - 1) seed(i + width);
  }

  // Feather the cut by one pixel — a hard edge stair-steps when the badge is drawn at
  // 32 px in a tab. A single box blur over the mask is enough and keeps the silhouette
  // tight against the gold frame.
  const soft = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          sum += cut[yy * width + xx];
          n++;
        }
      }
      soft[y * width + x] = sum / n;
    }
  }

  for (let i = 0, p = 0; i < total; i++, p += channels) {
    data[p + 3] = Math.round(255 * (1 - soft[i]));
  }

  return sharp(data, { raw: { width, height, channels } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const mark = await transparentMaster();
await sharp(mark).toFile(BRAND);

const art = (size) => sharp(mark).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });

await art(512).png({ compressionLevel: 9 }).toFile("public/icons/icon-512.png");
await art(192).png({ compressionLevel: 9 }).toFile("public/icons/icon-192.png");
await art(48).png({ compressionLevel: 9 }).toFile("public/icons/icon-48.png");
await art(32).png({ compressionLevel: 9 }).toFile("public/icons/icon-32.png");
await art(180).png({ compressionLevel: 9 }).toFile("public/icons/apple-touch-icon.png");
await art(512).png({ compressionLevel: 9 }).toFile("src/app/icon.png");
await art(96).png({ compressionLevel: 9 }).toFile("public/brand/khaka-mark-96.png");
await art(192).png({ compressionLevel: 9 }).toFile("public/brand/khaka-mark-192.png");

// Maskable: Android crops hard at the edges, so the badge sits a little inside the
// canvas and everything around it stays transparent.
await art(430)
  .extend({ top: 41, bottom: 41, left: 41, right: 41, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toFile("public/icons/icon-maskable-512.png");

console.log("icons written from", path.basename(SRC));

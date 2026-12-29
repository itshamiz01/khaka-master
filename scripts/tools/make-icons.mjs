import sharp from "sharp";

const SRC = "/tmp/arena-coding-uploads/file_0000000037c092089d60642dbb380d98.png";
const BG = { r: 83, g: 2, b: 15 }; // deep maroon, sampled from the artwork's fabric

const rounded = async (size, radius) => {
  const art = await sharp(SRC).resize(size, size, { fit: "cover" }).png().toBuffer();
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}"><rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
  return sharp(art).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
};

const onCanvas = async (canvas, artSize, radius) => {
  const art = await rounded(artSize, radius);
  const off = Math.round((canvas - artSize) / 2);
  return sharp({ create: { width: canvas, height: canvas, channels: 4, background: { ...BG, alpha: 1 } } })
    .composite([{ input: art, top: off, left: off }])
    .png({ compressionLevel: 9 })
    .toBuffer();
};

// "any" icons: full-bleed artwork, corners rounded so the artwork's black corner
// squares never show on a launcher that does not mask
for (const size of [512, 192]) {
  const buf = await onCanvas(1024, 1024, 190);
  await sharp(buf).resize(size, size).png({ compressionLevel: 9 }).toFile(`public/icons/icon-${size}.png`);
}
await sharp(await onCanvas(1024, 1024, 190)).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");

// maskable: keep the mark inside the launcher safe zone, on an opaque background
await sharp(await onCanvas(1024, 800, 150)).resize(512, 512).png().toFile("public/icons/icon-maskable-512.png");

// favicon / app icon used by Next's file convention
await sharp(await onCanvas(1024, 1024, 190)).resize(512, 512).png().toFile("src/app/icon.png");

console.log("icons written");

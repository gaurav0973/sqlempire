/**
 * Draws the logo files from app/icon.svg: the favicon, the Apple touch icon, the app icons and the
 * social preview image. Run `node scripts/build-brand.mjs` after changing the logo, and commit the output.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync("app/icon.svg");
const png = (size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();

// favicon.ico: an ICO file can hold PNG images directly.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(png));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + i * 16;
  head.writeUInt8(s, at);
  head.writeUInt8(s, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(images[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync("app/favicon.ico", Buffer.concat([head, ...images]));

writeFileSync("app/apple-icon.png", await png(180));
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", await png(192));
writeFileSync("public/icons/icon-512.png", await png(512));

// The social preview (link cards): the mark, the name and one line.
const mark = svg.toString().replace(/<\/?svg[^>]*>/g, "");
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0a0a0a"/>
  <g transform="translate(110 215) scale(3.4)">${mark}</g>
  <text x="380" y="300" font-family="Manrope, Segoe UI, Arial, sans-serif" font-size="92" font-weight="600" fill="#fff">SQL Empire</text>
  <text x="384" y="372" font-family="Manrope, Segoe UI, Arial, sans-serif" font-size="38" fill="#ffedd5">Watch your SQL run, step by step</text>
  <text x="384" y="430" font-family="Manrope, Segoe UI, Arial, sans-serif" font-size="28" fill="#fff" fill-opacity=".55">Learn SQL, then practise the LeetCode Top SQL 50</text>
</svg>`;
const og = await sharp(Buffer.from(card)).png().toBuffer();
writeFileSync("app/opengraph-image.png", og);
writeFileSync("app/twitter-image.png", og);
console.log("brand files written");

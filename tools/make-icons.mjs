// 앱 아이콘 생성기 — 외부 의존성 없이 PNG를 직접 그린다.
// 실행: node tools/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x2f, 0x5d, 0x46];
const TILE = [0xf6, 0xf2, 0xe9];
const LIT = [0xe0, 0xa3, 0x3a];
const LIT_IDX = new Set([1, 5, 6]);

// 둥근 사각형 SDF (중심 cx,cy, 반폭 hw,hh, 반지름 r) — 음수면 안쪽
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}

function draw(size, { fullBleed, gridFrac }) {
  const px = new Uint8Array(size * size * 4);
  const SS = 4; // 4x4 슈퍼샘플링
  const half = size / 2;
  const grid = size * gridFrac;
  const gap = grid * 0.09;
  const cell = (grid - gap * 2) / 3;
  const tiles = [];
  for (let i = 0; i < 9; i++) {
    const cx = half - grid / 2 + cell / 2 + (i % 3) * (cell + gap);
    const cy = half - grid / 2 + cell / 2 + Math.floor(i / 3) * (cell + gap);
    tiles.push({ cx, cy, color: LIT_IDX.has(i) ? LIT : TILE });
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = x + (sx + 0.5) / SS, fy = y + (sy + 0.5) / SS;
          const inBg = fullBleed || sdRoundRect(fx, fy, half, half, half, half, size * 0.22) <= 0;
          if (!inBg) continue;
          let col = BG;
          for (const t of tiles) {
            if (sdRoundRect(fx, fy, t.cx, t.cy, cell / 2, cell / 2, cell * 0.22) <= 0) { col = t.color; break; }
          }
          r += col[0]; g += col[1]; b += col[2]; a += 255;
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      const cov = a / 255;
      px[o] = cov ? Math.round(r / cov) : 0;
      px[o + 1] = cov ? Math.round(g / cov) : 0;
      px[o + 2] = cov ? Math.round(b / cov) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('icons', { recursive: true });
const out = [
  ['icons/icon-192.png', 192, { fullBleed: false, gridFrac: 0.62 }],
  ['icons/icon-512.png', 512, { fullBleed: false, gridFrac: 0.62 }],
  ['icons/maskable-512.png', 512, { fullBleed: true, gridFrac: 0.5 }],
  ['icons/apple-touch-icon.png', 180, { fullBleed: true, gridFrac: 0.6 }],
];
for (const [file, size, opt] of out) {
  writeFileSync(file, png(size, draw(size, opt)));
  console.log('wrote', file);
}

// 파비콘용 SVG
const g = 62, gap = g * 0.09, cell = (g - gap * 2) / 3, o = 50 - g / 2;
let rects = '';
for (let i = 0; i < 9; i++) {
  const x = o + (i % 3) * (cell + gap), y = o + Math.floor(i / 3) * (cell + gap);
  rects += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" rx="${(cell * 0.22).toFixed(2)}" fill="${LIT_IDX.has(i) ? '#e0a33a' : '#f6f2e9'}"/>`;
}
writeFileSync('icons/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#2f5d46"/>${rects}</svg>\n`);
console.log('wrote icons/icon.svg');

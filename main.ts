// The World Today — Saturday 5 December 2026. Pure Node 22 stdlib.
// One 1024x1024 PNG summing up the day's world news. Deterministic.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const W = 1024, H = 1024;
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const FILE = OUT + '/entry.png';

// ---------- PNG encoder (RGB, 8-bit, no filter) ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function writePng(rgb: Uint8Array, w: number, h: number, file: string) {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
  writeFileSync(file, png);
}

// ---------- canvas ----------
const px = new Uint8Array(W * H * 3);
type RGB = [number, number, number];
const PAPER: RGB = [245, 240, 230];
const INK: RGB = [26, 26, 26];
const GOLD: RGB = [176, 134, 11];
const RED: RGB = [178, 34, 34];
const DARK: RGB = [20, 24, 38];
function fillAll(c: RGB) { for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; } }
function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function hline(x: number, y: number, w: number, c: RGB) { rect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: RGB) { rect(x, y, 1, h, c); }
function line(x0: number, y0: number, x1: number, y1: number, c: RGB) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) set(cx + x, cy + y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) set(cx + x, cy + y, c);
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB) {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
    const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
    const cc = 1 - a - b;
    if (a >= 0 && b >= 0 && cc >= 0) set(x, y, c);
  }
}

// ---------- 5x7 bitmap font (all text is rendered uppercase) ----------
const FONT: Record<string, string[]> = {
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'D': ['11110','10001','10001','10001','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01110','10001','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'J': ['00111','00010','00010','00010','00010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','11011','10001'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
  '.': ['00000','00000','00000','00000','00000','01100','01100'],
  ',': ['00000','00000','00000','00000','01100','00100','01000'],
  "'": ['00100','00100','01000','00000','00000','00000','00000'],
  '-': ['00000','00000','00000','01110','00000','00000','00000'],
  ':': ['00000','01100','01100','00000','01100','01100','00000'],
  ';': ['00000','01100','01100','00000','01100','00100','01000'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  '?': ['01110','10001','00001','00110','00100','00000','00100'],
  '(': ['00010','00100','01000','01000','01000','00100','00010'],
  ')': ['01000','00100','00010','00010','00010','00100','01000'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  '%': ['11001','11010','00010','00100','01000','01011','10011'],
  '$': ['00100','01111','10100','01110','00101','11110','00100'],
  '&': ['01100','10010','10100','01000','10101','10010','01101'],
  '+': ['00000','00100','00100','11111','00100','00100','00000'],
  '=': ['00000','00000','11111','00000','11111','00000','00000'],
  '"': ['01010','01010','00000','00000','00000','00000','00000'],
  '#': ['01010','01010','11111','01010','11111','01010','01010'],
  '@': ['01110','10001','10111','10101','10110','10000','01110'],
  '*': ['00000','00100','10101','01110','10101','00100','00000'],
  '<': ['00010','00100','01000','10000','01000','00100','00010'],
  '>': ['01000','00100','00010','00001','00010','00100','01000'],
  '_': ['00000','00000','00000','00000','00000','00000','11111'],
};

// ---------- text ----------
function textW(s: string, sc: number): number { return s.length * 6 * sc - sc; }
function drawText(s: string, x: number, y: number, sc: number, c: RGB) {
  const t = s.toUpperCase();
  for (let i = 0; i < t.length; i++) {
    const g = FONT[t[i]] ?? FONT[' '];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r][col] === '1') rect(x + i * 6 * sc + col * sc, y + r * sc, sc, sc, c);
    }
  }
}
function drawTextC(s: string, cx: number, y: number, sc: number, c: RGB) {
  drawText(s, cx - Math.floor(textW(s, sc) / 2), y, sc, c);
}
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const wd of words) {
    if ((cur + (cur ? ' ' : '') + wd).length > maxChars) { if (cur) lines.push(cur); cur = wd; }
    else cur = cur ? cur + ' ' + wd : wd;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- drawn scenes (each fits inside x,y,w,h) ----------
function sceneTunnel(x: number, y: number, w: number, h: number) {
  const SKY: RGB = [38, 44, 66], WALL: RGB = [16, 18, 30], ROAD: RGB = [52, 54, 62];
  const SMOKE: RGB = [120, 122, 132], FLAME: RGB = [232, 120, 20], FLAME2: RGB = [255, 190, 40];
  rect(x, y, w, h, SKY);
  // tunnel mouth: dark arch filling most of the panel
  rect(x + 30, y + 60, w - 60, h - 60, WALL);
  ellipse(x + w / 2, y + 60, (w - 60) / 2, 50, WALL);
  rect(x + 30, y + 60, w - 60, 8, [90, 92, 110]);
  // road with lane dashes
  rect(x + 30, y + h - 70, w - 60, 70, ROAD);
  for (let i = 0; i < 9; i++) rect(x + 60 + i * 105, y + h - 38, 55, 5, [220, 210, 160]);
  // bus behind the truck
  rect(x + 90, y + h - 150, 150, 80, [30, 90, 130]);
  for (let i = 0; i < 4; i++) rect(x + 100 + i * 36, y + h - 140, 26, 26, [180, 210, 235]);
  rect(x + 90, y + h - 70, 150, 8, [20, 20, 20]);
  circle(x + 120, y + h - 62, 9, [10, 10, 10]); circle(x + 210, y + h - 62, 9, [10, 10, 10]);
  // truck trailer + cab, burning
  rect(x + 330, y + h - 160, 260, 90, [150, 150, 150]);
  rect(x + 590, y + h - 150, 90, 80, [200, 60, 40]);
  rect(x + 610, y + h - 140, 50, 30, [170, 210, 235]);
  circle(x + 380, y + h - 62, 11, [10, 10, 10]); circle(x + 540, y + h - 62, 11, [10, 10, 10]);
  circle(x + 630, y + h - 62, 11, [10, 10, 10]);
  // flames on the trailer
  tri(x + 360, y + h - 160, x + 400, y + h - 230, x + 440, y + h - 160, FLAME);
  tri(x + 430, y + h - 160, x + 480, y + h - 250, x + 530, y + h - 160, FLAME2);
  tri(x + 520, y + h - 160, x + 560, y + h - 220, x + 600, y + h - 160, FLAME);
  circle(x + 420, y + h - 200, 26, FLAME); circle(x + 500, y + h - 215, 30, FLAME2);
  // smoke columns
  circle(x + 430, y + 120, 34, SMOKE); circle(x + 500, y + 95, 42, SMOKE);
  circle(x + 570, y + 130, 30, SMOKE); circle(x + 470, y + 70, 26, [150, 152, 160]);
  // emergency lights
  circle(x + w - 120, y + h - 90, 10, [255, 40, 40]); circle(x + w - 90, y + h - 90, 10, [40, 90, 255]);
  circle(x + w - 120, y + h - 60, 10, [40, 90, 255]); circle(x + w - 90, y + h - 60, 10, [255, 40, 40]);
}
function sceneJet(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [140, 180, 220]);
  rect(x, y + Math.floor(h * 0.62), w, h - Math.floor(h * 0.62), [20, 60, 110]);
  for (let i = 0; i < 5; i++) line(x + i * 48, y + Math.floor(h * 0.62), x + i * 48 + 20, y + Math.floor(h * 0.62) + 14, [120, 180, 230]);
  // jet silhouette
  const J: RGB = [40, 44, 56];
  tri(x + 40, y + 30, x + 150, y + 55, x + 40, y + 80, J);
  tri(x + 90, y + 45, x + 170, y + 55, x + 90, y + 65, J);
  rect(x + 30, y + 50, 30, 10, J);
  // parachute + boat
  ellipse(x + w - 70, y + 60, 26, 12, [235, 235, 235]);
  line(x + w - 88, y + 68, x + w - 70, y + 92, INK); line(x + w - 52, y + 68, x + w - 70, y + 92, INK);
  circle(x + w - 70, y + 98, 6, [30, 30, 30]);
  rect(x + w - 110, y + h - 26, 80, 14, [220, 220, 220]);
  rect(x + w - 78, y + h - 44, 5, 20, [220, 220, 220]);
  circle(x + 40, y + 18, 14, [255, 240, 180]);
}
function sceneMine(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [214, 182, 130]);
  circle(x + w - 40, y + 26, 16, [255, 236, 170]);
  // headframe tower
  rect(x + 30, y + 20, 60, h - 20, [70, 60, 50]);
  line(x + 30, y + 20, x + 90, y + h - 10, [50, 42, 34]); line(x + 90, y + 20, x + 30, y + h - 10, [50, 42, 34]);
  rect(x + 20, y + 10, 80, 12, [70, 60, 50]);
  // buildings
  rect(x + 110, y + h - 60, 70, 60, [150, 120, 90]); rect(x + 190, y + h - 45, 50, 45, [170, 140, 105]);
  // fence + figures
  for (let i = 0; i < 6; i++) vline(x + 110 + i * 22, y + h - 70, 70, [90, 80, 60]);
  hline(x + 110, y + h - 70, 120, [90, 80, 60]);
  for (let i = 0; i < 3; i++) { circle(x + 130 + i * 34, y + h - 80, 6, [40, 30, 20]); rect(x + 127 + i * 34, y + h - 74, 7, 16, [40, 30, 20]); }
}
function sceneVote(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [232, 226, 210]);
  // ballot box
  rect(x + 40, y + 50, 120, 80, [30, 110, 70]);
  rect(x + 40, y + 50, 120, 10, [20, 80, 50]);
  rect(x + 90, y + 30, 14, 26, [250, 250, 250]);
  line(x + 90, y + 30, x + 104, y + 56, INK);
  // marbles (Gambia votes with marbles)
  const MC: RGB[] = [[30, 130, 60], [200, 40, 40], [30, 90, 200], [230, 180, 30]];
  for (let i = 0; i < 4; i++) { circle(x + 60 + i * 34, y + h - 30, 11, MC[i]); circle(x + 56 + i * 34, y + h - 34, 4, [255, 255, 255]); }
  // small flag pole
  vline(x + w - 40, y + 20, 90, INK);
  tri(x + w - 40, y + 20, x + w - 40, y + 44, x + w - 8, y + 32, [200, 40, 40]);
}
function sceneCourt(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [228, 222, 208]);
  // pediment + columns
  tri(x + 30, y + 18, x + w / 2, y + 44, x + w - 30, y + 18, [120, 110, 95]);
  rect(x + 30, y + 44, w - 60, 10, [120, 110, 95]);
  for (let i = 0; i < 3; i++) rect(x + 44 + i * 62, y + 54, 16, 62, [200, 192, 175]);
  rect(x + 30, y + 116, w - 60, 10, [120, 110, 95]);
  // gavel
  rect(x + w - 70, y + 30, 34, 12, [120, 80, 40]);
  line(x + w - 53, y + 42, x + w - 40, y + 66, [120, 80, 40]);
  line(x + w - 53, y + 42, x + w - 40, y + 66, [120, 80, 40]);
  rect(x + w - 66, y + 66, 60, 6, [90, 60, 30]);
}
function sceneChart(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [250, 248, 242]);
  // axes
  vline(x + 24, y + 12, h - 30, INK); hline(x + 24, y + h - 18, w - 36, INK);
  // bars
  const BH = [30, 44, 38, 52, 40, 26, 14];
  for (let i = 0; i < 7; i++) rect(x + 34 + i * 26, y + h - 18 - BH[i], 16, BH[i], i < 5 ? [90, 130, 90] : [190, 50, 50]);
  // downtrend line
  line(x + 34, y + 22, x + 80, y + 34, RED); line(x + 80, y + 34, x + 126, y + 30, RED);
  line(x + 126, y + 30, x + 172, y + 52, RED); line(x + 172, y + 52, x + 206, y + 78, RED);
  circle(x + 206, y + 78, 4, RED);
}
function sceneRiyadh(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [14, 18, 40]);
  for (let i = 0; i < 12; i++) { const sx = x + 12 + ((i * 37) % (w - 24)); const sy = y + 8 + ((i * 23) % 40); set(sx, sy, [255, 255, 255]); set(sx + 1, sy, [255, 255, 255]); }
  // missile trail + intercept burst
  line(x + 30, y + h - 50, x + 150, y + 30, [255, 220, 120]);
  for (let i = 0; i < 5; i++) circle(x + 60 + i * 22, y + h - 50 - i * 16, 3, [255, 200, 80]);
  circle(x + 150, y + 30, 14, [255, 160, 40]); circle(x + 150, y + 30, 8, [255, 230, 120]);
  line(x + 132, y + 30, x + 168, y + 30, [255, 220, 120]); line(x + 150, y + 12, x + 150, y + 48, [255, 220, 120]);
  // city silhouette
  rect(x, y + h - 34, w, 34, [30, 34, 52]);
  for (let i = 0; i < 5; i++) rect(x + 14 + i * 46, y + h - 58, 26, 26, [30, 34, 52]);
  rect(x + 14, y + h - 66, 8, 10, [30, 34, 52]);
}
function sceneGaza(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [150, 158, 168]);
  // rain
  for (let i = 0; i < 26; i++) { const rx = x + 8 + ((i * 53) % (w - 16)); const ry = y + 6 + ((i * 29) % 60); line(rx, ry, rx - 4, ry + 12, [90, 100, 120]); }
  // tents
  for (let i = 0; i < 3; i++) {
    const tx = x + 18 + i * 70;
    tri(tx, y + h - 40, tx + 30, y + h - 90, tx + 60, y + h - 40, [235, 232, 220]);
    tri(tx + 24, y + h - 40, tx + 30, y + h - 58, tx + 36, y + h - 40, [60, 60, 60]);
  }
  ellipse(x + w / 2, y + h - 16, 80, 8, [90, 120, 160]);
  ellipse(x + 40, y + h - 12, 40, 5, [90, 120, 160]);
}
function sceneKyiv(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [200, 190, 170]);
  // building
  rect(x + 30, y + 40, 150, h - 40, [120, 110, 100]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) rect(x + 42 + c * 36, y + 52 + r * 30, 20, 16, [220, 210, 160]);
  // smoke + flame on roof
  circle(x + 90, y + 22, 20, [110, 110, 115]); circle(x + 120, y + 12, 16, [130, 130, 135]);
  tri(x + 100, y + 40, x + 112, y + 14, x + 124, y + 40, [232, 120, 20]);
  // debris
  for (let i = 0; i < 8; i++) rect(x + 40 + ((i * 41) % 150), y + h - 26 + ((i * 7) % 14), 8, 5, [80, 75, 70]);
}
function sceneDoha(x: number, y: number, w: number, h: number) {
  rect(x, y, w, h, [190, 205, 225]);
  circle(x + w - 44, y + 24, 16, [255, 230, 150]);
  const T: RGB[] = [[70, 90, 120], [90, 110, 140], [60, 80, 110], [100, 120, 150]];
  const TW = [34, 26, 40, 24];
  let cx = x + 18;
  for (let i = 0; i < 4; i++) { const th = 60 + ((i * 17) % 40); rect(cx, y + h - th, TW[i], th, T[i]); cx += TW[i] + 10; }
  rect(x, y + h - 12, w, 12, [40, 70, 110]);
}

// ---------- layout ----------
function panel(x: number, y: number, w: number, h: number, scene: (x: number, y: number, w: number, h: number) => void) {
  scene(x + 2, y + 2, w - 4, h - 4);
  rect(x, y, w, 2, INK); rect(x, y + h - 2, w, 2, INK);
  rect(x, y, 2, h, INK); rect(x + w - 2, y, 2, h, INK);
}
function main() {
  fillAll(PAPER);
  // masthead
  drawTextC('THE WORLD TODAY', W / 2, 12, 4, INK);
  drawTextC('SATURDAY, 5 DECEMBER 2026', W / 2, 46, 2, [90, 80, 60]);
  rect(40, 66, W - 80, 3, GOLD);
  // lead headline + subhead
  drawTextC('26 KILLED IN TUNNEL FIRE', W / 2, 78, 3, RED);
  drawTextC('TRUCK BLAZE TRAPS BUS IN 2.4 KM TUNNEL', W / 2, 106, 2, INK);
  drawTextC('DRIVER HELD AFTER DETACHING CAB - 22 DEAD AT SCENE, 4 MORE IN HOSPITAL', W / 2, 126, 1, [70, 70, 70]);
  drawTextC('REUTERS / XINHUA / CCTV - SATURDAY 5 DECEMBER', W / 2, 140, 1, [120, 110, 90]);
  // lead scene
  sceneTunnel(0, 152, W, 308);
  drawTextC('JIKENG TUNNEL, FUJIAN - SMOKE TRAPPED A BUS BEHIND THE BURNING TRUCK', W / 2, 466, 1, [70, 70, 70]);
  // four scene panels
  const px0 = 8, pw = 244, gap = 16, py = 486, ph = 150;
  panel(px0, py, pw, ph, sceneJet);
  panel(px0 + (pw + gap), py, pw, ph, sceneMine);
  panel(px0 + 2 * (pw + gap), py, pw, ph, sceneVote);
  panel(px0 + 3 * (pw + gap), py, pw, ph, sceneCourt);
  const titles = ['F-16 DOWN NEAR HORMUZ', 'MINE SIEGE IN PAKISTAN', 'GAMBIA VOTES', 'BOLTON GETS 6 MONTHS'];
  const details = ['PILOT RESCUED BY DRONE BOAT', '5 KILLED, 30 HOSTAGES, 2 AUSSIES', 'BARROW SEEKS THIRD TERM', '$2.25M FINE, SURRENDER FEB 8'];
  for (let i = 0; i < 4; i++) {
    const cx = px0 + i * (pw + gap) + pw / 2;
    drawTextC(titles[i], cx, 642, 1, INK);
    drawTextC(details[i], cx, 654, 1, [90, 90, 90]);
  }
  // more today
  drawText('MORE TODAY', 8, 676, 2, INK);
  rect(8, 694, W - 16, 2, GOLD);
  const items: [string, string][] = [
    ['TANKERS ABLAZE OFF UAE', 'Two tankers on fire after Hormuz attacks - ONE TURN, DEC 5'],
    ['NIKKEI -2.7%, KOSPI -5.0%', 'AI sell-off spreads; SoftBank -7% - XINHUA, DEC 4'],
    ['RIYADH INTERCEPTS HOUTHI MISSILE', 'Third night of attacks, no casualties - DEC 5'],
    ['GAZA STORM FLOODS TENT CAMPS', '4,000+ displaced sheltering in rain - DEC 5'],
    ['KYIV MALL HIT, 4 KILLED', 'Oasis mall, third day of raids - AP, DEC 3'],
    ['FORT HOOD EXECUTION TODAY', 'First US military execution since 1961 - DEC 5'],
    ['RUSSIA SUMMONS UK, FRENCH ENVOYS', 'Over transcript both call fake - DEC 5'],
    ['SAROV BLAST KILLS 5', 'No radiation, gunpowder charge - AP, DEC 3'],
  ];
  for (let i = 0; i < items.length; i++) {
    const y = 704 + i * 28;
    rect(10, y + 1, 7, 7, GOLD);
    drawText(items[i][0], 24, y, 1, INK);
    drawText(items[i][1], 24, y + 11, 1, [100, 100, 100]);
  }
  // footer ticker
  rect(0, 930, W, 94, DARK);
  rect(0, 930, W, 3, GOLD);
  drawTextC('MARKETS: NIKKEI -2.7%  KOSPI -5.0%  TAIEX -2.6%  HANG SENG -1.2%  GOLD $3,670  BITCOIN $51,625', W / 2, 944, 1, [235, 235, 235]);
  drawTextC('DOHA FORUM OPENS  GAMBIA VOTES  FORT HOOD  RIYADH INTERCEPT  GAZA STORM  FUJIAN 26 DEAD', W / 2, 962, 1, [200, 200, 200]);
  drawTextC('THE WORLD TODAY - 5 DECEMBER 2026 - SOURCES: REUTERS, XINHUA, CCTV, WSJ, CNN, AFP, AP, AL JAZEERA', W / 2, 994, 1, [150, 150, 150]);
  writePng(px, W, H, FILE);
}

main();

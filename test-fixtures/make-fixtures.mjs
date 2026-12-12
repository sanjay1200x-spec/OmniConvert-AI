// Test fixture generator for OmniConvert AI manual verification.
// Run: node make-fixtures.mjs  (from this folder)
import { createRequire } from 'node:module';
import zlib from 'node:zlib';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts, rgb } = require('../frontend/node_modules/pdf-lib/cjs/index.js');

fs.mkdirSync('.', { recursive: true });

/* ---- PDF: 4 pages with visible page numbers ---- */
async function makePdf(name, color) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 4; i++) {
    const page = doc.addPage([400, 560]);
    page.drawRectangle({ x: 0, y: 0, width: 400, height: 560, color: rgb(...color) });
    page.drawText(`${name} - page ${i}`, {
      x: 60, y: 260, size: 26, font, color: rgb(1, 1, 1)
    });
  }
  fs.writeFileSync(name, await doc.save());
}

/* ---- PNG: 64x64 solid gradient (minimal encoder via zlib) ---- */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = c ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function makePng(path) {
  const W = 64, H = 64;
  const raw = Buffer.alloc(H * (1 + W * 3));
  let o = 0;
  for (let y = 0; y < H; y++) {
    raw[o++] = 0;
    for (let x = 0; x < W; x++) {
      raw[o++] = Math.round((x / W) * 255);
      raw[o++] = Math.round((y / H) * 255);
      raw[o++] = 180;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(path, png);
}

/* ---- WAV: 1s 440Hz sine, 16-bit mono 22050Hz ---- */
function makeWav(path) {
  const rate = 22050, secs = 1, n = rate * secs;
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 12000);
    data.writeInt16LE(v, i * 2);
  }
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0);
  hdr.writeUInt32LE(36 + data.length, 4);
  hdr.write('WAVEfmt ', 8);
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20); // PCM
  hdr.writeUInt16LE(1, 22); // mono
  hdr.writeUInt32LE(rate, 24);
  hdr.writeUInt32LE(rate * 2, 28);
  hdr.writeUInt16LE(2, 32);
  hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36);
  hdr.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path, Buffer.concat([hdr, data]));
}

/* ---- AVI: 10 frames of 160x120 raw BGR (FFmpeg decodes this fine) ---- */
function makeAvi(path) {
  const W = 160, H = 120, FRAMES = 10, FPS = 10;
  const frameSize = W * H * 3;
  const chunk = (id, data) => {
    const pad = data.length % 2 ? Buffer.from([0]) : Buffer.alloc(0);
    const head = Buffer.alloc(8);
    head.write(id, 0);
    head.writeUInt32LE(data.length, 4);
    return Buffer.concat([head, data, pad]);
  };
  const list = (type, data) => {
    const head = Buffer.alloc(8);
    head.write('LIST', 0);
    head.writeUInt32LE(data.length + 4, 4);
    return Buffer.concat([head, Buffer.from(type), data]);
  };

  const avih = Buffer.alloc(56);
  avih.writeUInt32LE(1000000 / FPS, 0);
  avih.writeUInt32LE(frameSize * FPS, 4);
  avih.writeUInt32LE(0x10, 12); // AVIF_HASINDEX
  avih.writeUInt32LE(FRAMES, 16);
  avih.writeUInt32LE(1, 24); // streams
  avih.writeUInt32LE(frameSize, 28);
  avih.writeUInt32LE(W, 32);
  avih.writeUInt32LE(H, 36);

  const strh = Buffer.alloc(56);
  strh.write('vids', 0);
  strh.write('DIB ', 4);
  strh.writeUInt32LE(1, 20); // dwScale
  strh.writeUInt32LE(FPS, 24); // dwRate
  strh.writeUInt32LE(FRAMES, 32); // dwLength
  strh.writeUInt32LE(frameSize, 36);
  strh.writeInt32LE(-1, 40); // dwQuality
  strh.writeInt16LE(0, 48);
  strh.writeInt16LE(0, 50);
  strh.writeInt16LE(W, 52);
  strh.writeInt16LE(H, 54);

  const strf = Buffer.alloc(40);
  strf.writeUInt32LE(40, 0);
  strf.writeInt32LE(W, 4);
  strf.writeInt32LE(H, 8);
  strf.writeUInt16LE(1, 12);
  strf.writeUInt16LE(24, 14);
  strf.writeUInt32LE(frameSize, 20);

  const idx = [];
  let moviBody = Buffer.alloc(0);
  for (let f = 0; f < FRAMES; f++) {
    const frame = Buffer.alloc(frameSize);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3;
        frame[i] = Math.min(255, x + f * 8); // B
        frame[i + 1] = Math.min(255, y + f * 4); // G
        frame[i + 2] = Math.min(255, 120 + f * 10); // R
      }
    }
    const c = chunk('00db', frame);
    idx.push({ id: '00db', offset: moviBody.length + 4, len: frameSize });
    moviBody = Buffer.concat([moviBody, c]);
  }

  const idx1 = Buffer.concat(
    idx.map((e) => {
      const b = Buffer.alloc(16);
      b.write(e.id, 0);
      b.writeUInt32LE(0x10, 4);
      b.writeUInt32LE(e.offset, 8);
      b.writeUInt32LE(e.len, 12);
      return b;
    })
  );

  const hdrl = list(
    'hdrl',
    Buffer.concat([chunk('avih', avih), list('strl', Buffer.concat([chunk('strh', strh), chunk('strf', strf)]))])
  );
  const movi = list('movi', moviBody);
  // RIFF header above already writes the 'AVI ' form type at offset 8 — do not
  // prepend it again here, or ffmpeg reads a bogus 'AVI ' chunk and finds no streams.
  const body = Buffer.concat([hdrl, movi, chunk('idx1', idx1)]);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 0);
  riff.writeUInt32LE(body.length, 4);
  riff.write('AVI ', 8);
  fs.writeFileSync(path, Buffer.concat([riff, body]));
}

await makePdf('sample-a.pdf', [0.35, 0.2, 0.6]);
await makePdf('sample-b.pdf', [0.1, 0.3, 0.55]);
makePng('picture.png');
makeWav('tone.wav');
makeAvi('clip.avi');
console.log('fixtures written:', fs.readdirSync('.').join(', '));

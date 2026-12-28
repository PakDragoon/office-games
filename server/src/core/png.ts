// Turns a drawing (lines of points) into a PNG, so the AI judge sees exactly what the server holds and never a
// picture a browser made up. One byte per pixel (an index into the pen colours), compressed by the runtime.
import { BOARD, COLORS, RUBBER, WIDTHS } from '../../../web/leonardo-da-cringey/js/engine.js';

export interface Stroke { c: number; w: number; j?: boolean; p: number[] }

const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) crc = CRC[(crc ^ out[i]) & 255] ^ (crc >>> 8);
  view.setUint32(data.length + 8, (crc ^ 0xffffffff) >>> 0);
  return out;
}

/** The sheet as rows of colour indexes, each row led by PNG's "no filter" byte. */
export function raster(strokes: Stroke[]): Uint8Array {
  const { w: W, h: H } = BOARD;
  const row = W + 1;
  const px = new Uint8Array(row * H).fill(RUBBER);
  for (let y = 0; y < H; y++) px[y * row] = 0;
  for (const s of strokes) {
    const r = WIDTHS[s.w] / 2;
    // A round pen: for each line of the nib, how far it reaches either side
    const nib: number[] = [];
    for (let dy = -Math.floor(r); dy <= Math.floor(r); dy++) nib.push(Math.floor(Math.sqrt(r * r - dy * dy)));
    const top = Math.floor(r);
    const dab = (x: number, y: number) => {
      for (let i = 0; i < nib.length; i++) {
        const yy = y + i - top;
        if (yy < 0 || yy >= H) continue;
        const from = Math.max(0, x - nib[i]);
        const to = Math.min(W - 1, x + nib[i]);
        if (to >= from) px.fill(s.c, yy * row + 1 + from, yy * row + 2 + to);
      }
    };
    const step = Math.max(1, r / 2);
    dab(s.p[0], s.p[1]);
    for (let i = 2; i < s.p.length; i += 2) {
      const [x0, y0, x1, y1] = [s.p[i - 2], s.p[i - 1], s.p[i], s.p[i + 1]];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step);
      for (let k = 1; k <= n; k++) dab(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n));
    }
  }
  return px;
}

export async function png(strokes: Stroke[]): Promise<Uint8Array> {
  const body = new Response(raster(strokes)).body as ReadableStream;
  const data = new Uint8Array(await new Response(body.pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, BOARD.w);
  view.setUint32(4, BOARD.h);
  head[8] = 8;   // bits per pixel
  head[9] = 3;   // colours come from the palette
  const palette = Uint8Array.from(COLORS.flatMap((c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))));
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('PLTE', palette), chunk('IDAT', data), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function dataUrl(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:image/png;base64,${btoa(s)}`;
}

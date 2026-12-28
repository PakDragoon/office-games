// Drawing on paper: painting strokes on a canvas, and the pad a player draws on.
import { BOARD, COLORS, MAX_PIECE, WIDTHS } from './engine.js';

const SCALE = 2;
const MIN_STEP = 2;   // skip points closer than this to the last one

function line(g, s, upto = s.p.length) {
  const p = s.p;
  const n = upto >> 1;
  if (!n) return;
  g.strokeStyle = g.fillStyle = COLORS[s.c];
  g.lineWidth = WIDTHS[s.w];
  g.beginPath();
  if (n === 1) {
    g.arc(p[0], p[1], WIDTHS[s.w] / 2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.moveTo(p[0], p[1]);
  for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2);
  g.lineTo(p[n * 2 - 2], p[n * 2 - 1]);
  g.stroke();
}

/** Paint a drawing, up to `part` (0–1) of its points, in the order it was drawn. */
export function paint(canvas, strokes, part = 1) {
  if (canvas.width !== BOARD.w * SCALE) {
    canvas.width = BOARD.w * SCALE;
    canvas.height = BOARD.h * SCALE;
  }
  const g = canvas.getContext('2d');
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, BOARD.w, BOARD.h);
  let left = Math.ceil(strokes.reduce((n, s) => n + s.p.length / 2, 0) * part);
  for (const s of strokes) {
    if (left <= 0) break;
    line(g, s, Math.min(s.p.length, left * 2));
    left -= s.p.length / 2;
  }
}

/**
 * The pad. `tool()` gives { c, w }; `room()` how many more points fit; `onPiece(stroke)` gets each finished piece
 * (long lines arrive in joined pieces); `onChange()` runs after every change.
 */
export function createPad(canvas, { tool, room, onPiece, onChange }) {
  let strokes = [];
  let live = null;
  let pointer = null;
  let on = false;
  const draw = () => paint(canvas, live ? [...strokes, live] : strokes);
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(BOARD.w, Math.round(((e.clientX - r.left) / r.width) * BOARD.w))),
      Math.max(0, Math.min(BOARD.h, Math.round(((e.clientY - r.top) / r.height) * BOARD.h))),
    ];
  };
  const cut = () => {
    if (!live) return;
    strokes.push(live);
    onPiece(live);
    live = null;
    onChange();
  };
  const down = (e) => {
    if (!on || pointer !== null || e.button > 0 || room() < 2) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    pointer = e.pointerId;
    live = { ...tool(), p: point(e) };
    draw();
  };
  const move = (e) => {
    if (e.pointerId !== pointer || !live) return;
    for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = point(ev);
      const n = live.p.length;
      if (Math.hypot(x - live.p[n - 2], y - live.p[n - 1]) < MIN_STEP) continue;
      live.p.push(x, y);
      if (live.p.length / 2 >= MAX_PIECE) {
        const { c, w } = live;
        cut();
        if (room() < 2) { pointer = null; break; }
        live = { c, w, j: true, p: [x, y] };
      }
    }
    draw();
  };
  const up = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    cut();
    draw();
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  return {
    get strokes() { return strokes; },
    get live() { return live; },
    load(list) { strokes = list; live = null; pointer = null; draw(); onChange(); },
    /** Lifting the pen for the player: the unfinished line still counts. */
    enable(yes) {
      if (on && !yes) { pointer = null; cut(); draw(); }
      on = yes;
      canvas.classList.toggle('pen-on', yes);
    },
    draw,
  };
}

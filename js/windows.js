// Desktop windows: open, focus, drag, minimise, maximise, close.
import { el } from './dom.js';

const layer = document.querySelector('.windows');
const tasks = document.querySelector('.tasks');
const open = new Map(); // route -> { win, task }
let top = 10;
let cascade = 0;
let onFocus = () => {};
export const setFocusHandler = (fn) => { onFocus = fn; };
export const isOpen = (route) => open.has(route);
export const isSmall = () => matchMedia('(max-width: 760px)').matches;

function activate(route) {
  for (const [r, { win, task }] of open) {
    win.classList.toggle('active', r === route);
    task.classList.toggle('active', r === route);
  }
}

export function focusWindow(route, { silent } = {}) {
  const w = open.get(route);
  if (!w) return;
  w.win.hidden = false;
  w.win.style.zIndex = ++top;
  activate(route);
  if (!silent) onFocus(route);
}

function focusNext() {
  const next = [...open].filter(([, { win }]) => !win.hidden)
    .sort(([, a], [, b]) => b.win.style.zIndex - a.win.style.zIndex)[0];
  if (next) focusWindow(next[0]);
  else { activate(null); onFocus(null); }
}

export function closeWindow(route) {
  const w = open.get(route);
  if (!w) return;
  w.win.remove();
  w.task.remove();
  open.delete(route);
  focusNext();
}

export function closeAll() {
  for (const { win, task } of open.values()) { win.remove(); task.remove(); }
  open.clear();
  cascade = 0;
}

function minimise(route) {
  const { win } = open.get(route);
  win.hidden = true;
  focusNext();
}

function drag(win, bar) {
  bar.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button') || win.classList.contains('max') || isSmall()) return;
    const dx = e.clientX - win.offsetLeft;
    const dy = e.clientY - win.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = (m) => {
      win.style.left = `${Math.min(innerWidth - 80, Math.max(80 - win.offsetWidth, m.clientX - dx))}px`;
      win.style.top = `${Math.min(innerHeight - 90, Math.max(0, m.clientY - dy))}px`;
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), { once: true });
  });
}

/** at: {x, y, w, h}. x may be negative to measure from the right edge. */
export function openWindow(route, { title, body, at = {} }) {
  if (open.has(route)) return focusWindow(route);
  const areaH = innerHeight - 52;
  const w = Math.min(at.w ?? 640, innerWidth - 24);
  const step = at.x == null ? (cascade++ % 6) * 28 : 0;
  const x = at.x == null ? Math.min(350 + step, innerWidth - w - 12) : at.x < 0 ? innerWidth - w + at.x : at.x;
  const y = Math.min(at.y ?? 92 + step, Math.max(8, areaH - 300));
  const h = Math.min(at.h ?? 620, areaH - y - 8);

  const max = () => win.classList.toggle('max');
  const bar = el('div.titlebar', { ondblclick: (e) => e.target.closest('button') || max() },
    el('h2', {}, title),
    el('button.w-min', { 'aria-label': `Minimise ${title}`, onclick: () => minimise(route) }),
    el('button.w-max', { 'aria-label': `Maximise ${title}`, onclick: max }),
    el('button.w-close', { 'aria-label': `Close ${title}`, onclick: () => closeWindow(route) }));
  const win = el('section.window', {
    'aria-label': title,
    style: `left:${Math.max(8, x)}px;top:${y}px;width:${w}px;height:${h}px`,
  }, bar, el('div.window-body', { tabindex: 0 }, body));
  win.addEventListener('pointerdown', () => { if (!win.classList.contains('active')) focusWindow(route); });
  drag(win, bar);

  const task = el('button.task', {
    onclick: () => (win.classList.contains('active') && !win.hidden ? minimise(route) : focusWindow(route)),
  }, title);
  layer.append(win);
  tasks.append(task);
  open.set(route, { win, task });
  focusWindow(route);
}

// The DJ folder player ("Local" in the Music window). The sound and the window contents live here, outside the window itself,
// so closing it, minimising it or flipping the tape does not stop the music.
import { el } from './dom.js';

const audio = new Audio();
audio.preload = 'metadata';
const mini = document.querySelector('.mini-player');

let lists = [];
let now = null; // { list, index }
let root = null;
let ui = null;
let seeking = false;

const time = (s) => {
  if (!Number.isFinite(s)) return '-:--';
  const t = Math.floor(s);
  const mmss = `${Math.floor(t / 60) % 60}:${String(t % 60).padStart(2, '0')}`;
  return t >= 3600 ? `${Math.floor(t / 3600)}:${mmss.padStart(5, '0')}` : mmss;
};
const track = () => now && now.list.tracks[now.index];
const fileUrl = (src) => src.split('/').map(encodeURIComponent).join('/');
const length = () => (Number.isFinite(audio.duration) ? audio.duration : track()?.seconds ?? NaN);

function start() {
  audio.play().catch((e) => {
    // AbortError only means another track was picked before this one began.
    if (e.name === 'AbortError') return;
    audio.pause();
    ui.status.textContent = 'This track could not be played.';
  });
}

function load(list, index) {
  now = { list, index };
  const t = track();
  audio.src = fileUrl(t.src);
  ui.status.textContent = '';
  ui.title.textContent = t.title;
  ui.artist.textContent = t.artist;
  ui.album.textContent = t.album || list.name;
  ui.cover.replaceChildren(...(t.cover ? [el('img', { src: t.cover, alt: `Cover of ${t.title}` })] : [el('i.reel'), el('i.reel')]));
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title, artist: t.artist, album: t.album || list.name,
      artwork: t.cover ? [{ src: new URL(t.cover, document.baseURI).href, type: 'image/webp' }] : [],
    });
  }
  mark();
  progress();
}

function play(list, index) {
  load(list, index);
  mini.hidden = false;
  mini.querySelector('span').textContent = track().title;
  start();
}
function toggle() {
  if (!audio.paused) audio.pause();
  else if (mini.hidden) play(now.list, now.index);
  else start();
}
function next() {
  if (now.index + 1 < now.list.tracks.length) play(now.list, now.index + 1);
}
function previous() {
  if (audio.currentTime > 3 || now.index === 0) audio.currentTime = 0;
  else play(now.list, now.index - 1);
}
export const pauseLocal = () => audio.pause();
export const onLocalPlay = (fn) => audio.addEventListener('play', fn);

function progress() {
  const total = length();
  if (!seeking) {
    ui.seek.max = Number.isFinite(total) ? total : 0;
    ui.seek.value = audio.currentTime;
    ui.elapsed.textContent = time(audio.currentTime);
  }
  ui.seek.setAttribute('aria-valuetext', `${time(audio.currentTime)} of ${time(total)}`);
  ui.total.textContent = time(total);
}
function mark() {
  root.querySelectorAll('.track').forEach((b) => {
    if (b.dataset.src === track().src) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
  ui.next.disabled = now.index + 1 >= now.list.tracks.length;
}
function state() {
  const playing = !audio.paused;
  root.classList.toggle('playing', playing);
  mini.classList.toggle('playing', playing);
  const label = playing ? 'Pause' : 'Play';
  ui.toggle.setAttribute('aria-label', label);
  mini.setAttribute('aria-label', `${label} ${track().title}`);
}

function showList(list) {
  ui.tracks.replaceChildren(...list.tracks.map((t, i) => el('li', {},
    el('button.track', { 'data-src': t.src, onclick: () => (track() === t && !mini.hidden ? toggle() : play(list, i)) },
      el('span.track-no', {}, String(i + 1).padStart(2, '0')),
      el('span.track-name', {}, el('strong', {}, t.title), t.artist && el('small', {}, t.artist)),
      el('span.track-time', {}, time(t.seconds ?? NaN))))));
  const total = list.tracks.reduce((n, t) => n + (t.seconds ?? 0), 0);
  ui.summary.textContent = `${list.tracks.length} ${list.tracks.length === 1 ? 'track' : 'tracks'}${total ? `, ${time(total)}` : ''}`;
  ui.name.firstChild.textContent = list.name;
}

function build() {
  ui = {
    cover: el('div.cover'), title: el('h3'), artist: el('p.artist'), album: el('p.album'),
    elapsed: el('span'), total: el('span'), status: el('p.player-status', { role: 'status' }),
    seek: el('input', { type: 'range', min: 0, max: 0, step: 1, value: 0, 'aria-label': 'Position in track' }),
    volume: el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: 1, 'aria-label': 'Volume', oninput: (e) => { audio.volume = e.target.value; } }),
    toggle: el('button.deck-key.deck-play', { 'aria-label': 'Play', onclick: toggle }, el('i.pp')),
    next: el('button.deck-key', { 'aria-label': 'Next track', onclick: next }, el('i.skip')),
    tracks: el('ol.tracks'), summary: el('small'),
  };
  ui.name = el('h4', {}, el('span'), ui.summary);
  ui.seek.addEventListener('input', () => { seeking = true; ui.elapsed.textContent = time(ui.seek.value); });
  ui.seek.addEventListener('change', () => { audio.currentTime = ui.seek.value; seeking = false; });

  const tabs = lists.length > 1 && el('div.tabs', { role: 'group', 'aria-label': 'Playlists' }, lists.map((l, i) => el('button.tab', {
    'aria-pressed': String(i === 0),
    onclick: (e) => {
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      showList(l);
      mark();
    },
  }, l.name)));
  root = el('div.player', {},
    el('div.deck', {}, ui.cover,
      el('div.deck-info', {}, ui.title, ui.artist, ui.album,
        el('div.seek', {}, ui.elapsed, ui.seek, ui.total),
        el('div.keys', {},
          el('button.deck-key', { 'aria-label': 'Previous track', onclick: previous }, el('i.skip.back')),
          ui.toggle, ui.next,
          el('label.volume', {}, 'VOL', ui.volume)),
        ui.status)),
    tabs, ui.name, ui.tracks);
  showList(lists[0]);
  load(lists[0], 0);

  for (const e of ['play', 'pause']) audio.addEventListener(e, state);
  for (const e of ['timeupdate', 'durationchange', 'seeked']) audio.addEventListener(e, progress);
  audio.addEventListener('ended', next);
  mini.addEventListener('click', toggle);
  if ('mediaSession' in navigator) {
    const keys = { play: toggle, pause: toggle, nexttrack: next, previoustrack: previous };
    for (const [k, fn] of Object.entries(keys)) navigator.mediaSession.setActionHandler(k, fn);
  }
}

/** Window contents, or null when the DJ folder is empty. */
export function player(playlists) {
  if (!playlists.length) return null;
  if (!root) { lists = playlists; build(); }
  return root;
}

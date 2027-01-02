// The Music window: a switch between the DJ folder ("Local") and a YouTube playlist ("Live").
// Only one of the two ever plays.
import { el, link } from './dom.js';
import { onLocalPlay, pauseLocal, player } from './player.js';

let root = null;
let mode = null;
let show = () => {};
let stopLive = () => {};

/** Called when a film starts. */
export const pauseMusic = () => { pauseLocal(); stopLive(); };

function live(id, info) {
  const box = el('div.live-screen');
  const known = info?.id === id ? info : {};
  const play = () => {
    pauseLocal();
    box.replaceChildren(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/videoseries?list=${id}&autoplay=1&rel=0`,
      title: known.title ?? 'YouTube playlist', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
      referrerpolicy: 'strict-origin-when-cross-origin',
    }));
  };
  stopLive = () => {
    if (box.querySelector('.play')) return;
    const art = known.image && el('img', { src: known.image, alt: '' });
    if (art) art.addEventListener('error', () => art.remove());
    box.replaceChildren(el('button.play', { 'aria-label': 'Play the live playlist', onclick: play }, art, el('span', {}, el('i'), 'PLAY')));
  };
  stopLive();
  return el('div', {}, box, el('div.feed-head', {}, el('strong', {}, known.title ?? 'YouTube playlist'),
    link('Open on YouTube', `https://www.youtube.com/playlist?list=${id}`)));
}

/** emptyNote is shown for "Local" while the DJ folder is empty. */
export function music({ playlists, liveId, liveInfo, emptyNote }) {
  // A YouTube player restarts when its window is reopened, so begin from a stopped one.
  stopLive();
  if (root) return root;
  const local = player(playlists) ?? emptyNote;
  if (!liveId) { root = local; return root; }

  const panes = { local, live: live(liveId, liveInfo) };
  const buttons = Object.fromEntries([['local', 'LOCAL'], ['live', 'LIVE']].map(([name, label]) =>
    [name, el(`button.switch-${name}`, { onclick: () => { if (mode !== name) { pauseMusic(); show(name); } } }, label)]));
  show = (name) => {
    mode = name;
    for (const k of Object.keys(panes)) {
      panes[k].hidden = k !== name;
      buttons[k].setAttribute('aria-pressed', String(k === name));
    }
  };
  // Pressing play in the taskbar brings the local player back.
  onLocalPlay(() => { stopLive(); show('local'); });
  root = el('div.music', {}, el('div.switch', { role: 'group', 'aria-label': 'Music source' }, buttons.local, buttons.live), local, panes.live);
  show(playlists.length ? 'local' : 'live');
  return root;
}

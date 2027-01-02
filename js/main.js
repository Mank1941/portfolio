import * as apps from './apps.js';
import { el, icon, slug } from './dom.js';
import { parseEntries, parseInstagram, parseLetterboxd, parsePlaylist, parseSubstack, splitItem } from './parse.js';
import { closeAll, isOpen, isSmall, openWindow, setFocusHandler } from './windows.js';

const $ = (s) => document.querySelector(s);

const text = async (name) => {
  try { return await (await apps.getFile(`content/${name}.txt`)).text(); } catch (e) { console.error(e); return ''; }
};
const entries = (name, source) => {
  const { entries: list, warnings } = parseEntries(source);
  warnings.forEach((w) => console.warn(`content/${name}.txt line ${w.line}: ${w.message}`));
  return list.filter((e) => !e.hidden);
};

const [film, programming, site, insta, substack, images, feed, music, live, liveInfo, letterboxd, films] = await Promise.all([
  text('film'), text('programming'), text('site'), text('instagram'), text('substack'),
  apps.getFile('generated/images.json').then((r) => r.json()).catch(() => ({ posters: {}, rolls: [] })),
  apps.getFile('generated/articles.json').then((r) => r.json()).catch(() => ({ articles: [] })),
  apps.getFile('generated/music.json').then((r) => r.json()).catch(() => []),
  text('music'),
  apps.getFile('generated/live.json').then((r) => r.json()).catch(() => null),
  text('letterboxd'),
  apps.getFile('generated/letterboxd.json').then((r) => r.json()).catch(() => null),
]);
const data = {
  film: entries('film', film),
  programming: entries('programming', programming),
  site: Object.fromEntries(entries('site', site).map((s) => [s.title, s])),
  instagram: parseInstagram(insta),
  substack: parseSubstack(substack),
  images,
  feed,
  music,
  liveId: parsePlaylist(live),
  liveInfo,
  letterboxd: { ...parseLetterboxd(letterboxd), saved: films },
};
apps.setData(data);

// ---- Side A is film, side B is programming ----
const wide = innerWidth >= 1240;
const APPS = {
  film: { side: 'a', icon: 'tape', title: 'Films', body: () => apps.shelf(data.film, 'film'), at: { x: 340, y: 92, w: wide ? Math.min(760, innerWidth - 740) : 700, h: 720 } },
  photolab: { side: 'a', icon: 'photo', title: 'PhotoLab', body: apps.photolab, at: { w: 860, h: 680 } },
  instagram: { side: 'a', icon: 'insta', title: 'Instagram', body: apps.instagram, at: { w: 480, h: 680 } },
  articles: { side: 'a', icon: 'article', title: 'Articles', body: apps.articles, at: { w: 720, h: 680 } },
  letterboxd: { side: 'a', icon: 'dots', title: 'Letterboxd', body: apps.letterboxd, at: { w: 720, h: 690 } },
  about: { side: 'a', icon: 'about', title: 'About', body: apps.about, at: { x: -20, y: 150, w: 350, h: 560 } },
  programming: { side: 'b', icon: 'code', title: 'Programs', body: () => apps.shelf(data.programming, 'programming'), at: { x: 340, y: 92, w: wide ? Math.min(760, innerWidth - 740) : 700, h: 720 } },
  'about-programming': { side: 'b', icon: 'about', title: 'About', body: apps.programmingAbout, at: { x: -20, y: 150, w: 350, h: 560 } },
  music: { icon: 'music', title: 'Music', body: apps.music, at: { w: 640, h: 680 } },
  resume: { icon: 'page', title: 'Resume', body: apps.resume, at: { w: 760, h: 720 } },
  contact: { icon: 'mail', title: 'Contact', body: apps.contact, at: { w: 460, h: 330 } },
};
const HOME = { a: ['about', 'film'], b: ['about-programming', 'programming'] };
const OTHER = { a: { route: 'programming', label: 'Programming' }, b: { route: 'film', label: 'Film' } };

let side = null;
function setSide(next, { withHome } = {}) {
  if (side === next) return;
  side = next;
  document.body.dataset.side = side;
  closeAll();
  const other = OTHER[side];
  $('.osd-side').textContent = `SIDE ${side.toUpperCase()}`;
  $('.side-button').replaceChildren(`FLIP TO ${other.label.toUpperCase()}`);
  const items = Object.entries(APPS).filter(([, a]) => !a.side || a.side === side);
  const make = () => [
    ...items.map(([route, a]) => el('a', { href: `#${route}` }, icon(a.icon), el('span', {}, a.title))),
    el('a.flip', { href: `#${other.route}` }, icon('flip'), el('span', {}, other.label)),
  ];
  $('.icons').replaceChildren(...make());
  $('#menu').replaceChildren(...make());
  if (withHome) (isSmall() ? HOME[side].slice(-1) : HOME[side]).forEach(open);
}

function open(route) {
  const [app, item] = route.split('/');
  const list = { film: data.film, programming: data.programming }[app];
  if (item && list) {
    const p = list.find((x) => slug(x.title) === item);
    if (p) return openWindow(route, { title: p.title, body: apps.project(p), at: { w: 720, h: 740 } });
  }
  const a = APPS[app];
  if (!a) return;
  openWindow(app, { title: a.title, body: isOpen(app) ? null : a.body(), at: a.at });
}

function go() {
  const route = decodeURIComponent(location.hash.slice(1));
  const app = APPS[route.split('/')[0]];
  // A bare home route on a fresh side also lays out that side's desktop.
  const target = app ? app.side ?? side ?? 'a' : side ?? 'a';
  setSide(target, { withHome: !route || HOME[target].includes(route) || !app });
  if (app) open(route);
}

setFocusHandler((route) => {
  // Focusing a window updates the address without adding a step to the Back button.
  if (location.hash.slice(1) !== (route ?? '')) history.replaceState(null, '', route ? `#${route}` : location.pathname + location.search);
});
addEventListener('hashchange', go);
// Clicking an icon whose address is already current fires no hashchange, so handle it here.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); go(); }
  if (!e.target.closest('.menu-button')) toggleMenu(false);
});

// ---- Bars ----
const me = data.site['Profile'] ?? { name: '', tagline: '' };
$('.brand h1').textContent = me.name;
$('.brand p').textContent = me.tagline;
const ticker = (data.site['Recent Work']?.items ?? []).map((i) => {
  const [when, what] = splitItem(i);
  return el('span', {}, el('b', {}, when), what ? ` ${what}` : '');
});
$('.ticker-track').append(...ticker, ...ticker.map((n) => n.cloneNode(true)));
$('.ticker').hidden = !ticker.length;

function toggleMenu(show = $('#menu').hidden) {
  $('#menu').hidden = !show;
  $('.menu-button').setAttribute('aria-expanded', show);
}
$('.menu-button').addEventListener('click', () => toggleMenu());
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('#menu').hidden) return;
  toggleMenu(false);
  $('.menu-button').focus();
});
$('.side-button').addEventListener('click', () => { location.hash = OTHER[side].route; });

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
function setFx(on) {
  document.body.classList.toggle('no-fx', !on);
  $('.fx-button').setAttribute('aria-pressed', on);
}
setFx(store.get('fx') !== 'off');
$('.fx-button').addEventListener('click', () => {
  const on = document.body.classList.contains('no-fx');
  setFx(on);
  store.set('fx', on ? 'on' : 'off');
});

const began = Date.now();
setInterval(() => {
  const s = Math.floor((Date.now() - began) / 1000);
  $('.counter').textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}, 1000);

go();
document.body.classList.add('ready');

// What goes inside each window.
import { el, link, slug } from './dom.js';
import { splitItem, youtubeId } from './parse.js';
import { music as musicWindow, pauseMusic } from './music.js';

let data;
export const setData = (d) => { data = d; };

/** Web-sized copy if the build has made one, otherwise the original file. */
function poster(p, size) {
  if (p.image) return data.images.posters[p.image]?.[size] ?? `content/images/${encodeURIComponent(p.image)}`;
  const id = youtubeId(p.watch);
  return id && `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
const picture = (src, alt, attrs) => {
  const img = el('img', { src, alt, decoding: 'async', ...attrs });
  img.addEventListener('error', () => img.remove());
  return img;
};

export function shelf(projects, base) {
  if (!projects.length) return empty('NO TAPES', 'Nothing on this shelf yet.');
  return el('ul.shelf', {}, projects.map((p) => el('li', {},
    el('a.cassette', { href: `#${base}/${slug(p.title)}` },
      el('span.cassette-art', {}, poster(p, 's') && picture(poster(p, 's'), '', { loading: 'lazy' }),
        p.badge && el('b.badge', {}, p.badge)),
      el('span.cassette-face', {},
        el('i.reel'),
        el('span.sticker', {}, el('strong', {}, p.title), el('small', {}, [p.type, p.date].filter(Boolean).join(' / '))),
        el('i.reel'))))));
}

function screen(p) {
  const id = youtubeId(p.watch);
  const art = poster(p, 'l');
  const box = el('div.screen');
  if (!id) {
    if (art) box.append(picture(art, `Still from ${p.title}`));
    return art ? box : null;
  }
  const start = p.watch.match(/[?&](?:t|start)=(\d+)s?(?:&|$)/)?.[1];
  box.append(el('button.play', {
    'aria-label': `Play ${p.title}`,
    onclick: () => { pauseMusic(); box.replaceChildren(el('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0${start ? `&start=${start}` : ''}`,
      title: p.title, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
      referrerpolicy: 'strict-origin-when-cross-origin',
    })); },
  }, art && picture(art, ''), el('span', {}, el('i'), 'PLAY')));
  return box;
}

export function project(p) {
  const row = (label, value) => value && el('div', {}, el('dt', {}, label), el('dd', {}, value));
  return el('article.project', {},
    screen(p),
    el('h3', {}, p.title, p.badge && el('b.badge', {}, p.badge)),
    el('dl.facts', {}, row('Type', p.type), row('Date', p.date), row('Studio', p.studio), row('Award', p.award)),
    p.logline && el('p.logline', {}, p.logline),
    p.synopsis?.map((t) => el('p', {}, t)),
    p.roles?.length && [el('h4', {}, 'My role'), el('ul.dashes', {}, p.roles.map((r) => el('li', {}, r)))],
    el('p.buttons', {}, p.links.map((l) => link(l.label, l.url)),
      p.watch && link(youtubeId(p.watch) ? 'Open on YouTube' : 'Watch', p.watch)));
}

const chips = (section) => section?.items?.length
  && [el('h4', {}, section.title.replace(/^(Film|Programming) /, '')), el('ul.chips', {}, section.items.map((i) => el('li', {}, i)))];
const timeline = (section) => section?.items?.length
  && [el('h4', {}, section.title), el('ul.timeline', {}, section.items.map((i) => {
    const [when, what] = splitItem(i);
    return el('li', {}, what ? [el('small', {}, when), el('span', {}, what)] : el('span', {}, when));
  }))];
const prose = (section) => section?.text?.map((t) => el('p', {}, t));

export const about = () => el('div.prose', {}, prose(data.site['About']), timeline(data.site['Recent Work']),
  chips(data.site['Film Skills']), chips(data.site['Film Tools']), timeline(data.site['Education']));
export const programmingAbout = () => el('div.prose', {}, prose(data.site['Programming About']),
  chips(data.site['Programming Skills']), timeline(data.site['Education']));

export function contact() {
  const me = data.site['Profile'] ?? { links: [] };
  const row = (label, value) => value && el('div', {}, el('dt', {}, label), el('dd', {}, value));
  return el('div.prose', {},
    el('dl.facts', {},
      row('Name', me.name),
      row('Email', me.email && link(me.email, `mailto:${me.email}`, 'a')),
      row('Phone', me.phone && link(me.phone, `tel:${me.phone.replace(/[^+\d]/g, '')}`, 'a')),
      row('Based in', me.location)),
    el('p.buttons', {}, me.links.map((l) => link(l.label, l.url)),
      data.instagram.user && link('Instagram', `https://www.instagram.com/${data.instagram.user}/`),
      data.substack && link('Substack', data.substack),
      data.letterboxd.user && link('Letterboxd', `https://letterboxd.com/${data.letterboxd.user}/`)));
}

const empty = (title, text) => el('div.empty', {}, el('strong', {}, title), el('p', {}, text));

export function instagram() {
  const { user, posts } = data.instagram;
  if (!user && !posts.length) return empty('NO SIGNAL', 'No Instagram account is linked yet.');
  const frame = (src, title, cls) => el(cls, { src, title, loading: 'lazy', scrolling: 'no', allowtransparency: 'true' });
  return el('div.insta', {},
    user && el('div.feed-head', {}, el('strong', {}, `@${user}`), link('Open Instagram', `https://www.instagram.com/${user}/`)),
    user && frame(`https://www.instagram.com/${user}/embed/`, `Instagram feed of ${user}`, 'iframe.insta-profile'),
    posts.map((u) => frame(`${u}embed/`, 'Instagram post', 'iframe.insta-post')));
}

export const music = () => musicWindow({
  playlists: data.music,
  liveId: data.liveId,
  liveInfo: data.liveInfo,
  emptyNote: empty('NO TAPE IN DECK', 'No music here yet. Check back soon.'),
});

export function letterboxd() {
  const { user, lists, saved } = data.letterboxd;
  if (!user) return empty('NO SIGNAL', 'No Letterboxd profile is linked yet.');
  const home = `https://letterboxd.com/${user}/`;
  const activity = saved?.user === user ? saved.activity : [];
  const film = (f) => `${f.title}${f.year ? ` (${f.year})` : ''}`;
  const stars = (n) => '\u2605'.repeat(Math.floor(n)) + (n % 1 ? '\u00bd' : '');
  const art = (f) => el('span.poster', {}, el('b', {}, f.title), f.image && picture(f.image, '', { loading: 'lazy' }));

  const diary = activity.length
    ? el('ul.diary', {}, activity.map((f) => el('li', {}, el('a', { href: f.url, target: '_blank', rel: 'noopener' },
      art(f),
      el('span', {},
        f.date && el('small', {}, `${f.rewatch ? 'Rewatched' : 'Watched'} ${longDate(f.date)}`),
        el('strong', {}, film(f)),
        (f.rating || f.liked) && el('span.stars', { 'aria-label': [f.rating && `${f.rating} out of 5 stars`, f.liked && 'liked'].filter(Boolean).join(', '), role: 'img' },
          f.rating && stars(f.rating), f.liked && el('i', {}, '\u2665')),
        f.review && el('span.review', {}, f.review),
        f.spoilers && el('span.review', {}, 'Review contains spoilers. Open it on Letterboxd.'))))))
    : el('p', {}, 'The latest activity is on Letterboxd.');
  const panes = [['Activity', diary], ...lists.map((url) => {
    const list = saved?.lists?.find((l) => l.url === url);
    const name = list?.title ?? url.split('/').at(-2).replace(/-/g, ' ');
    return [name, el('div', {},
      el('p.list-head', {}, el('span', {}, list ? `${list.films.length < list.total ? `First ${list.films.length} of ` : ''}${list.total} ${list.total === 1 ? 'film' : 'films'}` : ''), link('Open list', url)),
      list && el('ol.posters', {}, list.films.map((f) => el('li', {}, el('a', { href: f.url, target: '_blank', rel: 'noopener', title: film(f), 'aria-label': `${film(f)}${f.rating ? `, rated ${f.rating} out of 5` : ''}` }, art(f), f.rating && el('span.stars', {}, stars(f.rating)))))))];
  })];
  const show = (n) => {
    panes.forEach(([, pane], i) => { pane.hidden = i !== n; });
    tabs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  };
  const tabs = el('div.tabs', { role: 'group', 'aria-label': 'Letterboxd' }, panes.map(([name], i) => el('button.tab', { onclick: () => show(i) }, name)));
  show(0);
  return el('div', {},
    el('div.feed-head', {}, el('strong', {}, `@${user}`), link('Go to my profile', home)),
    tabs, panes.map(([, pane]) => pane));
}

const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

export function articles() {
  const { substack, feed } = data;
  if (!substack) return empty('NO SIGNAL', 'No Substack is linked yet.');
  const list = feed.url === substack ? feed.articles : [];
  return el('div', {},
    el('div.feed-head', {}, el('strong', {}, (list.length && feed.name) || 'Substack'), link('All articles', `${substack}/archive`)),
    list.length
      ? el('ul.articles', {}, list.map((a) => el('li', {}, el('a.article', { href: a.url, target: '_blank', rel: 'noopener' },
        a.image && picture(a.image, '', { loading: 'lazy' }),
        el('span', {}, a.date && el('small', {}, longDate(a.date)), el('strong', {}, a.title), a.summary && el('span', {}, a.summary))))))
      : el('p', {}, 'Read the articles on Substack.'));
}

export function photolab() {
  const { rolls } = data.images;
  if (!rolls.length) return empty('NO FILM LOADED', 'Photos are still in the developer. Check back soon.');
  const sections = rolls.map((roll, r) => el('section.roll', { 'data-roll': r },
    el('h3', {}, roll.name, el('small', {}, `${roll.photos.length} ${roll.photos.length === 1 ? 'photo' : 'photos'}`)),
    el('div.sheet', {}, roll.photos.map((p, i) => el('button.frame', {
      style: `--r:${p.w / p.h}`,
      'aria-label': `Open photo ${i + 1} of ${roll.photos.length}, ${roll.name}`,
      onclick: () => view(roll, i),
    }, picture(encodeURI(p.s), '', { loading: 'lazy', width: p.w, height: p.h }), el('small', { 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')))))));
  const pick = (n, button) => {
    sections.forEach((s, i) => { s.hidden = n != null && i !== n; });
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === button));
  };
  const tab = (label, n) => el('button.tab', { 'aria-pressed': String(n == null), onclick: (e) => pick(n, e.currentTarget) }, label);
  const tabs = el('div.tabs', { role: 'group', 'aria-label': 'Rolls' }, tab('All', null), rolls.map((r, i) => tab(r.name, i)));
  return el('div.photolab', {}, rolls.length > 1 && tabs, sections);
}

const viewer = document.querySelector('.viewer');
let step = null;
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});
function view(roll, index) {
  let i = index;
  const total = roll.photos.length;
  const stage = el('div.viewer-stage', { onclick: (e) => e.target === stage && viewer.close() });
  const label = el('span', { 'aria-live': 'polite' });
  step = (by) => {
    i = (i + by + total) % total;
    stage.replaceChildren(el('img', { src: roll.photos[i].l, alt: `${roll.name}, photo ${i + 1}` }));
    label.textContent = `${roll.name}  ${i + 1}/${total}`;
  };
  step(0);
  viewer.replaceChildren(stage, el('div.viewer-bar', {},
    label,
    total > 1 && el('button.button', { onclick: () => step(-1) }, 'Previous'),
    total > 1 && el('button.button', { onclick: () => step(1) }, 'Next'),
    el('button.button', { onclick: () => viewer.close() }, 'Close')));
  viewer.showModal();
}

export function resume() {
  const url = 'content/resume.pdf';
  const pages = el('div.pdf-pages', {}, el('p.loading', {}, 'LOADING TAPE...'));
  (async () => {
    try {
      const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
      const bytes = await (await getFile(url)).arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: bytes }).promise;
      const drawn = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 1600 / base.width });
        const canvas = el('canvas', { width: Math.floor(viewport.width), height: Math.floor(viewport.height), 'aria-hidden': 'true' });
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        const text = (await page.getTextContent()).items.map((t) => t.str + (t.hasEOL ? '\n' : '')).join('');
        const links = (await page.getAnnotations()).filter((a) => a.url).map((a) => {
          const [x1, y1, x2, y2] = base.convertToViewportRectangle(a.rect);
          const pct = (v, of) => `${(v / of) * 100}%`;
          return el('a', {
            href: a.url, target: '_blank', rel: 'noopener', 'aria-label': a.url,
            style: `left:${pct(Math.min(x1, x2), base.width)};top:${pct(Math.min(y1, y2), base.height)};width:${pct(Math.abs(x2 - x1), base.width)};height:${pct(Math.abs(y2 - y1), base.height)}`,
          });
        });
        drawn.push(el('div.pdf-page', {}, canvas, el('div.visually-hidden', {}, text), links));
      }
      pages.replaceChildren(...drawn);
    } catch (e) {
      console.error(e);
      pages.replaceChildren(empty('TAPE ERROR', 'The resume could not be shown here. Use the buttons above to open it.'));
    }
  })();
  return el('div.pdf', {},
    el('p.buttons', {}, el('a.button', { href: url, target: '_blank' }, 'Open full size'), el('a.button', { href: url, download: 'Prosper-Manyele-Resume.pdf' }, 'Download')),
    pages);
}

// "no-cache" = ask the server if the file changed, so edits show up straight away.
export async function getFile(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

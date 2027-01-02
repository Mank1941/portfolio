// Scans photolab/, DJ/ and content/images/, writes web-sized images + generated/*.json,
// and checks the txt files for mistakes. Runs by itself on GitHub after each push
// (.github/workflows/build.yml). By hand: npm install && npm run build
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { parseEntries, parseInstagram, parseLetterboxd, parsePlaylist, parseSubstack } from '../js/parse.js';
import { parseFeed } from './feed.mjs';
import { readLetterboxd } from './letterboxd.mjs';
import { listMusic } from './music.mjs';

const ROOT = process.env.SITE_ROOT ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'generated');
const IMAGE = /\.(jpe?g|png|webp|gif|avif)$/i;
const SIZES = { s: 800, l: 2000 };
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

let warnings = 0;
function warn(file, message, line) {
  warnings++;
  console.log(process.env.GITHUB_ACTIONS
    ? `::warning file=${file}${line ? `,line=${line}` : ''}::${message}`
    : `  ! ${file}${line ? `:${line}` : ''}  ${message}`);
}

const used = new Set();
/** Web copies are named after the file's contents, so unchanged images are never redone. */
async function convert(rel) {
  try {
    const data = await readFile(path.join(ROOT, rel));
    const id = createHash('sha1').update(data).digest('hex').slice(0, 14);
    const entry = { src: rel };
    for (const [size, px] of Object.entries(SIZES)) {
      const name = `${id}-${size}.webp`;
      const file = path.join(OUT, name);
      if (!existsSync(file)) {
        await sharp(data).rotate().resize(px, px, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80 }).toFile(file);
      }
      used.add(name);
      entry[size] = `generated/${name}`;
    }
    const { width, height } = await sharp(path.join(OUT, `${id}-s.webp`)).metadata();
    return { ...entry, w: width, h: height };
  } catch (e) {
    warn(rel, `Could not read this image, skipped (${e.message.split('\n')[0]})`);
    return null;
  }
}

async function images(relDir) {
  const names = (await readdir(path.join(ROOT, relDir))).filter((n) => !n.startsWith('.')).sort(natural);
  const done = [];
  for (const n of names) {
    if (IMAGE.test(n)) {
      const r = await convert(`${relDir}/${n}`);
      if (r) done.push(r);
    } else if (/\.(hei[cf]|tiff?|dng|cr[23]|nef|arw|raf)$/i.test(n)) {
      warn(`${relDir}/${n}`, 'Browsers cannot show this format. Export it as JPG');
    }
  }
  return done;
}

const pretty = (n) => n.replace(/^\d+[\s._-]+(?=\S)/, '').replace(/_/g, ' ');

async function albums(relDir, trail = []) {
  const found = [];
  const photos = await images(relDir);
  if (photos.length) found.push({ name: trail.map(pretty).join(' / ') || 'Loose Prints', photos });
  const dirs = (await readdir(path.join(ROOT, relDir), { withFileTypes: true }))
    .filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort(natural);
  for (const d of dirs) found.push(...await albums(`${relDir}/${d}`, [...trail, d]));
  return found;
}

await mkdir(OUT, { recursive: true });
const posters = Object.fromEntries((await images('content/images')).map((i) => [path.basename(i.src), i]));
const rolls = await albums('photolab');

const playlists = await listMusic(ROOT, {
  warn,
  saveCover: async (bytes) => {
    const name = `${createHash('sha1').update(bytes).digest('hex').slice(0, 14)}-c.webp`;
    const file = path.join(OUT, name);
    if (!existsSync(file)) await sharp(bytes).rotate().resize(600, 600, { fit: 'cover' }).webp({ quality: 80 }).toFile(file);
    used.add(name);
    return `generated/${name}`;
  },
});
await writeFile(path.join(OUT, 'music.json'), `${JSON.stringify(playlists, null, 1)}\n`);

for (const f of ['film', 'programming', 'site']) {
  const file = `content/${f}.txt`;
  const { entries, warnings: found } = parseEntries(await readFile(path.join(ROOT, file), 'utf8'));
  found.forEach((w) => warn(file, w.message, w.line));
  for (const e of entries) {
    if (e.image && !posters[e.image]) warn(file, `"${e.title}": content/images/${e.image} does not exist (capitals matter)`);
  }
}
if (!parseInstagram(await readFile(path.join(ROOT, 'content/instagram.txt'), 'utf8')).user) {
  warn('content/instagram.txt', 'No Instagram profile link in this file yet');
}
if (!existsSync(path.join(ROOT, 'content/resume.pdf'))) warn('content/resume.pdf', 'Missing');

// Articles: browsers may not read Substack's feed directly, so a copy is kept here.
const substack = parseSubstack(await readFile(path.join(ROOT, 'content/substack.txt'), 'utf8').catch(() => ''));
const articlesFile = path.join(OUT, 'articles.json');
let articles = { url: substack, name: '', articles: [] };
if (substack) {
  try {
    const res = await fetch(`${substack}/feed`, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/rss+xml' } });
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    articles = { url: substack, ...parseFeed(await res.text()) };
  } catch (e) {
    // Keep the last good copy, as long as it is from the same Substack.
    const old = JSON.parse(await readFile(articlesFile, 'utf8').catch(() => '{}'));
    if (old.url === substack) articles = old;
    warn('content/substack.txt', `Could not read ${substack}/feed (${e.cause?.code ?? e.message}), keeping the previous articles`);
  }
}
// Name and cover of the live playlist. This also catches private or mistyped links.
const liveId = parsePlaylist(await readFile(path.join(ROOT, 'content/music.txt'), 'utf8').catch(() => ''));
const liveFile = path.join(OUT, 'live.json');
let live = { id: liveId };
if (liveId) {
  try {
    const page = encodeURIComponent(`https://www.youtube.com/playlist?list=${liveId}`);
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${page}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`YouTube answered ${res.status}. Is the link complete, and the playlist Public or Unlisted?`);
    const { title, thumbnail_url: image } = await res.json();
    live = { id: liveId, title, image };
  } catch (e) {
    const old = JSON.parse(await readFile(liveFile, 'utf8').catch(() => '{}'));
    if (old.id === liveId) live = old;
    warn('content/music.txt', `Could not check the playlist: ${e.cause?.code ?? e.message}`);
  }
} else {
  warn('content/music.txt', 'No YouTube playlist link in this file, so the Live switch is hidden');
}
await writeFile(liveFile, `${JSON.stringify(live, null, 1)}\n`);

const letterboxd = parseLetterboxd(await readFile(path.join(ROOT, 'content/letterboxd.txt'), 'utf8').catch(() => ''));
if (letterboxd.user) {
  const file = path.join(OUT, 'letterboxd.json');
  const old = JSON.parse(await readFile(file, 'utf8').catch(() => 'null'));
  const now = await readLetterboxd(letterboxd, old, (message) => warn('content/letterboxd.txt', message));
  await writeFile(file, `${JSON.stringify(now, null, 1)}\n`);
}

await writeFile(articlesFile, `${JSON.stringify(articles, null, 1)}\n`);

await writeFile(path.join(OUT, 'images.json'), `${JSON.stringify({ posters, rolls }, null, 1)}\n`);
for (const n of await readdir(OUT)) {
  if (n.endsWith('.webp') && !used.has(n)) await rm(path.join(OUT, n));
}
console.log(`${Object.keys(posters).length} project images, ${rolls.length} PhotoLab rolls (${rolls.reduce((n, r) => n + r.photos.length, 0)} photos), ${playlists.reduce((n, l) => n + l.tracks.length, 0)} music tracks, ${articles.articles.length} articles, ${warnings} warning(s)`);

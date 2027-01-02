// Lists the DJ folder: every folder with audio in it is a playlist.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { parseFile, selectCover } from 'music-metadata';

const AUDIO = /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i;
const IMAGE = /\.(jpe?g|png|webp)$/i;
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;
const stem = (n) => n.replace(/\.[^.]+$/, '');
// "01 Song" and "01. Song" lose the number, "99 Problems" and "4 AM" keep it.
const unnumber = (n) => n.replace(/^(?:0\d+[\s._-]+|\d+(?:[._)]|\s*-)\s*)(?=\S)/, '').replace(/_/g, ' ').trim();

export function fromFileName(name) {
  const clean = unnumber(stem(name));
  const [, artist, title] = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/) ?? [];
  return title ? { artist, title } : { artist: '', title: clean };
}

/** saveCover(bytes) -> web path; warn(file, message) */
export async function listMusic(root, { saveCover, warn }) {
  const cover = async (bytes, file) => {
    try { return await saveCover(bytes); } catch { warn(file, 'Could not read this cover image'); return null; }
  };

  async function folder(rel, trail) {
    const all = (await readdir(path.join(root, rel), { withFileTypes: true }))
      .filter((d) => !d.name.startsWith('.')).sort((a, b) => natural(a.name, b.name));
    const files = all.filter((d) => d.isFile()).map((d) => d.name);
    const pictures = files.filter((n) => IMAGE.test(n));
    const load = async (n) => n && cover(await readFile(path.join(root, rel, n)), `${rel}/${n}`);
    const shared = await load(pictures.find((n) => /^(cover|folder|front|artwork)$/i.test(stem(n))));

    const tracks = [];
    for (const n of files) {
      const src = `${rel}/${n}`;
      if (!AUDIO.test(n)) {
        if (/\.(aiff?|wma|alac)$/i.test(n)) warn(src, 'Browsers cannot play this format. Export it as MP3');
        continue;
      }
      let common = {};
      let seconds = null;
      try {
        const info = await parseFile(path.join(root, src), { duration: true });
        common = info.common;
        seconds = info.format.duration ? Math.round(info.format.duration) : null;
        if (!seconds) warn(src, 'No sound found in this file, it may be damaged');
      } catch (e) {
        warn(src, `Could not read this file's tags (${e.message.split('\n')[0]})`);
      }
      const named = fromFileName(n);
      const own = pictures.find((p) => stem(p) === stem(n));
      const embedded = selectCover(common.picture);
      tracks.push({
        src,
        title: common.title?.trim() || named.title,
        artist: common.artist?.trim() || (common.title ? '' : named.artist),
        album: common.album?.trim() || '',
        seconds,
        cover: await load(own) || (embedded && await cover(embedded.data, src)) || shared || null,
      });
    }

    const lists = tracks.length ? [{ name: trail.map(unnumber).join(' / ') || 'DJ', tracks }] : [];
    for (const d of all.filter((x) => x.isDirectory())) lists.push(...await folder(`${rel}/${d.name}`, [...trail, d.name]));
    return lists;
  }

  const dir = (await readdir(root, { withFileTypes: true })).find((d) => d.isDirectory() && /^dj$/i.test(d.name));
  return dir ? folder(dir.name, []) : [];
}

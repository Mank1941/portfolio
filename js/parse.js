// Reads the content/*.txt files. Shared by the site (browser) and tools/build.mjs (Node).

const SINGLE = ['type', 'date', 'studio', 'image', 'badge', 'watch', 'logline', 'award', 'hidden',
  'name', 'tagline', 'email', 'phone', 'location'];
const REPEAT = ['link'];
const TEXT = ['synopsis', 'text'];
const LIST = ['roles', 'items'];
const KNOWN = new Set([...SINGLE, ...REPEAT, ...TEXT, ...LIST]);

const splitPipe = (s) => {
  const i = s.indexOf('|');
  return i < 0 ? [s.trim()] : [s.slice(0, i).trim(), s.slice(i + 1).trim()];
};

/** @returns {{entries: object[], warnings: {line:number, message:string}[]}} */
export function parseEntries(source) {
  const entries = [];
  const warnings = [];
  let entry = null;
  let key = null; // field that following lines belong to

  const lines = source.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const warn = (message) => warnings.push({ line: i + 1, message });
    if (line.startsWith('#')) return;

    const title = line.match(/^={3,}\s*(.*?)\s*=*$/);
    if (title) {
      key = null;
      entry = null;
      if (!title[1]) return warn('"===" needs a title after it');
      entry = { title: title[1], links: [] };
      entries.push(entry);
      return;
    }
    if (!entry) {
      if (line) warn('This line is above the first "=== Title", so it is ignored');
      return;
    }

    const field = line.match(/^([A-Za-z]+)\s*:\s*(.*)$/);
    const name = field?.[1].toLowerCase();
    if (field && KNOWN.has(name)) {
      const value = field[2];
      key = name;
      if (REPEAT.includes(name)) {
        const [label, url] = splitPipe(value);
        if (url) entry.links.push({ label, url });
        else warn('Links look like this ->  link: Button text | https://...');
      } else if (LIST.includes(name)) {
        entry[name] = value ? [value] : [];
      } else {
        entry[name] = value;
      }
      return;
    }

    if (LIST.includes(key)) {
      if (line) entry[key].push(line.replace(/^[-•*]\s*/, ''));
    } else if (TEXT.includes(key)) {
      // A lone "word: value" is probably a misspelt field, but may be prose: keep it and say so.
      if (field && /^[a-z]+$/.test(field[1])) warn(`"${field[1]}:" is not a known field, so it is shown as text`);
      entry[key] += (entry[key] ? '\n' : '') + line;
    } else if (line) {
      if (field) {
        key = null;
        warn(`"${field[1]}:" is not a known field (typo?), so it is ignored`);
      } else if (SINGLE.includes(key) && !raw.startsWith('-')) {
        entry[key] = `${entry[key]} ${line}`.trim();
      } else {
        warn('This line does not belong to any field, so it is ignored');
      }
    }
  });

  for (const e of entries) {
    for (const k of TEXT) {
      if (k in e) e[k] = e[k].split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    }
    e.hidden = /^(yes|true|1|y)$/i.test(e.hidden ?? '');
  }
  return { entries, warnings };
}

/** "Nov 2025 | Something" -> ["Nov 2025", "Something"] */
export const splitItem = splitPipe;

export function youtubeId(url = '') {
  return url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)?.[1] ?? null;
}

/** Profile + optional single posts out of instagram.txt */
export function parseInstagram(source) {
  let user = null;
  const posts = [];
  for (const raw of source.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const post = line.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/i);
    if (post) {
      posts.push(`https://www.instagram.com/${post[1].toLowerCase()}/${post[2]}/`);
      continue;
    }
    const profile = line.match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([\w.]+)\/?(?:[?#].*)?$/i) ?? line.match(/^@([\w.]+)$/);
    if (profile && !user) user = profile[1];
  }
  return { user, posts };
}

/** Home address of the publication in substack.txt (custom domains work too) */
export function parseSubstack(source) {
  const line = source.split(/\r\n|\r|\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
  const host = line?.match(/^(?:https?:\/\/)?([a-z\d-]+(?:\.[a-z\d-]+)+)(?:[/?#]|$)/i)?.[1];
  return host ? `https://${host.toLowerCase()}` : null;
}

/** Playlist id out of music.txt (youtube.com or music.youtube.com link) */
export function parsePlaylist(source) {
  const line = source.split(/\r\n|\r|\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
  return line?.match(/(?:youtube\.com|youtu\.be)\/[^#\s]*[?&]list=([\w-]+)/i)?.[1] ?? null;
}

/** Profile and lists out of letterboxd.txt */
export function parseLetterboxd(source) {
  let user = null;
  const lists = [];
  for (const raw of source.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (line.startsWith('#')) continue;
    const m = line.match(/^(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/([\w-]+)(?:\/list\/([\w-]+))?/i);
    if (!m || m[1].toLowerCase() === 'activity') continue;
    if (m[2]) lists.push(`https://letterboxd.com/${m[1]}/list/${m[2]}/`);
    user ??= m[1];
  }
  return { user, lists };
}

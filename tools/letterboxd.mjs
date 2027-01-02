// Reads Letterboxd's public pages: the member's RSS feed and their lists.
import { decode, field, https, plain } from './feed.mjs';

export function parseActivity(xml) {
  if (!/<rss[\s>]/.test(xml)) throw new Error('not an RSS feed');
  return xml.split(/<item(?:\s[^>]*)?>/).slice(1).map((item) => {
    const title = plain(field(item, 'letterboxd:filmTitle'));
    if (!title) return null; // lists and other posts
    const html = field(item, 'description');
    const spoilers = /may contain spoilers/i.test(html);
    const review = [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => plain(m[1]))
      .filter((p) => p && !/^Watched on \w+ \w+ \d+, \d{4}\.?$/.test(p) && !/may contain spoilers/i.test(p)).join('\n');
    return {
      title,
      year: field(item, 'letterboxd:filmYear'),
      url: https(field(item, 'link')),
      date: field(item, 'letterboxd:watchedDate') || null,
      rating: Number(field(item, 'letterboxd:memberRating')) || null,
      liked: field(item, 'letterboxd:memberLike') === 'Yes',
      rewatch: field(item, 'letterboxd:rewatch') === 'Yes',
      review: spoilers ? '' : review,
      spoilers: spoilers && !!review,
      image: https(decode(html.match(/<img[^>]*?src="([^"]+)"/)?.[1] ?? '')),
    };
  }).filter((f) => f?.url);
}

const SITE = 'https://letterboxd.com';
const slugOf = (url) => url.match(/\/film\/([^/]+)/)?.[1];

/** Lists as the RSS feed gives them: only the first ten films, without ratings. */
export function parseFeedLists(xml) {
  return xml.split(/<item(?:\s[^>]*)?>/).slice(1).map((item) => {
    const url = https(field(item, 'link'));
    if (!url?.includes('/list/')) return null;
    const html = field(item, 'description');
    const films = [...html.matchAll(/<li>\s*<a href="([^"]+)">([\s\S]*?)<\/a>/g)]
      .map(([, href, name]) => ({ title: plain(name), year: '', url: https(href), rating: null }));
    return { url, title: plain(field(item, 'title')), total: films.length + Number(html.match(/plus (\d+) more/)?.[1] ?? 0), films };
  }).filter(Boolean);
}

/** One page of a list, with the owner's ratings. */
export function parseListPage(html) {
  const films = html.split(/<li class="posteritem/).slice(1).map((li) => {
    const attr = (n) => decode(li.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] ?? '');
    const [, title, year] = attr('data-item-name').match(/^(.*?)(?: \((\d{4})\))?$/) ?? [];
    const path = attr('data-item-link');
    if (!title || !path.startsWith('/film/')) return null;
    return { title, year: year ?? '', url: SITE + path, rating: Number(attr('data-owner-rating')) / 2 || null };
  }).filter(Boolean);
  const title = decode(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? '').trim();
  return { title, films, more: /class="next"/.test(html) };
}

export const parsePoster = (html) => https(html.match(/"image":\s*"(https:[^"]*film-poster[^"]*)"/)?.[1]);

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Letterboxd answered ${res.status}`);
  return res.text();
}
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** old: the previous result, used for posters already found and for whatever cannot be read now. */
export async function readLetterboxd({ user, lists }, old, warn) {
  const same = old?.user === user;
  const why = (e) => e.cause?.code ?? e.message;
  const posters = new Map();
  for (const l of old?.lists ?? []) for (const f of l.films) if (f.image) posters.set(slugOf(f.url), f.image);

  let activity = same ? old.activity : [];
  let feedLists = [];
  try {
    const xml = await get(`${SITE}/${user}/rss/`);
    activity = parseActivity(xml);
    feedLists = parseFeedLists(xml);
  } catch (e) { warn(`Could not read the activity of ${user} (${why(e)}), keeping the previous one`); }
  for (const f of activity) if (f.image) posters.set(slugOf(f.url), f.image);

  const result = [];
  for (const url of lists) {
    let list = null;
    try {
      const films = [];
      let title = '';
      for (let n = 1, more = true; more && n <= 5; n++) {
        const page = parseListPage(await get(n === 1 ? url : `${url}page/${n}/`));
        title ||= page.title;
        films.push(...page.films);
        more = page.more;
      }
      if (!films.length) throw new Error('no films found on the page');
      list = { url, title, total: films.length, films };
    } catch (e) {
      list = old?.lists?.find((l) => l.url === url) ?? feedLists.find((l) => l.url === url);
      warn(`Could not read ${url} (${why(e)}), ${list ? 'using an earlier or shorter copy' : 'so its tab only has a link'}`);
    }
    if (list) result.push(list);
  }

  let lookups = 0;
  for (const f of result.flatMap((l) => l.films)) {
    const slug = slugOf(f.url);
    if (!posters.has(slug) && lookups < 120) {
      if (lookups++) await wait(400);
      try { posters.set(slug, parsePoster(await get(f.url))); } catch (e) {
        warn(`Could not get the poster of ${f.title} (${why(e)})`);
        if (/answered (403|429)/.test(e.message)) lookups = Infinity; // asked to stop
      }
    }
    f.image = posters.get(slug) ?? null;
  }
  return { user, activity, lists: result };
}

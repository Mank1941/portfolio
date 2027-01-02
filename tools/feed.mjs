// Turns a Substack RSS feed into a plain list of articles.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  if (name) return NAMED[name] ?? all;
  const code = hex ? parseInt(hex, 16) : Number(dec);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});

export function field(xml, tag) {
  const raw = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1].trim();
  if (!raw) return '';
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return (cdata ? cdata[1] : decode(raw)).trim();
}
export const plain = (html) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
export const https = (url) => (/^https:\/\//i.test(url ?? '') ? url : null);

export function parseFeed(xml) {
  if (!/<rss[\s>]/.test(xml)) throw new Error('not an RSS feed');
  const [head, ...items] = xml.split(/<item(?:\s[^>]*)?>/);
  return {
    name: plain(field(head, 'title')),
    articles: items.map((item) => {
      const date = new Date(field(item, 'pubDate'));
      return {
        title: plain(field(item, 'title')),
        url: https(field(item, 'link')),
        date: Number.isNaN(+date) ? null : date.toISOString().slice(0, 10),
        summary: plain(field(item, 'description')),
        image: https(decode(item.match(/<enclosure\s[^>]*?url="([^"]+)"[^>]*type="image/)?.[1] ?? '')),
      };
    }).filter((a) => a.title && a.url),
  };
}

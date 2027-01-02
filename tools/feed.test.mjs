import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePlaylist, parseSubstack } from '../js/parse.js';
import { parseFeed } from './feed.mjs';

test('rss feed', () => {
  const { name, articles } = parseFeed(`<?xml version="1.0"?><rss version="2.0"><channel><title><![CDATA[My Pub]]></title>
<image><title>x</title></image><item><title><![CDATA[A & B's]]></title><description><![CDATA[<p>Sub&#8217;title</p>]]></description>
<link>https://x.substack.com/p/a</link><pubDate>Fri, 01 Jan 2027 10:00:00 GMT</pubDate>
<enclosure url="https://cdn/i.jpg?a=1&amp;b=2" length="0" type="image/jpeg"/></item>
<item><title>Q &amp; A</title><link>javascript:alert(1)</link></item>
<item><title>Q &amp; A</title><link>https://x.substack.com/p/b</link></item></channel></rss>`);
  assert.equal(name, 'My Pub');
  assert.equal(articles.length, 2);
  assert.deepEqual(articles[0], { title: "A & B's", url: 'https://x.substack.com/p/a', date: '2027-01-01', summary: 'Sub’title', image: 'https://cdn/i.jpg?a=1&b=2' });
  assert.deepEqual([articles[1].title, articles[1].date, articles[1].image], ['Q & A', null, null]);
  assert.throws(() => parseFeed('<html>blocked</html>'));
});

test('substack link', () => {
  assert.equal(parseSubstack('# https://no.substack.com\nhttps://me.substack.com/archive?x=1\n'), 'https://me.substack.com');
  assert.equal(parseSubstack('me.substack.com'), 'https://me.substack.com');
  assert.equal(parseSubstack('# nothing\n'), null);
});

test('playlist link', () => {
  assert.equal(parsePlaylist('# x\nhttps://youtube.com/playlist?list=PLab_c-1&si=zz\n'), 'PLab_c-1');
  assert.equal(parsePlaylist('https://music.youtube.com/watch?v=GhKYabLHRuY&list=RDx'), 'RDx');
  assert.equal(parsePlaylist('https://youtu.be/GhKYabLHRuY'), null);
  assert.equal(parsePlaylist(''), null);
});

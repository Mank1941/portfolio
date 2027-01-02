import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLetterboxd } from '../js/parse.js';
import { parseActivity, parseFeedLists, parseListPage, parsePoster } from './letterboxd.mjs';

test('links', () => {
  assert.deepEqual(parseLetterboxd('# https://letterboxd.com/no/\nhttps://letterboxd.com/activity/you/\nhttps://letterboxd.com/me/\nhttps://letterboxd.com/me/list/a-b/page/2/\n'),
    { user: 'me', lists: ['https://letterboxd.com/me/list/a-b/'] });
  assert.deepEqual(parseLetterboxd(''), { user: null, lists: [] });
});

const item = (extra, html) => `<item><title>x</title><link>https://letterboxd.com/me/film/f/</link>${extra}<description><![CDATA[${html}]]></description></item>`;
const film = '<letterboxd:watchedDate>2026-12-01</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch><letterboxd:filmTitle>Q &amp; A</letterboxd:filmTitle><letterboxd:filmYear>1990</letterboxd:filmYear><letterboxd:memberRating>4.5</letterboxd:memberRating><letterboxd:memberLike>Yes</letterboxd:memberLike>';
test('activity', () => {
  const [a, b, c, ...rest] = parseActivity(`<rss>${item(film, '<p><img src="https://a.ltrbxd.com/p.jpg?v=1"/></p> <p>Watched on Tuesday December 1, 2026.</p>')}${
    item(film, '<p>One</p><p>Two<br/>three</p>')}${item(film, '<p><em>This review may contain spoilers.</em></p><p>He dies</p>')}${item('', '<ul></ul>')}</rss>`);
  assert.deepEqual(a, { title: 'Q & A', year: '1990', url: 'https://letterboxd.com/me/film/f/', date: '2026-12-01', rating: 4.5, liked: true, rewatch: false, review: '', spoilers: false, image: 'https://a.ltrbxd.com/p.jpg?v=1' });
  assert.equal(b.review, 'One\nTwo three');
  assert.equal(c.review, '');
  assert.equal(c.spoilers, true);
  assert.equal(rest.length, 0);
});

test('lists', () => {
  const [l] = parseFeedLists('<rss><item><title>A &amp; B</title><link>https://letterboxd.com/me/list/ab/</link><description><![CDATA[<ul> <li> <a href="https://letterboxd.com/film/x/">X&#039;s</a> </li></ul><p>...plus 8 more.</p>]]></description></item></rss>');
  assert.equal(l.title, 'A & B');
  assert.equal(l.total, 9);
  assert.equal(l.films[0].title, "X's");
  const page = parseListPage('<meta property="og:title" content="My list"><ul><li class="posteritem" data-owner-rating="9"><div data-item-name="One (Two) (2026)" data-item-link="/film/one/"></div></li><li class="posteritem" data-owner-rating="0"><div data-item-name="Q &amp; A" data-item-link="/film/q/"></div></li></ul>');
  assert.deepEqual(page, { title: 'My list', more: false, films: [
    { title: 'One (Two)', year: '2026', url: 'https://letterboxd.com/film/one/', rating: 4.5 },
    { title: 'Q & A', year: '', url: 'https://letterboxd.com/film/q/', rating: null }] });
  assert.equal(parsePoster('{"image":"https://a.ltrbxd.com/resized/film-poster/1/x.jpg?v=1","a":1}'), 'https://a.ltrbxd.com/resized/film-poster/1/x.jpg?v=1');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEntries, parseInstagram, youtubeId } from '../js/parse.js';

test('fields, lists, paragraphs, comments, repeated links', () => {
  const { entries: [a, b], warnings } = parseEntries(
    '\uFEFF# note\r\n=== One\r\nType: Film\r\nlink: A | http://a\r\nlink: B | http://b\r\nsynopsis:\r\nfirst\r\nline\r\n\r\nsecond: Part\r\n# hid\r\nroles:\r\n- X\r\n- Y\r\n\r\n=== Two\r\nhidden: Yes\r\n');
  assert.equal(a.type, 'Film');
  assert.deepEqual(a.links.map((l) => l.label), ['A', 'B']);
  assert.deepEqual(a.synopsis, ['first line', 'second: Part']);
  assert.deepEqual(a.roles, ['X', 'Y']);
  assert.equal(a.hidden, false);
  assert.equal(b.hidden, true);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].line, 10);
});

test('typos are reported with their line', () => {
  const { entries, warnings } = parseEntries('=== One\ntpye: Film\nlink: nope\n');
  assert.equal(entries.length, 1);
  assert.deepEqual(warnings.map((w) => w.line), [2, 3]);
});

test('youtube ids', () => {
  for (const u of ['https://youtu.be/GhKYabLHRuY?si=x', 'https://www.youtube.com/watch?v=GhKYabLHRuY&t=8s',
    'https://www.youtube.com/watch?t=8&v=GhKYabLHRuY', 'https://youtube.com/shorts/GhKYabLHRuY']) assert.equal(youtubeId(u), 'GhKYabLHRuY');
  assert.equal(youtubeId('https://vimeo.com/1'), null);
});

test('instagram', () => {
  assert.deepEqual(parseInstagram('# https://www.instagram.com/no/\n'), { user: null, posts: [] });
  assert.deepEqual(parseInstagram('https://www.instagram.com/a.b_c/?hl=en\nhttps://www.instagram.com/a.b_c/reel/XY-1/?x\n'),
    { user: 'a.b_c', posts: ['https://www.instagram.com/reel/XY-1/'] });
  assert.equal(parseInstagram('@me').user, 'me');
});

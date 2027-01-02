import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromFileName } from './music.mjs';

test('artist and title from file names', () => {
  assert.deepEqual(fromFileName('01 Artist - Song.mp3'), { artist: 'Artist', title: 'Song' });
  assert.deepEqual(fromFileName('2. A - B - C.mp3'), { artist: 'A', title: 'B - C' });
  assert.deepEqual(fromFileName('10 - Song_Name.wav'), { artist: '', title: 'Song Name' });
  assert.deepEqual(fromFileName('99 Problems.mp3'), { artist: '', title: '99 Problems' });
  assert.deepEqual(fromFileName('Re-Edit v1.2.mp3'), { artist: '', title: 'Re-Edit v1.2' });
});

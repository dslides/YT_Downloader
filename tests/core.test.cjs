'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeYouTubeUrl, validateDirectory, buildDownloadArgs, FrameDecoder, encodeFrame } = require('../host/core.cjs');
const { checksumFor, officialAsset, safeArchiveEntries } = require('../tools/prepare-tools.cjs');
const config = { toolsDirectory: 'C:\\Tools', nodePath: 'C:\\Program Files\\nodejs\\node.exe', outputDirectory: 'C:\\Users\\editor\\Videos\\Clips' };

test('one video is canonicalized without playlist, tracking, or timing parameters', () => {
  for (const url of ['https://www.youtube.com/watch?v=2ADm3ELboDI&list=PLanything&t=10', 'https://youtu.be/2ADm3ELboDI?si=tracking', 'https://www.youtube.com/shorts/2ADm3ELboDI', 'https://m.youtube.com/live/2ADm3ELboDI']) {
    assert.equal(normalizeYouTubeUrl(url), 'https://www.youtube.com/watch?v=2ADm3ELboDI');
  }
});
test('non-YouTube links, credentials, local targets, and command strings are rejected', () => {
  for (const url of ['http://youtube.com/watch?v=2ADm3ELboDI', 'https://youtube.com.evil.test/watch?v=2ADm3ELboDI', 'https://user:pass@youtube.com/watch?v=2ADm3ELboDI', 'https://youtube.com:123/watch?v=2ADm3ELboDI', 'file:///C:/Windows/win.ini', 'https://127.0.0.1/watch?v=2ADm3ELboDI', '--exec calc', 'https://www.youtube.com/playlist?list=PLanything', 'https://youtube.com/watch?v=invalid']) assert.throws(() => normalizeYouTubeUrl(url));
});
test('output paths accept a local folder and reject UNC, relative, streams and reserved names', () => {
  assert.equal(validateDirectory('C:/Users/editor/My Clips'), 'C:\\Users\\editor\\My Clips');
  for (const directory of ['\\\\server\\share', '..\\Downloads', 'C:\\', 'C:\\Clips\\CON', 'C:\\Clips\\bad.', 'C:\\Clips\\bad:name', 'C:\\Clips\nnext', 'C:\\Clips\\bad|name']) assert.throws(() => validateDirectory(directory));
});
test('arguments keep folder punctuation literal and include separate audio, MP4, runtime and no-overwrite', () => {
  const built = buildDownloadArgs({ url: 'https://youtu.be/2ADm3ELboDI', quality: '1080', outputDirectory: 'C:\\Users\\editor\\Clips & music' }, config);
  assert.equal(built.args[built.args.indexOf('-P') + 1], 'C:\\Users\\editor\\Clips & music');
  assert.match(built.args[built.args.indexOf('-f') + 1], /avc1/);
  assert.ok(built.args.includes('--no-overwrites'));
  assert.ok(built.args.includes('node:' + config.nodePath));
  assert.deepEqual(built.args.slice(-2), ['--', 'https://www.youtube.com/watch?v=2ADm3ELboDI']);
  assert.throws(() => buildDownloadArgs({ url: built.url, quality: '--exec' }, config));
});
test('audio requests use FFmpeg extraction rather than a mislabeled video', () => {
  const { args } = buildDownloadArgs({ url: 'https://youtu.be/2ADm3ELboDI', quality: 'audio' }, config);
  assert.ok(args.includes('-x'));
  assert.equal(args[args.indexOf('--audio-format') + 1], 'mp3');
});
test('binary native messaging handles split frames, Unicode and combined messages', () => {
  const decoder = new FrameDecoder(); const messages = [];
  decoder.on('message', message => messages.push(message));
  const buffer = Buffer.concat([encodeFrame({ action: 'hello', title: 'Suárez 🏁' }), encodeFrame({ action: 'cancel' })]);
  for (const byte of buffer) decoder.push(Buffer.from([byte]));
  assert.deepEqual(messages, [{ action: 'hello', title: 'Suárez 🏁' }, { action: 'cancel' }]);
  const bad = Buffer.alloc(4); bad.writeUInt32LE(1000000);
  assert.throws(() => new FrameDecoder().push(bad), /size/);
});
test('setup checks the exact upstream asset, checksum name and archive paths', () => {
  const hash = 'a'.repeat(64);
  assert.equal(checksumFor(hash + '  yt-dlp.exe\r\n', 'yt-dlp.exe'), hash);
  assert.throws(() => checksumFor(hash + '  wrong.exe', 'yt-dlp.exe'));
  assert.throws(() => officialAsset({ assets: [{ name: 'yt-dlp.exe', browser_download_url: 'https://evil.test/yt-dlp.exe' }] }, 'yt-dlp/yt-dlp', 'yt-dlp.exe'));
  assert.deepEqual(safeArchiveEntries('build/bin/ffmpeg.exe\nbuild/bin/ffprobe.exe\n'), ['build/bin/ffmpeg.exe', 'build/bin/ffprobe.exe']);
  assert.throws(() => safeArchiveEntries('../outside.exe\n'));
  assert.throws(() => safeArchiveEntries('C:/outside.exe\n'));
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { configure, extensionId } = require('../tools/configure.cjs');
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
test('a friend gets their own paths, the bundled runtime, and only this extension origin', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-installer-test-'));
  t.after(() => {
    const safe = path.resolve(directory);
    if (path.dirname(safe) !== path.resolve(os.tmpdir()) || !path.basename(safe).startsWith('yt-installer-test-')) throw new Error('Unexpected temporary directory.');
    fs.rmSync(safe, { recursive: true, force: true });
  });
  const installed = path.join(directory, 'Application with spaces');
  fs.mkdirSync(path.join(installed, 'extension'), { recursive: true });
  fs.writeFileSync(path.join(installed, 'extension', 'manifest.json'), JSON.stringify(manifest));
  const result = configure(installed, { home: 'C:\\Users\\Friend & Family' });
  assert.equal(result.config.outputDirectory, 'C:\\Users\\Friend & Family\\Videos\\YT Downloader');
  assert.equal(result.config.nodePath, path.join(installed, 'runtime', 'node.exe'));
  assert.deepEqual(result.nativeManifest.allowed_origins, ['chrome-extension://' + extensionId(manifest.key) + '/']);
  const launcher = fs.readFileSync(path.join(installed, 'host', 'launch.cmd'), 'ascii');
  assert.ok(launcher.includes('%~dp0..\\runtime\\node.exe'));
  assert.ok(!launcher.includes(directory));
  const guide = fs.readFileSync(path.join(installed, 'Chrome-setup.html'), 'utf8');
  assert.ok(guide.includes('Friend &amp; Family'));
  assert.ok(guide.includes('Load unpacked'));
  assert.ok(!guide.includes('Editautomation'));
});
test('extension identity is stable and invalid installation paths are rejected', () => {
  assert.equal(extensionId(manifest.key), fs.readFileSync(path.join(__dirname, '..', 'EXTENSION_ID.txt'), 'utf8').trim());
  assert.throws(() => configure('\\\\server\\shared-app'));
});

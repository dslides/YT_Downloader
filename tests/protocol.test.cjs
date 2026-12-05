'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { FrameDecoder, encodeFrame } = require('../host/core.cjs');

function prepare(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-native-test-'));
  t.after(() => {
    const safe = path.resolve(directory);
    if (path.dirname(safe) !== path.resolve(os.tmpdir()) || !path.basename(safe).startsWith('ea-native-test-')) throw new Error('Unexpected temporary directory.');
    fs.rmSync(safe, { recursive: true, force: true });
  });
  for (const name of ['core.cjs', 'host.cjs']) fs.copyFileSync(path.join(__dirname, '..', 'host', name), path.join(directory, name));
  const origin = 'chrome-extension://' + 'a'.repeat(32) + '/';
  fs.writeFileSync(path.join(directory, 'config.json'), JSON.stringify({ allowedOrigin: origin, toolsDirectory: path.join(directory, 'missing-tools'), nodePath: process.execPath, outputDirectory: 'C:\\Clips' }));
  return { directory, origin };
}
test('real host process accepts framed stdin and writes only framed stdout', async t => {
  const { directory, origin } = prepare(t);
  const child = spawn(process.execPath, [path.join(directory, 'host.cjs'), origin], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const messages = []; const decoder = new FrameDecoder(); decoder.on('message', message => messages.push(message));
  child.stdout.on('data', chunk => decoder.push(chunk));
  child.stdin.end(encodeFrame({ action: 'hello' }));
  const [code] = await once(child, 'close');
  assert.equal(code, 0); assert.equal(messages.length, 1);
  assert.equal(messages[0].type, 'health'); assert.equal(messages[0].ready, false);
});
test('real host process rejects an unregistered extension before processing input', async t => {
  const { directory } = prepare(t);
  const child = spawn(process.execPath, [path.join(directory, 'host.cjs'), 'chrome-extension://' + 'b'.repeat(32) + '/'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  let output = ''; let error = ''; child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { error += chunk; });
  child.stdin.end();
  const [code] = await once(child, 'close');
  assert.equal(code, 1); assert.equal(output, ''); assert.match(error, /registered Chrome extension/);
});

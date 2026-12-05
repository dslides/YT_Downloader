'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const { EventEmitter, once } = require('node:events');
const path = require('node:path');
const { createHost } = require('../host/host.cjs');
const { FrameDecoder, encodeFrame } = require('../host/core.cjs');
const config = { outputDirectory: 'C:\\Users\\editor\\Videos\\Clips', nodePath: process.execPath, toolsDirectory: 'C:\\Tools' };

function harness(options = {}) {
  const input = new PassThrough(); const output = new PassThrough(); const messages = [];
  const decoded = new FrameDecoder(); decoded.on('message', message => messages.push(message));
  output.on('data', chunk => decoded.push(chunk));
  let child;
  const calls = [];
  const host = createHost({ config, input, output,
    fileSystem: { existsSync: () => options.exists !== false, mkdirSync: () => {} },
    spawnProcess: (file, args, opts) => {
      calls.push({ file, args, opts });
      const process = new EventEmitter(); process.stdout = new PassThrough(); process.stderr = new PassThrough();
      process.pid = 12345; process.kill = () => process.emit('close', null);
      if (file.endsWith('yt-dlp.exe')) child = process;
      else queueMicrotask(() => { process.emit('exit', 0); child?.emit('close', null); });
      return process;
    }
  });
  return { input, messages, host, calls, get child() { return child; }, send: message => input.write(encodeFrame(message)) };
}
const video = { action: 'download', url: 'https://youtu.be/2ADm3ELboDI', quality: '1080' };
test('successful download requires a verified file and emits progress before completion', async () => {
  const h = harness(); h.send(video);
  h.child.stdout.write('EA_PROGRESS:{"status":"downloading","downloaded_bytes":40,"total_bytes":100}\n');
  assert.equal(h.host.getState().progress, 40);
  const file = path.join(config.outputDirectory, 'finish [2ADm3ELboDI].mp4');
  h.child.stdout.write('EA_FILE:' + JSON.stringify(file) + '\n');
  h.child.emit('close', 0);
  assert.equal(h.host.getState().phase, 'done');
  assert.equal(h.host.getState().progress, 100);
  assert.equal(h.host.getState().file, path.resolve(file));
  assert.equal(h.calls[0].opts.shell, false);
  assert.equal(h.calls[0].opts.windowsHide, true);
});
test('a false successful exit without a saved file is an error', () => {
  const h = harness(); h.send(video); h.child.emit('close', 0);
  assert.equal(h.host.getState().phase, 'error');
  assert.match(h.host.getState().message, /could not be verified/);
});
test('upstream errors are visible and do not claim completion', () => {
  const h = harness(); h.send(video);
  h.child.stderr.write('ERROR: Video is unavailable\n'); h.child.emit('close', 1);
  assert.equal(h.host.getState().phase, 'error');
  assert.match(h.host.getState().message, /unavailable/);
});
test('duplicate download commands do not replace the running job', () => {
  const h = harness(); h.send(video); h.send(video);
  assert.equal(h.calls.length, 1);
  assert.equal(h.host.getState().phase, 'starting');
  assert.equal(h.messages.at(-1).type, 'error');
});
test('cancel kills just the job and never reports success', async () => {
  const h = harness(); h.send(video); h.send({ action: 'cancel' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.host.getState().phase, 'cancelled');
  if (process.platform === 'win32') assert.deepEqual(h.calls[1].args, ['/PID', '12345', '/T', '/F']);
});
test('missing tools block download before spawning a process', () => {
  const h = harness({ exists: false }); h.send(video);
  assert.equal(h.calls.length, 0); assert.equal(h.host.getState().phase, 'error');
});

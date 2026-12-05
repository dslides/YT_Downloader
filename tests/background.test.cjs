'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness() {
  const nativeListeners = []; const disconnectListeners = []; const sent = []; const saved = {};
  let listener; let connections = 0;
  const port = { postMessage: message => sent.push(message), onMessage: { addListener: fn => nativeListeners.push(fn) }, onDisconnect: { addListener: fn => disconnectListeners.push(fn) } };
  const chrome = { runtime: { id: 'our-extension', lastError: null,
    connectNative: () => { connections++; return port; }, onMessage: { addListener: fn => { listener = fn; } } },
    storage: { session: { set: async values => Object.assign(saved, values), get: async key => ({ [key]: saved[key] }) } },
    action: { setBadgeBackgroundColor: async () => {}, setBadgeText: async () => {} } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'extension', 'background.js'), 'utf8'), { chrome });
  return { sent, saved, connections: () => connections,
    send: message => new Promise(resolve => listener(message, { id: 'our-extension' }, resolve)),
    native: async message => { for (const fn of nativeListeners) fn(message); await new Promise(resolve => setImmediate(resolve)); },
    disconnect: async () => { chrome.runtime.lastError = { message: 'host not found' }; for (const fn of disconnectListeners) fn(); await new Promise(resolve => setImmediate(resolve)); } };
}
test('reopening the popup shares one host connection and the active job', async () => {
  const h = harness(); await h.send({ action: 'status' });
  await h.native({ type: 'health', ready: true, outputDirectory: 'C:\\Clips', message: 'Ready.' });
  assert.equal((await h.send({ action: 'download', url: 'https://youtu.be/2ADm3ELboDI', quality: '1080', outputDirectory: 'C:\\Clips' })).ok, true);
  await h.native({ type: 'state', state: { phase: 'downloading', ready: true, progress: 42 } });
  const reopened = await h.send({ action: 'status' });
  assert.equal(reopened.state.progress, 42); assert.equal(h.connections(), 1);
  const duplicate = await h.send({ action: 'download' });
  assert.equal(duplicate.ok, false); assert.match(duplicate.error, /already running/);
  assert.equal(h.sent.filter(message => message.action === 'download').length, 1);
  await h.native({ type: 'state', state: { phase: 'done', progress: 100, file: 'C:\\Clips\\finish.mp4', ready: true } });
  assert.equal((await h.send({ action: 'status' })).state.file, 'C:\\Clips\\finish.mp4');
});
test('native helper disconnect gives an actionable setup error', async () => {
  const h = harness(); await h.send({ action: 'status' }); await h.disconnect();
  assert.equal(h.saved.downloadState.ready, false);
  assert.match(h.saved.downloadState.message, /installer/);
});

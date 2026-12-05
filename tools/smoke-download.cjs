'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { FrameDecoder, encodeFrame } = require('../host/core.cjs');
const arg = name => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const app = arg('--app');
const directory = arg('--output');
if (!app || !directory || !path.isAbsolute(app) || !path.isAbsolute(directory)) throw new Error('Supply absolute --app and --output paths.');
const config = JSON.parse(fs.readFileSync(path.join(app, 'host', 'config.json'), 'utf8'));
const child = spawn(config.nodePath, [path.join(app, 'host', 'host.cjs'), config.allowedOrigin], {
  windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
  env: { ...process.env, PATH: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32') }
});
const decoder = new FrameDecoder();
let terminal = false;
let previous = '';
const timer = setTimeout(() => { console.error('Smoke download timed out.'); child.stdin.end(); process.exitCode = 1; }, 180000);
decoder.on('message', message => {
  if (message.type !== 'state') return;
  const state = message.state;
  const key = state.phase + ':' + Math.floor((state.progress || 0) / 25);
  if (key !== previous) { console.log(state.phase + ' ' + Math.floor(state.progress || 0) + '%'); previous = key; }
  if (!['done', 'error', 'cancelled'].includes(state.phase)) return;
  terminal = true; clearTimeout(timer); child.stdin.end();
  if (state.phase !== 'done') { console.error(state.message); process.exitCode = 1; return; }
  const probe = spawnSync(path.join(config.toolsDirectory, 'ffprobe.exe'), ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,codec_type,width,height', '-of', 'json', state.file], { windowsHide: true, encoding: 'utf8', shell: false });
  if (probe.status !== 0) { console.error(probe.stderr); process.exitCode = 1; return; }
  const metadata = JSON.parse(probe.stdout);
  if (!metadata.streams.some(stream => stream.codec_type === 'video') || !metadata.streams.some(stream => stream.codec_type === 'audio')) { console.error('Expected both video and audio.'); process.exitCode = 1; return; }
  console.log(JSON.stringify({ passed: true, runtime: config.nodePath, file: state.file, metadata }, null, 2));
});
child.stdout.on('data', chunk => decoder.push(chunk));
child.stderr.on('data', chunk => process.stderr.write(chunk));
child.on('error', error => { clearTimeout(timer); console.error(error.message); process.exitCode = 1; });
child.on('close', code => { clearTimeout(timer); if (!terminal) process.exitCode = code || 1; });
child.stdin.write(encodeFrame({ action: 'download', url: arg('--url') || 'https://www.youtube.com/watch?v=2ADm3ELboDI', quality: '1080', outputDirectory: directory }));

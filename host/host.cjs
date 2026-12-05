'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { FrameDecoder, encodeFrame, buildDownloadArgs, validateDirectory } = require('./core.cjs');

function createHost({ config, input, output, spawnProcess = spawn, fileSystem = fs }) {
  let job = null;
  let state = { phase: 'idle', ready: false, message: 'Ready.', outputDirectory: config.outputDirectory, progress: 0 };
  const send = message => output.write(encodeFrame(message));
  const update = patch => { state = { ...state, commandError: '', ...patch }; send({ type: 'state', state }); };
  const health = () => {
    const missing = ['yt-dlp.exe', 'ffmpeg.exe', 'ffprobe.exe'].filter(name => !fileSystem.existsSync(path.join(config.toolsDirectory, name)));
    const ready = missing.length === 0;
    state.ready = ready;
    send({ type: 'health', ready, outputDirectory: config.outputDirectory,
      message: ready ? 'Ready. Open a YouTube video and download it here.' : 'Run the YT Downloader installer to install the local helper tools. Missing: ' + missing.join(', ') });
    return ready;
  };
  function killJob() {
    if (!job || job.cancelled) return;
    const current = job;
    current.cancelled = true;
    update({ phase: 'cancelling', message: 'Stopping the download…' });
    if (process.platform === 'win32' && current.child.pid) {
      // Kill only this download's process tree, including an active FFmpeg merge.
      const killer = spawnProcess(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
        ['/PID', String(current.child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore', shell: false });
      killer.on('error', () => { try { current.child.kill(); } catch {} });
      killer.on('exit', code => { if (code) { try { current.child.kill(); } catch {} } });
    } else current.child.kill();
  }
  function download(request) {
    if (job) throw new Error('A download is already running.');
    const prepared = buildDownloadArgs(request, config);
    if (!health()) throw new Error('The local tools are not installed. Run the YT Downloader installer.');
    fileSystem.mkdirSync(prepared.directory, { recursive: true });
    update({ phase: 'starting', progress: 0, file: '', outputDirectory: prepared.directory, message: 'Reading video details…' });
    const child = spawnProcess(path.join(config.toolsDirectory, 'yt-dlp.exe'), prepared.args,
      { windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    const current = { child, cancelled: false, file: '', errors: [] };
    job = current;
    function line(text) {
      if (text.startsWith('EA_PROGRESS:')) {
        try {
          const progress = JSON.parse(text.slice(12));
          const total = Number(progress.total_bytes || progress.total_bytes_estimate);
          const percent = total > 0 ? Number(progress.downloaded_bytes || 0) / total * 100 : 0;
          const finished = progress.status === 'finished';
          if (!current.cancelled) update({ phase: finished ? 'processing' : 'downloading',
            progress: Math.max(0, Math.min(99, percent)), message: finished ? 'Download received. Combining video and audio…' :
              'Downloading ' + (prepared.quality === 'audio' ? 'audio' : 'video / audio') +
              (Number(progress.eta) > 0 ? ' · about ' + Math.ceil(Number(progress.eta)) + ' seconds remaining' : '') });
        } catch {} // Human-readable warnings are handled separately.
      } else if (text.startsWith('EA_PROCESS:')) {
        if (!current.cancelled) update({ phase: 'processing', message: 'Preparing the final file…' });
      } else if (text.startsWith('EA_FILE:')) {
        try { current.file = JSON.parse(text.slice(8)); } catch {}
      } else if (text.trim()) {
        current.errors.push(text.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 1500));
        if (current.errors.length > 8) current.errors.shift();
      }
    }
    readline.createInterface({ input: child.stdout }).on('line', line);
    readline.createInterface({ input: child.stderr }).on('line', line);
    child.once('error', error => {
      if (job === current) job = null;
      update({ phase: 'error', message: 'Could not start yt-dlp: ' + error.message });
    });
    child.once('close', code => {
      if (job === current) job = null;
      if (current.cancelled) return update({ phase: 'cancelled', progress: 0, message: 'Download stopped. Partial files may remain in the save folder.' });
      if (code !== 0) return update({ phase: 'error', message: current.errors.join('\n') || 'yt-dlp stopped with exit code ' + code + '.' });
      const file = typeof current.file === 'string' ? path.resolve(current.file) : '';
      const relative = file && path.relative(path.resolve(prepared.directory), file);
      if (!file || !relative || relative.startsWith('..') || path.isAbsolute(relative) || !fileSystem.existsSync(file)) {
        return update({ phase: 'error', message: 'yt-dlp finished, but the saved file could not be verified. Check the save folder.' });
      }
      update({ phase: 'done', progress: 100, file, message: 'Saved. Import this file into CapCut.' });
    });
  }
  const decoder = new FrameDecoder();
  decoder.on('message', message => {
    try {
      if (message.action === 'hello') health();
      else if (message.action === 'download') download(message);
      else if (message.action === 'cancel') killJob();
      else if (message.action === 'openFolder') {
        const directory = validateDirectory(message.outputDirectory || state.outputDirectory || config.outputDirectory);
        fileSystem.mkdirSync(directory, { recursive: true });
        const explorer = spawnProcess(path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'),
          [directory], { windowsHide: true, shell: false, stdio: 'ignore' });
        explorer.on('error', error => send({ type: 'error', message: 'Could not open the folder: ' + error.message }));
      } else throw new Error('Unknown helper action.');
    } catch (error) {
      if (job) send({ type: 'error', message: error.message });
      else update({ phase: 'error', message: error.message });
    }
  });
  input.on('data', chunk => {
    try { decoder.push(chunk); }
    catch (error) { send({ type: 'error', message: error.message }); killJob(); input.destroy(); }
  });
  input.on('end', killJob);
  return { getState: () => state };
}

if (require.main === module) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8').replace(/^\uFEFF/, ''));
    if (!/^chrome-extension:\/\/[a-p]{32}\/$/.test(config.allowedOrigin) || process.argv[2] !== config.allowedOrigin) {
      throw new Error('This helper must be launched by its registered Chrome extension.');
    }
    createHost({ config, input: process.stdin, output: process.stdout });
  } catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}
module.exports = { createHost };

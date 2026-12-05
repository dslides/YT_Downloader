'use strict';
const path = require('node:path');
const { EventEmitter } = require('node:events');

function normalizeYouTubeUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Paste a YouTube video link.');
  let url;
  try { url = new URL(value); } catch { throw new Error('Paste a valid YouTube video link.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Use a normal HTTPS YouTube link.');
  let id;
  if (url.hostname === 'youtu.be') id = url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1];
  else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/)?.[1];
  }
  if (!id || !/^[\w-]{11}$/.test(id)) throw new Error('Open a single YouTube video or Short; playlists are not supported.');
  return 'https://www.youtube.com/watch?v=' + id;
}

function validateDirectory(value) {
  if (typeof value !== 'string' || value.length > 220 || !/^[A-Za-z]:[\\/]/.test(value) || /[<>"|?*\x00-\x1f]/.test(value) || value.slice(2).includes(':')) {
    throw new Error('Choose a full local folder path, for example C:\\Users\\you\\Videos\\Clips.');
  }
  const result = path.win32.normalize(value);
  if (result.length <= 3 || result.split(/[\\/]/).slice(1).some(part => /[. ]$/.test(part) || /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(part))) {
    throw new Error('Choose a normal local folder, rather than a drive root or reserved folder name.');
  }
  return result;
}

function buildDownloadArgs(request, config) {
  const url = normalizeYouTubeUrl(request.url);
  const quality = String(request.quality || '1080');
  if (!['720', '1080', '2160', 'audio'].includes(quality)) throw new Error('Choose one of the listed quality options.');
  const directory = validateDirectory(request.outputDirectory || config.outputDirectory);
  const args = ['--ignore-config', '--no-playlist', '--no-overwrites', '--windows-filenames', '--restrict-filenames',
    '--newline', '--progress', '--progress-delta', '0.5', '--no-simulate', '--color', 'no_color',
    '--ffmpeg-location', config.toolsDirectory, '--js-runtimes', 'node:' + config.nodePath,
    '--progress-template', 'download:EA_PROGRESS:%(progress)j',
    '--progress-template', 'postprocess:EA_PROCESS:%(progress.status)s',
    '--print', 'after_move:EA_FILE:%(filepath)j', '-P', directory,
    '-o', '%(title).120B [%(id)s].%(ext)s'];
  if (quality === 'audio') args.push('-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0');
  else args.push('-f', 'bv[height<=' + quality + '][vcodec^=avc1]+ba[ext=m4a]/b[height<=' + quality + '][ext=mp4]/bv[height<=' + quality + ']+ba/b[height<=' + quality + ']', '--merge-output-format', 'mp4', '--remux-video', 'mp4');
  args.push('--', url);
  return { args, directory, url, quality };
}

class FrameDecoder extends EventEmitter {
  constructor() { super(); this.buffer = Buffer.alloc(0); }
  push(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 4) {
      const size = this.buffer.readUInt32LE(0);
      if (size < 2 || size > 65536) throw new Error('Invalid native message size.');
      if (this.buffer.length < size + 4) return;
      const message = JSON.parse(this.buffer.subarray(4, size + 4).toString('utf8'));
      this.buffer = this.buffer.subarray(size + 4);
      if (!message || Array.isArray(message) || typeof message !== 'object') throw new Error('Invalid native message.');
      this.emit('message', message);
    }
  }
}
function encodeFrame(message) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  if (body.length > 1024 * 1024) throw new Error('Outgoing message too large.');
  const length = Buffer.alloc(4); length.writeUInt32LE(body.length);
  return Buffer.concat([length, body]);
}
module.exports = { normalizeYouTubeUrl, validateDirectory, buildDownloadArgs, FrameDecoder, encodeFrame };

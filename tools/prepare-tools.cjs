'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { spawnSync } = require('node:child_process');

function run(executable, args) {
  const result = spawnSync(executable, args, { encoding: 'utf8', windowsHide: true, shell: false, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr || executable + ' failed.');
  return result.stdout;
}
async function release(repository, rolling = false) {
  const response = await fetch('https://api.github.com/repos/' + repository + '/releases/' + (rolling ? 'tags/latest' : 'latest'), {
    headers: { 'User-Agent': 'YTDownloader/0.2.0', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('GitHub release lookup failed (' + response.status + '). Try setup again later.');
  return response.json();
}
function officialAsset(metadata, repository, name) {
  const asset = metadata.assets?.find(item => item.name === name);
  if (!asset?.browser_download_url?.startsWith('https://github.com/' + repository + '/releases/download/')) throw new Error('Could not find the expected official release asset: ' + name);
  return asset;
}
function digestFile(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
async function download(asset, destination, requireDigest = false) {
  if (requireDigest && !/^sha256:[a-f0-9]{64}$/i.test(asset.digest || '')) throw new Error('No upstream checksum for ' + asset.name + '; setup stopped.');
  console.log('Downloading ' + asset.name + ' ...');
  const response = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(600000) });
  if (!response.ok || !response.body) throw new Error('Download failed (' + response.status + '): ' + asset.name);
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(destination));
  if (/^sha256:[a-f0-9]{64}$/i.test(asset.digest || '') && digestFile(destination) !== asset.digest.slice(7).toLowerCase()) throw new Error('Checksum verification failed: ' + asset.name);
}
function checksumFor(text, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = text.match(new RegExp('^([a-fA-F0-9]{64})\\s+\\*?' + escaped + '\\r?$', 'm'));
  if (!match) throw new Error('No official checksum found for ' + name);
  return match[1].toLowerCase();
}
function safeArchiveEntries(listing) {
  const entries = listing.split(/\r?\n/).filter(Boolean);
  if (entries.some(name => /^(?:[\\/]|[a-z]:)/i.test(name) || name.split(/[\\/]/).includes('..') || name.includes('\0'))) throw new Error('The upstream archive contains an unsafe path.');
  return entries;
}
async function prepareTools(destination, refresh = false) {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('64-bit Windows is required.');
  fs.mkdirSync(destination, { recursive: true });
  if (refresh || !fs.existsSync(path.join(destination, 'yt-dlp.exe'))) {
    const metadata = await release('yt-dlp/yt-dlp');
    const pending = path.join(destination, 'yt-dlp.pending.exe');
    const sums = path.join(destination, 'SHA2-256SUMS');
    await download(officialAsset(metadata, 'yt-dlp/yt-dlp', 'yt-dlp.exe'), pending);
    await download(officialAsset(metadata, 'yt-dlp/yt-dlp', 'SHA2-256SUMS'), sums);
    if (digestFile(pending) !== checksumFor(fs.readFileSync(sums, 'utf8'), 'yt-dlp.exe')) throw new Error('yt-dlp checksum verification failed.');
    fs.copyFileSync(pending, path.join(destination, 'yt-dlp.exe'));
  }
  if (refresh || ['ffmpeg.exe', 'ffprobe.exe'].some(name => !fs.existsSync(path.join(destination, name)))) {
    const asset = officialAsset(await release('yt-dlp/FFmpeg-Builds', true), 'yt-dlp/FFmpeg-Builds', 'ffmpeg-master-latest-win64-gpl.zip');
    const archive = path.join(destination, 'ffmpeg-download.zip');
    await download(asset, archive, true);
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    const entries = safeArchiveEntries(run(tar, ['-tf', archive]));
    const selected = ['ffmpeg.exe', 'ffprobe.exe'].map(name => {
      const matches = entries.filter(entry => entry.endsWith('/bin/' + name));
      if (matches.length !== 1) throw new Error('Expected exactly one ' + name + ' in the FFmpeg archive.');
      return matches[0];
    });
    const staging = fs.mkdtempSync(path.join(destination, 'ffmpeg-'));
    run(tar, ['-xf', archive, '-C', staging, ...selected]);
    for (const entry of selected) fs.copyFileSync(path.join(staging, entry), path.join(destination, path.basename(entry)));
  }
  for (const name of ['yt-dlp.exe', 'ffmpeg.exe', 'ffprobe.exe']) console.log(run(path.join(destination, name), [name === 'yt-dlp.exe' ? '--version' : '-version']).split(/\r?\n/)[0]);
}
if (require.main === module) {
  const flag = process.argv.indexOf('--destination');
  const logFlag = process.argv.indexOf('--log-file');
  const logFile = logFlag >= 0 ? process.argv[logFlag + 1] : null;
  if (logFile) {
    const original = console.log;
    console.log = (...items) => { fs.appendFileSync(logFile, items.join(' ') + '\n'); original(...items); };
  }
  Promise.resolve().then(() => {
    if (flag < 0 || !process.argv[flag + 1] || !path.isAbsolute(process.argv[flag + 1])) throw new Error('--destination requires an absolute folder path.');
    return prepareTools(path.resolve(process.argv[flag + 1]), process.argv.includes('--refresh-tools'));
  }).catch(error => { console.log('Setup failed: ' + error.message + (error.cause?.code ? ' (' + error.cause.code + ')' : '')); process.exitCode = 1; });
}
module.exports = { prepareTools, officialAsset, checksumFor, safeArchiveEntries, download, digestFile, run };

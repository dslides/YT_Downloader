'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { validateDirectory } = require('../host/core.cjs');

function extensionId(key) {
  if (typeof key !== 'string' || key.length < 100) throw new Error('Missing extension public key.');
  return crypto.createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex').slice(0, 32)
    .replace(/[0-9a-f]/g, character => String.fromCharCode(97 + parseInt(character, 16)));
}
function htmlEscape(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function configure(installed, options = {}) {
  installed = validateDirectory(installed);
  const home = options.home || os.homedir();
  const outputDirectory = validateDirectory(options.outputDirectory || path.join(home, 'Videos', 'YT Downloader'));
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'extension', 'manifest.json'), 'utf8'));
  const id = extensionId(manifest.key);
  const hostDirectory = path.join(installed, 'host');
  fs.mkdirSync(hostDirectory, { recursive: true });
  const config = { allowedOrigin: 'chrome-extension://' + id + '/', toolsDirectory: path.join(installed, 'tools'), nodePath: path.join(installed, 'runtime', 'node.exe'), outputDirectory };
  fs.writeFileSync(path.join(hostDirectory, 'config.json'), JSON.stringify(config, null, 2));
  // ASCII launcher contents keep Unicode Windows usernames working through cmd.exe.
  fs.writeFileSync(path.join(hostDirectory, 'launch.cmd'), '@echo off\r\n"%~dp0..\\runtime\\node.exe" "%~dp0host.cjs" %*\r\n', 'ascii');
  const nativeManifest = { name: 'com.editautomation.clipdownloader', description: 'YT Downloader local helper', path: path.join(hostDirectory, 'launch.cmd'), type: 'stdio', allowed_origins: [config.allowedOrigin] };
  fs.writeFileSync(path.join(installed, 'native-host.json'), JSON.stringify(nativeManifest, null, 2));
  const extensionPath = path.join(installed, 'extension');
  const guide = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Finish setting up YT Downloader</title><style>body{font:16px/1.6 system-ui;max-width:740px;margin:60px auto;padding:0 25px;color:#eaf2f6;background:#111820}h1{line-height:1.15}h2{font-size:20px;margin-top:35px}code,input{background:#20313e;color:#77e7c4;border:1px solid #3c5161;border-radius:6px;padding:10px}input{box-sizing:border-box;width:100%;font-size:14px}li{margin:14px 0}p{color:#b0c3d0}small{color:#9ab1bf}</style><h1>One last step in Chrome.</h1><p>The local helper is installed. Chrome requires you to load this companion extension yourself.</p><ol><li>In Chrome's address bar, enter <code>chrome://extensions</code>.</li><li>Turn on <b>Developer mode</b> at the top right.</li><li>Click <b>Load unpacked</b>, then select this folder:<br><input readonly aria-label="Extension folder" value="${htmlEscape(extensionPath)}" onclick="this.select()"></li><li>Pin <b>YT Downloader</b> from Chrome's Extensions menu.</li></ol><h2>Download your first video</h2><p>Open a YouTube video or Short, click the extension, choose the quality, then click <b>Download</b>. You can close the popup while it runs.</p><p>Default save folder: <b>${htmlEscape(outputDirectory)}</b>. You can change this in the popup.</p><h2>Sharing with friends</h2><p>Share the original installer, rather than this installed folder. Each person runs setup on their own Windows account and completes the Chrome steps above.</p><small>Windows 10/11 x64. This beta is not a Chrome Web Store listing. Download and reuse only content you own or are authorized to use. No account cookies are read.</small></html>`;
  fs.writeFileSync(path.join(installed, 'Chrome-setup.html'), guide);
  fs.writeFileSync(path.join(installed, 'Update-tools.cmd'), '@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0tools\\prepare-tools.cjs" --destination "%~dp0tools" --refresh-tools\r\npause\r\n', 'ascii');
  return { id, config, nativeManifest, extensionPath };
}
if (require.main === module) {
  try { const index = process.argv.indexOf('--install-dir'); if (index < 0 || !process.argv[index + 1]) throw new Error('--install-dir is required.'); console.log(JSON.stringify(configure(process.argv[index + 1]))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { configure, extensionId, htmlEscape };

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { download, checksumFor, digestFile, safeArchiveEntries, run } = require('./prepare-tools.cjs');

async function prepareRuntime(root = path.resolve(__dirname, '..')) {
  const destination = path.join(root, 'build', 'runtime');
  const stamp = path.join(destination, 'runtime.json');
  if (fs.existsSync(stamp)) {
    const recorded = JSON.parse(fs.readFileSync(stamp, 'utf8'));
    if (fs.existsSync(path.join(destination, 'node.exe')) && digestFile(path.join(destination, 'node.exe')) === recorded.executableSha256 && fs.existsSync(path.join(destination, 'LICENSE'))) {
      const version = recorded.filename.match(/node-(v\d+\.\d+\.\d+)-/)?.[1];
      if (version) { recorded.source = 'https://nodejs.org/dist/' + version + '/' + recorded.filename; fs.writeFileSync(stamp, JSON.stringify(recorded, null, 2)); }
      return recorded;
    }
  }
  fs.mkdirSync(destination, { recursive: true });
  const base = 'https://nodejs.org/dist/latest-v24.x/';
  const response = await fetch(base + 'SHASUMS256.txt', { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('Could not read the official Node.js checksum list.');
  const sums = await response.text();
  const filename = sums.match(/\b(node-v24\.\d+\.\d+-win-x64\.zip)\b/)?.[1];
  if (!filename) throw new Error('The expected Node.js Windows runtime was not listed.');
  const archive = path.join(root, 'build', filename);
  const hash = checksumFor(sums, filename);
  const artifactUrl = 'https://nodejs.org/dist/' + filename.match(/node-(v24\.\d+\.\d+)-/)[1] + '/' + filename;
  if (!fs.existsSync(archive) || digestFile(archive) !== hash) await download({ name: filename, browser_download_url: artifactUrl, digest: 'sha256:' + hash }, archive, true);
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  const entries = safeArchiveEntries(run(tar, ['-tf', archive]));
  const selected = ['node.exe', 'LICENSE'].map(name => {
    const matches = entries.filter(entry => entry === filename.replace(/\.zip$/, '') + '/' + name);
    if (matches.length !== 1) throw new Error('Expected one Node runtime ' + name + '.');
    return matches[0];
  });
  const staging = fs.mkdtempSync(path.join(root, 'build', 'node-'));
  run(tar, ['-xf', archive, '-C', staging, ...selected]);
  for (const entry of selected) fs.copyFileSync(path.join(staging, entry), path.join(destination, path.basename(entry)));
  const recorded = { filename, source: artifactUrl, archiveSha256: hash, executableSha256: digestFile(path.join(destination, 'node.exe')) };
  fs.writeFileSync(stamp, JSON.stringify(recorded, null, 2));
  console.log(run(path.join(destination, 'node.exe'), ['--version']).trim());
  return recorded;
}
if (require.main === module) prepareRuntime().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { prepareRuntime };

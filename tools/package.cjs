'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { prepareRuntime } = require('./prepare-runtime.cjs');
const { digestFile } = require('./prepare-tools.cjs');
async function build() {
  const root = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'manifest.json'), 'utf8'));
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (manifest.version !== metadata.version) throw new Error('Extension and package versions must match.');
  const installerSource = fs.readFileSync(path.join(root, 'installer', 'setup.iss'), 'utf8');
  if (!installerSource.includes('#define AppVersion "' + metadata.version + '"')) throw new Error('Installer and package versions must match.');
  const runtime = await prepareRuntime(root);
  const compiler = process.env.INNO_SETUP_COMPILER || path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Inno Setup 6', 'ISCC.exe');
  if (!fs.existsSync(compiler)) throw new Error('Install Inno Setup 6 from https://jrsoftware.org/isinfo.php to build the Windows installer.');
  const smoke = process.argv.includes('--smoke');
  const result = spawnSync(compiler, [...(smoke ? ['/DSMOKEBUILD'] : []), path.join(root, 'installer', 'setup.iss')], { stdio: 'inherit', windowsHide: true, shell: false });
  if (result.error || result.status !== 0) throw new Error(result.error?.message || 'Installer compilation failed.');
  const filename = smoke ? 'YT-Downloader-Setup-Smoke.exe' : 'YT-Downloader-Setup-' + metadata.version + '-win-x64.exe';
  const artifact = path.join(root, 'dist', filename);
  fs.writeFileSync(path.join(root, 'dist', filename + '.sha256'), digestFile(artifact) + '  ' + filename + '\n');
  fs.writeFileSync(path.join(root, 'dist', smoke ? 'build-info-smoke.json' : 'build-info.json'), JSON.stringify({ version: metadata.version, nodeRuntime: runtime, installerSha256: digestFile(artifact) }, null, 2));
  console.log('Built: ' + artifact);
}
build().catch(error => { console.error(error.message); process.exitCode = 1; });

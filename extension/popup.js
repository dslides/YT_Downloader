const $ = id => document.getElementById(id);
const busyPhases = ['starting', 'downloading', 'processing', 'cancelling'];
let currentState = {};

function showError(message) { $('error').textContent = message || ''; $('error').hidden = !message; }
function render(state) {
  currentState = state || {};
  const busy = busyPhases.includes(state.phase);
  $('connection').textContent = state.ready ? 'Helper ready' : 'Not connected';
  $('connection').classList.toggle('ready', !!state.ready);
  $('download').disabled = busy || !state.ready;
  $('cancel').hidden = !busy;
  $('cancel').disabled = state.phase === 'cancelling';
  $('quality').disabled = busy;
  $('url').disabled = busy;
  $('useTab').disabled = busy;
  $('outputDirectory').disabled = busy;
  $('openFolder').disabled = !state.ready || !($('outputDirectory').value || state.outputDirectory);
  const labels = { idle: 'Ready', starting: 'Starting', downloading: 'Downloading', processing: 'Preparing your file',
    done: 'Saved to your PC', error: 'Needs attention', cancelled: 'Cancelled', cancelling: 'Cancelling' };
  $('statusLabel').textContent = labels[state.phase] || 'Getting ready';
  $('message').textContent = state.message || 'Checking the local helper…';
  $('progress').value = Math.max(0, Math.min(100, Number(state.progress) || 0));
  $('percent').textContent = busy || state.phase === 'done' ? Math.floor($('progress').value) + '%' : '';
  $('file').textContent = state.file || '';
  if (!$('outputDirectory').value && state.outputDirectory) $('outputDirectory').value = state.outputDirectory;
  showError(state.commandError);
}
async function send(message) {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.ok) throw new Error(result?.error || 'Could not reach the helper.');
  if (result.state) render(result.state);
}
async function useCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && /^https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i.test(tab.url)) {
    $('url').value = tab.url;
    $('videoTitle').textContent = (tab.title || 'YouTube video').replace(/ - YouTube$/, '');
    $('videoHint').textContent = 'Video and audio are combined locally.';
  } else {
    $('videoTitle').textContent = 'Paste a YouTube video link';
    $('videoHint').textContent = 'Open a video, or paste its link below.';
  }
}
$('useTab').addEventListener('click', () => useCurrentTab().catch(e => showError(e.message)));
$('download').addEventListener('click', async () => {
  showError('');
  $('download').disabled = true;
  try {
    const outputDirectory = $('outputDirectory').value.trim();
    const quality = $('quality').value;
    await chrome.storage.local.set({ outputDirectory, quality });
    await send({ action: 'download', url: $('url').value.trim(), quality, outputDirectory });
  } catch (e) { render(currentState); showError(e.message); }
});
$('cancel').addEventListener('click', () => send({ action: 'cancel' }).catch(e => showError(e.message)));
$('openFolder').addEventListener('click', () => send({ action: 'openFolder', outputDirectory: $('outputDirectory').value.trim() }).catch(e => showError(e.message)));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.downloadState) render(changes.downloadState.newValue);
});
try {
  const saved = await chrome.storage.local.get(['outputDirectory', 'quality']);
  if (saved.outputDirectory) $('outputDirectory').value = saved.outputDirectory;
  if (['1080', '720', '2160', 'audio'].includes(saved.quality)) $('quality').value = saved.quality;
  await useCurrentTab();
  await send({ action: 'status' });
} catch (e) { showError(e.message); }

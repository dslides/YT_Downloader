const HOST = 'com.editautomation.clipdownloader';
let nativePort;
let state = { phase: 'idle', message: 'Ready to connect.', progress: 0 };
let hydrated = false;
let commandChain = Promise.resolve();

async function publish(next) {
  state = { ...state, ...next };
  await chrome.storage.session.set({ downloadState: state });
  const busy = ['starting', 'downloading', 'processing', 'cancelling'].includes(state.phase);
  await chrome.action.setBadgeBackgroundColor({ color: state.phase === 'error' ? '#e05263' : '#5ce1bc' });
  await chrome.action.setBadgeText({ text: busy ? '↓' : state.phase === 'done' ? '✓' : state.phase === 'error' ? '!' : '' });
}

function connect() {
  if (nativePort) return nativePort;
  const port = chrome.runtime.connectNative(HOST);
  nativePort = port;
  port.onMessage.addListener(message => {
    if (message.type === 'state') {
      void publish(message.state);
    } else if (message.type === 'health') {
      const busy = ['starting', 'downloading', 'processing', 'cancelling'].includes(state.phase);
      void publish({ ready: message.ready, outputDirectory: state.outputDirectory || message.outputDirectory,
        ...(busy || state.phase === 'done' ? {} : { phase: message.ready ? 'idle' : 'error', message: message.message }) });
    } else if (message.type === 'error') {
      // A rejected command must not hide the state of a running job.
      void publish({ commandError: message.message });
    }
  });
  port.onDisconnect.addListener(() => {
    const reason = chrome.runtime.lastError?.message;
    if (nativePort !== port) return;
    nativePort = undefined;
    void publish({ ready: false, phase: 'error', message:
      reason ? 'Local helper unavailable. Run the YT Downloader installer, then reopen this popup. ' + reason :
      'Local helper disconnected. Reopen this popup to reconnect.' });
  });
  port.postMessage({ action: 'hello' });
  return port;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return false;
  commandChain = commandChain.then(async () => {
    if (!hydrated) {
      const stored = await chrome.storage.session.get('downloadState');
      if (stored.downloadState) state = stored.downloadState;
      hydrated = true;
    }
    if (message.action === 'status') {
      connect();
    } else if (message.action === 'download') {
      if (['starting', 'downloading', 'processing', 'cancelling'].includes(state.phase)) {
        throw new Error('A download is already running.');
      }
      const port = connect();
      await publish({ phase: 'starting', progress: 0, file: '', commandError: '',
        message: 'Connecting to YouTube…', outputDirectory: message.outputDirectory });
      port.postMessage({ action: 'download', url: message.url, quality: message.quality,
        outputDirectory: message.outputDirectory });
    } else if (message.action === 'cancel') {
      connect().postMessage({ action: 'cancel' });
    } else if (message.action === 'openFolder') {
      connect().postMessage({ action: 'openFolder', outputDirectory: message.outputDirectory });
    } else {
      throw new Error('Unknown action.');
    }
    respond({ ok: true, state });
  }).catch(error => respond({ ok: false, error: error.message }));
  return true;
});

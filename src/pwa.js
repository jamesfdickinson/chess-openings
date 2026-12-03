export const version = __APP_VERSION__;
export const buildId = __BUILD_ID__;
export const releaseState = { ready: false, next: '', build: '', note: '' };
let registration,
  busy = () => false,
  updateUI = () => {},
  reloadPending = false;
let installEvent;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installEvent = event;
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
});
export function installHelp() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone)
    return 'Installed on this device.';
  if (!window.isSecureContext) return 'To install on a phone, open this app at a trusted HTTPS address.';
  if (installEvent) return '';
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    ? 'In Safari, choose Share, then Add to Home Screen.'
    : 'Choose Install app or Add to Home Screen from your browser menu when available.';
}
// True when the browser offers its install prompt (Chrome, Edge, Android). Safari never does.
export const canInstall = () => Boolean(installEvent) && !installHelp();
export async function installApp() {
  const prompt = installEvent;
  if (!prompt) return;
  installEvent = null;
  await prompt.prompt();
  await prompt.userChoice;
}
export function safeUpdate() {
  if (busy()) return;
  if (reloadPending) location.reload();
  else registration?.waiting?.postMessage('activate');
}
export async function checkUpdates(manual = false) {
  if (!registration) return;
  try {
    await registration.update();
    if (manual && !registration.waiting && !registration.installing)
      releaseState.note = 'You have the current release.';
    registration.waiting?.postMessage('version');
  } catch {
    releaseState.note = 'Update check needs a connection.';
  }
  updateUI();
}
export async function startPwa(isBusy, notify) {
  busy = isBusy;
  updateUI = notify;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  let controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A page opened online already runs the newest build, so it needs no reload.
    if (controlled && releaseState.build !== version + ' · ' + buildId) reloadPending = true;
    controlled = true;
    releaseState.ready = true;
    updateUI();
    safeUpdate();
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type !== 'release') return;
    releaseState.build = e.data.version + ' · ' + e.data.build;
    releaseState.next = releaseState.build === version + ' · ' + buildId ? '' : releaseState.build;
    updateUI();
    safeUpdate();
  });
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const observe = (worker) =>
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller)
          worker.postMessage('version');
        if (worker.state === 'redundant') {
          releaseState.note = 'The download was interrupted. Check again when the connection is ready.';
          updateUI();
        }
      });
    observe(registration.installing);
    registration.addEventListener('updatefound', () => observe(registration.installing));
    registration.waiting?.postMessage('version');
    navigator.serviceWorker.ready.then(() => {
      releaseState.ready = true;
      updateUI();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkUpdates();
    });
    window.addEventListener('online', () => checkUpdates());
    checkUpdates();
  } catch {
    releaseState.note = 'Offline setup could not finish. Reopen online to retry.';
    updateUI();
  }
}

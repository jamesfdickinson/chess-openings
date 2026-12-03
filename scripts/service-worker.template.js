const release = __RELEASE__;
const scope = self.registration.scope;
const prefix = 'chess-openings-' + new URL(scope).pathname + '-';
const cacheName = prefix + release.version + '-' + release.build;
const url = (path) => new URL(path, scope).href;
const manifest = new Set(release.assets.map(url));
const sha256 = async (response) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
// Reuse a file the last release already stored when its bytes are unchanged.
// An update then downloads only what changed, not every voice clip again.
async function stored(location, digest) {
  const old = await caches.match(location);
  return old && (await sha256(old)) === digest ? old : null;
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        // A static host can return its HTML fallback with HTTP 200 for a missing asset.
        // Verify the actual bytes before switching to a new offline release.
        const downloads = await Promise.all(
          release.assets.map(async (path) => {
            const location = url(path);
            const kept = await stored(location, release.digests[path]);
            if (kept) return [location, kept];
            const response = await fetch(new Request(location, { cache: 'reload' }));
            if (!response.ok) throw new Error('Incomplete release: ' + path);
            if ((await sha256(response)) !== release.digests[path]) throw new Error('Release mismatch: ' + path);
            return [location, response];
          }),
        );
        await Promise.all(downloads.map(([path, response]) => cache.put(path, response)));
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
    })(),
  );
});
self.addEventListener('message', (event) => {
  if (event.data === 'version')
    event.source?.postMessage({ type: 'release', version: release.version, build: release.build });
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== cacheName);
      // Retain the preceding release for existing tabs finishing a drill.
      await Promise.all(keys.slice(0, -1).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});
// Online, open the newest page from the network. Offline, or on a slow link, use the stored one.
async function freshPage(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(request.url, { cache: 'no-cache', signal: controller.signal });
    if (response.ok && (response.headers.get('Content-Type') || '').includes('text/html')) return response;
  } catch {
    // Offline or too slow.
  } finally {
    clearTimeout(timer);
  }
  return null;
}
// Media elements can request a byte range even for a fully cached short recording.
async function audioRange(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return response;
  const body = await response.blob();
  const start = match[1] ? Number(match[1]) : Math.max(0, body.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), body.size - 1) : body.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + body.size } });
  return new Response(body.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Range': 'bytes ' + start + '-' + end + '/' + body.size,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes'
  } });
}
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const navigation =
    request.mode === 'navigate' &&
    [new URL(scope).pathname, new URL('index.html', scope).pathname].includes(
      new URL(request.url).pathname,
    );
  if (!navigation && !manifest.has(request.url) && !new URL(request.url).pathname.includes('/assets/'))
    return;
  event.respondWith(
    (async () => {
      if (navigation) {
        const page = await freshPage(request);
        if (page) return page;
      }
      const cache = await caches.open(cacheName);
      const target = navigation ? url('index.html') : request.url;
      const cached = (await cache.match(target)) || (await caches.match(target));
      if (!cached) return fetch(request);
      const range = request.headers.get('Range');
      return range && target.endsWith('.mp3') ? audioRange(cached, range) : cached;
    })(),
  );
});

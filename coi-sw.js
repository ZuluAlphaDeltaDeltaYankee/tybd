const SHELL_CACHE = "tybd-page-shell-v1";
const shellURL = new URL("index.html", self.registration.scope).href;

function isolated(res, method) {
  if (res.status === 0) return res;
  const headers = new Headers(res.headers);
  headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  const body = [204, 205, 304].includes(res.status) || method === "HEAD" ? null : res.body;
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

async function saveShell(response) {
  if (!response.ok) return;
  try {
    const cache = await caches.open(SHELL_CACHE);
    await cache.put(shellURL, response);
  } catch (_) { /* Storage can be unavailable; the network path still works. */ }
}

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    // Cache only the small HTML shell, never the large game assets.
    try {
      const response = await fetch(shellURL, { cache: "no-cache", credentials: "same-origin" });
      await saveShell(response);
    } catch (_) {}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const r = e.request;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
  const isShell = (r.method === "GET" || r.method === "HEAD") &&
    (url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(shellURL).pathname);

  e.respondWith((async () => {
    let failure;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        // A fresh document request avoids reusing a failed navigation request on retry.
        const response = attempt && isShell
          ? await fetch(shellURL, { cache: "no-cache", credentials: "same-origin" })
          : await fetch(r.clone());
        if (response.status >= 500 && (r.method === "GET" || r.method === "HEAD")) {
          failure = new Error("HTTP " + response.status);
          if (response.body) await response.body.cancel();
          continue;
        }
        if (isShell && response.ok && (r.method === "GET" || attempt)) {
          e.waitUntil(saveShell(response.clone()));
        }
        return isolated(response, r.method);
      } catch (error) {
        failure = error;
        if (r.method !== "GET" && r.method !== "HEAD") break;
      }
    }
    if (isShell) {
      try {
        const cached = await (await caches.open(SHELL_CACHE)).match(shellURL);
        if (cached) return isolated(cached, r.method);
      } catch (_) {}
    }
    console.warn("[coi] Request failed after retry:", r.url, failure);
    return isolated(new Response(r.method === "HEAD" ? null : "Unable to fetch this game file. Check your connection and reload.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    }), r.method);
  })());
});

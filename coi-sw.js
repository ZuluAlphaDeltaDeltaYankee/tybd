self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
  e.respondWith(fetch(r).then(res => {
    if (res.status === 0) return res;
    const h = new Headers(res.headers);
    h.set("Cross-Origin-Embedder-Policy", "require-corp");
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    const body = [204, 205, 304].includes(res.status) || r.method === "HEAD" ? null : res.body;
    return new Response(body, { status: res.status, statusText: res.statusText, headers: h });
  }).catch(error => {
    console.warn("[coi] Request failed:", r.url, error);
    // Return an explicit failure so clients can show a useful error instead of a rejected FetchEvent.
    const headers = {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "same-origin"
    };
    return new Response(r.method === "HEAD" ? null : "Unable to fetch this game file. Check your connection and reload.", { status: 503, headers });
  }));
});

// The Host treats dotted paths as assets. Browser document navigation can also
// contain a dotted handle, repository name, filename, release tag or comparison.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin) return;
  if (/^\/(api|session|shared|src|public)(\/|$)/.test(url.pathname)) return;
  if (['/app.js','/style.css','/favicon.svg','/navigation.js','/index.html'].includes(url.pathname)) return;
  if (url.pathname.includes('.') || url.pathname.includes('%2E')) event.respondWith(fetch('/'));
});

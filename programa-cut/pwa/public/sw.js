// Service worker: guarda so a casca do aplicativo. Nada que venha de /api e guardado (conteudo protegido).
const CACHE = 'casca-v2-cut';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icone.svg', '/icone_pequeno.svg', '/cut_palavra_claro.svg', '/manifest.webmanifest']))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/')));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((resp) => { const c = resp.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return resp; })));
  }
});

// avisos no celular: o sinal chega sem conteudo; o texto vem do servidor, com o login do aluno
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let itens = [];
    try {
      const c = await caches.open('cut-config'); const r = await c.match('/__api'); const api = r ? await r.text() : '';
      if (api) { const resp = await fetch(api + '/push/pendentes', { credentials: 'include' }); if (resp.ok) itens = (await resp.json()).avisos || []; }
    } catch (_) { /* sem rede: aviso generico */ }
    if (!itens.length) itens = [{ titulo: 'CUT', texto: 'Você tem um aviso novo no curso.', caminho: '/aluno' }];
    for (const a of itens.slice(0, 3)) {
      await self.registration.showNotification(a.titulo, { body: a.texto, icon: '/icone-192.png', badge: '/icone-192.png', data: { caminho: a.caminho } });
    }
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.caminho) || '/aluno';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) { if ('focus' in w) { w.navigate(url); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});

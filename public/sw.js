// Don't delete this file. The site had a service worker in August 2026 that blocks images and login from other domains.
// Browsers that visited back then keep running it until they find this one here, which removes it and reloads the page.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('busytex')).map(name => caches.delete(name)));
    await self.registration.unregister();
    const pages = await self.clients.matchAll({ type: 'window' });
    pages.forEach(page => page.navigate(page.url));
})()));

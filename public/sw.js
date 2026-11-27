// Existe só pra satisfazer o critério de instalabilidade do Chrome (ter um
// service worker registrado com handler de "fetch") — sem cache de
// propósito. Um app que lê/escreve dados em tempo real num backend não deve
// arriscar servir uma versão velha do bundle depois de um deploy; sempre
// busca da rede.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});

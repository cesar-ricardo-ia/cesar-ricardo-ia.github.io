/* Alertas de vencimento: recebe a notificação do servidor (mesmo com o app
 * fechado) e mostra com o som padrão do sistema — Windows, Android ou iPhone
 * (no iPhone só com o app instalado na tela de início). Carregado pelo service
 * worker gerado pelo vite-plugin-pwa (workbox.importScripts). */

self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch { dados = { corpo: event.data ? event.data.text() : '' }; }

  const titulo = dados.titulo || 'Gerente de Gastos';
  const opcoes = {
    body: dados.corpo || 'Você tem contas para olhar.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: dados.tag || 'vencimentos',
    renotify: true,          // toca o som de novo mesmo substituindo um aviso anterior
    silent: false,           // usa o som de notificação do sistema
    requireInteraction: !!dados.fixar, // no computador, fica na tela até clicar
    vibrate: [200, 100, 200],
    data: { url: dados.url || '/gastos' },
  };
  event.waitUntil(self.registration.showNotification(titulo, opcoes));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destino = new URL(event.notification.data?.url || '/gastos', self.location.origin).href;
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const j of janelas) {
      if (new URL(j.url).origin === self.location.origin) {
        await j.focus();
        if ('navigate' in j) { try { await j.navigate(destino); } catch { /* ignora */ } }
        return;
      }
    }
    await self.clients.openWindow(destino);
  })());
});

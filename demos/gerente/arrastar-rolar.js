/* Rolagem "de celular" nas demonstrações: clicar e arrastar com o mouse rola a tela, como o dedo.
   A roda do mouse continua funcionando normalmente. Campos de texto, controles deslizantes, mapas e
   elementos marcados com data-sem-arrastar ficam de fora. Depois de arrastar, o clique é cancelado
   para não acionar o botão onde o arraste terminou. Uso: <script src="arrastar-rolar.js"></script>
   (ou ArrastarRolar.ligar(documento) para ligar dentro de um iframe da mesma origem). */
(function () {
  'use strict';
  var LIMIAR = 6;
  var IGNORAR = 'input, textarea, select, [contenteditable="true"], input[type="range"], canvas, .maplibregl-map, .leaflet-container, [data-sem-arrastar]';

  function rolavel(el, doc) {
    var win = doc.defaultView;
    for (var n = el; n && n !== doc.documentElement; n = n.parentElement) {
      var cs = win.getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return { el: n, eixo: 'y' };
      if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 2) return { el: n, eixo: 'x' };
    }
    var raiz = doc.scrollingElement || doc.documentElement;
    return raiz.scrollHeight > raiz.clientHeight + 2 ? { el: raiz, eixo: 'y' } : null;
  }

  function ligar(doc) {
    doc = doc || document;
    if (doc.__arrastarRolar) return; doc.__arrastarRolar = true;
    var alvo = null, x0 = 0, y0 = 0, t0 = 0, l0 = 0, arrastando = false, vel = 0, ultY = 0, ultT = 0, inercia = 0;

    doc.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest && e.target.closest(IGNORAR)) return;
      var r = rolavel(e.target, doc); if (!r) return;
      cancelAnimationFrame(inercia);
      alvo = r; x0 = e.clientX; y0 = e.clientY; t0 = r.el.scrollTop; l0 = r.el.scrollLeft; arrastando = false;
      vel = 0; ultY = r.eixo === 'y' ? e.clientY : e.clientX; ultT = performance.now();
    }, true);

    doc.addEventListener('pointermove', function (e) {
      if (!alvo) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!arrastando) {
        if (Math.abs(alvo.eixo === 'y' ? dy : dx) < LIMIAR) return;
        arrastando = true; doc.documentElement.style.cursor = 'grabbing'; doc.documentElement.style.userSelect = 'none';
      }
      if (alvo.eixo === 'y') alvo.el.scrollTop = t0 - dy; else alvo.el.scrollLeft = l0 - dx;
      var agora = performance.now(), p = alvo.eixo === 'y' ? e.clientY : e.clientX;
      if (agora > ultT) { vel = (p - ultY) / (agora - ultT); ultY = p; ultT = agora; }
      e.preventDefault();
    }, true);

    function soltar() {
      if (!alvo) return;
      var r = alvo; alvo = null;
      doc.documentElement.style.cursor = ''; doc.documentElement.style.userSelect = '';
      if (!arrastando) return;
      // impede o clique no fim do arraste
      var bloquear = function (ev) { ev.stopPropagation(); ev.preventDefault(); doc.removeEventListener('click', bloquear, true); };
      doc.addEventListener('click', bloquear, true);
      setTimeout(function () { doc.removeEventListener('click', bloquear, true); }, 250);
      setTimeout(function () { arrastando = false; }, 0);
      // inércia suave, como no celular
      var v = vel * 16, reduz = doc.defaultView.matchMedia && doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduz) return;
      (function passo() {
        if (Math.abs(v) < 0.4) return;
        if (r.eixo === 'y') r.el.scrollTop -= v; else r.el.scrollLeft -= v;
        v *= 0.94; inercia = requestAnimationFrame(passo);
      })();
    }
    doc.addEventListener('pointerup', soltar, true);
    doc.addEventListener('pointercancel', soltar, true);
    doc.addEventListener('dragstart', function (e) { if (alvo) e.preventDefault(); }, true);
  }

  window.ArrastarRolar = { ligar: ligar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ligar(document); });
  else ligar(document);
})();

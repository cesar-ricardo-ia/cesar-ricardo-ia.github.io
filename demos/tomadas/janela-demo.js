// Botões de janela das demonstrações (minimizar, maximizar, fechar), como nos apps instalados.
// Minimizar e maximizar só avisam (na demonstração a janela é a própria página).
// Fechar fecha a guia e volta para a guia Meus Projetos; se o navegador não deixar fechar,
// abre Meus Projetos nesta mesma guia.
(function () {
  var PROJETOS = 'https://huque44.github.io/';

  function avisar(txt) {
    var a = document.getElementById('janela-demo-aviso');
    if (!a) {
      a = document.createElement('div');
      a.id = 'janela-demo-aviso';
      a.setAttribute('role', 'status');
      document.documentElement.appendChild(a);
    }
    a.textContent = txt;
    a.classList.add('ver');
    clearTimeout(avisar.t);
    avisar.t = setTimeout(function () { a.classList.remove('ver'); }, 2600);
  }

  function fecharDemo() {
    try { window.close(); } catch (e) { /* navegador recusou */ }
    setTimeout(function () { location.href = PROJETOS; }, 300);
  }
  window.fecharDemo = fecharDemo;

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-janela]');
    if (!b || b.hasAttribute('data-fechar-cmp')) return;
    if (b.getAttribute('data-janela') === 'fechar') fecharDemo();
    else avisar('Na demonstração, a janela é a própria página.');
  });

  var css = document.createElement('style');
  css.textContent =
    '#janela-demo-aviso{position:fixed;left:50%;bottom:24px;transform:translate(-50%,12px);z-index:2147483647;' +
    'padding:9px 16px;border-radius:10px;font:600 12.5px "Segoe UI",system-ui,sans-serif;color:#fff;' +
    'background:rgba(15,23,42,.92);box-shadow:0 8px 24px rgba(0,0,0,.35);opacity:0;pointer-events:none;' +
    'transition:opacity .2s ease,transform .2s ease}' +
    '#janela-demo-aviso.ver{opacity:1;transform:translate(-50%,0)}' +
    'html.za-contraste #janela-demo-aviso{background:#000;color:#fff;border:2px solid #ffd400}' +
    // Barra de título do Windows (Dashboard, que usa a moldura padrão do sistema)
    '.barra-windows{display:flex;align-items:center;height:32px;flex-shrink:0;user-select:none;' +
    'font:12px "Segoe UI",system-ui,sans-serif;background:#f3f3f3;color:#1f1f1f;border-bottom:1px solid rgba(0,0,0,.06)}' +
    '.dark .barra-windows,html.dark .barra-windows{background:#202020;color:#e6e6e6;border-bottom-color:rgba(255,255,255,.06)}' +
    'html.za-contraste .barra-windows{background:#000;color:#fff;border-bottom:1px solid #fff}' +
    '.barra-windows img{width:16px;height:16px;margin:0 10px 0 12px}' +
    '.barra-windows .bw-titulo{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.barra-windows button{width:46px;height:32px;display:grid;place-items:center;background:none;border:0;' +
    'color:inherit;cursor:default;transition:background-color .12s}' +
    '.barra-windows button:hover{background:rgba(127,127,127,.18)}' +
    '.barra-windows button[data-janela=fechar]:hover{background:#c42b1c;color:#fff}' +
    'html.za-contraste .barra-windows button:hover{background:#00e5ff;color:#000}' +
    'html.za-contraste .barra-windows button:focus-visible{outline:2px solid #ffd400;outline-offset:-2px}';
  document.head.appendChild(css);
})();

/* Simulador das tomadas para a demonstração: tudo inventado, nada de rede.
   Gera o histórico (dias e horas) de forma determinística e mantém o "agora" vivo a cada segundo. */
(function (g) {
  'use strict';
  const TOMADAS = [
    { id: 'geladeira', nome: 'Geladeira' },
    { id: 'ar', nome: 'Ar-condicionado' },
    { id: 'pc', nome: 'PC' },
    { id: 'lavar', nome: 'Máquina de lavar' },
    { id: 'tv', nome: 'TV' },
  ];
  const ACELERA = 5;          // a demonstração acumula a energia 5x mais rápido, para o número andar à vista
  const INICIO_DIAS = 150;    // histórico inventado: ~5 meses para trás

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };

  function semente(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(txt) { let a = semente(txt); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /** Wh inventados de uma tomada numa hora de um dia. */
  function whHora(id, dia, h) {
    const d = deIso(dia), dow = d.getDay(), fds = dow === 0 || dow === 6;
    const r = rng(dia + id + h), rd = rng(dia + id);
    const m = d.getMonth(), verao = (m >= 10 || m <= 2) ? 1.18 : 0.92;
    switch (id) {
      case 'geladeira': return (36 + 16 * r() + (h >= 12 && h <= 17 ? 9 : 0)) * verao;
      case 'ar': {
        const usaNoite = rd() < (verao > 1 ? 0.85 : 0.35), usaTarde = fds && rd() < 0.55;
        if (usaNoite && (h >= 22 || h < 7)) return (560 + 380 * r()) * verao;
        if (usaTarde && h >= 13 && h < 18) return (700 + 420 * r()) * verao;
        return r() < 0.03 ? 250 * r() : 0;
      }
      case 'pc': {
        const liga = fds ? (h >= 11 || h < 1) : ((h >= 9 && h < 12) || (h >= 14 && h < 24));
        return liga ? 140 + 160 * r() : 2.2;
      }
      case 'lavar': {
        const lava = rd() < (dow === 6 ? 0.8 : 0.28), hora = 8 + Math.floor(rd() * 4);
        if (lava && h === hora) return 420 + 260 * r();
        if (lava && h === hora + 1) return 140 + 90 * r();
        return 0.4;
      }
      case 'tv': {
        if (h >= 19 && h < 24) return 78 + 30 * r();
        if (fds && h >= 14 && h < 17) return 70 + 25 * r();
        return 0.6;
      }
    }
    return 0;
  }

  const TARIFA_PADRAO = {
    diaLeitura: 10, cipMensal: 32.5, faixaRateio: 'ultima', bandeiraAtual: 'verde',
    bandeiras: { verde: 0, amarela: 0.0189, vermelha1: 0.0446, vermelha2: 0.0788, escassez: null },
    faixas: [
      { deKwh: 0, ateKwh: 100, precoKwh: 0.78, obs: 'primeira faixa (exemplo)' },
      { deKwh: 100, ateKwh: null, precoKwh: 1.05, obs: 'acima de 100 kWh (exemplo)' },
    ],
  };
  const REGRAS_PADRAO = {
    picoTotalW: 3500,
    tomadas: {
      geladeira: { protegida: true, picoW: null, continuoW: 60, continuoMaxMin: 120, paradoMaxMin: 90 },
      ar: { protegida: false, picoW: 1500, esquecidoW: 300, esquecidoDe: '08:00', esquecidoAte: '17:00' },
      pc: { protegida: false, picoW: 450, esquecidoW: 80, esquecidoDe: '02:00', esquecidoAte: '07:00' },
      lavar: { protegida: false, picoW: null, fimCicloW: 30 },
      tv: { protegida: false, picoW: null, esquecidoW: 40, esquecidoDe: '02:00', esquecidoAte: '07:00' },
    },
    tensaoMinV: 110, tensaoMaxV: 135,
  };

  function criar() {
    const inicio = Date.now();
    const carga = new Date();
    const hojeIso = iso(carga), horaCarga = carga.getHours();
    const frac = (carga.getMinutes() * 60 + carga.getSeconds()) / 3600;
    let tarifa = JSON.parse(JSON.stringify(TARIFA_PADRAO));
    let regras = JSON.parse(JSON.stringify(REGRAS_PADRAO));
    const extra = {};   // Wh acumulados ao vivo, somados à hora atual do relatório
    const ouvintes = new Set();
    let acessos = [
      { id: 'a1', nome: 'Notebook da sala', criado: Date.now() - 34 * 864e5 },
      { id: 'a2', nome: 'Tablet', criado: Date.now() - 9 * 864e5 },
    ];

    const tomadas = TOMADAS.map((t) => {
      let hoje = 0;
      for (let h = 0; h < horaCarga; h++) hoje += whHora(t.id, hojeIso, h);
      hoje += whHora(t.id, hojeIso, horaCarga) * frac;
      extra[t.id] = 0;
      return { id: t.id, nome: t.nome, online: true, ligada: true, w: 0, v: 127, ma: 0, ts: Date.now(), hojeWh: hoje, conexao: { estado: 'online', foraDesde: 0, tentativas: 0 } };
    });
    const porId = Object.fromEntries(tomadas.map((t) => [t.id, t]));
    porId.tv.ligada = true; porId.lavar.ligada = true;

    // eventos inventados das últimas horas
    const ev = [];
    const antes = (min) => Date.now() - min * 60000;
    ev.push({ ts: antes(52), tomada: 'lavar', tipo: 'alerta', detalhe: 'Máquina de lavar terminou o ciclo' });
    ev.push({ ts: antes(190), tomada: 'tv', tipo: 'sem-sinal', detalhe: 'sem resposta por 2 min' });
    ev.push({ ts: antes(187), tomada: 'tv', tipo: 'voltou', detalhe: '' });
    ev.push({ ts: antes(410), tomada: 'ar', tipo: 'alerta', detalhe: 'Ar-condicionado em pico: 1612 W (limite 1500 W)' });
    ev.push({ ts: antes(402), tomada: 'ar', tipo: 'alerta-fim', detalhe: '' });
    ev.push({ ts: antes(760), tomada: 'geladeira', tipo: 'alerta', detalhe: 'Geladeira com o motor ligado direto há 2 h 05 min' });
    ev.push({ ts: antes(735), tomada: 'geladeira', tipo: 'alerta-fim', detalhe: '' });
    const eventos = () => ev.slice().sort((a, b) => b.ts - a.ts);

    const alertas = new Map();
    function alerta(chave, on, dados) {
      if (on && !alertas.has(chave)) { alertas.set(chave, Object.assign({ chave, desde: Date.now() }, dados)); ev.push({ ts: Date.now(), tomada: dados.id, tipo: 'alerta', detalhe: dados.msg }); }
      else if (on) Object.assign(alertas.get(chave), { msg: dados.msg });
      else if (!on && alertas.has(chave)) { alertas.delete(chave); ev.push({ ts: Date.now(), tomada: dados.id, tipo: 'alerta-fim', detalhe: '' }); }
    }

    let fimCicloAte = 0, picoAr = 1500;
    function alvo(t, s) {
      const c = s % 90;   // ciclo de 90 s das "cenas" da demonstração
      switch (t.id) {
        case 'geladeira': {
          const forcado = c >= 58 && c < 76;   // motor "sem desligar" (alerta de consumo fora do padrão)
          const motor = forcado || (s % 60) < 40;
          return motor ? 104 + 10 * Math.sin(s / 3) + Math.random() * 6 : 2.4 + Math.random() * 0.4;
        }
        case 'ar': {
          const pico = c >= 14 && c < 34;
          return pico ? 1640 + 60 * Math.sin(s / 2) + Math.random() * 40 : 1050 + 160 * Math.sin(s / 11) + Math.random() * 50;
        }
        case 'pc': return 190 + 70 * Math.sin(s / 7) + 40 * Math.sin(s / 2.3) + Math.random() * 25;
        case 'lavar': {
          const k = s % 120;
          if (k < 50) return 380 + 140 * Math.sin(s / 1.7) + Math.random() * 60;   // lavando
          if (k < 70) return 230 + 60 * Math.random();                           // centrifugando
          return 1.2 + Math.random() * 0.6;                                      // parada
        }
        case 'tv': return 88 + 4 * Math.sin(s / 5) + Math.random() * 2;
      }
      return 0;
    }

    function passo() {
      const s = Math.floor((Date.now() - inicio) / 1000);
      const c = s % 90;
      // TV perde o sinal por alguns segundos a cada 3 ciclos (mostra o "reconectando")
      const tv = porId.tv, tvFora = (Math.floor(s / 90) % 3 === 1) && c >= 40 && c < 49;
      if (tvFora && tv.online) { tv.online = false; tv.conexao = { estado: 'reconectando', foraDesde: Date.now(), tentativas: 0 }; ev.push({ ts: Date.now(), tomada: 'tv', tipo: 'sem-sinal', detalhe: 'reconectando' }); }
      if (tvFora) tv.conexao.tentativas = Math.min(9, 1 + Math.floor((c - 40) / 3));
      if (!tvFora && !tv.online) { tv.online = true; tv.conexao = { estado: 'online', foraDesde: 0, tentativas: 0 }; ev.push({ ts: Date.now(), tomada: 'tv', tipo: 'voltou', detalhe: '' }); }

      tomadas.forEach((t) => {
        const a = t.ligada ? alvo(t, s) : 0;
        t.w = Math.max(0, t.w + (a - t.w) * (t.w === 0 && a > 0 ? 0.6 : 0.4));
        if (!t.ligada) t.w = 0;
        t.v = Math.round((126.4 + Math.sin(s / 13 + t.id.length) * 1.3 + Math.random() * 0.4) * 10) / 10;
        t.ma = Math.round(t.w / t.v * 1000);
        if (t.online) {
          const wh = t.w * ACELERA / 3600;
          t.hojeWh += wh; extra[t.id] += wh; t.ts = Date.now();
        }
      });

      // alertas (mesmos textos do app)
      const ar = porId.ar, gel = porId.geladeira, lav = porId.lavar;
      alerta('pico:ar', ar.online && ar.ligada && ar.w > picoAr, { id: 'ar', nome: ar.nome, tipo: 'pico', nivel: 'medio', msg: `${ar.nome} em pico: ${Math.round(ar.w)} W (limite ${Math.round(picoAr)} W)` });
      const continuo = gel.ligada && c >= 62 && c < 78;
      const minutos = 128 + (c - 62) * 2;
      alerta('continuo:geladeira', continuo, { id: 'geladeira', nome: gel.nome, tipo: 'continuo', nivel: 'medio', msg: `${gel.nome} com o motor ligado direto há 2 h ${pad(minutos - 120)} min — acima do normal dos últimos dias (até 95 min). Confira se a porta está bem fechada.` });
      alerta('protegida:geladeira', !gel.ligada, { id: 'geladeira', nome: gel.nome, tipo: 'protegida-desligada', nivel: 'alto', msg: `${gel.nome} está DESLIGADA` });
      const k = s % 120;
      if (lav.ligada && k === 72 && s > 0) fimCicloAte = Date.now() + 22000;
      alerta('fim-ciclo:lavar', lav.ligada && Date.now() < fimCicloAte, { id: 'lavar', nome: lav.nome, tipo: 'fim-ciclo', nivel: 'info', msg: `${lav.nome} terminou o ciclo` });
      alerta('sem-sinal:tv', !tv.online && c >= 44, { id: 'tv', nome: tv.nome, tipo: 'sem-sinal', nivel: 'medio', msg: `${tv.nome} sem sinal há 1 min` });

      ouvintes.forEach((f) => { try { f(api.estado()); } catch (e) { /* ignora */ } });
    }

    function precoEfetivo() {
      const f = tarifa.faixas.filter((x) => x.precoKwh != null);
      const base = f.length ? (tarifa.faixaRateio === 'primeira' ? f[0].precoKwh : f[f.length - 1].precoKwh) : 0;
      return base + (tarifa.bandeiras[tarifa.bandeiraAtual] || 0);
    }

    const api = {
      tomadas: TOMADAS,
      estado() {
        return {
          agora: Date.now(), coletor: 'Celular central', tempoReal: true, tarifa: precoEfetivo(),
          alertas: [...alertas.values()].map((a) => ({ chave: a.chave, nome: a.nome, tipo: a.tipo, nivel: a.nivel, msg: a.msg, desde: a.desde })),
          tomadas: tomadas.map((t) => ({ id: t.id, nome: t.nome, online: t.online, ligada: t.ligada, w: t.online ? Math.round(t.w * 10) / 10 : 0, v: t.v, ma: t.ma, ts: t.ts, hojeWh: t.hojeWh, conexao: Object.assign({}, t.conexao) })),
        };
      },
      ligar(id, ligada) {
        const t = porId[id]; if (!t || !t.online) throw new Error('tomada sem sinal');
        if (t.ligada !== ligada) { t.ligada = ligada; ev.push({ ts: Date.now(), tomada: id, tipo: ligada ? 'ligada' : 'desligada', detalhe: 'pelo app' }); }
        if (!ligada) t.w = 0;
        passoSemTempo();
        return api.estado();
      },
      relatorio(de, ate) {
        const dias = [], horas = [];
        const lim = iso(new Date(Date.now() - INICIO_DIAS * 864e5));
        const agora = new Date(), hIso = iso(agora), hAgora = agora.getHours();
        for (let d = deIso(de); iso(d) <= ate; d.setDate(d.getDate() + 1)) {
          const di = iso(d);
          if (di < lim || di > hIso) continue;
          TOMADAS.forEach((t) => {
            let tot = 0;
            for (let h = 0; h < 24; h++) {
              let wh;
              if (di === hIso) {
                if (h > hAgora) break;
                if (h < horaCarga) wh = whHora(t.id, di, h);
                else if (h === horaCarga) wh = whHora(t.id, di, h) * frac + (horaCarga === hAgora ? extra[t.id] : 0);
                else wh = h === hAgora ? extra[t.id] : 0;
              } else wh = whHora(t.id, di, h);
              if (wh > 0) { horas.push([di, h, t.id, Math.round(wh * 10) / 10]); tot += wh; }
            }
            if (tot > 0) dias.push([di, t.id, Math.round(tot)]);
          });
        }
        return { dias, horas };
      },
      alertasPainel() { return { ativos: api.estado().alertas, eventos: eventos() }; },
      tarifa() { return Object.assign(JSON.parse(JSON.stringify(tarifa)), { precoKwhEfetivo: precoEfetivo() }); },
      salvarTarifa(t) { const c = JSON.parse(JSON.stringify(t)); delete c.precoKwhEfetivo; tarifa = c; return api.tarifa(); },
      regras() { return JSON.parse(JSON.stringify(regras)); },
      salvarRegras(o) {
        regras = JSON.parse(JSON.stringify(o));
        const p = regras && regras.tomadas && regras.tomadas.ar && regras.tomadas.ar.picoW;
        picoAr = typeof p === 'number' && p > 0 ? p : 1e9;
        return { ok: true };
      },
      acessoAbrir() { return { codigo: String(100000 + Math.floor(Math.random() * 900000)), validoMin: 10 }; },
      acessoLista() { return acessos.slice(); },
      acessoRevogar(id) { acessos = acessos.filter((a) => a.id !== id); return { ok: true }; },
      parearAbrir() { return { codigo: String(100000 + Math.floor(Math.random() * 900000)) }; },
      aoMudar(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
    };
    function passoSemTempo() { ouvintes.forEach((f) => { try { f(api.estado()); } catch (e) { /* ignora */ } }); }

    // primeiro passo já com valores perto do alvo
    tomadas.forEach((t) => { t.w = alvo(t, 0); });
    passo();
    setInterval(passo, 1000);
    return api;
  }

  g.SimTomadas = { criar, iso, deIso };
})(window);

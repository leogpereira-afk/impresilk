// sw.js — Service worker: deixa o app abrir offline (casca/shell em cache).
// Os DADOS continuam sincronizando pela fila do store.js; aqui só cuidamos
// dos arquivos estáticos para o app carregar sem internet.
const CACHE = 'impresilk-shell-v219';
// ?v= nos arquivos do shell: a CDN do GitHub Pages (Fastly) segurou um casa.js
// velho por mais de uma hora depois do deploy (14/09/2026) enquanto servia os
// outros novos. Com a versão na URL, cada publicação é um endereço novo para a
// CDN. Regra de deploy: CACHE aqui, APP_VERSAO no config.js e o ?v= no
// index.html/equipe.html sobem JUNTOS.
const SHELL = [
  'fluxo-pcp.css?v=v219', 'fluxo-pranchas.js?v=v219', 'fluxo-visitas.js?v=v219', 'fluxo-pcp.js?v=v219',
  'silk-design.css?v=v219', 'silk-compacto.webp', 'silk-cenas.webp', 'rotas.css?v=v219', 'rotas.js?v=v219', 'rotas-ui.js?v=v219', 'rotas-sync.js?v=v219', 'rotas-equipe.js?v=v219', 'rotas-equipe.css?v=v219',
  './', 'index.html', 'equipe.html', 'ranking.html', 'posto.html', 'ranking.js?v=v219', 'ranking.css?v=v219', 'performance-dashboards.js?v=v219', 'performance-dashboards.css?v=v219', 'styles.css?v=v219', 'performance-layout.css?v=v219',
  'config.js?v=v219', 'logo.js?v=v219', 'frases.js?v=v219', 'privacidade-valores.js?v=v219', 'store.js?v=v219', 'entrada-google.js?v=v219', 'auth.js?v=v219', 'operacao.js?v=v219', 'operacao-revisao.js?v=v219', 'divisao.js?v=v219', 'regras.js?v=v219', 'entrega-item.js?v=v219', 'conferencia-entrega.js?v=v219', 'conferencia-entrega-ui.js?v=v219', 'controle-entrega-ui.js?v=v219', 'diagnostico-itens.js?v=v219', 'alertas-sync.js?v=v219', 'relatorios-pcp.js?v=v219', 'app.js?v=v219', 'casa.js?v=v219', 'demandas.js?v=v219', 'demandas.css?v=v219', 'comissao.js?v=v219', 'comissao-ui.js?v=v219', 'performance.js?v=v219', 'perdas.js?v=v219', 'alocacao-ui.js?v=v219', 'lote.js?v=v219', 'entregas-os.js?v=v219', 'relatorios-entregas.js?v=v219', 'equipe.js?v=v219',
  'pwa219.js?v=v219', 'pwa219.css?v=v219', 'manifest.json', 'icon.svg', 'favicon.svg',
  // Logos das 10 equipes (29/09/2026): arquivo do site, não da configuração.
  'equipe-aguia.webp', 'equipe-leao.webp', 'equipe-pantera.webp', 'equipe-lobo.webp', 'equipe-tigre.webp', 'equipe-falcao.webp', 'equipe-carcara.webp', 'equipe-onca.webp', 'equipe-lobo-guara.webp', 'equipe-touro.webp'
];

// O empacotador assina os bytes finais, inclusive o HTML de cada entrada.
// Sem mapa ou suporte a integridade, mantém a recarga integral da origem.
const INTEGRIDADE = null;

async function gravarNucleo(c, core) {
  if (!INTEGRIDADE || !('integrity' in Request.prototype)) {
    await c.addAll(core.map(u => new Request(u, { cache: 'reload' })));
    return;
  }
  const pedidos = core.map(u => {
    const integrity = INTEGRIDADE[u];
    if (!integrity) throw Error('Arquivo da casca sem integridade: ' + u);
    // A página acabou de carregar vários dos scripts e estilos. Os endereços
    // sem versão continuam pedindo atualização mesmo dentro do max-age.
    return new Request(u, { integrity, cache: u.includes('?v=') ? 'default' : 'reload' });
  });
  try {
    await c.addAll(pedidos);
  } catch {
    // Só no erro, identificar sem rede o que falta ou não bate com o mapa.
    // O segundo addAll revalida a integridade inclusive nos acertos. Se
    // falhar, não há ativação parcial nem exclusão da versão anterior.
    const segunda = await Promise.all(pedidos.map(async pedido => {
      try {
        const local = await fetch(new Request(pedido, { mode: 'same-origin', cache: 'only-if-cached' }));
        if (local.ok) return new Request(pedido, { cache: 'force-cache' });
      } catch { /* divergente ou ausente */ }
      return new Request(pedido, { cache: 'reload' });
    }));
    await c.addAll(segunda);
  }
}

// Grava a casca da versão. Usado no install e para recompor o cache quando
// outro sistema da mesma origem o apagou (ver o fetch).
async function guardarCasca() {
  const c = await caches.open(CACHE);
  // Assets locais (core): addAll — se algum falhar, o install aborta e o
  // cache da versão anterior (íntegro) continua valendo. Antes, o allSettled
  // aceitava um shell incompleto e o activate apagava o cache bom.
  // CDN: allSettled — falha de rede externa não bloqueia a instalação.
  const core = SHELL.filter(u => !u.startsWith('http'));
  const cdn  = SHELL.filter(u => u.startsWith('http'));
  await gravarNucleo(c, core);
  await Promise.allSettled(cdn.map(u => c.add(u)));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await guardarCasca();
    // A publicação de originais não tem o mapa do empacotador. Uma
    // resposta HTTP 200 ainda pode ser a página ou configuração antiga.
    // Confira o lote local antes de substituir a instalação em uso.
    if (!INTEGRIDADE) {
      const c = await caches.open(CACHE);
      const versao = CACHE.split('-').pop();
      const config = 'config.js?v=' + versao;
      try {
        for (const url of [config, './', 'index.html', 'equipe.html', 'ranking.html', 'posto.html']) {
          const arquivo = await c.match(url);
          const texto = arquivo && await arquivo.text();
          const bate = texto && (url === config
            ? /const APP_VERSAO = '([^']+)'/.exec(texto)?.[1] === versao
            : texto.includes('src="' + config + '"') &&
              [...texto.matchAll(/(?:src|href)="[^"]+\?v=(v\d+)"/g)].every(m => m[1] === versao));
          if (!bate) throw Error('Versão incompatível no cache de ' + url);
        }
      } catch (erro) {
        await caches.delete(CACHE);
        throw erro;
      }
    }
    self.skipWaiting();
  })());
});

// Página guardada para a navegação: a própria, senão a casca da versão.
async function paginaGuardada(req) {
  return (await caches.match(req, { cacheName: CACHE, ignoreSearch: true })) ||
         (await caches.match('index.html', { cacheName: CACHE })) ||
         (await caches.match('equipe.html', { cacheName: CACHE }));
}

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('impresilk-shell-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nunca cachear a API: o dado tem que ser o do momento (offline é a fila do
  // store.js que resolve). O backend é o Supabase.
  if (url.origin !== location.origin || req.headers?.has('authorization')) return;
  // A mesma origem hospeda outros sistemas. Só a casca do PCP pode ser
  // atendida pelo worker, nunca um anexo, outra aplicação ou uma API.
  const base = self.registration?.scope;
  const nome = base && url.pathname.slice(new URL(base).pathname.length);
  if (base && (!url.href.startsWith(base) || !SHELL.some(item => item.split('?')[0] === (nome || './')))) return;

  // Network-first: online pega a versão nova e atualiza o cache;
  // offline cai no cache (e a navegação volta para o index/equipe).
  e.respondWith((async () => {
    /* SINAL FRACO NÃO É SEM SINAL. O cache só entrava quando a rede FALHAVA;
       com uma barra ela não falha, fica pendurada, e o instalador via tela
       branca na frente do cliente com o app inteiro guardado no celular.
       Arquivo com versão no endereço não muda dentro da versão: vem do cache
       direto. A página corre contra 3 s e, se a rede demorar, abre com a
       guardada; a versão nova continua chegando pelo install do sw.js novo. */
    if (url.origin === location.origin && url.searchParams.has('v')) {
      const guardado = await caches.match(req, { cacheName: CACHE });
      if (guardado) return guardado;
    }
    const rede = fetch(req);
    if (req.mode === 'navigate') {
      const lenta = await Promise.race([
        rede.then(() => false, () => false),
        new Promise(r => setTimeout(() => r(true), 3000))
      ]);
      if (lenta) {
        const pagina = await paginaGuardada(req);
        // Sem nada guardado, esperar a rede ainda é melhor que a tela de erro.
        if (pagina) { rede.catch(() => {}); return pagina; }
      }
    }
    try {
      const fresh = await rede;
      /* O HTML NÃO ENTRA NO CACHE DE UMA VERSÃO ANTIGA.
         Os .js/.css entram no SHELL com `?v=vNN`, mas o index.html/equipe.html
         entram sem versão — e este `put` gravava QUALQUER resposta no cache da
         versão ATIVA. Bastava abrir o app depois de um deploy para o index novo
         (que pede os scripts da versão NOVA) ser gravado por cima do antigo
         dentro do cache VELHO, que só tem os scripts da anterior. Sem internet o
         app abria MORTO: HTML de uma versão, scripts de outra, sem CSS e sem
         aviso. Navegação agora só vem do SHELL da própria versão. */
      if (fresh && fresh.ok && req.mode !== 'navigate' && nome && !nome.endsWith('.html') && SHELL.includes(nome + url.search) && !INTEGRIDADE) {
        const c = await caches.open(CACHE);
        await c.put(req, fresh.clone()).catch(() => {});
      }
      /* CACHE APAGADO POR OUTRO SISTEMA DA MESMA ORIGEM. RH, Brief, DRE e
         Compras moram em leogpereira-afk.github.io e, ao ativar, apagam todo
         cache que não é o deles, inclusive este. A navegação não volta ao
         cache (ver acima), então o PCP ficava só com internet até a próxima
         versão. Página que veio da rede e casca faltando: grava de novo. */
      if (req.mode === 'navigate' && fresh && fresh.ok) {
        const recompor = (async () => {
          try { if (!(await caches.match('equipe.html', { cacheName: CACHE }))) await guardarCasca(); } catch {}
        })();
        try { e.waitUntil(recompor); } catch { /* navegador que não estende: roda mesmo assim */ }
      }
      return fresh;
    } catch {
      const cached = await caches.match(req, { cacheName: CACHE });
      if (cached) return cached;
      if (req.mode === 'navigate') return (await paginaGuardada(req)) || Response.error();
      /* ÚLTIMO RECURSO: o mesmo arquivo de outra versão.
         Se o install da versão nova abortou (o addAll é tudo-ou-nada e uma
         queda de rede basta), o HTML pode pedir `casa.js?v=<versão nova>`
         enquanto o cache só tem `?v=<versão anterior>`. (Sem os colchetes
         aqui, a troca de versão do deploy reescreve este comentário junto e
         as duas pontas viram a MESMA versão -- foi o que aconteceu durante
         várias publicações, até setembro de 2026, e deixava a explicação sem
         sentido nenhum.) `caches.match` casa a URL inteira, então isso
         dava miss e `Response.error()` — tela branca, calada, na fábrica.
         Servir o arquivo da versão anterior deixa o app ABRIR; a tarja de
         versão nova avisa para recarregar assim que houver internet. */
      const deOutraVersao = await caches.match(req, { cacheName: CACHE, ignoreSearch: true });
      if (deOutraVersao) return deOutraVersao;
      return Response.error();
    }
  })());
});

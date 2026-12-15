// store.js — Camada única de persistência e sincronização
// Todo acesso a dado passa por aqui. Depende de config.js (TOKEN).

const STORE = (() => {
  // ── Chaves localStorage ────────────────────────────────────────────────────
  const K = {
    OS:         'impresilk_inst_os',
    CFG:        'impresilk_inst_cfg',
    USER:       'impresilk_inst_user',
    INSTALADOR: 'impresilk_inst_instalador',
    FILA:       'impresilk_inst_fila',
    CONFERIR:   'impresilk_inst_conferir_edicoes',
    LASTSYNC:   'impresilk_inst_lastsync',
    VALORES:    'impresilk_inst_valores',
    ELENCO:     'impresilk_inst_elenco',
    ENTREGUES:  'impresilk_inst_entregues',
    CURSOR:     'impresilk_inst_cursor_v2',   // carimbo do servidor do ultimo pull
    CFGCONFLITO:'impresilk_inst_cfgconflito',
    CFGVER:     'impresilk_inst_cfgver',   // versao da config que o aparelho tem
    ALOCDESC:   'impresilk_inst_alocdescarte', // divisões de equipe recusadas pelo servidor (aviso fixo, F08)
    ENTDESC:    'impresilk_inst_entdescarte'   // marcas de entrega por item recusadas pelo servidor (aviso fixo, E4)
  };
  // O que o aparelho GUARDA: abertas + finalizadas nos ultimos N dias (ordem do
  // dono, 14/09/2026). O resto so vem por busca. E a unica regua: o servidor
  // recebe este numero, nao tem o dele.
  const JANELA_LOCAL_DIAS = 60;

  // ── IndexedDB (fotos) ──────────────────────────────────────────────────────
  let _db = null;
  // Outra aba apagou ou atualizou a base (ver onversionchange): esta aba ficou
  // com a sessão anterior na memória e não reabre a base para não regravá-la.
  let _baseFechada = false;

  function _openDB() {
    if (_db) return Promise.resolve(_db);
    if (_baseFechada) return Promise.reject(new Error('A base deste app foi trocada em outra aba. Recarregue a página.'));
    return new Promise((resolve, reject) => {
      // Versão 2: entrou o armazém 'os'. Ver "O CACHE DAS O.S MORA AQUI".
      const req = indexedDB.open('impresilk_inst', 2);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('fotos')) db.createObjectStore('fotos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('os'))    db.createObjectStore('os');
      };
      req.onsuccess = e => {
        const db = e.target.result;
        _db = db;
        /* OUTRA ABA PEDIU A BASE: SOLTAR A CONEXÃO. Sair ou autorizar o
           aparelho para outra pessoa apaga a base (limparCache), e a gestão
           aberta em outra aba segurava a conexão: o delete ficava bloqueado e
           todo open seguinte esperava atrás dele. A foto não terminava de
           gravar e o cache das O.S parava de ir para o disco. Esta aba não
           reabre a base depois disso: ela guarda na memória as O.S da sessão
           que saiu, e regravá-las na base nova as entregaria ao próximo
           crachá. A tela recebe 'base-trocada' para pedir a recarga. */
        db.onversionchange = () => {
          try { db.close(); } catch {}
          if (_db === db) _db = null;
          _baseFechada = true;
          _notifyListeners('base-trocada', {});
        };
        resolve(db);
      };
      req.onerror   = e => reject(e.target.error);
    });
  }

  async function putFoto(id, base64, mime) {
    const db = await _openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('fotos', 'readwrite');
      tx.objectStore('fotos').put({ id, base64, mime: mime || 'image/jpeg' });
      tx.oncomplete = resolve;
      tx.onerror    = e => reject(e.target.error);
    });
  }

  async function getFoto(id) {
    const db = await _openDB();
    return new Promise((resolve, reject) => {
      const tx  = db.transaction('fotos', 'readonly');
      const req = tx.objectStore('fotos').get(id);
      req.onsuccess = e => resolve(e.target.result || null);
      req.onerror   = e => reject(e.target.error);
    });
  }

  async function delFoto(id) {
    /* FOTO APAGADA ANTES DE SUBIR LEVA JUNTO O ENVIO PENDENTE. Sem sinal, o
       instalador tirava a foto, via que ficou ruim e tocava no ×: o arquivo
       saía do aparelho, mas o putPhoto ficava na fila para sempre (não havia
       o que enviar). O indicador ficava em ⏳ e "Sair" e "autorizar para outra
       pessoa" recusavam sem saída. A foto nunca chegou ao servidor, então não
       há o que apagar lá. */
    const q = getQueue();
    if (q.some(x => x.action === 'putPhoto' && x.fileId === id)) {
      _gravarFila(q.filter(x => !(x.action === 'putPhoto' && x.fileId === id)));
      _failCount.delete('putPhoto:' + id);
    }
    const db = await _openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('fotos', 'readwrite');
      tx.objectStore('fotos').delete(id);
      tx.oncomplete = resolve;
      tx.onerror    = e => reject(e.target.error);
    });
  }

  // ── localStorage helpers ───────────────────────────────────────────────────
  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  }

  // Devolve se gravou: quem guarda o que não pode se perder (a fila) precisa
  // saber, em vez de seguir como se tivesse gravado.
  function lsSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      if (e && e.name === 'QuotaExceededError') {
        console.error('[store] QuotaExceededError em', key);
        _notifyListeners('quota', { chave: key });
      }
      return false;
    }
  }

  // ── O CACHE DAS O.S MORA AQUI (memória + IndexedDB) ───────────────────────
  //
  // POR QUE SAIU DO localStorage (07/09/2026): o localStorage é de ~5 MB POR
  // ORIGEM -- e todos os sistemas da casa moram na MESMA origem
  // (leogpereira-afk.github.io/painel, /impresilk, /rh, ...), então dividem o
  // mesmo cofre. Só as O.S do PCP já ocupavam 1,5 MB. Quando o cofre enchia,
  // `lsSet` levava QuotaExceededError, o cache NÃO era gravado, e o app abria
  // vazio a cada recarga: era o "entra e não puxa os dados". O IndexedDB do
  // mesmo aparelho oferece ~2,7 GB.
  //
  // getAllOS() continua SÍNCRONO (27 chamadas espalhadas pelo app contam com
  // isso): a lista vive em memória e o IndexedDB é só a cópia em disco,
  // gravada logo depois. Quem precisa da lista já carregada no boot chama
  // STORE.pronto().
  let _osMem   = null;   // null = ainda não carregado do disco
  let _osTimer = null;
  let _semIDB  = false;  // navegador sem IndexedDB (aba privada): usa localStorage

  function leituraAutorizada(v) {
    const papel=getUser()?.papel;
    return papel && !['admin','pcp'].includes(papel) && typeof PRIVACIDADE_VALORES!=='undefined' ? PRIVACIDADE_VALORES.podar(v) : v;
  }
  /* A PODA UMA VEZ POR VERSÃO DA LISTA (M32 da auditoria de 11/10/2026): para
     quem não é gestão, cada getAllOS e cada getOS copiava e podava a lista
     inteira (cerca de 700 O.S.), e a tela chama isso dentro de laços: o
     tablet da montagem ficava lento. Agora a cópia podada é feita uma vez por
     versão da lista (_osVersao, que toda gravação sobe) e por papel, e as
     leituras seguintes devolvem a mesma cópia, como a gestão já recebia a
     mesma lista. O que a poda tira continua sem descer: a cópia nasce da
     poda e quem grava devolve a lista à _setAllOS, que sobe a versão. */
  let _podaMemo = { lista: null, versao: -1, papel: '', saida: null };
  function getAllOS() {
    if (_osMem) {
      const papel = getUser()?.papel;
      if (!papel || ['admin','pcp'].includes(papel) || typeof PRIVACIDADE_VALORES === 'undefined') return _osMem;
      if (_podaMemo.lista !== _osMem || _podaMemo.versao !== _osVersao || _podaMemo.papel !== papel)
        _podaMemo = { lista: _osMem, versao: _osVersao, papel, saida: PRIVACIDADE_VALORES.podar(_osMem) };
      return _podaMemo.saida;
    }
    return leituraAutorizada(lsGet(K.OS, []));   // antes do pronto(), ou sem IndexedDB
  }

  // Grava a lista no IndexedDB. Agrupa rajadas (o pull chama _setAllOS várias
  // vezes seguidas) para não escrever a lista inteira a cada mexida.
  function _persistirOS() {
    if (_osTimer) clearTimeout(_osTimer);
    _osTimer = setTimeout(() => { _osTimer = null; _gravarOSAgora(); }, 250);
  }

  async function _gravarOSAgora(lista = _osMem || []) {
    if (_baseFechada) return;
    if (_semIDB) { lsSet(K.OS, lista); return; }
    try {
      const db = await _openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('os', 'readwrite');
        tx.onabort = () => reject(tx.error || new Error('Gravação da lista interrompida'));
        tx.objectStore('os').put(lista, 'lista');
        tx.oncomplete = resolve;
        tx.onerror    = e => reject(e.target.error);
      });
    } catch (e) {
      // Disco cheio de verdade (ou IndexedDB indisponível): avisa a tela em
      // vez de perder a gravação em silêncio, como acontecia antes.
      console.error('[store] falha ao gravar as O.S no IndexedDB', e);
      if (!_baseFechada) _notifyListeners('quota', null);
    }
  }

  // A fila é comum ao aparelho. Identifique a sessão que produziu a edição,
  // sem guardar o crachá e sem usar o nome de exibição como identificador.
  function _autorLocalOS() {
    const d = typeof AUTH !== 'undefined' && typeof AUTH.dono === 'function' && AUTH.dono({aceitarVencido:true});
    if (!d || !d.papel || !(d.id || d.usuario) || (d.vencido && d.papel !== 'montagem')) return null;
    return { chave: JSON.stringify([d.papel, d.id || null, d.id ? null : d.usuario, !!d.montagemIndividual]),
      gestao: d.papel === 'admin' || d.papel === 'pcp' };
  }

  // A gestão pode concluir o envio da montagem ao reautorizar o celular
  // (equipe.js). Em outro perfil a edição fica na fila do autor.
  function _podeTransmitirPendencia(item) {
    if (!item.autorLocal) return true;
    const autor = _autorLocalOS();
    if (item.autorLocal === autor?.chave) return true;
    if (!autor?.gestao) return false;
    try { return JSON.parse(item.autorLocal)[0] === 'montagem'; }
    catch { return false; }
  }

  // O lote anterior à identificação local pode conter uma edição mais nova
  // que o disco. A ficha nunca usa o texto da fila nem assume a sua autoria.
  // Se a resposta do envio for mais recente, aguarde a cópia lida do servidor.
  // Conserve o aviso entre a confirmação e a próxima leitura da lista,
  // mesmo ao fechar a aba. Apenas o identificador e o horário antigo.
  const _conferirEdicaoAnterior = new Map();
  // Cartões que atualizam a própria referência antes de chamar saveOS
  // recebem uma cópia até a leitura segura da ordem anterior.
  const _leituraIsolada = new Set();
  function _lerAvisos() {
    const pares = lsGet(K.CONFERIR, []);
    return new Map(Array.isArray(pares) ? pares.filter(p => Array.isArray(p) && p.length === 2) : []);
  }
  function _registrarAviso(id, instante) {
    const avisos = _lerAvisos();
    if (instante === null) {
      avisos.delete(id); _conferirEdicaoAnterior.delete(id); _leituraIsolada.delete(id);
    } else {
      avisos.set(id, instante); _conferirEdicaoAnterior.set(id, instante); _leituraIsolada.add(id);
    }
    if (avisos.size) lsSet(K.CONFERIR, [...avisos]);
    else { try { localStorage.removeItem(K.CONFERIR); } catch {} }
  }
  function avisoEdicaoAnterior(id, fila = getQueue()) {
    if (!id) return '';
    if (Array.isArray(fila) && fila.some(x => x?.action === 'upsert' && x.os?.id === id && !x.autorLocal)) {
      return 'Há uma alteração sem autoria confirmada. Sincronize no perfil de origem e atualize a lista antes de editar esta ficha.';
    }
    const instante = _lerAvisos().get(id) ?? _conferirEdicaoAnterior.get(id);
    if (instante != null) {
      const atual = getOS(id);
      if (!atual || !(+new Date(atual.atualizadoEm || 0) > +new Date(instante || 0))) {
        return 'Envio confirmado. Atualize a lista antes de editar esta ficha.';
      }
      _registrarAviso(id, null);
    }
    return '';
  }

  // Ao fechar a ficha, saveOS já gravou a fila mas os 250 ms da lista podem
  // não ter passado. A próxima edição não pode partir daquela cópia antiga.
  // Só a entrada local do mesmo perfil substitui a ficha. A fila, inclusive
  // a anterior a este controle de autoria, conserva o envio e a recusa.
  async function _retomarOSPendentes() {
    const fila = getQueue();
    if (!Array.isArray(fila) || _baseFechada) return;
    for (const id of _lerAvisos().keys()) _leituraIsolada.add(id);
    for (const item of fila) {
      if (item?.action === 'upsert' && item.os?.id && !item.autorLocal) _leituraIsolada.add(item.os.id);
    }
    const edicoes = fila.filter(x => x?.action === 'upsert' && x.os?.id && x.autorLocal);
    if (!edicoes.length) return;
    const autor = _autorLocalOS();
    const excluidas = new Set(fila.filter(x => x?.action === 'delete').map(x => x.id));
    const indice = new Map(_osMem.map((o, i) => [o.id, i]));
    const alheias = new Set();
    let mudou = false;
    for (const item of edicoes) {
      const {id} = item.os;
      if (item.autorLocal !== autor?.chave) { alheias.add(id); continue; }
      if (excluidas.has(id) || item.os.apagado) continue;
      const i = indice.get(id), atual = _osMem[i];
      if (atual && _revMaisNova(atual, item.os)) continue;
      if (!autor.gestao && typeof PRIVACIDADE_VALORES === 'undefined') continue;
      if (atual) _camposDoServidor(atual, item.os);
      const os = autor.gestao ? item.os : PRIVACIDADE_VALORES.podar(item.os);
      if (atual) {
        if (JSON.stringify(atual) === JSON.stringify(os)) continue;
        _osMem[i] = os;
      } else {
        indice.set(id, _osMem.length);
        _osMem.push(os);
      }
      mudou = true;
    }
    if (mudou || alheias.size) _osVersao++;
    // A cópia recuperada deve sobreviver mesmo que a fila seja confirmada e
    // a tela feche de novo. O filtro de outra conta é só da leitura local.
    const lista = _osMem;
    if (alheias.size) _osMem = lista.filter(o => !alheias.has(o.id));
    if (mudou) await _gravarOSAgora(lista);
  }

  // Carrega o cache do disco. Roda uma vez, no boot. Se ainda houver lista no
  // localStorage (aparelho vindo da versão antiga), ela é a fonte desta vez:
  // migra para o IndexedDB e LIBERA o espaço no localStorage.
  let _prontoP = null;
  function pronto() {
    if (_prontoP) return _prontoP;
    _prontoP = (async () => {
      let doLS = null;
      try { doLS = JSON.parse(localStorage.getItem(K.OS) || 'null'); } catch { doLS = null; }
      try {
        const db = await _openDB();
        const daBase = await new Promise((resolve, reject) => {
          const tx  = db.transaction('os', 'readonly');
          const req = tx.objectStore('os').get('lista');
          req.onsuccess = e => resolve(e.target.result || null);
          req.onerror   = e => reject(e.target.error);
        });
        if (Array.isArray(doLS) && doLS.length) {
          // Migração: o que está no localStorage é o mais recente do aparelho.
          _osMem = doLS;
          await new Promise((resolve, reject) => {
            const tx = db.transaction('os', 'readwrite');
            tx.oncomplete = resolve;
            tx.onerror = e => reject(e.target.error);
            tx.onabort = () => reject(tx.error || new Error('Migração interrompida'));
            tx.objectStore('os').put(doLS, 'lista');
          });
          try { localStorage.removeItem(K.OS); } catch {}
          console.log('[store] cache das O.S migrado para o IndexedDB (' + doLS.length + ') e liberado do localStorage');
        } else {
          _osMem = Array.isArray(daBase) ? daBase : [];
        }
        // Fila que não coube no localStorage na sessão anterior (ver _gravarFila).
        const filaDisco = await new Promise(resolve => {
          const tx  = db.transaction('os', 'readonly');
          const req = tx.objectStore('os').get('fila');
          req.onsuccess = e => resolve(e.target.result || null);
          req.onerror   = () => resolve(null);
        });
        if (Array.isArray(filaDisco) && filaDisco.length) _restaurarFila(filaDisco);
      } catch (e) {
        // Sem IndexedDB: segue no localStorage, como antes.
        _semIDB = true;
        _osMem = Array.isArray(doLS) ? doLS : [];
        console.warn('[store] IndexedDB indisponível; cache das O.S segue no localStorage', e);
      }
      await _retomarOSPendentes();
      // Elenco (com as fotos do RH) também vem do disco no boot: `elenco()` é
      // síncrono e a mensagem do dia depende dele já preenchido.
      // PODADO PELO PAPEL DE AGORA, não pelo de quem gravou — ver _podarElenco.
      const doDisco = await _lerElencoDisco();
      if (doDisco && Array.isArray(doDisco.pessoas)) _elenco = _podarElenco(doDisco);
      else {
        // Aparelho vindo da versão que guardava o elenco no localStorage.
        const velho = lsGet(K.ELENCO, null);
        if (velho && Array.isArray(velho.pessoas)) { _elenco = _podarElenco(velho); _gravarElencoDisco(_elenco); }
      }
      if (!_semIDB) { try { localStorage.removeItem(K.ELENCO); } catch {} }   // idem: sem IDB, isto É o armazém
      // Entregues do ERP: também do disco. `entreguesMes()` é síncrono e a tela
      // de Entregas conta com o que já foi baixado antes de pedir mais ao ERP.
      const entrDisco = await _lerEntreguesDisco();
      if (entrDisco && typeof entrDisco === 'object') _entregues = entrDisco;
      const entrVelho = lsGet(K.ENTREGUES, null);   // aparelho vindo do localStorage
      if (entrVelho && typeof entrVelho === 'object') {
        for (const [k, v] of Object.entries(entrVelho)) if (!_entregues[k]) _entregues[k] = v;
        _persistirEntregues();
      }
      /* SÓ APAGA A CÓPIA VELHA SE HOUVER PARA ONDE MIGRAR. Em navegador sem
         IndexedDB (aba anônima, Safari com armazenamento bloqueado) o
         localStorage É o armazém: apagá-lo aqui varria, a cada boot, a lista de
         meses já carregada — e se a sessão terminasse sem um pull bem-sucedido
         (só olhou, ou estava sem rede), tudo se perdia. */
      if (!_semIDB) { try { localStorage.removeItem(K.ENTREGUES); } catch {} }
      /* ARMAZENAMENTO PERSISTENTE. Sem ele, o navegador pode despejar a origem
         inteira quando o aparelho aperta de espaço, e vão junto as fotos que
         ainda não subiram. No Chrome o pedido não abre pergunta nenhuma. */
      try {
        const st = typeof navigator !== 'undefined' && navigator.storage;
        if (st && st.persist && st.persisted) st.persisted().then(ja => ja || st.persist()).catch(() => {});
      } catch {}
      return _osMem;
    })();
    return _prontoP;
  }

  // Historico buscado sob demanda (Finalizados/Arquivados fora da janela local).
  // Nao vai para o disco: some ao recarregar, volta na proxima busca.
  const _osHistorico = new Map();
  function historico() { return leituraAutorizada([..._osHistorico.values()]); }
  // Da lista: a O.S. já podada da versão (M32). Do histórico buscado: podada aqui.
  function getOS(id) {
    const naLista = getAllOS().find(o => o.id === id);
    const os = naLista || leituraAutorizada(_osHistorico.get(id) || null);
    return os && _leituraIsolada.has(id) ? JSON.parse(JSON.stringify(os)) : os;
  }

  /* Conta as gravações da lista: quem guarda uma conta feita sobre ela (o
     índice das voltas do retorno antecipado, F17) sabe quando refazer, mesmo
     quando o saveOS troca a O.S. dentro da mesma lista. */
  let _osVersao = 0;
  function _setAllOS(arr) {
    _osMem = Array.isArray(arr) ? arr : [];
    _osVersao++;
    _persistirOS();
  }

  // Salva (cria ou atualiza) uma O.S offline-first
  function saveOS(os) { return _salvarOS(os, false); }
  function _salvarOS(os, resolvendoConflito) {
    // `fila` separa uma gravação da outra na fila (ver _removeFromQueue).
    const fila = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const pendentes = _enqueue({ action: 'upsert', os, fila }, resolvendoConflito);
    if (pendentes === false) return false;
    const all = getAllOS();
    const idx = all.findIndex(o => o.id === os.id);
    if (idx >= 0) all[idx] = os;
    else all.push(os);
    _setAllOS(all);
    // Sem rede, a fila que acabou de ser escrita já tem a contagem. Evite
    // abrir e decodificar todas as O.S. de novo a cada campo confirmado.
    if (!navigator.onLine) {
      if (!_syncing) _notifySync('offline', pendentes);
    } else trySync();
  }

  // ── CFG ───────────────────────────────────────────────────────────────────
  const CFG_DEFAULT = {
    instaladores: [],
    veiculos: [],
    responsaveis: [],
    gerentes_montagem: [],
    ferramentas: [],
    suprimentos: ['Álcool', 'Flanela', 'Estopa', 'Fita crepe', 'Silicone', 'Luvas', 'Sacos de lixo'],
    causas_retrabalho: ['Erro de medida', 'Erro de produção', 'Falha de fixação', 'Material danificado', 'Mudança do cliente', 'Local inadequado'],
    usuarios: [
      { nome: 'Leonardo',  papel: 'admin',     senha: 'admin'      },
      { nome: 'Admin',     papel: 'admin',     senha: 'admin'      },
      { nome: 'Comercial', papel: 'comercial',  senha: 'comercial'  }
    ],
    // Agenda de contatos/funcionários para envio rápido via WhatsApp
    funcionarios: [],   // { nome, departamento, numero }
    // Níveis de acesso configuráveis pelo admin (sobrepõem o padrão do app)
    niveis: null        // { papel: { abas:[...]|'*', editar:bool, cadastrar:bool } }
  };

  function getCFG() {
    return leituraAutorizada(Object.assign({}, CFG_DEFAULT, lsGet(K.CFG, {})));
  }

  function saveCFG(cfg) {
    const baseCfg = getCFG();
    lsSet(K.CFG, cfg);
    // `em` separa uma gravação da outra na fila (ver _enqueue e _removeFromQueue).
    _enqueue({ action: 'setCfg', cfg, baseCfg, em: Date.now() + '-' + Math.random().toString(36).slice(2, 8) });
    trySync();
  }

  // ── Fila offline ──────────────────────────────────────────────────────────
  /* A FILA NÃO SE PERDE CALADA QUANDO O localStorage ENCHE.
     Os sistemas da casa dividem os ~5 MB da mesma origem. Com o cofre cheio,
     `lsSet` engolia o erro e a ação do instalador não entrava na fila: o
     indicador dizia ✅, "Sair" deixava apagar a base e o check-in ou a
     finalização sumiam. Agora a fila que não coube fica em memória (getQueue
     lê dela, então o envio, o "Sair" e o limparCache enxergam o item) e ganha
     uma cópia no IndexedDB, que o pronto() devolve se o app fechar antes de o
     cofre abrir espaço. */
  let _filaMem = null;
  function getQueue() {
    // Cópia a cada leitura, como o localStorage faz: quem lê mexe no que leu.
    if (_filaMem) return JSON.parse(JSON.stringify(_filaMem));
    return lsGet(K.FILA, []);
  }

  function _gravarFila(q) {
    if (lsSet(K.FILA, q)) {
      if (_filaMem) { _filaMem = null; _filaNoDisco(null); }
      return true;
    }
    _filaMem = JSON.parse(JSON.stringify(q || []));
    _filaNoDisco(_filaMem);
    return false;
  }

  // Cópia da fila no IndexedDB só enquanto o localStorage recusa; null apaga.
  async function _filaNoDisco(q) {
    if (_semIDB) return;
    try {
      const db = await _openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('os', 'readwrite');
        if (q) tx.objectStore('os').put(q, 'fila'); else tx.objectStore('os').delete('fila');
        tx.oncomplete = resolve;
        tx.onerror    = e => reject(e.target.error);
      });
    } catch (e) { console.error('[store] fila sem cópia no IndexedDB', e); }
  }

  /* Boot: a cópia do IndexedDB É a fila. Ela só existe quando a última
     gravação no localStorage falhou, então a do localStorage é a última que
     coube, mais velha. Juntar as duas devolvia à fila o que já tinha sido
     aceito depois (a fila menor ainda não cabia e o localStorage ficava com a
     antiga), e o reenvio com o rev velho virava conflito contra a própria
     gravação. */
  function _restaurarFila(doDisco) {
    if (_gravarFila(doDisco)) _filaNoDisco(null);
  }

  function _enqueue(item, resolvendoConflito = false) {
    item = {...item, enfileiradoEm: item.enfileiradoEm || new Date().toISOString()};
    let q = getQueue();
    // A foto pode continuar na fila após a confirmação da ficha. Ela precisa
    // manter a autoria mesmo quando já não há um upsert com que compará-la.
    if (['upsert','putPhoto','deletePhoto'].includes(item.action)) {
      const autor = _autorLocalOS();
      if (autor) item.autorLocal = autor.chave;
    }
    function deOutroPerfil(anterior) {
      if (!anterior?.autorLocal || anterior.autorLocal === item.autorLocal) return false;
      _notifyListeners('item-pendente', { item, motivo: 'há uma edição de outro perfil. Sincronize com o perfil original antes de editar' });
      return true;
    }
    // Deduplica upserts da mesma O.S
    if (item.action === 'upsert') {
      const i = q.findIndex(x => x.action === 'upsert' && x.os.id === item.os.id);
      if (i >= 0 && deOutroPerfil(q[i])) return false;
      // A edição pode vir de lote ou de ficha já aberta. Revalide com a
      // mesma leitura da fila, sem sobrescrever um envio da versão anterior.
      if ((item.autorLocal || _leituraIsolada.has(item.os.id)) && !resolvendoConflito) {
        const aviso = avisoEdicaoAnterior(item.os.id, q);
        if (aviso) {
          _notifyListeners('item-pendente', {item, motivo: aviso});
          return false;
        }
      }
      if (i >= 0) { q[i] = {...item, enfileiradoEm:q[i].enfileiradoEm || item.enfileiradoEm}; _gravarFila(q); return q.length; }
    }
    // Quando deleta uma O.S, descarta upserts pendentes dela (não faz sentido
    // mandar uma versão "atualizada" de algo que vai ser apagado em seguida).
    if (item.action === 'delete') {
      q = q.filter(x => !(x.action === 'upsert' && x.os && x.os.id === item.id));
      // Se já existe um delete pra mesma id na fila, evita duplicar.
      if (q.some(x => x.action === 'delete' && x.id === item.id)) {
        _gravarFila(q);
        return;
      }
    }
    /* UMA CONFIGURAÇÃO NA FILA, NÃO UMA POR CLIQUE. Cada setCfg leva a
       configuração inteira duas vezes (cfg e baseCfg; com os logos das equipes,
       centenas de KB), e cada confirmação de participação empilhava mais um no
       localStorage que os sistemas da casa dividem. Fica o cfg do último com a
       base do primeiro: a mescla do servidor vê as duas mudanças juntas. Se o
       primeiro já estiver em voo, o trySync rebaseia este quando ele for aceito. */
    if (item.action === 'setCfg') {
      const i = q.findIndex(x => x.action === 'setCfg');
      if (i >= 0) { q[i] = Object.assign({}, item, { baseCfg: q[i].baseCfg || item.baseCfg, enfileiradoEm:q[i].enfileiradoEm || item.enfileiradoEm }); _gravarFila(q); return; }
    }
    // Deletar uma foto descarta o upload pendente dela (senão o servidor
    // recebe o put depois do delete e a foto "excluída" ressuscita lá).
    if (item.action === 'deletePhoto') {
      if (q.some(x => x.fileId === item.fileId && deOutroPerfil(x))) return false;
      q = q.filter(x => !(x.action === 'putPhoto' && x.fileId === item.fileId));
      const i = q.findIndex(x => x.action === 'deletePhoto' && x.fileId === item.fileId);
      if (i >= 0) {
        /* O MOTIVO NÃO SE PERDE (revisão da onda-w1-backup, R3). O pedido com o
           motivo da gestão troca, no mesmo lugar, o pedido da mesma foto que
           está na fila sem ele (app antigo, clique sem sinal, recusa refeita):
           descartar o novo mandava o sem motivo, o servidor recusava (403) e o
           motivo digitado sumia calado. Sem motivo, o que já está fica. */
        if (item.motivo && item.motivo !== q[i].motivo) q[i] = {...item, enfileiradoEm: q[i].enfileiradoEm || item.enfileiradoEm};
        _gravarFila(q);
        return;
      }
    }
    q.push(item);
    _gravarFila(q);
    return q.length;
  }

  // Assinatura estável de um item da fila (independe da referência do objeto).
  // Necessária porque getQueue() re-parseia o localStorage e cria objetos novos,
  // então comparar por referência (x !== item) nunca removeria nada.
  function _sigFila(item) {
    if (!item) return '';
    if (item.action === 'upsert')      return 'upsert:'  + (item.os && item.os.id);
    if (item.action === 'delete')      return 'delete:'  + item.id;
    if (item.action === 'putPhoto')    return 'putPhoto:' + item.fileId;
    if (item.action === 'deletePhoto') return 'deletePhoto:' + item.fileId;
    if (item.action === 'setCfg')      return 'setCfg';
    return JSON.stringify(item);
  }

  function _removeFromQueue(item) {
    const sig = _sigFila(item);
    let removido = false;
    const q = getQueue().filter(x => {
      if (!removido && _sigFila(x) === sig) {
        // Upsert: só remove se for a MESMA versão que foi enviada. Se o
        // usuário salvou de novo durante o envio, a fila contém uma versão
        // mais nova — mantê-la para o próximo ciclo (senão a edição feita
        // durante o sync em voo se perderia sem aviso).
        if (item.action === 'upsert' && x.os && item.os && x.os.atualizadoEm !== item.os.atualizadoEm) {
          return true;
        }
        /* O relógio sozinho não separa duas gravações do mesmo milissegundo
           (marcar e desfazer em seguida levam o mesmo atualizadoEm): a segunda
           saía da fila junto com a primeira e nunca chegava ao servidor. A
           senha `fila` de cada gravação desempata; item antigo sem ela segue
           pelo relógio. */
        if (item.action === 'upsert' && x.fila && item.fila && x.fila !== item.fila) return true;
        // Mesma regra para a configuração: a que foi salva durante o envio fica.
        if (item.action === 'setCfg' && x.em !== item.em) return true;
        // E para a foto: o pedido com motivo feito durante o envio do sem motivo fica (R3).
        if (item.action === 'deletePhoto' && (x.motivo || '') !== (item.motivo || '')) return true;
        removido = true;
        return false;
      }
      return true;
    });
    _gravarFila(q);
  }

  // ── Chamada à API ─────────────────────────────────────────────────────────
  async function api(body) {
    return apiFn('os', body);
  }

  // Chama uma função do backend (os, mubisys, …) com timeout.
  //
  // O endereço vem do config.js (API_BASE): Edge Functions do Supabase. O resto
  // do app continua pedindo 'os' e 'mubisys', e a tradução para o nome real
  // (API_FN) acontece aqui.
  async function apiFn(fn, body, timeoutMs = 15000) {
    // Timeout: em sinal fraco, navigator.onLine pode ser true mas o fetch trava.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const alvo = (typeof API_FN === 'object' && API_FN[fn]) || fn;
      const url = API_BASE + '/' + alvo;
      const res = await fetch(url, {
        method:  'POST',
        // Crachá lido na hora da chamada (muda quando a pessoa entra ou sai).
        headers: Object.assign(
          { 'Content-Type': 'application/json' },
          (typeof AUTH !== 'undefined' && AUTH.cracha && AUTH.cracha())
            ? { authorization: 'Bearer ' + AUTH.cracha() } : {}
        ),
        body:    JSON.stringify(body),
        signal:  ctrl.signal
      });
      if (!res.ok && res.status !== 409) {
        // Anexa o status (e o semSessao do corpo) para o sync distinguir
        // "sem internet" de "crachá recusado" — 401/403 é sessão, não item.
        let corpo = {};
        try { corpo = await res.json(); } catch { /* sem corpo */ }
        // A mensagem do servidor vai junto: "HTTP 403" não diz a quem clicou o
        // que houve, e é justamente ela que o aviso de recusa precisa mostrar.
        throw Object.assign(new Error((corpo && corpo.error) ? String(corpo.error) : 'HTTP ' + res.status), {
          status: res.status,
          semSessao: !!(corpo && corpo.semSessao),
          definitivo: !!(corpo && corpo.definitivo),
          servidor: (corpo && corpo.error) ? String(corpo.error) : ''
        });
      }
      const corpo = await res.json();
      // O servidor avisa quando o crachá guardado é de TOQUE NO NOME (só
      // registra a execução). O app da gestão não pode seguir com ele.
      if (fn === 'os' && corpo && corpo.soExecucao === true) _notifyListeners('so-execucao', {});
      return corpo;
    } finally {
      clearTimeout(timer);
    }
  }

  // ── Sync state ────────────────────────────────────────────────────────────
  let _syncing = false;
  let _syncListeners      = [];
  let _conflictListeners  = [];
  let _genericListeners   = {};

  function onSync(fn)     { _syncListeners.push(fn); }
  function onConflict(fn) { _conflictListeners.push(fn); }

  function _notifySync(status, pending) {
    _syncListeners.forEach(fn => { try { fn(status, pending); } catch {} });
  }

  // Versão do servidor mostrada no último conflito de cada O.S. Guardada para o
  // "Sobrescrever" poder reenviar com o rev que o servidor exibiu — reenviar com
  // o rev velho bateria no mesmo conflito para sempre.
  const _conflitoRemoto = new Map();

  function _notifyConflict(local, remote) {
    if (remote && remote.id) _conflitoRemoto.set(remote.id, remote);
    _conflictListeners.forEach(fn => { try { fn(local, remote); } catch {} });
  }

  // O servidor devolve o registro com o `rev` novo (ver pcp-sync: o conflito
  // deixou de ser comparação de relógios). Adotar esse número é o que mantém a
  // próxima gravação fora de conflito, e ele precisa alcançar DOIS lugares: o
  // registro local e o item que ficou na fila. O _removeFromQueue preserva de
  // propósito a versão editada durante o envio; se ela ficasse com o rev velho,
  // o envio seguinte levaria "conflito" contra uma escrita que foi a nossa.
  function _revNaFila(osServidor) {
    if (!osServidor || !osServidor.id || typeof osServidor.rev !== 'number') return;
    const q = getQueue();
    let mudou = false;
    for (const it of q) {
      if (it.action === 'upsert' && it.os && it.os.id === osServidor.id && it.os.rev !== osServidor.rev) {
        it.os.rev = osServidor.rev;
        mudou = true;
      }
    }
    if (mudou) _gravarFila(q);
  }

  /* O CÓDIGO DO ITEM QUE O SERVIDOR DEU (E1, pré-requisito da E3). O item
     antigo ganha o código na primeira gravação da O.S. no servidor; o
     rascunho aberto (_modalDraft da gestão, _draft do celular), a cópia da
     lista e os envios da fila adotam esse código. Sem isto a ficha aberta
     seguia mandando o item sem código, e o servidor casava pelo número e
     pela descrição: o item novo podia herdar o código (e as entregas) do
     removido. Só o código que falta entra (OPERACAO.adotarUidsItens). Sem o
     operacao.js novo (cache misto), fica como antes. */
  function _adotarUids(alvo, servidor) {
    try {
      return typeof OPERACAO !== 'undefined' && OPERACAO && typeof OPERACAO.adotarUidsItens === 'function'
        ? OPERACAO.adotarUidsItens(alvo, servidor) : 0;
    } catch (e) { return 0; }
  }
  function _uidsNaFila(osServidor) {
    if (!osServidor || !osServidor.id || !Array.isArray(osServidor.itens)) return;
    const q = getQueue();
    let mudou = false;
    for (const it of q) {
      if (it.action === 'upsert' && it.os && it.os.id === osServidor.id && _adotarUids(it.os, osServidor) > 0) mudou = true;
    }
    if (mudou) _gravarFila(q);
  }

  /* DIVISÃO DA EQUIPE DESCARTADA PELO SERVIDOR (F08). A gravação passou, mas
     a divisão (os.alocacao) não: o servidor responde `descartado` e manda de
     volta a versão gravada. O aparelho repõe a divisão, o histórico dela e a
     lista os.equipe na cópia local e nos envios da fila que levavam a mesma
     divisão recusada (senão o próximo envio a mandaria de novo), e guarda o
     aviso até alguém dispensar: o toast some, e a divisão que a pessoa montou
     não voltaria sem ninguém perceber. */
  const _canonJ = v => Array.isArray(v) ? '[' + v.map(_canonJ).join(',') + ']'
    : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + _canonJ(v[k])).join(',') + '}'
    : JSON.stringify(v === undefined ? null : v);
  /* Só o que ainda é o que foi enviado: a divisão (e a lista) que a pessoa
     mexeu de novo enquanto o envio ia fica, e vai no próximo envio. */
  function _reporDoServidor(alvo, servidor, enviado) {
    if (_canonJ(alvo.alocacao) !== _canonJ(enviado.alocacao)) return false;
    const campos = ['alocacao', 'alocacaoLog'];
    if (_canonJ(alvo.equipe) === _canonJ(enviado.equipe)) campos.push('equipe');
    for (const k of campos) {
      if (servidor && Object.prototype.hasOwnProperty.call(servidor, k)) alvo[k] = JSON.parse(JSON.stringify(servidor[k]));
      else delete alvo[k];
    }
    return true;
  }
  function _reporAlocacao(item, res) {
    const servidor = res.os, enviado = item.os || {};
    const all = getAllOS(), idx = all.findIndex(o => o.id === servidor.id);
    if (idx >= 0 && _reporDoServidor(all[idx], servidor, enviado)) _setAllOS(all);
    const q = getQueue();
    let mudou = false;
    for (const it of q) {
      if (it.action === 'upsert' && it.os && it.os.id === servidor.id && _reporDoServidor(it.os, servidor, enviado)) mudou = true;
    }
    if (mudou) _gravarFila(q);
    const motivo = String((res.descartadoMotivo && res.descartadoMotivo.alocacao) || 'O servidor não aceitou a divisão da equipe.');
    const aviso = { id: String(servidor.id), numero: String(servidor.numero || (item.os && item.os.numero) || ''), motivo, em: new Date().toISOString() };
    const lista = avisosAlocacao().filter(a => a.id !== aviso.id);
    lista.push(aviso);
    lsSet(K.ALOCDESC, lista.slice(-20));
    _notifyListeners('alocacao-descartada', aviso);
  }
  /* O CARIMBO DA DIVISÃO QUE O SERVIDOR ACEITOU (pendência da F08, resolvida
     na F09). A divisão gravada leva o `em` do servidor, e a tela devolve esse
     `em` ao editar; o servidor descarta a divisão que chega com o `em` de uma
     versão que não é a gravada (cópia velha). A edição feita com a primeira
     gravação no ar nasceu por cima dela, mas ficou com o `em` antigo: sem
     isto a segunda edição da mesma divisão era descartada como cópia velha.
     Adota o `em` novo quem ainda tem o `em` que foi enviado (a mesma base),
     na cópia da lista (o rascunho aberto) e nos envios da fila. A divisão
     descartada não entra aqui: quem cuida dela é o _reporAlocacao. */
  const _emDaAloc = a => a && typeof a === 'object' && !Array.isArray(a) && typeof a.em === 'string' ? a.em : '';
  function _emNaCopia(alvo, emEnviado, emServidor) {
    const a = alvo && alvo.alocacao;
    if (!a || typeof a !== 'object' || Array.isArray(a) || _emDaAloc(a) !== emEnviado) return false;
    a.em = emServidor;
    return true;
  }
  // Os dois carimbos (o enviado e o do servidor) quando há `em` novo a adotar; senão null.
  function _emsDoEnvio(item, res) {
    const servidor = res && res.os, enviado = item && item.os;
    if (!servidor || !enviado || !enviado.alocacao || typeof enviado.alocacao !== 'object') return null;
    if (Array.isArray(res.descartado) && res.descartado.includes('alocacao')) return null;
    const emS = _emDaAloc(servidor.alocacao), emE = _emDaAloc(enviado.alocacao);
    return emS && emS !== emE ? { emE, emS } : null;
  }
  function _adotarEmAlocacao(item, res) {
    const ems = _emsDoEnvio(item, res), servidor = res && res.os;
    if (!ems) return;
    const { emE, emS } = ems;
    const all = getAllOS(), idx = all.findIndex(o => o.id === servidor.id);
    if (idx >= 0 && all[idx] !== servidor && _emNaCopia(all[idx], emE, emS)) _setAllOS(all);
    const q = getQueue();
    let mudou = false;
    for (const it of q) if (it.action === 'upsert' && it.os && it.os.id === servidor.id && _emNaCopia(it.os, emE, emS)) mudou = true;
    if (mudou) _gravarFila(q);
  }
  /* A O.S. DO HISTÓRICO (fora da janela do aparelho) segue a cópia da lista.
     O getOS cai no _osHistorico quando o pull completo tira a O.S. da lista, e
     ele guardava o objeto de antes da gravação: rev novo (o objeto que sai da
     lista adota o rev), mas o `em` velho da divisão, e a segunda conferência
     da mesma O.S. era descartada como cópia velha. Depois de cada gravação
     aceita, o histórico passa a ser o que a lista tem (a resposta do servidor,
     ou a edição feita durante o envio, que já adotou rev e `em`). */
  function _historicoSegueALista(id, res) {
    if (!_osHistorico.has(id)) return;
    _osHistorico.set(id, getAllOS().find(o => o.id === id) || res.os);
  }
  /* MARCA DE ENTREGA DESCARTADA PELO SERVIDOR (E3). A gravação passou, mas a
     marca de entrega do item (item.entregas) não: saldo, dia, papel. O
     servidor responde `descartado` com os ids em `entregasRecusadas`, e o
     aparelho tira essas marcas da cópia da lista e dos envios da fila. Sem
     isto a mesma cópia mandava a marca de novo na próxima gravação e, com o
     saldo liberado, ela entrava calada, com a hora daquela gravação. Marcar
     de novo é ação nova (id novo).
     A FICHA ABERTA PODE SER OUTRA CÓPIA (E4): o _modalDraft da gestão nasce
     clone (openModal, atualizarFichaAberta, Sobrescrever) e só vira o objeto
     da lista depois de gravar, até a resposta trocá-lo de novo.
     Quem limpa o rascunho é a tela, pelo evento 'entregas-descartadas'. O
     aviso fica guardado até alguém dispensar (K.ENTDESC, no molde da divisão
     recusada): o toast some, e a marca que sumiu da ficha ninguém veria. */
  function _tirarMarcas(alvo, ids) {
    let n = 0;
    if (!ids || !ids.size) return 0;
    for (const it of (alvo && Array.isArray(alvo.itens) ? alvo.itens : [])) {
      if (!it || typeof it !== 'object' || !Array.isArray(it.entregas)) continue;
      const fica = it.entregas.filter(e => !(e && typeof e === 'object' && ids.has(String(e.id == null ? '' : e.id).trim())));
      if (fica.length === it.entregas.length) continue;
      n += it.entregas.length - fica.length;
      if (fica.length) it.entregas = fica; else delete it.entregas;
    }
    return n;
  }
  function _idsRecusados(res) {
    const lista = res && Array.isArray(res.descartado) && res.descartado.includes('entregas') && Array.isArray(res.entregasRecusadas) ? res.entregasRecusadas : [];
    return new Set(lista.filter(r => r && typeof r === 'object').map(r => String(r.id == null ? '' : r.id).trim()));
  }
  function _tirarEntregasRecusadas(item, res) {
    const lista = Array.isArray(res.entregasRecusadas) ? res.entregasRecusadas : [];
    const ids = _idsRecusados(res);
    const osId = (res.os && res.os.id) || (item.os && item.os.id);
    if (!ids.size || !osId) return;
    const all = getAllOS(), idx = all.findIndex(o => o.id === osId);
    if (idx >= 0 && _tirarMarcas(all[idx], ids) > 0) _setAllOS(all);
    const q = getQueue();
    let mudou = false;
    for (const it of q) if (it.action === 'upsert' && it.os && it.os.id === osId && _tirarMarcas(it.os, ids) > 0) mudou = true;
    if (mudou) _gravarFila(q);
    _guardarAvisoEntregas(osId, res, item, lista);
    _notifyListeners('entregas-descartadas', { id: String(osId), numero: String((res.os && res.os.numero) || (item.os && item.os.numero) || ''), recusadas: lista.slice(0, 200) });
  }
  // "item 3 (Placa ACM)": só o produto; o texto livre depois de ' - ' fica de fora.
  function _rotuloItemAviso(osRef, uid) {
    const it = (osRef && Array.isArray(osRef.itens) ? osRef.itens : []).find(x => x && typeof x === 'object' && String(x.uid || '') === String(uid || ''));
    if (!it) return '';
    const d = String(it.descricao || '').split(' - ')[0].trim().slice(0, 40), n = String(it.item || '').trim().slice(0, 10);
    return (n ? 'item ' + n : 'item') + (d ? ' (' + d + ')' : '');
  }
  function _guardarAvisoEntregas(osId, res, item, lista) {
    const osRef = res.os || item.os;
    // Pouco e curto: o localStorage é dividido pelos sistemas da casa.
    const novas = lista.filter(r => r && typeof r === 'object').slice(0, 10).map(r => ({
      id: String(r.id == null ? '' : r.id).slice(0, 64), uid: String(r.uid == null ? '' : r.uid).slice(0, 80),
      item: _rotuloItemAviso(osRef, r.uid) || _rotuloItemAviso(item.os, r.uid), motivo: String(r.motivo == null ? '' : r.motivo).slice(0, 200) }));
    if (!novas.length) return;
    const todos = avisosEntregas();
    const velho = todos.find(a => a.id === String(osId));
    const vistos = new Set(), marcas = [];
    for (const m of [...(velho && Array.isArray(velho.marcas) ? velho.marcas : []), ...novas]) { if (!m || vistos.has(m.id)) continue; vistos.add(m.id); marcas.push(m); }
    const aviso = { id: String(osId), numero: String((res.os && res.os.numero) || (item.os && item.os.numero) || ''), marcas: marcas.slice(-10), em: new Date().toISOString() };
    lsSet(K.ENTDESC, [...todos.filter(a => a.id !== aviso.id), aviso].slice(-10));
  }
  function avisosEntregas() {
    const v = lsGet(K.ENTDESC, []);
    return Array.isArray(v) ? v.filter(a => a && a.id) : [];
  }
  function dispensarAvisoEntregas(id) {
    lsSet(K.ENTDESC, id == null ? [] : avisosEntregas().filter(a => a.id !== String(id)));
  }
  function avisosAlocacao() {
    const v = lsGet(K.ALOCDESC, []);
    return Array.isArray(v) ? v.filter(a => a && a.id) : [];
  }
  function dispensarAvisoAlocacao(id) {
    lsSet(K.ALOCDESC, id == null ? [] : avisosAlocacao().filter(a => a.id !== String(id)));
  }

  function _notifyListeners(event, data) {
    (_genericListeners[event] || []).forEach(fn => { try { fn(data); } catch {} });
  }

  function on(event, fn) {
    if (!_genericListeners[event]) _genericListeners[event] = [];
    _genericListeners[event].push(fn);
  }

  // ── trySync: envia fila pendente ──────────────────────────────────────────
  // _flagged: chaves de itens com conflito não-resolvido (pulamos no próximo
  // ciclo pra não travar a fila inteira atrás de um item esperando o usuário).
  const _flagged = new Set();
  // Contagem de falhas por item (chave = _sigFila). Ao atingir N falhas,
  // avisa a tela; o trabalho permanece na fila para recuperação.
  const _failCount = new Map();
  const MAX_FAILS = 25;
  // Recusa de validação (400/422) já dita nesta sessão: assinatura -> motivo.
  const _recusaDita = new Map();
  /* PRAZO PRÓPRIO PARA A FOTO. A foto vai como base64 dentro do JSON (200 a
     500 KB). Com uma barra de sinal isso passa de 15 s, o prazo padrão: o envio
     era abortado e recomeçava do zero a cada ciclo, sem nunca terminar. */
  const PRAZO_FOTO_MS = 90000;

  async function trySync() {
    if (_syncing) return;
    const q = getQueue();
    if (!q.length) { _flagged.clear(); _notifySync('ok', 0); return; }
    if (!navigator.onLine) { _notifySync('offline', q.length); return; }

    _syncing = true;
    _notifySync('pending', q.length);

    let consecutiveNetFails = 0;
    let confirmouOS = false;
    /* O LEVE PRIMEIRO. A foto entra na fila antes da O.S que a cita, e o laço
       para no primeiro erro de rede: com sinal fraco a foto estourava o prazo
       e a saída, o carro liberado e a finalização (poucos KB) nem eram
       tentados, o dia inteiro. As fotos vão por último; entre os demais a
       ordem se mantém (o sort é estável). A gestão vê a referência da foto
       uns minutos antes do arquivo, o que é melhor do que não ver a O.S. */
    const ordem = [...q].sort((a, b) => (a.action === 'putPhoto') - (b.action === 'putPhoto'));
    for (const agendado of ordem) {
      const sig = _sigFila(agendado);
      // A espera da requisição anterior pode ter trocado ou removido a ação.
      // Envie a versão que ainda está na fila, não o retrato do início do ciclo.
      const item = getQueue().find(x => _sigFila(x) === sig);
      if (!item) continue;
      if (!_podeTransmitirPendencia(item)) continue;
      // Pula itens em conflito até o usuário resolver.
      if (_flagged.has(sig)) continue;
      try {
        if (item.action === 'putPhoto') {
          let base64 = item.base64;
          if (!base64) {
            const f = await getFoto(item.fileId);
            if (!_podeTransmitirPendencia(item)) continue;
            base64 = f && f.base64;
          }
          if (!base64) {
            // Sem o arquivo não há o que enviar: ficar na fila só prendia o
            // "Sair" e o "autorizar" para sempre. Sai e é dito uma vez.
            _removeFromQueue(item); _failCount.delete(sig);
            _notifyListeners('foto-falhou', { item, motivo: 'Uma foto não estava mais neste aparelho e não foi enviada. Confira as fotos da O.S.' });
            continue;
          }
          let res;
          try {
            res = await apiFn('os', { action: 'putPhoto', base64, mime: item.mime, fileId: item.fileId, anexadoEm:item.anexadoEm }, PRAZO_FOTO_MS);
          } catch (e) {
            // O servidor de antes da F24 recusa o id com a O.S.: a foto vai com o id antigo (idFotoAntigo).
            const antigo = recusaDoIdNovo(e, item.fileId);
            if (!antigo) throw e;
            await renomearFotoNoAparelho(item.fileId, antigo, base64, item.mime);
            const res2 = await apiFn('os', { action: 'putPhoto', base64, mime: item.mime, fileId: antigo, anexadoEm:item.anexadoEm }, PRAZO_FOTO_MS);
            if (res2 && res2.fileId) { _removeFromQueue({ action: 'putPhoto', fileId: antigo }); _failCount.delete('putPhoto:' + antigo); }
            consecutiveNetFails = 0;
            continue;
          }
          if (res && res.fileId) { _removeFromQueue(item); _failCount.delete(sig); }
        } else {
          // Anotações exclusivas do aparelho não vão ao servidor.
          const { recusa: _recusa, fila: _fila, autorLocal: _autorLocal, ...envio } = item;
          const res = await api(envio);
          if (res && res.conflitoCfg) {
            _flagged.add(sig);
            lsSet(K.CFGCONFLITO, {local:item.cfg, base:item.baseCfg || null, remoto:res.servidorCfg, campos:res.campos || []});
            _notifyListeners('conflito-cfg', lsGet(K.CFGCONFLITO));
            continue;
          }
          if (res && res.conflito) {
            _flagged.add(sig);                 // não retentar até resolução
            _notifyConflict(item.os, res.servidor);
            continue;                          // segue para o próximo item
          }
          _removeFromQueue(item);
          _failCount.delete(sig);
          _recusaDita.delete(sig);
          if (item.action === 'setCfg') {
            // Configuração salva enquanto esta ia: a base dela passa a ser a
            // que acabou de ser aceita (como se tivesse entrado na fila depois).
            const q2 = getQueue(), resto = q2.find(x => x.action === 'setCfg');
            if (resto) { resto.baseCfg = item.cfg; _gravarFila(q2); }
          }
          if (item.action === 'setCfg' && res && res.cfg) {
            if (res.versao) lsSet(K.CFGVER, res.versao);
            if (!getQueue().some(x => x.action === 'setCfg')) {
              // A resposta costuma ser a própria config que acabou de ser salva:
              // repintar a aba por ela apagava o que estava sendo digitado.
              const antes = JSON.stringify(getCFG());
              lsSet(K.CFG, _comCamposLocais(res.cfg));
              if (JSON.stringify(getCFG()) !== antes) _notifyListeners('cfg', getCFG());
            }
          }
          if (item.action === 'upsert' && res && res.os) {
            confirmouOS = true;
            // O timestamp pode empatar entre dois cliques. A fila já removeu
            // apenas o envio aceito; se resta outro, a edição local é mais nova.
            const edicaoPendente = getQueue().some(x => x.action === 'upsert' && x.os?.id === res.os.id);
            const all = getAllOS();
            const idx = all.findIndex(o => o.id === res.os.id);
            if (idx >= 0) {
              /* O CÓDIGO DO ITEM (E1) VAI PARA O OBJETO QUE SAI DA LISTA, como o
                 rev logo abaixo: ele é o próprio rascunho da ficha aberta. */
              let mudou = _adotarUids(all[idx], res.os) > 0;
              if (!item.autorLocal && !edicaoPendente &&
                  +new Date(all[idx].atualizadoEm || 0) < +new Date(res.os.atualizadoEm || 0)) {
                _registrarAviso(res.os.id, all[idx].atualizadoEm || '');
              }
              /* A MARCA DE ENTREGA RECUSADA (E3) SAI DO OBJETO DA LISTA ANTES
                 DA TROCA: ele pode ser o rascunho do celular (_draft), que a
                 próxima gravação manda de novo mesmo depois de a lista virar
                 res.os. A ficha da gestão pode ser um clone: a tela limpa o dela. */
              if (_tirarMarcas(all[idx], _idsRecusados(res)) > 0) mudou = true;
              if (!edicaoPendente && all[idx].atualizadoEm === item.os.atualizadoEm) {
                /* O REV NOVO VAI PARA O OBJETO QUE SAI DA LISTA. O saveOS guarda
                   na lista o PRÓPRIO rascunho da ficha aberta (_draft do espelho,
                   _modalDraft da gestão). Trocar o objeto sem isto deixava o
                   rascunho com o rev lido na abertura, e a gravação seguinte da
                   mesma ficha levava "Conflito de edição" contra a própria
                   escrita: marcar o item 2 depois do item 1, com sinal, bastava. */
                if (typeof res.os.rev === 'number') all[idx].rev = res.os.rev;
                // O `em` da divisão aceita também vai para o objeto que sai (o rascunho aberto), como o rev.
                const ems = _emsDoEnvio(item, res);
                if (ems) _emNaCopia(all[idx], ems.emE, ems.emS);
                all[idx] = res.os; mudou = true;
              }
              // O rev é adotado SEMPRE, inclusive se editaram durante o envio:
              // aquela edição nasceu por cima da versão que o servidor acabou
              // de aceitar, então herda a linhagem dela.
              if (typeof res.os.rev === 'number' && all[idx].rev !== res.os.rev) {
                all[idx].rev = res.os.rev;
                mudou = true;
              }
              // Já o timestamp só é sincronizado se NÃO houve edição local
              // durante o envio — senão o pull deixaria de enxergar a
              // divergência e a edição nova ficaria só neste aparelho.
              if (!edicaoPendente && all[idx].atualizadoEm === item.os.atualizadoEm &&
                  all[idx].atualizadoEm !== res.os.atualizadoEm) {
                all[idx].atualizadoEm = res.os.atualizadoEm;
                mudou = true;
              }
              if (mudou) _setAllOS(all);
            }
            _revNaFila(res.os);
            _uidsNaFila(res.os);
            _adotarEmAlocacao(item, res);
            if (Array.isArray(res.descartado) && res.descartado.includes('alocacao')) _reporAlocacao(item, res);
            if (Array.isArray(res.descartado) && res.descartado.includes('entregas')) _tirarEntregasRecusadas(item, res);
            _historicoSegueALista(res.os.id, res);
            /* O RESULTADO DESTE ENVIO para quem espera por ele (a tela que
               gravou a divisão diz "gravada", o motivo do descarte ou, com os
               `avisos` do servidor, que a divisão ainda está a conferir no RH). */
            _notifyListeners('os-gravada', { id: res.os.id, os: res.os, enviado: item.os,
              descartado: Array.isArray(res.descartado) ? res.descartado.slice() : [], motivo: res.descartadoMotivo || null,
              avisos: Array.isArray(res.avisos) ? res.avisos.map(String) : [] });
          }
          /* GRAVOU, MAS NÃO TUDO. Para o crachá de toque o servidor grava o
             resto e devolve em `avisos` o que ficou de fora (carro não
             liberado, finalização não aceita, marca de item sem item). Sem
             este evento o aparelho só via a O.S. voltar ao estado do
             escritório, sem saber por quê. */
          /* A configuração também grava pela metade (F06): animal, cor ou líder
             de equipe fora da lista são ignorados com aviso, e a pessoa fixa em
             duas equipes ativas é avisada. Sem isto a gestão via a cor "sumir". */
          if ((item.action === 'upsert' || item.action === 'setCfg') && res && Array.isArray(res.avisos) && res.avisos.length) {
            _notifyListeners('item-aviso', { item, avisos: res.avisos.map(String) });
          }
          /* A FOTO QUE O SERVIDOR PRESERVOU (C2 da auditoria de 12/10/2026): o
             409 do deletePhoto ("Foto preservada ...", ou a conferência que
             passou do teto, "Arquivo preservado") saía da fila calado, como se
             a foto tivesse sido apagada. Ela sai da fila (tentar de novo daria
             a mesma resposta, e o pedido parado travaria o "Sair" e a troca de
             instalador), com o aviso na tela de que a foto continua no
             servidor e por quê. Todo 409 dessa porta é definitivo; a falha
             passageira do servidor é 500 e fica na fila (o laço tenta de novo). */
          if (item.action === 'deletePhoto' && res && res.error) {
            _notifyListeners('item-aviso', { item, avisos: ['A foto não foi apagada no servidor: ' + String(res.error)] });
          }
        }
        consecutiveNetFails = 0;
      } catch (e) {
        const msg = (e && e.message) || '';
        // 401/403 = SESSÃO recusada (crachá expirado/ausente), NÃO erro do item.
        // Preserva a fila INTEIRA, para o ciclo e avisa a UI para reautenticar.
        // (Antes 401 caía no ramo de erro permanente e descartava o trabalho do
        // dia em ~25 ciclos com um "✅ Sincronizado" falso.)
        if (e && (e.semSessao || e.status === 401)) {
          _syncing = false;
          _notifySync('sem-sessao', getQueue().length);
          _notifyListeners('sem-sessao', {});
          return;
        }
        /* 403 NÃO É 401. O crachá está bom; o SERVIDOR recusou ESTA ação para
           ESTE papel — e vai recusar de novo, para sempre. Tratar os dois
           juntos punha a fila inteira em "sem sessão" e parava o laço com o
           item preso na frente: bastava o gestor do PCP clicar em "Ligar" (que
           enfileira um setCfg, exclusivo de admin) para que a O.S finalizada às
           14h, as fotos do check-in e os lançamentos do dia nunca mais saíssem
           do aparelho. E não havia saída: `pullCFG` para com setCfg na fila e
           `limparCache` desiste com fila pendente, então nem sair e entrar
           resolvia — enquanto o indicador mandava fazer login de novo.
           Recusa definitiva sai da fila e é DITA; o resto do dia segue. */
        /* RECUSA DEFINITIVA DE CONFIGURAÇÃO (400/422) segue o mesmo caminho do
           403: o servidor validou e disse não — um logo que estoura o teto,
           pesos que não somam 100 — e vai dizer não de novo. Deixar o setCfg na
           frente da fila travava todo o resto do aparelho. */
        const recusaCfg = e && item.action === 'setCfg' && (e.status === 400 || e.status === 422);
        /* O.S. EXCLUÍDA OU FORA DA EQUIPE (422 com `definitivo`) também: não
           passa em reenvio nenhum, e o item parado travava o Sair, a troca de
           instalador e a entrada da gestão neste aparelho. O espelho guarda a
           cópia no aviso de recusa (registrarRecusa). */
        const recusaDefinitiva = e && item.action === 'upsert' && e.definitivo && (e.status === 400 || e.status === 422);
        if (e && (e.status === 403 || recusaCfg || recusaDefinitiva)) {
          _removeFromQueue(item);
          _failCount.delete(sig);
          // Recusado não pode continuar valendo NESTE aparelho como se tivesse
          // salvo: `saveCFG` grava no localStorage antes de enfileirar, e o
          // `pullCFG` só sobrepõe chave que o servidor TAMBÉM tem — uma chave
          // que nunca chegou lá (uma escala, por exemplo) ficava para sempre na
          // tela de quem tentou, e só na dele. A cópia local volta à do banco.
          if (item.action === 'setCfg') reverterCFG();
          _notifyListeners('item-recusado', { item, motivo: e.servidor || msg || 'sem permissão para esta ação', status: e.status });
          continue;
        }
        // Distingue falha de rede (parar o ciclo) de erro permanente do item
        // (incrementa contador e avisa sem descartar o trabalho).
        /* PELO CÓDIGO DA RESPOSTA, NÃO PELO TEXTO. Desde que a mensagem do
           servidor passou a viajar no erro (para quem clicou saber o motivo),
           toda recusa 4xx com texto próprio deixou de começar com "HTTP " e
           passou a ser lida como QUEDA DE REDE: o laço parava com o item na
           frente, para sempre, e nada do que veio depois saía do aparelho — sem
           aviso, porque o contador de falhas só anda para erro que não é de
           rede. Rede é: sem resposta, 5xx, 408 (tempo esgotado) e 429 (pediu
           calma). O resto é do item. */
        const status = e && e.status;
        const isNetwork = status
          ? (status >= 500 || status === 408 || status === 429)
          : (!msg.startsWith('HTTP ') || /HTTP 5\d\d/.test(msg));
        if (isNetwork) {
          consecutiveNetFails++;
          if (consecutiveNetFails >= 1) break; // sai do loop, tenta no próximo trySync
        } else if (item.action === 'upsert' && (status === 400 || status === 422)) {
          /* RECUSA DE VALIDAÇÃO É DITA NA PRIMEIRA VEZ. O servidor responde na
             hora com a frase certa ("O cliente ainda não confirmou esta
             instalação", "O retorno não pode ser anterior à saída"), mas o
             aviso só vinha na 25ª tentativa, uns 12 minutos com o app aberto:
             quem abre o app por 2 minutos nunca via, e a O.S ficava presa com a
             pílula dizendo que "some sozinho". O item FICA (pode passar depois
             que o PCP corrigir) e o motivo vai gravado nele, para a tela poder
             mostrar mesmo depois de reabrir o app. */
          const motivo = e.servidor || msg;
          const q2 = getQueue();
          const alvo = q2.find(x => x.action === 'upsert' && x.os && x.os.id === item.os.id && x.os.atualizadoEm === item.os.atualizadoEm
            && (!x.fila || !item.fila || x.fila === item.fila));
          if (alvo && (!alvo.recusa || alvo.recusa.motivo !== motivo)) {
            alvo.recusa = { status, motivo, em: new Date().toISOString() };
            _gravarFila(q2);
          }
          if (_recusaDita.get(sig) !== motivo) {
            _recusaDita.set(sig, motivo);
            _notifyListeners('item-pendente', { item, motivo, status });
          }
        } else {
          // Delete/deletePhoto NUNCA são descartados: são leves (~50 bytes) e
          // descartar ressuscitaria a O.S excluída no pull seguinte.
          if (item.action === 'delete' || item.action === 'deletePhoto') {
            if (!_failCount.has(sig)) _notifyListeners('item-pendente', { item, motivo: 'exclusão pendente: ' + msg });
            _failCount.set(sig,1);
            continue;
          }
          const n = (_failCount.get(sig) || 0) + 1;
          _failCount.set(sig, n);
          if (n === MAX_FAILS) {
            console.warn('[store] item preservado na fila após', n, 'falhas:', sig, msg);
            _notifyListeners('item-pendente', { item, motivo: msg });
          }
        }
      }
    }

    // O servidor pode confirmar antes dos 250 ms. Sem pendência a reabrir,
    // a revisão confirmada precisa estar no disco quando o indicador ficar
    // verde. Antecipe uma única gravação, no fim do lote.
    if (confirmouOS && _osTimer && !_baseFechada) {
      clearTimeout(_osTimer);
      _osTimer = null;
      await _gravarOSAgora();
    }
    _syncing = false;
    const remaining = getQueue();
    _notifySync(remaining.length ? (navigator.onLine ? 'pending' : 'offline') : 'ok', remaining.length);
  }

  // ── pull: busca lista do servidor e mescla ────────────────────────────────
  /* PULL INCREMENTAL (14/09/2026). Antes: a lista inteira, 6 paginas, a cada
     30 s, em todo aparelho -- 5 MB por minuto e meio para receber 2 O.S por
     hora. Agora: "o que mudou desde o carimbo", que quase sempre e nada.
     Completo so no primeiro uso, quando o cursor envelhece (6 h) ou quando o
     incremental vem cheio. O completo tambem PODA: o aparelho guarda abertas
     + finalizadas de JANELA_LOCAL_DIAS; o resto sai (o historico vem por
     busca). Edicao pendente na fila nunca sai nem e sobrescrita. */
  let _pulling = false;
  /* A MARGEM NO CURSOR (item 23 da fila de 11/10/2026, onda operação; o
     EI-AL10 do plano de entrega por item). O cursor é o relógio do servidor
     no COMEÇO da consulta ("agora"); a gravação que outro aparelho fazia no
     mesmo instante, carimbada um pouco antes desse "agora" mas ainda não
     visível na consulta (outra instância da função, outro relógio, a
     transação em curso), ficava atrás do cursor e nunca chegava a este
     aparelho pelo incremental (só na conferência completa, até 15 min
     depois). Agora o incremental pede desde o cursor MENOS a margem: as
     linhas da margem vêm de novo e a mescla, que compara rev e atualizadoEm,
     não muda nada nelas. O cursor guardado continua sendo o do servidor. */
  const MARGEM_CURSOR_MS = 2 * 60000;
  function desdeComMargem(em) {
    const t = Date.parse(String(em || ''));
    return Number.isFinite(t) ? new Date(t - MARGEM_CURSOR_MS).toISOString() : em;
  }
  async function pull(onRefresh, opts = {}) {
    if (!navigator.onLine) return { updated: false, offline: true };
    if (_pulling) return { updated: false, ocupado: true };   // rede lenta nao empilha pulls
    _pulling = true;
    try {
      const cursor = lsGet(K.CURSOR, null);
      const idade = cursor && cursor.em ? Date.now() - new Date(cursor.em).getTime() : Infinity;
      // O cursor incremental avança a cada consulta; não pode adiar a reconciliação.
      const ultimaCompleta = Number(lsGet('impresilk_inst_conferencia_completa', 0));
      const conferir = !ultimaCompleta || Date.now() - ultimaCompleta >= 15 * 60000;
      const completo = !!opts.completo || conferir || !cursor || !cursor.em || idade > 6 * 3600000;
      if (!completo) {
        const r = await _pullIncremental(desdeComMargem(cursor.em), onRefresh);
        if (!r.cheio) return r;
        // 500 mudancas desde o cursor: refaz completo em vez de fingir.
      }
      return await _pullCompleto(onRefresh);
    } catch (e) {
      if (e && (e.semSessao || e.status === 401 || e.status === 403)) {
        _notifySync('sem-sessao', getQueue().length);
        _notifyListeners('sem-sessao', {});
      } else _notifySync('offline', getQueue().length);
      return { updated: false, erro: true };
    } finally { _pulling = false; }
  }

  const _revMaisNova = (remote, atual) => {
    const revR = typeof remote.rev === 'number' ? remote.rev : null;
    const revL = typeof atual?.rev === 'number' ? atual.rev : null;
    return !atual || ((revR !== null && revL !== null)
      ? (revR > revL || (revR === revL && new Date(remote.atualizadoEm || 0) > new Date(atual.atualizadoEm || 0)))
      : new Date(remote.atualizadoEm || 0) > new Date(atual.atualizadoEm || 0));
  };
  /* O CAMPO DO SERVIDOR COM O MESMO REV (revisão da E7). A marca da baixa
     do ERP (erpComSaldo, "ERP diz entregue, PCP tem saldo") é gravada pelo
     servidor sem subir o rev e sem mexer no atualizadoEm: subir o rev poria
     em conflito a ficha aberta, e mexer no atualizadoEm fazia o reenvio da
     mesma gravação virar conflito. Com isso a regra acima não a adota (mesmo
     rev, mesmo atualizadoEm; e o PC com o relógio adiantado nunca a via).
     Então, com o MESMO rev, o aparelho copia para a cópia local SÓ os campos
     que o servidor controla, quando diferem, inclusive com gravação na fila:
     o resto da O.S. (a edição pendente) e a fila ficam como estão. A cópia é
     no próprio objeto da lista, que pode ser o rascunho da ficha aberta.
     erpSaldoDecisao não entra: o servidor só a grava subindo o rev, e copiá-la
     aqui apagaria o "Manter aberta" que ainda está na fila. */
  const CAMPOS_DO_SERVIDOR = ['erpComSaldo'];
  function _camposDoServidor(remote, atual) {
    if (!remote || !atual || typeof remote.rev !== 'number' || remote.rev !== atual.rev) return false;
    let mudou = false;
    for (const k of CAMPOS_DO_SERVIDOR) {
      const r = remote[k] == null ? undefined : remote[k], l = atual[k] == null ? undefined : atual[k];
      if (JSON.stringify(r) === JSON.stringify(l)) continue;
      if (r === undefined) delete atual[k]; else atual[k] = JSON.parse(JSON.stringify(r));
      mudou = true;
    }
    return mudou;
  }

  async function _pullIncremental(since, onRefresh) {
    const res = await api({ action: 'list', semTotal: true, since });
    if (!res || !Array.isArray(res.os)) { _notifyListeners('pull-truncado', { paginas: 1 }); return { updated: false, incompleta: true }; }
    if (res.cheio) return { updated: false, cheio: true };
    const fila = getQueue();
    const pendentes = new Set(fila.filter(q => q.action === 'upsert' && q.os?.id).map(q => q.os.id));
    const excluidas = new Set(fila.filter(q => q.action === 'delete').map(q => q.id));
    const local = getAllOS();
    const porId = new Map(local.map(o => [o.id, o]));
    let changed = false;
    for (const r of res.os) {
      if (!r || !r.id) continue;
      if (r.apagado) {
        // Lapide de outro aparelho: sai daqui -- a menos que ESTE aparelho tenha
        // edicao pendente dela (o upsert ressuscita no servidor, por desenho).
        if (porId.has(r.id) && !pendentes.has(r.id)) { porId.delete(r.id); changed = true; }
        /* E sai do HISTÓRICO desta aba (revisão da F12). O getOS cai no
           _osHistorico quando a O.S. não está na lista: a antiga que a tela
           buscou e outra pessoa excluiu continuava "viva" aqui, e a troca do
           nome pelo ID a ressuscitava no servidor. */
        _osHistorico.delete(r.id);
        continue;
      }
      if (excluidas.has(r.id)) continue;
      const atual = porId.get(r.id);
      if (!pendentes.has(r.id) && _revMaisNova(r, atual)) { porId.set(r.id, r); changed = true; }
      else if (_camposDoServidor(r, atual)) changed = true;
    }
    if (changed) { _setAllOS([...porId.values()]); if (typeof onRefresh === 'function') onRefresh(); }
    lsSet(K.CURSOR, { em: res.agora || new Date().toISOString(), modo: 'incremental' });
    lsSet(K.LASTSYNC, new Date().toISOString());
    const q = getQueue();
    _notifySync(q.length ? 'pending' : 'ok', q.length);
    return { updated: changed, incremental: true, mudancas: res.os.length };
  }

  /* A FILA "A LANÇAR" NÃO SAI COM A JANELA. O.S. que o ERP baixou sem ninguém
     finalizar no PCP (a partir do corte da direção, CORTE_LANCAMENTO_MANUAL no
     casa.js) espera o lançamento manual. A lista completa só traz finalizadas
     de JANELA_LOCAL_DIAS: passados 60 dias da baixa a pendência sumia da fila e
     a instalação ficava fora da contagem sem ninguém ver. O que o aparelho já
     tem fica; a exclusão chega pelo incremental (lápide), como sempre. */
  function _esperaLancamento(o) {
    // O pedido de Desfazer ainda na fila ({desfazer:true}) não é lançamento: a O.S. segue esperando.
    const lancada = typeof OPERACAO !== 'undefined' && OPERACAO && typeof OPERACAO.entregaLancadaValida === 'function'
      ? OPERACAO.entregaLancadaValida(o) : (o && o.entregaLancada && o.entregaLancada.desfazer !== true ? o.entregaLancada : null);
    if (!o || !o.finalizadaEm || lancada || o.tipo === 'interno') return false;
    // A cancelada (F16) não espera lançamento: sai com a janela, como as outras.
    if (typeof OPERACAO !== 'undefined' && OPERACAO && typeof OPERACAO.cancelada === 'function' && OPERACAO.cancelada(o)) return false;
    const erp = (o.baixaAutoERP && o.baixaAutoERP.em === o.finalizadaEm) || /^Mubisys\b/i.test(o.finalizadoPor || '');
    const corte = typeof CORTE_LANCAMENTO_MANUAL === 'string' ? CORTE_LANCAMENTO_MANUAL : '2026-09-15';
    return erp && String(o.finalizadaEm).slice(0, 10) >= corte;
  }
  async function _pullCompleto(onRefresh) {
    // So uma lista completa autoriza remover registros do cache. A coleta
    // nao altera a memoria; edicao feita durante a rede sera lida no merge.
    const remotas = new Map();
    const cursores = new Set();
    let consulta = { action: 'list', semTotal: true, escopo: 'recentes', dias: JANELA_LOCAL_DIAS };
    let agora = '';
    for (let pagina = 0; ; pagina++) {
      const chave = JSON.stringify(consulta);
      if (pagina >= 1000 || cursores.has(chave)) {
        _notifyListeners('pull-truncado', { paginas: pagina });
        return { updated: false, incompleta: true };
      }
      cursores.add(chave);
      const res = await api(consulta);
      if (!res || !Array.isArray(res.os) || res.os.some(o => !o || !o.id)) {
        _notifyListeners('pull-truncado', { paginas: pagina + 1 });
        return { updated: false, incompleta: true };
      }
      // O carimbo e o da PRIMEIRA pagina: o que mudar durante a paginacao tem
      // atualizado_em maior que ele e chega no proximo incremental.
      if (!agora) agora = res.agora || new Date().toISOString();
      for (const o of res.os) remotas.set(o.id, o);
      if (res.nextAfter != null) consulta = { ...consulta, after: res.nextAfter };
      else if (res.nextOffset != null) consulta = { ...consulta, offset: res.nextOffset };
      else break;
    }

    const fila = getQueue();
    const pendentes = new Set(fila.filter(q => q.action === 'upsert' && q.os?.id).map(q => q.os.id));
    const excluidas = new Set(fila.filter(q => q.action === 'delete').map(q => q.id));
    const local = getAllOS();
    const porId = new Map(local.map(o => [o.id, o]));
    const resultado = [];
    let changed = false;
    for (const [id, remote] of remotas) {
      if (excluidas.has(id)) continue;
      const atual = porId.get(id);
      if (!pendentes.has(id) && _revMaisNova(remote, atual)) { resultado.push(remote); changed = true; }
      else { if (_camposDoServidor(remote, atual)) changed = true; resultado.push(atual || remote); }
    }
    // O que o servidor nao mandou sai daqui (poda por janela, lapide, ou
    // exclusao) -- menos o que este aparelho ainda nao conseguiu enviar.
    for (const o of local) if ((pendentes.has(o.id) || _esperaLancamento(o)) && !remotas.has(o.id) && !excluidas.has(o.id)) resultado.push(o);
    if (resultado.length !== local.length) changed = true;
    if (changed) {
      _setAllOS(resultado);
      if (typeof onRefresh === 'function') onRefresh();
    }
    lsSet(K.CURSOR, { em: agora, modo: 'completo' });
    lsSet('impresilk_inst_conferencia_completa', Date.now());
    lsSet(K.LASTSYNC, new Date().toISOString());
    const q = getQueue();
    _notifySync(q.length ? 'pending' : 'ok', q.length);
    return { updated: changed, completo: true, total: remotas.size };
  }

  /* HISTORICO SOB DEMANDA: Finalizados/Arquivados fora da janela local, ou uma
     busca por numero/cliente. Vai para _osHistorico (memoria), nunca para o
     cache do aparelho. Ate 5 paginas; se cortar, avisa em `truncou`. */
  // Primeira e última finalização que o servidor tem: os chips de ano da vista
  // Arquivados vêm daqui. Uma chamada por sessão.
  let _faixaHist = null;
  async function faixaHistorico() {
    if (_faixaHist) return _faixaHist;
    if (!navigator.onLine) return null;
    try {
      const res = await api({ action: 'list', semTotal: true, escopo: 'finalizadas', faixa: true, ate: '1900-01-01' });
      if (res && res.faixa && res.faixa.de) _faixaHist = res.faixa;
    } catch { /* sem rede: os chips usam o que está no aparelho */ }
    return _faixaHist;
  }
  async function buscarHistorico({ de = '', ate = '', q = '' } = {}) {
    if (!navigator.onLine) return { itens: [], offline: true };
    const itens = [];
    let consulta = { action: 'list', semTotal: true, escopo: 'finalizadas', de, ate, q };
    let truncou = false;
    for (let pagina = 0; pagina < 5; pagina++) {
      const res = await api(consulta);
      if (!res || !Array.isArray(res.os)) break;
      // Índice local à página. Uma edição durante a espera da próxima resposta
      // precisa aparecer no índice antes de consultar o histórico novamente.
      const idsLocais = new Set(getAllOS().map(o => o.id));
      for (const o of res.os) {
        if (!o || !o.id) continue;
        itens.push(o);
        if (!idsLocais.has(o.id)) _osHistorico.set(o.id, o);
      }
      if (res.nextAfter == null) { truncou = false; break; }
      consulta = { ...consulta, after: res.nextAfter };
      truncou = true;
    }
    _notifyListeners('historico', { n: itens.length, truncou });
    return { itens, truncou };
  }

  /* HISTÓRICO DE ALTERAÇÕES DE UMA O.S. (diário do servidor, F03). Sob
     demanda, quando a ficha abre a seção, e NUNCA guardado no aparelho: o
     diário tem o antes e o depois de tudo (inclusive R$), é só da gestão, e
     os 7 sistemas dividem 5 MB de localStorage. Sem rede responde `offline`
     em vez de lista vazia: vazio diria "ninguém mexeu", e não é verdade.
     Erro do servidor (403, 5xx) sobe para a tela dizer a causa. */
  async function auditoriaOS(osId) {
    if (!navigator.onLine) return { entradas: [], offline: true };
    const res = await api({ action: 'auditoriaOS', osId: String(osId || '') });
    if (!res || !Array.isArray(res.entradas)) throw new Error((res && res.error) || 'Resposta inesperada do servidor.');
    return { entradas: res.entradas, cortado: !!res.cortado };
  }

  /* A RÉGUA DO SERVIDOR PARA A TROCA DO NOME PELO ID (revisão da F12). Só
     leitura, só da gestão (admin e pcp), fora da fila: a tela pergunta na
     hora e não grava nada se não houver resposta. Devolve {nomes:[{nome, id,
     fixado}], os:{id: 'viva'|'excluida'|'ausente'}, fechados:[{de, ate}]}.
     Sem rede, `offline`; recusa ou resposta estranha, erro com o motivo. */
  async function conferirNomes(nomes, ids) {
    if (!navigator.onLine) return { offline: true };
    const lista = v => (Array.isArray(v) ? v : []).map(x => String(x ?? ''));
    const res = await api({ action: 'conferirNomes', nomes: lista(nomes), ids: lista(ids) });
    if (!res || !Array.isArray(res.nomes) || !res.os || typeof res.os !== 'object' || !Array.isArray(res.fechados))
      throw new Error((res && res.error) || 'Resposta inesperada do servidor.');
    return res;
  }

  /* REGRAS DO PROGRAMA DAS EQUIPES (F05). Só da gestão (admin e pcp): o
     servidor recusa os outros papéis, e este aparelho também não as serve a
     eles, nem as que ficaram no disco de uma sessão anterior. A cópia no
     IndexedDB é para a aba Regras e a prévia funcionarem sem rede; sem cópia,
     a tela usa a regra embutida marcada como provisória. Nunca desce ao
     crachá sem senha (o equipe.html nem pede) e sai no limparCache. */
  const PAPEIS_REGRAS = ['admin', 'pcp'];
  let _regras = null;   // {versoes, fechadoAte, em}
  const _podeRegras = () => PAPEIS_REGRAS.includes(_papelAtual());
  function regrasLocais() { return _podeRegras() && _regras ? _regras : null; }
  async function lerRegrasDisco() {
    if (!_podeRegras()) return null;
    if (_regras || _semIDB) return _regras;
    try {
      const db = await _openDB();
      const r = await new Promise((resolve, reject) => {
        const tx  = db.transaction('os', 'readonly');
        const req = tx.objectStore('os').get('regras');
        req.onsuccess = e => resolve(e.target.result || null);
        req.onerror   = e => reject(e.target.error);
      });
      if (!_regras && r && Array.isArray(r.versoes)) _regras = r;
    } catch { /* sem disco: a tela segue com a embutida */ }
    return regrasLocais();
  }
  async function pullRegras() {
    if (!_podeRegras()) return null;
    const res = await api({ action: 'performanceRegras' });
    if (!res || !Array.isArray(res.versoes)) throw new Error((res && res.error) || 'Resposta inesperada do servidor.');
    _regras = { versoes: res.versoes, fechadoAte: String(res.fechadoAte || ''), em: new Date().toISOString() };
    if (!_semIDB) {
      try {
        const db = await _openDB();
        await new Promise((resolve, reject) => {
          const tx = db.transaction('os', 'readwrite');
          tx.objectStore('os').put(_regras, 'regras');
          tx.oncomplete = resolve;
          tx.onerror    = e => reject(e.target.error);
        });
      } catch (e) { console.warn('[store] regras não gravaram no IndexedDB', e); }
    }
    return _regras;
  }
  async function _apagarRegrasDisco() {
    if (_semIDB) return;
    try {
      const db = await _openDB();
      await new Promise(resolve => {
        const tx = db.transaction('os', 'readwrite');
        tx.objectStore('os').delete('regras');
        tx.oncomplete = resolve;
        tx.onerror = resolve;   // sair nunca trava por causa do cache
      });
    } catch { /* base já fechada/apagada */ }
  }

  /* ── MAESTRO: um relogio so para toda a sincronizacao ──────────────────────
     Antes eram tres timers e uma rajada no boot; agora um ciclo, que nunca roda
     por cima de si mesmo e sabe tres coisas que os timers nao sabiam:
       - aba ESCONDIDA nao precisa de dado a cada 30 s (3 min basta);
       - erro seguido merece esperar mais (30 s -> 1 -> 2 -> 5 min), nao martelar;
       - voltar a aba, ou voltar a rede, e hora de sincronizar AGORA.
     Config a cada 5 min (com versao, 40 bytes se nada mudou), valores a cada
     5 min, elenco a cada 30 min -- e o pull incremental a cada volta. */
  const MAESTRO = { visivelMs: 30000, ocultoMs: 180000, tetoMs: 300000, cfgMs: 5 * 60000, valoresMs: 5 * 60000, elencoMs: 30 * 60000 };
  let _mOpts = null, _mTimer = null, _mFalhas = 0, _mCiclando = false;
  const _mUltimo = { cfg: 0, valores: 0, elenco: 0 };
  const _visivel = () => (typeof document === 'undefined') || document.visibilityState !== 'hidden';
  function _agendar() {
    if (_mTimer) clearTimeout(_mTimer);
    const base = _visivel() ? MAESTRO.visivelMs : MAESTRO.ocultoMs;
    const ms = Math.min(MAESTRO.tetoMs, base * Math.pow(2, Math.min(_mFalhas, 4)));
    _mTimer = setTimeout(() => _ciclo('agenda'), ms);
  }
  async function _ciclo(motivo) {
    if (_mCiclando || !_mOpts) return;
    _mCiclando = true;
    let ok = true;
    try {
      await trySync();
      const r = await pull(_mOpts.aoAtualizar);
      if (r && (r.erro || r.offline)) ok = false;
      const t = Date.now();
      if (t - _mUltimo.cfg > MAESTRO.cfgMs) { _mUltimo.cfg = t; const mudou = await pullCFG(); if (mudou && _mOpts.aoCfg) _mOpts.aoCfg(); }
      if (_mOpts.podeVerValores && _mOpts.podeVerValores() && t - _mUltimo.valores > MAESTRO.valoresMs) { _mUltimo.valores = t; await pullValores(true); }
      if (t - _mUltimo.elenco > MAESTRO.elencoMs) { _mUltimo.elenco = t; await pullElenco(); }
    } catch { ok = false; }
    finally {
      _mFalhas = ok ? 0 : _mFalhas + 1;
      _mCiclando = false;
      _agendar();
    }
  }
  function iniciarMaestro(opts) {
    _mOpts = opts || {};
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => { if (_visivel()) _ciclo('visivel'); });
    }
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', () => _ciclo('online'));
    return _ciclo('inicio');
  }
  function sincronizarAgora() { return _ciclo('pedido'); }

  async function pullCFG() {
    if (!navigator.onLine) return;
    // Se há um setCfg pendente na fila, a config local é mais nova que a do
    // servidor — não sobrescrever (evita perder níveis/usuários/funcionários
    // editados offline). O trySync envia a versão local em seguida.
    if (getQueue().some(x => x.action === 'setCfg')) return false;
    try {
      // Manda a versao que ja tem: se nada mudou, volta {semMudanca} e nada e gravado.
      const res = await api({ action: 'getCfg', seVersao: lsGet(K.CFGVER, '') || '' });
      if (res && res.semMudanca) return false;
      if (res.cfg && Object.keys(res.cfg).length) {
        const merged = Object.assign({}, CFG_DEFAULT, res.cfg);
        lsSet(K.CFG, merged);
        if (res.versao) lsSet(K.CFGVER, res.versao);
        return true;
      }
      return false;
    } catch (e) {
      if (e && (e.semSessao || e.status === 401 || e.status === 403)) {
        _notifySync('sem-sessao', getQueue().length);
        _notifyListeners('sem-sessao', {});
      }
    }
  }

  // Devolve a configuração deste aparelho ao que o SERVIDOR tem. Substitui em
  // vez de mesclar: o problema é justamente a chave a mais, que a mescla
  // preserva. `usuarios`/`funcionarios` ficam de fora porque o getCfg não os
  // manda para quem não é admin — apagá-los aqui seria perder cache à toa.
  // O servidor não manda `usuarios` nem a agenda de `funcionarios` a quem não é
  // admin, e a resposta do setCfg não traz nenhum dos dois nem para o admin.
  // Adotar a cópia dele como veio apagava a agenda de contatos deste aparelho a
  // cada configuração salva. Quem adota a config do servidor passa por aqui.
  function _comCamposLocais(cfgServidor) {
    const local = lsGet(K.CFG, {}) || {};
    const novo = Object.assign({}, cfgServidor || {});
    for (const campo of ['usuarios', 'funcionarios']) {
      if (!(campo in novo) && campo in local) novo[campo] = local[campo];
    }
    return novo;
  }

  async function reverterCFG() {
    try {
      const res = await api({ action: 'getCfg' });
      if (!res || !res.cfg) return;
      const novo = _comCamposLocais(res.cfg);
      lsSet(K.CFG, novo);
      _notifyListeners('cfg', novo);
    } catch { /* sem rede: o próximo pull resolve */ }
  }

  function conflitoCFG() { return lsGet(K.CFGCONFLITO, null); }
  /* "REGRAVAR A MINHA" VALE PARA O QUE EU MUDEI. Regravava a configuração
     inteira deste aparelho sobre a do servidor: tudo o que o outro aparelho
     mudou em qualquer campo (escala, vínculo, participação) voltava ao valor
     velho, calado. Agora a minha vence só onde eu mudei em relação à base que
     eu tinha; o resto fica como está no servidor. Coleção com id (equipes,
     participações) é comparada item a item, como a mescla do servidor.
     Registro antigo, sem a base, segue a regra velha. */
  const _igualCfg = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const _objCfg = x => x && typeof x === 'object' && !Array.isArray(x);
  const _porIdCfg = a => Array.isArray(a) && a.every(x => _objCfg(x) && typeof x.id === 'string' && x.id);
  function _minhaSobre(b, l, r) {
    if (_igualCfg(l, b)) return r;
    if (_objCfg(l) && _objCfg(r) && (_objCfg(b) || b === undefined)) {
      const out = {};
      for (const k of new Set([...Object.keys(b || {}), ...Object.keys(l), ...Object.keys(r)])) {
        const v = _minhaSobre((b || {})[k], l[k], r[k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (_porIdCfg(l) && _porIdCfg(r) && (_porIdCfg(b) || b === undefined)) {
      const bm = new Map((b || []).map(x => [x.id, x])), lm = new Map(l.map(x => [x.id, x])), rm = new Map(r.map(x => [x.id, x]));
      return [...new Set([...rm.keys(), ...lm.keys(), ...bm.keys()])]
        .map(id => _minhaSobre(bm.get(id), lm.get(id), rm.get(id))).filter(x => x !== undefined);
    }
    return l;
  }
  function resolverCFG(manterLocal) {
    const conflito = conflitoCFG(); if (!conflito) return;
    // Salva cópia recuperável antes de qualquer escolha; mantém as outras filas.
    lsSet('impresilk_inst_cfgrecuperacao', {em:new Date().toISOString(),cfg:getCFG()});
    const local = getCFG();
    _gravarFila(getQueue().filter(x => x.action !== 'setCfg'));
    lsSet(K.CFG, _comCamposLocais(conflito.remoto));
    localStorage.removeItem(K.CFGCONFLITO); _flagged.delete('setCfg');
    if (manterLocal) {
      // usuarios/funcionarios não vêm na cópia do servidor: ficam os daqui.
      const novo = conflito.base ? _comCamposLocais(_minhaSobre(conflito.base, local, conflito.remoto)) : local;
      for (const c of ['usuarios', 'funcionarios']) if (c in local) novo[c] = local[c];
      saveCFG(novo); // revisão explícita da pessoa; base é a remota exibida
    }
    else _notifyListeners('cfg', getCFG());
    trySync();
  }

  // ── Valor de cada O.S (uma base só) ───────────────────────────────────────
  // O PCP nunca soube quanto vale o serviço. A verdade mora no cache do
  // Painel (painel_ordens, mesmo banco), e o pcp-sync entrega {numero: valor}
  // pela ação 'valores' — só para admin/pcp. Fica em memória (e uma cópia
  // pequena no localStorage, ~12 KB, para a tela não abrir zerada offline).
  // Papel sem acesso recebe 403 e a tela mostra "sem valor", não erro.
  let _valores = lsGet(K.VALORES, { em: '', mapa: {} });
  function valores() { return getUser()?.papel && !['admin','pcp'].includes(getUser().papel) ? {} : (_valores && _valores.mapa) || {}; }
  function valoresEm() { return (_valores && _valores.em) || ''; }
  async function pullValores(forcar) {
    if (!navigator.onLine) return;
    const idade = _valores.em ? Date.now() - new Date(_valores.em).getTime() : Infinity;
    if (!forcar && idade < 5 * 60000) return;
    try {
      const res = await api({ action: 'valores' });
      if (res && res.valores && typeof res.valores === 'object') {
        // `anos` vem junto: são os anos que o ERP tem no banco, e é deles que
        // a tela de Entregas tira os chips. Ver `anosEntregues()`.
        _valores = { em: res.em || new Date().toISOString(), mapa: res.valores,
                     anos: Array.isArray(res.anos) ? res.anos : (_valores.anos || []) };
        lsSet(K.VALORES, _valores);
        _notifyListeners('valores', _valores);
      }
    } catch (e) {
      // 403 = papel sem acesso a dinheiro; 401 = sessão — o pull normal já avisa.
      // Marca a tentativa para não bater a cada 30 s numa porta que recusou.
      _valores = Object.assign({}, _valores, { em: new Date().toISOString() });
    }
  }

  // ── Entregues por mês, segundo o ERP (data de entrega) ───────────────────
  // O valor entregue vem daqui, não da soma das O.S que o PCP conhece. Um
  // pacote por mês {em, mes, total, os[]}; o servidor guarda em cache e a
  // tela pede o mês corrente e os meses do ano conforme abre.
  /* SAIU DO localStorage (14/09/2026). Cada mês pesa ~33 KB e o dono pediu um
     chip para CADA ano que existe — 2020 a hoje são 84 meses, ~2,7 MB. Os sete
     sistemas dividem 5 MB de localStorage na mesma origem, então isso estourava
     a cota de todo mundo (e o `lsSet` engole o erro: o app abriria vazio, como
     já aconteceu). No IndexedDB do mesmo aparelho cabem ~2,7 GB.
     Ver [[feedback_localstorage_origem_compartilhada]]. */
  let _entregues = {};
  let _entreguesPedindo = {};
  let _entreguesTimer = null;
  async function _lerEntreguesDisco() {
    try {
      const db = await _openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('os', 'readonly');
        const req = tx.objectStore('os').get('entregues');
        req.onsuccess = e => resolve(e.target.result || null);
        req.onerror = e => reject(e.target.error);
      });
    } catch { return null; }
  }
  async function _apagarEntreguesDisco() {
    try {
      const db = await _openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('os', 'readwrite');
        tx.objectStore('os').delete('entregues');
        tx.oncomplete = resolve;
        tx.onerror = e => reject(e.target.error);
      });
    } catch { /* sem IndexedDB: o removeItem acima já deu conta */ }
  }
  function _persistirEntregues() {
    if (_semIDB) { lsSet(K.ENTREGUES, _entregues); return; }
    if (_entreguesTimer) clearTimeout(_entreguesTimer);
    _entreguesTimer = setTimeout(async () => {
      _entreguesTimer = null;
      try {
        const db = await _openDB();
        await new Promise((resolve, reject) => {
          const tx = db.transaction('os', 'readwrite');
          tx.objectStore('os').put(_entregues, 'entregues');
          tx.oncomplete = resolve;
          tx.onerror = e => reject(e.target.error);
        });
      } catch (e) { console.warn('[store] entregues não gravou no IndexedDB', e); }
    }, 300);
  }

  /* OS ANOS QUE EXISTEM vêm do BANCO (a ação `valores` os traz junto, de
     `painel_ordens`), nunca de uma constante aqui. Uma lista copiada falha
     calada: a versão anterior chutava três anos enquanto o cache guardava dois,
     e o chip do ano mais antigo pedia ao ERP em laço infinito. Sem resposta do
     servidor ainda, vale só o ano corrente — nunca um ano que não sabemos se
     existe. Ver [[feedback_lista_copiada_falha_calada]]. */
  function anosEntregues() {
    const doServidor = (_valores && Array.isArray(_valores.anos)) ? _valores.anos : [];
    const atual = new Date().getFullYear();
    if (!doServidor.length) return [atual];
    return doServidor.filter(a => Number.isFinite(a) && a <= atual).sort((x, y) => y - x);
  }

  /* v2 E v3 SERVEM. A v3 acrescentou `previsao` em cada O.S (o prazo combinado,
     que alimenta o SLA da tela de Entregas); o resto do pacote é idêntico.
     Testar `=== 2` fazia o app DESCARTAR o pacote novo e a tela de Entregas
     ficava em "carregando…" para sempre — a versão do pacote tem de ser um
     piso, nunca uma igualdade, senão todo campo novo derruba quem não
     recarregou a aba ainda. */
  function entreguesMes(mes) { const p = _entregues[mes]; return p && Number(p.v) >= 2 && Array.isArray(p.os) ? leituraAutorizada(p) : null; }
  /* "NÃO VEIO" E "FALHOU" SÃO COISAS DIFERENTES na tela. `entreguesMes` devolve
     null nos dois casos, e a tela contava os dois como "carregando N meses" —
     mês que o ERP recusou (403) ou que voltou com erro ficava eternamente em
     "carregando", sem nada carregando. Aqui ela pergunta qual dos dois é. */
  function entreguesFalhou(mes) { const p = _entregues[mes]; return !!(p && p.erro && !(p.os || []).length); }
  /* QUE MÊS É HOJE, pelo calendário de quem está olhando.
     `toISOString()` é UTC: das 21h à meia-noite do último dia do mês, o store
     achava que o mês seguinte já tinha começado — o mês que estava fechando
     caía na régua longa e parava de atualizar bem na noite em que o número mais
     importa, enquanto a tela (que usa OPERACAO.dia, local) ainda pedia o mês
     certo. Duas réguas de "que mês é hoje" no mesmo app é uma a mais. */
  function _mesLocal(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
  }
  function _mesAnterior() {
    const x = new Date();
    return _mesLocal(new Date(x.getFullYear(), x.getMonth() - 1, 1));
  }

  /* ORÇAMENTO GLOBAL de varreduras no ERP.
     O teto de 3 morava na TELA e era por chamada: `renderEntregas` chama
     `entreguesERP` três vezes (hoje, mês, ano), então um chip de ano passado
     disparava seis varreduras de uma vez sobre um ERP que já anda no limite —
     e mês que volta com timeout é justamente o que trava a fila. O orçamento
     tem de ser do store, que é quem sabe quantas estão em voo. */
  const ENTREGUES_EM_VOO = 3;
  function entreguesEmVoo() { return Object.keys(_entreguesPedindo).length; }

  /* QUANTO VALE O PACOTE NESTE APARELHO.
     Medido contra `recebidoEm` (quando ESTE aparelho recebeu), nunca contra
     `em` (quando o SERVIDOR leu o ERP). Eram réguas diferentes: o servidor
     devolve do próprio cache com o `em` da montagem, que pode ter horas; o
     cliente comparava esse carimbo com 15 minutos e concluía "vencido" toda
     vez — pedindo o mês corrente à Edge Function repetidamente, 45 de cada 60
     minutos, e repintando a tela a cada volta. Era literalmente "subir toda
     vez". Pacote antigo, sem `recebidoEm`, cai no `em` e se cura no primeiro
     pull. */
  function _validadeEntregues(mes, p) {
    if (p && (p.erro || p.velho)) return 10 * 60000;   // falha tem de se curar em minutos
    const hoje = _mesLocal();
    if (mes === hoje) return 15 * 60000;
    if (mes === _mesAnterior()) return 6 * 3600000;
    return 30 * 864e5;
  }
  function _idadeEntregues(p) {
    const carimbo = (p && (p.recebidoEm || p.em)) || 0;
    const t = new Date(carimbo).getTime();
    return Number.isFinite(t) ? Date.now() - t : Infinity;
  }
  function entreguesFresco(mes) {
    const p = _entregues[mes];
    return !!(entreguesMes(mes) && !p.erro && _idadeEntregues(p) < _validadeEntregues(mes, p));
  }

  /* A PODA SEGUE OS CHIPS, e os chips seguem o BANCO — mas só quando o banco já
     falou. `anosEntregues()` devolve `[ano atual]` enquanto `valores` não
     chegou, e isso não é "o banco só tem este ano", é "ainda não sei". Com essa
     régua provisória a poda apagava, calada e do disco, todo mês de 2025 e
     anteriores que o aparelho tinha custado 25-40 s cada para baixar — e, num
     chip de ano passado, chegava a apagar o pacote no MESMO pull que o gravou,
     deixando a tela em "carregando 12 de 12 meses" para sempre, varrendo o ERP
     em círculo. Agora: só poda com lista vinda do servidor, e nunca toca no mês
     que acabou de chegar. */
  function _podarEntregues(mesRecemChegado) {
    const doServidor = (_valores && Array.isArray(_valores.anos)) ? _valores.anos : [];
    if (!doServidor.length) return;
    const corte = String(Math.min.apply(null, doServidor));
    for (const k of Object.keys(_entregues)) {
      if (k !== mesRecemChegado && k.slice(0, 4) < corte) delete _entregues[k];
    }
  }

  /* VÁRIOS MESES DE UMA VEZ, só do que o servidor já tem guardado.
     O chip de um ano pede nove a doze meses; um a um, com teto de três em voo e
     uma fila que só anda quando a tela repinta, isso é a espera que o dono
     descreveu. Esta porta NUNCA vai ao ERP: devolve o que está no cache do
     servidor e diz o que falta. Por isso pode levar o ano inteiro sem risco —
     e funciona em aparelho novo, ou depois de sair e entrar, que é quando o
     disco local está vazio. */
  async function pullEntreguesLote(meses) {
    const querer = (meses || []).filter(m => /^\d{4}-\d{2}$/.test(m) && !entreguesFresco(m));
    if (!navigator.onLine || !querer.length) return { pedidos: 0, vieram: 0 };
    let res;
    try {
      res = await apiFn('mubisys', { action: 'entreguesMeses', meses: querer }, 60000);
    } catch { return { pedidos: querer.length, vieram: 0, erro: true }; }
    const pacotes = (res && res.pacotes) || {};
    const agora = new Date().toISOString();
    const novos = {};
    for (const [mes, p] of Object.entries(pacotes)) {
      if (!p || Number(p.v) < 2 || !Number.isFinite(Number(p.v)) || !Array.isArray(p.os)) continue;
      novos[mes] = { v: p.v || 0, em: p.em, recebidoEm: agora, mes, total: p.total, os: p.os, ...(p.velho ? {velho:true,avisoErro:p.avisoErro || ''} : {}) };
    }
    const vieram = Object.keys(novos).length;
    if (vieram) {
      _entregues = Object.assign({}, _entregues, novos);
      _podarEntregues();
      _persistirEntregues();
      _notifyListeners('entregues', { lote: Object.keys(novos) });
    }
    return { pedidos: querer.length, vieram, faltando: (res && res.faltando) || [] };
  }

  /* O MÊS A MÊS DE TODOS OS ANOS, sem descer as O.S.
     84 meses de pacote cheio seriam ~2,7 MB para desenhar 84 barras. O servidor
     agrega os MESMOS pacotes que a tela já usa e devolve uma linha por mês —
     mesma origem, mesma soma, nenhuma segunda verdade sobre dinheiro. Fica em
     memória (não em disco: é barato de refazer e envelhece junto com os meses).
     `faltando` viaja junto: mês sem pacote é mês sem dado, nunca zero. */
  let _resumoEntregues = null;
  let _resumoPedindo = null;
  function resumoEntregues() { return leituraAutorizada(_resumoEntregues); }
  async function pullEntreguesResumo(meses, forcar) {
    const lista = (meses || []).filter(m => /^\d{4}-\d{2}$/.test(m));
    if (!navigator.onLine || !lista.length) return _resumoEntregues;
    const chave = lista.slice().sort().join('|');
    if (!forcar && _resumoEntregues && _resumoEntregues.chave === chave
        && Date.now() - _resumoEntregues.emMs < 10 * 60000) return _resumoEntregues;
    if (_resumoPedindo === chave) return _resumoEntregues;
    _resumoPedindo = chave;
    try {
      const res = await apiFn('mubisys', { action: 'entreguesResumo', meses: lista }, 60000);
      if (res && Array.isArray(res.meses)) {
        _resumoEntregues = {
          chave, emMs: Date.now(),
          meses: res.meses,
          faltando: res.faltando || [],
        };
        _notifyListeners('entregues', { resumo: true });
      }
    } catch (e) {
      _resumoEntregues = Object.assign({}, _resumoEntregues || { meses: [], faltando: lista },
        { chave, emMs: Date.now(), erro: (e && e.message) || 'falhou' });
      _notifyListeners('entregues', { resumo: true, erro: true });
    } finally { _resumoPedindo = null; }
    return _resumoEntregues;
  }

  /* QUANTA GENTE A CASA TINHA EM CADA MÊS — só contagem, vinda do RH.
     Serve para ler o faturamento junto com o tamanho da operação: R$ 400 mil
     com 30 pessoas não é R$ 400 mil com 45. Nenhum nome e nenhuma data
     individual descem: a porta manda {mes, total, porArea}. O limite do dado
     vem junto (`desdeQuando`): antes da primeira saída registrada no RH, a
     contagem é um PISO, porque quem saiu antes nunca foi cadastrado. */
  let _equipeHist = null;
  let _equipePedindo = null;
  function equipeHistorico() { return _equipeHist; }
  async function pullEquipeHistorico(meses, forcar) {
    const lista = (meses || []).filter(m => /^\d{4}-\d{2}$/.test(m));
    if (!navigator.onLine || !lista.length) return _equipeHist;
    const chave = lista.slice().sort().join('|');
    if (!forcar && _equipeHist && _equipeHist.chave === chave
        && Date.now() - _equipeHist.emMs < 30 * 60000) return _equipeHist;
    if (_equipePedindo === chave) return _equipeHist;
    _equipePedindo = chave;
    try {
      const res = await apiFn('os', { action: 'equipeHistorico', meses: lista }, 60000);
      if (res && Array.isArray(res.meses)) {
        _equipeHist = { chave, emMs: Date.now(), meses: res.meses, areas: res.areas || [], desdeQuando: res.desdeQuando || '' };
        _notifyListeners('equipe', { historico: true });
      }
    } catch (e) {
      // 403 = papel sem acesso a RH. Não é erro de tela: a seção simplesmente
      // não mostra o tamanho da equipe, em vez de mostrar zero.
      _equipeHist = { chave, emMs: Date.now(), meses: [], areas: [], erro: (e && e.message) || 'falhou' };
      _notifyListeners('equipe', { historico: true, erro: true });
    } finally { _equipePedindo = null; }
    return _equipeHist;
  }

  async function pullEntreguesMes(mes, forcar) {
    if (!mes || _entreguesPedindo[mes]) return null;
    /* OFFLINE NÃO É "CARREGANDO". Antes isto devolvia null calado e a tela
       anunciava "carregando N meses…" com nada em voo — promessa que não se
       cumpre. O que já está no disco continua servindo; o que falta fica
       declarado como o que é. */
    if (!navigator.onLine) {
      _notifyListeners('entregues', { mes, offline: true });
      return null;
    }
    const atual = _entregues[mes];
    if (!forcar && entreguesFresco(mes)) return atual;
    _entreguesPedindo[mes] = true;
    try {
      // `forcar` existia dos dois lados e nunca viajava: o cliente pulava a
      // própria validade e o servidor respondia da cópia dele. Com a escada de
      // validade longa lá, um botão "conferir de novo no ERP" sem esta linha
      // seria um botão que não confere nada.
      const res = await apiFn('mubisys', { action: 'entreguesMes', mes, forcar: !!forcar }, 120000);
      if (res && Array.isArray(res.os)) {
        _entregues = Object.assign({}, _entregues, {
          [mes]: {
            v: res.v || 0,
            em: res.em,                          // quando o ERP foi lido (servidor)
            recebidoEm: new Date().toISOString(), // quando ESTE aparelho recebeu
            mes, total: res.total, os: res.os,
            // O servidor avisa quando serviu cópia velha porque o ERP não
            // respondeu (ou devolveu lista que desabou). Não é erro — é um
            // número bom com idade declarada, e a tela diz isso.
            ...(res.velho ? { velho: true, avisoErro: res.avisoErro || '' } : {}),
          },
        });
        _podarEntregues(mes);
        _persistirEntregues();
        _notifyListeners('entregues', { mes });
        return _entregues[mes];
      }
    } catch (e) {
      /* A FALHA NÃO REESCREVE `em`. Ele significa "quando o ERP foi lido", e a
         tela mostra isso como "atualizado às …" — carimbar a hora da tentativa
         fracassada fazia a tela afirmar que o número era fresco justamente
         quando a atualização falhou. A falha vai em `falhouEm`, o pacote bom
         anterior fica inteiro, e a validade curta de 10 min olha `falhouEm`. */
      const bom = atual && Array.isArray(atual.os) && atual.os.length ? atual : null;
      _entregues = Object.assign({}, _entregues, {
        [mes]: Object.assign({ mes, total: 0, os: [] }, bom || {}, {
          erro: true, falhouEm: new Date().toISOString(),
          recebidoEm: new Date().toISOString(),
        }),
      });
      _persistirEntregues();
      /* AVISAR TAMBÉM NO FRACASSO. Só o sucesso notificava, e a fila de meses
         mora no render: três meses falhando juntos deixavam o contador parado
         em "carregando 7 de 9" por minutos, com nada carregando, e o rótulo
         dizia "carregando" para mês que já tinha falhado — sendo que a tela
         sabe distinguir os dois. */
      _notifyListeners('entregues', { mes, erro: true });
    } finally { delete _entreguesPedindo[mes]; }
    return _entregues[mes] || null;
  }

  /* BAIXAR TUDO E DEIXAR GRAVADO (pedido do dono, 15/09/2026: "subir todos os
     dados via sistema e já deixa gravado").

     A fila normal só anda quando a TELA repinta: `garantirEntregues` dispara
     até três e devolve; quem puxa a próxima é o render seguinte, provocado pela
     notificação. Enquanto o dono está olhando, funciona. No instante em que ele
     troca de aba — ou fecha o quadro — o carregamento congela no meio, e ao
     voltar a tela diz "carregando 7 de 9" com nada em voo. Foi exatamente isso
     que ele viu.

     Aqui a fila anda sozinha: três trabalhadores puxam do mesmo balde até
     acabar, sem depender de nenhum render. Cada mês que chega é gravado no
     IndexedDB pelo `pullEntreguesMes` — "já deixa gravado" é consequência, não
     um passo extra.

     PRIMEIRO O SERVIDOR, DEPOIS O ERP. `pullEntreguesLote` traz num pedido só
     tudo que o servidor já tem guardado; só o que sobra custa os 25-40 s de
     varredura no ERP. Sem essa ordem, um aparelho novo pagaria o ERP inteiro
     por dados que já estavam prontos do outro lado.

     E ENQUANTO ISSO RODA, `garantirEntregues` sai da frente: dois donos da
     mesma fila estourariam o orçamento de três em voo sobre um ERP que já anda
     no limite. */
  let _tudoEntregues = null;
  function progressoEntregues() { return _tudoEntregues; }
  function pararEntregues() {
    if (_tudoEntregues && !_tudoEntregues.fim) {
      _tudoEntregues.parar = true;
      _notifyListeners('entregues', { tudo: true });
    }
  }
  async function carregarTudoEntregues(meses) {
    if (_tudoEntregues && !_tudoEntregues.fim) return _tudoEntregues;
    const lista = [...new Set((meses || []).filter(m => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();
    const contar = () => lista.filter(m => entreguesFresco(m)).length;
    _tudoEntregues = { total: lista.length, prontos: contar(), erros: [], parar: false, fim: false, etapa: 'servidor' };
    if (!lista.length) { _tudoEntregues.fim = true; return _tudoEntregues; }
    _notifyListeners('entregues', { tudo: true });
    try {
      await pullEntreguesLote(lista);
    } catch { /* o que o servidor não deu, o ERP dá abaixo */ }
    _tudoEntregues.prontos = contar();
    _tudoEntregues.etapa = 'erp';
    const fila = lista.filter(m => !entreguesFresco(m));
    _notifyListeners('entregues', { tudo: true });
    let i = 0;
    const trabalhar = async () => {
      while (i < fila.length && !_tudoEntregues.parar) {
        const m = fila[i++];
        try { await pullEntreguesMes(m); } catch { /* o veredito é o fresco abaixo */ }
        // Fresco é o veredito: pacote que chegou vazio é mês sem venda, e conta
        // como pronto. Só entra em `erros` o mês que continua sem resposta.
        if (!entreguesFresco(m)) _tudoEntregues.erros.push(m);
        _tudoEntregues.prontos = contar();
        _notifyListeners('entregues', { tudo: true });
      }
    };
    await Promise.all(Array.from({ length: ENTREGUES_EM_VOO }, trabalhar));
    _tudoEntregues.fim = true;
    _tudoEntregues.em = new Date().toISOString();
    _notifyListeners('entregues', { tudo: true, fim: true });
    return _tudoEntregues;
  }

  /* A FILA MORA AQUI, não no render. A tela só diz de quais meses precisa; o
     store decide quantos pedir agora, respeitando o orçamento global. */
  function garantirEntregues(meses) {
    const faltam = (meses || []).filter(m => /^\d{4}-\d{2}$/.test(m) && !entreguesFresco(m) && !_entreguesPedindo[m]);
    if (!faltam.length) return 0;
    // Carregamento completo em curso: ele é o dono da fila. Dois donos
    // estourariam o teto de três em voo sobre um ERP que já anda no limite.
    if (_tudoEntregues && !_tudoEntregues.fim) return faltam.length;
    const vagas = Math.max(0, ENTREGUES_EM_VOO - entreguesEmVoo());
    // Quem nunca veio primeiro; depois quem falhou (a tentativa de novo não
    // pode empurrar para trás o mês que ainda não chegou nenhuma vez).
    const nunca = faltam.filter(m => !_entregues[m]).sort().reverse();
    const falhos = faltam.filter(m => _entregues[m]).sort().reverse();
    for (const m of nunca.concat(falhos).slice(0, vagas)) pullEntreguesMes(m);
    return faltam.length;
  }

  // ── Elenco: pessoas do RH e veículos do Ativos (uma base só) ─────────────
  // MORA NO INDEXEDDB, não no localStorage: desde 14/09/2026 o pacote traz a
  // FOTO da ficha (30 fotos ≈ 400 KB) e os 7 sistemas dividem 5 MB de
  // localStorage por origem — jogar isso lá estourava a cota de todo mundo.
  const ELENCO_VAZIO = { em: '', pessoas: [], antigos: [], veiculos: [], ferias: [], ausencias: [], avisos: [], fichaRH: false, papel: '' };
  let _elenco = ELENCO_VAZIO;
  function elenco() { return _elenco || ELENCO_VAZIO; }

  /* O GATE DO SERVIDOR NÃO ALCANÇA O QUE JÁ ESTÁ NO APARELHO.
     O tablet da fábrica é compartilhado. A gestão entra, o elenco COMPLETO
     (com férias, atestados e aviso prévio) fica gravado no IndexedDB, e a
     montagem entra em seguida. O boot lê o pacote do disco sem olhar quem está
     logado agora, e o `pullElenco` ainda espera 30 min antes de renovar — nessa
     janela quem entrou SEM SENHA lia a ficha de RH de 35 pessoas, com o gate do
     servidor intacto e sem nada acusando.
     (E a saída não salvava: `limparCache` desiste quando há fila pendente.)

     Então o pacote passa a andar carimbado com o papel que o baixou, e a
     leitura poda o que o papel de agora não pode ver. Podar é o que vale —
     apenas apagar deixaria a tela dizendo "ninguém está fora". */
  const _vePapelFicha = p => ['admin', 'pcp'].includes(String(p || ''));
  function _papelAtual() { const u = getUser(); return String((u && u.papel) || ''); }
  function _podarElenco(pac) {
    const base = Object.assign({}, ELENCO_VAZIO, pac || {});
    const papel = _papelAtual();
    if (_vePapelFicha(papel)) return base;
    /* Freelancer (F07): a tag, o CPF pendente e o ID repetido servem a quem
       escolhe gente no seletor (admin, pcp e operação), como no servidor. A
       montagem fica com o contrato com ID como pessoa comum, e sem o contrato
       sem ID, que não serve ao celular. */
    const veContrato = papel === 'operacao';
    const semId = p => p && p.freelancer === true && !/^\d{6}$/.test(String(p.id || '').trim());
    return Object.assign(base, {
      fichaRH: false,
      ferias: [],
      ausencias: [],
      avisos: [],
      // Quem já saiu (e o contrato encerrado ou vencido) só desce para
      // admin/pcp: o pacote que a gestão deixou no tablet não passa à montagem.
      antigos: [],
      // O fim e a situação do contrato de freelancer (F07) são do RH, como a
      // situação da ficha.
      pessoas: (base.pessoas || []).filter(p => veContrato || !semId(p)).map(p => {
        const q = Object.assign({}, p, { statusId: '', status: '' });
        delete q.contratoFim; delete q.situacaoContrato;
        if (!veContrato) { if (q.freelancer === true) q.cargo = ''; delete q.freelancer; delete q.semCpf; delete q.cpfInvalido; delete q.idRepetido; }
        return q;
      }),
    });
  }
  async function _lerElencoDisco() {
    try {
      const db = await _openDB();
      return await new Promise((resolve, reject) => {
        const tx  = db.transaction('os', 'readonly');
        const req = tx.objectStore('os').get('elenco');
        req.onsuccess = e => resolve(e.target.result || null);
        req.onerror   = e => reject(e.target.error);
      });
    } catch { return null; }
  }
  async function _gravarElencoDisco(pac) {
    if (_semIDB) return;                      // aba privada: elenco só em memória
    try {
      const db = await _openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('os', 'readwrite');
        tx.objectStore('os').put(pac, 'elenco');
        tx.oncomplete = resolve;
        tx.onerror    = e => reject(e.target.error);
      });
    } catch (e) { console.warn('[store] elenco não gravou no IndexedDB', e); }
  }
  async function _apagarElencoDisco() {
    if (_semIDB) return;
    try {
      const db = await _openDB();
      await new Promise((resolve) => {
        const tx = db.transaction('os', 'readwrite');
        tx.objectStore('os').delete('elenco');
        tx.oncomplete = resolve;
        tx.onerror = resolve;   // sair do sistema nunca trava por causa do cache
      });
    } catch { /* base já fechada/apagada: nada a apagar */ }
  }
  /* `leve`: o espelho do instalador só precisa de ID e nome (a equipe da O.S.
     grava o ID do RH desde 29/09/2026): sem as fotos, ~10 KB em vez de ~500.
     Pacote leve não serve à gestão, que baixa o completo na volta seguinte. */
  /* `semCache` (F07, "Atualizar elenco" do seletor da equipe): a pessoa foi
     cadastrada no RH agora; o servidor relê as fichas em vez de usar a cópia
     de 60 s. Devolve true quando o pacote novo chegou. */
  async function pullElenco(forcar, opts) {
    const leve = !!(opts && opts.leve);
    const semCache = !!(opts && opts.semCache);
    if (!navigator.onLine) return false;
    const idade = _elenco.em ? Date.now() - new Date(_elenco.em).getTime() : Infinity;
    // Papel diferente do que baixou o pacote = pacote velho, por mais novo que
    // seja o relógio: a gestão enxerga o que a montagem não pode, e vice-versa.
    // Sem isto, o crachá novo passaria até 30 min servindo a régua do anterior.
    const trocouPapel = String(_elenco.papel || '') !== _papelAtual();
    const faltaFoto = !!_elenco.leve && !leve;
    if (!forcar && !trocouPapel && !faltaFoto && idade < 30 * 60000) return false;
    try {
      // `freelancers`: esta tela conhece o contrato de freelancer (F07). Sem o
      // pedido, o servidor responde como para a tela antiga, sem contratos.
      const res = await api(Object.assign({ action: 'elenco', freelancers: true }, leve ? { leve: true } : {}, semCache ? { forcar: true } : {}));
      if (res && Array.isArray(res.pessoas)) {
        _elenco = {
          em: res.em || new Date().toISOString(),
          pessoas: res.pessoas,
          // Quem já saiu: só id e nome, para a O.S. antiga gravada por ID.
          antigos: Array.isArray(res.antigos) ? res.antigos : [],
          veiculos: res.veiculos || [],
          ferias: res.ferias || [],
          ausencias: res.ausencias || [],
          // ID repetido entre ficha e contrato de freelancer (F07): só admin/pcp.
          avisos: Array.isArray(res.avisos) ? res.avisos : [],
          // O servidor só manda férias/ausências para admin/pcp. `fichaRH:false`
          // quer dizer "veio vazio porque você não pode ver", e não "não há
          // ninguém fora" — a tela precisa saber a diferença. Pacote antigo (sem
          // o campo) trazia a ficha, então ausente vale como true.
          fichaRH: res.fichaRH !== false,
          papel: _papelAtual(),   // carimbo de quem baixou — ver _podarElenco
          leve,
        };
        await _gravarElencoDisco(_elenco);
        _notifyListeners('elenco', _elenco);
        return true;
      }
    } catch (e) { /* sem sessão: o pull normal avisa */ }
    return false;
  }

  // ── Fotos ─────────────────────────────────────────────────────────────────
  // Comprime imagem antes de gravar (max 1280px, JPEG 0.75)
  async function compressImage(file) {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        // Celular sem memória para a foto grande: o canvas falha em vez de
        // devolver a imagem. Vira null, que o pushPhoto avisa.
        try {
          const MAX = 1280;
          let { width, height } = img;
          if (width > MAX || height > MAX) {
            const ratio = Math.min(MAX / width, MAX / height);
            width  = Math.round(width  * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width  = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/jpeg', 0.75));
        } catch { URL.revokeObjectURL(url); resolve(null); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  /* A FOTO VOLTA NA HORA; O ENVIO É DA FILA.
     Antes o pushPhoto esperava o upload (até 15 s por foto) para devolver o
     id, e só então a tela ligava a foto à O.S. Com sinal fraco, 3 fotos eram
     45 s de "Enviando": se o instalador fechava a ficha ou abria outra nesse
     meio tempo, a foto caía na O.S errada ou em nenhuma. E se o celular
     fechasse a aba durante a espera, a foto guardada não estava nem na fila.
     Agora ela é guardada, entra na fila e o id volta logo; a fila sobe o
     arquivo (o servidor aceita o mesmo id duas vezes).
     Foto que não deu para ler ou guardar devolve null e é DITA ('foto-falhou'):
     antes sumia calada, e o instalador achava que era só lentidão. */
  /* A FOTO SABE DE QUAL O.S. É (F24, 01/10/2026). Com o id da O.S., a foto
     nasce foto_<osId>_<hora>_<sorteio>: o arquivo no servidor diz a O.S. sem
     ninguém varrer as listas. Cabe nas duas réguas do servidor (o putPhoto do
     pcp-sync e o idFoto do _shared, [\w.-]{1,100}): o UUID da O.S. manual dá
     62 caracteres; o mub-<número> do ERP, uns 35. Id de O.S. com outro
     caractere (ou comprido demais) e quem não passa a O.S. (o celular) ficam
     no formato antigo, foto_<hora>_<sorteio>. As fotos antigas não migram. */
  const ID_OS_NA_FOTO = /^[A-Za-z0-9-]{1,60}$/;
  /* O APARELHO SE DEFENDE DO SERVIDOR VELHO (revisão da F24, M4 e B2). O
     pcp-sync de antes da F24 só aceita foto_<hora>_<sorteio> e responde 422
     "Identificação da foto inválida." ao id com a O.S. Se a tela subir antes
     do servidor (aconteceu em 25/09), toda foto da ficha ficaria presa na
     fila, sem chegar aos outros aparelhos e prendendo o Sair. Recebido esse
     422 numa foto de id novo, o aparelho:
     - guarda o arquivo com o id antigo (a mesma hora e o mesmo sorteio,
       sem a O.S.) e só depois apaga o de id novo: a foto não se perde;
     - troca o id no envio da foto, nas O.S. que esperam envio na fila e nas
       O.S. do aparelho; a O.S. que já tinha subido citando o id novo volta
       para a fila com o id antigo;
     - avisa a tela ('foto-renomeada'), que troca no rascunho da ficha aberta;
     - e manda a foto de novo, na mesma volta da fila.
     Outro 422 (foto grande, tipo errado) segue como antes. */
  const ID_FOTO_COM_OS = /^foto_([A-Za-z0-9-]{1,60})_(\d{10,})_([a-z0-9]{1,16})$/;
  function idFotoAntigo(id) {
    const m = ID_FOTO_COM_OS.exec(String(id || ''));
    return m ? `foto_${m[2]}_${m[3]}` : '';
  }
  function recusaDoIdNovo(e, fileId) {
    if (!e || (e.status !== 422 && e.status !== 400)) return '';
    if (!/identifica[cç][aã]o da foto/i.test(String(e.servidor || e.message || ''))) return '';
    return idFotoAntigo(fileId);
  }
  // Troca o id em qualquer lugar do valor; devolve o mesmo objeto quando nada mudou.
  function trocarIdFoto(v, de, para) {
    if (v === de) return para;
    if (Array.isArray(v)) {
      let mudou = false;
      const r = v.map(x => { const y = trocarIdFoto(x, de, para); if (y !== x) mudou = true; return y; });
      return mudou ? r : v;
    }
    if (v && typeof v === 'object') {
      let mudou = false;
      const r = {};
      for (const [k, x] of Object.entries(v)) { const y = trocarIdFoto(x, de, para); if (y !== x) mudou = true; r[k] = y; }
      return mudou ? r : v;
    }
    return v;
  }
  async function renomearFotoNoAparelho(de, para, base64, mime) {
    try { await putFoto(para, base64, mime || 'image/jpeg'); } catch (e) { console.warn('[store] foto renomeada sem cópia local', e); }
    const q = getQueue().map(x => {
      if ((x.action === 'putPhoto' || x.action === 'deletePhoto') && x.fileId === de) return { ...x, fileId: para };
      if (x.action === 'upsert' && x.os) { const os2 = trocarIdFoto(x.os, de, para); return os2 === x.os ? x : { ...x, os: os2 }; }
      return x;
    });
    _gravarFila(q);
    _failCount.delete('putPhoto:' + de);
    const mudaram = [];
    const all = getAllOS().map(o => { const o2 = trocarIdFoto(o, de, para); if (o2 !== o) mudaram.push(o2); return o2; });
    if (mudaram.length) {
      _setAllOS(all);
      // A O.S. que já subiu citando o id novo volta para a fila com o antigo.
      for (const o of mudaram) if (!getQueue().some(x => x.action === 'upsert' && x.os && x.os.id === o.id))
        _enqueue({ action: 'upsert', os: o, fila: Date.now() + '-' + Math.random().toString(36).slice(2, 8) });
    }
    try { await delFoto(de); } catch {}
    _notifyListeners('foto-renomeada', { de, para });
  }
  function novoIdFoto(osId) {
    const os = String(osId == null ? '' : osId).trim();
    return 'foto_' + (ID_OS_NA_FOTO.test(os) ? os + '_' : '') + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }
  async function pushPhoto(file, osId) {
    const base64 = await compressImage(file);
    if (!base64) {
      _notifyListeners('foto-falhou', { motivo: 'Não deu para ler esta foto. Tire de novo pela câmera.' });
      return null;
    }
    const mime   = 'image/jpeg';
    const fileId = novoIdFoto(osId), anexadoEm = new Date().toISOString();

    try {
      await putFoto(fileId, base64, mime);
    } catch (e) {
      // Sem espaço no aparelho para guardar: com sinal, sobe direto (a tela
      // espera, mas a foto não se perde); sem sinal, é dito.
      console.error('[store] foto não coube no aparelho', e);
      if (_baseFechada) {
        _notifyListeners('foto-falhou', { motivo: 'O app foi aberto em outra aba. Recarregue a página e tire a foto de novo.' });
        return null;
      }
      if (navigator.onLine) {
        try {
          const res = await apiFn('os', { action: 'putPhoto', base64, mime, fileId, anexadoEm }, PRAZO_FOTO_MS);
          if (res && res.fileId) return res.fileId;
        } catch (e) {
          // O servidor de antes da F24 recusa o id com a O.S.: vai com o id antigo.
          const antigo = recusaDoIdNovo(e, fileId);
          if (antigo) {
            try { const res = await apiFn('os', { action: 'putPhoto', base64, mime, fileId: antigo, anexadoEm }, PRAZO_FOTO_MS); if (res && res.fileId) return res.fileId; } catch {}
          }
        }
      }
      _notifyListeners('foto-falhou', { motivo: 'Celular sem espaço para guardar a foto. Libere espaço e tire de novo.' });
      return null;
    }

    _enqueue({ action: 'putPhoto', mime, fileId, anexadoEm });
    trySync();
    return fileId;
  }

  // Remove a foto local E do servidor (enfileira deletePhoto na fila de sync).
  // delFoto sozinho só apagava do IndexedDB — o blob ficava para sempre no
  // servidor e nos outros aparelhos.
  /* `motivo` (A2, 11/10/2026): foto de O.S. finalizada é a prova da entrega e
     o servidor só a apaga pela gestão do PCP com o motivo, que vai no pedido. */
  function delFotoSync(fileId, motivo) {
    if (!fileId) return;
    const m = String(motivo || '').trim();
    if (_enqueue(m ? { action: 'deletePhoto', fileId, motivo: m } : { action: 'deletePhoto', fileId }) === false) return false;
    delFoto(fileId);
    trySync();
  }

  async function pullPhoto(fileId) {
    // Cache local primeiro
    const local = await getFoto(fileId);
    if (local) return local.base64;

    if (!navigator.onLine) return null;
    try {
      const res = await api({ action: 'getPhoto', fileId });
      if (res.base64) {
        await putFoto(fileId, res.base64, res.mime || 'image/jpeg');
        return res.base64;
      }
    } catch {}
    return null;
  }

  // ── Identidade local ──────────────────────────────────────────────────────
  function getUser()         { return lsGet(K.USER,       null); }
  function setUser(u)        { lsSet(K.USER, u); }
  function getInstalador()   { return lsGet(K.INSTALADOR, null); }
  function setInstalador(n)  { lsSet(K.INSTALADOR, n); }
  function getLastSync()     { return lsGet(K.LASTSYNC,   null); }

  // ── Limpar o dado local (sair no aparelho compartilhado) ──────────────────
  // O logout apagava só o crachá. As O.S ficavam no localStorage (cliente,
  // endereço, telefone) e as fotos no IndexedDB — e equipe.html#comercial lê
  // tudo isso direto do cache. No tablet da produção, quem pegasse o aparelho
  // depois do gestor lia a carteira inteira sem senha.
  //
  // NUNCA limpa com fila pendente: o trabalho ainda não enviado só existe aqui.
  // Devolve false nesse caso para o chamador poder avisar.
  //
  // O pacote de configuração FICA (o espelho precisa da lista de instaladores
  // para a pessoa tocar no próprio nome, e sem crachá não há como rebaixá-lo do
  // servidor), mas os dois campos sensíveis dele saem: `usuarios` e a agenda de
  // `funcionarios` com os telefones — que só o crachá de admin recebe.
  function limparCache() {
    /* O ELENCO SAI SEMPRE, ANTES DE QUALQUER DESISTÊNCIA.
       Abaixo, `limparCache` devolve false quando há fila pendente — e com
       razão: as O.S da fila só existem neste aparelho e apagá-las perderia o
       trabalho do dia. Mas o elenco não é trabalho de ninguém, é cache do RH.
       Deixá-lo para trás fazia a saída "com fila" entregar a ficha de 35
       pessoas ao próximo crachá — inclusive o da montagem, que entra sem senha. */
    try {
      _elenco = ELENCO_VAZIO;
      localStorage.removeItem(K.ELENCO);
      _apagarElencoDisco();
      /* O FATURAMENTO ENTREGUE SAI JUNTO COM O ELENCO, antes da trava da fila.
         Quem sai com trabalho ainda não enviado — o caso comum no tablet da
         produção — devolvia o aparelho com o valor entregue do ERP guardado
         nele, ao alcance do próximo crachá, inclusive o da montagem, que entra
         sem senha. O botão de sair avisa que o cache das O.S fica; isso vale
         para o trabalho da pessoa, não para dinheiro da casa. */
      _entregues = {};
      localStorage.removeItem(K.ENTREGUES);
      if (_entreguesTimer) { clearTimeout(_entreguesTimer); _entreguesTimer = null; }
      _apagarEntreguesDisco();
      // As regras do programa (comissão, divisão) também: são da gestão.
      _regras = null;
      _apagarRegrasDisco();
      // O aviso da divisão recusada leva nomes e percentuais: é da gestão.
      localStorage.removeItem(K.ALOCDESC);
      // O da marca de entrega recusada também (E4).
      localStorage.removeItem(K.ENTDESC);
    } catch {}
    /* O RASCUNHO E O RELATÓRIO DO FECHAR O DIA (lote.js, F14) SAEM JUNTO, antes
       da trava da fila (revisão da F14). O relatório guarda o antes de cada O.S.
       (equipe, divisão, quem lançou) para o Desfazer: é da sessão que saiu, e
       não do trabalho que ainda está na fila. A gravação na fila continua
       sendo mandada; só o Desfazer do lote deixa de existir neste aparelho. */
    try { indexedDB.deleteDatabase('impresilk_lote'); } catch {}
    // O rascunho dos diálogos da ficha (F24: Abonar, Cancelar, retrabalho) também é da sessão que saiu.
    try { indexedDB.deleteDatabase('impresilk_rascunhos'); } catch {}
    if (getQueue().length) return false;
    try {
      localStorage.removeItem(K.OS);
      localStorage.removeItem(K.FILA);
      localStorage.removeItem(K.CONFERIR);
      _conferirEdicaoAnterior.clear();
      _leituraIsolada.clear();
      _filaMem = null;
      localStorage.removeItem(K.LASTSYNC);
      localStorage.removeItem(K.VALORES);
      localStorage.removeItem(K.ELENCO);
      localStorage.removeItem(K.ENTREGUES);
      localStorage.removeItem(K.CURSOR);
      localStorage.removeItem(K.CFGVER);
      _osHistorico.clear();
      _entregues = {};
      _valores = { em: '', mapa: {} };
      _elenco = ELENCO_VAZIO;
      const cfg = lsGet(K.CFG, null);
      if (cfg && typeof cfg === 'object') {
        const { usuarios: _u, funcionarios: _f, ...resto } = cfg;
        lsSet(K.CFG, resto);
      }
    } catch {}
    try {
      // Cancela gravação agendada e zera a memória ANTES de derrubar a base:
      // sem isto o _persistirOS pendente recriava a lista logo depois do
      // delete, e getAllOS() seguia servindo as O.S da sessão que saiu.
      if (_osTimer) { clearTimeout(_osTimer); _osTimer = null; }
      _osMem = null; _prontoP = null;
      if (_db) { _db.close(); _db = null; }
      indexedDB.deleteDatabase('impresilk_inst');
    } catch {}
    return true;
  }

  // ── Resolver conflito manualmente ─────────────────────────────────────────
  // Sobrescreve O.S local com versão do servidor
  function aceitarServidor(remoteOS) {
    const all = getAllOS();
    const idx = all.findIndex(o => o.id === remoteOS.id);
    if (idx >= 0) all[idx] = remoteOS; else all.push(remoteOS);
    _setAllOS(all);
    // Remove item da fila para esta O.S e libera a flag de conflito.
    const q = getQueue().filter(x => !(x.action === 'upsert' && x.os.id === remoteOS.id));
    _gravarFila(q);
    _flagged.delete('upsert:' + remoteOS.id);
    _conflitoRemoto.delete(remoteOS.id);
  }

  // Força sobrescrita: grava o local e re-enfileira
  function sobrescreverServidor(localOS, mesclar) {
    /* VAI A VERSÃO MAIS NOVA DESTE APARELHO, NÃO A DA HORA DO CONFLITO. O
       `localOS` é a cópia que estava na fila quando o conflito apareceu. Quem
       seguiu trabalhando na ficha antes de tocar no botão (mais fotos, a
       finalização) tinha essas gravações trocadas pela cópia velha. A lista
       tem preferência no empate porque o objeto dela costuma ser o rascunho da
       ficha aberta: o rev adotado abaixo chega a ele, e a gravação seguinte da
       mesma ficha não bate no mesmo conflito. */
    const naLista = getAllOS().find(o => o.id === localOS.id);
    const naFila  = (getQueue().find(x => x.action === 'upsert' && x.os && x.os.id === localOS.id) || {}).os;
    const t = o => new Date((o && o.atualizadoEm) || 0).getTime();
    let alvo = localOS;
    if (naFila && t(naFila) > t(alvo)) alvo = naFila;
    if (naLista && t(naLista) >= t(alvo)) alvo = naLista;
    localOS = alvo;
    // A mescla com o servidor (fotos e saída da rua) vai no objeto que SAI
    // daqui. Feita antes, na cópia da hora do conflito, ela era trocada pelo
    // objeto da lista no empate e o envio ia sem as fotos que o diálogo
    // prometeu manter.
    if (typeof mesclar === 'function') mesclar(localOS);
    // Atualiza timestamp para ser mais novo
    localOS.atualizadoEm = new Date().toISOString();
    // ...e adota o rev que o servidor mostrou no banner. Forçar é dizer "minha
    // versão vence a de vocês", não "reenviar a mesma base": sem isto o reenvio
    // bateria exatamente no mesmo conflito, para sempre, e o botão não faria
    // nada além de girar a fila.
    const remoto = _conflitoRemoto.get(localOS.id);
    if (remoto && typeof remoto.rev === 'number') localOS.rev = remoto.rev;
    _conflitoRemoto.delete(localOS.id);
    _flagged.delete('upsert:' + localOS.id);
    _salvarOS(localOS, !!remoto);
    return localOS;
  }

  // ── Reconexão automática ───────────────────────────────────────────────────
  window.addEventListener('online',  () => { trySync(); });
  window.addEventListener('offline', () => { _notifySync('offline', getQueue().length); });

  // ── Backup ────────────────────────────────────────────────────────────────
  function exportarBackup() {
    return {
      versao:      4,
      exportadoEm: new Date().toISOString(),
      os:  getAllOS(),
      cfg: getCFG()
    };
  }

  function importarBackup(data) {
    if (!data || !Array.isArray(data.os)) throw new Error('Arquivo inválido');
    _setAllOS(data.os);
    if (data.cfg) lsSet(K.CFG, data.cfg);
    // Limpa a fila pendente — referências a IDs que sumiram no backup virariam
    // erros eternos no servidor; o pull seguinte re-sincroniza o que faltar.
    // MENOS AS FOTOS: foto que ainda não subiu só existe neste aparelho, e o
    // arquivo do backup não a traz. Zerar o envio dela a perdia para sempre.
    _gravarFila(getQueue().filter(x => x.action === 'putPhoto' || x.action === 'deletePhoto'));
    _flagged.clear();
    _failCount.clear();
  }

  // ── Carimbo de DIA para as horas de saída/retorno ─────────────────────────
  // horaSaida/horaRetorno são 'HH:MM' sem data — campos vitalícios da O.S. A
  // Linha do Tempo então respondia "quem rodou na rua no dia X?" filtrando pelo
  // agendamento ATUAL: bastava reagendar para a saída mudar de dia e a história
  // ser reescrita (a equipe saiu dia 05, choveu, remarcou p/ 12 → o dia 05
  // aparecia vazio e o dia 12 com uma saída que nunca houve).
  //
  // Aqui a hora ganha o dia em que foi carimbada. O dia vem do agendamento
  // vigente no momento do carimbo (é o dia em que a equipe está trabalhando),
  // com hoje como último recurso. Corrigir a hora depois NÃO muda o dia já
  // carimbado — só o próprio campo de hora ficar vazio apaga o carimbo.
  //
  // Grava ISO LOCAL (sem Z) de propósito: quem lê usa diaLocalISO, que parseia
  // como hora local — assim o dia volta igual ao que foi gravado.
  //
  // `aoVivo` (opcional): a hora foi carimbada NO ATO (a equipe tocou agora, no
  // espelho ou no botão da gestão). Aí o dia é hoje, e não o da agenda: a O.S
  // vencida executada hoje saía como "sem retorno" num dia em que ninguém saiu,
  // e o serviço de vários dias punha a volta do carro no primeiro dia. Sem o
  // parâmetro vale a regra da agenda, que é a certa para hora digitada depois.
  function carimbarMomento(os, campoHora, campoStamp, aoVivo) {
    if (!os) return;
    const m = String(os[campoHora] || '').match(/^(\d{1,2}):(\d{2})/);
    if (!m) { delete os[campoStamp]; return; }
    const jaTem = /^\d{4}-\d{2}-\d{2}/.test(String(os[campoStamp] || ''))
      ? String(os[campoStamp]).slice(0, 10) : '';
    const agendado = String((os.instalacao && os.instalacao.data) || '');
    const d = new Date();
    const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const dia = jaTem || (aoVivo === true ? hoje : (/^\d{4}-\d{2}-\d{2}$/.test(agendado) ? agendado : hoje));
    os[campoStamp] = `${dia}T${m[1].padStart(2, '0')}:${m[2]}:00`;
    /* VIRADA DA MEIA-NOITE. Instalação noturna (loja, shopping, fachada) que
       volta depois da meia-noite: saída 22:00 e retorno 01:30 ganhavam o mesmo
       dia, o retorno ficava ANTES da saída, o servidor recusava a O.S inteira
       (400) e a finalização, as fotos e o retorno ficavam presos no celular.
       Retorno recém-carimbado antes da saída é do dia seguinte, a mesma
       virada que OPERACAO.horas já faz. Só quando o dia não veio de antes. */
    const saida = String(os.saidaEm || '');
    if (campoStamp === 'retornoEm' && !jaTem && /^\d{4}-\d{2}-\d{2}T/.test(saida) && os[campoStamp] < saida.slice(0, 19)) {
      const [a, mm, dd] = dia.split('-').map(Number);
      const seg = new Date(a, mm - 1, dd + 1);
      const diaSeg = `${seg.getFullYear()}-${String(seg.getMonth() + 1).padStart(2, '0')}-${String(seg.getDate()).padStart(2, '0')}`;
      os[campoStamp] = `${diaSeg}T${m[1].padStart(2, '0')}:${m[2]}:00`;
    }
  }

  // ── UUID v4 cripto-seguro (fallback p/ Math.random em ambientes antigos) ──
  function uuid() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const b = new Uint8Array(16);
        crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40; // version 4
        b[8] = (b[8] & 0x3f) | 0x80; // variant 10
        const h = [...b].map(x => x.toString(16).padStart(2, '0'));
        return `${h.slice(0,4).join('')}-${h.slice(4,6).join('')}-${h.slice(6,8).join('')}-${h.slice(8,10).join('')}-${h.slice(10,16).join('')}`;
      }
    } catch {}
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // ── API pública ───────────────────────────────────────────────────────────
  return {
    // CRUD O.S
    getAllOS, getOS, saveOS, pronto, versaoOS: () => _osVersao,
    // CFG
    getCFG, saveCFG,
    // Identidade
    getUser, setUser, getInstalador, setInstalador, getLastSync, limparCache,
    // Sync
    trySync, pull, pullCFG, pullValores, valores, valoresEm, pullElenco, elenco, pullEntreguesMes, entreguesMes, entreguesFalhou, anosEntregues,
    pullEntreguesLote, garantirEntregues, entreguesEmVoo, entreguesFresco,
    carregarTudoEntregues, progressoEntregues, pararEntregues,
    pullEntreguesResumo, resumoEntregues,
    pullEquipeHistorico, equipeHistorico,
    iniciarMaestro, sincronizarAgora, buscarHistorico, historico, faixaHistorico, JANELA_LOCAL_DIAS,
    // Diário de auditoria (só gestão, sob demanda)
    auditoriaOS,
    // A régua do servidor para a troca do nome pelo ID (F12, só gestão, sob demanda)
    conferirNomes,
    // Regras do programa (só gestão; cópia local para a prévia offline)
    regrasLocais, lerRegrasDisco, pullRegras,
    // Fotos
    pushPhoto, novoIdFoto, idFotoAntigo, pullPhoto, putFoto, getFoto, delFoto, delFotoSync,
    // Eventos
    onSync, onConflict, on, conflitoCFG, resolverCFG,
    // Divisão da equipe recusada pelo servidor (aviso fixo, F08)
    avisosAlocacao, dispensarAvisoAlocacao,
    // Marca de entrega por item recusada pelo servidor (aviso fixo, E4)
    avisosEntregas, dispensarAvisoEntregas,
    // Conflito manual
    aceitarServidor, sobrescreverServidor,
    // Fila
    getQueue, avisoEdicaoAnterior,
    // Backup
    exportarBackup, importarBackup,
    // Utilitários
    uuid, api, apiFn, carimbarMomento
  };
})();

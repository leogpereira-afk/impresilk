'use strict';

/* FECHAR O DIA: O LOTE DA GESTÃO (F14 do programa das equipes, 30/09/2026).
   Fato medido: nenhum instalador usa o celular, e toda execução é lançada
   pela gestão (a conta pcp) no PC da fábrica. Esta tela é o lote
   dele, dentro de Entregas, só para admin e pcp, com dois modos:
   - "Dia": as O.S. do dia agrupadas por volta (dia, carro e equipe);
   - "Pendências do mês": as instalações entregues sem divisão confirmada e
     as baixadas pelo ERP a lançar, já preenchidas pela sugestão da divisão
     (DIVISAO.alocacaoSugerida, pelo componente ALOCUI). A baixa do ERP fica
     marcada "sem prova" e mostra o saldo de cada item.

   EM CADA GRUPO (a volta): a divisão da equipe (o componente ALOCUI da F09,
   uma vez para as O.S. da volta), a chegada conferida do carro (grava
   retornoConferido em cada O.S.; o servidor só aceita de admin e pcp) e a
   conferência da volta, no molde do salvarConferenciaVolta.
   EM CADA LINHA (a O.S.): a data já preenchida, o retrabalho ("Não" num
   toque; "Sim" abre a pergunta de sempre, perguntarRetrabalho), a entrega
   dos itens ("Todos os itens entregues" num toque, ou a lista para marcar a
   parte, pelo motor ENTREGA_ITEM com via 'lote'), a conferência do que o
   celular declarou (E5) e as faltas da linha.

   SALVAR grava O.S. por O.S., relendo cada uma do STORE antes, pela mesma
   regra do Lançar entrega (aplicarLancamento, F13). O resultado de cada
   linha aparece nela (gravada, na fila, recusada, conflito), e uma recusa ou
   um conflito não seguram as outras. O lote inteiro tem Desfazer.
   O RASCUNHO mora no IndexedDB (base própria, 'impresilk_lote'), por modo e
   dia, e sobrevive a fechar a tela e recarregar. Sair do app o apaga
   (store.js, limparCache).
   ATALHOS no computador: setas entre as linhas, Enter confirma a linha em
   foco, Ctrl+Enter salva. Tecla simples nunca dispara dentro de campo.

   O QUE O LOTE NÃO FAZ (dito na tela, no quadro do primeiro uso):
   - não finaliza a O.S. aberta: marca a entrega dos itens; a finalização
     segue na ficha (fotos e retorno) ou na baixa do ERP;
   - não marca parte em O.S. já finalizada (o motor recusa marca em O.S.
     finalizada): para isso, reabrir pela ficha;
   - a O.S. cancelada fica fora, a do ERP e a da gestão (F16,
     OPERACAO.cancelada), e o cabeçalho a conta;
   - não entrega nem lança a O.S. que está na lista "ERP diz entregue, PCP
     tem saldo" (E7) sem a decisão da gestão: a linha manda decidir em
     Entregas;
   - NÃO CANCELA O.S. (PENDÊNCIA: a F16 pediu o cancelamento pelo lote; fica
     para depois). Cancelar é na ficha, com o motivo.
   JUNÇÃO DA v142 (F14 com F16 e E7): a data sugerida é a mesma do Lançar
   entrega (diaSugeridoDaBaixaERP, casa.js: o retorno ou a agenda só até 7
   dias antes da baixa e fora de período fechado, e a linha diz de onde a
   data veio) e a do dia em que a O.S. já conta (diaEntrega); o Desfazer não pede para tirar o lançamento de O.S.
   cancelada, e diz o aviso que o servidor devolver.
   Textos para quem usa: português, sem travessão. */
const LOTE = (() => {
  const BASE = 'impresilk_lote', LOJA = 'rascunhos', VERSAO = 1;
  const RELATORIOS_GUARDADOS = 5;
  const lista = v => Array.isArray(v) ? v : [];
  const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const copia = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const texto = v => v == null ? '' : String(v).trim();
  const escL = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c])));
  const diaOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && Number.isFinite(Date.parse(v + 'T12:00:00Z')) && new Date(Date.parse(v + 'T12:00:00Z')).toISOString().slice(0, 10) === v;
  const horaOk = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
  const loja = o => (o && o.store) || (typeof STORE !== 'undefined' ? STORE : null);
  const hoje = () => (typeof hojeISO === 'function' ? hojeISO() : OPERACAO.dia(new Date()));
  const agoraISO = () => (typeof nowISO === 'function' ? nowISO() : new Date().toISOString());
  const papel = () => String((typeof STATE !== 'undefined' && STATE.user && STATE.user.papel) || '');
  const gestao = () => ['admin', 'pcp'].includes(papel());
  const usuario = () => { const u = (typeof STATE !== 'undefined' && STATE.user) || {}; return String(u.usuario || u.nome || ''); };
  const nomeUsuario = () => String((typeof STATE !== 'undefined' && STATE.user && STATE.user.nome) || '');
  const temMotor = () => typeof ENTREGA_ITEM !== 'undefined' && ENTREGA_ITEM && typeof ENTREGA_ITEM.validarEvento === 'function';
  /* AS MARCAS ANTIGAS POR ITEM SÃO SÓ LEITURA (D-016, M13, onda acabamento):
     o lote não marca "Todos os itens entregues", a parte nem o "Conferir o
     declarado". A entrega da O.S. aberta se confere em "Conferir itens e
     equipe"; o que já foi marcado continua lido (itensDe, saldo). */
  const marcasNovas = () => temMotor() && ENTREGA_ITEM.MARCAS_NOVAS === true;
  const SO_CONFERENCIA = 'A entrega dos itens se confere em "Conferir itens e equipe": o Fechar o dia não marca itens.';
  const temALOCUI = () => typeof ALOCUI !== 'undefined' && ALOCUI && typeof ALOCUI.iniciar === 'function';
  const dataBR = d => diaOk(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
  const MES_NOME = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const rotuloMes = m => /^\d{4}-\d{2}$/.test(String(m || '')) ? `${MES_NOME[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}` : '';
  const SO_GESTAO = 'O Fechar o dia é da gestão do PCP (admin e pcp): nada foi gravado.';
  const PERGUNTAS = () => OPERACAO.PERGUNTAS_VOLTA;
  const CURTO = {carroLimpo: 'Carro limpo', carroArrumado: 'Carro arrumado', equipamentosOk: 'Equipamentos ok', semAvaria: 'Sem avaria nova'};
  let _seq = 0;
  // Código de marca e de lote: o formato que o motor aceita (letra ou número, depois . _ : -).
  function novoId(prefixo) {
    const c = typeof crypto !== 'undefined' ? crypto : null, b = new Uint8Array(10);
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
    else for (let k = 0; k < b.length; k++) b[k] = Math.floor(Math.random() * 256);
    return prefixo + '-' + Array.from(b, x => (x % 36).toString(36)).join('');
  }
  /* O `atualizadoEm` de cada envio é único nesta aba: é por ele que a espera
     reconhece a resposta do servidor à SUA gravação (e não a de antes). */
  let _ultimoEm = 0;
  function emUnico() {
    const base = Date.parse(agoraISO());
    _ultimoEm = Math.max(Number.isFinite(base) ? base : Date.now(), _ultimoEm + 1);
    return new Date(_ultimoEm).toISOString();
  }

  /* ─────────────────────────────── O RASCUNHO NO INDEXEDDB ─────────────── */
  let _db = null, _semIDB = false, _idbDemorou = false, _abrindo = null, _cadeia = Promise.resolve();
  /* A BASE QUE NÃO ABRE A TEMPO (outra aba segurando uma versão, navegador
     travado): a tela não fica em "Abrindo o lote" para sempre. A sessão passa
     a guardar só na memória desta aba, e NUNCA grava por cima do rascunho que
     está na base (ele não foi lido). */
  const PRAZO_BASE_MS = 3000;
  const _mem = new Map();
  function abrirBase() {
    if (_db) return Promise.resolve(_db);
    if (_semIDB || typeof indexedDB === 'undefined' || !indexedDB) { _semIDB = true; return Promise.resolve(null); }
    if (_abrindo) return _abrindo;
    _abrindo = new Promise(resolve => {
      let req, feito = false;
      const fim = db => { if (feito) return; feito = true; resolve(db); };
      const prazo = setTimeout(() => { if (feito) return; _semIDB = true; _idbDemorou = true; fim(null); }, PRAZO_BASE_MS);
      try { req = indexedDB.open(BASE, VERSAO); } catch (e) { clearTimeout(prazo); _semIDB = true; fim(null); return; }
      req.onupgradeneeded = e => { const db = e.target.result; if (!db.objectStoreNames || !db.objectStoreNames.contains(LOJA)) db.createObjectStore(LOJA); };
      req.onsuccess = e => {
        clearTimeout(prazo);
        const db = e.target.result;
        // Chegou depois do prazo: esta sessão já é só da memória; a base fica como estava.
        if (feito) { try { db.close(); } catch (x) { /* já fechada */ } return; }
        // Sair do app apaga esta base (limparCache): a conexão aberta não pode segurar o delete.
        db.onversionchange = () => { try { db.close(); } catch (x) { /* já fechada */ } if (_db === db) _db = null; };
        _db = db; fim(db);
      };
      req.onerror = () => { clearTimeout(prazo); _semIDB = true; fim(null); };
    }).finally(() => { _abrindo = null; });
    return _abrindo;
  }
  async function lerGuardado(chave) {
    const db = await abrirBase();
    if (!db) return _mem.has(chave) ? copia(_mem.get(chave)) : null;
    return new Promise(resolve => {
      try {
        const q = db.transaction(LOJA, 'readonly').objectStore(LOJA).get(chave);
        q.onsuccess = () => resolve(q.result == null ? (_mem.has(chave) ? copia(_mem.get(chave)) : null) : copia(q.result));
        q.onerror = () => resolve(_mem.has(chave) ? copia(_mem.get(chave)) : null);
      } catch (e) { resolve(_mem.has(chave) ? copia(_mem.get(chave)) : null); }
    });
  }
  // As gravações vão em fila: a segunda nunca chega antes da primeira.
  function guardar(chave, valor) {
    _mem.set(chave, copia(valor));
    const passo = async () => {
      const db = await abrirBase();
      if (!db) return false;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(LOJA, 'readwrite');
          if (valor == null) tx.objectStore(LOJA).delete(chave); else tx.objectStore(LOJA).put(copia(valor), chave);
          tx.oncomplete = () => resolve(true); tx.onerror = () => resolve(false); tx.onabort = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    };
    _cadeia = _cadeia.then(passo, passo);
    return _cadeia;
  }
  const chaveRascunho = (modo, chave) => `rascunho|${usuario()}|${modo}|${chave}`;
  const chaveRelatorios = () => `relatorios|${usuario()}`;

  /* ─────────────────────────────── O ESTADO DA TELA ────────────────────── */
  const est = {
    modo: 'dia', dia: '', mes: '', rascunho: null, carregado: '', carregando: false,
    foco: '', itensAberto: '', alocAberto: '', salvando: false, progresso: '', relatorios: [], relCarregado: '',
    erroRascunho: '', voltaAbertas: new Set(),
  };
  const chaveAtual = () => est.modo === 'dia' ? est.dia : est.mes;
  function rascunhoVazio(modo, chave) { return {versao: VERSAO, modo, chave, usuario: usuario(), criadoEm: agoraISO(), atualizadoEm: '', linhas: {}, grupos: {}}; }
  function persistir() {
    const r = est.rascunho;
    if (!r) return _cadeia;
    r.atualizadoEm = agoraISO();
    return guardar(chaveRascunho(r.modo, r.chave), r).then(ok => { est.erroRascunho = avisoBase(ok); return ok; });
  }
  const avisoBase = ok => _idbDemorou ? 'O rascunho guardado neste navegador não abriu a tempo: o que fizer agora fica só nesta aba. Salve o lote antes de fechar.'
    : _semIDB ? 'Este navegador não guarda o rascunho (sem IndexedDB): ele fica só nesta aba e some ao recarregar.'
    : ok ? '' : 'O rascunho não foi guardado agora: ele continua nesta aba. Salve o lote antes de fechar.';
  async function carregarRelatorios() {
    const k = chaveRelatorios();
    if (est.relCarregado === k) return est.relatorios;
    const v = await lerGuardado(k);
    est.relatorios = lista(v).filter(objeto);
    est.relCarregado = k;
    return est.relatorios;
  }
  function gravarRelatorios() { return guardar(chaveRelatorios(), est.relatorios.slice(0, RELATORIOS_GUARDADOS)); }

  /* ─────────────────────────────── QUAIS O.S. ──────────────────────────── */
  const canceladaERP = o => temMotor() ? ENTREGA_ITEM.canceladaNoERP(o) : false;
  /* A CANCELADA (F16): no ERP ou pela gestão ("Cancelar O.S." da ficha, com o
     pedido ainda na fila deste aparelho também). Fica fora do lote. */
  const cancelada = o => !!o && ((typeof OPERACAO.cancelada === 'function' && OPERACAO.cancelada(o)) || canceladaERP(o));
  /* ERP DIZ ENTREGUE, PCP TEM SALDO (E7): a O.S. aberta com o aviso do ERP e
     entrega parcial marcada, sem o "Manter aberta" da gestão para este aviso.
     Ela está na lista de Entregas (erpSaldoNaOS, casa.js), e a decisão é
     dela: o lote não oferece "Todos os itens entregues" nem marca a parte.
     Devolve o aviso ({aviso, resumo}) ou null. */
  function erpPendente(o) {
    if (!o || OPERACAO.dia(o.finalizadaEm) || typeof erpSaldoNaOS !== 'function') return null;
    let s = null;
    try { s = erpSaldoNaOS(o); } catch (e) { return null; }
    return s && !s.mantida ? s : null;
  }
  const ERP_DECIDIR = 'decida em Entregas, ERP diz entregue';
  const ERRO_ERP_DECIDIR = 'O ERP diz entregue e o PCP tem saldo nesta O.S.: decida em Entregas, na lista "ERP diz entregue, PCP tem saldo". O lote não marca a entrega dela.';
  /* O LANÇAMENTO QUE VALE: o pedido de Desfazer que ainda está na fila
     ({desfazer: true}) não é lançamento (OPERACAO.entregaLancadaValida). */
  const lancada = o => typeof OPERACAO.entregaLancadaValida === 'function' ? OPERACAO.entregaLancadaValida(o)
    : (o && objeto(o.entregaLancada) && o.entregaLancada.desfazer !== true ? o.entregaLancada : null);
  // A baixa do ERP de antes do corte (casa.js) já conta como entregue no dia da baixa, sem lançamento.
  const antesDoCorte = o => typeof erpAntesDoCorte === 'function' && !!erpAntesDoCorte(o);
  // O dia que vale para a linha e para a volta: o lançado, o da volta, o da finalização.
  const diaLinha = o => OPERACAO.dia((lancada(o) || {}).data) || OPERACAO.diaDaVolta(o) || OPERACAO.dia(o && o.finalizadaEm);
  const aberta = o => !OPERACAO.dia(o && o.finalizadaEm);
  const baixaERP = o => OPERACAO.encerradaERP(o);
  /* A O.S. COM CONFERÊNCIA POR ENTREGA (U1 da revisão da onda operação;
     D-016): a entrega dela é a da conferência. A linha mostra o estado da
     conferência (X de Y unidades, saldo) e o botão que a abre, sem o campo
     Entrega (o lote não lança nela, e a data digitada era descartada) e sem
     as marcas antigas ("Todos os itens entregues", "Marcar a parte"). */
  const comConferencia = o => !!o && Array.isArray(o.conferenciasEntrega) && o.conferenciasEntrega.length > 0;
  function conferenciaDaLinha(o) {
    if (!comConferencia(o) || typeof CONFERENCIA_ENTREGA === 'undefined') return null;
    let e;
    try { e = CONFERENCIA_ENTREGA.estado(o, null); } catch (err) { return null; }
    if (!e) return null;
    const dia = d => d ? String(d).split('-').reverse().join('/') : '';
    const n = lista(o.conferenciasEntrega).length, ult = dia(e.ultimoDia);
    if (e.situacao === 'inconsistente') return {texto: `Conferência por entrega que não se lê mais (${String(e.erro || 'um item mudou').replace(/[.\s]*$/, '')}): revise na conferência.`, inconsistente: true, saldo: null};
    const itens = lista(e.itens), conferidas = itens.reduce((t, it) => t + (Number(it.conferido) || 0), 0);
    const total = itens.reduce((t, it) => t + (it.cancelado ? (Number(it.conferido) || 0) : (Number(it.qtde) || 0)), 0);
    const saldo = Number(e.saldoUnidades) || 0, canc = Number(e.canceladoUnidades) || 0;
    const partes = [`${conferidas} de ${total} ${total === 1 ? 'unidade conferida' : 'unidades conferidas'}`, saldo ? `saldo de ${saldo} a conferir` : 'sem saldo a conferir'];
    if (canc) partes.push(`${canc} ${canc === 1 ? 'cancelada' : 'canceladas'}`);
    return {texto: `Conferência por entrega (${n} ${n === 1 ? 'entrega' : 'entregas'}${ult ? ', a última em ' + ult : ''}): ${partes.join(' · ')}.`, inconsistente: false, saldo};
  }
  /* A DATA DA ENTREGA QUE A LINHA SUGERE. A lançada; a da finalização do PCP
     e a da baixa do ERP de antes do corte, que já contam num dia (diaEntrega,
     casa.js: sugerir outro mudaria o dia, ou o mês, da entrega calado; na
     baixa do ERP é o dia da E7, diaDaBaixaERP); e, na baixa do ERP a lançar,
     a MESMA régua do Lançar entrega (sugestaoDaBaixaERP, junção da v142):
     o dia real da E7 (a data do ERP ou a última marca); na baixa neutra da
     F16, o retorno registrado ou o último dia da agenda só até 7 dias antes
     da baixa e fora de período fechado (o ERP baixa 2 a 4 dias depois da
     entrega real, e a "agenda" da O.S. que o PCP nunca agendou é a previsão
     do ERP, que pode ser de meses antes); senão, o dia da baixa. Uma régua
     só por O.S. */
  function diaSugerido(o) {
    const lancado = OPERACAO.dia((lancada(o) || {}).data);
    if (lancado) return lancado;
    const fim = OPERACAO.dia(o && o.finalizadaEm);
    if (!fim) return '';
    if (!baixaERP(o) || antesDoCorte(o)) return (typeof diaEntrega === 'function' && OPERACAO.dia(diaEntrega(o))) || fim;
    if (typeof diaSugeridoDaBaixaERP === 'function') return OPERACAO.dia(diaSugeridoDaBaixaERP(o)) || fim;
    // Cache misto (casa.js de antes da v142, cujo Lançar propõe o dia da baixa): a mesma data dele.
    return fim;
  }
  /* DE ONDE A DATA SUGERIDA VEIO, ao lado do campo da linha: só na baixa do
     ERP a lançar (a régua do Lançar entrega), e só enquanto o campo traz a
     data sugerida. '' no resto. */
  function origemSugerida(o, data) {
    if (!baixaERP(o) || lancada(o) || antesDoCorte(o) || typeof sugestaoDaBaixaERP !== 'function' || typeof textoOrigemSugestaoCasa !== 'function') return '';
    const s = sugestaoDaBaixaERP(o);
    return s && s.dia && s.dia === data ? textoOrigemSugestaoCasa(s) : '';
  }
  // O dia da volta nas pendências: o do carro que voltou; na baixa do ERP, o dia sugerido da entrega.
  const diaVoltaPendencia = o => baixaERP(o) && !lancada(o) ? diaSugerido(o) : diaLinha(o);
  /* DIA: as instalações que voltaram (ou foram entregues) no dia, a baixa do
     ERP ainda não lançada NO DIA SUGERIDO dela (diaSugerido: o retorno ou o
     último dia da agenda até 7 dias antes da baixa, que costuma chegar 2 a 4
     dias depois da entrega; senão, o dia da baixa), e as O.S. abertas com
     agenda no dia e equipe, liberação ou saída. Retirada no balcão não tem
     volta. */
  function noDia(o, dia) {
    if (!o || (o?.retrabalhoERP || o?.origemERP || ['propria','outra','retirada'].includes(o?.modalidadeERP)) || o.resolucaoPontus?.semCredito || ['retirada','baixa_administrativa'].includes(o.conferenciaERP?.classificacao) || OPERACAO.interno(o)) return false;
    if (!aberta(o)) return baixaERP(o) && !lancada(o) ? diaSugerido(o) === dia : diaLinha(o) === dia;
    return OPERACAO.diasAgenda(o).includes(dia) && !!(o.liberadoPCP || OPERACAO.equipe(o).length || o.horaSaida || o.saidaEm);
  }
  // A cancelada (no ERP ou pela gestão) fica fora; canceladasDoDia a conta para o cabeçalho.
  const osDoDia = (todas, dia) => (todas || []).filter(o => noDia(o, dia) && !cancelada(o));
  const canceladasDoDia = (todas, dia) => (todas || []).filter(o => noDia(o, dia) && cancelada(o)).length;
  /* A PARTICIPAÇÃO ANTIGA QUE AINDA VALE (o blob performancePCP.participacoes),
     pela régua da Performance: perfParticipacaoVale e os percentuais certos
     (PERF.validar). A O.S. com ela já está confirmada. As participações são
     lidas uma vez por volta do laço de eventos (a configuração é relida do
     localStorage a cada perfConfig, e a tela pergunta por centenas de O.S.). */
  let _partes = null;
  function participacoes() {
    if (_partes) return _partes;
    const m = new Map();
    try {
      const c = typeof perfConfig === 'function' ? perfConfig() : null;
      for (const p of lista(c && c.participacoes)) if (objeto(p) && !m.has(p.id)) m.set(p.id, p);
    } catch (e) { /* sem configuração: nenhuma participação */ }
    _partes = m;
    Promise.resolve().then(() => { _partes = null; });
    return m;
  }
  function participacaoQueVale(o) {
    if (!objeto(o) || typeof perfParticipacaoVale !== 'function') return null;
    let p = null;
    try { p = perfParticipacaoVale(o, participacoes().get(o.id) || null); } catch (e) { return null; }
    if (!objeto(p)) return null;
    if (typeof PERF !== 'undefined' && PERF && typeof PERF.validar === 'function' && PERF.validar(lista(p.membros))) return null;
    return p;
  }
  // A equipe desta O.S. já está confirmada: a divisão gravada nela, ou a participação antiga que vale.
  const confirmadaNaOS = o => (typeof DIVISAO !== 'undefined' && DIVISAO.alocacaoConfirmada(o)) || !!participacaoQueVale(o);
  /* PENDÊNCIAS DO MÊS: as instalações entregues no mês sem divisão
     confirmada (nem participação antiga que valha) e as baixas do ERP a
     lançar (a mesma regra da fila de Entregas, classificarEntregas). A
     cancelada (F16: no ERP ou pela gestão) fica fora e é contada no
     cabeçalho: a classificarEntregas já a separa em `canceladas`. `aLancar` e
     `semDivisao` são as duas contas do cabeçalho, pela mesma régua. */
  function osPendentes(todas, mes) {
    const cls = classificarEntregas(todas || []);
    const noMes = o => String(diaSugerido(o) || '').slice(0, 7) === mes;
    const out = [], vistas = new Set();
    let aLancar = 0;
    const canceladas = [...lista(cls.canceladas), ...cls.aLancar.filter(cancelada)]
      .filter((o, i, xs) => o && !OPERACAO.interno(o) && OPERACAO.dia(o.finalizadaEm) && noMes(o) && xs.indexOf(o) === i).length;
    for (const o of cls.aLancar) {
      if (!noMes(o) || cancelada(o)) continue;
      if (!vistas.has(o.id)) { vistas.add(o.id); out.push(o); aLancar++; }
    }
    for (const o of cls.instalacoes) {
      if (!noMes(o) || cancelada(o) || vistas.has(o.id)) continue;
      if (confirmadaNaOS(o)) continue;
      /* A O.S. com conferência por entrega (M14, D-016) tem a equipe e a
         divisão em cada conferência: o lote não a lança nem divide (a divisão
         da O.S. inteira não contaria na apuração). Ela se resolve em
         "Conferir itens e equipe". */
      if (Array.isArray(o.conferenciasEntrega) && o.conferenciasEntrega.length) continue;
      vistas.add(o.id); out.push(o);
    }
    return {os: out, canceladas, aLancar, semDivisao: out.length - aLancar};
  }
  function osDaTela(todas) {
    if (est.modo === 'dia') return {os: osDoDia(todas, est.dia), canceladas: canceladasDoDia(todas, est.dia)};
    return osPendentes(todas, est.mes);
  }
  // Os grupos da tela: a volta (dia, carro, equipe), sem exigir equipe.
  function gruposDe(os) {
    const diaDe = est.modo === 'dia' ? () => est.dia : diaVoltaPendencia;
    return OPERACAO.agruparPorVolta(os, diaDe);
  }

  /* ─────────────────────────────── O QUE A O.S. JÁ TEM ─────────────────── */
  const marcasIds = o => lista(o && o.itens).flatMap(it => lista(it && it.entregas).map(e => texto(e && e.id))).filter(Boolean).sort();
  const nucleoAloc = a => (temALOCUI() ? ALOCUI.nucleo(a) : JSON.stringify(a || null));
  const genteDe = eq => (temALOCUI() ? ALOCUI.gente(eq) : lista(eq).map(String).sort().join('|'));
  /* A ASSINATURA do que o lote mexe: equipe e divisão, chegada, volta,
     retrabalho, finalização, lançamento e marcas dos itens. Guardada quando a
     linha aparece; se mudar até o Salvar (outro aparelho gravou e este puxou),
     a linha não vai por cima: o lote avisa e a próxima gravação já parte do
     que está na O.S. agora. */
  function assinatura(o) {
    const rc = objeto(o && o.retornoConf) ? o.retornoConf : {};
    const ch = objeto(o && o.retornoConferido) ? o.retornoConferido : {};
    const rp = objeto(o && o.retrabalhoPerguntado) ? o.retrabalhoPerguntado : {};
    /* As chegadas de cada dia da jornada (revisão da F17) entram no fim, só
       quando a O.S. tem a lista: a assinatura da O.S. sem ela fica a mesma da
       v142, e o rascunho guardado antes não vira "mudou em outro aparelho". */
    const cs = lista(o && o.chegadasConferidas).filter(objeto);
    const porDia = cs.length ? [cs.map(c => [texto(c.dia), texto(c.hora), texto(c.diaChegada), c.limpar === true]).join(';')] : [];
    return JSON.stringify([genteDe(o && o.equipe), nucleoAloc(o && o.alocacao), !!(o && o.alocacao && o.alocacao.desatualizada === true),
      PERGUNTAS().map(k => OPERACAO.respostaVolta(rc[k])), texto(rc.obs), texto(ch.dia), texto(ch.hora),
      !!(o && o.retrabalho), texto(rp.resposta), texto(rp.em), texto(o && o.finalizadaEm), texto(o && o.entregaLancada && o.entregaLancada.data), marcasIds(o), ...porDia]);
  }
  // O que o motor diz de cada item (sem R$): a situação, o saldo e a origem.
  function itensDe(o) {
    if (!temMotor()) return [];
    return lista(o && o.itens).map((it, indice) => {
      if (!objeto(it)) return null;
      let s = null;
      try { s = ENTREGA_ITEM.situacaoItem(it, o); } catch (e) { s = null; }
      return s ? {indice, it, s, uid: texto(it.uid), servico: ENTREGA_ITEM.ehServico(it), parte: ENTREGA_ITEM.aceitaParte(it)} : null;
    }).filter(Boolean);
  }
  const declaracoesDe = o => { if (!marcasNovas()) return []; try { return ENTREGA_ITEM.declaracoesAConferir(o); } catch (e) { return []; } };
  const respostaFeita = o => { const p = objeto(o && o.retrabalhoPerguntado) ? o.retrabalhoPerguntado : null; return p && (p.resposta === 'sim' || p.resposta === 'nao') ? p.resposta : ''; };
  const marcadaRetrabalho = o => !!(o && (o.retrabalho || (o.checkout && o.checkout.situacao === 'Retrabalho')));
  const semProva = o => baixaERP(o) && !lista(o.fotosRetornoIds).length;

  /* ─────────────────────────────── A LINHA E O GRUPO NO RASCUNHO ───────── */
  function linhaDe(o, grupo) {
    const r = est.rascunho;
    let l = r.linhas[o.id];
    if (!l) {
      /* No Dia, a aberta leva o dia que se fecha; o resto, a data que já vale
         ou a sugerida (diaSugerido), também a baixa do ERP: ela só aparece no
         dia sugerido, e o dia da baixa não é o da entrega. */
      l = {data: est.modo === 'dia' && aberta(o) ? est.dia : (diaSugerido(o) || (grupo && grupo.dia) || hoje()),
        retrabalho: null, entrega: aberta(o) ? '' : 'todos', parte: {}, conferir: false, confirmada: false, visto: assinatura(o)};
      r.linhas[o.id] = l;
    }
    return l;
  }
  // O ponto de partida da conferência: o que o PCP já respondeu na volta (nunca o que a equipe declarou).
  function voltaInicial(g) {
    // A conferência desta viagem (onda volta): a de outra viagem não é o ponto de partida.
    const daViagem = o => typeof OPERACAO.confDaViagem === 'function' ? OPERACAO.confDaViagem(o) : o.retornoConf;
    const base = g.os.map(daViagem).find(c => OPERACAO.voltaRespondida(c)) || {};
    const v = Object.fromEntries(PERGUNTAS().map(k => [k, OPERACAO.respostaVolta(base[k])]));
    v.obs = String(base.obs || '');
    return v;
  }
  /* O DIA DA JORNADA DA VOLTA (revisão da F17): o dia do lote, ou o anterior
     quando nenhuma O.S. da volta tem o dia do lote na agenda e alguma tem o
     anterior (o carro voltou depois da meia-noite: a O.S. entregue aparece no
     dia em que ele chegou). O retorno previsto é achado por ele, nunca pelo
     dia em que o carro chegou; a chegada é gravada nele. */
  const jornadaDaOS = (o, d) => typeof OPERACAO.diaDaJornada === 'function' ? OPERACAO.diaDaJornada(o, d) : d;
  function jornadaDoGrupo(g) {
    const ds = g.os.map(o => jornadaDaOS(o, g.dia));
    return !ds.length || ds.includes(g.dia) ? g.dia : ds[0];
  }
  // A chegada gravada da O.S. no dia da jornada: {hora, diaChegada} ou null.
  function chegadaGravada(o, j) {
    if (typeof OPERACAO.chegadaDoDia === 'function') return OPERACAO.chegadaDoDia(o, j);
    const rc = objeto(o && o.retornoConferido) ? o.retornoConferido : null;
    return rc && rc.dia === j && horaOk(rc.hora) ? {dia: j, hora: rc.hora, diaChegada: j} : null;
  }
  // O retorno previsto mais tarde e a saída mais cedo das O.S. no dia da jornada.
  function previstoDoDia(os, j) {
    const es = os.map(o => OPERACAO.retornoPrevistoDoDia(o, j)).filter(Boolean);
    return {previsto: es.map(e => e.hora).sort().pop() || '', saida: es.map(e => e.saida).filter(Boolean).sort()[0] || ''};
  }
  function chegadaInicial(g) {
    const j = jornadaDoGrupo(g);
    const hs = [...new Set(g.os.map(o => { const c = chegadaGravada(o, j); return c ? `${c.hora}|${c.diaChegada !== j ? c.diaChegada : ''}` : ''; }))];
    const [hora, dia] = hs.length === 1 ? hs[0].split('|') : ['', ''];
    return horaOk(hora) ? {hora, dia: dia || ''} : {hora: '', dia: ''};
  }
  function grupoDe(g) {
    const r = est.rascunho;
    let rg = r.grupos[g.chave];
    if (!rg) {
      const v = voltaInicial(g), h = chegadaInicial(g);
      rg = {equipeConfirmada: false, aloc: null, pessoas: null, chegada: h.hora, chegadaVista: h.hora, chegadaDia: h.dia, volta: {...v}, voltaVista: {...v}};
      r.grupos[g.chave] = rg;
    }
    return rg;
  }
  /* "CHEGOU NO DIA SEGUINTE?" (revisão da F17): a hora digitada antes da saída
     prevista, ou mais de 12 h antes do retorno previsto, é a volta que passou
     da meia-noite. Pergunta e devolve o dia em que o carro chegou ('' = o
     próprio dia da jornada). */
  function perguntarDiaSeguinte(hora, os, j) {
    if (!horaOk(hora) || typeof OPERACAO.pareceDiaSeguinte !== 'function') return '';
    const p = previstoDoDia(os, j);
    if (!OPERACAO.pareceDiaSeguinte(hora, p.previsto, p.saida)) return '';
    const seguinte = OPERACAO.somarDias(j, 1);
    const porque = p.saida && hora < p.saida ? `é antes da saída prevista (${p.saida})` : `é mais de 12 h antes do retorno previsto (${p.previsto})`;
    return confirmar(`A chegada às ${hora} ${porque} da volta de ${dataBR(j)}. O carro chegou no dia seguinte (${dataBR(seguinte)})?`) ? seguinte : '';
  }
  const voltaMexida = rg => PERGUNTAS().some(k => (rg.volta[k] || '') !== (rg.voltaVista[k] || '')) || texto(rg.volta.obs) !== texto(rg.voltaVista.obs);
  const chaveAloc = g => 'lote:' + g.chave;
  // Com uma volta só de carro ("carro não informado" fica sem chegada e sem conferência pedidas).
  const comCarro = g => !g.semCarro && !!texto(g.veiculo);
  /* A O.S. que representa a volta no componente: a que já tem divisão
     confirmada, senão a que tem participação antiga que vale, senão a primeira. */
  const representante = g => g.os.find(o => typeof DIVISAO !== 'undefined' && DIVISAO.alocacaoConfirmada(o)) || g.os.find(o => participacaoQueVale(o)) || g.os[0];
  /* A DIVISÃO QUE PARTE DA PARTICIPAÇÃO ANTIGA (revisão da F14). A O.S. do
     Dia que tem participação conferida antes (70/30, digamos) abre o
     componente nela, não na sugestão (60/40): "✓ Equipe certa" grava a mesma
     conta que já valia, agora dentro da O.S. A equipe e o líder vêm da
     sugestão (a composição da O.S.); os percentuais, da participação. Sem
     líder na sugestão, ou com gente diferente, fica a sugestão. */
  const EM_PARTICIPACAO = 'participacao-antiga-do-lote';
  function alocDaParticipacao(st, p) {
    if (!st || st.modo !== 'divisao' || typeof DIVISAO === 'undefined') return null;
    const gs = lista(st.aloc && st.aloc.grupos);
    if (gs.length !== 1 || !gs[0].liderId) return null;
    const ms = typeof perfMembrosAntigos === 'function' ? perfMembrosAntigos(p) : lista(p.membros);
    const g = gs[0];
    if (ms.length !== lista(g.membros).length) return null;
    const membros = g.membros.map(m => {
      const x = ms.find(y => y && String(y.chave) === String(m.pessoaId));
      const cota = x ? Math.round(Number(x.percentual) * 100) : NaN;
      return Number.isInteger(cota) && cota > 0 ? {...m, cota} : null;
    });
    if (membros.some(m => !m)) return null;
    const a = {grupos: [{...g, cota: DIVISAO.TOTAL, membros}], manual: false};
    const padrao = DIVISAO.restaurarPadrao(a, st.regra);
    const cotasPadrao = lista(padrao && padrao.grupos && padrao.grupos[0] && padrao.grupos[0].membros).map(m => m && m.cota);
    a.manual = membros.some((m, i) => m.cota !== cotasPadrao[i]);
    a.final = DIVISAO.finais(a);
    return DIVISAO.validar(a) ? null : a;
  }
  const daParticipacao = st => !!(st && st.gravada && st.gravada.em === EM_PARTICIPACAO);
  const valorGrupo = g => g.os.reduce((s, o) => { const v = typeof valorDaOS === 'function' ? valorDaOS(o) : o.valorTotal; return s + (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : 0); }, 0);
  /* O COMPONENTE DA DIVISÃO, um por volta. O rascunho guarda a divisão que a
     pessoa montou (ou só as pessoas, no modo só pessoas): reabrir a tela parte
     dela, não da sugestão. */
  function iniciarEquipe(g, rg, reiniciar) {
    if (!temALOCUI()) return null;
    const chave = chaveAloc(g);
    if (!reiniciar && ALOCUI.estado(chave)) return ALOCUI.estado(chave);
    const rep = representante(g);
    let os = rep;
    if (rg.aloc && objeto(rg.aloc) && typeof DIVISAO !== 'undefined' && !DIVISAO.validar(rg.aloc)) os = {...rep, alocacao: {...copia(rg.aloc), em: 'rascunho-do-lote'}, equipe: DIVISAO.derivarEquipe(rg.aloc)};
    // Divisão montada pela metade (sem líder): voltam ao menos as pessoas dela.
    else if (rg.aloc && objeto(rg.aloc) && typeof DIVISAO !== 'undefined') { const {alocacao: _a, ...semAloc} = rep; os = {...semAloc, equipe: DIVISAO.derivarEquipe(rg.aloc)}; }
    else if (Array.isArray(rg.pessoas)) {
      const {alocacao: _a, ...semAloc} = rep;
      os = {...semAloc, equipe: rg.pessoas.slice()};
    }
    const p = papel();
    const opcoes = {equipes: typeof equipesCadastradasCasa === 'function' ? equipesCadastradasCasa() : [], papel: p,
      semAntigo: true, reiniciar: true, dia: g.dia, valor: valorGrupo(g), versoes: typeof versoesRegrasCasa === 'function' ? versoesRegrasCasa() : []};
    const iniciarCom = x => ALOCUI.iniciar(chave, {...opcoes, os: x, modo: ALOCUI.modoPara(p, x), dica: ALOCUI.dicaModo(p, x)});
    iniciarCom(os);
    // Sem rascunho, a O.S. com participação antiga que vale parte dela (não da sugestão).
    const part = os === rep && !objeto(rep.alocacao) ? participacaoQueVale(rep) : null;
    const a = part ? alocDaParticipacao(ALOCUI.estado(chave), part) : null;
    if (a) iniciarCom({...rep, alocacao: {...a, em: EM_PARTICIPACAO}});
    return ALOCUI.estado(chave);
  }
  // A divisão (ou as pessoas) que a volta manda para cada O.S., quando a equipe foi conferida.
  function equipeDoGrupo(g, rg) {
    if (!rg.equipeConfirmada) return {confirmada: false};
    const st = iniciarEquipe(g, rg, false);
    if (!st) return {confirmada: true, modo: 'pessoas', equipe: Array.isArray(rg.pessoas) ? rg.pessoas.slice() : OPERACAO.equipe(g.os[0])};
    const chave = chaveAloc(g);
    if (st.modo === 'pessoas') return {confirmada: true, modo: 'pessoas', equipe: ALOCUI.paraEquipe(chave).equipe};
    const pronto = ALOCUI.paraGravar(chave);
    if (pronto.erro) return {confirmada: true, modo: 'pessoas', equipe: ALOCUI.paraEquipe(chave).equipe, erro: pronto.erro};
    return {confirmada: true, modo: 'divisao', alocacao: pronto.alocacao, equipe: pronto.equipe};
  }
  function guardarEquipeNoRascunho(g, rg) {
    const st = temALOCUI() ? ALOCUI.estado(chaveAloc(g)) : null;
    if (!st) return;
    rg.equipeConfirmada = true;
    if (st.modo === 'pessoas') { rg.pessoas = ALOCUI.paraEquipe(chaveAloc(g)).equipe; rg.aloc = null; }
    else { rg.aloc = copia(st.aloc); rg.pessoas = null; }
  }

  /* ─────────────────────────────── AS FALTAS ───────────────────────────── */
  const EQUIPE_NAO_CONFERIDA = 'equipe não conferida (toque em ✓ Equipe certa ou mude a equipe)';
  const respostaDaLinha = (o, l) => (l.retrabalho && l.retrabalho.resposta) || respostaFeita(o);
  /* O que falta na linha. `trava` impede confirmar e salvar; `nota` é o que
     ainda não foi feito e o Salvar aceita (a equipe vazia é perguntada no
     Salvar; a conferência e a chegada ficam como estão).
     A EQUIPE NÃO É CONFIRMADA PELA LINHA (revisão da F14, decisão 2 mudada):
     só "✓ Equipe certa" ou mudar a equipe no grupo a gravam. Sem isso a linha
     grava o resto e diz "equipe não conferida". Sem carro informado, a
     chegada e a conferência da volta não são pedidas. */
  function faltasDaLinha(o, l, g, rg) {
    const trava = [], nota = [];
    const conf0 = comConferencia(o);
    if (conf0) { /* a data não se edita na linha com conferência (U1): ela não é usada */ }
    else if (!diaOk(l.data)) trava.push('data da entrega');
    else if (l.data > hoje()) trava.push('data da entrega depois de hoje');
    if (!respostaDaLinha(o, l)) trava.push('resposta do retrabalho');
    if (aberta(o) && erpPendente(o)) trava.push(ERP_DECIDIR);
    else if (aberta(o) && !conf0 && !marcasNovas()) nota.push('entrega dos itens (Conferir itens e equipe)');
    else if (aberta(o) && !conf0) {
      if (!l.entrega) trava.push('entrega dos itens (todos ou a parte)');
      else if (l.entrega === 'parte' && !Object.values(l.parte || {}).some(q => Number(q) > 0)) trava.push('quantidade entregue da parte');
    }
    const conf = rg.equipeConfirmada ? equipeDoGrupo(g, rg) : null;
    const eq = conf ? conf.equipe : OPERACAO.equipe(o);
    if (!lista(eq).length) nota.push('equipe (o Salvar pergunta)');
    else if (conf && conf.erro) nota.push(`divisão da volta: ${conf.erro.replace(/[.\s]*$/, '').toLowerCase()} (sem isso vão só as pessoas)`);
    else if (!rg.equipeConfirmada && !confirmadaNaOS(o)) nota.push(EQUIPE_NAO_CONFERIDA);
    if (conf0) { const c = conferenciaDaLinha(o); if (c && (c.inconsistente || c.saldo > 0)) nota.push(c.inconsistente ? 'revisar a conferência (Conferir itens e equipe)' : 'saldo a conferir (Conferir itens e equipe)'); }
    if (declaracoesDe(o).length && !l.conferir) nota.push('conferir o que a equipe declarou');
    if (comCarro(g)) {
      // A chegada e a conferência que VALEM nesta O.S.: as da volta, se a pessoa mexeu; senão, as gravadas nela (no dia da jornada).
      const chegou = horaOk(rg.chegada) || !!chegadaGravada(o, jornadaDoGrupo(g));
      if (!chegou) nota.push('chegada do carro');
      if (!OPERACAO.voltaConferidaParaNota(voltaMexida(rg) ? rg.volta : (typeof OPERACAO.confDaViagem === 'function' ? OPERACAO.confDaViagem(o) : o.retornoConf))) nota.push('conferência da volta');
    } else if (pedeChegadaNaLinha(o, g) && !horaOk(l.chegada) && !chegadaGravada(o, jornadaDaOS(o, g.dia))) nota.push('chegada da equipe');
    return {trava, nota};
  }
  /* A INSTALAÇÃO SEM CARRO com retorno previsto (revisão da F17): a volta não
     tem chegada do carro, e a O.S. ficava "não conferida" para sempre. O lote
     pede a chegada da equipe NA LINHA dela. */
  const pedeChegadaNaLinha = (o, g) => !!g.semCarro && !!OPERACAO.retornoPrevistoDoDia(o, jornadaDaOS(o, g.dia));
  // O dia da jornada em que a linha grava a chegada: o da volta, ou o da própria O.S. sem carro.
  const jornadaDaLinha = (o, g) => g.semCarro ? jornadaDaOS(o, g.dia) : jornadaDoGrupo(g);

  /* ─────────────────────────────── MONTAR A GRAVAÇÃO DE UMA O.S. ───────── */
  const CAMPOS_RETRAB = ['retrabalho', 'problema', 'etapaOrigem', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho', 'retrabalhoPerguntado'];
  // O que o Desfazer devolve: o antes de cada campo que o lote pode mexer.
  // `j`: o dia da jornada da chegada que o lote mexe (a chegada daquele dia vai junto, revisão da F17).
  function retrato(o, j) {
    const c = j ? chegadaGravada(o, j) : null;
    const r = {equipe: copia(lista(o.equipe)), alocacao: objeto(o.alocacao) ? copia(o.alocacao) : null,
      chegadaDia: j || '', chegada: c ? {hora: c.hora, diaChegada: c.diaChegada && c.diaChegada !== j ? c.diaChegada : ''} : null,
      retornoConferido: objeto(o.retornoConferido) ? copia(o.retornoConferido) : null, retornoConf: objeto(o.retornoConf) ? copia(o.retornoConf) : null,
      entregaLancada: lancada(o) ? copia(o.entregaLancada) : null, checkoutSituacao: objeto(o.checkout) ? texto(o.checkout.situacao) : ''};
    for (const k of CAMPOS_RETRAB) r[k] = o[k] === undefined ? null : copia(o[k]);
    return r;
  }
  const mesmaDivisao = (o, a) => objeto(o.alocacao) && o.alocacao.desatualizada !== true && nucleoAloc(o.alocacao) === nucleoAloc(a) && genteDe(o.equipe) === genteDe(a && typeof DIVISAO !== 'undefined' ? DIVISAO.derivarEquipe(a) : []);
  /* A GRAVAÇÃO DE UMA LINHA, sobre a O.S. RELIDA agora. Devolve {nova,
     marcas, mexeu, avisos} ou {erro} (a linha não vai). Quem escreve o
     lançamento é o aplicarLancamento (F13), a mesma regra do Lançar entrega:
     data, equipe (divisão da gestão ou só pessoas), conferência da volta (só
     quando a pessoa mexeu no que viu) e resposta do retrabalho. Depois, o que
     é do lote: o lançamento só na O.S. encerrada; a chegada conferida; a
     entrega dos itens da O.S. aberta (via 'lote'); a conferência do que o
     celular declarou. */
  function montarGravacao(atual, l, g, rg) {
    if ((atual?.retrabalhoERP || atual?.origemERP || ['propria','outra','retirada'].includes(atual?.modalidadeERP))) return {erro:'Revise a modalidade ou o retrabalho do Mubi antes do lançamento.'};
    if (atual?.resolucaoPontus?.semCredito || ['retirada','baixa_administrativa'].includes(atual?.conferenciaERP?.classificacao))
      return {erro:'Baixa já resolvida sem crédito. Atualize a lista.'};
    if (!objeto(atual)) return {erro: 'Esta O.S. não está mais neste aparelho.'};
    const f = faltasDaLinha(atual, l, g, rg);
    if (f.trava.length) return {erro: 'Falta: ' + f.trava.join(', ') + '.'};
    const avisos = [], mexeu = {};
    let alocacao = null, pessoas = null;
    const eq = equipeDoGrupo(g, rg);
    if (eq.confirmada) {
      if (eq.modo === 'divisao' && eq.alocacao) {
        if (!mesmaDivisao(atual, eq.alocacao)) {
          alocacao = copia(eq.alocacao);
          // Editou a partir da divisão gravada: devolve o carimbo dela (o servidor recusa cópia velha).
          if (objeto(atual.alocacao) && typeof atual.alocacao.em === 'string' && atual.alocacao.em) alocacao.em = atual.alocacao.em;
          else delete alocacao.em;
          mexeu.alocacao = true;
        }
      } else if (Array.isArray(eq.equipe) && genteDe(eq.equipe) !== genteDe(atual.equipe)) { pessoas = eq.equipe.slice(); mexeu.pessoas = true; }
      if (eq.erro && lista(eq.equipe).length) avisos.push('A divisão da volta não foi gravada (' + eq.erro.replace(/[.\s]*$/, '') + '); só as pessoas foram.');
    } else if (OPERACAO.equipe(atual).length && !confirmadaNaOS(atual)) avisos.push('Equipe não conferida: a equipe da O.S. ficou como estava. Para gravá-la, toque em ✓ Equipe certa (ou mude a equipe) e salve de novo.');
    const semVolta = OPERACAO.interno(atual) || OPERACAO.semCarro(atual);
    const respostasVolta = voltaMexida(rg) && !semVolta ? Object.fromEntries(PERGUNTAS().map(k => [k, rg.volta[k] || ''])) : null;
    // A resposta desta tela; sem ela, a que a O.S. já tinha fica (não recarimba).
    const retrabalho = l.retrabalho && (l.retrabalho.resposta === 'sim' || l.retrabalho.resposta === 'nao') ? copia(l.retrabalho) : null;
    /* UM CAMINHO SÓ (M14, onda operação; D-016): a O.S. com conferência por
       entrega não ganha lançamento (ele não contaria na apuração). A linha
       dela não tem o campo Entrega nem as marcas antigas (U1 da revisão): o
       lote grava o resto da linha (equipe, volta, retrabalho), e a entrega é
       a da conferência ("Conferir itens e equipe"). O servidor também não
       aceita o lançamento (carimbarEntregaLancada). */
    const conferida = comConferencia(atual);
    const dataLinha = conferida ? (lancada(atual) ? atual.entregaLancada.data : diaOk(l.data) && l.data <= hoje() ? l.data : hoje()) : l.data;
    let nova;
    try { nova = aplicarLancamento(atual, {data: dataLinha, alocacao, pessoas, respostasVolta, retrabalho}); }
    catch (e) { return {erro: String((e && e.message) || e)}; }
    if (respostasVolta) {
      const obs = texto(rg.volta.obs).slice(0, 300);
      if (obs !== texto(objeto(nova.retornoConf) ? nova.retornoConf.obs : '')) nova.retornoConf = {...(objeto(nova.retornoConf) ? nova.retornoConf : {}), obs};
      if (JSON.stringify(nova.retornoConf || null) !== JSON.stringify(atual.retornoConf || null)) mexeu.volta = true;
    }
    if (retrabalho) mexeu.retrabalho = true;
    /* O LANÇAMENTO (entregaLancada) é da O.S. encerrada: a baixa do ERP (o que
       a fila "a lançar" espera) e a finalizada em outro dia do que a gestão
       conferiu. Na O.S. aberta a entrega fica pelos itens; na finalizada no
       dia certo, a finalização já diz o dia. A baixa do ERP de antes do corte
       já conta no dia dela: só ganha lançamento se a pessoa mudou a data. */
    const lancar = !conferida && !aberta(atual) && ((baixaERP(atual) && !antesDoCorte(atual)) || l.data !== diaEntrega(atual));
    if (!lancar) { if ('entregaLancada' in atual) nova.entregaLancada = atual.entregaLancada; else delete nova.entregaLancada; }
    else if (!(lancada(atual) && atual.entregaLancada.data === l.data)) mexeu.lancamento = true;
    /* A CHEGADA CONFERIDA, no dia da jornada (revisão da F17): uma por dia,
       em chegadasConferidas, sem mexer nos outros dias; a mesma hora em toda
       O.S. da volta, com o dia em que o carro chegou quando foi o seguinte.
       A O.S. sem carro com retorno previsto leva a chegada da própria linha. */
    const j = jornadaDaLinha(atual, g);
    const hora = g.semCarro ? (pedeChegadaNaLinha(atual, g) && horaOk(l.chegada) ? l.chegada : '') : (horaOk(rg.chegada) ? rg.chegada : '');
    const diaChegada = texto(g.semCarro ? l.chegadaDia : rg.chegadaDia);
    if (hora) {
      const ch = chegadaGravada(atual, j);
      if (!(ch && ch.hora === hora && (ch.diaChegada !== j ? ch.diaChegada : '') === diaChegada)) {
        if (typeof OPERACAO.pedirChegada === 'function') OPERACAO.pedirChegada(nova, {dia: j, hora, diaChegada, fonte: 'lote', em: agoraISO()});
        else nova.retornoConferido = {dia: j, hora, fonte: 'lote', em: agoraISO()};
        mexeu.chegada = true;
      }
    }
    // AS MARCAS DOS ITENS: a entrega (O.S. aberta) e a conferência do declarado.
    const marcas = [];
    if (temMotor()) {
      nova.itens = lista(atual.itens).map(it => objeto(it) ? {...it, ...(Array.isArray(it.entregas) ? {entregas: it.entregas.slice()} : {})} : it);
      const ctx = () => ({papel: papel(), os: nova, hoje: hoje()});
      const por = nomeUsuario(), em = agoraISO();
      const acrescentar = (indice, ev, rotulo) => {
        const it = nova.itens[indice];
        const v = ENTREGA_ITEM.validarEvento(ev, it, ctx());
        if (!v.ok) return `${rotulo}: ${v.erro}`;
        it.entregas = lista(it.entregas).concat(v.evento);
        marcas.push({id: v.evento.id, indice, uid: texto(it.uid), tipo: v.evento.tipo});
        return '';
      };
      const rotuloItem = it => texto(it && (it.descricao || it.item)) || 'item';
      if (marcasNovas() && aberta(atual) && !conferida && (l.entrega === 'todos' || l.entrega === 'parte')) {
        const interna = OPERACAO.interno(atual);
        for (const x of itensDe(atual)) {
          if (x.servico) continue;
          const q = l.entrega === 'todos' ? x.s.saldo : Math.max(0, Math.floor(Number((l.parte || {})[x.uid || ('i' + x.indice)]) || 0));
          if (!q) continue;
          if (x.s.problema || x.s.situacao === 'cancelado') { if (l.entrega === 'todos') avisos.push(`${rotuloItem(x.it)}: ${x.s.problema ? 'com problema aberto, o saldo fica segurado' : 'cancelado'}.`); continue; }
          const erro = acrescentar(x.indice, {id: novoId('lt'), tipo: interna ? 'retirado' : 'entregue', qtde: q, dia: l.data, via: 'lote', por, em}, rotuloItem(x.it));
          if (erro) return {erro};
        }
      }
      if (l.conferir) {
        const primeiro = nova.itens.findIndex(objeto);
        for (const d of declaracoesDe(nova)) {
          const indice = d.indice >= 0 ? d.indice : primeiro;
          if (indice < 0) continue;
          const erro = acrescentar(indice, {id: novoId('lt'), tipo: 'conferido', alvo: d.alvo, dia: hoje(), via: 'lote', por, em}, d.indice >= 0 ? rotuloItem(nova.itens[indice]) : 'Finalização pelo celular');
          if (erro) return {erro};
        }
      }
      if (!marcas.length) nova.itens = atual.itens;
    }
    if (marcas.length) mexeu.marcas = true;
    return {nova, marcas, mexeu, avisos};
  }
  // Nada que o lote mexe mudou: não há o que gravar.
  const nadaMudou = (atual, g) => !Object.keys(g.mexeu).length && assinatura(g.nova) === assinatura(atual);

  /* ─────────────────────────────── A ESPERA DE CADA GRAVAÇÃO ───────────── */
  const _esperas = new Map();
  // As O.S. cuja gravação na fila levou aviso de conflito (a loja não diz): o Desfazer não espera por elas.
  const _emConflito = new Set();
  const _lojas = typeof WeakSet === 'function' ? new WeakSet() : new Set();
  /* A CONFIRMAÇÃO QUE CHEGA DEPOIS: a gravação que ficou "na fila" (do lote
     ou do Desfazer) só conta como feita quando o servidor a aceita. Quem a
     aceitou manda o `atualizadoEm` do envio; o relatório guardado passa a
     dizer "gravada". */
  function confirmarNoRelatorio(d) {
    const em = d && d.enviado && d.enviado.atualizadoEm;
    if (!em) return;
    let mudou = false;
    for (const rel of est.relatorios) for (const it of lista(rel && rel.itens)) {
      if (!it || it.id !== d.id) continue;
      if (it.estado === 'na-fila' && it.em === em) { it.estado = 'gravada'; delete it.motivo; mudou = true; }
      if (it.desfazer && it.desfazer.estado === 'na-fila' && it.desfazer.enviado === em) { const {motivo: _m, ...resto} = it.desfazer; it.desfazer = {...resto, estado: 'gravada'}; mudou = true; }
    }
    if (mudou) { void gravarRelatorios(); if (!est.salvando && telaAtiva()) pintarRelatorio([d.id]); }
  }
  function ouvir(S) {
    if (!S || _lojas.has(S)) return;
    _lojas.add(S);
    if (typeof S.on === 'function') {
      S.on('os-gravada', d => {
        if (d && d.id) _emConflito.delete(d.id);
        confirmarNoRelatorio(d);
        const w = d && _esperas.get(d.id);
        if (!w || !d.enviado || d.enviado.atualizadoEm !== w.em) return;
        w.fim({estado: 'gravada', os: d.os, descartado: lista(d.descartado), motivo: d.motivo || null, avisos: lista(d.avisos).map(String)});
      });
      const recusa = (d, naFila) => {
        const os = d && d.item && d.item.os, w = os && _esperas.get(os.id);
        if (!w || os.atualizadoEm !== w.em) return;
        const motivo = String((d && d.motivo) || 'sem motivo informado').replace(/[.\s]*$/, '.');
        w.fim({estado: 'recusada', naFila, motivo: naFila ? `O servidor não aceitou: ${motivo} A gravação ficou na fila deste aparelho.` : `O servidor recusou: ${motivo}`});
      };
      S.on('item-recusado', d => recusa(d, false));
      S.on('item-pendente', d => recusa(d, true));
    }
    if (typeof S.onConflict === 'function') S.onConflict((local, remoto) => {
      const id = (remoto && remoto.id) || (local && local.id), w = id && _esperas.get(id);
      if (id) _emConflito.add(id);
      if (!w) return;
      const quem = remoto && remoto.atualizadoPor ? ` (${remoto.atualizadoPor})` : '';
      w.fim({estado: 'conflito', motivo: `Outra gravação desta O.S. chegou antes ao servidor${quem}. O lote não foi aceito nela: ficou só neste aparelho, na fila, até alguém resolver o aviso de conflito ("Recarregar" descarta o que o lote fez nela; "Sobrescrever" envia).`});
    });
  }
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const naFilaDe = (S, id) => (typeof S.getQueue === 'function' ? lista(S.getQueue()) : []).find(it => it && it.action === 'upsert' && it.os && it.os.id === id) || null;
  // A gravação de `em` desta O.S. ainda está na fila deste aparelho.
  const pendenteNaFila = (S, id, em) => { const q = em ? naFilaDe(S, id) : null; return !!(q && q.os && q.os.atualizadoEm === em); };
  const offline = () => typeof navigator !== 'undefined' && navigator && navigator.onLine === false;
  /* A RESPOSTA DO SERVIDOR a uma gravação que já está na fila (`em` = o
     atualizadoEm dela): pelos eventos da loja ou pelo prazo. Sem internet,
     ou com `semEsperar`, não espera: fica "na fila". */
  async function esperarResposta(S, id, em, o = {}) {
    const prazo = Number.isFinite(o.prazoMs) ? o.prazoMs : 20000, passo = Number.isFinite(o.passoMs) ? o.passoMs : 300;
    let fim;
    const resultado = new Promise(r => { fim = r; });
    const w = {em, feito: false, fim: r => { if (w.feito) return; w.feito = true; if (_esperas.get(id) === w) _esperas.delete(id); fim(r); }};
    _esperas.set(id, w);
    if (offline()) { w.fim({estado: 'na-fila', semResposta: true, motivo: 'Sem internet: ficou na fila deste aparelho e vai na próxima sincronização.'}); return resultado; }
    if (o.semEsperar) { w.fim({estado: 'na-fila', semResposta: true, motivo: 'O servidor não respondeu às anteriores: ficou na fila deste aparelho e vai quando ele voltar.'}); return resultado; }
    const t0 = Date.now();
    while (!w.feito) {
      try { if (typeof S.trySync === 'function') await S.trySync(); } catch (e) { /* a fila guarda; o resultado vem pelos eventos ou pelo prazo */ }
      if (w.feito) break;
      const it = naFilaDe(S, id);
      if (it && it.recusa && it.recusa.motivo && it.os && it.os.atualizadoEm === w.em) {
        w.fim({estado: 'recusada', naFila: true, motivo: `O servidor não aceitou: ${String(it.recusa.motivo).replace(/[.\s]*$/, '.')} A gravação ficou na fila deste aparelho.`});
        break;
      }
      if (!it && Date.now() - t0 >= passo) {
        const agora = typeof S.getOS === 'function' ? S.getOS(id) : null;
        w.fim(agora && agora.atualizadoEm === w.em ? {estado: 'gravada'} : {estado: 'recusada', motivo: 'A O.S. voltou a outra versão durante o envio (outra gravação chegou antes, ou o aviso de conflito foi resolvido com "Recarregar"): o lote não valeu nela.'});
        break;
      }
      if (Date.now() - t0 >= prazo) { w.fim({estado: 'na-fila', semResposta: true, motivo: 'O servidor ainda não confirmou: ficou na fila deste aparelho e vai na próxima sincronização.'}); break; }
      await dormir(passo);
    }
    return resultado;
  }
  async function gravarEsperando(S, nova, o = {}) {
    try {
      if (S.saveOS(nova) === false) return {estado: 'recusada', motivo: 'Esta linha não foi salva. Sincronize a alteração anterior no perfil de origem e atualize a lista.'};
    }
    catch (e) { return {estado: 'recusada', motivo: 'Não deu para guardar neste aparelho: ' + String((e && e.message) || e)}; }
    return esperarResposta(S, nova.id, nova.atualizadoEm, o);
  }
  // O que o servidor deixou de fora de uma gravação aceita: dito na linha.
  function avisosDaResposta(r) {
    const out = [];
    if (lista(r.descartado).includes('alocacao')) out.push('A divisão não foi gravada: ' + String((r.motivo && r.motivo.alocacao) || 'o servidor não aceitou').replace(/[.\s]*$/, '.'));
    if (lista(r.descartado).includes('entregas')) out.push('Alguma marca de item não foi gravada pelo servidor.');
    for (const a of lista(r.avisos)) if (a && !out.includes(a)) out.push(String(a));
    return out;
  }

  /* ─────────────────────────────── SALVAR ──────────────────────────────── */
  function confirmar(msg) { return typeof confirm === 'function' ? !!confirm(msg) : true; }
  // As linhas confirmadas da tela, na ordem dos grupos: {o, l, g, rg}.
  function linhasConfirmadas(todas) {
    const out = [];
    for (const g of gruposDe(osDaTela(todas).os)) {
      const rg = grupoDe(g);
      for (const o of g.os) { const l = linhaDe(o, g); if (l.confirmada) out.push({o, l, g, rg}); }
    }
    return out;
  }
  async function salvar(o = {}) {
    const S = loja(o);
    if (!gestao()) return {erro: SO_GESTAO};
    if (!S || !est.rascunho) return {erro: 'O lote não está aberto.'};
    if (est.salvando) return {erro: 'O lote já está sendo salvo.'};
    const alvo = linhasConfirmadas(typeof S.getAllOS === 'function' ? S.getAllOS() : []);
    if (!alvo.length) return {erro: 'Nenhuma linha confirmada: confirme as linhas (✓ ou Enter) e salve de novo.'};
    /* GRUPO SEM EQUIPE PERGUNTA ANTES (como o Lançar entrega): a entrega não
       conta para ninguém e a conferência da volta não entra na nota. */
    const semEquipe = [];
    for (const x of alvo) {
      const eq = equipeDoGrupo(x.g, x.rg);
      const equipe = eq.confirmada ? eq.equipe : OPERACAO.equipe(x.o);
      if (!lista(equipe).length && !semEquipe.includes(x.g)) semEquipe.push(x.g);
    }
    if (semEquipe.length && !confirmar(`${semEquipe.length === 1 ? 'Uma volta vai' : semEquipe.length + ' voltas vão'} sem equipe (${semEquipe.map(g => `${dataBR(g.dia)} ${g.veiculo || 'sem carro'}`).join('; ')}). A entrega não conta para ninguém e a conferência da volta não entra na nota. Salvar assim?`)) return {cancelado: true};
    ouvir(S);
    est.salvando = true;
    const rel = {id: novoId('lote'), em: agoraISO(), modo: est.modo, chave: chaveAtual(), usuario: usuario(), itens: []};
    est.relatorios = [rel, ...est.relatorios.filter(x => x && x.id !== rel.id)].slice(0, RELATORIOS_GUARDADOS);
    let mudas = 0;
    try {
      for (let i = 0; i < alvo.length; i++) {
        const {o: vista, l, g, rg} = alvo[i];
        est.progresso = `Salvando ${i + 1} de ${alvo.length}…`;
        if (typeof o.aoProgresso === 'function') { try { o.aoProgresso(i, alvo.length); } catch (e) { /* a tela pode ter saído */ } }
        const item = {id: vista.id, numero: String(vista.numero || ''), cliente: String(vista.cliente || ''), estado: 'enviando'};
        rel.itens.push(item);
        // RELÊ DO STORE agora, não a cópia de quando a tela pintou.
        const atual = typeof S.getOS === 'function' ? S.getOS(vista.id) : null;
        if (!atual) { Object.assign(item, {estado: 'recusada', motivo: 'Esta O.S. não está mais neste aparelho.'}); continue; }
        if (assinatura(atual) !== l.visto) {
          l.visto = assinatura(atual); l.confirmada = false;
          Object.assign(item, {estado: 'pulada', motivo: 'A O.S. mudou em outro aparelho desde que o lote a mostrou: nada foi gravado nela. Confira a linha (ela já mostra o que está gravado) e salve de novo.'});
          continue;
        }
        const grav = montarGravacao(atual, l, g, rg);
        if (grav.erro) { Object.assign(item, {estado: 'pulada', motivo: grav.erro}); continue; }
        if (nadaMudou(atual, grav)) { Object.assign(item, {estado: 'sem-mudanca', motivo: 'Nada mudou nesta O.S.'}); l.confirmada = false; continue; }
        const nova = grav.nova;
        nova.atualizadoEm = emUnico();
        nova.atualizadoPor = nomeUsuario();
        // `em`: o atualizadoEm desta gravação (o Desfazer sabe se ela ainda está na fila, e a confirmação que chega depois a acha).
        const jornada = jornadaDaLinha(atual, g);
        Object.assign(item, {antes: retrato(atual, jornada), depois: retrato(nova, jornada), mexeu: grav.mexeu, marcas: grav.marcas, avisos: grav.avisos.slice(), em: nova.atualizadoEm});
        // Vai ao relatório ANTES de gravar: a aba que fecha no meio deixa o Desfazer alcançar esta O.S.
        await gravarRelatorios();
        const r = await gravarEsperando(S, nova, {...o, semEsperar: mudas >= 2});
        mudas = r.semResposta ? mudas + 1 : 0;
        const extra = r.estado === 'gravada' ? avisosDaResposta(r) : [];
        Object.assign(item, {estado: r.estado === 'gravada' && extra.length ? 'gravada-aviso' : r.estado, ...(r.motivo && r.estado !== 'gravada' ? {motivo: r.motivo} : {}), avisos: [...item.avisos, ...extra]});
        if (['gravada', 'na-fila'].includes(r.estado)) { l.confirmada = false; l.salvaEm = rel.em; l.visto = assinatura(S.getOS(vista.id) || nova); }
      }
    } finally {
      est.salvando = false; est.progresso = '';
      await gravarRelatorios();
      await persistir();
    }
    return rel;
  }
  const CONTA_TEXTO = {gravada: ['gravada', 'gravadas'], 'gravada-aviso': ['gravada com aviso', 'gravadas com aviso'], 'na-fila': ['na fila', 'na fila'], recusada: ['recusada', 'recusadas'],
    conflito: ['com conflito', 'com conflito'], pulada: ['não enviada', 'não enviadas'], 'sem-mudanca': ['sem mudança', 'sem mudança']};
  const ESTADO_TEXTO = {gravada: 'Gravada', 'gravada-aviso': 'Gravada, com aviso', 'na-fila': 'Na fila deste aparelho', recusada: 'Recusada', conflito: 'Conflito', pulada: 'Não enviada', 'sem-mudanca': 'Nada mudou', enviando: 'Enviando'};

  /* ─────────────────────────────── DESFAZER O LOTE ─────────────────────── */
  /* O QUE AINDA DÁ PARA DESFAZER: o que o lote gravou (ou mandou para a fila)
     e o Desfazer ainda não fez. O Desfazer "na fila" NÃO conta como feito:
     só a confirmação do servidor o fecha (revisão da F14). */
  const desfazivel = it => !!(it && it.antes && ['gravada', 'gravada-aviso', 'na-fila', 'enviando', 'recusada'].includes(it.estado) && !(it.desfazer && ['gravada', 'gravada-aviso'].includes(it.desfazer.estado)));
  /* A VOLTA DE UMA O.S.: cada campo que o lote mexeu volta ao de antes, só
     se ainda está como o lote deixou (o que outra pessoa mudou depois fica, e
     é dito; o que já está como antes fica quieto). As marcas do lote são
     desfeitas por marca 'desfeito' (a lista é só de acréscimo); a divisão
     volta como divisão nova com o carimbo da gravada (ou sai, se não havia);
     o lançamento sai por pedido explícito. Da conferência da volta, só as
     quatro respostas voltam: a observação e as fotos que alguém pôs depois
     do lote ficam (revisão da F14). */
  function montarVolta(atual, it) {
    const a = it.antes, d = it.depois || {}, m = it.mexeu || {}, volta = copia(atual), notas = [];
    let algo = false;
    if (m.alocacao || m.pessoas) {
      const igualA = x => genteDe(atual.equipe) === genteDe(x.equipe) && (!m.alocacao || nucleoAloc(atual.alocacao) === nucleoAloc(x.alocacao));
      if (igualA(d)) {
        volta.equipe = copia(a.equipe);
        if (m.alocacao) {
          if (objeto(a.alocacao)) {
            const {final: _f, por: _p, porId: _pi, porConta: _pc, em: _e, desatualizada: _d, conferirRH: _c, ...resto} = copia(a.alocacao);
            volta.alocacao = {...resto, ...(objeto(atual.alocacao) && atual.alocacao.em ? {em: atual.alocacao.em} : {})};
            if (typeof DIVISAO !== 'undefined' && !DIVISAO.validar(volta.alocacao)) volta.alocacao.final = DIVISAO.finais(volta.alocacao);
          } else volta.alocacao = null;
        }
        algo = true;
      } else if (!igualA(a)) notas.push('a equipe mudou depois do lote e ficou como está');
    }
    if (m.chegada && texto(a.chegadaDia) && typeof OPERACAO.pedirChegada === 'function') {
      /* A chegada do dia da jornada volta à de antes (revisão da F17): só ela,
         os outros dias ficam. Sem chegada antes, o pedido tira o dia. */
      const j = texto(a.chegadaDia), c = chegadaGravada(atual, j);
      const agora = c ? {hora: c.hora, diaChegada: c.diaChegada && c.diaChegada !== j ? c.diaChegada : ''} : null;
      const igual = (x, y) => (!x && !y) || (!!x && !!y && x.hora === y.hora && texto(x.diaChegada) === texto(y.diaChegada));
      if (igual(agora, d.chegada)) { OPERACAO.pedirChegada(volta, a.chegada ? {dia: j, hora: a.chegada.hora, diaChegada: a.chegada.diaChegada, fonte: 'lote'} : {dia: j, hora: ''}); algo = true; }
      else if (!igual(agora, a.chegada)) notas.push('a chegada do carro mudou depois do lote e ficou como está');
    } else if (m.chegada) {
      // O relatório guardado por uma versão anterior (sem o dia da jornada): a chegada única de antes.
      const ch = objeto(atual.retornoConferido) ? atual.retornoConferido : {}, dd = d.retornoConferido || {}, aa = a.retornoConferido || {};
      if (ch.dia === dd.dia && ch.hora === dd.hora) { volta.retornoConferido = a.retornoConferido ? {dia: a.retornoConferido.dia, hora: a.retornoConferido.hora, fonte: a.retornoConferido.fonte || 'lote', em: a.retornoConferido.em || ''} : null; algo = true; }
      else if (ch.dia !== aa.dia || ch.hora !== aa.hora) notas.push('a chegada do carro mudou depois do lote e ficou como está');
    }
    if (m.volta) {
      const rcAtual = objeto(atual.retornoConf) ? atual.retornoConf : {}, rcAntes = objeto(a.retornoConf) ? a.retornoConf : {}, rcDepois = objeto(d.retornoConf) ? d.retornoConf : {};
      const respostas = rc => PERGUNTAS().map(k => OPERACAO.respostaVolta(rc[k])).join(',');
      if (respostas(rcAtual) === respostas(rcDepois)) {
        const rc = {...rcAtual};
        /* A CONFERÊNCIA DE ANTES ERA DE OUTRA VIAGEM (onda volta, 12/10/2026):
           o lote conferiu esta viagem (com o dia dela) por cima da conferência
           de outra. Desfazer deixa esta viagem sem conferência; a outra fica
           guardada na viagem dela pelo servidor e não volta para esta. */
        const deOutraViagem = !!texto(rcDepois.dia) && texto(rcAntes.dia) !== texto(rcDepois.dia);
        const deAntes = deOutraViagem ? {} : rcAntes;
        for (const k of PERGUNTAS()) rc[k] = OPERACAO.respostaVolta(deAntes[k]);
        // A observação e as fotos: voltam ao antes só se estão como o lote deixou; as de outra pessoa ficam.
        if (texto(rcAtual.obs) === texto(rcDepois.obs)) rc.obs = String(deAntes.obs || '');
        else notas.push('a observação da volta mudou depois do lote e ficou');
        if (JSON.stringify(lista(rcAtual.fotos)) === JSON.stringify(lista(rcDepois.fotos))) rc.fotos = copia(lista(deAntes.fotos));
        else notas.push('as fotos da volta mudaram depois do lote e ficaram');
        rc.por = String(deAntes.por || ''); rc.em = String(deAntes.em || '');
        volta.retornoConf = rc;
        algo = true;
      } else if (respostas(rcAtual) !== respostas(rcAntes)) notas.push('a conferência da volta mudou depois do lote e ficou como está');
    }
    if (m.retrabalho) {
      const igualA = x => texto((atual.retrabalhoPerguntado || {}).em) === texto((x.retrabalhoPerguntado || {}).em) && !!atual.retrabalho === !!x.retrabalho;
      if (igualA(d)) {
        for (const k of CAMPOS_RETRAB) volta[k] = a[k] === undefined ? null : copia(a[k]);
        if (objeto(volta.checkout) && (volta.checkout.situacao === 'Retrabalho' || a.checkoutSituacao === 'Retrabalho')) volta.checkout = {...volta.checkout, situacao: a.checkoutSituacao};
        algo = true;
      } else if (!igualA(a)) notas.push('o retrabalho mudou depois do lote e ficou como está');
    }
    if (m.lancamento) {
      const el = lancada(atual), antes = objeto(a.entregaLancada) ? a.entregaLancada : null;
      /* A O.S. CANCELADA depois do lote (F16): o servidor não muda o
         lançamento dela, nem para desfazer. O Desfazer não pede e diz. */
      if (cancelada(atual)) { if (el && el.data === (d.entregaLancada || {}).data) notas.push('a O.S. foi cancelada depois do lote e o lançamento fica; para desfazê-lo, desfaça antes o cancelamento na ficha'); }
      else if (el && el.data === (d.entregaLancada || {}).data) { volta.entregaLancada = antes ? {data: antes.data} : {desfazer: true}; algo = true; }
      else if (antes ? !(el && el.data === antes.data) : !!el) notas.push('o lançamento mudou depois do lote e ficou como está');
    }
    if (lista(it.marcas).length && temMotor()) {
      volta.itens = lista(atual.itens).map(x => objeto(x) ? {...x, ...(Array.isArray(x.entregas) ? {entregas: x.entregas.slice()} : {})} : x);
      for (const mk of lista(it.marcas)) {
        const indice = volta.itens.findIndex(x => objeto(x) && lista(x.entregas).some(e => texto(e && e.id) === mk.id));
        if (indice < 0) { notas.push('uma marca do lote não está mais nesta O.S.'); continue; }
        const alvoItem = volta.itens[indice];
        if (!ENTREGA_ITEM.eventosAtivos(alvoItem).some(e => texto(e.id) === mk.id)) continue;
        const v = ENTREGA_ITEM.validarEvento({id: novoId('lt'), tipo: 'desfeito', alvo: mk.id, motivo: 'Desfeito pelo Desfazer do lote (Fechar o dia).', dia: hoje(), via: 'lote', por: nomeUsuario(), em: agoraISO()}, alvoItem, {papel: papel(), os: volta, hoje: hoje()});
        if (!v.ok) { notas.push(`uma marca do item ${texto(alvoItem.descricao || alvoItem.item) || ''} não foi desfeita: ${v.erro}`); continue; }
        alvoItem.entregas = lista(alvoItem.entregas).concat(v.evento);
        algo = true;
      }
    }
    // O ABONO QUE FICA SEM OCORRÊNCIA (revisão da F17): o Desfazer tirou a medida que ele abonou. Ele não é revogado sozinho; o relatório avisa.
    if (algo) notas.push(...abonosSemOcorrencia(atual, volta));
    return {volta, algo, notas};
  }
  const LOTE_NA_FILA = 'A gravação do lote nesta O.S. ainda não chegou ao servidor (está na fila deste aparelho). O Desfazer não mexeu na fila, para não tomar o lugar dela: desfaça de novo quando ela subir.';
  const LOTE_EM_CONFLITO = 'A gravação do lote nesta O.S. está com aviso de conflito neste aparelho. Resolva o aviso ("Recarregar" ou "Sobrescrever") e desfaça de novo.';
  const DESFAZER_NA_FILA = 'O Desfazer desta O.S. está na fila deste aparelho e o servidor ainda não confirmou: ele vai na próxima sincronização.';
  const DESFAZER_EM_CONFLITO = 'O Desfazer desta O.S. está com aviso de conflito neste aparelho. Resolva o aviso e desfaça de novo.';
  async function desfazer(relId, o = {}) {
    const S = loja(o);
    if (!gestao()) return {erro: SO_GESTAO};
    await carregarRelatorios();
    const rel = est.relatorios.find(x => x && x.id === relId) || null;
    if (!rel) return {erro: 'Este lote não está mais guardado neste aparelho.'};
    const alvo = lista(rel.itens).filter(desfazivel).reverse();
    if (!alvo.length) return {erro: 'Nada a desfazer neste lote.'};
    if (est.salvando) return {erro: 'O lote está sendo salvo ou desfeito agora: espere terminar.'};
    ouvir(S);
    est.salvando = true;
    let mudas = 0;
    // A resposta do servidor a uma gravação que está na fila (a do lote ou a do Desfazer).
    const esperar = async (id, em) => {
      if (_emConflito.has(id)) return {estado: 'conflito'};
      const r = await esperarResposta(S, id, em, {...o, semEsperar: mudas >= 2});
      mudas = r.semResposta ? mudas + 1 : 0;
      return r;
    };
    try {
      for (const it of alvo) {
        if (it.estado === 'conflito') continue;
        /* (1) O DESFAZER QUE FICOU NA FILA só conta como feito com a
           confirmação do servidor: enquanto está na fila, espera por ela e
           não manda outro por cima. */
        if (it.desfazer && it.desfazer.estado === 'na-fila' && pendenteNaFila(S, it.id, it.desfazer.enviado)) {
          const r = await esperar(it.id, it.desfazer.enviado);
          if (r.estado === 'gravada') { const {motivo: _m, ...resto} = it.desfazer; it.desfazer = {...resto, estado: 'gravada', em: agoraISO()}; }
          else it.desfazer = {...it.desfazer, motivo: r.estado === 'conflito' ? DESFAZER_EM_CONFLITO : DESFAZER_NA_FILA};
          await gravarRelatorios();
          continue;
        }
        /* (2) A GRAVAÇÃO DO PRÓPRIO LOTE AINDA NA FILA (a resposta se perdeu,
           ou a rede caiu): espera ela subir. Se continuar pendente, diz e não
           troca a fila: o Desfazer tomaria o lugar dela e, se o servidor já
           tivesse gravado o lote, viraria conflito calado. */
        if (pendenteNaFila(S, it.id, it.em)) {
          const r = await esperar(it.id, it.em);
          if (r.estado !== 'gravada') { it.desfazer = {estado: 'pulada', motivo: r.estado === 'conflito' ? LOTE_EM_CONFLITO : LOTE_NA_FILA, em: agoraISO()}; await gravarRelatorios(); continue; }
          if (it.estado === 'na-fila' || it.estado === 'enviando') { it.estado = 'gravada'; delete it.motivo; }
        }
        const atual = typeof S.getOS === 'function' ? S.getOS(it.id) : null;
        if (!atual) { it.desfazer = {estado: 'pulada', motivo: 'A O.S. não está mais neste aparelho.', em: agoraISO()}; continue; }
        const {volta, algo, notas} = montarVolta(atual, it);
        if (!algo) {
          /* O Desfazer que estava na fila saiu dela e a O.S. já está como antes:
             ele chegou. Com outra gravação desta O.S. ainda na fila (ela leva o
             Desfazer junto), continua "na fila" até o servidor aceitar. */
          if (it.desfazer && it.desfazer.estado === 'na-fila' && !notas.length) {
            if (naFilaDe(S, it.id)) it.desfazer = {...it.desfazer, motivo: DESFAZER_NA_FILA};
            else { const {motivo: _m, ...resto} = it.desfazer; it.desfazer = {...resto, estado: 'gravada', em: agoraISO()}; }
          } else it.desfazer = {estado: 'pulada', motivo: 'Nada a desfazer: ' + (notas.join('; ') || 'a O.S. já está como antes') + '.', em: agoraISO()};
          continue;
        }
        volta.atualizadoEm = emUnico();
        volta.atualizadoPor = nomeUsuario();
        const r = await gravarEsperando(S, volta, {...o, semEsperar: mudas >= 2});
        mudas = r.semResposta ? mudas + 1 : 0;
        // O que o servidor deixou de fora do Desfazer (o lançamento de O.S. cancelada, uma marca) é dito, como no Salvar.
        const avisosD = r.estado === 'gravada' ? avisosDaResposta(r) : [];
        // `enviado`: o atualizadoEm do Desfazer, para a confirmação que chega depois (e o "na fila" que ainda não é feito).
        it.desfazer = {estado: r.estado === 'gravada' && avisosD.length ? 'gravada-aviso' : r.estado, ...(r.motivo ? {motivo: r.motivo} : {}), ...(notas.length ? {notas} : {}),
          ...(avisosD.length ? {avisos: avisosD} : {}), enviado: volta.atualizadoEm, em: agoraISO()};
        const l = est.rascunho && est.rascunho.linhas[it.id];
        if (l) { l.visto = assinatura(S.getOS(it.id) || volta); delete l.salvaEm; }
        await gravarRelatorios();
      }
    } finally {
      est.salvando = false;
      await gravarRelatorios();
      await persistir();
    }
    return rel;
  }

  /* ─────────────────────────────── OCORRÊNCIAS E ABONOS (F17) ────────── */
  /* No lote, abonar, revogar, registrar e anular são AÇÕES NA HORA, fora do
     rascunho e do Desfazer do lote (que não desfaria: as duas listas só
     crescem). Cada uma relê a O.S. do STORE, põe o PEDIDO (OPERACAO.pedir…)
     e grava; autor e hora são do servidor, que confere tudo de novo. Só
     admin e pcp. O retorno antecipado é medido pela volta, com a regra do
     dia (tolerância). */
  const temF17 = () => typeof OPERACAO !== 'undefined' && typeof OPERACAO.pedirAbono === 'function' && typeof OPERACAO.pedirChegada === 'function';
  function regraDoDia(dia) {
    try { return typeof REGRAS !== 'undefined' && typeof versoesRegrasCasa === 'function' ? REGRAS.regraVigente(versoesRegrasCasa(), dia) : null; } catch (e) { return null; }
  }
  // A regra é a do dia do serviço (a chegada, a entrega lançada ou a finalização; a aberta, a de hoje), como na ficha.
  function contextoF17(o) {
    const S = loja(), ch = temF17() ? OPERACAO.chegadaConferida(o) : null;
    const volta = ch && S && typeof S.getAllOS === 'function' ? OPERACAO.voltaNaLista(o, S.getAllOS()) : null;
    const dia = ch ? ch.dia : OPERACAO.dia((lancada(o) || {}).data) || OPERACAO.dia(o && o.finalizadaEm) || hoje();
    return {regra: regraDoDia(dia), volta, hoje: hoje()};
  }
  function ocorrenciasDe(o) {
    if (!temF17()) return [];
    const c = contextoF17(o);
    try { return OPERACAO.ocorrenciasDaOS(o, c.regra, c.volta, c.hoje); } catch (e) { return []; }
  }
  // Os abonos que valiam antes e não valem depois (a ocorrência sumiu, ou a medida mudou): a frase do relatório.
  function abonosSemOcorrencia(antes, depois) {
    if (!temF17()) return [];
    const valendo = o => ocorrenciasDe(o).filter(oc => oc.abonado && oc.abono && !oc.abono.pendente);
    const ficam = new Set(valendo(depois).map(oc => oc.abono.id));
    return valendo(antes).filter(oc => !ficam.has(oc.abono.id))
      .map(oc => `o abono de ${oc.rotulo.toLowerCase()}${oc.dia ? ' de ' + dataBR(oc.dia) : ''} ficou sem ocorrência (não foi revogado; revogue na ficha, se for o caso)`);
  }
  function gravarF17(osId, mudar) {
    const S = loja();
    const atual = S && typeof S.getOS === 'function' ? S.getOS(osId) : null;
    if (!objeto(atual)) return 'Esta O.S. não está mais neste aparelho.';
    const nova = copia(atual);
    const erro = mudar(nova);
    if (erro) return erro;
    nova.atualizadoEm = emUnico(); nova.atualizadoPor = nomeUsuario();
    if (S.saveOS(nova) === false) return 'Sincronize a alteração anterior no perfil de origem e atualize a lista.';
    return '';
  }
  /* Abonar, revogar, anular uma O.S.; registrar a ocorrência em todas as O.S.
     da volta (o mesmo grupo); anular a da volta em todas, num toque
     (`todas`). Durante o Salvar, nada: a gravação de agora tomaria o lugar
     da do lote, que voltaria "recusada" (revisão da F17). */
  const SALVANDO_F17 = 'Espere o Salvar do lote terminar: ele está gravando estas O.S.';
  function acaoF17(acao, ds, x, gx) {
    if (!temF17()) return 'Atualize a página: esta aba não tem as ocorrências.';
    if (est.salvando) return SALVANDO_F17;
    if (acao === 'ocorrencia-volta') {
      if (!gx) return 'Esta volta não está mais no lote.';
      const grupo = OPERACAO.novoIdF17('vl');
      for (const o of gx.g.os) {
        const erro = gravarF17(o.id, n => OPERACAO.pedirOcorrencia(n, {tipo: ds.tipo, item: ds.item, obs: ds.obs, fonte: 'lote', dia: gx.g.dia, grupo}));
        if (erro) return erro;
      }
      return '';
    }
    if (!x) return 'Esta O.S. não está mais no lote.';
    if (acao === 'abonar') return gravarF17(x.o.id, n => OPERACAO.pedirAbono(n, String(ds.oc || ''), ds.motivo, contextoF17(n)));
    if (acao === 'revogar-abono') return gravarF17(x.o.id, n => OPERACAO.pedirRevogarAbono(n, String(ds.ab || '')));
    if (acao === 'anular-ocorrencia') {
      const doGrupo = ds.todas ? grupoDaOcorrencia(x.o, String(ds.oc || '')) : [];
      if (doGrupo.length > 1) {
        for (const g of doGrupo) { const erro = gravarF17(g.os.id, n => OPERACAO.pedirAnularOcorrencia(n, g.ocorrenciaId, ds.motivo)); if (erro) return erro; }
        return '';
      }
      return gravarF17(x.o.id, n => OPERACAO.pedirAnularOcorrencia(n, String(ds.oc || ''), ds.motivo));
    }
    return 'Ação desconhecida.';
  }
  // As O.S. (do aparelho) com a mesma ocorrência da volta ainda não anulada: [{os, ocorrenciaId}].
  function grupoDaOcorrencia(o, ocId) {
    const x = lista(o && o.ocorrencias).find(y => objeto(y) && texto(y.id) === ocId);
    const S = loja();
    if (!x || !texto(x.grupo) || typeof OPERACAO.ocorrenciasDoGrupo !== 'function' || !S || typeof S.getAllOS !== 'function') return [];
    return OPERACAO.ocorrenciasDoGrupo(S.getAllOS(), x.grupo);
  }
  const ACOES_F17 = new Set(['abonar', 'revogar-abono', 'ocorrencia-volta', 'anular-ocorrencia']);

  /* ─────────────────────────────── AÇÕES DA TELA ───────────────────────── */
  function achar(osId) {
    const S = loja();
    const todas = S && typeof S.getAllOS === 'function' ? S.getAllOS() : [];
    for (const g of gruposDe(osDaTela(todas).os)) {
      const o = g.os.find(x => x.id === osId);
      if (o) return {o, g, rg: grupoDe(g), l: linhaDe(o, g)};
    }
    return null;
  }
  function acharGrupo(chave) {
    const S = loja();
    const g = gruposDe(osDaTela(S && typeof S.getAllOS === 'function' ? S.getAllOS() : []).os).find(x => x.chave === chave);
    return g ? {g, rg: grupoDe(g)} : null;
  }
  /* Uma linha só confirma sem falta que trave. Confirmar a linha NÃO confere
     a equipe da volta (revisão da F14): a sugestão confirmada por tabela
     trocava a participação antiga (70/30) pela conta nova (60/40) calada. A
     equipe só vai com "✓ Equipe certa" ou quando a pessoa muda a equipe. */
  function confirmarLinha(x) {
    const f = faltasDaLinha(x.o, x.l, x.g, x.rg);
    if (f.trava.length) return 'Falta: ' + f.trava.join(', ') + '.';
    x.l.confirmada = true;
    return '';
  }
  /* UMA AÇÃO: o nome é o de data-lote-acao. Devolve '' ou o motivo (a tela
     mostra). Toda mudança vai para o rascunho no IndexedDB. */
  function executar(ds = {}) {
    if (!gestao()) return SO_GESTAO;
    if (!est.rascunho) return 'O lote não está aberto.';
    const acao = ds.acao;
    let erro = '';
    const x = ds.os ? achar(ds.os) : null;
    const gx = ds.grupo ? acharGrupo(ds.grupo) : null;
    const precisa = () => { if (!x) erro = 'Esta O.S. não está mais no lote.'; return !!x; };
    if (ACOES_F17.has(acao)) return acaoF17(acao, ds, x, gx);
    switch (acao) {
      case 'data': if (precisa()) { x.l.data = String(ds.valor || ''); if (!diaOk(x.l.data)) x.l.confirmada = false; } break;
      case 'retrabalho-nao':
        if (!precisa()) break;
        // Desmarcar o retrabalho gravado é decisão: pergunta, como o perguntarRetrabalho.
        if (marcadaRetrabalho(x.o) && !confirmar('Esta O.S. está marcada como retrabalho. Responder Não desmarca o retrabalho. Continuar?')) { erro = 'Nada mudou: a O.S. continua marcada como retrabalho.'; break; }
        x.l.retrabalho = {resposta: 'nao', em: agoraISO(), por: nomeUsuario()};
        break;
      case 'retrabalho-resposta': if (precisa()) { const r = ds.resposta; if (objeto(r) && (r.resposta === 'sim' || r.resposta === 'nao')) x.l.retrabalho = copia(r); else erro = 'Resposta do retrabalho inválida.'; } break;
      case 'entrega-todos':
        if (precisa() && aberta(x.o) && !marcasNovas()) { erro = SO_CONFERENCIA; x.l.entrega = ''; break; }
        if (x && aberta(x.o) && erpPendente(x.o)) { erro = ERRO_ERP_DECIDIR; x.l.entrega = ''; x.l.confirmada = false; break; }
        if (x) { x.l.entrega = x.l.entrega === 'todos' && aberta(x.o) ? '' : 'todos'; if (!x.l.entrega) x.l.confirmada = false; } break;
      case 'itens': if (precisa()) est.itensAberto = est.itensAberto === x.o.id ? '' : x.o.id; break;
      case 'parte':
        if (!precisa()) break;
        if (!aberta(x.o)) { erro = 'O.S. finalizada: a entrega de cada item já conta pela finalização. Para marcar só uma parte, reabra a O.S. pela ficha.'; break; }
        if (erpPendente(x.o)) { erro = ERRO_ERP_DECIDIR; break; }
        if (!marcasNovas()) { erro = SO_CONFERENCIA; break; }
        x.l.parte = {...(x.l.parte || {}), [String(ds.uid)]: Math.max(0, Math.floor(Number(ds.valor) || 0))};
        x.l.entrega = 'parte';
        break;
      case 'conferir': if (precisa()) { if (!marcasNovas()) erro = SO_CONFERENCIA; else x.l.conferir = !x.l.conferir; } break;
      case 'confirmar': if (precisa()) erro = confirmarLinha(x); break;
      case 'desconfirmar': if (precisa()) x.l.confirmada = false; break;
      case 'foco': if (precisa()) est.foco = x.o.id; break;
      case 'equipe-ok': if (!gx) erro = 'Esta volta não está mais no lote.'; else { iniciarEquipe(gx.g, gx.rg, false); guardarEquipeNoRascunho(gx.g, gx.rg); } break;
      case 'equipe-mudar': if (!gx) erro = 'Esta volta não está mais no lote.'; else est.alocAberto = est.alocAberto === gx.g.chave ? '' : gx.g.chave; break;
      case 'equipe-refazer': if (!gx) erro = 'Esta volta não está mais no lote.'; else { gx.rg.aloc = null; gx.rg.pessoas = null; gx.rg.equipeConfirmada = false; iniciarEquipe(gx.g, gx.rg, true); } break;
      case 'chegada':
        if (!gx) { erro = 'Esta volta não está mais no lote.'; break; }
        if (ds.valor && !horaOk(ds.valor)) { erro = 'Hora inválida: use HH:MM.'; break; }
        gx.rg.chegada = String(ds.valor || '');
        // A volta que passou da meia-noite (revisão da F17): pergunta e grava o dia certo.
        gx.rg.chegadaDia = perguntarDiaSeguinte(gx.rg.chegada, gx.g.os, jornadaDoGrupo(gx.g));
        break;
      case 'chegada-os':
        // A instalação sem carro com retorno previsto: a chegada da equipe na linha (revisão da F17).
        if (!precisa()) break;
        if (!pedeChegadaNaLinha(x.o, x.g)) { erro = 'Esta O.S. não pede a chegada na linha.'; break; }
        if (ds.valor && !horaOk(ds.valor)) { erro = 'Hora inválida: use HH:MM.'; break; }
        x.l.chegada = String(ds.valor || '');
        x.l.chegadaDia = perguntarDiaSeguinte(x.l.chegada, [x.o], jornadaDaOS(x.o, x.g.dia));
        break;
      case 'volta':
        if (!gx) { erro = 'Esta volta não está mais no lote.'; break; }
        if (!PERGUNTAS().includes(ds.k)) { erro = 'Pergunta desconhecida.'; break; }
        gx.rg.volta[ds.k] = ds.v === 'sim' || ds.v === 'nao' ? ds.v : '';
        break;
      case 'volta-obs': if (!gx) erro = 'Esta volta não está mais no lote.'; else gx.rg.volta.obs = String(ds.valor || '').slice(0, 300); break;
      // Só a tela: a conferência já feita aparece resumida até alguém pedir para rever.
      case 'volta-rever': if (!gx) erro = 'Esta volta não está mais no lote.'; else if (est.voltaAbertas.has(gx.g.chave)) est.voltaAbertas.delete(gx.g.chave); else est.voltaAbertas.add(gx.g.chave); break;
      default: erro = 'Ação desconhecida.';
    }
    persistir();
    return erro;
  }

  /* ─────────────────────────────── ABRIR ───────────────────────────────── */
  async function abrir(o = {}) {
    if (o.modo === 'dia' || o.modo === 'pendencias') est.modo = o.modo;
    if (o.dia && diaOk(o.dia)) est.dia = o.dia;
    if (o.mes && /^\d{4}-\d{2}$/.test(o.mes)) est.mes = o.mes;
    if (!est.dia) est.dia = hoje();
    if (!est.mes) est.mes = hoje().slice(0, 7);
    const k = chaveRascunho(est.modo, chaveAtual());
    if (est.carregado !== k || o.recarregar) {
      est.carregando = true;
      const guardado = await lerGuardado(k);
      est.rascunho = objeto(guardado) && guardado.versao === VERSAO ? {...rascunhoVazio(est.modo, chaveAtual()), ...guardado, linhas: objeto(guardado.linhas) ? guardado.linhas : {}, grupos: objeto(guardado.grupos) ? guardado.grupos : {}} : rascunhoVazio(est.modo, chaveAtual());
      est.carregado = k; est.carregando = false;
      est.erroRascunho = avisoBase(true);
      est.itensAberto = ''; est.alocAberto = '';
      // A divisão de cada volta parte do rascunho (reabrir não volta à sugestão).
      const S = loja();
      for (const g of gruposDe(osDaTela(S && typeof S.getAllOS === 'function' ? S.getAllOS() : []).os)) iniciarEquipe(g, grupoDe(g), true);
    }
    await carregarRelatorios();
    // A confirmação do servidor que chega depois (e o aviso de conflito) é ouvida desde a abertura.
    ouvir(loja());
    return est.rascunho;
  }

  /* ─────────────────────────────── ATALHOS ─────────────────────────────── */
  const ehCampo = t => !!t && (['INPUT', 'SELECT', 'TEXTAREA'].includes(String(t.tagName || '').toUpperCase()) || t.isContentEditable === true || (typeof t.getAttribute === 'function' && t.getAttribute('role') === 'textbox'));
  const telaAtiva = () => typeof STATE !== 'undefined' && STATE._entAba === 'lote' && (!STATE.activeTab || STATE.activeTab === 'entregas');
  /* UM DIÁLOGO POR CIMA DO LOTE (revisão da F14): a pergunta do retrabalho,
     o Lançar entrega, a ficha (#modal-overlay sem .hidden), a entrega por
     item, qualquer [aria-modal=true] visível e qualquer <dialog open>. Com
     ele aberto, nenhum atalho do lote dispara: o Ctrl+Enter com a ficha
     aberta salvava o lote escondido atrás dela. */
  const visivel = el => !!el && el.hidden !== true && !(typeof el.closest === 'function' && el.closest('[hidden], .hidden')) && (typeof el.getClientRects !== 'function' || el.getClientRects().length > 0);
  function temDialogo() {
    if (typeof document === 'undefined' || !document) return false;
    const porId = id => typeof document.getElementById === 'function' ? document.getElementById(id) : null;
    const um = s => { try { return typeof document.querySelector === 'function' ? document.querySelector(s) : null; } catch (e) { return null; } };
    const todos = s => { try { return typeof document.querySelectorAll === 'function' ? [...document.querySelectorAll(s)] : []; } catch (e) { return []; } };
    if (porId('retrab-pergunta') || porId('lancar-box') || porId('entrega-item-box')) return true;
    if (um('#modal-overlay:not(.hidden)') || um('dialog[open]')) return true;
    return todos('[aria-modal="true"]').some(visivel);
  }
  // A tecla é do lote só quando nasce dentro dele, ou com nada em foco (no body).
  const noLote = t => !!t && typeof document !== 'undefined' && !!document && (t === document.body || t === document.documentElement || (typeof t.closest === 'function' && !!t.closest('#lote-raiz')));
  /* SETAS ENTRE AS LINHAS, ENTER CONFIRMA A LINHA EM FOCO, CTRL+ENTER SALVA.
     Dentro de campo (data, hora, observação, busca do componente) nenhuma
     tecla simples dispara: a seta mexe no campo e o Enter é do campo. Só o
     Ctrl+Enter (ou Cmd+Enter) salva de qualquer lugar DO LOTE. Com um
     diálogo aberto, ou com a tecla vinda de fora do lote, nada dispara.
     Devolve o que fez ('' = nada). */
  function teclado(ev) {
    if (!ev || !telaAtiva() || !est.rascunho || temDialogo()) return '';
    const t = ev.target;
    if (!noLote(t)) return '';
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      void salvarPelaTela();
      return 'salvar';
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ehCampo(t)) return '';
    const ids = idsVisiveis();
    if (!ids.length) return '';
    const linhaEl = t && typeof t.closest === 'function' ? t.closest('[data-lote-linha]') : null;
    const atual = (linhaEl && linhaEl.getAttribute('data-lote-linha')) || est.foco || '';
    const focoAntes = est.foco;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      const i = ids.indexOf(atual);
      const j = i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + (ev.key === 'ArrowDown' ? 1 : -1)));
      est.foco = ids[j];
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      marcarFoco(focoAntes);
      focarLinha(est.foco);
      return 'foco';
    }
    // Enter só na própria linha: no botão, o Enter é do botão.
    if (ev.key === 'Enter' && linhaEl && linhaEl === t) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const x = achar(atual);
      if (!x) return '';
      const erro = confirmarLinha(x);
      persistir();
      if (erro) { if (typeof toast === 'function') toast(erro, 'error'); return 'falta'; }
      const i = ids.indexOf(atual);
      est.foco = ids[Math.min(ids.length - 1, i + 1)] || atual;
      pintarParte({os: [atual]});
      marcarFoco(atual);
      focarLinha(est.foco);
      return 'confirmar';
    }
    return '';
  }
  function idsVisiveis() {
    const S = loja();
    return gruposDe(osDaTela(S && typeof S.getAllOS === 'function' ? S.getAllOS() : []).os).flatMap(g => g.os.map(o => o.id));
  }
  // O valor dentro de [atributo="..."]: aspas e barra escapadas.
  const seletor = v => String(v == null ? '' : v).replace(/["\\]/g, '\\$&');
  function focarLinha(id) {
    if (typeof document === 'undefined' || !document.querySelector || !id) return;
    const el = document.querySelector(`[data-lote-linha="${seletor(id)}"]`);
    if (el && typeof el.focus === 'function') { try { el.focus({preventScroll: false}); } catch (e) { el.focus(); } if (typeof el.scrollIntoView === 'function') try { el.scrollIntoView({block: 'nearest'}); } catch (e) { /* sem rolagem */ } }
  }
  // A marca da linha em foco muda de linha sem repintar nenhuma.
  function marcarFoco(antes) {
    const el = painel();
    if (!el || typeof el.querySelector !== 'function' || antes === est.foco) return;
    const velho = antes ? el.querySelector(`[data-lote-linha="${seletor(antes)}"]`) : null;
    const novo = est.foco ? el.querySelector(`[data-lote-linha="${seletor(est.foco)}"]`) : null;
    if (velho && velho.classList) velho.classList.remove('em-foco');
    if (novo && novo.classList) novo.classList.add('em-foco');
  }

  /* ─────────────────────────────── A TELA ──────────────────────────────── */
  const INTRO = 'impresilk_lote_intro_visto';
  const introVista = () => { try { return localStorage.getItem(INTRO + '|' + usuario()) === '1'; } catch (e) { return false; } };
  function introHTML() {
    const aberto = !introVista();
    return `<details class="lote-intro" ${aberto ? 'open' : ''}>
      <summary>${aberto ? 'Primeiro uso: leia antes de lançar' : 'Como funciona e o que o lote ainda não faz'}</summary>
      <div class="lote-intro-corpo">
        <p><strong>O primeiro uso é acompanhado.</strong> Feche primeiro UMA volta real, junto com quem lança (a conta pcp), e confira no card de cada O.S. e no histórico da ficha o que ficou gravado. Só depois aplique às pendências do mês inteiro.</p>
        <ul>
          <li>Cada grupo é uma volta: dia, carro e equipe. Confirme a equipe em ✓ Equipe certa (ou mude a equipe): a divisão vale para todas as O.S. da volta, e só assim ela é gravada. Depois, a hora em que o carro chegou e a conferência da volta.</li>
          <li>Cada linha é uma O.S.: a data vem preenchida; responda o retrabalho (Não num toque, Sim abre a pergunta completa); diga se todos os itens foram entregues ou marque a parte; confira o que a equipe declarou pelo celular; e confirme a linha (✓ ou Enter). Confirmar a linha não grava a equipe.</li>
          <li>Salvar grava só as linhas confirmadas, uma O.S. por vez, e mostra o resultado de cada uma. O lote inteiro tem Desfazer.</li>
          <li>No computador: setas entre as linhas, Enter confirma a linha em foco, Ctrl+Enter salva. Dentro de um campo, só o Ctrl+Enter vale.</li>
          <li>O rascunho fica guardado neste navegador (por modo e dia) e volta ao reabrir a tela. Sair do app apaga o rascunho.</li>
        </ul>
        <p><strong>O que o lote ainda não faz:</strong> não finaliza O.S. aberta (a finalização segue na ficha, com fotos e retorno, ou na baixa do ERP); não marca parte de O.S. já finalizada (reabra pela ficha); a O.S. cancelada (no ERP ou pela gestão) fica fora do lote, e cancelar é na ficha, com o motivo; a O.S. que o ERP diz entregue com saldo no PCP se decide em Entregas, na lista "ERP diz entregue, PCP tem saldo"; a baixa do ERP lançada aqui continua sem prova (sem foto nem retorno), e a tela diz isso; a O.S. com conferência por entrega não é lançada nem marcada aqui: a linha mostra a conferência e o botão "Conferir itens e equipe".</p>
        ${aberto ? '<button type="button" class="btn-primary btn-sm" data-lote-acao="entendi">Entendi</button>' : ''}
      </div>
    </details>`;
  }
  const seloOrigem = o => {
    if (aberta(o)) return '<span class="lote-selo aberta">Aberta no PCP</span>';
    if (baixaERP(o)) return `<span class="lote-selo erp">Baixa do ERP${semProva(o) ? ' · sem prova' : ''}${comConferencia(o) ? ' · entrega pela conferência' : lancada(o) ? ' · lançada' : antesDoCorte(o) ? ' · de antes do corte, já conta' : ' · a lançar'}</span>`;
    if (temMotor()) { const imp = ENTREGA_ITEM.entregaImplicita(o); if (imp && imp.declarado) return '<span class="lote-selo decl">Finalizada pelo celular · declarada</span>'; if (imp && imp.conferido) return '<span class="lote-selo ok">Finalizada pelo celular · conferida</span>'; }
    return '<span class="lote-selo ok">Finalizada no PCP</span>';
  };
  function saldoItensHTML(o, resumido) {
    const xs = itensDe(o).filter(x => !x.servico);
    if (!xs.length) return resumido ? '' : '<p class="lote-itens-vazio">Esta O.S. não tem itens cadastrados.</p>';
    const linha = x => {
      const s = x.s, partes = [];
      if (s.entregue - s.declarado > 0) partes.push(`${s.entregue - s.declarado} marcad${s.entregue - s.declarado === 1 ? 'o' : 'os'}`);
      if (s.declarado > 0) partes.push(`${s.declarado} declarad${s.declarado === 1 ? 'o' : 'os'} pela equipe`);
      if (s.implicito > 0) partes.push(`${s.implicito} ${s.marca === 'sem prova' ? 'sem prova (baixa do ERP)' : 'pela finalização'}`);
      if (s.saldo > 0) partes.push(`saldo ${s.saldo}`);
      if (s.situacao === 'problema') partes.push('com problema');
      if (s.situacao === 'cancelado') partes.push('cancelado');
      return `<li><span class="lote-item-nome">${escL(texto(x.it.descricao || x.it.item) || 'Item')}</span> <small>${escL(String(s.qtde))}${s.qtde > 1 ? ' un.' : ''}: ${escL(partes.join(', ') || s.rotulo || s.situacao)}</small></li>`;
    };
    return `<ul class="lote-saldo${resumido ? ' resumido' : ''}">${xs.slice(0, resumido ? 4 : xs.length).map(linha).join('')}${resumido && xs.length > 4 ? `<li><small>e mais ${xs.length - 4}</small></li>` : ''}</ul>`;
  }
  function itensHTML(o, l) {
    const xs = itensDe(o);
    if (aberta(o) && erpPendente(o)) return `<div class="lote-itens"><p class="lote-itens-dica">O ERP diz entregue e o PCP tem saldo: a gestão decide em Entregas (entregar o saldo na data do ERP, ou manter aberta). O lote não marca a entrega desta O.S.</p>${saldoItensHTML(o, false)}</div>`;
    if (!marcasNovas()) return `<div class="lote-itens"><p class="lote-itens-dica">${escL(aberta(o) ? SO_CONFERENCIA : 'O.S. finalizada: cada item já conta pela finalização' + (baixaERP(o) ? ' (baixa do ERP, sem prova).' : '.'))}</p>${saldoItensHTML(o, false)}</div>`;
    if (!aberta(o)) return `<div class="lote-itens"><p class="lote-itens-dica">O.S. finalizada: cada item já conta pela finalização${baixaERP(o) ? ' (baixa do ERP, sem prova)' : ''}. Para marcar só uma parte, reabra a O.S. pela ficha.</p>${saldoItensHTML(o, false)}</div>`;
    const fis = xs.filter(x => !x.servico);
    if (!fis.length) return '<div class="lote-itens"><p class="lote-itens-vazio">Esta O.S. não tem itens para marcar.</p></div>';
    const campo = x => {
      const k = x.uid || ('i' + x.indice), v = Number((l.parte || {})[k]) || 0;
      if (x.s.saldo <= 0 || x.s.situacao === 'cancelado') return `<span class="lote-item-feito">${escL(x.s.rotulo || x.s.situacao)}</span>`;
      if (x.s.problema) return '<span class="lote-item-feito">com problema: saldo segurado</span>';
      if (x.parte) return `<label class="lote-item-q">Entregue agora <input type="number" min="0" max="${x.s.saldo}" step="1" inputmode="numeric" value="${v || ''}" data-lote-campo="parte" data-os="${escL(o.id)}" data-uid="${escL(k)}" data-lote-k="parte:${escL(o.id)}:${escL(k)}"> de ${x.s.saldo}</label>`;
      return `<label class="lote-item-q"><input type="checkbox" ${v > 0 ? 'checked' : ''} data-lote-campo="parte-um" data-os="${escL(o.id)}" data-uid="${escL(k)}" data-saldo="${x.s.saldo}" data-lote-k="parte:${escL(o.id)}:${escL(k)}"> entregue</label>`;
    };
    return `<div class="lote-itens"><p class="lote-itens-dica">Marque o que foi entregue agora. O que ficar sem marca continua a entregar, e a O.S. segue aberta (entrega parcial). A marca vai pelo motor da entrega por item, como lote.</p>
      <ul class="lote-parte">${fis.map(x => `<li><span class="lote-item-nome">${escL(texto(x.it.descricao || x.it.item) || 'Item')}</span> <small>${escL(x.s.rotulo)}</small> ${campo(x)}</li>`).join('')}</ul></div>`;
  }
  // O motivo, o que ficou (notas) e o aviso do servidor no Desfazer de uma O.S.
  const extraDesfazer = d => { const partes = [d.motivo, ...lista(d.notas), ...lista(d.avisos)].map(texto).filter(Boolean); return partes.length ? ' (' + escL(partes.join('; ')) + ')' : ''; };
  /* AS OCORRÊNCIAS DA LINHA (F17): as perdas (atraso, retrabalho, retorno
     antecipado) e as registradas à mão, com Abonar ou Revogar. As da
     conferência da volta já estão no grupo. */
  function ocorrenciasLinhaHTML(o) {
    const xs = ocorrenciasDe(o).filter(oc => !oc.volta && !oc.anulada);
    if (!xs.length) return '';
    const item = oc => {
      const ab = oc.abono;
      const pend = oc.pendente || (ab && (ab.pendente || ab.revogacaoPendente)) ? ' <small>(a enviar)</small>' : '';
      const botao = oc.abonavel && !oc.abonado
        ? `<button type="button" class="lote-b" data-lote-acao="abonar" data-os="${escL(o.id)}" data-oc="${escL(oc.id)}" data-lote-k="abonar:${escL(oc.id)}">Abonar</button>`
        : oc.abonado && ab && !ab.pendente ? `<button type="button" class="lote-b" data-lote-acao="revogar-abono" data-os="${escL(o.id)}" data-ab="${escL(ab.id)}" data-lote-k="revogar:${escL(ab.id)}">Revogar abono</button>`
        : oc.origem === 'manual' ? `<button type="button" class="lote-b" data-lote-acao="anular-ocorrencia" data-os="${escL(o.id)}" data-oc="${escL(oc.id)}" data-lote-k="anular:${escL(oc.id)}">Anular</button>` : '';
      // "perda" só quando ela tira os pontos agora (a mesma conta das perdas do status: o retrabalho de instalação, D-010).
      // O efeito pela régua das perdas (regras.js): a mesma frase da ficha e da aba Perdas (D-010 e D-011).
      const efeito = oc.vale && oc.efeito && typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.textoDoEfeito === 'function' ? ` <small class="lote-oc-efeito">${escL(String(REGRAS.textoDoEfeito(oc.tipo, oc.etapaOrigem || '')).replace(/([^.!?])$/, '$1.'))}</small>` : '';
      return `<li class="lote-oc-item${oc.abonado ? ' abonada' : oc.conta ? ' perda' : ''}"><span><strong>${escL(oc.rotulo)}${oc.abonado ? ' (abonada)' : ''}</strong>${pend}: ${escL(oc.motivo)}${efeito}</span>${botao}</li>`;
    };
    return `<ul class="lote-oc" aria-label="Ocorrências da O.S.">${xs.map(item).join('')}</ul>`;
  }
  /* O RETORNO DA VOLTA (F17), pela chegada digitada no lote (antes de salvar)
     ou pela gravada: a régua do status (pela volta, com a tolerância da
     regra do dia). Mostra onde a perda cai. */
  function retornoGrupoHTML(g, rg) {
    if (!temF17() || g.semCarro) return '';
    // A medida do dia da jornada (revisão da F17), com o dia em que o carro chegou.
    const j = jornadaDoGrupo(g), h = horaOk(rg.chegada) ? rg.chegada : '';
    const membros = g.os.map(o => { if (!h) return o; const c = {...o}; OPERACAO.pedirChegada(c, {dia: j, hora: h, diaChegada: texto(rg.chegadaDia), fonte: 'lote'}); return c; });
    if (!membros.some(o => OPERACAO.chegadaDoDia(o, j))) return '';
    const regra = regraDoDia(j);
    const rs = membros.map(o => { const r = OPERACAO.retornoAntecipado(o, regra, membros); return {o, r: lista(r.dias).find(d => d.dia === j) || r}; });
    const conta = rs.find(x => x.r.situacao === 'antecipado' || x.r.situacao === 'abonado');
    if (conta) return `<p class="lote-retorno ${conta.r.situacao === 'abonado' ? 'abonado' : 'ruim'}">↩ <strong>Retorno antecipado${conta.r.situacao === 'abonado' ? ' (abonado)' : ''}</strong> na O.S ${escL(conta.o.numero || '')}: ${escL(conta.r.motivo)}.</p>`;
    const ok = rs.find(x => x.r.situacao === 'no horário');
    return ok ? `<p class="lote-retorno ok">✓ Chegada no horário: ${escL(ok.r.motivo)}.</p>` : '';
  }
  // A chegada da equipe na linha da instalação sem carro com retorno previsto (revisão da F17).
  function chegadaLinhaHTML(o, g, l) {
    if (!pedeChegadaNaLinha(o, g)) return '';
    const j = jornadaDaOS(o, g.dia), gravada = chegadaGravada(o, j), prev = (OPERACAO.retornoPrevistoDoDia(o, j) || {}).hora || '';
    const valor = horaOk(l.chegada) ? l.chegada : gravada ? gravada.hora : '';
    return `<div class="lote-l-chegada"><label>Chegada da equipe (conferida) <input type="time" value="${escL(valor)}" data-lote-campo="chegada-os" data-os="${escL(o.id)}" data-lote-k="chegada-os:${escL(o.id)}"></label>
        <small>sem carro: a chegada é pedida aqui · retorno previsto ${escL(prev)}${l.chegadaDia ? ` · chegou em ${escL(dataBR(l.chegadaDia))} (dia seguinte)` : ''}</small></div>`;
  }
  function linhaHTML(o, g, rg, ultimo) {
    const l = linhaDe(o, g);
    const f = faltasDaLinha(o, l, g, rg);
    const resp = respostaDaLinha(o, l);
    const decl = declaracoesDe(o);
    const r = ultimo ? ultimo.itens.find(i => i.id === o.id) : null;
    const v = typeof valorDaOS === 'function' ? valorDaOS(o) : o.valorTotal;
    const valor = v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && typeof dinheiroCasa === 'function' ? dinheiroCasa(Number(v)) : '';
    const e7 = aberta(o) ? erpPendente(o) : null;
    const origem = origemSugerida(o, l.data);
    const confOS = comConferencia(o), conf = confOS && !e7 ? conferenciaDaLinha(o) : null;
    const abrirConf = gestao() && typeof conferirItensEntrega === 'function'
      ? `<button type="button" class="lote-b" data-lote-acao="conferencia" data-os="${escL(o.id)}" data-lote-k="conferencia:${escL(o.id)}">Conferir itens e equipe</button>`
      : '<span class="lote-b estatico">A gestão confere os itens</span>';
    const entregaBtn = conf
      ? `<span class="lote-conf-estado${conf.inconsistente ? ' inconsistente' : ''}">${escL(conf.texto)}</span>${abrirConf}`
      : confOS && !e7 ? `<span class="lote-conf-estado">Conferência por entrega gravada.</span>${abrirConf}`
      : e7
      ? `<span class="lote-b estatico lote-erp-decidir">${escL(typeof textoERPDiz === 'function' ? textoERPDiz(e7.aviso) : 'O ERP diz entregue')}: decida em Entregas</span><button type="button" class="lote-b" data-lote-acao="erp-lista" data-os="${escL(o.id)}" data-lote-k="erp:${escL(o.id)}">Abrir a lista</button>`
      : aberta(o) && !marcasNovas() ? `<span class="lote-conf-estado">A entrega dos itens se confere por item e dia.</span>${abrirConf}`
      : aberta(o)
      ? `<button type="button" class="lote-b ${l.entrega === 'todos' ? 'on' : ''}" aria-pressed="${l.entrega === 'todos'}" data-lote-acao="entrega-todos" data-os="${escL(o.id)}" data-lote-k="todos:${escL(o.id)}">✓ Todos os itens entregues</button>`
      : `<span class="lote-b on estatico" title="A O.S. já está encerrada: cada item conta pela finalização">✓ Todos os itens entregues</span>`;
    const retrab = `<div class="lote-retrab" role="group" aria-label="Gerou retrabalho?"><span>Retrabalho?</span>
        <button type="button" class="lote-b ${resp === 'nao' ? 'on' : ''}" aria-pressed="${resp === 'nao'}" data-lote-acao="retrabalho-nao" data-os="${escL(o.id)}" data-lote-k="nao:${escL(o.id)}">Não</button>
        <button type="button" class="lote-b sim ${resp === 'sim' ? 'on' : ''}" aria-pressed="${resp === 'sim'}" data-lote-acao="retrabalho-sim" data-os="${escL(o.id)}" data-lote-k="sim:${escL(o.id)}">Sim…</button></div>`;
    const declHTML = decl.length ? `<div class="lote-decl"><span>📝 A equipe declarou pelo celular: ${escL(decl.map(d => d.tipo === 'finalizacao' ? 'a finalização' : `${d.qtde} ${d.tipo === 'retirado' ? 'retirado' : 'entregue'}${d.qtde === 1 ? '' : 's'}`).join(', '))}${decl[0].por ? ` (${escL(decl[0].por)})` : ''}.</span>
        <button type="button" class="lote-b ${l.conferir ? 'on' : ''}" aria-pressed="${l.conferir}" data-lote-acao="conferir" data-os="${escL(o.id)}" data-lote-k="conf:${escL(o.id)}">${l.conferir ? '✓ Conferido' : 'Conferir o declarado'}</button></div>` : '';
    const resultado = r ? `<p class="lote-res st-${escL(r.estado)}">${escL(ESTADO_TEXTO[r.estado] || r.estado)}${r.motivo ? ': ' + escL(r.motivo) : ''}${lista(r.avisos).length ? ' · ' + escL(r.avisos.join(' ')) : ''}${r.desfazer ? ` · Desfazer: ${escL(ESTADO_TEXTO[r.desfazer.estado] || r.desfazer.estado)}${extraDesfazer(r.desfazer)}` : ''}</p>` : '';
    return `<div class="lote-linha${l.confirmada ? ' confirmada' : ''}${f.trava.length ? ' com-falta' : ''}${est.foco === o.id ? ' em-foco' : ''}" data-lote-linha="${escL(o.id)}" tabindex="0" aria-label="O.S. ${escL(o.numero || '')}, ${escL(o.cliente || '')}${l.confirmada ? ', confirmada' : ''}">
      <div class="lote-l-os"><button type="button" class="inline-link" data-lote-acao="ficha" data-os="${escL(o.id)}"><strong>O.S ${escL(o.numero || '—')}</strong></button> <span class="lote-l-cli">${escL(o.cliente || '')}</span>
        <small>${escL(o.servico || '')}${valor ? ' · ' + escL(valor) : ''}</small> ${seloOrigem(o)}</div>
      ${confOS ? '<p class="lote-l-data lote-l-data-conf">Entrega <small>pela conferência por entrega, com o dia de cada uma</small></p>'
        : `<label class="lote-l-data">Entrega <input type="date" value="${escL(l.data)}" max="${escL(hoje())}" data-lote-campo="data" data-os="${escL(o.id)}" data-lote-k="data:${escL(o.id)}">${origem ? `<small class="lote-l-origem">${escL(origem)}</small>` : ''}</label>`}
      ${retrab}
      <div class="lote-l-entrega">${entregaBtn}${confOS && !e7 ? '' : `<button type="button" class="lote-b" aria-expanded="${est.itensAberto === o.id}" data-lote-acao="itens" data-os="${escL(o.id)}" data-lote-k="itens:${escL(o.id)}">${aberta(o) && !e7 && marcasNovas() ? 'Marcar a parte' : 'Ver os itens'}</button>`}</div>
      ${declHTML}
      ${chegadaLinhaHTML(o, g, l)}
      ${ocorrenciasLinhaHTML(o)}
      ${baixaERP(o) && !confOS ? saldoItensHTML(o, true) : ''}
      <p class="lote-faltas">${f.trava.length ? `<span class="trava">Falta: ${escL(f.trava.join(', '))}.</span> ` : ''}${f.nota.length ? `<span class="nota">Ainda: ${escL(f.nota.join(', '))}.</span>` : ''}${!f.trava.length && !f.nota.length ? '<span class="nota">Tudo preenchido.</span>' : ''}</p>
      <div class="lote-l-acoes">${l.confirmada
        ? `<span class="lote-ok">✓ Confirmada</span><button type="button" class="btn-ghost btn-sm" data-lote-acao="desconfirmar" data-os="${escL(o.id)}">Desfazer a confirmação</button>`
        : `<button type="button" class="btn-primary btn-sm lote-confirmar" data-lote-acao="confirmar" data-os="${escL(o.id)}" data-lote-k="ok:${escL(o.id)}" ${f.trava.length ? 'aria-disabled="true"' : ''}>✓ Confirmar a linha</button>`}${l.salvaEm && !l.confirmada ? `<small class="lote-salva">salva no lote de ${escL(new Date(l.salvaEm).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}))}</small>` : ''}</div>
      ${est.itensAberto === o.id && !(confOS && !e7) ? itensHTML(o, l) : ''}
      ${resultado}
    </div>`;
  }
  function equipeResumoHTML(g, rg) {
    const st = iniciarEquipe(g, rg, false);
    if (!st) return `<span>${escL(g.equipe.join(', ') || 'sem equipe')}</span>`;
    const nome = id => OPERACAO.nomePessoa(id);
    const grupos = lista(st.aloc && st.aloc.grupos);
    const eqNome = gr => { const e = gr.equipeId != null ? (typeof equipesCadastradasCasa === 'function' ? equipesCadastradasCasa() : []).find(x => x && x.id === gr.equipeId) : null; return e ? String(e.nome || e.id) : ''; };
    const pct = c => String((Number(c) || 0) / 100).replace('.', ',') + '%';
    const partes = st.modo === 'pessoas'
      ? ALOCUI.paraEquipe(chaveAloc(g)).equipe.map(p => escL(OPERACAO.nomePessoa(p)))
      : grupos.map(gr => `${eqNome(gr) ? `<strong>${escL(eqNome(gr))}</strong>${grupos.length > 1 ? ' ' + pct(gr.cota) : ''}: ` : ''}${lista(gr.membros).map(m => `${escL(nome(m.pessoaId))}${m.pessoaId === gr.liderId ? ' (líder)' : ''} ${pct(m.cota)}`).join(', ')}`);
    const origem = rg.equipeConfirmada ? '<span class="lote-selo ok">conferida</span>' : daParticipacao(st) ? '<span class="lote-selo ok">participação conferida antes</span>' : st.origem === 'gravada' ? '<span class="lote-selo ok">divisão gravada</span>' : partes.length ? '<span class="lote-selo sug">sugerida</span>' : '';
    return `${partes.length ? partes.join(' · ') : '<span class="lote-sem-equipe">Sem equipe: traga a equipe em "Mudar a equipe".</span>'} ${origem}`;
  }
  // A faixa da equipe da volta (o resumo e os dois botões). O componente, quando aberto, fica logo abaixo.
  function equipeBlocoHTML(g, rg) {
    const alocAberto = est.alocAberto === g.chave;
    return `<div class="lote-g-equipe"><span class="lote-g-rot">Equipe</span><div class="lote-g-eq-txt">${equipeResumoHTML(g, rg)}</div>
        <div class="lote-g-eq-acoes"><button type="button" class="lote-b ${rg.equipeConfirmada ? 'on' : ''}" aria-pressed="${rg.equipeConfirmada}" data-lote-acao="equipe-ok" data-grupo="${escL(g.chave)}" data-lote-k="eqok:${escL(g.chave)}">✓ Equipe certa</button>
        <button type="button" class="lote-b" aria-expanded="${alocAberto}" data-lote-acao="equipe-mudar" data-grupo="${escL(g.chave)}" data-lote-k="eqmudar:${escL(g.chave)}">${alocAberto ? 'Fechar' : 'Mudar a equipe'}</button></div></div>`;
  }
  function grupoHTML(g, rg, ultimo) {
    const conf = rg.volta;
    const seg = k => `<div class="lote-volta-q"><span>${escL(CURTO[k])}</span><span class="seg" role="group" aria-label="${escL(CURTO[k])}">${[['sim', 'Sim'], ['nao', 'Não'], ['', '—']].map(([v, r]) => `<button type="button" ${v ? '' : 'title="Não conferido" aria-label="Não conferido"'} class="${(conf[k] || '') === v ? 'active' : ''}" aria-pressed="${(conf[k] || '') === v}" data-lote-acao="volta" data-grupo="${escL(g.chave)}" data-k="${k}" data-v="${v}" data-lote-k="volta:${escL(g.chave)}:${k}:${v}">${r}</button>`).join('')}</span></div>`;
    // O previsto do dia da jornada (o anterior, quando o carro chegou depois da meia-noite).
    const jornada = jornadaDoGrupo(g), prev = previstoDoDia(g.os, jornada).previsto;
    const disse = g.os.map(o => texto(o.horaRetorno)).filter(Boolean).sort().pop() || '';
    // A limpeza e a conferência desta viagem (revisão da onda volta, U1): as de outra viagem não contam aqui.
    const daViagem = o => typeof OPERACAO.confDaViagem === 'function' ? OPERACAO.confDaViagem(o) : o.retornoConf;
    const declVolta = g.os.map(o => typeof OPERACAO.declaracaoDaViagem === 'function' ? OPERACAO.declaracaoDaViagem(o) : o.voltaEquipe).find(v => OPERACAO.voltaRespondida(v));
    // As O.S. da volta com respostas diferentes: mexer na conferência põe a mesma em todas (como a fila da volta do carro).
    const assinaturaVolta = o => PERGUNTAS().map(k => OPERACAO.respostaVolta((daViagem(o) || {})[k])).join(',');
    /* AS OUTRAS VIAGENS DAS O.S. DESTA VOLTA (U3): a conferência daqui é a da
       viagem de hoje de cada O.S.; as outras aparecem para ver. */
    const outrasViagens = typeof outrasViagensDaVolta === 'function' ? outrasViagensDaVolta(g) : '';
    const divergem = g.os.length > 1 && new Set(g.os.map(assinaturaVolta)).size > 1;
    /* A VOLTA JÁ CONFERIDA (todas as O.S. com a mesma resposta, e ninguém
       mexeu) aparece resumida numa linha: nas pendências do mês são dezenas
       de voltas, e as quatro perguntas abertas em cada uma escondiam as O.S. */
    const compacta = !divergem && OPERACAO.voltaConferidaParaNota(conf) && !voltaMexida(rg) && !est.voltaAbertas.has(g.chave);
    // Sem carro informado, a conferência não é pedida: fica fechada (dá para abrir e conferir mesmo assim).
    const naoPedida = !compacta && !comCarro(g) && !divergem && !OPERACAO.voltaRespondida(conf) && !voltaMexida(rg) && !est.voltaAbertas.has(g.chave);
    const quemConferiu = g.os.map(daViagem).find(c => OPERACAO.voltaRespondida(c)) || {};
    const selo = k => { const r = OPERACAO.respostaVolta(conf[k]); return `<span class="volta-resp ${r === 'sim' ? 'ok' : r === 'nao' ? 'ruim' : ''}">${r === 'sim' ? '✓' : r === 'nao' ? '✗' : '·'} ${escL(CURTO[k].toLowerCase())}</span>`; };
    const alocAberto = est.alocAberto === g.chave;
    return `<section class="lote-grupo" data-lote-grupo="${escL(g.chave)}">
      <header class="lote-g-head"><strong>${escL(dataBR(g.dia))}</strong> <span>🚗 ${escL(g.semCarro ? 'sem carro (instalação interna)' : (g.veiculo || 'carro não informado'))}</span> <span>👷 ${escL(g.equipe.join(', ') || 'sem equipe na O.S.')}</span> <span class="lote-g-n">${g.os.length} O.S.</span></header>
      ${equipeBlocoHTML(g, rg)}
      ${alocAberto ? `<div class="lote-aloc aloc-host" data-lote-aloc="${escL(g.chave)}"></div>` : ''}
      ${g.semCarro ? '' : `<div class="lote-g-chegada"><label>Chegada do carro (conferida) <input type="time" value="${escL(rg.chegada || '')}" data-lote-campo="chegada" data-grupo="${escL(g.chave)}" data-lote-k="chegada:${escL(g.chave)}"></label>
        <small>${comCarro(g) ? '' : 'carro não informado: a chegada e a conferência da volta não são pedidas · '}${prev ? `retorno previsto ${escL(prev)}${jornada !== g.dia ? ` da volta de ${escL(dataBR(jornada))}` : ''}` : 'sem retorno previsto'}${rg.chegadaDia ? ` · chegou em ${escL(dataBR(rg.chegadaDia))} (dia seguinte)` : ''}${disse ? ` · a equipe anotou ${escL(disse)} (só declaração)` : ''}</small></div>
      ${retornoGrupoHTML(g, rg)}
      ${outrasViagens ? `<div class="lote-g-viagens"><span class="lote-g-rot">Outras viagens</span>${outrasViagens}<small>A conferência abaixo é da viagem de ${escL(dataBR(g.dia))}.</small></div>` : ''}
      ${naoPedida ? `<div class="lote-g-volta compacta"><span class="lote-g-rot">Conferência da volta</span><span class="lote-volta-resumo">Carro não informado: não é pedida.</span><button type="button" class="lote-b" data-lote-acao="volta-rever" data-grupo="${escL(g.chave)}" data-lote-k="rever:${escL(g.chave)}">Conferir</button></div>` : compacta ? `<div class="lote-g-volta compacta"><span class="lote-g-rot">Conferência da volta</span><span class="lote-volta-resumo">${PERGUNTAS().map(selo).join(' ')}${conf.obs ? ` <span class="volta-obs">“${escL(conf.obs)}”</span>` : ''}${quemConferiu.por ? ` <small>por ${escL(quemConferiu.por)}</small>` : ''}</span><button type="button" class="lote-b" data-lote-acao="volta-rever" data-grupo="${escL(g.chave)}" data-lote-k="rever:${escL(g.chave)}">Rever</button></div>` : `<div class="lote-g-volta"><span class="lote-g-rot">Conferência da volta</span>${PERGUNTAS().map(seg).join('')}
        <label class="lote-volta-obs">O que faltou ou precisa de atenção <input maxlength="300" value="${escL(conf.obs || '')}" data-lote-campo="volta-obs" data-grupo="${escL(g.chave)}" data-lote-k="obs:${escL(g.chave)}" placeholder="ex.: faltou a escada de 6 m"></label>
        ${declVolta && typeof voltaEquipeHTML === 'function' ? voltaEquipeHTML(declVolta, {fotos: false}) : ''}
        ${divergem ? '<p class="lote-aviso" role="note">As O.S. desta volta têm respostas diferentes (ou só parte foi conferida). Mexer na conferência põe a mesma resposta em todas.</p>' : ''}
        <p class="lote-dica">Vale para todas as O.S. da volta. Em branco não conta como OK. Avaria não entra na nota.</p></div>`}`}
      ${temF17() ? `<div class="lote-g-oc"><button type="button" class="lote-b" data-lote-acao="ocorrencia-volta" data-grupo="${escL(g.chave)}" data-lote-k="ocvolta:${escL(g.chave)}">+ Ocorrência de equipamento</button><small>Faltante ou danificado: fica em cada O.S. da volta, com o seu nome.</small></div>` : ''}
      <div class="lote-linhas">${g.os.map(o => linhaHTML(o, g, rg, ultimo)).join('')}</div>
    </section>`;
  }
  function relatorioHTML() {
    const rel = est.relatorios[0];
    if (!rel) return '';
    const n = e => rel.itens.filter(i => i.estado === e).length;
    const conta = ['gravada', 'gravada-aviso', 'na-fila', 'recusada', 'conflito', 'pulada', 'sem-mudanca'].map(e => n(e) ? `${n(e)} ${CONTA_TEXTO[e][n(e) === 1 ? 0 : 1]}` : '').filter(Boolean).join(' · ');
    const pode = rel.itens.some(desfazivel);
    const quando = new Date(rel.em).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
    return `<section class="lote-rel" aria-label="Último lote salvo">
      <p><strong>Último lote (${escL(quando)}):</strong> ${escL(conta || 'nenhuma linha')}.</p>
      <ul>${rel.itens.map(i => `<li class="st-${escL(i.estado)}"><strong>O.S ${escL(i.numero || '')}</strong> ${escL(i.cliente || '')}: ${escL(ESTADO_TEXTO[i.estado] || i.estado)}${i.motivo ? '. ' + escL(i.motivo) : ''}${lista(i.avisos).length ? ' ' + escL(i.avisos.join(' ')) : ''}${i.desfazer ? ` · Desfazer: ${escL(ESTADO_TEXTO[i.desfazer.estado] || i.desfazer.estado)}${extraDesfazer(i.desfazer)}` : ''}</li>`).join('')}</ul>
      ${pode ? `<button type="button" class="btn-ghost" data-lote-acao="desfazer-lote" data-rel="${escL(rel.id)}" ${est.salvando ? 'disabled' : ''}>↩ Desfazer este lote</button>` : ''}
    </section>`;
  }
  const painel = () => typeof document !== 'undefined' && document && typeof document.getElementById === 'function' ? document.getElementById('panel-entregas') : null;
  // O que a tela mostra numa passada: as O.S., os grupos e o último lote deste modo e dia.
  function tela() {
    const S = loja();
    const d = osDaTela(S && typeof S.getAllOS === 'function' ? S.getAllOS() : []);
    const r = est.relatorios[0];
    return {...d, grupos: gruposDe(d.os), ultimo: r && r.modo === est.modo && r.chave === chaveAtual() ? r : null};
  }
  function contagem(t) {
    let linhas = 0, conf = 0, falta = 0;
    for (const g of t.grupos) { const rg = grupoDe(g); for (const o of g.os) { linhas++; const l = linhaDe(o, g); if (l.confirmada) conf++; else if (faltasDaLinha(o, l, g, rg).trava.length) falta++; } }
    return {linhas, conf, falta};
  }
  // O cabeçalho das contas. Nas pendências, as duas contas vêm da mesma régua da lista (osPendentes).
  function resumoHTML(t, c) {
    const n = t.grupos.length, voltas = `${n} ${n === 1 ? 'volta' : 'voltas'}`;
    const onde = est.modo === 'dia'
      ? `${c.linhas} O.S. em ${voltas} no dia ${escL(dataBR(est.dia))}`
      : `${t.semDivisao} ${t.semDivisao === 1 ? 'instalação entregue sem divisão' : 'instalações entregues sem divisão'} e ${t.aLancar} ${t.aLancar === 1 ? 'baixa' : 'baixas'} do ERP a lançar em ${escL(rotuloMes(est.mes))}, em ${voltas}`;
    return `${onde} · <strong>${c.conf}</strong> ${c.conf === 1 ? 'confirmada' : 'confirmadas'}${c.falta ? ` · ${c.falta} com falta` : ''}${t.canceladas ? ` · ${t.canceladas} ${t.canceladas === 1 ? 'cancelada' : 'canceladas'} (no ERP ou pela gestão) fora do lote` : ''}`;
  }
  const rodapeHTML = c => `<span>${est.progresso ? escL(est.progresso) : `${c.conf} ${c.conf === 1 ? 'linha confirmada' : 'linhas confirmadas'} para salvar`}</span>
        <button type="button" class="btn-primary" data-lote-acao="salvar" ${est.salvando || !c.conf ? 'disabled' : ''}>Salvar o lote <kbd>Ctrl+Enter</kbd></button>`;
  /* A TELA INTEIRA: ao abrir, ao trocar de modo ou de dia, e ao salvar ou
     desfazer. O toque na linha ou no grupo repinta só o pedaço (pintarParte). */
  function render() {
    const el = painel();
    if (!el) return;
    if (!gestao()) { el.innerHTML = `<div class="casa-pagina">${typeof abasEntregasHTML === 'function' ? abasEntregasHTML('lote') : ''}<p class="text-muted">${escL(SO_GESTAO)}</p></div>`; if (typeof wireAbasEntregas === 'function') wireAbasEntregas(el); return; }
    if (!est.rascunho || est.carregado !== chaveRascunho(est.modo, chaveAtual())) {
      el.innerHTML = `<div class="casa-pagina">${typeof abasEntregasHTML === 'function' ? abasEntregasHTML('lote') : ''}<p class="text-muted">Abrindo o lote…</p></div>`;
      if (typeof wireAbasEntregas === 'function') wireAbasEntregas(el);
      abrir({modo: STATE._loteModo || est.modo}).then(() => { if (telaAtiva()) render(); });
      return;
    }
    const t = tela(), c = contagem(t);
    const ativa = focoAtual();
    const mesAnterior = (() => { const [a, m] = est.mes.split('-').map(Number); const d = new Date(Date.UTC(a, m - 2, 1)); return d.toISOString().slice(0, 7); })();
    const cabeca = est.modo === 'dia'
      ? `<label class="lote-quando">Dia <input type="date" value="${escL(est.dia)}" max="${escL(hoje())}" data-lote-campo="dia" data-lote-k="dia"></label>
         <button type="button" class="btn-ghost btn-sm" data-lote-acao="ir-dia" data-dia="${escL(hoje())}">Hoje</button>
         <button type="button" class="btn-ghost btn-sm" data-lote-acao="ir-dia" data-dia="${escL(OPERACAO.somarDias(hoje(), -1))}">Ontem</button>`
      : `<label class="lote-quando">Mês <input type="month" value="${escL(est.mes)}" max="${escL(hoje().slice(0, 7))}" data-lote-campo="mes" data-lote-k="mes"></label>
         <button type="button" class="btn-ghost btn-sm ${est.mes === hoje().slice(0, 7) ? 'active' : ''}" data-lote-acao="ir-mes" data-mes="${escL(hoje().slice(0, 7))}">${escL(rotuloMes(hoje().slice(0, 7)))}</button>
         <button type="button" class="btn-ghost btn-sm ${est.mes === mesAnterior && mesAnterior !== hoje().slice(0, 7) ? 'active' : ''}" data-lote-acao="ir-mes" data-mes="${escL(mesAnterior)}">${escL(rotuloMes(mesAnterior))}</button>`;
    el.innerHTML = `<div class="casa-pagina lote" id="lote-raiz">
      ${typeof abasEntregasHTML === 'function' ? abasEntregasHTML('lote') : ''}
      <div class="casa-pagina-head"><div><h2>Fechar o dia</h2><p>O lote da gestão: equipe, chegada do carro, conferência da volta, retrabalho e entrega de cada O.S., de uma vez.</p></div></div>
      ${introHTML()}
      <nav class="lote-modos" aria-label="Modo do lote"><button type="button" class="btn-ghost ${est.modo === 'dia' ? 'active' : ''}" aria-pressed="${est.modo === 'dia'}" data-lote-acao="modo" data-modo="dia">Dia</button><button type="button" class="btn-ghost ${est.modo === 'pendencias' ? 'active' : ''}" aria-pressed="${est.modo === 'pendencias'}" data-lote-acao="modo" data-modo="pendencias">Pendências do mês</button></nav>
      <div class="lote-filtro">${cabeca}</div>
      <p class="lote-resumo">${resumoHTML(t, c)}</p>
      ${est.modo === 'pendencias' && t.os.length ? '<p class="lote-dica">A equipe de cada volta vem sugerida pela composição da O.S. Confirmar a linha não grava a equipe: toque em ✓ Equipe certa (ou mude a equipe) para gravá-la em todas as O.S. da volta.</p>' : ''}
      ${est.erroRascunho ? `<p class="lote-aviso" role="note">${escL(est.erroRascunho)}</p>` : ''}
      ${relatorioHTML()}
      <div class="lote-grupos">${t.grupos.length ? t.grupos.map(g => grupoHTML(g, grupoDe(g), t.ultimo)).join('') : `<p class="ent-fila-vazia">${est.modo === 'dia' ? 'Nenhuma O.S. externa neste dia.' : 'Nenhuma pendência neste mês.'}</p>`}</div>
      <div class="lote-rodape">${rodapeHTML(c)}</div>
    </div>`;
    if (typeof wireAbasEntregas === 'function') wireAbasEntregas(el);
    if (typeof wirePDFsEntregaPerformance === 'function') wirePDFsEntregaPerformance(el);
    ligar(el);
    montarAloc(el);
    restaurarFoco(el, ativa);
  }
  // O componente da divisão da volta aberta em "Mudar a equipe".
  function montarAloc(el) {
    if (!est.alocAberto || !el || typeof el.querySelector !== 'function') return;
    const host = el.querySelector(`[data-lote-aloc="${seletor(est.alocAberto)}"]`);
    const gx = acharGrupo(est.alocAberto);
    if (!host || !gx || !temALOCUI()) return;
    iniciarEquipe(gx.g, gx.rg, false);
    // Mudar a equipe no componente confere a equipe da volta: a faixa da equipe e as linhas da volta são repintadas, o componente não.
    ALOCUI.montar(host, chaveAloc(gx.g), {aoAlterar: () => { guardarEquipeNoRascunho(gx.g, gx.rg); persistir(); pintarParte({equipe: gx.g.chave}); },
      // "Ir à ficha" abre a O.S. da volta; o nome sem ficha se liga em Performance › Conferência › Conferir nomes.
      aoIr: destino => { const o = representante(gx.g); if (destino === 'ficha' && o && typeof openModal === 'function') openModal(o, 'agenda'); else if (typeof toast === 'function') toast('Ligue o nome à ficha do RH em Performance › Conferência › Conferir nomes, e volte ao lote.'); }});
  }
  /* A REPINTURA DE UM PEDAÇO (revisão da F14: cada toque repintava a tela
     inteira, mais de 150 ms com 190 linhas). `os`: as linhas tocadas (Não,
     Sim, Todos, Confirmar, a data, a parte, os itens). `grupos`: as voltas
     tocadas (equipe, chegada, conferência), com as linhas delas. `equipe`: a
     faixa da equipe e as linhas da volta, sem o componente aberto. Junto, as
     contas do cabeçalho e do rodapé. O pedaço que não está na tela repinta a
     tela inteira; com `semRecurso`, fica como está. */
  function pintarParte(o = {}) {
    const el = painel();
    const inteira = () => { if (!o.semRecurso) render(); };
    if (!el || typeof el.querySelector !== 'function' || !gestao() || !est.rascunho || est.carregado !== chaveRascunho(est.modo, chaveAtual())) return inteira();
    const t = tela();
    const ativa = focoAtual();
    const trocar = (no, html) => { if (!no) return false; no.outerHTML = html; return true; };
    for (const chave of [...new Set(lista(o.grupos).filter(Boolean))]) {
      const g = t.grupos.find(x => x.chave === chave);
      if (!g) continue;
      if (!trocar(el.querySelector(`[data-lote-grupo="${seletor(chave)}"]`), grupoHTML(g, grupoDe(g), t.ultimo))) return inteira();
      if (est.alocAberto === chave) montarAloc(el);
    }
    const linhas = new Set(lista(o.os).filter(Boolean));
    if (o.equipe) {
      const g = t.grupos.find(x => x.chave === o.equipe);
      const faixa = g && el.querySelector(`[data-lote-grupo="${seletor(g.chave)}"] .lote-g-equipe`);
      if (g && !trocar(faixa, equipeBlocoHTML(g, grupoDe(g)))) return inteira();
      if (g) for (const x of g.os) linhas.add(x.id);
    }
    for (const id of linhas) {
      const g = t.grupos.find(x => x.os.some(y => y.id === id));
      if (!g) continue;
      if (!trocar(el.querySelector(`[data-lote-linha="${seletor(id)}"]`), linhaHTML(g.os.find(y => y.id === id), g, grupoDe(g), t.ultimo))) return inteira();
    }
    const c = contagem(t);
    const res = el.querySelector('.lote-resumo'), rod = el.querySelector('.lote-rodape');
    if (res) res.innerHTML = resumoHTML(t, c);
    if (rod) rod.innerHTML = rodapeHTML(c);
    restaurarFoco(el, ativa);
  }
  // O relatório do último lote e as linhas dele (a confirmação que chega depois do servidor).
  function pintarRelatorio(ids) {
    const el = painel();
    if (!el || typeof el.querySelector !== 'function') return;
    const no = el.querySelector('.lote-rel');
    if (no) no.outerHTML = relatorioHTML();
    pintarParte({os: ids, semRecurso: true});
  }
  // Durante o Salvar, só o rodapé diz o andamento.
  function pintarRodape() {
    const el = painel();
    const rod = el && typeof el.querySelector === 'function' ? el.querySelector('.lote-rodape') : null;
    if (rod) rod.innerHTML = rodapeHTML({conf: 0});
  }
  // O foco sobrevive à repintura: o campo ou botão pelo data-lote-k, ou a linha.
  function focoAtual() {
    if (typeof document === 'undefined' || !document.activeElement) return null;
    const a = document.activeElement;
    return {k: typeof a.getAttribute === 'function' ? a.getAttribute('data-lote-k') : null, linha: typeof a.getAttribute === 'function' ? a.getAttribute('data-lote-linha') : null};
  }
  function restaurarFoco(el, ativa) {
    if (!ativa || !el.querySelector) return;
    if (typeof document !== 'undefined' && document.activeElement && typeof el.contains === 'function' && el.contains(document.activeElement) && document.activeElement !== el) {
      // O foco ainda está num elemento que ficou (não foi repintado): nada a fazer.
      const a = document.activeElement;
      if ((ativa.k && a.getAttribute && a.getAttribute('data-lote-k') === ativa.k) || (ativa.linha && a.getAttribute && a.getAttribute('data-lote-linha') === ativa.linha)) return;
    }
    const alvo = ativa.k ? el.querySelector(`[data-lote-k="${seletor(ativa.k)}"]`) : ativa.linha ? el.querySelector(`[data-lote-linha="${seletor(ativa.linha)}"]`) : null;
    if (alvo && typeof alvo.focus === 'function') { try { alvo.focus({preventScroll: true}); } catch (e) { alvo.focus(); } }
  }
  // O que cada ação repinta: a volta (equipe, chegada, conferência) ou as linhas.
  const DO_GRUPO = new Set(['equipe-ok', 'equipe-mudar', 'equipe-refazer', 'chegada', 'volta', 'volta-obs', 'volta-rever']);
  function ligar(el) {
    el.onclick = ev => {
      const b = ev && ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('[data-lote-acao]') : null;
      const linha = ev && ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('[data-lote-linha]') : null;
      const focoAntes = est.foco;
      if (linha) est.foco = linha.getAttribute('data-lote-linha');
      if (!b || b.disabled) { marcarFoco(focoAntes); return; }
      const ds = {...(b.dataset || {})};
      const acao = ds.loteAcao;
      if (acao === 'entendi') { try { localStorage.setItem(INTRO + '|' + usuario(), '1'); } catch (e) { /* conveniência */ } render(); return; }
      if (acao === 'modo') { est.modo = ds.modo === 'pendencias' ? 'pendencias' : 'dia'; STATE._loteModo = est.modo; abrir({}).then(render); return; }
      if (acao === 'ir-dia') { abrir({dia: ds.dia}).then(render); return; }
      if (acao === 'ir-mes') { abrir({mes: ds.mes}).then(render); return; }
      if (acao === 'ficha') { const o = loja() && loja().getOS(ds.os); if (o && typeof openModal === 'function') openModal(o, 'exec'); marcarFoco(focoAntes); return; }
      if (acao === 'salvar') { void salvarPelaTela(); return; }
      if (acao === 'desfazer-lote') { void desfazerPelaTela(ds.rel); return; }
      if (acao === 'retrabalho-sim') { marcarFoco(focoAntes); abrirRetrabalho(ds.os); return; }
      if (acao === 'erp-lista') { if (typeof abrirListaErpSaldo === 'function') abrirListaErpSaldo(); return; }
      if (acao === 'conferencia') { if (typeof conferirItensEntrega === 'function') Promise.resolve().then(() => conferirItensEntrega(ds.os)).catch(e => { if (typeof toast === 'function') toast(String((e && e.message) || e), 'error'); }); return; }
      if (ACOES_F17.has(acao)) { pelaTelaF17(acao, ds); marcarFoco(focoAntes); return; }
      const itensAntes = est.itensAberto, alocAntes = est.alocAberto;
      const erro = executar({acao, os: ds.os, grupo: ds.grupo, k: ds.k, v: ds.v});
      if (erro && typeof toast === 'function') toast(erro, 'error');
      if (DO_GRUPO.has(acao)) pintarParte({grupos: [ds.grupo, alocAntes !== est.alocAberto ? alocAntes : '']});
      else if (ds.os) pintarParte({os: [ds.os, acao === 'itens' ? itensAntes : '']});
      else render();
      marcarFoco(focoAntes);
    };
    el.onchange = ev => {
      const t = ev && ev.target, ds = t && t.dataset;
      if (!ds || !ds.loteCampo) return;
      const c = ds.loteCampo;
      if (c === 'dia') { if (diaOk(t.value)) abrir({dia: t.value}).then(render); return; }
      if (c === 'mes') { if (/^\d{4}-\d{2}$/.test(t.value)) abrir({mes: t.value}).then(render); return; }
      let erro = '';
      if (c === 'data') erro = executar({acao: 'data', os: ds.os, valor: t.value});
      else if (c === 'chegada') erro = executar({acao: 'chegada', grupo: ds.grupo, valor: t.value});
      else if (c === 'chegada-os') erro = executar({acao: 'chegada-os', os: ds.os, valor: t.value});
      else if (c === 'volta-obs') erro = executar({acao: 'volta-obs', grupo: ds.grupo, valor: t.value});
      else if (c === 'parte') erro = executar({acao: 'parte', os: ds.os, uid: ds.uid, valor: t.value});
      else if (c === 'parte-um') erro = executar({acao: 'parte', os: ds.os, uid: ds.uid, valor: t.checked ? ds.saldo : 0});
      if (erro && typeof toast === 'function') toast(erro, 'error');
      if (c === 'chegada' || c === 'volta-obs') pintarParte({grupos: [ds.grupo]});
      else pintarParte({os: [ds.os]});
    };
  }
  /* "SIM" ABRE A PERGUNTA DE SEMPRE (perguntarRetrabalho, app.js) sobre uma
     CÓPIA: a resposta vai para o rascunho da linha e só entra na O.S. no
     Salvar, pelo aplicarLancamento. */
  function abrirRetrabalho(osId) {
    const x = achar(osId);
    if (!x) { if (typeof toast === 'function') toast('Esta O.S. não está mais no lote.', 'error'); return; }
    if (typeof perguntarRetrabalho !== 'function') { if (typeof toast === 'function') toast('A pergunta do retrabalho não carregou nesta aba. Atualize a página.', 'error'); return; }
    const r = x.l.retrabalho;
    const copiaOS = {...x.o, checkout: objeto(x.o.checkout) ? {...x.o.checkout} : x.o.checkout};
    if (r && r.resposta === 'sim') { copiaOS.retrabalho = true; for (const k of ['problema', 'etapaOrigem', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho']) copiaOS[k] = r[k] || ''; }
    perguntarRetrabalho(copiaOS, () => {
      const resp = respostaRetrabalhoDe(x.o, copiaOS);
      if (resp) { x.l.retrabalho = resp; persistir(); }
      if (telaAtiva()) pintarParte({os: [osId]});
      focarLinha(osId);
    }, {rotulo: 'Voltar ao lote', aoVoltar: () => focarLinha(osId)});
  }
  /* AS AÇÕES DA F17 PELA TELA: o diálogo da ficha (abrirDialogoF17, app.js)
     pede o motivo ou o item; a frase de erro volta para ele. */
  function pelaTelaF17(acao, ds) {
    if (est.salvando) { if (typeof toast === 'function') toast(SALVANDO_F17, 'error'); return; }
    const fim = erro => { if (!erro) { if (typeof toast === 'function') toast(acao === 'abonar' ? 'Abono registrado.' : acao === 'revogar-abono' ? 'Abono revogado.' : acao === 'anular-ocorrencia' ? 'Ocorrência anulada.' : 'Ocorrência registrada nas O.S. da volta.', 'success'); if (telaAtiva()) render(); } return erro; };
    const rodar = extra => fim(executar({acao, os: ds.os, grupo: ds.grupo, oc: ds.oc, ab: ds.ab, ...extra}));
    if (acao === 'revogar-abono') {
      if (!confirmar('Revogar o abono? A ocorrência volta a valer. O abono fica no histórico, marcado como revogado.')) return;
      const erro = rodar({});
      if (erro && typeof toast === 'function') toast(erro, 'error');
      return;
    }
    if (typeof abrirDialogoF17 !== 'function') { if (typeof toast === 'function') toast('Atualize a página: o diálogo das ocorrências não carregou nesta aba.', 'error'); return; }
    if (acao === 'abonar') {
      const x = achar(ds.os);
      const oc = x ? ocorrenciasDe(x.o).find(c => c.id === ds.oc) : null;
      if (!oc) { if (typeof toast === 'function') toast('Esta ocorrência não está mais na O.S.', 'error'); return; }
      abrirDialogoF17({titulo: `Abonar na O.S ${x.o.numero || ''}`, texto: typeof TEXTO_ABONO === 'string' ? TEXTO_ABONO : '', escolhas: [oc], botao: 'Abonar',
        rotuloTexto: 'Motivo do abono (15 letras ou mais)'}, d => rodar({motivo: d.motivo}));
      return;
    }
    if (acao === 'anular-ocorrencia') {
      // A ocorrência registrada na volta está em cada O.S. dela: anular em todas num toque (revisão da F17).
      const x = achar(ds.os), n = x ? grupoDaOcorrencia(x.o, String(ds.oc || '')).length : 0;
      abrirDialogoF17({titulo: 'Anular a ocorrência', texto: 'A ocorrência fica no histórico, marcada como anulada, com o seu nome.', botao: n > 1 ? 'Anular só nesta O.S.' : 'Anular', rotuloTexto: 'Motivo (opcional)', registrar: false, semObrigatorio: true,
        ...(n > 1 ? {botaoTodas: `Anular nas ${n} O.S. da volta`} : {})},
        d => rodar({motivo: d.motivo, todas: !!d.todas}));
      return;
    }
    const gx = acharGrupo(ds.grupo);
    abrirDialogoF17({titulo: gx ? `da volta de ${dataBR(gx.g.dia)}` : '', registrar: true, prefixo: 'Registrar ocorrência',
      texto: `Equipamento faltante ou danificado, ou outra ocorrência. Fica em cada O.S. da volta (${gx ? gx.g.os.length : 0}), com o seu nome, e não se apaga: se foi engano, use Anular.`,
      rotuloTexto: 'O que aconteceu', botao: 'Registrar'}, d => rodar({tipo: d.tipo, item: d.item, obs: d.motivo}));
  }
  async function salvarPelaTela() {
    if (est.salvando) return;
    const pintar = () => { if (telaAtiva()) render(); };
    const r = await salvar({aoProgresso: () => { if (telaAtiva()) pintarRodape(); }});
    if (r && r.erro) { if (typeof toast === 'function') toast(r.erro, 'error'); pintar(); return; }
    if (r && r.cancelado) { pintar(); return; }
    const ok = lista(r && r.itens).filter(i => ['gravada', 'gravada-aviso', 'na-fila'].includes(i.estado)).length;
    const ruins = lista(r && r.itens).filter(i => ['recusada', 'conflito', 'pulada'].includes(i.estado)).length;
    if (typeof toast === 'function') toast(`Lote salvo: ${ok} ${ok === 1 ? 'O.S. gravada' : 'O.S. gravadas'}${ruins ? `, ${ruins} com problema (veja em cada linha)` : ''}.`, ruins ? 'error' : 'success');
    pintar();
  }
  async function desfazerPelaTela(relId) {
    const rel = est.relatorios.find(x => x && x.id === relId);
    if (!rel) return;
    const n = rel.itens.filter(desfazivel).length;
    if (!confirmar(`Desfazer o lote: ${n} ${n === 1 ? 'O.S. volta' : 'O.S. voltam'} ao que ${n === 1 ? 'era' : 'eram'} antes (equipe, chegada, volta, retrabalho, lançamento e marcas dos itens). O que outra pessoa mudou depois fica como está. Continuar?`)) return;
    const r = await desfazer(relId);
    if (r && r.erro) { if (typeof toast === 'function') toast(r.erro, 'error'); }
    else if (typeof toast === 'function') {
      const feitas = lista(r && r.itens).filter(i => i.desfazer && ['gravada', 'gravada-aviso'].includes(i.desfazer.estado)).length;
      const faltam = lista(r && r.itens).filter(desfazivel).length;
      toast(faltam ? `Desfazer: ${feitas} ${feitas === 1 ? 'O.S. voltou' : 'O.S. voltaram'}; ${faltam} ainda não (veja o motivo em cada O.S.).` : 'Lote desfeito. Veja o resultado em cada O.S.', faltam ? 'error' : 'success');
    }
    if (telaAtiva()) render();
  }
  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') document.addEventListener('keydown', ev => { teclado(ev); });

  return {abrir, render, executar, salvar, desfazer, teclado, estado: () => est, faltasDaLinha, montarGravacao, assinatura, osDoDia, osPendentes, gruposDe,
    diaSugerido, origemSugerida, erpPendente,
    linha: osId => { const x = achar(osId); return x ? x.l : null; }, grupo: chave => { const x = acharGrupo(chave); return x ? x.rg : null; },
    gruposDaTela: () => { const S = loja(); return gruposDe(osDaTela(S && typeof S.getAllOS === 'function' ? S.getAllOS() : []).os); },
    gravando: () => _cadeia, relatorios: () => est.relatorios, chaveAloc, abrirRetrabalho,
    // Fechar a tela: o rascunho sai da memória e volta do IndexedDB na próxima abertura.
    esquecer: () => { est.rascunho = null; est.carregado = ''; est.relCarregado = ''; est.relatorios = []; est.foco = ''; }};
})();
// A tela Fechar o dia (aba de Entregas); casa.js chama quando STATE._entAba === 'lote'.
function renderLoteEntregas() { LOTE.render(); }
if (typeof module !== 'undefined' && module.exports) module.exports = LOTE;

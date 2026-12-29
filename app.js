// app.js — Página de gestão (PCP, Montagem, Operação, Comercial)
'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   PERMISSÕES POR PAPEL (identificação, não segurança)
   ══════════════════════════════════════════════════════════════════════════ */
const PERMISSOES_PADRAO = {
  admin:     { abas: '*', editar: true,  cadastrar: true  },
  pcp:       { abas: ['painel','pcp','programacao','execucao','retrabalho','finalizados','entregas','performance','agenda','plantoes','grade','controle'], editar: true, cadastrar: false },
  montagem:  { abas: ['painel','pcp','programacao','execucao','retrabalho','finalizados','entregas','performance','agenda','plantoes','grade'], editar: true, cadastrar: false },
  operacao:  { abas: ['painel','pcp','programacao','execucao','retrabalho','finalizados','entregas','performance','agenda','plantoes','grade'], editar: true, cadastrar: false },
  comercial: { abas: ['painel','pcp','programacao','finalizados','entregas'], editar: false, cadastrar: false }
};

// Usada também pelos relatórios e PDFs; não pode ficar restrita ao boot.
function podeVerValores() { return ['admin','pcp'].includes(String(STATE.user?.papel || '')); }

// Permissões efetivas = padrão sobrescrito pelos níveis configurados pelo admin (CFG.niveis)
function getPermissoes() {
  const niveis = (STORE.getCFG().niveis) || {};
  const out = {};
  Object.keys(PERMISSOES_PADRAO).forEach(papel => {
    out[papel] = Object.assign({}, PERMISSOES_PADRAO[papel], niveis[papel] || {});
    if (Array.isArray(out[papel].abas)) {
      const padrao = PERMISSOES_PADRAO[papel].abas;
      if (Array.isArray(padrao)) {
        ABAS_NOVAS.forEach(a => {
          if (padrao.includes(a) && !out[papel].abas.includes(a)) out[papel].abas = out[papel].abas.concat(a);
        });
      }
      out[papel].abas = out[papel].abas.filter(a => ABAS_DISPONIVEIS.includes(a));
    }
  });
  return out;
}

// As senhas de papel morreram (03/08/2026). Eram públicas — iam no bundle — e
// três delas eram VAZIAS: bastava escolher o nome na lista para entrar como PCP,
// Montagem ou Operação. Agora a gestão entra com usuário e senha conferidos no
// servidor (auth.js → equipe-auth). A montagem segue sem senha, em equipe.html,
// por decisão do dono.
const ABAS_NOVAS = ['entregas','performance','agenda','plantoes','grade'];
const ABAS_DISPONIVEIS = ['painel','pcp','programacao','execucao','retrabalho','finalizados','entregas','performance','agenda','plantoes','grade','controle'];
const ABAS_NOMES = {painel:'Painel',pcp:'PCP',programacao:'Instalação',execucao:'Execução',retrabalho:'Retrabalho',finalizados:'Finalizados',entregas:'Entregas',performance:'Performance',agenda:'Calendário',plantoes:'Plantões',grade:'Programação',controle:'Configurações'};

/* ══════════════════════════════════════════════════════════════════════════
   UTILITÁRIOS
   ══════════════════════════════════════════════════════════════════════════ */
const $  = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
/* O CÓDIGO DO ITEM (E1) vem do operacao.js. Se o cache servir o operacao.js
   de uma versão anterior (o último recurso do sw.js serve o arquivo antigo
   quando o novo não chega), a ficha não pode quebrar: sem as funções novas,
   vale o casamento de antes (pela posição e pelo número do item), e o item
   novo ganha código daqui mesmo. */
const uidItemOk = v => typeof OPERACAO.uidItemValido === 'function' ? OPERACAO.uidItemValido(v) : typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v);
function casarItensSeguro(antes, novos) {
  if (typeof OPERACAO.casarItens === 'function') return OPERACAO.casarItens(antes, novos);
  const A = Array.isArray(antes) ? antes : [];
  return (Array.isArray(novos) ? novos : []).map((it, i) => it && A[i] && String(A[i].item ?? '') === String(it.item ?? '') ? i : -1);
}
function adotarUidsSeguro(alvo, fonte) {
  return typeof OPERACAO.adotarUidsItens === 'function' && alvo && fonte && alvo !== fonte ? OPERACAO.adotarUidsItens(alvo, fonte) : 0;
}
function novoUidItemSeguro() {
  if (typeof OPERACAO.novoUidItem === 'function') return OPERACAO.novoUidItem();
  const c = typeof crypto !== 'undefined' ? crypto : null, b = new Uint8Array(12);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let k = 0; k < b.length; k++) b[k] = Math.floor(Math.random() * 256);
  return 'm-' + Array.from(b, x => (x % 36).toString(36)).join('');
}

// Estado vazio padronizado (ícone + título + dica opcional).
function emptyState(icon, titulo, dica) {
  return `<div class="empty-state">
    ${icon ? `<div class="empty-ico">${icon}</div>` : ''}
    <p class="empty-title">${esc(titulo)}</p>
    ${dica ? `<p class="empty-hint">${esc(dica)}</p>` : ''}
  </div>`;
}

// Indicador persistente do período ativo (abas com filtro de data).
// Mostra "Hoje", "DD/MM" ou "DD/MM – DD/MM" conforme o intervalo.
function periodoIndicador(deISO, ateISO) {
  const fmt = iso => {
    const d = parseLocalDate(iso);
    return d ? `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}` : '';
  };
  let txt;
  if (!deISO && !ateISO) txt = 'Todos os períodos';
  else if (deISO === ateISO) txt = (deISO === hojeISO()) ? 'Hoje' : fmt(deISO);
  else txt = `${fmt(deISO) || '…'} – ${fmt(ateISO) || '…'}`;
  return `<span class="periodo-indicador"><span class="pi-ico">🗓</span>${esc(txt)}</span>`;
}

function nowISO() { return new Date().toISOString(); }

/* ── Fase 2: filtro de período reutilizável ───────────────────────────────
   Estado por aba em STATE[key] = {de, ate} (vazio = todos os períodos). */
function periodoQuickToRange(id) {
  return OPERACAO.periodoRapido(id);
}
/* O FILTRO DE PERÍODO DE QUATRO ABAS (Programação, Execução, Retrabalho e
   Finalizados). Eram botõezinhos de 22 px que não diziam qual estava escolhido:
   a única pista era o indicador ao lado, e só depois de clicar. Agora são os
   mesmos chips que Entregas usa — alvo de dedo e o escolhido aceso. Uma função
   arruma as quatro abas de uma vez. */
// O chip rápido ("Hoje", "Próximos 7 dias") vale a partir de HOJE. Guardamos o
// id do chip e refazemos as datas a cada leitura: o tablet fica com a aba aberta
// por dias, e datas fixas deixavam o filtro preso no dia em que a aba abriu.
function periodoVivo(key) {
  const f = STATE[key];
  if (f && f.rapido) {
    const p = OPERACAO.periodoRapido(f.rapido, hojeISO(), key === '_fProg');
    if (p) { f.de = p.de; f.ate = p.ate; }
  }
  return f;
}
function filtroPeriodoHTML(key) {
  const f = periodoVivo(key) || { de: '', ate: '' };
  const futuro = key === '_fProg';
  const hoje = OPERACAO.dia(new Date());
  const rapidos = [
    { id: 'hoje', rotulo: 'Hoje' },
    { id: '7', rotulo: futuro ? 'Próximos 7 dias' : 'Últimos 7 dias' },
    { id: '30', rotulo: futuro ? 'Próximos 30 dias' : 'Últimos 30 dias' },
    { id: 'mes', rotulo: 'Mês' },
    { id: 'todos', rotulo: 'Todos' },
  ];
  const aceso = id => {
    const p = OPERACAO.periodoRapido(id, hoje, futuro) || {};
    // 'todos' é o período sem limites: só acende quando nada está escolhido.
    if (id === 'todos') return !f.de && !f.ate;
    return !!f.de && f.de === p.de && f.ate === p.ate;
  };
  return `<div class="periodo-filtro" data-pf="${key}">
    <input type="date" class="pf-de" aria-label="Data inicial" value="${f.de || ''}">
    <span class="text-muted">até</span>
    <input type="date" class="pf-ate" aria-label="Data final" value="${f.ate || ''}">
    <span class="casa-chips-periodo">${rapidos.map(r =>
      `<button type="button" class="casa-chip-per ${aceso(r.id) ? 'on' : ''}" data-pq="${r.id}">${r.rotulo}</button>`
    ).join('')}</span>
    ${periodoIndicador(f.de, f.ate)}
  </div>`;
}
function wireFiltroPeriodo(container, key, onChange) {
  const box = container.querySelector(`.periodo-filtro[data-pf="${key}"]`);
  if (!box) return;
  const get = () => (STATE[key] = STATE[key] || { de: '', ate: '' });
  const mudar = (campo, valor) => {
    // Data digitada à mão é fixa: o chip deixa de valer.
    const f = {...get(), [campo]:valor, rapido: ''};
    if (f.de && f.ate && f.de > f.ate) { toast('A data inicial precisa ser anterior ou igual à final.', 'error'); onChange(); return; }
    STATE[key] = f; onChange();
  };
  box.querySelector('.pf-de').onchange = e => mudar('de',e.target.value);
  box.querySelector('.pf-ate').onchange = e => mudar('ate',e.target.value);
  $$('[data-pq]', box).forEach(b => b.onclick = () => { STATE[key] = {...OPERACAO.periodoRapido(b.dataset.pq,hojeISO(),key === '_fProg'), rapido: b.dataset.pq}; onChange(); });
}
function dentroPeriodo(dataISO, key) {
  const f = periodoVivo(key);
  if (!f || (!f.de && !f.ate)) return true;
  if (!dataISO) return false;
  const d = diaLocalISO(dataISO);
  if (f.de && d < f.de) return false;
  if (f.ate && d > f.ate) return false;
  return true;
}

// Parse local de YYYY-MM-DD (evita o bug de fuso "volta 1 dia")
function parseLocalDate(str) {
  if (!str) return null;
  const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0);
}

function ymdLocal(d) {
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

// Dia local (YYYY-MM-DD) de um timestamp ISO completo. nowISO() grava em UTC:
// sem esta conversão, eventos entre 21h e 23h59 (UTC-3) caem no "dia seguinte".
function diaLocalISO(iso) {
  if (!iso) return '';
  const s = String(iso);
  return s.includes('T') ? ymdLocal(new Date(s)) : s.slice(0, 10);
}
function mesLocalISO(iso) { return diaLocalISO(iso).slice(0, 7); }

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

// "29/06/26" (curto, para tags compactas no card)
function fmtDataBR(iso) {
  if (!iso) return '';
  const d = parseLocalDate(diaLocalISO(iso));
  if (!d) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

// "Seg 29/06 · Tarde (14:00)"
function fmtInstalacao(inst) {
  if (!inst || !inst.data) return 'Sem data';
  const d = parseLocalDate(inst.data);
  if (!d) return 'Sem data';
  const diaSem = DIAS_SEMANA[d.getDay()];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  let txt = `${diaSem} ${dd}/${mm}`;
  if (inst.periodo) {
    txt += ` · ${inst.periodo}`;
    if (inst.periodo === 'Horário' && inst.hora) txt += ` (${inst.hora})`;
  }
  if (inst.duracaoDias && inst.duracaoDias > 1) txt += ` · ${inst.duracaoDias} dias`;
  return txt;
}

function brMoney(n) {
  const v = Number(n) || 0;
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Máscara de telefone BR: (00) 00000-0000 (celular) ou (00) 0000-0000 (fixo).
// Mantém só os dígitos e formata progressivamente conforme digita.
function maskTel(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('55') && d.length > 11) d = d.slice(2); // remove DDI se colado
  d = d.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// Converte número BR "1.234,56" → 1234.56
function parseBRNumber(str) {
  if (typeof str === 'number') return str;
  if (!str) return 0;
  let s = String(str).replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

/* O AVISO VAI PARA A CAMADA DE CIMA. Com um <dialog> aberto (volta do carro,
   performance, foto grande) o toast ficava embaixo do ::backdrop, e o motivo
   de uma recusa aparecia escurecido e atrás da janela. O contêiner muda para
   dentro do diálogo aberto e volta ao body quando não há nenhum. Diálogo que é
   removido leva o contêiner junto: aí ele nasce de novo. */
function toastContainer() {
  let c = document.getElementById('toast-container');
  if (!c) { c = document.createElement('div'); c.id = 'toast-container'; }
  const abertos = document.querySelectorAll('dialog[open]');
  const alvo = abertos.length ? abertos[abertos.length - 1] : document.body;
  if (c.parentNode !== alvo) alvo.appendChild(c);
  return c;
}
function toast(msg, type = '', opt = {}) {
  const c = toastContainer();
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  c.appendChild(el);
  // Erro fica o tempo de ler (a lista do "Falta:" e a recusa do servidor são
  // longas; 3 s não dava) e sai com um toque. O aviso comum também cresce com
  // o texto (revisão da F24): 125 letras em 3 s não se leem.
  const ms = type === 'error' ? Math.max(6000, String(msg).length * 60) : Math.max(3000, String(msg).length * 60);
  // O esmaecer do CSS (2,7 s) acompanha o tempo do texto: sem isso o aviso longo sumia da vista antes da hora.
  if (type !== 'error' && el.style) el.style.animationDelay = '0s, ' + Math.max(0, ms - 300) / 1000 + 's';
  el.onclick = () => el.remove();
  // O aviso que fica (revisão da F23): a divisão que não gravou com a ficha em outra etapa só sai com um toque.
  if (!(opt && opt.fica)) setTimeout(() => el.remove(), ms);
}

/* Toast com DESFAZER: ação de um toque no card precisa de volta de um toque.
   O TEMPO DE DECIDIR (revisão da F24): 6 s fixos não davam para ler, mirar e
   tocar, e o teclado não chegava (34 Tabs até o botão). Agora:
   - fica 10 s, mais com texto longo (70 ms por letra);
   - o mouse em cima ou o foco dentro dele seguram o tempo, que volta a
     correr quando saem;
   - Ctrl+Z (Cmd+Z no Mac), fora de campo de texto, aciona o Desfazer do
     aviso mais recente que ainda está na tela (desfazerPeloTeclado);
   - um aviso por O.S. e ação (`opt.chave`): o novo da mesma O.S. e ação tira
     o anterior da tela.
   Devolve { vivo(), tirar() }: quem junta duas ações num Desfazer só (as
   tiradas seguidas da equipe) sabe se o anterior ainda vale. */
const _avisosDesfazer = [];
const TEMPO_DESFAZER_MS = 10000;
function toastDesfazer(msg, desfazer, opt = {}) {
  const chave = opt && opt.chave ? String(opt.chave) : '';
  if (chave) _avisosDesfazer.filter(a => a.chave === chave).forEach(a => a.tirar());
  const c = toastContainer();
  const el = document.createElement('div');
  el.className = 'toast success toast-acao';
  el.setAttribute('role', 'status');
  const t = document.createElement('span'); t.textContent = msg;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Desfazer';
  b.title = 'Desfazer (Ctrl+Z)';
  b.setAttribute('aria-keyshortcuts', 'Control+Z Meta+Z');
  const reg = { chave, vivo: true, feito: false };
  let timer = null, inicio = 0, mouse = false, foco = false;
  let resta = Math.max(TEMPO_DESFAZER_MS, String(msg).length * 70);
  reg.tirar = () => {
    if (!reg.vivo) return;
    reg.vivo = false;
    if (timer) clearTimeout(timer);
    timer = null;
    el.remove();
    const i = _avisosDesfazer.indexOf(reg);
    if (i >= 0) _avisosDesfazer.splice(i, 1);
  };
  reg.acionar = () => { if (reg.feito || !reg.vivo) return false; reg.feito = true; reg.tirar(); desfazer(); return true; };
  const correr = () => { if (timer || !reg.vivo || mouse || foco) return; inicio = Date.now(); timer = setTimeout(reg.tirar, resta); };
  const pausar = () => { if (!timer) return; clearTimeout(timer); timer = null; resta = Math.max(2000, resta - (Date.now() - inicio)); };
  b.onclick = () => { reg.acionar(); };
  if (typeof el.addEventListener === 'function') {
    el.addEventListener('mouseenter', () => { mouse = true; pausar(); });
    el.addEventListener('mouseleave', () => { mouse = false; correr(); });
    el.addEventListener('focusin', () => { foco = true; pausar(); });
    el.addEventListener('focusout', ev => {
      if (ev && ev.relatedTarget && typeof el.contains === 'function' && el.contains(ev.relatedTarget)) return;
      foco = false; correr();
    });
  }
  el.append(t, b);
  c.appendChild(el);
  _avisosDesfazer.push(reg);
  correr();
  return { vivo: () => reg.vivo && !reg.feito, tirar: reg.tirar };
}
// Ctrl+Z (Cmd+Z) fora de campo de texto: o Desfazer do aviso mais recente. No campo, o Ctrl+Z é do campo.
function desfazerPeloTeclado(ev) {
  if (!ev || ev.defaultPrevented || ev.altKey || ev.shiftKey || !(ev.ctrlKey || ev.metaKey)) return false;
  if (String(ev.key || '').toLowerCase() !== 'z' && ev.code !== 'KeyZ') return false;
  if (typeof campoDeTexto === 'function' && campoDeTexto(ev.target)) return false;
  const reg = _avisosDesfazer.slice().reverse().find(a => a.vivo && !a.feito);
  if (!reg) return false;
  if (typeof ev.preventDefault === 'function') ev.preventDefault();
  return reg.acionar();
}

/* Retrabalho pendente com a O.S. filha, a mesma régua da aba Retrabalho. O
   mapa de filhas é montado uma vez por pintura (renderActiveTab o zera). */
let _filhasRetrab = null;
function filhasRetrabDe(os) {
  if (!_filhasRetrab) _filhasRetrab = OPERACAO.filhasDeRetrabalho(STORE.getAllOS());
  return _filhasRetrab.get(String((os && os.numero) || '').trim()) || [];
}
function retrabPendente(os) { return OPERACAO.retrabalhoPendente(os, filhasRetrabDe(os)); }

/* ══════════════════════════════════════════════════════════════════════════
   STATUS DERIVADO
   ══════════════════════════════════════════════════════════════════════════ */
// Tipo do pedido: 'interno' (fluxo curto: PCP + Itens) ou 'externo' (completo).
// O.S antigas/importadas sem o campo são tratadas como 'externo'.
function osTipo(os) { return (os && os.tipo === 'interno') ? 'interno' : 'externo'; }
function isInterno(os) { return osTipo(os) === 'interno'; }

function calcStatus(os) {
  return OPERACAO.status(os);
}
// Os estados finais do funil (item 19, onda operação): fora de "Em aberto", das etapas e do "nesta etapa".
const STATUS_FINAIS_FUNIL = ['finalizada', 'cancelada'];

const STATUS_LABEL = {
  aguardando_producao: 'Aguardando produção',
  apto:                'Apto',
  agendada:            'Agendada',
  confirmada:          'Confirmada',
  em_andamento:        'Em andamento',
  finalizada:          'Finalizada',
  // Estado final (item 19, onda operação): a O.S. cancelada sai do funil.
  cancelada:           'Cancelada'
};

/* ── Etapas do processo (stepper / régua do funil) ───────────────────────── */
// Rótulo curto + ícone de cada etapa, na ordem do funil.
const STEP_DEFS = {
  aguardando_producao: { curto: 'Produção',  icon: '🏭' },
  apto:                { curto: 'Apto',       icon: '✅' },
  agendada:            { curto: 'Agenda',     icon: '📅' },
  confirmada:          { curto: 'Confirmado', icon: '📞' },
  em_andamento:        { curto: 'Em rota',    icon: '🚚' },
  finalizada:          { curto: 'Final',      icon: '🏁' },
  // Estado final fora da régua (item 19, onda operação): não é etapa do funil.
  cancelada:           { curto: 'Cancelada',  icon: '⛔' }
};
const ETAPAS_EXT = ['aguardando_producao', 'apto', 'agendada', 'confirmada', 'em_andamento', 'finalizada'];
const ETAPAS_INT = ['aguardando_producao', 'apto', 'finalizada'];
function etapasDe(os) { return isInterno(os) ? ETAPAS_INT : ETAPAS_EXT; }

// Cliente retira fala outra língua: "Apto" vira "Pronto p/ retirada" e
// "Finalizada" vira "Retirado". Só afeta exibição — o status interno é o mesmo.
const STATUS_LABEL_INT = {
  aguardando_producao: 'Aguardando produção',
  apto:                '🛍 Pronto p/ retirada',
  finalizada:          'Retirado'
};
const STEP_DEFS_INT = {
  aguardando_producao: { curto: 'Produção', icon: '🏭' },
  apto:                { curto: 'Pronto',   icon: '🛍' },
  finalizada:          { curto: 'Retirado', icon: '📦' }
};
function statusLabelDe(os, st) {
  if (st === 'finalizada' && OPERACAO.encerradaERP(os)) return 'Encerrada no ERP';
  // Confirmada em outro dia: o selo dizia "Confirmada" e o próximo passo, "Falta
  // confirmar" -- as duas coisas eram verdade e a tela parecia se contradizer.
  if (st === 'confirmada' && !os.horaSaida && !OPERACAO.confirmadaHoje(os)) return 'Confirmada · reconfirmar no dia';
  if (isInterno(os) && STATUS_LABEL_INT[st]) return STATUS_LABEL_INT[st];
  return STATUS_LABEL[st] || st;
}

// Régua visual das etapas. compact = só bolinhas (usado no card).
function stepperHTML(os, compact) {
  const seq = etapasDe(os);
  const atual = calcStatus(os);
  const idx = seq.indexOf(atual);
  const hist = Array.isArray(os.historico) ? os.historico : [];
  const interno = isInterno(os);
  /* BAIXA DO ERP NÃO É PROVA DE EXECUÇÃO. Quando o ERP encerrou a O.S., cada
     etapa mostra o que foi REGISTRADO no PCP, não o índice do status: marcar
     ✓ em "Em rota" numa O.S. em que ninguém registrou saída afirmava uma
     execução que o PCP não viu (auditoria de 23/09/2026). */
  const erp = OPERACAO.encerradaERP(os);
  const fato = {
    aguardando_producao: true,
    apto: !!os.liberadoPCP,
    agendada: OPERACAO.agendaCompleta(os),
    confirmada: os.confirmacao === 'Confirmado',
    em_andamento: !!(os.horaSaida || os.saidaEm),
    finalizada: true,
  };
  const passos = seq.map((s, i) => {
    let cls = i < idx ? 'done' : (i === idx ? 'cur' : 'todo');
    if (erp && s !== 'finalizada') cls = fato[s] ? 'done' : 'todo nao-registrada';
    // Cancelada (item 19): a régua mostra o que foi registrado; a etapa final não é alcançada.
    if (atual === 'cancelada') cls = s !== 'finalizada' && fato[s] ? 'done' : 'todo';
    const d = (interno && STEP_DEFS_INT[s]) || STEP_DEFS[s];
    const h = hist.find(x => x.etapa === s);
    const quando = h && h.em ? ` · ${new Date(h.em).toLocaleDateString('pt-BR')}${h.por ? ' · ' + h.por : ''}` : '';
    const titulo = erp && s !== 'finalizada' && !fato[s] ? statusLabelDe(os, s) + ': não registrada no PCP (a O.S. foi encerrada pelo ERP)' : statusLabelDe(os, s) + quando;
    return `<span class="step ${cls}" title="${esc(titulo)}">
      <span class="step-dot">${cls === 'done' ? '✓' : d.icon}</span>
      ${compact ? '' : `<span class="step-lbl">${esc(d.curto)}</span>`}
    </span>`;
  }).join('<span class="step-sep"></span>');
  return `<div class="stepper ${compact ? 'stepper-compact' : ''}">${passos}</div>`;
}

// Próximo passo do processo: o que falta para avançar a etapa atual.
// Reaproveitado pelo "próximo passo" do card (B) e pelo CTA dinâmico (C).
function proximoPasso(os) {
  const st = calcStatus(os);
  if (st === 'finalizada') return null;
  // Cancelada (F16): não há próximo passo; a ficha oferece Desfazer cancelamento.
  if (canceladaNaTela(os)) return null;
  if (isInterno(os)) {
    if (!os.liberadoPCP)            return { label: 'PCP precisa liberar', cta: '✓ Liberar PCP', acao: 'pcp' };
    if (!(os.itens || []).length)  return { label: 'Adicionar itens',      cta: '+ Itens',       acao: 'itens' };
    return { label: 'Aguardando o cliente retirar', cta: '📦 Cliente retirou', acao: 'finalizar' };
  }
  const inst = os.instalacao || {};
  if (!os.liberadoPCP)                                              return { label: 'PCP precisa liberar',     cta: '✓ Liberar PCP', acao: 'pcp' };
  if (OPERACAO.paradoNoCliente(os))                              return { label: 'Parado: o cliente ainda não liberou a instalação', cta: '▶ Cliente liberou', acao: 'liberou' };
  if (!OPERACAO.agendaCompleta(os))                                return { label: 'Completar programação', cta: '📅 Agendar', acao: 'agenda' };
  if (os.confirmacao !== 'Confirmado' || (!os.horaSaida && !OPERACAO.confirmadaHoje(os))) return { label: 'Falta confirmar cliente', cta: '📞 Confirmar',  acao: 'confirmar' };
  if (!os.carroLiberado && !os.horaSaida)                          return OPERACAO.semCarro(os)
    ? { label: 'Liberar a saída (instalação interna, sem carro)', cta: '🏠 Liberar saída', acao: 'saida' }
    : { label: 'Liberar carro / saída',   cta: '🚗 Liberar saída', acao: 'saida' };
  if (!os.horaSaida) return {label:'Registrar a saída da equipe',cta:'🚗 Registrar saída',acao:'saida'};
  const faltas = validarFinalizacao(os);
  if (faltas.length) return { label: 'Conferir execução: ' + faltas.length + ' pendências para concluir', cta: '🔧 Conferir execução', acao: 'exec' };
  return { label: 'Pronto p/ finalizar', cta: '🏁 Finalizar', acao: 'finalizar' };
}

// Registra a entrada em cada etapa (histórico de transições) para medir o
// lead time por etapa. Só grava quando a etapa muda de fato.
function registrarEtapa(os) {
  if (!os) return;
  const st = calcStatus(os);
  if (!Array.isArray(os.historico)) os.historico = [];
  const ultimo = os.historico[os.historico.length - 1];
  if (!ultimo || ultimo.etapa !== st) {
    /* Etapa "finalizada" é de quem finalizou e de quando: salvar a ficha de uma
       O.S. que o ERP ou o espelho finalizou (a conferência da volta, por
       exemplo) não pode registrar a gestão finalizando hoje. */
    const fin = st === 'finalizada' && os.finalizadaEm;
    os.historico.push({ etapa: st, em: fin ? os.finalizadaEm : nowISO(), por: fin ? (os.finalizadoPor || '') : ((STATE.user && STATE.user.nome) || '') });
  }
}

// ── Datas / prazos (PCP) ─────────────────────────────────────────────────────
// Data de hoje em YYYY-MM-DD no fuso LOCAL (toISOString convertia pra UTC e
// quebrava perto da meia-noite). Espelha o hojeISO() usado em outros lugares.
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Diferença em dias (bISO − aISO). null se faltar alguma data.
// Aceita tanto YYYY-MM-DD quanto ISO completo (normaliza para o dia LOCAL).
function diasEntre(aISO, bISO) {
  if (!aISO || !bISO) return null;
  aISO = diaLocalISO(aISO); bISO = diaLocalISO(bISO);
  const a = new Date(aISO + 'T00:00:00'), b = new Date(bISO + 'T00:00:00');
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}
function diasDesde(aISO) { return diasEntre(aISO, todayISO()); }   // quanto já passou
// Data de entrega da O.S: a agendada (instalação) tem prioridade; senão a previsão importada.
function dataEntregaOS(os) { return OPERACAO.prazo(os); }

// Atrasada: agendada para data passada e ainda não finalizada.
function estaAtrasada(os) {
  return OPERACAO.atrasada(os);
}

// Camada de cor semântica vermelha (alerta) sobre o status normal:
// vermelho = retrabalho ou atrasada. Devolve classe extra (ou vazio).
function alertaOS(os) {
  if (!os || os.finalizadaEm || canceladaNaTela(os)) return '';
  if (os.retrabalho) return 'alerta-retrab';
  if (estaAtrasada(os)) return 'alerta-atraso';
  return '';
}

// Gradiente de urgência pelo prazo de entrega. Quanto mais perto/passou,
// mais o card "esquenta": branco → creme → amarelo → laranja → vermelho.
// Retorna '' (sem cor) quando finalizada ou sem data de entrega.
function urgenciaOS(os) {
  if (!os || os.finalizadaEm || canceladaNaTela(os)) return '';
  const entrega = dataEntregaOS(os);
  if (!entrega) return '';
  const d = diasEntre(todayISO(), entrega);
  if (d == null) return '';
  if (d >= 8)  return '';            // tranquilo
  if (d >= 6)  return 'urg-1';       // bem leve
  if (d >= 4)  return 'urg-2';       // creme
  if (d >= 2)  return 'urg-3';       // amarelo
  if (d >= 0)  return 'urg-4';       // laranja
  if (d >= -3) return 'urg-5';       // vermelho claro
  return 'urg-6';                    // vermelho forte
}

// Conclusão de cada bloco do modal (para colorir de verde quando completo)
function blocosCompletos(os) {
  const inst = os.instalacao || {};
  const itens = os.itens || [];
  const pcp   = !!(os.numero && os.cliente && os.responsavelPCP && os.liberadoPCP);
  const itensOk = itens.length >= 1 && itens.every(i => i.pronto);
  if (isInterno(os)) {
    return { pcp, itens: itensOk };
  }
  return {
    pcp,
    itens:  itensOk,
    agenda: OPERACAO.agendaCompleta(os) && os.confirmacao === 'Confirmado',
    exec:   !!(os.finalizadaEm || (os.instalacaoOK && os.conferidoPor && (os.fotosCheckinIds || []).length))
  };
}

// % de preenchimento da ficha da O.S
function fichaPercent(os) {
  const inst = os.instalacao || {};
  let checks;
  if (isInterno(os)) {
    // Pedido interno só tem PCP & Cliente + Serviços & Itens
    checks = [
      os.numero, os.cliente, os.contato, os.whatsapp, os.endereco,
      os.servico, os.responsavelPCP, os.dataEntrada, os.liberadoPCP,
      (os.itens || []).length
    ];
  } else {
    checks = [
      os.numero, os.cliente, os.contato, os.whatsapp, os.endereco,
      os.servico, os.responsavelPCP, os.dataEntrada, os.liberadoPCP,
      (os.itens || []).length, os.acesso, os.fixacao, (os.ferramentas || []).length,
      inst.data, inst.periodo, (os.equipe || []).length, os.veiculo,
      os.confirmacao === 'Confirmado', (os.embarqueConferidoPor || os.produtosConferidosPor),
      os.kmSaida, os.kmRetorno,
      os.instalacaoOK, os.conferidoPor, (os.fotosCheckinIds || []).length
    ];
  }
  const done = checks.filter(Boolean).length;
  return Math.round(done / checks.length * 100);
}

// Lista combinada de pessoas (instaladores + responsáveis + gerentes) para <select>
function peopleList(cfg) {
  const c = cfg || STORE.getCFG();
  const set = [];
  [].concat(c.gerentes_montagem || [], c.responsaveis || [], c.instaladores || [])
    .forEach(p => { if (p && !set.includes(p)) set.push(p); });
  return set;
}
function peopleOptions(cfg, selected) {
  const list = peopleList(cfg);
  let html = list.map(p => `<option ${selected === p ? 'selected' : ''}>${esc(p)}</option>`).join('');
  if (selected && !list.includes(selected)) html += `<option selected>${esc(selected)}</option>`;
  return html;
}

/* ══════════════════════════════════════════════════════════════════════════
   ESTADO GLOBAL
   ══════════════════════════════════════════════════════════════════════════ */
const STATE = {
  user: null,           // {nome, papel}
  activeTab: 'pcp',     // login abre direto no PCP
  calRef: new Date(),   // mês de referência do calendário
  calView: 'cal',       // 'cal' | 'lista'
  modalOSId: null,
  painelModo: 'dia',
  filtroBusca: '',
  pcpVista: ''          // '' = ativos | 'parado' | 'retrabalho' | 'arquivados'
};

/* ══════════════════════════════════════════════════════════════════════════
   LOGIN
   ══════════════════════════════════════════════════════════════════════════ */
function initLogin() {
  const campo = $('#login-user');
  // O último usuário fica lembrado no aparelho — a senha, nunca.
  const lembrado = localStorage.getItem('impresilk_inst_lembrado') || '';
  if (lembrado) campo.value = lembrado;

  // Logo no card de login
  const logoEl = $('#login-logo');
  if (logoEl && typeof LOGO_IMPRESILK !== 'undefined') logoEl.src = LOGO_IMPRESILK;

  $('#login-btn').onclick = doLogin;
  $('#login-pass').onkeydown = e => { if (e.key === 'Enter') doLogin(); };
  const btEsq = $('#login-esqueci');
  if (btEsq) btEsq.onclick = telaEsqueciSenha;

  wireLoginChooser();

  // Auto-login: só entra com sessão SE houver crachá guardado (a reforma de
  // 05/08 passou a exigir crachá para os dados). Sessão salva antes da reforma,
  // ou com crachá vencido, não pode entrar num app que só descartaria edições.
  let saved = STORE.getUser();
  const temCracha = typeof AUTH !== 'undefined' && AUTH.temCracha();
  // Crachá SEM usuário salvo é o caso da ENTRADA ÚNICA: quem entra pelo Painel
  // recebe aqui o crachá do PCP (mesmo endereço, mesmo localStorage), mas o
  // Painel não grava o `usuario` — ele não conhece o formato interno de cada
  // app. Sem este ramo, a pessoa chegava com crachá válido no bolso, via a tela
  // de senha assim mesmo, e digitava a senha da CENTRAL numa conta que só
  // existe aqui — recebendo "usuário ou senha incorretos" sem ter errado nada.
  // O dono sai do próprio crachá; se ele estiver vencido, dono() devolve null e
  // a tela de login aparece, como deve.
  /* CRACHÁ DE "TOQUE NO NOME" NÃO ABRE A GESTÃO. Ele nasce de um nome da lista,
     sem senha, e o servidor só aceita dele a execução (CAMPOS_MONTAGEM): aqui,
     liberar, programar, confirmar e finalizar respondiam "ok" e eram
     descartados calados (auditoria de 23/09/2026). O lugar dele é o espelho.
     Vale também com sessão salva: num tablet da gestão onde alguém tocou um
     nome no espelho, o crachá guardado passou a ser o dele. */
  const donoCracha = temCracha ? AUTH.dono() : null;
  if (crachaEhToque()) {
    STORE.setUser(null);
    avisoCrachaDeToque(donoCracha && donoCracha.nome);
    return;
  }
  /* Crachá de OUTRA pessoa que não a salva (tablet dividido, entrada pelo
     Painel com outra conta): vale o dono do crachá -- é ele que o servidor vê.
     Abrir com o nome salvo mostraria uma pessoa e gravaria como outra. */
  if (saved && donoCracha && saved.usuario && donoCracha.usuario !== saved.usuario) { STORE.setUser(null); saved = null; apagarRascunhosF24(); }
  const doCracha = (!saved && temCracha) ? AUTH.dono() : null;
  if (doCracha) {
    STATE.user = { nome: doCracha.nome, papel: doCracha.papel, usuario: doCracha.usuario };
    STORE.setUser(STATE.user);
    enterApp();
    AUTH.eu().then(r => {
      if (r === false) { AUTH.esquecer(); STORE.setUser(null); apagarRascunhosF24(); toast('Sua sessão expirou. Entre de novo.', 'error'); setTimeout(() => location.reload(), 1500); }
    }).catch(() => {});
  } else if (saved && temCracha) {
    STATE.user = saved; enterApp();
    // Em 2º plano confirma o crachá: se estiver morto, encerra a sessão.
    AUTH.eu().then(r => {
      if (r === false) { AUTH.esquecer(); STORE.setUser(null); apagarRascunhosF24(); toast('Sua sessão expirou. Entre de novo.', 'error'); setTimeout(() => location.reload(), 1500); }
    }).catch(() => {});
  } else if (saved) {
    // Sessão órfã (sem crachá): limpa e mostra o login em vez de um app morto.
    STORE.setUser(null);
  }
}

/* O CRACHÁ DESTE APARELHO É DE TOQUE NO NOME? O crachá novo diz
   (montagemIndividual); o de antes de 19/09 não diz, e aí vale a marca que o
   servidor deixou (a lista devolve soExecucao) -- guardada pelo fim do próprio
   crachá, para não valer para o próximo. */
const K_CRACHA_TOQUE = 'impresilk_pcp_cracha_toque';
function crachaEhToque() {
  if (typeof AUTH === 'undefined' || !AUTH.temCracha()) return false;
  const d = AUTH.dono();
  if (d && d.papel === 'montagem' && d.montagemIndividual) return true;
  let marca = ''; try { marca = localStorage.getItem(K_CRACHA_TOQUE) || ''; } catch {}
  return !!marca && marca === String(AUTH.cracha() || '').slice(-24);
}
function marcarCrachaDeToque() {
  try { localStorage.setItem(K_CRACHA_TOQUE, String(AUTH.cracha() || '').slice(-24)); } catch {}
}
function avisoCrachaDeToque(nome) {
  const box = $('#login-choose');
  if (!box || $('#login-aviso-toque')) return;
  const p = document.createElement('p');
  p.id = 'login-aviso-toque';
  p.className = 'login-aviso';
  p.setAttribute('role', 'status');
  const b = document.createElement('b'); b.textContent = nome || 'um instalador';
  const a = document.createElement('a'); a.href = 'equipe.html'; a.className = 'btn-primary w-100'; a.textContent = 'Abrir o espelho de ' + (nome || 'quem entrou');
  p.append('Este aparelho está com a entrada de ', b, ' pelo nome, que só registra a execução da instalação. Para usar a gestão, entre com usuário e senha.');
  box.prepend(a);
  box.prepend(p);
}

// Google em destaque; a senha fica recolhida. Montagem continua sem senha.
function definirSenhaAberta(aberta, opts) {
  const form = $('#login-gestao');
  const bt = $('#login-abrir-senha');
  if (form) {
    if (aberta) form.classList.remove('hidden');
    else form.classList.add('hidden');
  }
  if (bt) bt.setAttribute('aria-expanded', aberta ? 'true' : 'false');
  if (aberta && opts && opts.focar) {
    const u = $('#login-user');
    if (u && u.focus) u.focus();
  }
}

function wireLoginChooser() {
  const portas = $('#login-portas');
  const montagem = $('#login-montagem');
  const mostrarMontagem = sim => {
    if (portas) { if (sim) portas.classList.add('hidden'); else portas.classList.remove('hidden'); }
    if (montagem) { if (sim) montagem.classList.remove('hidden'); else montagem.classList.add('hidden'); }
  };
  const btMont = $('#choose-montagem');
  if (btMont) btMont.onclick = () => { mostrarMontagem(true); renderMontagemNomes(); };
  $$('[data-login-voltar]').forEach(b => { b.onclick = () => mostrarMontagem(false); });
  const abrir = $('#login-abrir-senha');
  if (abrir && abrir.dataset.ligado !== '1') {
    abrir.dataset.ligado = '1';
    abrir.onclick = () => {
      const form = $('#login-gestao');
      definirSenhaAberta(!!(form && form.classList.contains('hidden')), { focar: true });
    };
  }
}

// Mostra todos os funcionários cadastrados como botões; clicar abre o espelho.
function renderMontagemNomes() {
  const box = $('#montagem-nomes');
  const pintar = lista => {
    if (!lista.length) {
      box.innerHTML = '<p class="text-muted">Nenhum instalador cadastrado. Peça à gestão para cadastrar em ⚙️ Configurações.</p>';
      return;
    }
    box.innerHTML = lista.map(n =>
      `<button class="montagem-nome" data-nome="${esc(n)}">${esc(n)}</button>`
    ).join('');
    $$('[data-nome]', box).forEach(b => b.onclick = () => {
      STORE.setInstalador(b.dataset.nome);
      location.href = 'equipe.html';
    });
  };
  pintar(STORE.getCFG().instaladores || []);
  // Atualiza a lista com o que estiver no servidor
  STORE.pullCFG().then(() => pintar(STORE.getCFG().instaladores || [])).catch(() => {});
}

let _entrando = false;
async function doLogin() {
  if (_entrando) return;                       // Enter duas vezes na rede lenta
  const usuario = $('#login-user').value.trim();
  const pass = $('#login-pass').value;
  const err = $('#login-error');
  const mostrarErro = txt => { err.textContent = txt; err.classList.remove('hidden'); };
  if (!usuario || !pass) { mostrarErro('Preencha usuário e senha.'); return; }

  /* Entrar na gestão por cima de um crachá de TOQUE: o cache é só o da equipe
     do instalador (o servidor filtra) e a fila é o trabalho dele. Com fila,
     primeiro o espelho envia; sem fila, o cache sai depois do login. */
  const eraToque = crachaEhToque();
  if (eraToque && STORE.getQueue().length) { mostrarErro('Este aparelho tem trabalho do espelho ainda não enviado. Abra o espelho e espere enviar antes de entrar na gestão.'); return; }
  _entrando = true;
  const bt = $('#login-btn'); const rot = bt.textContent;
  bt.disabled = true; bt.textContent = 'Entrando…';
  let r;
  try {
    // A conferência acontece no servidor. A senha não mora mais no pacote de
    // configuração que todo aparelho baixa — era assim que ela vazava.
    r = await AUTH.login(usuario, pass);
  } catch (e) {
    _entrando = false; bt.disabled = false; bt.textContent = rot;
    if (e.status === 401) {
      // A recusa é a mesma para usuário inexistente e senha errada (o servidor
      // não conta quais contas existem). Como o tropeço comum é digitar o nome
      // completo, a dica do usuário vem junto — senão a pessoa fica tentando
      // variações da senha para um usuário que nunca vai existir.
      mostrarErro((e.erro || 'Usuário ou senha incorretos.') +
        ' Confira o usuário: em geral é só o primeiro nome, minúsculo e sem acento.');
      return;
    }
    // Com status, o servidor respondeu: a trava por tentativas (429) e o acesso
    // desativado (403) trazem a própria explicação. Culpar a internet mandava a
    // pessoa mexer no Wi-Fi com a porta trancada por 15 minutos.
    if (e.status) { mostrarErro(e.erro || ('O servidor recusou a entrada (' + e.status + ').')); return; }
    mostrarErro('Não consegui falar com o servidor. Entrar precisa de internet; depois disso o app trabalha offline.');
    return;
  }
  _entrando = false; bt.disabled = false; bt.textContent = rot;
  err.classList.add('hidden');
  localStorage.setItem('impresilk_inst_lembrado', r.usuario);
  if (eraToque) { STORE.limparCache(); }
  try { localStorage.removeItem(K_CRACHA_TOQUE); } catch {}
  STATE.user = { nome: r.nome || r.usuario, papel: r.papel, usuario: r.usuario, trocarSenha: !!r.trocarSenha };
  STORE.setUser(STATE.user);
  enterApp();
  // Senha criada por outra pessoa: trocar é a primeira coisa.
  if (r.trocarSenha) setTimeout(() => telaTrocarSenha(true), 60);
}

// Trocar a própria senha, num painel próprio — este app não tem helper de
// modal genérico, e depender do de O.S. só para isto seria acoplamento à toa.
// "Esqueci minha senha" — não é um botão que reseta nada, e é de propósito.
//
// Ninguém aqui tem e-mail corporativo, então o "link de redefinição por e-mail"
// que todo site tem não existe para nós: quem redefine é uma pessoa, na Central
// de Acessos. O que faltava era a tela DIZER isso — sem ela, quem não conseguia
// entrar ficava tentando senha até desistir e ligar para alguém.
//
// O primeiro passo é o do usuário porque foi assim que o dono da casa ficou de
// fora: digitou o nome completo, e o usuário do PCP é curto. O servidor responde
// "usuário ou senha incorretos" nos dois casos (não conta quais contas existem,
// o que é o certo), então a pista tem de estar aqui.
function telaEsqueciSenha() {
  const fundo = document.createElement('div');
  fundo.className = 'login-wrap';
  fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);padding:16px';
  fundo.innerHTML =
    '<div class="login-card">' +
      '<h2>Esqueci minha senha</h2>' +
      '<ol class="ajuda-passos">' +
        '<li><strong>1. Confira o usuário antes da senha.</strong>' +
          'Ele costuma ser só o <em>primeiro nome</em>, em minúsculas e sem acento, não o nome ' +
          'completo. Se o navegador preencheu sozinho, apague e escreva à mão.' +
          '<div class="ajuda-obs">O aviso é o mesmo para usuário errado e senha errada, então ' +
          'vale descartar esta parte primeiro.</div></li>' +
        '<li><strong>2. Peça a redefinição a quem administra.</strong>' +
          'Em um minuto, na Central de Acessos (Painel → Acessos), a gestão define uma senha ' +
          'temporária e te passa. Ao entrar com ela, o app pede para você criar a sua.' +
          '<div class="ajuda-obs">Se quem administra é você, é nessa mesma tela.</div></li>' +
        '<li><strong>3. Vai instalar? Você não precisa de senha.</strong>' +
          'Volte e escolha <em>Montagem</em>: é só tocar no seu nome.</li>' +
      '</ol>' +
      '<button class="btn-primary w-100 mt-12" id="esq-ok">Entendi</button>' +
    '</div>';
  document.body.appendChild(fundo);
  const fechar = () => fundo.remove();
  fundo.querySelector('#esq-ok').onclick = fechar;
  fundo.onclick = e => { if (e.target === fundo) fechar(); };
}

function telaTrocarSenha(obrigado) {
  const fundo = document.createElement('div');
  fundo.className = 'login-wrap';
  fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)';
  fundo.innerHTML =
    '<div class="login-card">' +
      '<h2>' + (obrigado ? 'Crie a sua senha' : 'Trocar a senha') + '</h2>' +
      (obrigado ? '<p class="subtitle">A senha atual foi criada por outra pessoa.</p>' : '') +
      (obrigado ? '' : '<div class="field"><label>Senha atual</label><input type="password" id="ts-atual" autocomplete="current-password"></div>') +
      '<div class="field mt-12"><label>Senha nova (mínimo 6)</label><input type="password" id="ts-nova" autocomplete="new-password"></div>' +
      '<div class="field mt-12"><label>Repita a senha nova</label><input type="password" id="ts-rep" autocomplete="new-password"></div>' +
      '<div id="ts-erro" class="login-error hidden"></div>' +
      '<button class="btn-primary w-100 mt-12" id="ts-ok">Salvar</button>' +
      (obrigado ? '' : '<button class="login-voltar" id="ts-cancelar">← Voltar</button>') +
    '</div>';
  document.body.appendChild(fundo);
  const erro = txt => { const e = fundo.querySelector('#ts-erro'); e.textContent = txt; e.classList.remove('hidden'); };
  const cancelar = fundo.querySelector('#ts-cancelar');
  if (cancelar) cancelar.onclick = () => fundo.remove();
  fundo.querySelector('#ts-ok').onclick = async () => {
    const nova = fundo.querySelector('#ts-nova').value || '';
    if (nova.length < 6) { erro('A senha nova precisa de ao menos 6 caracteres.'); return; }
    if (nova !== (fundo.querySelector('#ts-rep').value || '')) { erro('As duas senhas novas não são iguais.'); return; }
    const bt = fundo.querySelector('#ts-ok'); bt.disabled = true; bt.textContent = 'Salvando…';
    try {
      const atual = obrigado ? '' : (fundo.querySelector('#ts-atual').value || '');
      await AUTH.trocarMinhaSenha(atual, nova);
    } catch (e) {
      bt.disabled = false; bt.textContent = 'Salvar';
      erro(e.erro || 'Não consegui trocar a senha agora.');
      return;
    }
    STATE.user = Object.assign({}, STATE.user, { trocarSenha: false });
    STORE.setUser(STATE.user);
    fundo.remove();
    toast('Senha trocada', 'success');
  };
}



function enterApp() {
  $('#login-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#user-badge').textContent = STATE.user.nome;
  const logo = $('#topbar-logo');
  if (logo && typeof LOGO_IMPRESILK !== 'undefined') logo.src = LOGO_IMPRESILK;
  const navLogo = $('#nav-logo');
  if (navLogo && typeof LOGO_IMPRESILK !== 'undefined') navLogo.src = LOGO_IMPRESILK;
  pintarDataTopo();
  aplicarPermissoes();
  initTabs();
  initTopbar();
  if (typeof initCasa === 'function') initCasa();
  initSyncIndicator();
  initConflictDialog();
  initPicker();
  if (typeof iniciarFraseBar === 'function') iniciarFraseBar();

  // Pull inicial + CFG, depois render. A CFG pode trazer níveis de acesso
  // novos do servidor — reaplica as permissões quando ela chegar.
  STORE.pullCFG().then(() => { aplicarPermissoes(); refreshAposPull(); }).catch(() => {});

  // O cache das O.S vem do IndexedDB (desde 07/09/2026), e ler disco é
  // assíncrono: pintar antes de ele chegar mostraria a tela VAZIA por um
  // instante -- justamente o susto que estamos consertando. Então pinta uma
  // vez agora (com o que houver) e repinta assim que o cache estiver na mão.
  renderActiveTab();
  // Valor das O.S (Entregas/Performance): só para quem enxerga dinheiro.
  // UM RELOGIO SO (14/09/2026): o maestro do store substitui a rajada do boot
  // e o timer fixo de 30 s. Ele faz o pull INCREMENTAL, espaca a config, os
  // valores e o elenco, desacelera com a aba escondida e recua em erro.
  // Medido antes: 5 MB a cada 90 s por aparelho, com o app parado.
  const maestro = () => STORE.iniciarMaestro({ aoAtualizar: refreshAposPull, aoCfg: aplicarPermissoes, podeVerValores });
  STORE.pronto().then(() => { refreshAposPull(); maestro(); }).catch(maestro);
  if (window._pullTimer) { clearInterval(window._pullTimer); window._pullTimer = null; }

  // Vigia da importação Mubisys: checa agora e a cada 15 min (banner global).
  vigiarImportacao();
  if (window._saudeTimer) clearInterval(window._saudeTimer);
  window._saudeTimer = setInterval(vigiarImportacao, 15 * 60000);
}

// Re-render pós-pull. Se o usuário está digitando na busca do PCP, atualiza só
// a grade — reconstruir o painel destruía o <input>, derrubava o foco e fechava
// o teclado no celular a cada sync com mudança.
// A data do topo é repintada a cada sync: a aba fica aberta de um dia para o outro.
function pintarDataTopo() {
  const dataEl = $('#topbar-date');
  if (!dataEl) return;
  const d = new Date();
  dataEl.textContent = `${DIAS_SEMANA[d.getDay()]}, ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}
function refreshAposPull() {
  pintarDataTopo();
  const ae = document.activeElement;
  if (STATE.activeTab === 'pcp' && ae && ae.id === 'busca-pcp') { pcpRenderCards(); return; }
  // Finalizados tem busca em tempo real igual — atualiza só a lista.
  if (STATE.activeTab === 'finalizados' && ae && ae.id === 'busca-fin') { finRenderCards(); return; }
  atualizarFichaAberta();
  // Configurações, Performance, Entregas: quem está num campo não perde o
  // texto nem o foco; a repintura espera o dedo sair (repintarSeLivre).
  repintarSeLivre();
}

/* FICHA ABERTA ACOMPANHA O SERVIDOR. A cópia de trabalho é tirada ao abrir;
   com a ficha aberta enquanto o PCP liga para o cliente, a saída e as fotos
   da equipe não apareciam, e a primeira gravação batia em conflito. Sem
   edição pendente e sem dedo num campo da ficha, troca pela versão nova. */
function atualizarFichaAberta() {
  if (!STATE.modalOSId || !_modalDraft) return;
  const novo = STORE.getOS(STATE.modalOSId);
  /* O código do item que o servidor deu (E1) entra no rascunho mesmo com
     edição pendente: só o código que falta, nada mais muda. Sem ele a
     próxima gravação iria sem código, e o servidor casaria pelo número. */
  adotarUidsSeguro(_modalDraft, novo);
  if (_modalDirty || _saveDraftTimer) return;
  if (!novo || novo === _modalDraft || typeof novo.rev !== 'number' || novo.rev <= (Number(_modalDraft.rev) || 0)) return;
  const ae = document.activeElement;
  if (ae && ae.closest && ae.closest('#modal-os') && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName)) return;
  _modalDraft = JSON.parse(JSON.stringify(novo));
  _modalAgendaSalva = OPERACAO.agendaCompleta(novo);
  divisaoChegouNaFicha(_modalDraft);
  reRenderModalKeepOpen();
}

/* REPINTAR SÓ QUANDO NINGUÉM ESTÁ NUM CAMPO. A chegada de 'cfg', 'valores'
   e do pull repintava a aba inteira: o nome que o admin digitava em
   Configurações sumia, o select de Técnico fechava, a busca da Performance
   perdia o foco no tablet. É a mesma guarda que Entregas já usava, agora
   para todas as abas: tenta de novo quando a pessoa soltar o campo. */
let _repintarTimer = null;
function repintarSeLivre() {
  if (_repintarTimer) { clearTimeout(_repintarTimer); _repintarTimer = null; }
  const ae = document.activeElement;
  if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) && ae.closest && ae.closest('#panel-' + STATE.activeTab)) {
    _repintarTimer = setTimeout(repintarSeLivre, 1500);
    return;
  }
  renderActiveTab();
}

// ── Vigia da importação Mubisys (visível no app INTEIRO, não só em ⚙️) ──────
// Banner vermelho sob as abas quando a importação está com erro ou >2h parada.
/* A CHAVE NAO APARECE NO AVISO. O erro de rede do Deno cita a URL inteira, e a
   rota do Mubisys leva a chave publica no CAMINHO
   (https://api.mubisys.com/api/<CHAVE>/ordem-servico?...). Em 14/09/2026 o
   banner vermelho estampou a chave para qualquer pessoa que abrisse o PCP.

   A `pcp-mubisys` ja corta na hora de GRAVAR (ver semCredencial la). Este corte
   e aqui DE NOVO, na hora de mostrar, por dois motivos: o registro que ja esta
   gravado continua com a chave dentro -- e so seria reescrito quando uma
   importacao nova desse certo, ou seja, justamente quando o ERP voltasse; e
   porque a tela nao deve depender de quem escreveu ter feito a parte dele. */
function semCredencial(texto) {
  return String(texto ?? '')
    .replace(/(https?:\/\/[^/\s)]+\/api\/)[^/\s?)]+/gi, '$1<chave>')
    .replace(/([?&](?:apikey|api_key|token|access[-_]?token)=)[^&\s)]+/gi, '$1<oculto>');
}

function avaliarImportacao(s) {
  const ult = s && s.ultimaImportacao;
  // Ausência de heartbeat = importação NUNCA rodou (ou parou faz muito) — é o
  // caso-limite que o vigia existe para pegar, não sinal de saúde.
  if (!ult || !ult.em || !Number.isFinite(Date.parse(ult.em))) return { parada: true, motivo: 'nenhuma importação registrada; o robô horário pode estar desligado' };
  const horas = (Date.now() - new Date(ult.em).getTime()) / 3600000;
  if (ult.ok === false) {
    const bom = ult.ultimoSucesso && ult.ultimoSucesso.em
      ? ' · última que deu certo: ' + new Date(ult.ultimoSucesso.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      : '';
    return { parada: true, motivo: 'erro: ' + semCredencial(ult.erro || 'desconhecido') + bom };
  }
  if (horas >= 2) return { parada: true, motivo: `há ${Math.floor(horas)}h sem rodar` };
  /* Rodada PARCIAL (alguma situação do ERP não respondeu): as O.S. novas
     entram, mas fechar e reabrir espera a carteira completa. Uma hora assim é
     normal; três seguidas, a gestão precisa saber. */
  if (ult.carteiraCompleta === false) {
    const desde = ult.ultimaCarteiraCompleta ? (Date.now() - new Date(ult.ultimaCarteiraCompleta).getTime()) / 3600000 : Infinity;
    if (desde >= 3) return { parada: true, motivo: `o ERP está lento: há ${isFinite(desde) ? Math.floor(desde) + 'h' : 'muito tempo'} a carteira vem incompleta (${(ult.situacoesSemResposta || []).join(', ') || 'alguma situação'} sem resposta). As O.S. novas continuam entrando; fechar e reabrir O.S. pelo ERP está parado.` };
  }
  return { parada: false };
}
function vigiarImportacao() {
  vigiarFilaPCP();
  // Aviso só para quem pode agir (admin/pcp) — os demais não têm o que fazer.
  if (!STATE.user || !['admin', 'pcp'].includes(STATE.user.papel)) return Promise.resolve(null);
  if (!navigator.onLine) return Promise.resolve(null);
  return STORE.api({ action: 'saude' }).then(s => {
    const av = avaliarImportacao(s);
    if(typeof ALERTAS_SYNC!=='undefined')ALERTAS_SYNC.registrar(localStorage,'importacao',av.parada?{tipo:!s?.ultimaImportacao?.em?'sem-heartbeat':s.ultimaImportacao.ok===false?'erro':s.ultimaImportacao.carteiraCompleta===false?'carteira-parcial':'atraso'}:null);
    let ban = $('#alerta-importacao');
    if (!av.parada) { if (ban) ban.remove(); return { s, av }; }
    if (!ban) {
      ban = document.createElement('div');
      ban.id = 'alerta-importacao';
      ban.className = 'alerta-importacao';
      /* DENTRO DO <main>, NUNCA AO LADO DA BARRA.
         A versão anterior inseria o aviso como vizinho de #tabs. Isso era
         inofensivo no layout antigo (flex), mas desde que a barra lateral
         virou GRADE de duas colunas (v76) o aviso passou a ser um item da
         grade: roubava a coluna do conteúdo inteira (781×712 px) e empurrava
         o <main> para a linha de baixo, na coluna da barra — 228 px de
         largura, 70 mil de altura, abaixo da dobra. A tela ficava só um
         fundo rosa. Ninguém viu por dois meses porque o aviso só dispara
         com a importação parada, e ela só parou de verdade em 14/09/2026. */
      const main = document.querySelector('main');
      if (main) main.prepend(ban);
      else document.body.prepend(ban);
      ban.onclick = () => { const t = $('[data-tab="controle"]'); if (t) t.click(); };
    }
    ban.innerHTML = `⚠️ <strong>Importação do Mubisys parada</strong>: ${esc(av.motivo)}. Toque para abrir a Saúde da conexão.`;
    return { s, av };
  }).catch(() => null);
}

function aplicarPermissoes() {
  const PERM = getPermissoes();
  const perm = PERM[STATE.user.papel] || PERM.comercial;
  document.body.classList.toggle('somente-leitura', !perm.editar);
  document.body.classList.toggle('nao-admin', STATE.user.papel !== 'admin');

  const permitida = t => perm.abas === '*' || perm.abas.includes(t);
  $$('.tab').forEach(t => {
    t.classList.toggle('hidden', !permitida(t.dataset.tab));
  });

  // Se a aba ativa não é permitida para o papel, pousa na primeira permitida
  // (senão o painel proibido fica visível — e sem botão para sair dele).
  if (!permitida(STATE.activeTab)) {
    const ordem = ['pcp', 'painel', 'programacao', 'execucao', 'retrabalho', 'finalizados', 'entregas', 'performance', 'agenda', 'plantoes', 'grade', 'controle'];
    const dest = ordem.find(permitida) || 'painel';
    STATE.activeTab = dest;
    $$('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === dest));
    $$('.tab-panel').forEach(x => x.classList.toggle('active', x.dataset.panel === dest));
  }
  if(typeof CustomEvent==='function')document.dispatchEvent?.(new CustomEvent('pcp:permissoes220'));
}

function podeEditar() {
  const PERM = getPermissoes();
  const perm = PERM[STATE.user.papel] || PERM.comercial;
  return !!perm.editar;
}
function podeCadastrar() {
  const PERM = getPermissoes();
  const perm = PERM[STATE.user.papel] || PERM.comercial;
  return !!perm.cadastrar;
}

/* ══════════════════════════════════════════════════════════════════════════
   TABS / TOPBAR / SYNC / CONFLITO
   ══════════════════════════════════════════════════════════════════════════ */
function initTabs() {
  $$('.tab').forEach(t => {
    t.onclick = () => {
      $$('.tab').forEach(x => x.classList.remove('active'));
      $$('.tab-panel').forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      const tab = t.dataset.tab;
      $(`#panel-${tab}`).classList.add('active');
      STATE.activeTab = tab;
      /* O atalho da lateral manda junto a vista do PCP. Sem `?? ''` o botao
         "PCP" (que nao tem data-vista) deixaria a vista anterior grudada: quem
         entrasse por "Parado Cliente" e depois clicasse em "PCP" continuaria
         vendo so os parados, achando que a carteira sumiu. */
      if (tab === 'pcp') STATE.pcpVista = t.dataset.vista ?? '';
      if (tab === 'agenda' && typeof DEMANDAS !== 'undefined') DEMANDAS.selecionar(t.dataset.vista === 'demandas' ? 'demandas' : 'calendario');
      /* Entrar pela lateral limpa a prioridade do dia: com uma prioridade
         escolhida antes, o atalho "Parado Cliente" mostrava a prioridade, não
         os parados (auditoria de 23/09/2026). */
      if (tab === 'pcp') STATE._prioridade = '';
      if (tab === 'entregas') STATE._fEnt = null;
      /* Voltar à Performance consulta o servidor de novo: a apuração lida uma
         vez na sessão ficava parada (voltas conferidas depois não entravam). */
      if (tab === 'performance' && typeof perfRemoto === 'object' && perfRemoto && !perfRemoto.carregando) perfRemoto.tentado = false;
      // As decisões da comissão (aba Perdas e ponto de atenção) também: outra revisão pode ter sido gravada.
      if (tab === 'performance' && typeof perdasInvalidar === 'function') perdasInvalidar();
      STORE.pull(refreshAposPull);
      renderActiveTab();
      document.getElementById('pcp-conteudo')?.scrollTo?.({ top: 0, left: 0, behavior: 'instant' });
    };
  });
}

/* A lateral acende a entrada que corresponde ao que está na tela: trocar a
   vista pelos chips do PCP ("Parado Cliente", "Ativos"...) não mudava o
   destaque da lateral, e as duas se desencontravam. */
function marcarLateral() {
  const tab = STATE.activeTab;
  const vista = tab === 'pcp' ? (STATE.pcpVista || '') : tab === 'agenda' && typeof DEMANDAS !== 'undefined' && DEMANDAS.ativa() ? 'demandas' : '';
  const tabs = $$('.tab');
  const alvo = tabs.find(x => x.dataset.tab === tab && (x.dataset.vista ?? '') === vista)
    || tabs.find(x => x.dataset.tab === tab && !x.dataset.vista);
  if (!alvo) return;
  tabs.forEach(x => x.classList.toggle('active', x === alvo));
}

function initTopbar() {
  const novaBtn = $('#btn-nova-os');
  const pdfBtn  = $('#btn-import-pdf');
  if (novaBtn) novaBtn.onclick = () => openModal(novaOS());
  if (pdfBtn)  pdfBtn.onclick  = importarPDF;
  const espBtn = $('#btn-espelhos');
  if (espBtn) espBtn.onclick = abrirEspelhos;
  const instrBtn = $('#btn-instrucoes');
  if (instrBtn) instrBtn.onclick = abrirInstrucoes;
  // Quem está na empresa hoje, pela ficha do RH (casa.js).
  const eqBtn = $('#btn-equipe');
  if (eqBtn) eqBtn.onclick = () => { if (typeof abrirEquipeCasa === 'function') abrirEquipeCasa(); };
  // A tela de troca de senha já existia, mas só abria sozinha quando a senha
  // era temporária -- ninguém conseguia trocar por vontade própria.
  const btSenha = $('#btn-senha');
  if (btSenha) btSenha.onclick = () => telaTrocarSenha(false);
  $('#btn-logout').onclick = () => {
    // Sair no tablet compartilhado tem de levar o DADO junto, não só o crachá:
    // as O.S ficavam no aparelho e equipe.html#comercial as lia sem senha.
    // Com fila pendente o cache NÃO é apagado (o trabalho só existe aqui), e
    // quem está saindo precisa saber disso antes de entregar o aparelho.
    const fila = STORE.getQueue().length;
    // Sessão morta: o ✅ não vem sem entrar de novo, então o conselho muda.
    if (fila && !confirm(_statusSync === 'sem-sessao'
      ? `Sua sessão expirou. Saia e entre de novo: as ${fila} alteração(ões) ficam guardadas neste aparelho e sobem quando você entrar.\n\nSair agora?`
      : `Há ${fila} alteração(ões) ainda não enviadas para a nuvem.\n\n` +
      'Se sair agora elas continuam guardadas NESTE aparelho (e o cache de O.S ' +
      'não será apagado). O ideal é reconectar e esperar o ✅.\n\nSair mesmo assim?'
    )) return;
    // Sair de propósito desliga a entrada automática. Crachá vencido não passa por aqui.
    if (typeof EntradaGoogle !== 'undefined') EntradaGoogle.aoSair();
    AUTH.esquecer();
    STORE.setUser(null);
    // Tablet compartilhado: sair da gestão também desloga o espelho do
    // instalador (senão equipe.html auto-entra como a última pessoa clicada).
    STORE.setInstalador(null);
    STORE.limparCache(); // no-op quando ainda há fila
    location.reload();
  };
}

let _statusSync = '';
function initSyncIndicator() {
  const el = $('#sync-indicator');
  // Tocar mostra a legenda (no celular o "title" não aparece).
  el.style.cursor = 'pointer';
  // "🔒 Entre de novo" precisa de porta: tocar nele leva ao Sair, que guarda a
  // fila no aparelho e abre a tela de entrada. Antes o toque só repetia o texto.
  el.onclick = () => {
    if (_statusSync === 'sem-sessao') { const b = $('#btn-logout'); if (b) b.click(); return; }
    if (el.title) toast(el.title);
  };
  STORE.onSync((status, pending) => {
    vigiarFilaPCP(status);
    _statusSync = status;
    el.className = 'sync-indicator ' + status;
    if (status === 'ok') {
      el.textContent = '✅ Edições salvas';
      el.title = 'Não há edições deste aparelho aguardando envio. A importação do ERP é conferida em Configurações → Saúde da conexão.';
    } else if (status === 'pending') {
      el.textContent = `⏳ ${pending} pendente${pending === 1 ? '' : 's'}`;
      el.title = `${pending} alteração(ões) aguardando envio. Some sozinho quando reconectar.`;
    } else if (status === 'sem-sessao') {
      el.textContent = '🔒 Entre de novo';
      el.title = 'Sua sessão expirou. O trabalho está guardado; toque aqui para entrar de novo e enviar.';
    } else {
      el.textContent = '⚠️ Offline';
      el.title = 'Sem conexão. Você pode continuar trabalhando; o envio acontece ao reconectar.';
    }
  });
  // Tamanho da equipe (RH) chegou: quem mostra isso é o histórico de Entregas.
  STORE.on('equipe', () => { if (STATE.activeTab === 'entregas') repintarSeLivre(); });
  /* CRACHÁ TROCADO COM A ABA ABERTA. O espelho guarda o crachá do instalador no
     mesmo lugar (as abas dividem o localStorage); esta aba seguiria com o nome
     da gestão gravando com o crachá dele, e o servidor descartaria calado. A
     página recarrega e cai na tela de entrada certa. */
  STORE.on('so-execucao', () => { marcarCrachaDeToque(); STORE.setUser(null); location.reload(); });
  window.addEventListener('storage', e => {
    if (e.key !== 'impresilk_inst_cracha' || !STATE.user) return;
    const d = AUTH.dono();
    if (!d || d.montagemIndividual || (STATE.user.usuario && d.usuario !== STATE.user.usuario)) location.reload();
  });
  // Com o cofre cheio a fila continua guardada (memória + IndexedDB): o aviso
  // diz isso e pede para não limpar os dados do navegador, que a levariam.
  STORE.on('quota', () => toast('Pouco espaço no aparelho. O trabalho segue guardado para envio: não limpe os dados do navegador; libere espaço (fotos, apps) e recarregue.', 'error'));
  // Foto que não deu para ler ou guardar: o motivo vem do store.
  STORE.on('foto-falhou', ({ motivo } = {}) => toast('⚠️ ' + (motivo || 'Uma foto não foi guardada. Tente de novo.'), 'error'));
  // O servidor velho recusou o id da foto com a O.S.: o store trocou pelo id antigo, e a ficha aberta troca no rascunho (revisão da F24, M4).
  STORE.on('foto-renomeada', ({ de, para } = {}) => trocarIdFotoNaFicha(de, para));
  // O servidor gravou a O.S. e deixou algo de fora: dizer o quê.
  STORE.on('item-aviso', ({ item, avisos } = {}) => {
    const ref = item && item.os && item.os.numero ? 'O.S ' + item.os.numero + ': ' : '';
    toast('⚠️ ' + ref + (avisos || []).join(' '), 'error');
  });
  /* A DIVISÃO DA EQUIPE RECUSADA (F08): o aparelho já voltou à versão do
     servidor; o aviso fica fixo no topo até alguém tocar em "Entendi". */
  STORE.on('alocacao-descartada', () => { pintarAvisosAlocacao(); repintarSeLivre(); });
  pintarAvisosAlocacao();
  /* A MARCA DE ENTREGA RECUSADA (E3/E4): o store tira da cópia da lista e da
     fila; a ficha aberta, que é outra cópia, tira aqui. Aviso fixo. */
  ligarEntregasDescartadas();
  // Outra aba trocou a base do aparelho (saiu ou entrou outra pessoa): esta
  // aba não grava mais no disco. Recarregar é o caminho seguro.
  STORE.on('base-trocada', () => {
    if (confirm('O app foi aberto de novo em outra aba. Recarregar agora? O que está na fila continua guardado.')) location.reload();
    else toast('Recarregue a página antes de continuar: esta aba não guarda mais fotos.', 'error');
  });
  // Chegou o valor das O.S: repinta as telas que mostram dinheiro.
  STORE.on('valores', () => { if (['entregas', 'performance'].includes(STATE.activeTab)) repintarSeLivre(); });
  /* ENTREGAS REPINTA EM LOTE, E NUNCA POR CIMA DE QUEM ESTÁ MEXENDO.
     Os meses chegam um a um do ERP e cada chegada reconstruía a tela inteira:
     o <select> de Técnico fechava sozinho se estivesse aberto, a data que a
     pessoa estava escolhendo no filtro sumia (o onchange só grava no blur) e a
     rolagem da tabela pulava para o topo — a sensação de tela que não para
     quieta. Agora as chegadas se agrupam em ~700 ms e a repintura espera quem
     está com o dedo num campo. Mesma guarda que o refresh de pull já usa. */
  let _entreguesTimerUI = null;
  STORE.on('entregues', () => {
    if (STATE.activeTab !== 'entregas') return;
    if (_entreguesTimerUI) clearTimeout(_entreguesTimerUI);
    _entreguesTimerUI = setTimeout(function repintar() {
      _entreguesTimerUI = null;
      if (STATE.activeTab !== 'entregas') return;
      const ae = document.activeElement;
      if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) && ae.closest && ae.closest('#panel-entregas')) {
        // Tenta de novo quando a pessoa soltar o campo, em vez de desistir.
        _entreguesTimerUI = setTimeout(repintar, 1500);
        return;
      }
      renderActiveTab();
    }, 700);
  });
  // Perda de dados nunca é silenciosa: item descartado / lista truncada avisam.
  STORE.on('item-pendente', ({ item, motivo }) => {
    vigiarFilaPCP('recusa');
    const ref = (item && item.os && item.os.numero) ? 'O.S ' + item.os.numero : (item && item.action) || 'alteração';
    toast(`⚠️ ${ref} continua na fila deste aparelho (${motivo || 'erro'}). Confira a conexão e o acesso.`, 'error');
  });
  // Recusa por PAPEL (403): não adianta tentar de novo nem entrar outra vez —
  // o servidor não vai aceitar esta ação deste crachá. O item sai da fila para
  // não travar o envio do trabalho do dia, e quem clicou precisa saber que
  // aquela alteração ficou só neste aparelho.
  // A config voltou ao que o servidor tem (alteração recusada): repinta, senão
  // a tela segue mostrando o que não foi salvo.
  STORE.on('conflito-cfg', mostrarConflitoCFG);
  if (STORE.conflitoCFG && STORE.conflitoCFG()) mostrarConflitoCFG(STORE.conflitoCFG());
  STORE.on('cfg', () => { aplicarPermissoes(); repintarSeLivre(); });
  STORE.on('item-recusado', ({ item, motivo, status }) => {
    /* Configuração recusada é DESFEITA no aparelho (reverterCFG): dizer que
       "vale só neste aparelho" fazia a pessoa achar que o trabalho estava
       guardado. E o administrador leva a mesma recusa quando o dado é inválido. */
    if (item && item.action === 'setCfg') {
      toast(`⛔ O servidor recusou a alteração das configurações, e ela foi desfeita: ${motivo || 'sem permissão'}. ${status === 403 ? 'Peça a um administrador.' : 'Corrija e salve de novo.'}`, 'error');
      return;
    }
    /* A EDIÇÃO DE O.S. EXCLUÍDA E A EXCLUSÃO ANTIGA SEM MOTIVO (M18, onda
       acabamento) saem da fila com a frase do servidor, que já diz onde a
       edição ficou e o que fazer; "ficou só neste aparelho" não seria verdade. */
    const osDela = item && item.action === 'delete' && typeof STORE.getOS === 'function' ? STORE.getOS(item.id) : null;
    const ref = (item && item.os && item.os.numero) ? 'O.S ' + item.os.numero : osDela && osDela.numero ? 'a exclusão da O.S ' + osDela.numero : item && item.action === 'delete' ? 'uma exclusão' : (item && item.action) || 'a alteração';
    if ((item && item.action === 'delete') || status === 422) { toast(`⛔ O servidor recusou ${ref}: ${motivo || 'recusa definitiva'} O resto da fila seguiu normalmente.`, 'error'); return; }
    toast(`⛔ O servidor recusou ${ref}: ${motivo || 'sem permissão'}. A alteração ficou só neste aparelho; peça a um administrador. O resto da fila seguiu normalmente.`, 'error');
  });
  STORE.on('pull-truncado', () => toast('A lista de O.S pode estar incompleta. Recarregue.', 'error'));
  // Crachá recusado: guarda o que dá e manda entrar de novo (o dado fica).
  STORE.on('sem-sessao', () => {
    if (window._avisouSessao) return; window._avisouSessao = true;
    toast('🔒 Sua sessão expirou. Entre de novo para continuar enviando.', 'error');
  });

  const vBtn = $('#btn-verificar');
  if (vBtn) vBtn.onclick = verificarNuvem;
}

// Confirma de fato com o servidor: força o envio da fila e consulta quantas O.S
// estão salvas na nuvem. Responde a "será que salvou mesmo no servidor?".
async function verificarNuvem() {
  const vBtn = $('#btn-verificar');
  if (vBtn) { vBtn.disabled = true; vBtn.textContent = '☁️ …'; }
  toast('Verificando a nuvem…');
  try {
    await STORE.trySync();
    const res = await STORE.api({ action: 'list' });
    // Usa o total do servidor (a lista é paginada em 150) — senão o toast dizia
    // "150 O.S" mesmo com ~570 no banco.
    const n = Number.isFinite(res.total) ? res.total : (Array.isArray(res.os) ? res.os.length : 0);
    const fila = STORE.getQueue().length;
    // O mesmo botão confere a IMPORTAÇÃO (pedido do dono, 14/09/2026: o
    // "Verificar de novo" só existia dentro de Configurações). Quem não vê
    // a importação (montagem, comercial) recebe null e nada muda.
    const v = await vigiarImportacao();
    const imp = !v ? '' : (v.av.parada ? ` · ⚠️ importação ${v.av.motivo}` : ' · ✅ importação do Mubisys em dia');
    if (fila || (v && v.av.parada)) toast(`☁️ ${n} O.S na nuvem${fila ? ` · ⏳ ${fila} ainda na fila deste aparelho` : ''}${imp}`, 'error');
    else toast(`✅ Tudo salvo na nuvem: ${n} O.S confirmada(s)${imp}`, 'success');
  } catch {
    toast('❌ Sem resposta da nuvem: offline ou backend não publicado/TOKEN ausente', 'error');
  } finally {
    if (vBtn) { vBtn.disabled = false; vBtn.textContent = '☁️ Verificar'; }
  }
}

/* SOBRESCREVER NÃO APAGA O QUE A EQUIPE MANDOU DA RUA. "Sobrescrever (meu)"
   envia a O.S. inteira do aparelho; a versão do PCP, aberta de manhã, não
   tem as fotos, a saída e o retorno que o instalador mandou depois, e o
   servidor grava o que chega. A edição do PCP vence no que ele mexeu; o que
   é da execução e só existe no servidor entra junto. Devolve o que manteve.
   Fora da lista o que é conferência (Instalação OK, conferido por,
   ferramentas): vazio aqui pode ser o PCP que DESMARCOU, e trazer o valor do
   servidor de volta liberava a finalização sem ninguém ver. Na dúvida, fica
   desmarcado e alguém marca de novo. */
const CAMPOS_EXECUCAO_RUA = ['checkin', 'checkinGPS', 'saidaEm', 'retornoEm', 'horaSaida', 'horaRetorno',
  'kmSaida', 'kmRetorno', 'voltaEquipe'];
const semValorRua = v => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
function manterExecucaoDoServidor(local, remote) {
  const mantido = { fotos: 0, saida: false };
  if (!local || !remote) return mantido;
  /* A DIVISÃO DA EQUIPE (alocacao e o histórico dela, F08) é a do servidor:
     o conflito não é sobre ela, e a cópia velha deste aparelho regravaria
     uma divisão que outro tablet já trocou (ou ressuscitaria uma que a
     gestão limpou). A lista os.equipe continua a deste aparelho; se ela
     divergir da divisão, o servidor marca a divisão como desatualizada. */
  for (const k of ['alocacao', 'alocacaoLog']) {
    if (Object.prototype.hasOwnProperty.call(remote, k)) local[k] = JSON.parse(JSON.stringify(remote[k]));
    else delete local[k];
  }
  for (const k of ['fotosCheckinIds', 'fotosRetornoIds']) {
    const meus = Array.isArray(local[k]) ? local[k] : [];
    const novos = (Array.isArray(remote[k]) ? remote[k] : []).filter(id => id && !meus.includes(id));
    if (novos.length) { local[k] = [...meus, ...novos]; mantido.fotos += novos.length; }
  }
  for (const k of CAMPOS_EXECUCAO_RUA) {
    if (semValorRua(local[k]) && !semValorRua(remote[k])) {
      local[k] = JSON.parse(JSON.stringify(remote[k]));
      if (k === 'saidaEm' || k === 'horaSaida') mantido.saida = true;
    }
  }
  /* Marca do instalador no item: casa pelo código do item (uid, E1) e, no
     item sem código, pelo número e pela descrição, como o servidor
     (OPERACAO.casarItens). Item que o PCP removeu não passa a marca ao vizinho. */
  if (Array.isArray(local.itens) && Array.isArray(remote.itens)) {
    const par = casarItensSeguro(remote.itens, local.itens);
    local.itens.forEach((it, i) => {
      const r = par[i] >= 0 ? remote.itens[par[i]] : null;
      if (!it || !r) return;
      for (const k of ['statusInst', 'motivo', 'obsProb', 'fotoProbId']) {
        if (semValorRua(it[k]) && !semValorRua(r[k])) { it[k] = r[k]; if (k === 'fotoProbId') mantido.fotos++; }
      }
      /* A marca de entrega do servidor (E4) entra também, na ordem dele: o
         servidor a guarda de qualquer jeito (só acréscimo), e sem ela a ficha
         mostraria o item sem a entrega que outro aparelho marcou. */
      if (Array.isArray(r.entregas) && r.entregas.length && (!it.uid || it.uid === r.uid)) {
        const meus = Array.isArray(it.entregas) ? it.entregas : [];
        const deles = new Set(r.entregas.map(e => e && typeof e === 'object' ? String(e.id == null ? '' : e.id) : ''));
        it.entregas = [...JSON.parse(JSON.stringify(r.entregas)), ...meus.filter(e => !deles.has(e && typeof e === 'object' ? String(e.id == null ? '' : e.id) : ''))];
      }
    });
  }
  return mantido;
}

function initConflictDialog() {
  /* UM CONFLITO DE CADA VEZ, NENHUM ESQUECIDO. Cada conflito reescrevia o
     diálogo; o anterior ficava marcado na fila e pulado para sempre, com o
     "⏳ 1 pendente" sem ninguém perguntar. Agora eles esperam a vez. */
  const fila = [];
  const proximo = () => {
    fila.shift();
    if (fila.length) mostrar(fila[0].local, fila[0].remote);
    else $('#conflict-dialog').classList.add('hidden');
  };
  STORE.onConflict((local, remote) => {
    const i = fila.findIndex(c => c.remote && remote && c.remote.id === remote.id);
    if (i >= 0) { fila[i] = { local, remote }; if (i === 0) mostrar(local, remote); return; }
    fila.push({ local, remote });
    if (fila.length === 1) mostrar(local, remote);
    else if ($('#conflict-msg')) mostrar(fila[0].local, fila[0].remote);
  });
  function mostrar(local, remote) {
    const dlg = $('#conflict-dialog');
    /* Dizer QUEM mudou. O texto fixo culpava "outro aparelho" quando quem tinha
       mudado era a conciliação do ERP -- e "Sobrescrever" reabria calado uma
       O.S. que o servidor tinha como finalizada (auditoria de 23/09/2026). */
    const quem = remote.atualizadoPor || '';
    const quando = remote.atualizadoEm ? new Date(remote.atualizadoEm).toLocaleString('pt-BR') : '';
    const doERP = /^Mubisys/i.test(quem);
    const numero = remote.numero || remote.id;
    let msg = doERP
      ? `A O.S ${numero} foi atualizada pelo ERP (${quem}${quando ? ', ' + quando : ''}) enquanto você editava.`
      : `A O.S ${numero} foi alterada ${quem ? 'por ' + quem + ' ' : ''}em outro aparelho${quando ? ' (' + quando + ')' : ''}.`;
    if (remote.finalizadaEm && !local.finalizadaEm) msg += ' No servidor ela está FINALIZADA: "Sobrescrever" vai reabri-la.';
    const nFotosRua = ['fotosCheckinIds', 'fotosRetornoIds'].reduce((n, k) => n + (Array.isArray(remote[k]) ? remote[k].filter(id => !(local[k] || []).includes(id)).length : 0), 0);
    if (nFotosRua || ((remote.saidaEm || remote.horaSaida) && !(local.saidaEm || local.horaSaida)))
      msg += ` O servidor tem ${nFotosRua ? nFotosRua + ' foto(s) ' : ''}${nFotosRua && (remote.saidaEm || remote.horaSaida) ? 'e ' : ''}${(remote.saidaEm || remote.horaSaida) && !(local.saidaEm || local.horaSaida) ? 'a saída da equipe ' : ''}que você não tem: elas ficam mesmo se você sobrescrever.`;
    if (fila.length > 1) msg += ` (Conflito 1 de ${fila.length}.)`;
    $('#conflict-msg').textContent = msg;
    dlg.classList.remove('hidden');
    $('#conflict-reload').onclick = () => {
      STORE.aceitarServidor(remote);
      // A divisão confirmada que veio do servidor apaga o "não gravou" da Divisão (revisão da junção v144, C).
      if (STATE.modalOSId === remote.id) { divisaoChegouNaFicha(STORE.getOS(remote.id)); openModal(STORE.getOS(remote.id)); }
      renderActiveTab();
      toast('O.S recarregada do servidor', 'success');
      proximo();
    };
    $('#conflict-overwrite').onclick = () => {
      // A mescla entra no objeto que o store escolhe enviar (pode ser o da
      // lista, mais novo que esta cópia da fila), não nesta cópia.
      const enviado = STORE.sobrescreverServidor(local, alvo => manterExecucaoDoServidor(alvo, remote)) || local;
      // A ficha aberta desta O.S. passa a mostrar o que foi enviado (com as fotos da rua).
      if (STATE.modalOSId === local.id && _modalDraft) { _modalDraft = JSON.parse(JSON.stringify(enviado)); _modalDirty = false; reRenderModalKeepOpen(); }
      toast('Sua versão foi enviada', 'success');
      proximo();
    };
  }
}

function renderActiveTab() {
  _filhasRetrab = null;   // o mapa de filhas do retrabalho vale por uma pintura
  switch (STATE.activeTab) {
    case 'painel':      renderPainel(); break;
    case 'pcp':         renderPCP(); break;
    case 'programacao': renderProgramacao(); break;
    case 'execucao':    renderExecucao(); break;
    case 'retrabalho':  renderRetrabalho(); break;
    case 'finalizados': renderFinalizados(); break;
    case 'entregas':    if (typeof renderEntregas === 'function') renderEntregas(); break;
    case 'performance': if (typeof renderPerformanceCasa === 'function') renderPerformanceCasa(); break;
    case 'agenda':      if (typeof renderAgendaCasa === 'function') renderAgendaCasa(); break;
    case 'plantoes':    if (typeof renderPlantoesCasa === 'function') renderPlantoesCasa(); break;
    case 'grade':       if (typeof renderGradeCasa === 'function') renderGradeCasa(); break;
    case 'controle':    renderControle(); break;
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   NOVA O.S
   ══════════════════════════════════════════════════════════════════════════ */
function novaOS(tipo) {
  return {
    id: STORE.uuid(),
    numero: '',
    criadoEm: nowISO(),
    criadoPor: STATE.user.nome,
    atualizadoEm: nowISO(),
    atualizadoPor: STATE.user.nome,
    tipo: tipo === 'interno' ? 'interno' : 'externo',
    cliente: '', contato: '', whatsapp: '', cnpjCpf: '', endereco: '',
    servico: '', vendedor: '', dataEntrada: '', previsaoEntrega: '',
    responsavelPCP: '', obsPCP: '', layoutFotoId: '', liberadoPCP: false, aptoPor: '', aptoEm: '',
    acesso: '', fixacao: '', ferramentas: [], suprimentos: [], itens: [],
    instalacao: { data: '', periodo: '', hora: '', duracaoDias: 1 },
    equipe: [], veiculo: '', responsavelAgenda: [], obsAgenda: '',
    paradoClienteEm: '', paradoClientePor: '',
    confirmacao: '', confCanal: '', confHora: '', confPor: '', confObs: '',
    confAcompanha: '', confAcompanhaContato: '',
    embarqueConferidoPor: '', produtosConferidosPor: '',
    ferramentasConferidas: false, ferramentasConferidasPor: '',
    carroLiberado: false, carroLiberadoPor: '', carroLiberadoEm: '',
    horaSaida: '', horaRetorno: '', kmSaida: '', kmRetorno: '', instalacaoOK: false, conferidoPor: '',
    retrabalho: false, problema: '', causa: '', resolvidoPor: '', dataResolvido: '',
    osOriginal: '',   // esta O.S é o RETRABALHO da O.S nº (o ERP sempre emite uma nova)
    // Regras de registro (14/09/2026): a pergunta "gerou retrabalho?" é
    // obrigatória ao finalizar instalação; se sim, taxonomia fixa.
    etapaOrigem: '', causaRaiz: '', responsavelEtapa: '', dataRetrabalho: '',
    retrabalhoPerguntado: null,   // { em, por, resposta: 'sim' | 'nao' }
    entregaLancada: null,         // baixa do ERP registrada à mão: { em, por, data }
    obsTecnicas: '', fotosCheckinIds: [], fotosRetornoIds: [], checkinGPS: null,
    checkout: { situacao: '', hora: '', por: '', obs: '', confirmado: false },
    finalizadaEm: '', finalizadoPor: ''
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   MODAL DA O.S — 4 BLOCOS
   ══════════════════════════════════════════════════════════════════════════ */
const ACESSO_OPTS  = ['No baixo', 'Escada', 'Andaime', 'Plataforma elevatória', 'Outro'];
const FIXACAO_OPTS = ['Parafuso', 'Fita Hellerman', 'Fita dupla face', 'Cola', 'Rebite', 'Outro'];
const PERIODO_OPTS = ['Manhã', 'Tarde', 'Dia inteiro', 'Horário'];
const CONF_OPTS    = ['', 'Confirmado', 'Pendente', 'Recusado'];
const CANAL_OPTS   = ['WhatsApp', 'Telefone', 'E-mail', 'Presencial', 'Outro'];

let _modalDraft = null;   // cópia de trabalho da O.S
let _modalDirty = false;
let _modalAgendaSalva = false; // a agenda estava completa na última gravação (parado no cliente)
let _modalPrevPct = 0;    // % de preenchimento ao abrir (para celebrar ao chegar a 100%)
let _modalReturnFocus = null; // elemento focado antes de abrir (restaurado no close)
let _modalReturnFocusSel = null; // seletor p/ relocalizar o elemento após re-render
let _modalBlocoForcado = null; // bloco a abrir por escolha do usuário (botões de etapa do card)

function openModal(os, blocoForcado) {
  if (!os) { toast('O.S não encontrada.', 'error'); return; }
  const aviso = STORE.avisoEdicaoAnterior?.(os.id);
  if (aviso && !os.finalizadaEm && podeEditar()) { toast(aviso, 'error'); return; }
  /* A ETAPA DA FICHA (F23). O alvo (bloco ou etapa) escolhe a etapa; sem
     alvo, a ficha que já estava aberta nesta O.S. (o conflito recarrega por
     aqui) fica onde estava, e a que abre agora começa pela que a situação
     pede (etapaPadraoFicha). */
  const mesmaFicha = !!_modalDraft && STATE.modalOSId === os.id;
  const etapaAlvo = blocoForcado ? etapaDoAlvoFicha(blocoForcado) : '';
  if (etapaAlvo) _etapaFicha.set(os.id, etapaAlvo);
  else if (!mesmaFicha) _etapaFicha.delete(os.id);
  // A ficha que abre agora começa sem as faltas vistas e sem o aviso da divisão da vez anterior.
  if (!mesmaFicha) { _faltasFicha.delete(os.id); _divErroFicha.delete(os.id); }
  _modalDraft = JSON.parse(JSON.stringify(os));
  /* O.S. nova que já chega preenchida (importada do PDF) nasce suja: o
     "Salvar O.S." só fecha, e fechar sem nada marcado não gravava, então a
     importada sumia sem aviso. A "Nova O.S." em branco continua sem gravar. */
  _modalDirty = !STORE.getOS(os.id) && !!(os.numero || os.cliente);
  _modalAgendaSalva = OPERACAO.agendaCompleta(os);
  _modalPrevPct = fichaPercent(_modalDraft);
  STATE.modalOSId = os.id;
  _modalBlocoForcado = blocoForcado || null;
  // Guarda o elemento que abriu o modal pra restaurar o foco depois. Como o
  // fechamento re-renderiza a aba (DOM novo), guarda também um seletor para
  // relocalizar o card/botão equivalente.
  const fe = document.activeElement;
  _modalReturnFocus = fe;
  _modalReturnFocusSel = fe && fe.dataset && fe.dataset.etapaOs
    ? `[data-etapa-os="${fe.dataset.etapaOs}"][data-etapa-bloco="${fe.dataset.etapaBloco}"]`
    : (fe && fe.closest && fe.closest('[data-os-id]')
        ? `[data-os-id="${fe.closest('[data-os-id]').dataset.osId}"]`
        : null);
  renderModal();
  $('#modal-overlay').classList.remove('hidden');
  /* A ficha que abre agora começa no alto, com o stepper à vista (F23): o
     #modal-os guardava a rolagem da O.S. anterior e a etapa certa abria
     escondida no meio. Só depois de mostrar: com a sobreposição escondida, o
     navegador ignora a rolagem. O conflito, que reabre a mesma ficha, não rola. */
  const caixa = $('#modal-os');
  if (!mesmaFicha && caixa) { caixa.scrollTop = 0; caixa.setAttribute?.('role','dialog'); caixa.setAttribute?.('aria-modal','true'); caixa.setAttribute?.('aria-labelledby','modal-os-titulo'); caixa.setAttribute?.('tabindex','-1'); caixa.focus?.(); }
}

function closeModal() {
  divisaoAoFecharFicha();
  if (_modalDirty && saveDraft() === false) return false;
  _audOS = null;   // o histórico relê do servidor na próxima abertura
  // A montagem da equipe e da divisão desta ficha acaba aqui (a divisão em envio espera a resposta).
  if (typeof ALOCUI !== 'undefined' && _modalDraft && !_fichaDivEnviando) { const k = chavesFicha(_modalDraft.id); ALOCUI.esquecer(k.eq); ALOCUI.esquecer(k.div); }
  $('#modal-overlay').classList.add('hidden');
  if (_modalDraft) { _etapaFicha.delete(_modalDraft.id); _faltasFicha.delete(_modalDraft.id); _divErroFicha.delete(_modalDraft.id); }   // abrir de novo começa pela etapa que a situação pede
  STATE.modalOSId = null;
  _modalDraft = null;
  renderActiveTab();
  // Restaura o foco para o card/elemento que originou o modal (acessibilidade).
  // O renderActiveTab recria o DOM, então o elemento original quase nunca
  // sobrevive — relocaliza pelo seletor guardado no openModal.
  let alvo = (_modalReturnFocus && document.body.contains(_modalReturnFocus)) ? _modalReturnFocus : null;
  if (!alvo && _modalReturnFocusSel) { try { alvo = document.querySelector(_modalReturnFocusSel); } catch {} }
  if (alvo) {
    if (alvo.tagName !== 'BUTTON' && !alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    try { alvo.focus({ preventScroll: false }); } catch {}
  }
  _modalReturnFocus = null;
  _modalReturnFocusSel = null;
}

function markDirty() { _modalDirty = true; }

// Salva o draft com um pequeno atraso (700 ms). Usado em campos onde o usuário
// está digitando rápido (itens) — evita perder edição se ele fechar o modal.
let _saveDraftTimer = null;
function _debouncedSaveDraft() {
  if (_saveDraftTimer) clearTimeout(_saveDraftTimer);
  _saveDraftTimer = setTimeout(() => {
    _saveDraftTimer = null;
    if (_modalDirty) saveDraft();
  }, 700);
}
// Aba indo para o fundo (WhatsApp aberto, tela bloqueada): grava já. O Chrome
// do tablet descarta a aba no fundo, e o que estava no rascunho se perdia.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && _modalDraft && _modalDirty) {
    if (_saveDraftTimer) { clearTimeout(_saveDraftTimer); _saveDraftTimer = null; }
    saveDraft();
  }
});

// Autosave: grava draft no store
function saveDraft() {
  if (!_modalDraft) return;
  /* Relê a O.S. do STORE antes de gravar (E4): a marca de entrega que chegou
     por fora entra no rascunho, e a que o servidor recusou sai. */
  if (temMotorEntrega()) juntarMarcasDoStore(_modalDraft);
  _modalDraft.atualizadoEm = nowISO();
  _modalDraft.atualizadoPor = STATE.user.nome;
  // Programou a data: o período "parado no cliente" termina aqui, guardado no
  // log. O "antes" é a última gravação DESTA ficha, guardada à parte: o store
  // passa a guardar o próprio rascunho depois da 1ª gravação, e comparar o
  // rascunho com ele mesmo fechava o período sem data final.
  if (_modalDraft.paradoClienteEm) OPERACAO.fecharParadoPorAgenda(_modalDraft, _modalAgendaSalva, nowISO(), STATE.user.nome);
  registrarEtapa(_modalDraft); // histórico de transições (lead time por etapa)
  if (STORE.saveOS(_modalDraft) === false) {
    _modalDirty = true;
    toast('A ficha continua aberta. Copie o que digitou antes de atualizar. Sincronize a alteração anterior no perfil de origem.', 'error');
    return false;
  }
  _modalAgendaSalva = OPERACAO.agendaCompleta(_modalDraft);
  _modalDirty = false;

  // Motivação ao PCP: parabeniza quando o preenchimento chega a 100%.
  const pct = fichaPercent(_modalDraft);
  if (pct >= 100 && _modalPrevPct < 100 && typeof mostrarCelebracao === 'function') {
    mostrarCelebracao({
      emoji: '🏆',
      titulo: 'Ficha 100% preenchida!',
      frase: fraseAleatoria(),
    });
  }
  _modalPrevPct = pct;
}

// Atualiza um campo do draft (caminho com pontos)
function setField(path, value) {
  /* Remarcar zera a confirmação e o carro liberado, MENOS com a equipe na rua
     (saiu e não voltou): aí mudar a hora ou estender a duração não é remarcar,
     e zerar fazia a O.S. em andamento voltar a "Agendada" e o espelho recusar
     o Finalizar por "confirmação do cliente", que o instalador não preenche. */
  const naRua = !!(_modalDraft.horaSaida || _modalDraft.saidaEm) && !(_modalDraft.horaRetorno || _modalDraft.retornoEm);
  if (path.startsWith('instalacao.') && !naRua && String(_modalDraft.instalacao?.[path.split('.')[1]] ?? '') !== String(value)) {
    _modalDraft.confirmacao = ''; _modalDraft.confEm = ''; _modalDraft.confPor = ''; _modalDraft.confHora = '';
    _modalDraft.carroLiberado = false;
  }
  if (path === 'confirmacao' && value === 'Confirmado') { _modalDraft.confEm = nowISO(); _modalDraft.confPor = STATE.user.nome; }
  const parts = path.split('.');
  let obj = _modalDraft;
  for (let i = 0; i < parts.length - 1; i++) {
    if (obj[parts[i]] == null) obj[parts[i]] = {};
    obj = obj[parts[i]];
  }
  obj[parts[parts.length - 1]] = value;
  markDirty();
}

// Decide qual bloco do modal abrir por padrão conforme a etapa da O.S.
function blocoRelevante(os, st, interno) {
  if (interno) return os.liberadoPCP ? 'itens' : 'pcp';
  switch (st) {
    case 'aguardando_producao': return 'pcp';
    case 'apto':                return 'agenda';
    case 'agendada':            return 'agenda';
    case 'confirmada':          return 'exec';
    case 'em_andamento':        return 'exec';
    case 'finalizada':          return 'exec';
    default:                    return 'pcp';
  }
}

/* ── A FICHA DA O.S. EM ETAPAS (F23, 30/09/2026) ───────────────────────────
   O renderModal reparte os blocos de sempre em 5 etapas: Dados (blocos pcp e
   itens), Equipe (agenda), Divisão (divisao), Jornada (exec) e Fechamento (o
   checklist, o Finalizar, a exceção de encerramento e o Status da entrega
   com ocorrências e abonos). Todas ficam no DOM; só a ativa aparece. As
   chaves data-bloco e as funções dos blocos não mudam: quem abre a ficha pelo
   bloco (os botões do card, o CTA, a fila da volta) cai na etapa dele.
   A etapa atual mora aqui, por O.S.: a repintura da sincronização
   (atualizarFichaAberta), a do conflito e a de cada campo gravado leem a
   mesma etapa, e a ficha não volta para a primeira. Abrir de novo (a ficha
   estava fechada) começa pela etapa que a situação pede. TROCAR DE ETAPA NÃO
   REPINTA (revisão da F23): só esconde e mostra as seções, que já estão no
   DOM; nada digitado se perde e os recolhíveis não fecham.
   A navegação é livre e nada trava: a pendência fica presa ao campo
   (aria-describedby) e o checklist do Fechamento não impede a finalização
   (decisão de 23/09: validarFinalizacao e a validarConclusao do servidor
   continuam as mesmas). O CHECKLIST SÓ DIZ O EFEITO QUE EXISTE (revisão da
   F23): nenhuma régua de pontuação lê o checklist. Cada item diz o que o
   motor do programa (F19, pontuacao.js) faz com aquilo, ou só "falta". */
const ETAPAS_FICHA = [
  { k: 'dados',      nome: 'Dados',      blocos: ['pcp', 'itens'] },
  { k: 'equipe',     nome: 'Equipe',     blocos: ['agenda'] },
  { k: 'divisao',    nome: 'Divisão',    blocos: ['divisao'] },
  { k: 'jornada',    nome: 'Jornada',    blocos: ['exec'] },
  { k: 'fechamento', nome: 'Fechamento', blocos: [] }
];
const ETAPA_FICHA = Object.fromEntries(ETAPAS_FICHA.map(e => [e.k, e]));
const ETAPA_DO_BLOCO = Object.fromEntries(ETAPAS_FICHA.flatMap(e => e.blocos.map(b => [b, e.k])));
// O próximo passo (proximoPasso().acao) e a etapa em que ele se faz.
const ETAPA_DO_PASSO = { pcp: 'dados', itens: 'dados', liberou: 'equipe', agenda: 'equipe', confirmar: 'equipe', saida: 'jornada', exec: 'jornada', finalizar: 'fechamento' };
const _etapaFicha = new Map();   // id da O.S. -> etapa da ficha aberta
// O alvo de quem abre a ficha: a chave de um bloco (pcp, itens, agenda, exec, divisao) ou de uma etapa.
const etapaDoAlvoFicha = alvo => ETAPA_DO_BLOCO[alvo] || (ETAPA_FICHA[alvo] ? alvo : '');
/* As etapas que cabem à O.S.: a retirada no balcão (interna) só tem Dados e
   Fechamento; a Divisão é só da gestão em O.S. externa (podeDividirFicha). */
function etapasDaFicha(os) {
  if (isInterno(os)) return ['dados', 'fechamento'];
  return ['dados', 'equipe', ...(podeDividirFicha(os) ? ['divisao'] : []), 'jornada', 'fechamento'];
}
/* Onde a ficha abre sem alvo: a cancelada em Dados, com o aviso; a
   finalizada (a baixa do ERP inclusive) em Fechamento, sem trava; a retirada
   pronta, também no Fechamento, onde mora o "Cliente retirou" (revisão da
   F23); a aberta, na etapa do bloco que a situação pede (blocoRelevante). */
function etapaPadraoFicha(os) {
  const lista = etapasDaFicha(os);
  if (canceladaNaTela(os)) return 'dados';
  if (os.finalizadaEm) return 'fechamento';
  if (isInterno(os)) { const pp = proximoPasso(os); if (pp && pp.acao === 'finalizar') return 'fechamento'; }
  const e = ETAPA_DO_BLOCO[blocoRelevante(os, calcStatus(os), isInterno(os))] || 'dados';
  return lista.includes(e) ? e : lista[0];
}
function etapaAtualFicha(os) {
  const e = _etapaFicha.get(os.id);
  return e && etapasDaFicha(os).includes(e) ? e : etapaPadraoFicha(os);
}

/* AS PENDÊNCIAS DA FICHA, cada uma presa ao seu campo. As que impedem
   finalizar saem de validarFinalizacao (a mesma lista do Finalizar e do
   card); as que só deixam a etapa incompleta, de blocosCompletos. Nenhuma
   impede gravar: a mensagem fica ao lado do campo e o resto da ficha grava
   como sempre. Falta que a tabela não conhece vai para a Jornada sem campo:
   aparece no Fechamento, nunca some calada. */
/* O nome da foto que falta, como a tela chama (revisão da F24, B2): "foto de
   antes" e "foto de depois", os mesmos rótulos da ficha e do celular. A
   chave de validarFinalizacao continua a mesma (os testes e o mapa abaixo). */
const ROTULO_FALTA_TELA = { '≥1 foto de saída': 'foto de antes', 'foto de retorno (serviço pronto)': 'foto de depois (serviço pronto)' };
const faltaNaTela = f => ROTULO_FALTA_TELA[f] || f;
const FALTA_FINALIZAR_CAMPO = {
  'PCP liberar': ['dados', 'liberar', 'Para finalizar: o PCP precisa liberar a O.S.'],
  '≥1 item': ['dados', 'itens', 'Para finalizar: inclua pelo menos 1 item.'],
  'confirmação do cliente': ['equipe', 'confirmacao', 'Para finalizar: confirme com o cliente.'],
  'embarque conferido': ['jornada', 'embarqueConferidoPor', 'Para finalizar: marque Embarque conferido.'],
  'produtos conferidos': ['jornada', 'produtosConferidosPor', 'Para finalizar: marque Produtos conferidos.'],
  'ferramentas conferidas': ['jornada', 'ferramentasConferidas', 'Para finalizar: marque Ferramentas conferidas.'],
  'liberar carro / saída': ['jornada', 'carro', 'Para finalizar: libere o carro (ou a saída) ou digite a hora de saída.'],
  'marcar Instalação OK': ['jornada', 'instalacaoOK', 'Para finalizar: marque Instalação OK.'],
  '≥1 foto de saída': ['jornada', 'fotosSaida', 'Para finalizar: pelo menos 1 foto de antes (ao chegar, antes de começar).'],
  'foto de retorno (serviço pronto)': ['jornada', 'fotosRetorno', 'Para finalizar: pelo menos 1 foto de depois, com o serviço pronto.'],
  'data e hora do retorno': ['jornada', 'horaRetorno', 'Para finalizar: digite a hora do retorno.'],
  'descrição do problema (retrabalho)': ['jornada', 'problema', 'Para finalizar: descreva o problema do retrabalho.']
};
function faltaFinalizarNaFicha(f) {
  const t = FALTA_FINALIZAR_CAMPO[f];
  if (t) return { etapa: t[0], campo: t[1], texto: t[2] };
  if (/^trocar a Situação/.test(f)) return { etapa: 'jornada', campo: 'checkout.situacao', texto: 'Para finalizar: troque a Situação para Finalizado (a equipe marcou mais um dia de trabalho).' };
  return { etapa: 'jornada', campo: '', texto: 'Para finalizar: ' + f + '.' };
}
function pendenciasFicha(os) {
  if (!os || os.finalizadaEm || canceladaNaTela(os)) return [];
  const out = [], campos = new Set();
  const por = (etapa, campo, texto, finalizar, dica) => {
    if (campo && campos.has(campo)) return;
    if (campo) campos.add(campo);
    out.push({ etapa, campo, texto, finalizar: !!finalizar, dica: dica || '' });
  };
  const gestao = ['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''));
  for (const f of validarFinalizacao(os)) {
    const p = faltaFinalizarNaFicha(f);
    // A exceção de encerramento (só a gestão) dispensa a foto e a hora do retorno.
    const dica = gestao && ['fotosRetorno', 'horaRetorno'].includes(p.campo) ? 'Sem ela, a gestão pode usar a Exceção de encerramento, no Fechamento.' : '';
    por(p.etapa, p.campo, p.texto, true, dica);
  }
  // O que deixa a etapa incompleta (blocosCompletos), sem impedir finalizar.
  if (!os.numero) por('dados', 'numero', 'Falta o número da O.S.');
  if (!os.cliente) por('dados', 'cliente', 'Falta o cliente.');
  if (!os.responsavelPCP) por('dados', 'responsavelPCP', 'Escolha o responsável do PCP.');
  const itens = os.itens || [];
  const semVerificar = itens.filter(i => !i.pronto).length;
  if (!itens.length) por('dados', 'itens', 'Inclua pelo menos 1 item.');
  else if (semVerificar) por('dados', 'itens', `Falta verificar ${semVerificar} ${semVerificar === 1 ? 'item' : 'itens'}: toque no ✓ de cada um.`);
  if (!isInterno(os)) {
    // A programação completa (OPERACAO.agendaCompleta), parte por parte.
    const i = os.instalacao || {};
    if (!OPERACAO.dia(i.data)) por('equipe', 'instalacao.data', 'Falta a data da instalação.');
    if (!i.periodo) por('equipe', 'instalacao.periodo', 'Falta o período.');
    else if (i.periodo === 'Horário' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(i.hora || '')) por('equipe', 'instalacao.hora', 'No período "Horário", digite a hora.');
    if (!OPERACAO.equipe(os).length) por('equipe', 'equipe', 'Falta a equipe.');
    if (os.confirmacao !== 'Confirmado') por('equipe', 'confirmacao', 'Falta confirmar com o cliente.');
  }
  return out;
}
// A mensagem presa ao campo: o campo aponta para ela (aria-describedby) e ela fica vazia quando nada falta.
const fmsgId = k => 'fmsg-' + String(k).replace(/[^\w-]/g, '-');
const fmsgAttr = k => ` aria-describedby="${fmsgId(k)}"`;
const textoPendencia = p => p ? p.texto + (p.dica ? ' ' + p.dica : '') : '';
/* A FALTA AO LADO DO CAMPO NÃO MEXE NO LAYOUT (revisão da F23). Cada caixa
   marcada na Jornada apagava a mensagem dela, o que estava embaixo subia
   34 px e o clique seguinte caía no vazio. Duas regras:
   - na Jornada, o que falta para finalizar só aparece ao lado do campo
     depois de um Finalizar recusado; antes, o resumo fica junto do botão
     Finalizar e no stepper;
   - a mensagem que já apareceu e foi resolvida guarda o lugar dela
     (.fe-msg-feita, invisível; o texto velho vai num aria-hidden, para não
     virar a descrição do campo) até a ficha fechar.
   Por O.S. aberta: {recusado, vistas: campo -> último texto}. */
const _faltasFicha = new Map();
function faltasDaFicha(id) {
  let f = _faltasFicha.get(id);
  if (!f) { f = { recusado: false, vistas: new Map() }; _faltasFicha.set(id, f); }
  return f;
}
function fmsgEstadoFicha(os, k, pend) {
  const f = faltasDaFicha(os.id);
  const p = (pend || pendenciasFicha(os)).find(x => x.campo === k);
  const espera = !!p && p.finalizar && p.etapa === 'jornada' && !f.recusado;
  if (p && !espera) { const t = textoPendencia(p); f.vistas.set(k, t); return { texto: t, feita: false }; }
  const antes = f.vistas.get(k);
  return antes ? { texto: antes, feita: true } : { texto: '', feita: false };
}
const fmsgReservaHTML = t => `<span aria-hidden="true">${esc(t)}</span>`;
function fmsgHTML(os, k) {
  const e = fmsgEstadoFicha(os, k);
  return `<p class="fe-msg${e.feita ? ' fe-msg-feita' : ''}" id="${fmsgId(k)}" data-fmsg="${esc(k)}" aria-live="polite">${e.feita ? fmsgReservaHTML(e.texto) : esc(e.texto)}</p>`;
}
/* O Finalizar recusado (o da ficha e o do card): as faltas da Jornada passam
   a aparecer ao lado dos campos, e o foco vai para a primeira falta da etapa
   em que a pessoa está. */
function finalizarRecusadoNaFicha() {
  const os = _modalDraft;
  if (!os) return;
  faltasDaFicha(os.id).recusado = true;
  pintarPendenciasFicha();
  const p = pendenciasFicha(os).find(x => x.finalizar);
  if (!p || !p.campo || p.etapa !== etapaAtualFicha(os) || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const campo = document.querySelector(`#modal-os [aria-describedby="${fmsgId(p.campo)}"]`);
  if (!campo) return;
  try { campo.scrollIntoView({ block: 'center' }); } catch {}
  if (typeof campo.focus === 'function') try { campo.focus({ preventScroll: true }); } catch {}
}
// Onde fazer o que falta para finalizar: a etapa da primeira falta (Fechamento quando nada falta).
function etapaParaFinalizar(os) {
  const p = pendenciasFicha(os).find(x => x.finalizar);
  return p ? p.etapa : 'fechamento';
}

/* O CHECKLIST DE FECHAMENTO: fotos antes e depois, prazo, retrabalho,
   limpeza e equipamentos da volta, o lançamento da baixa do ERP, ocorrências
   e abonos. Só mostra: nada aqui trava a finalização.
   O EFEITO DE CADA ITEM É O QUE O MOTOR DO PROGRAMA FAZ (revisão da F23;
   pontuacao.js da F19, que não lê o checklist). Antes, todo item que
   faltava "ficava pendente para a pontuação", regra que nenhuma régua tem:
   - prazo: a entrega com atraso fica registrada como ocorrência e não tira
     nada sozinha (D-011; o abono justifica); sem prazo combinado, o atraso não
     é medido;
   - retrabalho: o efeito é o da régua das perdas (D-010): o de instalação
     tira os pontos e a comissão da O.S. e não se abona; o de medição, arte ou
     produção não tira nada da instalação; o sem origem fica a definir. A
     pergunta sem resposta não muda nada;
   (até a revisão da onda w3, U1, o atraso e o retrabalho diziam "a O.S. não
   pontua"; na w3, "a decidir pela gestão"; desde 11/10/2026, a régua);
   - volta do carro: limpo e arrumado dão o bônus da volta, equipamento
     faltando dá o redutor; a volta não conferida fica neutra;
   - baixa do ERP sem lançamento: entra "sem prova" e não pontua até ser
     lançada (Entregas, fila a lançar);
   - fotos: não pesam na pontuação (o Finalizar é que pede).
   O efeito só aparece para o que entra no programa, e cada um sai da regra
   do dia (revisão da junção v144): o MESMO dia e a MESMA regra do Status da
   entrega e da apuração (regraDaFicha). O item sem efeito é só "falta", com
   "não impede finalizar".
   O "Ir para" só aparece quando o campo de destino aceita a mudança: na
   finalizada, só a conferência da volta (a gestão confere depois); a foto
   e a resposta do retrabalho dizem onde se faz. A cancelada está fora da
   apuração e não tem checklist. A retirada no balcão também não. */
/* A REGRA DO PROGRAMA NA FICHA (revisão da junção v144, A). O checklist, o
   progresso da Divisão e o resumo decidem "vale o programa" pelo MESMO dia e
   pela MESMA regra do Status da entrega, das ocorrências e da apuração
   (diaDaRegraDe e regraDoDiaTela): a chegada conferida, senão a entrega
   lançada, senão a finalização; a aberta, hoje. Antes era o dia da
   finalização: a O.S. entregue em 30/09 e finalizada em 01/10 dizia "não
   pontua" logo acima das ocorrências dizendo "0 perdas valendo". Cada efeito
   sai da própria regra: atraso e retrabalho só se estão nas perdas dela, o
   bônus da volta só com carroLimpoBp, o redutor só com equipamentoFaltaBp.
   Sem as regras carregadas (regras.js ou casa.js fora, cache misto), a ficha
   não sabe: não diz efeito nem "antes do programa". */
const regrasNaFicha = () => typeof REGRAS !== 'undefined' && typeof versoesRegrasCasa === 'function';
const regraDaFicha = os => (regrasNaFicha() ? regraDoDiaTela(diaDaRegraDe(os)) : null);
// Fora do programa de verdade: a regra está carregada e não vale no dia da O.S.
const foraDoProgramaFicha = os => regrasNaFicha() && !regraDaFicha(os);
/* A RÉGUA DAS PERDAS NA FICHA (D-010 e D-011, 11/10/2026; regras.js). As
   frases são as de REGRAS.TEXTOS_PERDA, as mesmas da aba Perdas por
   retrabalho, do Por O.S. e da comissão: o retrabalho de instalação tira os
   pontos e a comissão da O.S.; o de medição, arte ou produção não tira nada
   da instalação; o sem origem fica a definir (a comissão da O.S. fica
   pendente); o atraso e o retorno antecipado ficam registrados como
   ocorrência e não tiram nada sozinhos. Sem o regras.js novo (cache misto),
   a ficha não diz o efeito. */
const textosPerdaFicha = () => (typeof REGRAS !== 'undefined' && REGRAS && REGRAS.TEXTOS_PERDA) || null;
// O ponto final da frase da régua: "desta O.S." já termina em ponto (a abreviatura não ganha outro).
const fraseComPonto = t => !t ? '' : /[.!?]$/.test(t) ? t : t + '.';
/* A FRASE DO EFEITO NA FICHA: a da régua (regras.js). Para quem não é da
   gestão, a origem a definir não diz "defina a origem" (só a gestão define):
   diz quem define (revisão da onda a3, B3). */
const TEXTO_DEFINIR_SEM_GESTAO = 'Retrabalho com origem a definir: a gestão do PCP define a origem; até lá não tira nada e a comissão desta O.S. fica pendente';
function textoDoEfeitoFicha(tipo, etapa) {
  if (typeof REGRAS === 'undefined' || !REGRAS || typeof REGRAS.textoDoEfeito !== 'function') return '';
  if (tipo === 'retrabalho' && typeof REGRAS.efeitoDaOcorrencia === 'function' && REGRAS.efeitoDaOcorrencia('retrabalho', etapa) === 'definir'
    && typeof podeOrigemRetrabalho === 'function' && !podeOrigemRetrabalho()) return TEXTO_DEFINIR_SEM_GESTAO;
  return REGRAS.textoDoEfeito(tipo, etapa);
}
const efeitoRetrabalhoFicha = os => textoDoEfeitoFicha('retrabalho', os && os.etapaOrigem);
const APURACAO_DEPOIS_FICHA = 'Retrabalho de instalação tira os pontos e a comissão da O.S.; o de medição, arte ou produção não tira nada da instalação. Atraso e retorno antecipado ficam registrados como ocorrência e não tiram nada sozinhos. Tudo aparece em Performance › Perdas por retrabalho.';
const apuracaoDepoisFicha = () => typeof PONTUACAO === 'undefined';
// A baixa do ERP que espera o lançamento à mão: a mesma régua da fila "a lançar" (casa.js, classificarEntregas).
function aLancarNaFicha(os) {
  if ((os?.retrabalhoERP || os?.origemERP || ['propria','outra','retirada'].includes(os?.modalidadeERP)) || os?.resolucaoPontus?.semCredito || os?.conferenciasEntrega?.length ||
      ['retirada','baixa_administrativa'].includes(os?.conferenciaERP?.classificacao)) return false;
  if (!os || isInterno(os) || !os.finalizadaEm || canceladaNaTela(os)) return false;
  if (!OPERACAO.encerradaERP(os) || OPERACAO.entregaLancadaValida(os)) return false;
  // A baixa de antes do corte da direção conta sem lançamento (o corte mora só no casa.js, que o index.html sempre carrega).
  return typeof erpAntesDoCorte === 'function' ? !erpAntesDoCorte(os) : true;
}
function checklistFechamento(os) {
  if (!os || isInterno(os) || canceladaNaTela(os)) return [];
  const fin = !!os.finalizadaEm, erp = OPERACAO.encerradaERP(os);
  const regra = regraDaFicha(os), programa = !!regra;
  const efeito = t => (programa ? t : '');
  const volta = programa && regra.volta && typeof regra.volta === 'object' ? regra.volta : {};
  const bonusVolta = (Number(volta.carroLimpoBp) || 0) > 0, redutorVolta = (Number(volta.equipamentoFaltaBp) || 0) > 0;
  const editavel = !fin && podeEditar();
  const st = statusEntregaDe(os);
  const lista = [];
  const item = (x) => lista.push({ efeito: '', impede: false, ir: '', como: '', ...x });
  const nS = (os.fotosCheckinIds || []).length, nR = (os.fotosRetornoIds || []).length;
  const fotosOk = nS > 0 && nR > 0;
  const fotoFalta = !fotosOk && !erp;
  const fotoImpede = fotoFalta && !fin && validarFinalizacao(os).some(f => f === '≥1 foto de saída' || f === 'foto de retorno (serviço pronto)');
  item({ k: 'fotos', rotulo: 'Fotos antes e depois', etapa: 'jornada', estado: fotosOk ? 'ok' : erp ? 'na' : 'falta',
    texto: `Registradas: ${nS} ${nS === 1 ? 'foto' : 'fotos'} de antes e ${nR} de depois. Necessárias: 1 de antes e 1 de depois${!fotosOk && erp ? '; na baixa do ERP a foto não é pedida' : ''}`,
    impede: fotoImpede, ir: fotoFalta && editavel ? 'jornada' : '',
    como: fotoFalta && fin ? 'A ficha finalizada não recebe foto: só reabrindo a O.S.' : '' });
  const pc = OPERACAO.prazoCombinadoDe(os);
  const semPrazo = !pc && !!os.prazoCombinado && typeof os.prazoCombinado === 'object' && os.prazoCombinado.fonte === OPERACAO.PRAZO_SEM_AGENDA;
  const aplic = st && Array.isArray(st.aplicaveis) ? st.aplicaveis : [];
  const atraso = aplic.find(a => a.estado === 'atraso'), noPrazo = aplic.some(a => a.estado === 'no_prazo');
  item({ k: 'prazo', rotulo: 'Prazo', etapa: 'equipe', estado: pc ? 'ok' : semPrazo ? 'na' : 'falta',
    texto: pc ? `combinado para ${fmtDataBR(pc.data)}${atraso ? ', ' + String(atraso.rotulo || '').toLowerCase() : noPrazo ? ', entregue no prazo' : ''}`
      : semPrazo ? 'sem prazo: a O.S. já estava entregue quando ganhou data no PCP'
      : 'sem prazo combinado: ele nasce com a primeira data agendada no PCP',
    efeito: !programa || !textosPerdaFicha() ? '' : !pc ? 'Sem prazo combinado: atraso não medido.'
      : atraso && atraso.abonado ? 'Atraso abonado: fica justificado.'
      : atraso && fin ? `Entregue com atraso. ${textosPerdaFicha().ocorrencia}. O abono justifica o atraso.`
      : atraso ? `Já passou do prazo: a entrega com atraso fica registrada como ocorrência. ${textosPerdaFicha().ocorrencia}.`
      : fin ? '' : 'Entregar depois dele fica registrado como ocorrência, sem tirar pontos nem comissão sozinho.',
    ir: !pc && !semPrazo && editavel ? 'equipe' : '' });
  const resp = os.retrabalhoPerguntado && typeof os.retrabalhoPerguntado === 'object' ? os.retrabalhoPerguntado.resposta : '';
  const gerou = !!os.retrabalho || resp === 'sim';
  const respondido = gerou || resp === 'nao';
  item({ k: 'retrabalho', rotulo: 'Retrabalho', etapa: 'jornada', estado: respondido ? 'ok' : 'falta',
    texto: os.retrabalho ? `gerou retrabalho${os.problema ? ': ' + String(os.problema).slice(0, 80) : ''}`
      : resp === 'nao' ? 'respondido: não gerou' : resp === 'sim' ? 'respondido: gerou'
      : 'responder se gerou retrabalho',
    efeito: !gerou || !programa || !textosPerdaFicha() ? '' : !os.retrabalho ? 'A resposta "gerou retrabalho" chega com a etapa de origem.'
      : fraseComPonto(efeitoRetrabalhoFicha(os)) + (REGRAS.efeitoDaOcorrencia('retrabalho', os.etapaOrigem) === 'tira' ? ' ' + fraseComPonto(textosPerdaFicha().naoSeAbona) : ''),
    como: respondido ? (os.retrabalho && !origemDefinidaFicha(os) ? (podeOrigemRetrabalho() ? 'Defina a origem no Status da entrega, no Fechamento.' : 'A gestão do PCP define a origem.') : '')
      : fin ? 'Responda no Fechar o dia, em Entregas.' : 'A pergunta vem ao finalizar.',
    // A origem a definir também é "falta" no checklist: sem ela a comissão da O.S. fica pendente.
    ...(respondido && os.retrabalho && programa && !origemDefinidaFicha(os) ? { estado: 'falta' } : {}) });
  const rc = os.retornoConf || {};
  const sn = k => { const r = OPERACAO.respostaVolta(rc[k]); return r === 'sim' ? 'sim' : r === 'nao' ? 'não' : 'sem resposta'; };
  const ROT_VOLTA = 'Limpeza e equipamentos da volta';
  if (OPERACAO.semCarro(os)) item({ k: 'volta', rotulo: ROT_VOLTA, etapa: 'jornada', estado: 'na', texto: 'instalação interna, sem carro' });
  else {
    const conferida = OPERACAO.voltaConferidaParaNota(rc);
    const r = k => OPERACAO.respostaVolta(rc[k]);
    const carro = r('carroLimpo') === 'nao' || r('carroArrumado') === 'nao' ? false : r('carroLimpo') === 'sim' || r('carroArrumado') === 'sim' ? true : null;
    const partes = [];
    if (carro === true && bonusVolta) partes.push('Carro limpo e arrumado: bônus da volta.');
    if (carro === false && bonusVolta) partes.push('Carro com "não": a volta fica sem o bônus.');
    if (r('equipamentosOk') === 'nao' && redutorVolta) partes.push('Equipamento com "não": redutor da volta.');
    const neutra = bonusVolta && redutorVolta ? 'sem bônus e sem redutor' : bonusVolta ? 'sem bônus' : redutorVolta ? 'sem redutor' : '';
    item({ k: 'volta', rotulo: ROT_VOLTA, etapa: 'jornada', estado: conferida ? 'ok' : 'falta',
      texto: conferida ? `conferida: limpo ${sn('carroLimpo')}, arrumado ${sn('carroArrumado')}, equipamentos ${sn('equipamentosOk')}`
        : OPERACAO.voltaRespondida(rc) ? 'o carro (limpo ou arrumado) ou os equipamentos: a volta foi conferida em parte'
        : 'conferir o carro e os equipamentos (na Jornada ou na fila PCP, Volta do carro)',
      efeito: conferida ? partes.join(' ') : neutra ? `Sem a conferência, a volta fica neutra: ${neutra}.` : '',
      ir: !conferida && voltaGestao() ? 'jornada' : '', como: !conferida && !voltaGestao() ? 'A gestão confere.' : '' });
  }
  if (aLancarNaFicha(os)) item({ k: 'lancar', rotulo: 'Lançar a entrega', etapa: 'fechamento', estado: 'falta',
    texto: 'a baixa do ERP ainda não foi lançada', efeito: efeito('Sem o lançamento, a entrega fica sem prova e não pontua.'),
    como: 'Lance em Entregas, na fila a lançar.' });
  const ocs = st && Array.isArray(st.ocorrencias) ? st.ocorrencias : [];
  item({ k: 'ocorrencias', rotulo: 'Ocorrências e abonos', etapa: 'fechamento', estado: 'info',
    texto: !st ? 'o status da entrega não carregou neste aparelho'
      : ocs.length ? `${contaOcorrenciasTxt(ocs, st.perdas)}. Abonar e registrar ficam no Status da entrega, abaixo`
      : 'nenhuma ocorrência' });
  return lista;
}
// O que falta no checklist e não impede finalizar (o que impede já está em "Para finalizar").
const faltasChecklistFicha = os => checklistFechamento(os).filter(c => c.estado === 'falta' && !c.impede);
// O resumo curto do checklist, junto do botão Finalizar (no Fechamento e na Jornada).
function resumoChecklistFicha(os, onde) {
  const n = faltasChecklistFicha(os).length;
  return `Checklist de fechamento: ${n ? `${n === 1 ? 'falta 1 item' : `faltam ${n} itens`}${onde ? ', ' + onde : ''}. Não impede finalizar.` : 'completo.'}`;
}

/* O PROGRESSO DE CADA ETAPA, para o stepper (revisão da F23). Dois estados
   diferentes na O.S. aberta: o que IMPEDE finalizar (amarelo, com o número)
   e o que só falta completar (neutro, "a completar"). Na finalizada, nada
   impede nada: a etapa mostra "!" quando o checklist diz que falta algo dela
   (nunca "ok" ao lado de um "falta"), e não diz "incompleta" sem dizer o quê.
   A Divisão segue a régua da Performance: confirmada pela divisão da O.S. ou,
   sem ela, pela participação antiga da apuração (F11). */
const _divErroFicha = new Map();   // id da O.S. -> a divisão que não gravou com a pessoa em outra etapa (D8)
/* A DIVISÃO CONFIRMADA QUE CHEGA DO SERVIDOR APAGA O "NÃO GRAVOU" (revisão da
   junção v144, C). A marca só saía com um Confirmar que desse certo ou ao
   fechar a ficha: a sincronização ou o Recarregar do conflito traziam a O.S.
   com a divisão gravada (pela outra aba), a etapa dizia "✓ confirmada" e o
   stepper continuava "não gravou". Vale quando o rascunho é trocado pelo do
   servidor (atualizarFichaAberta e o Recarregar do conflito); o aviso que
   fica continua até um toque. */
function divisaoChegouNaFicha(os) {
  if (os && _divErroFicha.has(os.id) && estadoDivisaoFicha(os)) _divErroFicha.delete(os.id);
}
function progressoEtapasFicha(os) {
  const canc = canceladaNaTela(os), fin = !!os.finalizadaEm;
  const done = blocosCompletos(os), pend = pendenciasFicha(os);
  const faltasCk = fin ? checklistFechamento(os).filter(c => c.estado === 'falta') : [];
  const neutro = (texto, descricao) => ({ estado: 'neutro', n: 0, texto, descricao: descricao || texto });
  const qt = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const pela = (k, completa) => {
    if (canc) return neutro('', 'O.S. cancelada');   // o "cancelada" fica só no Fechamento, onde mora o desfazer
    if (fin) {
      const n = faltasCk.filter(c => c.etapa === k).length;
      if (n) return { estado: 'aviso', n, texto: n === 1 ? 'falta 1' : `faltam ${n}`, descricao: `finalizada; ${qt(n, 'item do checklist falta', 'itens do checklist faltam')}` };
      return completa ? { estado: 'ok', n: 0, texto: 'ok', descricao: 'completa' } : neutro('', 'O.S. finalizada');
    }
    const impede = pend.filter(p => p.etapa === k && p.finalizar).length;
    const resto = pend.filter(p => p.etapa === k && !p.finalizar).length;
    if (impede) return { estado: 'falta', n: impede, texto: impede === 1 ? 'falta 1' : `faltam ${impede}`,
      descricao: `${qt(impede, 'pendência impede', 'pendências impedem')} finalizar${resto ? '; ' + qt(resto, 'item a completar', 'itens a completar') : ''}` };
    if (resto) return neutro('a completar', `${qt(resto, 'item a completar', 'itens a completar')}; não impede finalizar`);
    return completa ? { estado: 'ok', n: 0, texto: 'ok', descricao: 'completa' } : neutro('a completar', 'a completar; não impede finalizar');
  };
  const out = { dados: pela('dados', done.pcp && done.itens) };
  if (!isInterno(os)) {
    out.equipe = pela('equipe', done.agenda);
    const div = estadoDivisaoFicha(os), erro = _divErroFicha.get(os.id);
    out.divisao = canc ? neutro('', 'O.S. cancelada')
      : erro ? { estado: 'erro', n: 0, texto: 'não gravou', descricao: 'a divisão não foi gravada: ' + erro }
      : div === 'alocacao' ? { estado: 'ok', n: 0, texto: 'ok', descricao: 'divisão confirmada' }
      : div === 'antiga' ? { estado: 'ok', n: 0, texto: 'ok', descricao: 'divisão confirmada pelo jeito antigo (a participação da apuração)' }
      : foraDoProgramaFicha(os) ? neutro('sem divisão', 'entregue antes do programa, sem divisão confirmada')
      : { estado: 'aviso', n: 0, texto: 'a confirmar', descricao: 'divisão a confirmar' };
    out.jornada = pela('jornada', done.exec);
  }
  if (canc) out.fechamento = neutro('cancelada', 'O.S. cancelada: o status e o desfazer ficam aqui');
  else if (fin) {
    const k = faltasCk.length;
    out.fechamento = k
      ? { estado: 'aviso', n: k, texto: k === 1 ? 'falta 1' : `faltam ${k}`, descricao: `finalizada; ${qt(k, 'item do checklist falta', 'itens do checklist faltam')}` }
      : { estado: 'ok', n: 0, texto: 'ok', descricao: 'finalizada, com o checklist completo' };
  } else {
    const f = validarFinalizacao(os).length;
    out.fechamento = f ? neutro('a finalizar', `a finalizar; ${f === 1 ? 'falta 1 item' : `faltam ${f} itens`} nas outras etapas`)
      : { estado: 'pronto', n: 0, texto: 'pronta', descricao: 'pronta para finalizar' };
  }
  return out;
}
// O stepper: um botão por etapa, com o progresso dela. Classe própria (.stepper e .step são do funil).
function passosEtapasHTML(os, lista, atual) {
  const prog = progressoEtapasFicha(os);
  return lista.map(k => {
    const p = prog[k] || { estado: 'neutro', n: 0, texto: '', descricao: '' };
    const marca = p.estado === 'ok' || p.estado === 'pronto' ? '✓' : p.estado === 'falta' && p.n ? String(p.n) : p.estado === 'neutro' ? '·' : '!';
    const atalho = lista.indexOf(k) < 5 ? ` aria-keyshortcuts="Alt+${lista.indexOf(k) + 1}"` : '';
    return `<li><button type="button" class="fe-passo fe-${p.estado}" data-ir-etapa="${k}" data-ir-foco="passo"${k === atual ? ' aria-current="step"' : ''} aria-label="${esc(ETAPA_FICHA[k].nome + ': ' + p.descricao)}"${atalho}><span class="fe-marca" aria-hidden="true">${esc(marca)}</span><span class="fe-nome" aria-hidden="true">${esc(ETAPA_FICHA[k].nome)}</span><span class="fe-prog" aria-hidden="true">${esc(p.texto)}</span></button></li>`;
  }).join('');
}
// Uma etapa: o título (o foco vai para ele ao trocar), o corpo e o voltar e avançar.
function secaoEtapaHTML(k, lista, atual, corpo) {
  const i = lista.indexOf(k), ant = lista[i - 1], prox = lista[i + 1];
  const nome = x => esc(ETAPA_FICHA[x].nome);
  return `<section class="ficha-etapa" data-etapa-sec="${k}" aria-labelledby="fe-tit-${k}"${k === atual ? '' : ' hidden'}>
    <h3 class="fe-titulo" id="fe-tit-${k}" tabindex="-1">Etapa ${i + 1} de ${lista.length}: ${nome(k)}</h3>
    ${corpo}
    <div class="fe-rodape">${ant ? `<button type="button" class="btn-ghost btn-sm" data-ir-etapa="${ant}" data-ir-foco="titulo">← ${nome(ant)}</button>` : '<span></span>'}${prox ? `<button type="button" class="btn-ghost btn-sm fe-avancar" data-ir-etapa="${prox}" data-ir-foco="titulo">${nome(prox)} →</button>` : ''}</div>
  </section>`;
}
// A O.S. cancelada abre em Dados com este aviso, visível em qualquer etapa.
function canceladaAvisoFichaHTML(os) {
  if (!canceladaNaTela(os)) return '';
  const c = OPERACAO.cancelamentoDe(os) || {};
  const quem = c.origem === 'erp' ? ' no ERP' : c.por ? ' por ' + esc(c.por) : '';
  const quando = c.em ? ' em ' + esc(fmtDataBR(c.em)) : '';
  const motivo = c.origem !== 'erp' && c.motivo ? `<br>Motivo: ${esc(c.motivo)}` : '';
  const botao = podeCancelarOS() && c.origem === 'manual' ? 'Desfazer no Fechamento' : 'Ver o status no Fechamento';
  return `<div class="fe-cancelada lock-allow" role="note"><p><strong>⛔ O.S. cancelada${quem}${quando}${c.pendente ? ' (a enviar)' : ''}.</strong> Ela saiu da fila a lançar e da apuração da performance.${motivo}</p><button type="button" class="btn-ghost btn-sm" data-ir-etapa="fechamento" data-ir-foco="titulo">${botao}</button></div>`;
}
// O botão "Ir para" de uma etapa da ficha (navegação: 44 px).
function irParaFichaHTML(k, etapas) {
  return etapas.includes(k) && k !== 'fechamento' ? `<button type="button" class="btn-ghost btn-sm fe-ir" data-ir-etapa="${k}" data-ir-foco="titulo">Ir para ${esc(ETAPA_FICHA[k].nome)}</button>` : '';
}
// O checklist do Fechamento (o miolo da seção #fe-checklist, repintado ao vivo).
function checklistFichaHTML(os) {
  if (isInterno(os)) return '';
  const tit = '<h4 class="fe-bloco-tit" id="fe-ck-tit">Checklist de fechamento</h4>';
  if (canceladaNaTela(os)) return `${tit}<p class="fe-ck-resumo">Cancelada: fora da apuração.</p>`;
  const fin = !!os.finalizadaEm, etapas = etapasDaFicha(os);
  const lista = checklistFechamento(os);
  const nFalta = lista.filter(c => c.estado === 'falta').length;
  const ICONE = { ok: '✓', falta: '!', na: '·', info: 'i' };
  const ESTADO = { ok: 'feito', na: 'não se aplica', info: 'para conferir' };
  const linha = c => {
    const resto = [c.efeito, c.estado === 'falta' ? c.como : '', c.estado === 'falta' && !fin ? (c.impede ? 'O Finalizar pede: veja o que falta, acima.' : 'Não impede finalizar.') : ''].filter(Boolean).join(' ');
    const estado = c.estado === 'falta' ? ': <span class="fe-ck-selo">Falta</span> ' : `<span class="sr-only"> (${ESTADO[c.estado]})</span>: `;
    return `<li class="fe-ck fe-ck-${c.estado}"><span class="fe-ck-ic" aria-hidden="true">${ICONE[c.estado]}</span><span class="fe-ck-txt"><strong>${esc(c.rotulo)}</strong>${estado}${esc(c.texto)}.${resto ? `<span class="fe-ck-efeito">${esc(resto)}</span>` : ''}</span>${c.estado === 'falta' && c.ir ? irParaFichaHTML(c.ir, etapas) : ''}</li>`;
  };
  const faltaTxt = nFalta ? (nFalta === 1 ? 'Falta 1 item.' : `Faltam ${nFalta} itens.`) : 'Checklist completo.';
  const fora = foraDoProgramaFicha(os);
  const antes = fora ? ' Entregue antes de 01/10/2026: os efeitos do programa não valem para ela.' : '';
  const resumo = OPERACAO.encerradaERP(os) ? `Baixa do ERP: a ficha abre aqui, sem trava. ${faltaTxt}${antes}`
    : fin ? `${faltaTxt}${nFalta ? ' A O.S. continua finalizada.' : ''}${antes}`
    : `O que a O.S. leva para a pontuação e o efeito de cada item. O checklist não trava o Finalizar.${antes}`;
  const depois = regraDaFicha(os) && apuracaoDepoisFicha() ? `<p class="fe-ck-resumo fe-ck-depois">${esc(APURACAO_DEPOIS_FICHA)}</p>` : '';
  return `${tit}<p class="fe-ck-resumo">${esc(resumo)}</p>${depois}<ul class="fe-ck-lista">${lista.map(linha).join('')}</ul>`;
}
// O Finalizar do Fechamento (o miolo da seção #fe-final, repintado ao vivo): o botão primeiro, à vista sem rolar.
function finalFichaHTML(os) {
  const interno = isInterno(os), etapas = etapasDaFicha(os);
  const tit = `<h4 class="fe-bloco-tit" id="fe-final-tit">${interno ? 'Retirada' : 'Finalizar'}</h4>`;
  if (canceladaNaTela(os)) return tit + FINALIZAR_CANCELADA_HTML;
  const faltas = pendenciasFicha(os).filter(p => p.finalizar);
  const grupos = etapas.map(k => [k, faltas.filter(p => p.etapa === k)]).filter(([, xs]) => xs.length);
  const li = ([k, xs]) => `<li><span><strong>${esc(ETAPA_FICHA[k].nome)}:</strong> ${esc(xs.map(p => p.texto.replace(/^Para finalizar: /, '').replace(/\.$/, '')).join('; '))}.</span>${irParaFichaHTML(k, etapas)}</li>`;
  const botao = interno ? '<button class="btn-success w-100" id="btn-finalizar-interno" data-fech-finalizar="interno">📦 Cliente retirou: finalizar</button>'
    : '<button type="button" class="btn-primary w-100" data-fech-finalizar>🏁 Finalizar instalação</button>';
  return `${tit}<div class="edit-only">${botao}</div>${grupos.length ? `<p>Para finalizar, falta:</p><ul class="fe-faltas">${grupos.map(li).join('')}</ul>` : `<p>${interno ? 'Pronta para a retirada.' : 'Pronta para finalizar.'}</p>`}${interno ? '' : `<p class="fe-ck-mini">${esc(resumoChecklistFicha(os, 'abaixo'))}</p>`}`;
}
// O conteúdo da etapa Fechamento: o Finalizar, o checklist, a exceção de encerramento e o Status da entrega.
function fechamentoFichaHTML(os) {
  const fin = !!os.finalizadaEm, interno = isInterno(os);
  const fi = fin ? '' : finalFichaHTML(os), ck = checklistFichaHTML(os);
  _hostsFicha.set('fe-final', fi); _hostsFicha.set('fe-checklist', ck);
  const final = fin ? '' : `<section class="fe-bloco fe-final" id="fe-final" aria-labelledby="fe-final-tit">${fi}</section>`;
  const checklist = ck ? `<section class="fe-bloco fe-checklist" id="fe-checklist" aria-labelledby="fe-ck-tit">${ck}</section>` : '';
  const excecao = !interno && !fin && ['admin', 'pcp'].includes(STATE.user.papel)
    ? `<details class="cfg-grupo"><summary>Exceção de encerramento</summary><p>Use apenas quando não for possível obter a foto final ou a data do retorno. O motivo e o responsável ficam registrados.</p><label>Justificativa (mínimo 15 caracteres)<textarea data-f="justificativaConclusao">${esc(os.justificativaConclusao || '')}</textarea></label></details>` : '';
  const status = statusEntregaFichaHTML(os);
  _hostsFicha.set('fe-status', status);
  return `<div class="fe-fechamento">${final}${checklist}${excecao}</div><div class="fe-status" id="fe-status" tabindex="-1">${status}</div>`;
}
/* O resumo junto do Finalizar da Jornada (revisão da F23): o que falta para
   finalizar e quantos itens do checklist faltam, sem bloquear. Fica embaixo
   do botão: encolher não mexe em nada acima dele. */
function resumoFinalizarJornadaHTML(os) {
  if (!os || os.finalizadaEm || canceladaNaTela(os) || isInterno(os)) return '';
  const faltas = pendenciasFicha(os).filter(p => p.finalizar).map(p => p.texto.replace(/^Para finalizar: /, '').replace(/\.$/, ''));
  const n = faltas.length;
  return `<p class="fe-fin-faltas">${n ? `Para finalizar, ${n === 1 ? 'falta 1' : `faltam ${n}`}: ${esc(faltas.join('; '))}.` : 'Pronta para finalizar.'}</p>
    <p class="fe-ck-mini">${esc(resumoChecklistFicha(os, 'no Fechamento'))} <button type="button" class="btn-ghost btn-sm fe-ir" data-ir-etapa="fechamento" data-ir-foco="titulo">Ver o checklist</button></p>`;
}

/* TROCAR DE ETAPA NÃO REPINTA (revisão da F23). As seções já estão no DOM:
   a troca só esconde e mostra, acerta o stepper (aria-current) e o "Ir
   para" do próximo passo, grava a etapa e foca. O motivo digitado na
   correção do prazo e os recolhíveis abertos ficam como estavam. A etapa
   que chega com todos os blocos fechados abre o principal (o bloco pedido,
   se veio). O foco vai para o passo clicado, para o título da etapa ou, pelo
   selo do topo, para o Status da entrega. */
function irParaEtapaFicha(k, opt = {}) {
  const os = _modalDraft;
  if (!os || !etapasDaFicha(os).includes(k)) return false;
  const de = etapaAtualFicha(os);
  _etapaFicha.set(os.id, k);
  mostrarEtapaFicha(k, de);
  pintarPendenciasFicha();
  // O Status da entrega acompanha o que foi digitado nas outras etapas (a hora do retorno, por exemplo).
  if (k === 'fechamento' && typeof document !== 'undefined' && typeof document.getElementById === 'function') pintarHostFicha('fe-status', () => statusEntregaFichaHTML(os), ligarStatusEntregaDaFicha);
  const blocos = $$('#modal-os .card-fs').filter(d => d.dataset && ETAPA_DO_BLOCO[d.dataset.bloco] === k);
  const pedido = opt.bloco ? blocos.find(d => d.dataset.bloco === opt.bloco) : null;
  if (pedido) pedido.open = true;
  else if (blocos.length && !blocos.some(d => d.open)) blocos[0].open = true;
  focarEtapaFicha(k, opt.foco);
  return true;
}
function mostrarEtapaFicha(k, de) {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  $$('#modal-os .ficha-etapa').forEach(s => { s.hidden = !(s.dataset && s.dataset.etapaSec === k); });
  // A troca sem repintar (revisão da F23) também anima uma vez a etapa que chega (F24).
  if (typeof animarTrocaDeEtapa === 'function') animarTrocaDeEtapa(de);
  /* O "Ir para" do próximo passo some na etapa dele SEM sair do lugar: a
     caixa guarda a altura e o stepper não pula (revisão da F23, B1). */
  const ir = typeof document.getElementById === 'function' ? document.getElementById('fe-ir-pp') : null;
  if (!ir) return;
  const aqui = !!ir.dataset && ir.dataset.irEtapa === k;
  ir.classList.toggle('fe-invisivel', aqui);
  if (aqui) { ir.setAttribute('aria-hidden', 'true'); ir.setAttribute('tabindex', '-1'); }
  else { ir.removeAttribute('aria-hidden'); ir.removeAttribute('tabindex'); }
}
function focarEtapaFicha(k, foco) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const modal = document.getElementById('modal-os');
  if (foco === 'status') {
    const alvo = document.getElementById('fe-status');
    if (alvo) { try { alvo.scrollIntoView({ block: 'start' }); } catch {} if (typeof alvo.focus === 'function') try { alvo.focus({ preventScroll: true }); } catch {} }
    return;
  }
  const nav = modal && typeof modal.querySelector === 'function' ? modal.querySelector('.ficha-etapas-nav') : null;
  const cab = modal && typeof modal.querySelector === 'function' ? modal.querySelector('.modal-header') : null;
  if (foco !== 'passo' && nav && typeof nav.offsetTop === 'number') {
    const topo = Math.max(0, nav.offsetTop - (cab ? cab.offsetHeight : 0) - 8);
    if (modal.scrollTop > topo) modal.scrollTop = topo;
  }
  const alvo = foco === 'passo'
    ? [...$$('#ficha-etapas [data-ir-etapa]')].find(b => b.dataset && b.dataset.irEtapa === k)
    : document.getElementById('fe-tit-' + k);
  if (alvo && typeof alvo.focus === 'function') try { alvo.focus({ preventScroll: foco !== 'passo' }); } catch {}
}
function ligarEtapasDaFicha(raiz) {
  const r = raiz || $('#modal-os');
  if (!r || typeof r.querySelectorAll !== 'function') return;
  $$('[data-ir-etapa]', r).forEach(b => { b.onclick = () => irParaEtapaFicha(b.dataset.irEtapa, { foco: b.dataset.irFoco || 'titulo' }); });
  $$('[data-fech-finalizar]', r).forEach(b => { b.onclick = () => finalizarDaFicha(b.dataset.fechFinalizar === 'interno'); });
  // O atalho da ocorrência na Jornada abre o mesmo formulário do Status da entrega (revisão da F23).
  $$('#btn-jornada-ocorrencia', r).forEach(b => { b.onclick = () => { if (_modalDraft) registrarOcorrenciaEm(_modalDraft, gravarNaFichaF17, { fonte: 'ficha' }); }; });
}
/* A PENDÊNCIA AO VIVO: o campo de texto não repinta a ficha (o teclado não
   cai), então a mensagem ao lado de cada campo, o stepper, o Finalizar e o
   checklist do Fechamento e o resumo junto do Finalizar da Jornada se
   atualizam aqui, sem gravar nada (revisão da F23: digitar a Exceção de
   encerramento deixava a lista do que falta velha, logo abaixo do stepper
   dizendo "pronta"). Cada pedaço só é trocado quando muda. */
let _passosFichaHTML = '';   // o stepper pintado por último (renderModal e a pintura ao vivo)
const _hostsFicha = new Map();   // id do pedaço repintado ao vivo -> o HTML pintado por último
function pintarHostFicha(id, gerar, ligar) {
  const el = document.getElementById(id);
  if (!el) return;
  const h = gerar();
  if (_hostsFicha.get(id) === h) return;
  _hostsFicha.set(id, h);
  el.innerHTML = h;
  ligarEtapasDaFicha(el);
  if (typeof ligar === 'function') ligar();
}
/* O ALTO DA FICHA ACOMPANHA A FICHA (revisão da junção v144, B). Trocar de
   etapa não repinta a ficha (D3), e a caixa Retrabalho da Jornada só repinta
   as pendências: o selo do topo seguia "Em execução" e o Próximo passo
   seguia "7 pendências" com o Status da entrega, logo abaixo, dizendo
   "Retrabalho" e já 8 faltas. Os dois moram num pedaço próprio
   (#fe-selo-topo e #fe-pp), repintado aqui só quando muda.
   O selo é um botão (revisão da F23): leva ao Status da entrega no
   Fechamento, com o retorno antecipado, as ocorrências e o Cancelar O.S. */
function seloTopoFichaHTML(os) {
  const st = statusEntregaDe(os);
  return st ? `<button type="button" class="fe-selo" data-ir-etapa="fechamento" data-ir-foco="status" aria-label="${esc('Status da entrega: ' + (st.conferenciaSoGestao ? 'conferência só para a gestão' : st.rotulo) + '. Ver no Fechamento, com as ocorrências')}">${seloStatusEntregaHTML(st)}</button>` : '';
}
/* O próximo passo leva à etapa em que ele se faz. Na própria etapa o botão
   fica invisível, sem sair do lugar: a caixa não muda de altura e o
   stepper não pula ao trocar de etapa (revisão da F23). */
function proximoPassoFichaHTML(os) {
  const pp = proximoPasso(os);
  if (!pp) return '';
  const etapas = etapasDaFicha(os), etapaPP = ETAPA_DO_PASSO[pp.acao];
  const aquiPP = etapaPP === etapaAtualFicha(os);
  const irPP = etapaPP && etapas.includes(etapaPP)
    ? ` <button type="button" class="btn-ghost btn-sm fe-ir${aquiPP ? ' fe-invisivel' : ''}" id="fe-ir-pp" data-ir-etapa="${etapaPP}" data-ir-foco="titulo"${aquiPP ? ' aria-hidden="true" tabindex="-1"' : ''}>Ir para ${esc(ETAPA_FICHA[etapaPP].nome)}</button>` : '';
  return `<div class="prox-passo prox-passo-modal"><span class="prox-passo-tag">Próximo passo</span> <strong>${esc(pp.label)}</strong>${irPP}</div>`;
}
function pintarPendenciasFicha() {
  if (!_modalDraft || typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const os = _modalDraft;
  const pend = pendenciasFicha(os);
  $$('#modal-os [data-fmsg]').forEach(el => {
    const e = fmsgEstadoFicha(os, el.dataset.fmsg, pend);
    const feitaAntes = !!(el.classList && el.classList.contains('fe-msg-feita'));
    if (e.feita !== feitaAntes || el.textContent !== e.texto) {
      if (e.feita) el.innerHTML = fmsgReservaHTML(e.texto); else el.textContent = e.texto;
      if (el.classList) el.classList.toggle('fe-msg-feita', e.feita);
    }
  });
  // O stepper só é trocado quando o progresso muda (cada tecla passa por aqui).
  const nav = document.getElementById('ficha-etapas');
  const passos = passosEtapasHTML(os, etapasDaFicha(os), etapaAtualFicha(os));
  if (nav && passos !== _passosFichaHTML) { _passosFichaHTML = passos; nav.innerHTML = passos; ligarEtapasDaFicha(nav); }
  if (!os.finalizadaEm) pintarHostFicha('fe-final', () => finalFichaHTML(os));
  pintarHostFicha('fe-checklist', () => checklistFichaHTML(os));
  pintarHostFicha('fe-fin-jornada', () => resumoFinalizarJornadaHTML(os));
  pintarHostFicha('fe-selo-topo', () => seloTopoFichaHTML(os));
  pintarHostFicha('fe-pp', () => proximoPassoFichaHTML(os));
}

function renderModal() {
  const os = _modalDraft;
  const st = calcStatus(os);
  // O.S finalizada fica em somente-leitura: só permite reabrir (voltar status).
  const finalizada = !!os.finalizadaEm;
  const ro = !podeEditar() || finalizada;
  const done = blocosCompletos(os);
  const pct = fichaPercent(os);
  const interno = isInterno(os);
  // F23: as etapas que cabem a esta O.S. e a atual, lembrada por O.S. (a sincronização não volta à primeira).
  const etapas = etapasDaFicha(os);
  const etapa = etapaAtualFicha(os);
  _etapaFicha.set(os.id, etapa);

  // Régua do funil (o selo compacto) + próximo passo + tempos do processo.
  const histAtual = (Array.isArray(os.historico) ? os.historico : []).filter(h => h.etapa === st).slice(-1)[0];
  /* O LEAD TIME DA CANCELADA PARA NO CANCELAMENTO (item 19): o pedido conta
     até o dia em que foi cancelado, e não há "dias nesta etapa" (estado final). */
  const cancOS = st === 'cancelada' && typeof OPERACAO.cancelamentoDe === 'function' ? OPERACAO.cancelamentoDe(os) : null;
  const fimLT = cancOS && cancOS.em ? String(cancOS.em).slice(0, 10) : todayISO();
  const diasPedido = os.dataEntrada ? diasEntre(os.dataEntrada, fimLT)
                   : (os.criadoEm ? diasEntre(os.criadoEm, fimLT) : null);
  const diasEtapa = histAtual && histAtual.em ? diasEntre(histAtual.em, todayISO()) : null;
  const temposTags = [];
  if (diasPedido != null && diasPedido >= 0) temposTags.push(cancOS ? `⏱ cancelada ${diasPedido}d depois do pedido` : `⏱ ${diasPedido}d desde o pedido`);
  if (diasEtapa != null && diasEtapa >= 0 && !finalizada && st !== 'cancelada') temposTags.push(`📍 ${diasEtapa}d nesta etapa`);
  // O selo do status e o próximo passo: repintados ao vivo (pintarPendenciasFicha), sem repintar a ficha.
  const seloStatusBotao = seloTopoFichaHTML(os), ppHTML = proximoPassoFichaHTML(os);
  _hostsFicha.set('fe-selo-topo', seloStatusBotao); _hostsFicha.set('fe-pp', ppHTML);

  // Seletor de tipo do pedido (Interno / Externo)
  const tipoSelector = `
    <div class="tipo-selector edit-only" role="group" aria-label="Tipo de pedido">
      <button type="button" class="tipo-opt ${!interno ? 'active' : ''}" data-set-tipo="externo">🚚 Externo</button>
      <button type="button" class="tipo-opt ${interno ? 'active' : ''}" data-set-tipo="interno">🏬 Cliente retira</button>
    </div>`;

  /* Os blocos de sempre, cada um na sua etapa. Pedido interno (cliente
     retira) só tem Dados e Fechamento, onde fica o "Cliente retirou". */
  const corpo = {
    dados: `${finalizada ? '' : tipoSelector}${blocoPCP(os, ro, done.pcp)}${blocoItens(os, ro, done.itens)}`,
    equipe: interno ? '' : blocoAgenda(os, ro, done.agenda),
    divisao: etapas.includes('divisao') ? blocoDivisao(os, !!estadoDivisaoFicha(os)) : '',
    jornada: interno ? '' : blocoExec(os, ro, done.exec),
    fechamento: fechamentoFichaHTML(os)
  };

  $('#modal-os').innerHTML = `
    <div class="modal-header">
      <div style="flex:1">
        <div class="modal-title" id="modal-os-titulo">O.S ${esc(os.numero || '(nova)')} <span class="tipo-badge tipo-${interno ? 'interno' : 'externo'}">${interno ? '🏬 Cliente retira' : '🚚 Externo'}</span></div>
        <div class="modal-meta">Atualizado por ${esc(os.atualizadoPor || 'não informado')}${os.atualizadoEm ? ' · ' + new Date(os.atualizadoEm).toLocaleString('pt-BR') : ''}</div>
      </div>
      <span class="modal-status badge st-${st}">${os.conferenciasEntrega?.length && !canceladaNaTela(os)?esc(CONFERENCIA_ENTREGA.estado(os).rotulo):statusLabelDe(os, st)}</span>
      <button class="modal-close" id="modal-close-btn" aria-label="Fechar ficha da O.S.">×</button>
    </div>

    ${finalizada ? `
    <div class="finalizada-lock lock-allow">
      <span>🔒 O.S finalizada por <strong>${esc(os.finalizadoPor || 'não informado')}</strong>${os.finalizadaEm ? ' · ' + new Date(os.finalizadaEm).toLocaleString('pt-BR') : ''}. Somente leitura.</span>
      <button class="btn-ghost btn-sm" id="btn-reabrir-os">↩ Reabrir / voltar status</button>
    </div>` : ''}
    ${canceladaAvisoFichaHTML(os)}
    ${typeof pendenciaValorItemTopoHTML === 'function' ? pendenciaValorItemTopoHTML(os) : ''}

    <div class="ficha-resumo">
      <div class="ficha-funil" role="img" aria-label="Situação no funil: ${esc(statusLabelDe(os, st))}">${stepperHTML(os, true)}</div>
      <span class="fe-host" id="fe-selo-topo">${seloStatusBotao}</span>
      ${temposTags.length ? `<span class="modal-tempos">${temposTags.join(' · ')}</span>` : ''}
    </div>
    <div class="fe-host" id="fe-pp">${ppHTML}</div>

    <div class="ficha-pct">
      <div class="ficha-pct-bar"><div class="ficha-pct-fill" style="width:${pct}%"></div></div>
      <span class="ficha-pct-num">${pct}% preenchida</span>
    </div>

    <nav class="ficha-etapas-nav" aria-label="Etapas da ficha"><ol class="ficha-etapas" id="ficha-etapas">${_passosFichaHTML = passosEtapasHTML(os, etapas, etapa)}</ol></nav>
    <p class="fe-atalhos" title="Alt+1 a Alt+5 vão para a etapa; Ctrl+Enter (Cmd+Enter no Mac) avança; Esc fecha a ficha. Dentro de um campo, as teclas são do campo.">Atalhos: Alt+1 a Alt+5, Ctrl+Enter, Esc</p>
    ${etapas.map(k => secaoEtapaHTML(k, etapas, etapa, corpo[k])).join('')}

    ${typeof controleEntregaHTML === 'function' ? controleEntregaHTML(os) : ''}
    ${os.erpAlteracoes?.length ? `<details class="cfg-grupo"><summary>Histórico de atualização do Mubisys</summary>${os.erpAlteracoes.slice(-10).reverse().map(h => `<p><strong>${esc(new Date(h.em).toLocaleString('pt-BR'))}</strong><br>${h.campos.map(c => `${esc(c.campo)}: ${esc(c.antes ?? '—')} → ${esc(c.depois)}`).join('<br>')}</p>`).join('')}</details>` : ''}
    ${['admin','pcp'].includes(STATE.user.papel) ? `<details class="cfg-grupo lock-allow" id="os-auditoria"><summary>Histórico de alterações</summary><div class="os-auditoria-corpo"></div></details>` : ''}

    <div class="fs-body" style="padding:14px 16px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn-ghost btn-sm" id="modal-pdf">🖨 PDF da ficha</button>
      <button class="btn-ghost btn-sm" id="modal-wpp">💬 Enviar via WhatsApp</button>
      <button class="btn-primary btn-sm" id="modal-save" style="margin-left:auto">💾 Salvar O.S.</button>
      <!-- Excluir numa linha própria: colado no WhatsApp, um toque torto no tablet apagava a O.S. -->
      ${/* O pedido de revisão à gestão mora uma vez só, em Conferência e acompanhamento (U5 da auditoria de 12/10/2026). */''}
      ${['admin','pcp'].includes(STATE.user.papel) ? '<div class="edit-only" style="flex-basis:100%;margin-top:10px;padding-top:10px;border-top:1px solid var(--border)"><button class="btn-danger btn-sm" id="modal-delete">🗑 Excluir O.S</button></div>' : ''}
    </div>
  `;

  // Trava visual de edição quando finalizada (esconde .edit-only e bloqueia inputs).
  $('#modal-os').classList.toggle('os-locked', finalizada);

  // Abre por padrão o bloco mais relevante para a etapa atual (quem está na rua
  // quase sempre quer "Execução"; quem está no PCP quer "PCP"). reRenderModalKeepOpen
  // preserva o que o usuário abrir/fechar depois.
  const blocosDisponiveis = $$('#modal-os .card-fs').map(d => d.dataset.bloco);
  let blocoAlvo = blocoRelevante(os, st, interno);
  // Se o usuário clicou num botão de etapa do card, abre direto naquele bloco.
  if (_modalBlocoForcado && blocosDisponiveis.includes(_modalBlocoForcado)) {
    blocoAlvo = _modalBlocoForcado;
  }
  _modalBlocoForcado = null;
  $$('#modal-os .card-fs').forEach(d => { d.open = (d.dataset.bloco === blocoAlvo); });
  // F23: a etapa ativa sem bloco aberto (a cancelada em Dados, por exemplo) abre o primeiro dela.
  const daEtapa = $$('#modal-os .card-fs').filter(d => ETAPA_DO_BLOCO[d.dataset.bloco] === etapa);
  if (daEtapa.length && !daEtapa.some(d => d.open)) daEtapa[0].open = true;

  bindModalEvents(os, ro);
  ligarEtapasDaFicha();
  ligarEquipeDaFicha(ro);
  ligarHistoricoAlteracoes(os);
  ligarStatusEntregaDaFicha();
}

/* ── HISTÓRICO DE ALTERAÇÕES DA O.S. (diário do servidor, F03) ─────────────
   Quem mudou o quê, e quando: o servidor escreve (o autor é o crachá, não o
   aparelho) e só a gestão lê. Carrega SOB DEMANDA, ao abrir a seção, e fica
   só na memória desta ficha aberta: nada vai para o localStorage. A ficha se
   repinta a cada campo editado; o estado guardado aqui faz a seção voltar
   aberta e com o que já carregou, sem nova ida ao servidor. */
let _audOS = null;   // { osId, aberto, carregando, entradas, cortado, offline, erro }
const AUD_ROTULOS = {
  equipe: 'Equipe', veiculo: 'Veículo',
  'instalacao.data': 'Data da instalação', 'instalacao.periodo': 'Período', 'instalacao.hora': 'Hora', 'instalacao.duracaoDias': 'Duração (dias)',
  previsaoEntrega: 'Previsão de entrega', valorTotal: 'Valor total', itens: 'Itens', 'itens.entregas': 'Entrega por item',
  liberadoPCP: 'Liberada pelo PCP', confirmacao: 'Confirmação do cliente', carroLiberado: 'Carro liberado',
  horaSaida: 'Hora de saída', horaRetorno: 'Hora de retorno', saidaEm: 'Saída registrada', retornoEm: 'Retorno registrado',
  fotosCheckinIds: 'Fotos de antes', fotosRetornoIds: 'Fotos de depois', layoutFotoId: 'Layout',
  retornoConf: 'Conferência da volta', voltaEquipe: 'Limpeza do carro (equipe)', excecaoConclusao: 'Exceção de encerramento',
  finalizadaEm: 'Finalizada em', finalizadoPor: 'Finalizada por', reabertaEm: 'Reaberta em', reabertaPor: 'Reaberta por',
  finalizadaPorCampo: 'Finalizada pelo celular (declarada)',
  entregaLancada: 'Entrega lançada', retrabalho: 'Retrabalho', causa: 'Causa', causaRaiz: 'Causa raiz', etapaOrigem: 'Etapa de origem',
  etapaOrigemLog: 'Troca da etapa de origem (com motivo)',
  tipo: 'Tipo', numero: 'Número da O.S.', baixaAutoERP: 'Baixa pelo ERP', justificativaConclusao: 'Justificativa da conclusão',
  prazoCombinado: 'Prazo combinado', retornoPrevisto: 'Retorno previsto', retornoConferido: 'Chegada conferida do carro', chegadasConferidas: 'Chegadas conferidas por dia',
  agendaLog: 'Histórico de remarcações', origemPDF: 'Lida do PDF do ERP',
  alocacao: 'Divisão da equipe', alocacaoLog: 'Histórico da divisão', cancelamento: 'Cancelamento da O.S.',
  ocorrencias: 'Ocorrências', abonos: 'Abonos',
  apagado: 'Excluída',
  // A foto apagada pela gestão, com o motivo (A2; revisão da onda-w1-backup, S2).
  foto: 'Foto', motivo: 'Motivo',
  // O valor das entregas conferidas que mudou pelo rateio (revisão da onda acabamento, D1), em centavos.
  valorConferido: 'Valor das entregas conferidas',
  // Os itens com valor que a gravação de quem não vê valores repôs (M19, onda acabamento).
  'itens.valores': 'Valores dos itens',
  /* Os campos da ficha que só a edição recusada (M18) traz ao Histórico: ela
     guarda tudo o que o envio mudava, e o nome interno ("obsTecnicas") não é
     de gente (revisão da onda acabamento, U2). */
  cliente: 'Cliente', contato: 'Contato', endereco: 'Endereço', whatsapp: 'WhatsApp', servico: 'Serviço', vendedor: 'Vendedor',
  obsTecnicas: 'Obs técnicas', obsPCP: 'Observação do PCP', obsAgenda: 'Observação da agenda', responsavelPCP: 'Responsável no PCP',
  responsavelEtapa: 'Responsável pela etapa', problema: 'Problema', confCanal: 'Canal da confirmação', confHora: 'Hora da confirmação',
  confObs: 'Observação da confirmação', confPor: 'Confirmado por', confAcompanha: 'Quem acompanha', confAcompanhaContato: 'Contato de quem acompanha',
  kmSaida: 'Km na saída', kmRetorno: 'Km no retorno', osOriginal: 'O.S. original', dataEntrada: 'Data de entrada', dataRetrabalho: 'Data do retrabalho',
  dataResolvido: 'Data em que foi resolvido', resolvidoPor: 'Resolvido por', checkout: 'Encerramento na obra', acesso: 'Acesso', fixacao: 'Fixação',
  ferramentas: 'Ferramentas', suprimentos: 'Suprimentos',
  /* Os campos de gente que ainda saíam com o nome interno no Histórico
     (baixa da verificação da v172), e o vínculo da equipe (linha Baixa da
     auditoria de 11/10/2026: o vínculo não ia ao diário). */
  aptoEm: 'Liberada pelo PCP em', aptoPor: 'Liberada pelo PCP por', arquivadaEm: 'Arquivada em', carroLiberadoEm: 'Carro liberado em',
  carroLiberadoPor: 'Carro liberado por', checkinGPS: 'Local ao chegar (GPS)', confEm: 'Confirmação do cliente em', fotosTiradas: 'Fotos tiradas',
  equipeVinculada: 'Equipe cadastrada da entrega'
};
// Por dentro dos campos que são objeto (conferência da volta, limpeza do
// carro, exceção, entrega lançada, baixa do ERP): rótulo em português. O ID
// interno de quem conferiu não aparece; o nome já diz quem foi.
const AUD_SUBROTULOS = {
  carroLimpo: 'Carro limpo', carroArrumado: 'Carro arrumado', equipamentosOk: 'Equipamentos ok', semAvaria: 'Sem avaria',
  obs: 'Observação', dia: 'Dia', veiculo: 'Veículo', motivo: 'Motivo', data: 'Data', status: 'Situação',
  por: 'Por', em: 'Em', recebidoEm: 'Recebido em', confirmadoPor: 'Confirmado por', fotos: 'Fotos',
  descartada: 'Recusada', hora: 'Hora', fonte: 'Origem',
  // O local ao chegar (checkinGPS).
  lat: 'Latitude', lng: 'Longitude', precisao: 'Precisão (m)'
};
// porConta (o login de quem lançou a entrega) também: "Por conta" leria outra coisa.
const AUD_SUBOCULTAS = new Set(['porId', 'porConta', 'desfeitoPorId', 'desfeitoPorConta']);
const AUD_PAPEIS = { maquina: 'integração' };
function audTexto(v) {
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  const t = String(v);
  if (t === 'nao') return 'não';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t) && Number.isFinite(Date.parse(t))) return new Date(t).toLocaleString('pt-BR');
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  return t;
}
const AUD_ACOES = { criar: 'Criou a O.S.', alterar: 'Alterou', excluir: 'Excluiu a O.S.', restaurar: 'Restaurou a O.S.', configuracao: 'Alterou a configuração',
  descartar: 'Tentou alterar a divisão da equipe (recusado)', 'foto-apagada': 'Apagou a foto (prova da entrega), com motivo',
  'valor-conferido': 'O valor das entregas conferidas mudou (o rateio usa o valor de cada item e o valor total da O.S.)',
  /* A edição que chegou depois da exclusão (M18) e os valores que a gravação
     de quem não vê valores repôs (M19), com nome de gente (revisão da onda
     acabamento, U2): sem rótulo, as duas liam "Alterou". */
  'edicao-recusada': 'Edição recusada: a O.S. estava excluída; nada foi gravado',
  'repor-valores': 'Valores dos itens repostos: quem gravou não muda valor, e os valores gravados ficaram',
  'vincular-equipe': 'Vinculou a entrega a uma equipe cadastrada' };
/* O texto de um campo da entrada do Histórico (a ficha e Entregas por O.S.
   usam o mesmo). A edição recusada diz o que a pessoa TENTOU mudar (nada foi
   gravado); a reposição de valores diz quais itens voltaram com o valor e de
   quais itens novos o valor não entrou (só os rótulos, sem R$). */
function audCampoTexto(c, a) {
  const antes = a && a.antes ? a.antes[c] : undefined, depois = a && a.depois ? a.depois[c] : undefined;
  if (a && a.acao === 'repor-valores' && c === 'itens.valores') {
    const d = a.depois && typeof a.depois === 'object' ? a.depois : {};
    const nomes = x => (Array.isArray(x) ? x : []).filter(v => typeof v === 'string' && v.trim()).join(', ');
    const partes = [nomes(d.repostos) ? 'voltaram com o valor gravado: ' + nomes(d.repostos) : '', nomes(d.semValor) ? 'item novo sem o valor enviado (só a gestão grava valor): ' + nomes(d.semValor) : ''].filter(Boolean);
    return partes.join(' · ') || 'os valores gravados ficaram';
  }
  if (a && a.acao === 'edicao-recusada') return `tentou mudar de ${audValor(c, antes)} para ${audValor(c, depois)} (não gravado)`;
  return `${audValor(c, antes)} → ${audValor(c, depois)}`;
}
/* A DIVISÃO DA EQUIPE (F08) no histórico: cada pessoa com o percentual FINAL
   (o nome pela régua de hoje, nunca o ID de quem gravou), a equipe e as
   marcas. A recusa mostra o motivo e o que foi proposto. */
const AUD_ACOES_DIVISAO = { criar: 'criou', alterar: 'alterou', limpar: 'limpou', desatualizar: 'ficou desatualizada', reatualizar: 'voltou a valer', conferir: 'conferida no RH' };
function audDivisao(v) {
  const grupos = Array.isArray(v && v.grupos) ? v.grupos : [];
  const finais = typeof DIVISAO !== 'undefined' && DIVISAO && typeof DIVISAO.finais === 'function' ? DIVISAO.finais({grupos})
    : (Array.isArray(v && v.final) ? v.final.filter(f => f && typeof f === 'object' && Number.isFinite(f.cota)) : []);
  const pct = c => (c / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  const pessoas = finais.map(f => `${OPERACAO.nomePessoa(f.pessoaId)} ${pct(f.cota)}`).join(', ');
  const equipes = typeof STORE !== 'undefined' && STORE.getCFG ? (((STORE.getCFG() || {}).performancePCP || {}).equipes || []) : [];
  const nomes = grupos.map(g => g && g.equipeId ? String((equipes.find(e => e && e.id === g.equipeId) || {}).nome || '') : '').filter(Boolean);
  const marcas = [v && v.manual ? 'editada à mão' : '', v && v.desatualizada ? 'desatualizada' : '', v && v.conferirRH ? 'pessoas a conferir no RH' : ''].filter(Boolean);
  return [nomes.length ? nomes.join(' + ') : '', pessoas || '(sem pessoas)', ...marcas].filter(Boolean).join(' · ');
}
const AUD_ORIGENS = { tela: 'pela tela da gestão', toque: 'pelo celular da equipe', maquina: 'pela integração' };
function audValor(campo, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '(vazio)';
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (campo === 'valorTotal' && Number.isFinite(Number(v))) return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  if (campo === 'valorConferido' && Number.isInteger(v)) return (v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  if (campo === 'equipe' && Array.isArray(v)) return v.map(n => OPERACAO.nomePessoa(n)).join(', ');
  if (campo === 'tipo') return v === 'interno' ? 'Cliente retira' : v === 'externo' ? 'Externo' : String(v);
  if (campo === 'alocacao' && v && typeof v === 'object') {
    if (v.descartada != null) return 'Recusada: ' + String(v.descartada || 'sem motivo') + (Array.isArray(v.grupos) && v.grupos.length ? ' · proposta: ' + audDivisao(v) : '');
    return audDivisao(v);
  }
  if (campo === 'alocacaoLog' && v && typeof v === 'object' && !Array.isArray(v)) {
    const n = Number(v.linhas) || 0;
    const novas = (Array.isArray(v.novas) ? v.novas : []).filter(e => e && typeof e === 'object')
      .map(e => [AUD_ACOES_DIVISAO[e.acao] || 'mudou', e.por ? 'por ' + e.por : ''].filter(Boolean).join(' '));
    return `${n} ${n === 1 ? 'registro' : 'registros'}` + (novas.length ? ` (novo: ${novas.join('; ')})` : '');
  }
  // Entrega por item (E3): quantas marcas, e uma linha por marca nova (sem R$).
  if (campo === 'itens.entregas' && v && typeof v === 'object' && !Array.isArray(v)) {
    const n = Number(v.marcas) || 0;
    const tipos = { entregue: 'entregue', retirado: 'retirado', problema: 'problema', cancelado: 'item cancelado', desfeito: 'marca desfeita', conferido: 'declaração conferida' };
    const novos = (Array.isArray(v.novos) ? v.novos : []).filter(l => l && typeof l === 'object')
      .map(l => [l.item ? 'item ' + l.item : 'item', tipos[l.tipo] || String(l.tipo || ''), Number.isInteger(l.qtde) ? l.qtde + (l.qtde === 1 ? ' unidade' : ' unidades') : '',
        l.dia ? 'em ' + audTexto(l.dia) : '', l.declarado || l.via === 'toque' ? '(declarado pela equipe)' : '', l.motivo ? 'motivo: ' + l.motivo : ''].filter(Boolean).join(' '));
    return `${n} ${n === 1 ? 'marca' : 'marcas'}` + (novos.length ? ` (${novos.length === 1 ? 'nova' : 'novas'}: ${novos.join('; ')})` : '');
  }
  if (campo.startsWith('fotos') && Array.isArray(v)) return v.length + (v.length === 1 ? ' foto' : ' fotos');
  /* F17: quantas havia, as novas e as que ganharam carimbo (anulada, revogado). */
  if ((campo === 'ocorrencias' || campo === 'abonos') && v && typeof v === 'object' && !Array.isArray(v)) {
    const n = Number(v.itens) || 0, nome = campo === 'abonos' ? ['abono', 'abonos'] : ['ocorrência', 'ocorrências'];
    const linha = x => campo === 'abonos'
      ? `${x.revogadoEm ? 'revogado' + (x.revogadoPor ? ' por ' + x.revogadoPor : '') : 'abono' + (x.por ? ' de ' + x.por : '')}${x.tipo ? ' (' + String(x.tipo).replace('_', ' ') + ')' : ''}${x.motivo && !x.revogadoEm ? ': ' + x.motivo : ''}`
      : `${x.anulada ? 'anulada' + (x.anulada.por ? ' por ' + x.anulada.por : '') : TIPOS_MANUAIS_TXT[x.tipo] || x.tipo}${x.item ? ': ' + x.item : ''}${x.obs && !x.anulada ? ' (' + x.obs + ')' : ''}`;
    const xs = [...(Array.isArray(v.novos) ? v.novos : []), ...(Array.isArray(v.mudados) ? v.mudados : [])].filter(x => x && typeof x === 'object').map(linha);
    return `${n} ${n === 1 ? nome[0] : nome[1]}` + (xs.length ? ` (${xs.join('; ')})` : '');
  }
  // F16: "cancelada por Ana: cliente desistiu" / "desfeito por Bia em 30/09 (era: ...)".
  if (campo === 'cancelamento' && v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.ativo === false) return `cancelamento desfeito${v.desfeitoPor ? ' por ' + v.desfeitoPor : ''}${v.desfeitoEm ? ' em ' + audTexto(v.desfeitoEm) : ''}${v.motivo ? ' (o motivo era: ' + v.motivo + ')' : ''}`;
    return `cancelada${v.por ? ' por ' + v.por : ''}${v.motivo ? ': ' + v.motivo : ''}`;
  }
  // F15: um dia por linha ("30/09: saída 08:00, retorno 17:00").
  if (campo === 'retornoPrevisto') return (Array.isArray(v) ? v : [v]).filter(e => e && typeof e === 'object')
    .map(e => `${audTexto(e.dia)}: ${e.saida ? 'saída ' + e.saida + ', ' : ''}retorno ${e.hora || '(vazio)'}`).join(' | ') || '(vazio)';
  if (campo === 'prazoCombinado' && v && typeof v === 'object') {
    if (v.fonte === OPERACAO.PRAZO_SEM_AGENDA) return 'sem prazo' + (v.motivo ? ' · ' + v.motivo : '');
    return [audTexto(v.data), v.fonte === 'correcao' ? 'corrigido' + (v.motivo ? ': ' + v.motivo : '')
      : v.lidoDe ? 'primeira data agendada, lida da versão gravada' : 'primeira data agendada'].join(' · ');
  }
  // Histórico de remarcações: quantas, e a última ("30/09/2026 para 02/10/2026").
  if (campo === 'agendaLog' && Array.isArray(v)) {
    const xs = v.filter(e => e && typeof e === 'object');
    const u = xs[xs.length - 1];
    return `${xs.length} ${xs.length === 1 ? 'remarcação' : 'remarcações'}` + (u ? `, a última de ${u.de ? audTexto(u.de) : 'sem data'} para ${u.data ? audTexto(u.data) : 'sem data'}` : '');
  }
  if (Array.isArray(v) && v.every(x => typeof x !== 'object' || x === null)) return v.map(audTexto).join(', ');
  if (campo === 'itens' && Array.isArray(v)) return v.map(it => [it && (it.descricao || it.item), it && it.statusInst, it && it.subtotal != null && it.subtotal !== '' ? 'R$ ' + it.subtotal : ''].filter(Boolean).join(' · ')).join(' | ');
  // Objeto: só o que tem valor, em uma linha, com rótulo em português. O
  // diário guarda o objeto inteiro.
  const rotulo = k => AUD_SUBROTULOS[k] || (k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase());
  const plano = o => Object.entries(o || {})
    .filter(([k, x]) => !AUD_SUBOCULTAS.has(k) && x != null && x !== '' && !(Array.isArray(x) && !x.length) && (typeof x !== 'object' || (k === 'fotos' && Array.isArray(x))))
    .map(([k, x]) => rotulo(k) + ': ' + (k === 'fotos' ? x.length : audTexto(x))).join(', ');
  return typeof v === 'object' ? (plano(v) || '(vazio)') : audTexto(v);
}
function htmlHistoricoAlteracoes(st) {
  if (!st || st.carregando) return '<p class="text-muted">Carregando o histórico…</p>';
  if (st.offline) return '<p class="text-muted">Sem conexão. O histórico fica no servidor: feche e abra a seção de novo quando houver sinal.</p>';
  if (st.erro) return `<p class="text-muted">Não foi possível carregar o histórico: ${esc(st.erro)}</p><button type="button" class="btn-ghost btn-sm" data-aud-recarregar>Tentar de novo</button>`;
  const entradas = Array.isArray(st.entradas) ? st.entradas : [];
  const recarregar = '<button type="button" class="btn-ghost btn-sm" data-aud-recarregar>Atualizar</button>';
  // Zero não é "ninguém mexeu": o diário só existe a partir desta versão.
  if (!entradas.length) return `<p class="text-muted">Nenhuma alteração registrada. O histórico começou a ser gravado nesta versão; o que foi feito antes dela não aparece aqui.</p>${recarregar}`;
  const linhas = entradas.map(a => {
    const autor = a.autor || {};
    const quem = [autor.nome || autor.login || 'Sem autor', autor.papel ? `(${AUD_PAPEIS[autor.papel] || autor.papel})` : ''].filter(Boolean).join(' ');
    const quando = a.em && Number.isFinite(Date.parse(a.em)) ? new Date(a.em).toLocaleString('pt-BR') : '';
    const campos = (a.campos || []).map(c => `<li><strong>${esc(AUD_ROTULOS[c] || c)}</strong>: ${esc(audCampoTexto(c, a))}</li>`).join('');
    return `<div class="aud-entrada"><p><strong>${esc(quando)}</strong> · ${esc(quem)} ${esc(AUD_ORIGENS[a.origem] || '')}<br>${esc(AUD_ACOES[a.acao] || 'Alterou')}</p><ul>${campos}</ul></div>`;
  }).join('');
  return linhas + (st.cortado ? '<p class="text-muted">Mostrando as 500 alterações mais recentes.</p>' : '') + recarregar;
}
function ligarHistoricoAlteracoes(os) {
  const det = $('#os-auditoria');
  if (!det || !os) return;
  if (!_audOS || _audOS.osId !== os.id) _audOS = { osId: os.id, aberto: false, entradas: null };
  const st = _audOS;
  const pintar = () => {
    const corpo = $('#os-auditoria .os-auditoria-corpo');
    if (!corpo || _audOS !== st) return;
    corpo.innerHTML = htmlHistoricoAlteracoes(st);
    $$('[data-aud-recarregar]', corpo).forEach(b => { b.onclick = () => { st.entradas = null; st.erro = ''; carregar(); }; });
  };
  const carregar = async () => {
    if (st.carregando) return;
    st.carregando = true; st.erro = ''; st.offline = false; pintar();
    try {
      const r = await STORE.auditoriaOS(os.id);
      st.offline = !!r.offline; st.entradas = r.offline ? null : r.entradas; st.cortado = !!r.cortado;
    } catch (e) {
      st.erro = (e && e.message) || 'erro desconhecido';
    } finally {
      st.carregando = false;
    }
    pintar();
  };
  det.addEventListener('toggle', () => {
    st.aberto = det.open;
    if (det.open && !st.entradas && !st.carregando) carregar();
  });
  if (st.aberto) { det.open = true; pintar(); }
}

/* ── Bloco 1: PCP & Cliente ──────────────────────────────────────────────── */
function blocoPCP(os, ro, done) {
  const lib = os.liberadoPCP;
  const cfg = STORE.getCFG();
  // Dados do pedido (vindos do Mubisys) ficam estáticos: Nº O.S, Serviço,
  // Cliente, Vendedor e Data de entrada. O.S manual continua editável.
  const lockPed = os.origemMubisys ? 'readonly' : '';
  const respOpts = (cfg.responsaveis || []).map(r => `<option ${os.responsavelPCP === r ? 'selected' : ''}>${esc(r)}</option>`).join('');
  // se o valor atual não está na lista (ex.: importado), mantém como opção
  const respExtra = os.responsavelPCP && !(cfg.responsaveis || []).includes(os.responsavelPCP)
    ? `<option selected>${esc(os.responsavelPCP)}</option>` : '';
  return `
  <details class="card-fs ${done ? 'done' : ''}" data-bloco="pcp">
    <summary>PCP &amp; Cliente ${done ? '<span class="sum-check">✓ completo</span>' : ''}</summary>
    <div class="fs-body">
      <div class="field-row">
        <div class="field"><label>Nº O.S</label><input data-f="numero" value="${esc(os.numero)}" ${lockPed}${fmsgAttr('numero')}>${fmsgHTML(os, 'numero')}</div>
        <div class="field"><label>Serviço (Ref.)</label><input data-f="servico" list="dl-servicos" value="${esc(os.servico)}" placeholder="tipo de instalação" ${lockPed}>
          <datalist id="dl-servicos">${tiposServicoHist().map(s=>`<option value="${esc(s)}">`).join('')}</datalist>
        </div>
      </div>
      ${(() => {
        // O ERP sempre emite uma O.S nova para o retrabalho ("RETRABALHO - ...").
        // Esta é a ponte: a O.S filha aponta a original, e é a viagem DELA
        // (saída/retorno, km) que vira o custo do retrabalho na aba. Fica no
        // bloco 1 porque a filha nasce "aguardando produção" -- e é aí que
        // alguém a liga à original, não na execução.
        const ehFilha = /^\s*retrab/i.test(os.servico || '') || !!os.osOriginal;
        const mesmoCliente = (STORE.getAllOS() || []).filter(o => o.id !== os.id && o.numero && normNome(o.cliente) && normNome(o.cliente) === normNome(os.cliente))
          .sort((a, b) => String(b.numero).localeCompare(String(a.numero))).slice(0, 12);
        return `<div class="field ${ehFilha ? '' : 'field-discreto'}"><label>🔁 Esta O.S é retrabalho da O.S nº <span class="text-muted">(o ERP emite uma O.S nova; aponte a original)</span></label>
          <input data-f="osOriginal" list="os-orig-${esc(os.id)}" inputmode="numeric" value="${esc(os.osOriginal || '')}" placeholder="${ehFilha ? 'nº da O.S original' : 'só se for retrabalho'}">
          <datalist id="os-orig-${esc(os.id)}">${mesmoCliente.map(o => `<option value="${esc(o.numero)}">${esc(o.numero)} · ${esc((o.servico || '').slice(0, 40))}</option>`).join('')}</datalist>
          ${os.osOriginal ? (() => { const xs = originaisPorNumero(os.osOriginal, os.id);
            return os.osOriginalId && xs.some(o => o.id === os.osOriginalId) ? '<small class="text-muted" data-os-original="ligada">Ligada à O.S. original pelo ID.</small>'
              : xs.length > 1 ? '<small class="text-muted" data-os-original="varias">Há mais de uma O.S. com este número: a medição do retrabalho pede a escolha.</small>'
              : !xs.length ? '<small class="text-muted" data-os-original="nenhuma">A O.S. original não está neste aparelho: busque-a em Arquivados para ligar pelo ID.</small>' : ''; })() : ''}
        </div>`;
      })()}
      <div class="field"><label>Cliente <span class="req">*</span></label><div class="cli-campo"><input data-f="cliente" value="${esc(os.cliente)}" ${lockPed}${fmsgAttr('cliente')}>${fmsgHTML(os, 'cliente')}${lockPed ? '' : '<div class="cli-sug" id="cli-sug" role="listbox" aria-label="Clientes que já existem" hidden></div>'}</div></div>
      <div class="field-row">
        <div class="field"><label>Contato</label><input type="text" data-f="contato" value="${esc(os.contato)}"></div>
        <div class="field"><label>WhatsApp <span class="req">*</span></label><input type="tel" inputmode="tel" data-f="whatsapp" data-mask="tel" value="${esc(maskTel(os.whatsapp))}" placeholder="(00) 00000-0000">
          ${(() => {
            const dig = String(os.whatsapp || '').replace(/\D/g,'');
            // BR: 10 (fixo) ou 11 (celular). Aceita também 12-13 se já vier com DDI.
            if (dig.length < 10) return os.whatsapp ? '<span class="foto-hint" title="WhatsApp incompleto">⚠ número curto</span>' : '';
            const sem55 = (dig.startsWith('55') && dig.length > 11) ? dig : '55' + dig;
            return `<a class="inline-link" target="_blank" href="https://wa.me/${esc(sem55)}">Abrir Zap ↗</a>`;
          })()}
        </div>
      </div>
      <div class="field"><label>Endereço</label><input data-f="endereco" value="${esc(os.endereco)}">
        ${os.endereco ? `<a class="inline-link" target="_blank" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(os.endereco)}">Ver no Mapa ↗</a>` : ''}
      </div>
      <div class="field-row3">
        <div class="field"><label>Data entrada</label><input type="date" data-f="dataEntrada" value="${esc(os.dataEntrada)}" ${lockPed}></div>
        <div class="field"><label>Responsável PCP *</label>
          <select data-f="responsavelPCP"${fmsgAttr('responsavelPCP')}><option value="">Selecionar</option>${respOpts}${respExtra}</select>${fmsgHTML(os, 'responsavelPCP')}
        </div>
        <div class="field"><label>Vendedor</label><input data-f="vendedor" value="${esc(os.vendedor)}" ${lockPed}></div>
      </div>
      <div class="field"><label>Observação (PCP)</label><textarea data-f="obsPCP">${esc(os.obsPCP)}</textarea></div>
      <div class="field">
        <label>Layout (JPG)</label>
        <div class="foto-box" data-foto-single="layoutFotoId">
          ${os.layoutFotoId ? `<img data-foto-img="${esc(os.layoutFotoId)}" alt="layout">` : '<span class="foto-hint">📎 Toque para anexar ou 📷 fotografar o layout</span>'}
          <input type="file" accept="image/*" data-foto-input="layoutFotoId" ${ro ? 'disabled' : ''}>
        </div>
      </div>
      <div class="edit-only">
        ${lib
          ? `<div class="liberar-status">✓ Liberado para instalação por ${esc(os.aptoPor || 'não informado')}${os.aptoEm ? ' · ' + new Date(os.aptoEm).toLocaleDateString('pt-BR') : ''}
               <button class="btn-xs btn-ghost" id="btn-cancelar-liberar" style="margin-left:auto">Cancelar</button></div>`
          : `<button class="btn-liberar" id="btn-liberar"${fmsgAttr('liberar')}>✓ Liberar para instalação</button>`}
      </div>
      ${fmsgHTML(os, 'liberar')}
    </div>
  </details>`;
}

/* ── Bloco 2: Serviço & Itens ────────────────────────────────────────────── */
/* O ITEM DO CLIQUE (E1): pelo código do item quando a linha tem código; o
   código que saiu da lista não cai no item que ficou na mesma posição. Item
   antigo, ainda sem código, vai pela posição, como antes. */
function itemDoDraft(lista, idx, uid) {
  const itens = Array.isArray(lista) ? lista : [];
  if (uid) return itens.find(it => it && it.uid === uid) || null;
  return itens[+idx] || null;
}
// Item manual novo: número = maior existente + 1 (length+1 duplicava após
// remoções) e código próprio do aparelho (E1).
function novoItemManual(lista) {
  const prox = Math.max(0, ...(lista || []).map(i => parseInt(i && i.item, 10) || 0)) + 1;
  // O valor nasce vazio (revisão da F24, A1): o "0,00" escrito no campo virava 1500,00 com um clique no meio.
  return { uid: novoUidItemSeguro(), item: String(prox), descricao: '', medidas: '', qtde: '1', valorUnit: '', subtotal: 0, pronto: false, reprovado: false, motivoReprovado: '', manual: true };
}

/* ── ENTREGA POR ITEM NA FICHA E NO CARD (E4, 30/09/2026) ──────────────────
   A regra (quem marca, saldo, dia, teto) é do motor ENTREGA_ITEM, a mesma
   cópia que a porta do servidor usa (E2/E3): a parte maior que o saldo é
   recusada aqui com a frase que o servidor daria. Decisões do dono: marca-se
   o item inteiro, e "Entregar parte" só aparece quando a quantidade é um
   número inteiro maior que 1; admin, pcp e operação com senha marcam;
   cancelar e desfazer são só de admin e pcp. O celular (E5: crachá sem senha
   e montagem com senha) só entrega e retira, e a marca dele é DECLARADA: o
   selo diz "declarado pela equipe", à parte de "entregue", até a conferência
   do Fechar o dia (F14). Nenhuma marca mostra R$: o valor por item é conta
   do servidor (E6). Sem o entrega-item.js (cache misto de versões), a ficha
   abre como antes, sem a coluna. */
const temMotorEntrega = () => typeof ENTREGA_ITEM !== 'undefined' && !!ENTREGA_ITEM && typeof ENTREGA_ITEM.validarEvento === 'function';
// O dia da marca no calendário da fábrica (o servidor recusa dia depois de hoje em São Paulo).
const hojeEntrega = () => ENTREGA_ITEM.diaSP(Date.now());
function papelEntrega() {
  if (typeof crachaEhToque === 'function' && crachaEhToque()) return 'toque';
  return String((STATE.user || {}).papel || '');
}
/* AS MARCAS ANTIGAS POR ITEM SÃO SÓ LEITURA (D-016, "vale a conferencia";
   M13, onda acabamento): a ficha não oferece mais Entregar tudo, parte,
   Retirado, Problema, Cancelar item nem Desfazer, e o Finalizar não marca o
   saldo. A marca gravada continua lida (o selo, o saldo, o resumo). A
   entrega se confere em "Conferir itens e equipe". A chave é a do motor,
   desligada nas duas cópias (ENTREGA_ITEM.MARCAS_NOVAS). */
function podeMarcarEntrega(tipo) {
  return temMotorEntrega() && ENTREGA_ITEM.MARCAS_NOVAS === true && podeEditar() && ENTREGA_ITEM.podeMarcar(papelEntrega(), tipo);
}
/* PARA ONDE A FICHA MANDA quando as marcas por item são só leitura (D-016;
   revisão da onda acabamento, U4): "desfaça a marca", "Cancelar item" e
   "Avise o PCP" (dito ao próprio PCP) apontavam para ações que sumiram. A
   gestão confere (ou revisa e anula a parcial) em "Conferir itens e equipe";
   quem não é gestão ouve quem faz e onde. Com as marcas ligadas (os testes do
   legado), as frases de antes. */
const marcasSoLeituraFicha = () => !(typeof ENTREGA_ITEM !== 'undefined' && ENTREGA_ITEM.MARCAS_NOVAS === true);
const gestaoDaFicha = () => typeof STATE !== 'undefined' && ['admin', 'pcp'].includes(STATE.user && STATE.user.papel);
const ONDE_CONFERIR_FICHA = '"Conferir itens e equipe" (na ficha, em Conferência e acompanhamento)';
const QUEM_CONFERE_FICHA = `Quem confere e corrige a entrega dos itens é a gestão do PCP, em ${ONDE_CONFERIR_FICHA}.`;
/* Quem DECLARA em vez de marcar (E5): o crachá sem senha e a montagem com
   senha, o celular no motor (via 'toque'). A tela diz "declarar", não
   "marcar", e não oferece a entrega do item com problema aberto (o motor
   recusa: a declaração não fecha problema, revisão da E5). */
const papelDeclara = () => ['toque', 'montagem'].includes(papelEntrega());
/* Item com QUALQUER marca (até desfeita): o servidor não deixa ele sair da
   lista (guardarEntregasItens), então a tela também não oferece. */
const temMarcaEntrega = it => !!it && typeof it === 'object' && Array.isArray(it.entregas) && it.entregas.length > 0;
const idMarca = e => e && typeof e === 'object' ? String(e.id == null ? '' : e.id).trim() : '';
// "item 3 (Placa ACM)": só o produto; o texto livre depois de ' - ' (dia, local, evento) fica de fora.
function rotuloItemEntrega(it) {
  const d = String((it && it.descricao) || '').split(' - ')[0].trim().slice(0, 40);
  const n = String((it && it.item) || '').trim().slice(0, 10);
  return (n ? 'item ' + n : 'item') + (d ? ` (${d})` : '');
}
function novoIdMarca() {
  const c = typeof crypto !== 'undefined' ? crypto : null, b = new Uint8Array(12);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let k = 0; k < b.length; k++) b[k] = Math.floor(Math.random() * 256);
  return 'e-' + Array.from(b, x => (x % 36).toString(36)).join('');
}
const ddmmEntrega = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
// Quem marcou: o nome que o servidor carimbou (o ID só desce para a gestão), curto.
function quemMarcou(u) {
  if (!u) return '';
  let nome = String(u.por || '').trim();
  if (!nome && u.porId) { try { nome = String(OPERACAO.nomePessoa(u.porId) || ''); } catch { nome = ''; } }
  if (/^ID\s/i.test(nome) || /^\d{6}$/.test(nome)) return '';
  // Primeiro e último nome: "Ana Paula Souza" vira "Ana Souza".
  const p = nome.split(/\s+/).filter(Boolean);
  return p.length > 2 ? `${p[0]} ${p[p.length - 1]}` : p.join(' ');
}
/* SALDO NEGATIVO. O motor conta cada unidade uma vez só: entrega acima da
   quantidade não vale. Uma aba antiga que baixou a quantidade de um item
   abaixo do que já foi entregue deixa o item "entregue" na conta, mas a
   tela diz a diferença em vez de esconder. */
function entregueSemTeto(it) {
  if (!temMotorEntrega() || !it || typeof it !== 'object') return 0;
  return ENTREGA_ITEM.eventosAtivos(it).reduce((s, e) => s + ((e.tipo === 'entregue' || e.tipo === 'retirado') && Number.isInteger(e.qtde) ? e.qtde : 0), 0);
}
function saldoNegativoItem(it) {
  if (!temMotorEntrega() || !it || typeof it !== 'object' || ENTREGA_ITEM.ehServico(it)) return 0;
  const n = ENTREGA_ITEM.qtdeNum(it) - entregueSemTeto(it);
  return n < 0 ? n : 0;
}

/* O QUE O STORE JÁ SABE ENTRA NO RASCUNHO ANTES DE GRAVAR. A ficha trabalha
   numa CÓPIA (_modalDraft): a resposta do servidor, o pull e o Sobrescrever
   trocam o objeto da lista, e a ficha com edição pendente não é trocada.
   Sem isto a marca que chegou por fora (outro tablet, a resposta com o
   carimbo do servidor) não entrava na conta do saldo daqui, e a gravação
   seguinte ia sem ela. Só acrescenta, na ordem do servidor; nada que o
   rascunho tem sai, menos a marca que o servidor recusou. */
const _marcasRecusadas = new Set();
function tirarMarcasRecusadas(alvo, ids = _marcasRecusadas) {
  let n = 0;
  if (!ids || !ids.size) return 0;
  for (const it of alvo && Array.isArray(alvo.itens) ? alvo.itens : []) {
    if (!it || typeof it !== 'object' || !Array.isArray(it.entregas)) continue;
    const fica = it.entregas.filter(e => !ids.has(idMarca(e)));
    if (fica.length === it.entregas.length) continue;
    n += it.entregas.length - fica.length;
    if (fica.length) it.entregas = fica; else delete it.entregas;
  }
  return n;
}
function juntarMarcasDoStore(draft) {
  if (!draft || typeof draft !== 'object' || !Array.isArray(draft.itens)) return 0;
  let n = tirarMarcasRecusadas(draft);
  const fonte = STORE.getOS(draft.id);
  if (!fonte || fonte === draft || !Array.isArray(fonte.itens)) return n;
  adotarUidsSeguro(draft, fonte);
  const porUid = new Map();
  for (const f of fonte.itens) if (f && typeof f === 'object' && uidItemOk(f.uid) && !porUid.has(f.uid)) porUid.set(f.uid, f);
  for (const it of draft.itens) {
    if (!it || typeof it !== 'object' || !uidItemOk(it.uid)) continue;
    const f = porUid.get(it.uid);
    const deles = f && Array.isArray(f.entregas) ? f.entregas.filter(e => idMarca(e) && !_marcasRecusadas.has(idMarca(e))) : [];
    if (!deles.length) continue;
    const meus = Array.isArray(it.entregas) ? it.entregas : [];
    const idsMeus = new Set(meus.map(idMarca));
    const novas = deles.filter(e => !idsMeus.has(idMarca(e))).length;
    if (!novas) continue;
    const idsDeles = new Set(deles.map(idMarca));
    it.entregas = [...deles.map(e => JSON.parse(JSON.stringify(e))), ...meus.filter(e => !idsDeles.has(idMarca(e)))];
    n += novas;
  }
  return n;
}

// Os botões de cada ação. `parte`: pede a quantidade.
const ACOES_ENTREGA = {
  tudo:            { tipo: 'entregue',  rotulo: 'Entregar tudo' },
  parte:           { tipo: 'entregue',  rotulo: 'Entregar parte', parte: true },
  retirado:        { tipo: 'retirado',  rotulo: 'Retirado' },
  'retirar-parte': { tipo: 'retirado',  rotulo: 'Retirar parte', parte: true },
  problema:        { tipo: 'problema',  rotulo: 'Problema' },
  cancelar:        { tipo: 'cancelado', rotulo: 'Cancelar item' },
  desfazer:        { tipo: 'desfeito',  rotulo: 'Desfazer' },
};
/* O QUE ESTE ITEM OFERECE A QUEM ESTÁ NA TELA. A O.S. interna (cliente
   retira) troca "Entregar" por "Retirado". Serviço não recebe marca: ele
   acompanha a entrega dos outros itens. */
function acoesEntregaDoItem(it, os) {
  if (!temMotorEntrega() || !it || typeof it !== 'object' || !os || os.finalizadaEm || ENTREGA_ITEM.ehServico(it)) return [];
  // O.S. cancelada (F16): o saldo está cancelado; para marcar, desfaça o cancelamento da O.S.
  if (typeof ENTREGA_ITEM.canceladaOS === 'function' && ENTREGA_ITEM.canceladaOS(os)) return [];
  let s;
  try { s = ENTREGA_ITEM.situacaoItem(it, os); } catch { return []; }
  const interna = isInterno(os), out = [];
  if (s.situacao !== 'cancelado' && s.saldo > 0) {
    const tipo = interna ? 'retirado' : 'entregue';
    if (podeMarcarEntrega(tipo) && !(s.problema && papelDeclara())) {
      out.push(interna ? 'retirado' : 'tudo');
      if (ENTREGA_ITEM.aceitaParte(it) && s.saldo > 1) out.push(interna ? 'retirar-parte' : 'parte');
    }
    if (!s.problema && podeMarcarEntrega('problema')) out.push('problema');
    if (podeMarcarEntrega('cancelado')) out.push('cancelar');
  }
  if (s.ultimaMarca && podeMarcarEntrega('desfeito')) out.push('desfazer');
  return out;
}

/* A MARCA DE UM ITEM. Relê a O.S. do STORE antes (juntarMarcasDoStore) e
   trabalha no rascunho DE AGORA, nunca no objeto que a tela capturou ao
   desenhar: dois cliques rápidos em itens diferentes, com a resposta do
   primeiro trocando o objeto no meio, não se atropelam. O validador é o do
   servidor. Devolve '' quando gravou, ou a frase do motivo. */
function executarEntregaItem(acao, uid, idx, dados = {}) {
  const conf = ACOES_ENTREGA[acao];
  const d = _modalDraft;
  if (!conf || !temMotorEntrega()) return 'Ação de entrega desconhecida.';
  if (ENTREGA_ITEM.MARCAS_NOVAS !== true) return 'A entrega por item se confere em "Conferir itens e equipe": as marcas por item são só leitura.';
  if (!d) return 'A ficha da O.S. não está aberta.';
  if (!podeEditar() || d.finalizadaEm) return 'O.S. finalizada ou sem permissão de edição: reabra para marcar.';
  juntarMarcasDoStore(d);
  const it = itemDoDraft(d.itens, idx, uidItemOk(uid) ? uid : '');
  if (!it) return 'Item não encontrado na O.S.: feche e abra a ficha de novo.';
  const s = ENTREGA_ITEM.situacaoItem(it, d);
  const hoje = hojeEntrega();
  const ev = { id: novoIdMarca(), tipo: conf.tipo, dia: hoje, por: String((STATE.user || {}).nome || ''), em: nowISO() };
  if (conf.parte) {
    const q = String(dados.qtde == null ? '' : dados.qtde).trim();
    if (!q) return 'Diga a quantidade.';
    ev.qtde = /^\d+$/.test(q) ? Number(q) : q;
  } else if (conf.tipo === 'entregue' || conf.tipo === 'retirado') ev.qtde = s.saldo;
  /* O Desfazer desfaz a marca que o diálogo MOSTROU (revisão da E4): com o
     diálogo aberto, outro tablet pode ter marcado o mesmo item, e a última
     marca de agora é a dele. O diálogo manda o alvo; se ele já foi desfeito,
     o validador recusa com a frase dele. Sem diálogo, vale a última marca. */
  if (conf.tipo === 'desfeito') ev.alvo = String(Object.prototype.hasOwnProperty.call(dados, 'alvo') ? (dados.alvo || '') : (s.ultimaMarca || ''));
  if (dados.motivo) ev.motivo = String(dados.motivo);
  if (conf.tipo === 'retirado' && dados.retirou) ev.retirou = String(dados.retirou);
  const v = ENTREGA_ITEM.validarEvento(ev, it, { papel: papelEntrega(), os: d, hoje });
  if (!v.ok) return v.erro;
  const desfeita = conf.tipo === 'desfeito' ? (Array.isArray(it.entregas) ? it.entregas : []).find(e => idMarca(e) === v.evento.alvo) : null;
  it.entregas = (Array.isArray(it.entregas) ? it.entregas : []).concat(v.evento);
  saveDraft(); reRenderModalKeepOpen();
  const rot = rotuloItemEntrega(it);
  const qualDesfeita = desfeita ? ` (${ACOES_ENTREGA_NOME[desfeita.tipo] || desfeita.tipo} em ${ddmmEntrega(desfeita.dia)})` : '';
  const msg = v.evento.declarado
    // A montagem com senha declara (E5): a gestão confere no Fechar o dia.
    ? `${rot}: ${v.evento.qtde} ${conf.tipo === 'retirado' ? 'retirado' : 'entregue'}${v.evento.qtde === 1 ? '' : 's'} hoje, declarado pela equipe; a gestão confere no Fechar o dia`
    : { entregue: `${rot}: ${v.evento.qtde} entregue${v.evento.qtde === 1 ? '' : 's'} hoje`, retirado: `${rot}: ${v.evento.qtde} retirado${v.evento.qtde === 1 ? '' : 's'} hoje`,
    problema: `${rot}: problema anotado; o saldo fica segurado`, cancelado: `${rot}: saldo cancelado`, desfeito: `${rot}: marca desfeita${qualDesfeita}` }[conf.tipo];
  toast(msg + (podeMarcarEntrega('desfeito') || conf.tipo === 'desfeito' ? '' : '. Para desfazer, fale com o PCP.'), 'success');
  return '';
}

/* O QUE CADA AÇÃO PERGUNTA ANTES. "Entregar tudo" é um toque só (o caso
   comum); parte pede a quantidade; retirado pede quem retirou (texto curto,
   opcional, sem documento); problema, cancelar e desfazer pedem o motivo. */
function perguntaDaAcaoEntrega(acao, it, os) {
  const conf = ACOES_ENTREGA[acao];
  if (!conf || !temMotorEntrega()) return null;
  const s = ENTREGA_ITEM.situacaoItem(it, os);
  const rot = rotuloItemEntrega(it);
  if (acao === 'tudo') return null;
  if (acao === 'parte' || acao === 'retirar-parte') return { titulo: `${conf.rotulo}: ${rot}`, texto: `Faltam ${s.saldo} de ${s.qtde}. Quantas ${acao === 'parte' ? 'saem' : 'o cliente levou'} agora?`, qtde: { max: s.saldo }, retirou: acao === 'retirar-parte', botao: 'Marcar' };
  if (acao === 'retirado') return { titulo: `Retirado: ${rot}`, texto: `Marca ${s.saldo === 1 ? 'o item' : `as ${s.saldo} unidades que faltam`} como retirado hoje.`, retirou: true, botao: 'Marcar retirado' };
  if (acao === 'problema') return { titulo: `Problema: ${rot}`, texto: 'O saldo do item fica segurado até a entrega depois do problema.', motivo: true, botao: 'Anotar problema' };
  if (acao === 'cancelar') return { titulo: `Cancelar item: ${rot}`, texto: s.entregue > 0 ? `Cancela o saldo (${s.saldo} de ${s.qtde}). O que já foi entregue (${s.entregue}) fica.` : 'Cancela o item: ele não vai mais ser entregue.', motivo: true, botao: 'Cancelar o saldo' };
  if (acao === 'desfazer') {
    const u = s.ultimo;
    const qual = u ? `${ACOES_ENTREGA_NOME[u.tipo] || u.tipo} em ${ddmmEntrega(u.dia)}${quemMarcou(u) ? ' por ' + quemMarcou(u) : ''}` : 'a última marca';
    // `alvo`: a marca que o diálogo mostra é a que o "Desfazer a marca" desfaz.
    return { titulo: `Desfazer: ${rot}`, texto: `Desfaz ${qual}. A marca fica no histórico como desfeita.`, motivo: true, botao: 'Desfazer a marca', alvo: u ? u.id : '' };
  }
  return null;
}
const ACOES_ENTREGA_NOME = { entregue: 'entregue', retirado: 'retirado', problema: 'problema', cancelado: 'cancelamento', conferido: 'conferência do declarado' };
// O diálogo das ações que pedem dado. `aoConfirmar` devolve '' (fecha) ou o motivo da recusa (fica aberto e mostra).
function abrirDialogoEntrega(cfg, aoConfirmar) {
  const velho = document.getElementById('entrega-item-box'); if (velho) velho.remove();
  const box = document.createElement('div');
  box.id = 'entrega-item-box';
  box.className = 'wpp-picker-overlay';
  box.innerHTML = `
    <div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-labelledby="ent-tit">
      <div class="wpp-picker-head"><strong id="ent-tit">${esc(cfg.titulo)}</strong><button type="button" class="modal-close" data-ent-fechar aria-label="Fechar">×</button></div>
      <form class="wpp-picker-body ent-form" novalidate>
        <p class="text-muted ent-texto">${esc(cfg.texto)}</p>
        ${cfg.qtde ? `<div class="field"><label>Quantidade <span class="req">*</span><input name="qtde" type="number" inputmode="numeric" min="1" max="${esc(cfg.qtde.max)}" step="1" required></label></div>` : ''}
        ${cfg.retirou ? `<div class="field"><label>Quem retirou <span class="text-muted">(opcional; nome curto, sem documento)</span><input name="retirou" maxlength="60" autocomplete="off"></label></div>` : ''}
        ${cfg.motivo ? `<div class="field"><label>Motivo <span class="req">*</span><textarea name="motivo" rows="2" maxlength="200" required></textarea></label></div>` : ''}
        <p class="ent-erro" role="alert" hidden></p>
        <div class="wpp-acoes"><button type="submit" class="btn-primary">${esc(cfg.botao)}</button><button type="button" class="btn-ghost" data-ent-fechar>Voltar</button></div>
      </form>
    </div>`;
  document.body.appendChild(box);
  const form = box.querySelector('form'), erro = box.querySelector('.ent-erro');
  const fechar = () => box.remove();
  // O que foi digitado fica guardado até dar certo (F24): fechar a tela no meio não perde o motivo.
  const rasc = cfg.rascunho && typeof ligarRascunhoForm === 'function' ? ligarRascunhoForm(form, cfg.rascunho.tela, cfg.rascunho.osId) : null;
  box.querySelectorAll('[data-ent-fechar]').forEach(b => { b.onclick = () => fecharDialogoComRascunho(rasc, fechar); });
  form.onsubmit = ev => {
    ev.preventDefault();
    const val = n => { const el = form.querySelector(`[name="${n}"]`); return el ? String(el.value || '').trim() : ''; };
    const msg = aoConfirmar({ qtde: val('qtde'), motivo: val('motivo'), retirou: val('retirou') });
    if (msg) { erro.textContent = msg; erro.hidden = false; return; }
    if (rasc) rasc.limpar();
    fechar();
  };
  const primeiro = form.querySelector('input,textarea');
  if (primeiro) try { primeiro.focus(); } catch {}
}
/* OS BOTÕES DA COLUNA ENTREGA. Cada clique acha o item pelo código (E1) e
   trabalha no rascunho da hora do clique (executarEntregaItem). */
function ligarEntregasDaFicha(root, ro) {
  $$('[data-ent-acao]', root).forEach(el => {
    el.onclick = () => {
      if (ro || !_modalDraft) return;
      const acao = el.dataset.entAcao, uid = el.dataset.iuid, idx = el.dataset.ient;
      // O diálogo mostra o que o STORE já sabe (a marca que outro tablet gravou).
      if (temMotorEntrega()) juntarMarcasDoStore(_modalDraft);
      const it = itemDoDraft(_modalDraft.itens, idx, uidItemOk(uid) ? uid : '');
      if (!it) { toast('Item não encontrado na O.S.: feche e abra a ficha de novo.', 'error'); return; }
      const pergunta = perguntaDaAcaoEntrega(acao, it, _modalDraft);
      if (!pergunta) { const erro = executarEntregaItem(acao, uid, idx, {}); if (erro) toast(erro, 'error'); return; }
      // O alvo do Desfazer fica preso ao que o diálogo mostrou (não é recalculado na confirmação).
      const fixo = Object.prototype.hasOwnProperty.call(pergunta, 'alvo') ? { alvo: pergunta.alvo } : {};
      abrirDialogoEntrega(pergunta, dados => executarEntregaItem(acao, uid, idx, { ...dados, ...fixo }));
    };
  });
}

/* A SITUAÇÃO DO ITEM, sem R$: 'a entregar', 'parcial 6 de 10', 'entregue
   29/09 por Ana', 'retirado', 'com problema', 'cancelado'.
   DECLARADO PELA EQUIPE (E5): a unidade que só o celular declarou conta no
   saldo, mas não é entregue conferido. Quando tudo o que foi é declaração,
   o selo inteiro diz "declarado pela equipe" (outra cor, borda tracejada);
   quando só uma parte é, um segundo selo diz quantas. Quem confere é o
   Fechar o dia (F14). */
const DICA_DECLARADO = 'Declarado pelo celular: conta no saldo do item, mas só vale como entregue depois de conferido no Fechar o dia.';
function seloEntregaItemHTML(it, s, os) {
  const interna = isInterno(os);
  // No selo, só o primeiro nome (a coluna é estreita); o nome inteiro vai na dica.
  const u = s.ultimo, quem = quemMarcou(u).split(' ')[0], dia = ddmmEntrega(s.dia);
  /* O implícito da O.S. que o celular finalizou também é declarado (revisão
     da E5): o selo não diz "entregue na finalização" do que ninguém conferiu. */
  let impDecl = false;
  if (!s.servico && s.implicito > 0) try { impDecl = !!(ENTREGA_ITEM.entregaImplicita(os) || {}).declarado; } catch {}
  const decl = !s.servico ? (s.declarado > 0 ? s.declarado : 0) + (impDecl ? s.implicito : 0) : 0;
  const soDeclarado = decl > 0 && decl >= s.entregue + s.implicito && ['parcial', 'entregue', 'retirado'].includes(s.situacao);
  let txt = '', cls = '';
  if (s.servico) { cls = 'st-servico'; txt = s.dia ? `serviço: ${s.situacao}${s.declarado ? ' (declarado)' : ''} ${dia}` : 'serviço: vai com a entrega'; }
  else if (s.situacao === 'a entregar') { cls = 'st-aentregar'; txt = (interna ? 'a retirar' : 'a entregar') + (s.qtde > 1 ? ` (${s.qtde})` : ''); }
  else if (soDeclarado) {
    cls = 'st-declarado';
    txt = `declarado pela equipe${s.situacao === 'parcial' ? `: ${s.entregue} de ${s.qtde} ·` : ''}${dia ? ' ' + dia : ''}${impDecl ? ' na finalização' : quem ? ' por ' + quem : ''}`;
  }
  else if (s.situacao === 'parcial') { cls = 'st-parcial'; txt = `${s.rotulo}${dia ? ' · ' + dia : ''}${quem ? ' por ' + quem : ''}`; }
  else if (s.situacao === 'entregue' || s.situacao === 'retirado') {
    cls = 'st-entregue';
    const origem = s.marca === 'implicito' ? ' na finalização' : s.marca === 'sem prova' ? ' pela baixa do ERP' : (quem && !(u && u.declarado) ? ' por ' + quem : '');
    txt = `${s.situacao}${dia ? ' ' + dia : ''}${origem}`;
  } else if (s.situacao === 'problema') { cls = 'st-problema'; txt = `com problema${s.problema && s.problema.motivo ? ': ' + s.problema.motivo : ''}${s.entregue > 0 ? ` (${s.entregue} de ${s.qtde} já foram)` : ''}`; }
  else if (s.situacao === 'cancelado') { cls = 'st-cancelado'; txt = `cancelado${s.cancelado && s.cancelado.motivo ? ': ' + s.cancelado.motivo : ' no ERP'}${s.entregue > 0 ? ` (${s.entregue} de ${s.qtde} já foram)` : ''}`; }
  else { cls = 'st-aentregar'; txt = s.rotulo || s.situacao; }
  const retirou = u && u.tipo === 'retirado' && Array.isArray(it.entregas) ? (it.entregas.find(e => idMarca(e) === u.id) || {}).retirou : '';
  const neg = saldoNegativoItem(it);
  const gestao = podeMarcarEntrega('desfeito');
  const dica = soDeclarado ? DICA_DECLARADO : u ? `Última marca: ${ACOES_ENTREGA_NOME[u.tipo] || u.tipo}${u.declarado ? ' (declarada pela equipe)' : ''} em ${ddmmEntrega(u.dia)}${quemMarcou(u) ? ' por ' + quemMarcou(u) : ''}` : '';
  const seloDecl = decl > 0 && !soDeclarado ? `<span class="ent-selo st-declarado" title="${esc(DICA_DECLARADO)}">${esc(s.qtde > 1 ? `${decl} de ${s.qtde} declarado${decl === 1 ? '' : 's'} pela equipe` : 'declarado pela equipe')}</span>` : '';
  return `<span class="ent-selo ${cls}"${dica ? ` title="${esc(dica)}"` : ''}>${esc(txt)}${retirou ? ` · levou: ${esc(retirou)}` : ''}</span>${seloDecl}${neg < 0 ? `<span class="ent-selo st-negativo" role="note">⚠ Saldo ${neg}: a quantidade (${ENTREGA_ITEM.qtdeNum(it)}) ficou abaixo do que já foi entregue (${entregueSemTeto(it)}). ${!marcasSoLeituraFicha() ? (gestao ? 'Corrija a quantidade ou desfaça a marca a mais.' : 'Avise o PCP.') : gestaoDaFicha() ? `Confira a quantidade do item e a entrega em ${ONDE_CONFERIR_FICHA}.` : QUEM_CONFERE_FICHA}</span>` : ''}`;
}
/* A LINHA ENTREGA, logo abaixo do item: a ficha tem 760 px, e uma sétima
   coluna espremia a descrição a meia palavra ("Placa AC"). Na linha de baixo
   o selo e os botões ocupam a largura toda, e no celular ela cola no cartão
   do item. */
function linhaEntregaHTML(it, i, os, ro, u, cols) {
  let s = null;
  try { s = it && typeof it === 'object' ? ENTREGA_ITEM.situacaoItem(it, os) : null; } catch { s = null; }
  if (!s) return '';
  const conf = os.conferenciasEntrega?.length && typeof CONFERENCIA_ENTREGA!=='undefined' ? CONFERENCIA_ENTREGA.estado(os).itens[i] : null;
  const acoes = ro ? [] : acoesEntregaDoItem(it, os);
  const principais = acoes.filter(a => a === 'tudo' || a === 'retirado');
  const outras = acoes.filter(a => !principais.includes(a));
  const btn = a => `<button type="button" class="ent-btn ent-${a}" data-ent-acao="${a}" data-ient="${i}" ${u}>${esc(ACOES_ENTREGA[a].rotulo)}</button>`;
  const mais = !outras.length ? '' : principais.length
    ? `<details class="ent-mais"><summary>Mais</summary><div class="ent-menu">${outras.map(btn).join('')}</div></details>`
    : outras.map(btn).join('');
  return `<tr class="entrega-row" ${u}><td class="entrega-cell" colspan="${cols}" data-label="Entrega"><div class="ent-linha"><span class="ent-rotulo">Entrega</span>${conf?`<strong>${conf.conferido===null?'Conferência a revisar':`${conf.conferido} de ${conf.qtde} unidades conferidas · ${conf.saldo} a conferir`}</strong><span>Registro físico anterior:</span>`:''}${seloEntregaItemHTML(it, s, os)}${acoes.length ? `<div class="ent-acoes">${principais.map(btn).join('')}${mais}</div>` : ''}</div></td></tr>`;
}
// A linha de baixo da tabela: "Entrega por item: 3 de 5 entregues · 1 em parte · saldo 7".
function resumoEntregaFichaTexto(os) {
  if (os?.conferenciasEntrega?.length && typeof CONFERENCIA_ENTREGA !== 'undefined') {
    const ver=typeof STATE!=='undefined' && ['admin','pcp'].includes(STATE.user?.papel), valor=ver && typeof valorDaOS==='function'?valorDaOS(os):null;
    const e=CONFERENCIA_ENTREGA.estado(os,valor);
    // O cancelado não é saldo a conferir (item 4 da fila de 11/10/2026): vai à parte, só quando existe.
    return e.resumo + (ver && e.conferidoValor!==null && typeof dinheiroCasa==='function'?' · Conferido: '+dinheiroCasa(e.conferidoValor/100)+' · Saldo a conferir: '+dinheiroCasa(e.saldo/100)+(e.cancelado?' · Cancelado: '+dinheiroCasa(e.cancelado/100):''):'');
  }
  if (!temMotorEntrega()) return '';
  let r;
  try { r = ENTREGA_ITEM.resumoOS(os); } catch { return ''; }
  if (!r.marcas || !r.itensTotal) return '';
  const interna = isInterno(os);
  const partes = [`${r.entregues} de ${r.itensTotal - r.cancelados} ${interna ? 'retirados' : 'entregues'}`];
  if (r.parciais) partes.push(`${r.parciais} em parte`);
  if (r.declarados) partes.push(`${r.declarados} declarado${r.declarados === 1 ? '' : 's'} pela equipe (a conferir)`);
  if (r.problema) partes.push(`${r.problema} com problema`);
  if (r.cancelados) partes.push(`${r.cancelados} cancelado${r.cancelados === 1 ? '' : 's'}`);
  if (!os.finalizadaEm && r.saldoItens > 0) partes.push(`saldo ${r.saldoItens}`);
  return 'Entrega por item: ' + partes.join(' · ');
}
/* O SELO DO CARD (mesa, lista, Programação): "Entrega parcial 3 de 5" na O.S.
   aberta com parte entregue por marca. Com um item só, a conta é de
   unidades ("6 de 10"). Sem marca nenhuma, nada muda. */
function seloEntregaCardHTML(os) {
  if (os?.conferenciasEntrega?.length && typeof CONFERENCIA_ENTREGA !== 'undefined') return `<span class="badge">${esc(CONFERENCIA_ENTREGA.estado(os).resumo)}</span>`;
  if (!temMotorEntrega() || !os || os.finalizadaEm) return '';
  // O.S. cancelada (revisão da F16): o selo "Cancelado" diz tudo; "Itens entregues: falta finalizar" a contradizia.
  if (canceladaNaTela(os)) return '';
  let r;
  try { r = ENTREGA_ITEM.resumoOS(os); } catch { return ''; }
  if (!r.marcas) return '';
  const itens = (os.itens || []).filter(it => it && typeof it === 'object');
  const out = [];
  const total = r.itensTotal - r.cancelados;
  /* Item cancelado não conta (revisão da E4): a parte entregue de um item
     cancelado depois não faz "Entrega parcial 0 de 1" nos itens que ficaram,
     e O.S. com todos os itens cancelados não tem "Itens entregues". */
  const vivos = itens.filter(it => !ENTREGA_ITEM.ehServico(it)).map(it => ENTREGA_ITEM.situacaoItem(it, os)).filter(s => s.situacao !== 'cancelado');
  const unidadesVivas = vivos.reduce((t, s) => t + (s.entregue || 0), 0);
  if (r.situacao === 'parcial' && unidadesVivas > 0) {
    let conta = `${r.entregues} de ${total}`, dica = `${r.entregues} de ${total} itens ${isInterno(os) ? 'retirados' : 'entregues'}${r.parciais ? `, ${r.parciais} em parte` : ''}; saldo ${r.saldoItens}`;
    if (total === 1) {
      const um = itens.find(it => !ENTREGA_ITEM.ehServico(it) && ENTREGA_ITEM.situacaoItem(it, os).situacao !== 'cancelado');
      const s = um ? ENTREGA_ITEM.situacaoItem(um, os) : null;
      if (s) { conta = `${s.entregue} de ${s.qtde}`; dica = `${rotuloItemEntrega(um)}: ${s.entregue} de ${s.qtde}; saldo ${s.saldo}`; }
    }
    out.push(`<span class="tag-entrega" title="${esc(dica)}">📦 Entrega parcial ${esc(conta)}</span>`);
  } else if (r.situacao === 'completa' && r.entregues > 0) out.push(`<span class="tag-entrega tag-entrega-ok" title="Todos os itens têm marca de entrega">📦 Itens entregues: falta finalizar</span>`);
  if (r.declarados) out.push(`<span class="tag-entrega tag-entrega-decl" title="${esc(DICA_DECLARADO)}">📝 ${r.declarados} declarado${r.declarados === 1 ? '' : 's'} pela equipe</span>`);
  if (r.problema) out.push(`<span class="tag-entrega tag-entrega-prob" title="Item com problema de entrega: o saldo fica segurado">⚠ ${r.problema} item${r.problema === 1 ? '' : 's'} com problema</span>`);
  if (itens.some(it => saldoNegativoItem(it) < 0)) out.push(`<span class="tag-entrega tag-entrega-prob" title="A quantidade de um item ficou abaixo do que já foi entregue: confira na ficha">⚠ quantidade abaixo do entregue</span>`);
  return out.length ? ' ' + out.join(' ') : '';
}

/* O SALDO NA FINALIZAÇÃO (E4). Com marca por item e item ainda a entregar,
   o Finalizar pergunta: "Marcar os N restantes como entregues hoje" (padrão)
   ou "Manter aberta, entrega parcial". Sem marca nenhuma, finaliza como
   hoje, sem pergunta: o que não tem marca conta entregue na finalização
   (entrega implícita), e ninguém fica travado.
   O ITEM COM PROBLEMA ABERTO FICA FORA DA MARCAÇÃO EM LOTE (revisão da E4):
   o saldo dele está segurado, e marcá-lo entregue junto com os outros
   liberava o valor retido. Ele vem à parte (`comProblema`), a pergunta diz
   "fica com problema; resolva no item", e só é marcado por quem marcar
   aquele item de propósito. */
function saldoAFinalizar(os) {
  if (!temMotorEntrega() || !os || typeof os !== 'object' || os.finalizadaEm) return null;
  let r;
  try { r = ENTREGA_ITEM.resumoOS(os); } catch { return null; }
  if (r.situacao !== 'parcial' && r.situacao !== 'com marca') return null;
  const pendentes = [], comProblema = [];
  (Array.isArray(os.itens) ? os.itens : []).forEach(it => {
    if (!it || typeof it !== 'object' || ENTREGA_ITEM.ehServico(it)) return;
    const s = ENTREGA_ITEM.situacaoItem(it, os);
    if (s.saldo <= 0) return;
    if (s.situacao === 'problema') comProblema.push({ it, s });
    else if (s.situacao === 'a entregar' || s.situacao === 'parcial') pendentes.push({ it, s });
  });
  return pendentes.length || comProblema.length ? { resumo: r, pendentes, comProblema, unidades: pendentes.reduce((t, p) => t + p.s.saldo, 0) } : null;
}
/* O ERP NO FINALIZAR (revisão da E7). Com o ERP dizendo entregue e o PCP com
   saldo (os dois caminhos: a marca da baixa e a carteira; casa.js,
   avisoERPSaldo), a pergunta do saldo cita o ERP e oferece marcar os
   restantes NA DATA DO ERP, como o "Entregar o saldo" da lista, e não hoje.
   Quem declara (o celular) declara hoje: a data do ERP não é palavra dele.
   Sem casa.js (cache misto), como antes. */
function avisoERPNoFinalizar(os) {
  if (typeof avisoERPSaldo !== 'function') return null;
  try { return avisoERPSaldo(os); } catch { return null; }
}
function diaERPNoFinalizar(os) {
  const a = avisoERPNoFinalizar(os);
  const d = a && /^\d{4}-\d{2}-\d{2}$/.test(String(a.data || '')) ? String(a.data) : '';
  return d && !papelDeclara() && d <= hojeEntrega() ? d : '';
}
/* Marca o saldo de cada item pendente, no objeto que vai ser gravado, ANTES
   do finalizadaEm (o motor recusa marca em O.S. finalizada; o servidor aceita
   marca e finalização na mesma gravação). Tudo ou nada: se um item não passa,
   nenhum é marcado e a O.S. não finaliza. A montagem com senha marca o saldo
   como DECLARADO (E5); quem não marca finaliza como hoje. O item com problema
   aberto não entra (saldoAFinalizar).
   Devolve { erro, marcadas, eventos }: `eventos` são as marcas criadas
   ({ uid, idx, id }), para o Desfazer do card desfazer as mesmas. */
function marcarSaldoNaFinalizacao(os, { simular = false } = {}) {
  const p = saldoAFinalizar(os);
  if (!p) return { erro: '', marcadas: 0, eventos: [] };
  const tipo = isInterno(os) ? 'retirado' : 'entregue';
  if (!podeMarcarEntrega(tipo)) return { erro: '', marcadas: 0, eventos: [] };
  const hoje = hojeEntrega(), papel = papelEntrega(), novas = [];
  // Com o ERP dizendo entregue, a data do ERP (revisão da E7); senão, hoje.
  const dia = diaERPNoFinalizar(os) || hoje;
  for (const { it, s } of p.pendentes) {
    const ev = { id: novoIdMarca(), tipo, dia, qtde: s.saldo, por: String((STATE.user || {}).nome || ''), em: nowISO() };
    const v = ENTREGA_ITEM.validarEvento(ev, it, { papel, os, hoje });
    if (!v.ok) return { erro: `A marca do ${rotuloItemEntrega(it)} não passou: ${v.erro} A O.S. não foi finalizada.`, marcadas: 0, eventos: [] };
    novas.push([it, v.evento]);
  }
  if (!simular) for (const [it, ev] of novas) it.entregas = (Array.isArray(it.entregas) ? it.entregas : []).concat(ev);
  const lista = Array.isArray(os.itens) ? os.itens : [];
  return { erro: '', marcadas: novas.length, dia, quando: dia === hoje ? 'hoje' : `em ${ddmmEntrega(dia)}, a data do ERP`,
    eventos: novas.map(([it, ev]) => ({ uid: uidItemOk(it.uid) ? it.uid : '', idx: lista.indexOf(it), id: ev.id })) };
}
/* `seguir(escolha)`: 'sem-saldo' (nada a perguntar) ou 'marcar'. "Manter
   aberta" e "Voltar" não chamam: a O.S. não recebe finalizadaEm. A marca do
   saldo é conferida antes da pergunta do retrabalho, para ninguém responder
   à toa. `gravarManter(selo)`: como a ficha grava a decisão do ERP no
   próprio rascunho (ver manterAbertaComERP). */
function finalizarComSaldo(os, seguir, { gravarManter = null } = {}) {
  const p = saldoAFinalizar(os);
  if (!p) { seguir('sem-saldo'); return; }
  perguntarSaldoEntrega(os, p, escolha => {
    if (escolha === 'manter') { manterAbertaComERP(os, gravarManter); return; }
    if (escolha !== 'marcar') return;
    const teste = marcarSaldoNaFinalizacao(os, { simular: true });
    if (teste.erro) { toast(teste.erro, 'error'); return; }
    seguir('marcar');
  });
}
/* "MANTER ABERTA" COM O ERP DIZENDO ENTREGUE (revisão da E7). É a mesma
   decisão do "Manter aberta" da lista de Entregas, gravada pelo mesmo campo
   (erpSaldoDecisao {tipo:'manter', selo}, que o servidor carimba com quem e
   quando): sem ela a O.S. seguia na lista pedindo uma decisão que a gestão
   já tinha tomado. Só admin e pcp decidem; os outros mantêm aberta como
   antes, e a lista segue para a gestão. O card grava pela lista
   (manterAbertaSaldoERP, sobre a O.S. relida); a ficha grava no próprio
   rascunho (`gravarManter`): gravar uma cópia deixava o rascunho com o rev
   velho, e a gravação seguinte da ficha virava conflito contra a própria. */
function manterAbertaComERP(os, gravarManter) {
  const aviso = avisoERPNoFinalizar(os);
  const decide = !!aviso && typeof podeDecidirSaldoERP === 'function' && podeDecidirSaldoERP();
  if (!decide) { toast(`A O.S ${os.numero || ''} continua aberta: entrega parcial.`, 'success'); return; }
  const r = gravarManter ? gravarManter(aviso.selo) : manterAbertaSaldoERP(os.id, aviso.selo);
  if (r && r.erro) { toast(r.erro, 'error'); return; }
  toast(`A O.S ${os.numero || ''} continua aberta: entrega parcial. Ela sai da lista "ERP diz entregue, PCP tem saldo" e volta se o ERP mudar o aviso.`, 'success');
  if (!gravarManter) renderActiveTab();
}
/* A resposta do retrabalho que a pergunta grava na O.S. (perguntarRetrabalho).
   Do `checkout` a pergunta só mexe na situação (o "Não" desmarca o
   Retrabalho): o resto dele (a obs de fechamento) é de quem escreveu. */
// O pedido da troca da origem (etapaOrigemMotivo, D-010) vai junto: sem ele, o servidor recusa a troca.
const CAMPOS_RESPOSTA_RETRAB = ['retrabalhoPerguntado', 'retrabalho', 'problema', 'etapaOrigem', 'etapaOrigemMotivo', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho', 'checkout'];
/* A FOTO DA RESPOSTA (revisão da E4): tirada antes de perguntar. Se a ficha
   foi trocada no meio (o pull trouxe a versão de outro tablet), o rascunho
   novo recebe SÓ o que a resposta mudou, e do checkout só a situação. Copiar
   os campos inteiros do rascunho velho apagava a obs que chegou depois. */
function fotoRespostaRetrab(os) {
  const f = {};
  for (const k of CAMPOS_RESPOSTA_RETRAB) {
    if (k === 'checkout') f.situacaoCheckout = JSON.stringify(os.checkout && typeof os.checkout === 'object' ? (os.checkout.situacao ?? null) : null);
    else f[k] = Object.prototype.hasOwnProperty.call(os, k) ? JSON.stringify(os[k]) : undefined;
  }
  return f;
}
function copiarRespostaRetrab(de, para, foto) {
  for (const k of CAMPOS_RESPOSTA_RETRAB) {
    if (k === 'checkout') {
      const sit = de.checkout && typeof de.checkout === 'object' ? (de.checkout.situacao ?? null) : null;
      if (JSON.stringify(sit) === foto.situacaoCheckout) continue;
      para.checkout = { ...(para.checkout && typeof para.checkout === 'object' ? para.checkout : {}), situacao: sit == null ? '' : sit };
      continue;
    }
    const tem = Object.prototype.hasOwnProperty.call(de, k);
    const agora = tem ? JSON.stringify(de[k]) : undefined;
    if (agora === foto[k]) continue;
    if (!tem) delete para[k];
    else para[k] = agora === undefined ? undefined : JSON.parse(agora);
  }
}
/* O FINALIZAR DA FICHA (instalação e "Cliente retirou"). Ordem: o que falta
   no checklist; o saldo da entrega por item (E4); a pergunta do retrabalho
   (só instalação); e só então a finalização, no rascunho DA HORA, relido do
   STORE, com as marcas do saldo e o finalizadaEm na mesma gravação. */
function finalizarDaFicha(interno) {
  if (!_modalDraft) return;
  /* Cancelada pelo PCP (revisão da junção F16+E7): a ficha não finaliza, como
     o card e o celular. Vale o cancelamento gravado e o pedido no rascunho. */
  if (canceladaNaTela(_modalDraft)) { toast(`O.S ${_modalDraft.numero || ''} cancelada pelo PCP: para finalizar, desfaça o cancelamento no Status da entrega.`, 'error'); return; }
  const faltas = validarFinalizacao(_modalDraft);
  // Recusado: as faltas da Jornada passam a aparecer ao lado dos campos (revisão da F23).
  if (faltas.length) { toast('Falta: ' + faltas.map(faltaNaTela).join(', '), 'error'); finalizarRecusadoNaFicha(); return; }
  const id = _modalDraft.id;
  juntarMarcasDoStore(_modalDraft);
  // "Manter aberta" com o ERP dizendo entregue: a decisão vai no próprio rascunho (revisão da E7).
  const gravarManter = selo => {
    const d = _modalDraft;
    if (!d || d.id !== id) return { erro: 'A ficha fechou: a decisão não foi gravada.' };
    d.erpSaldoDecisao = { tipo: 'manter', selo };
    saveDraft(); reRenderModalKeepOpen();
    return { erro: '' };
  };
  const daJornada = !interno && etapaAtualFicha(_modalDraft) === 'jornada';
  finalizarComSaldo(_modalDraft, escolha => {
    const d = _modalDraft;
    if (!d || d.id !== id) return;   // a ficha fechou no meio da pergunta
    const foto = fotoRespostaRetrab(d);
    // O retrato do retrabalho para o Desfazer é de ANTES da pergunta (revisão da F24, M1).
    const antesRetrab = fotoCampos(d, CAMPOS_RETRAB_DESFAZER);
    const concluir = () => {
      const alvo = _modalDraft;
      if (!alvo || alvo.id !== id) return;
      if (alvo !== d) copiarRespostaRetrab(d, alvo, foto);
      juntarMarcasDoStore(alvo);
      const m = escolha === 'marcar' ? marcarSaldoNaFinalizacao(alvo) : { erro: '', marcadas: 0 };
      if (m.erro) { toast(m.erro, 'error'); markDirty(); return; }
      const antesFin = { ...fotoCampos(alvo, CAMPOS_DESFAZER.finalizar), ...antesRetrab };
      aplicarFinalizacao(alvo);
      saveDraft(); reRenderModalKeepOpen();
      if (daJornada) irParaEtapaFicha('fechamento', { foco: 'titulo' });   // finalizou pela Jornada: o checklist à vista (revisão da F23)
      const extra = !m.marcadas ? '' : papelDeclara()
        ? ` · ${m.marcadas} ${m.marcadas === 1 ? 'item declarado' : 'itens declarados'} pela equipe hoje; a gestão confere no Fechar o dia`
        : ` · ${m.marcadas} ${m.marcadas === 1 ? 'item marcado' : 'itens marcados'} ${interno ? 'retirado' : 'entregue'}${m.marcadas === 1 ? '' : 's'} ${m.quando || 'hoje'}`;
      const n = numeroOSF24(alvo);
      desfazerFinalizacaoDaFicha((interno ? `Retirada da ${n} registrada 📦` : `Instalação da ${n} finalizada 🏁`) + extra, alvo, antesFin, m.eventos, { interno });
    };
    if (interno) concluir(); else perguntarRetrabalho(d, concluir);
  }, { gravarManter });
}
function perguntarSaldoEntrega(os, p, aoEscolher) {
  const velho = document.getElementById('saldo-entrega-box'); if (velho) velho.remove();
  const interna = isInterno(os), n = p.pendentes.length;
  const prob = Array.isArray(p.comProblema) ? p.comProblema : [], np = prob.length;
  const verbo = interna ? (n === 1 ? 'retirado' : 'retirados') : (n === 1 ? 'entregue' : 'entregues');
  const marca = podeMarcarEntrega(interna ? 'retirado' : 'entregue');
  /* O ERP diz entregue (revisão da E7): a pergunta cita o ERP com as mesmas
     palavras do card e marca na data dele (diaERPNoFinalizar). */
  const avisoERP = avisoERPNoFinalizar(os), diaERP = diaERPNoFinalizar(os);
  const quando = diaERP ? `em ${ddmmEntrega(diaERP)} (data do ERP)` : 'hoje';
  const citaERP = avisoERP && typeof textoERPDiz === 'function' ? `<p class="text-muted saldo-ent-erp" style="font-size:.85rem;margin-bottom:8px">${esc(textoERPDiz(avisoERP))} e o PCP tem saldo.</p>` : '';
  /* Só item com problema: nada a marcar. Finalizar deixa o item com problema
     (o saldo dele fica segurado); quem resolve é a marca no item. */
  /* Quem declara (montagem com senha, E5) não marca entregue: declara, e a
     gestão confere no Fechar o dia (revisão da E5: o texto dizia "Marcar"). */
  const principal = !n ? `Finalizar: ${np === 1 ? 'o item fica' : `os ${np} itens ficam`} com problema`
    : marca ? `${papelDeclara() ? 'Declarar' : 'Marcar'} ${n === 1 ? 'o item restante' : `os ${n} restantes`} como ${verbo}${papelDeclara() ? ' pela equipe' : ''} ${quando}` : `Finalizar assim: o saldo conta como ${interna ? 'retirado' : 'entregue'} hoje`;
  const linha = ({ it, s }) => `<li>${esc(rotuloItemEntrega(it))}: ${esc(s.situacao === 'parcial' ? `${s.rotulo}, faltam ${s.saldo}` : (interna ? 'a retirar' : 'a entregar') + (s.qtde > 1 ? ` (${s.qtde})` : ''))}</li>`;
  const resolver = !marcasSoLeituraFicha() ? 'resolva no item' : gestaoDaFicha() ? `o saldo dele se confere em ${ONDE_CONFERIR_FICHA}` : 'quem confere o saldo dele é a gestão do PCP';
  const linhaProb = ({ it, s }) => `<li>${esc(rotuloItemEntrega(it))}${s.problema && s.problema.motivo ? ` (${esc(s.problema.motivo)})` : ''}: fica com problema; ${esc(resolver)}</li>`;
  const titulo = n ? (interna ? 'Ainda há itens a retirar' : 'Ainda há itens a entregar') : (np === 1 ? 'Item com problema de entrega' : 'Itens com problema de entrega');
  const box = document.createElement('div');
  box.id = 'saldo-entrega-box';
  box.className = 'wpp-picker-overlay';
  box.innerHTML = `
    <div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-labelledby="saldo-ent-tit">
      <div class="wpp-picker-head"><strong id="saldo-ent-tit">${titulo}</strong></div>
      <div class="wpp-picker-body">
        ${citaERP}
        ${n ? `<p class="text-muted" style="font-size:.85rem;margin-bottom:8px">O.S ${esc(os.numero || '')}: ${n} ${n === 1 ? 'item' : 'itens'} com saldo (${p.unidades} ${p.unidades === 1 ? 'unidade' : 'unidades'}).</p>
        <ul class="saldo-ent-lista">${p.pendentes.slice(0, 12).map(linha).join('')}${n > 12 ? `<li>e mais ${n - 12}</li>` : ''}</ul>` : ''}
        ${np ? `<p class="text-muted saldo-ent-sub">${n ? 'Fora da marcação, com problema aberto:' : `O.S ${esc(os.numero || '')}: ${np === 1 ? 'um item' : `${np} itens`} com problema aberto, fora da marcação:`}</p>
        <ul class="saldo-ent-lista saldo-ent-prob">${prob.slice(0, 12).map(linhaProb).join('')}${np > 12 ? `<li>e mais ${np - 12}</li>` : ''}</ul>` : ''}
        <div class="saldo-ent-acoes">
          <button type="button" class="btn-success" data-saldo="marcar">${esc(principal)}</button>
          <button type="button" class="btn-ghost" data-saldo="manter">${n ? 'Manter aberta, entrega parcial' : 'Manter aberta'}</button>
          <button type="button" class="btn-ghost" data-saldo="voltar">Voltar</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(box);
  box.querySelectorAll('[data-saldo]').forEach(b => { b.onclick = () => { box.remove(); aoEscolher(b.dataset.saldo); }; });
  // autofocus não vale em HTML inserido depois da carga: o foco vai na mão para o padrão.
  const padrao = box.querySelector('[data-saldo="marcar"]');
  if (padrao) try { padrao.focus(); } catch {}
}

function blocoItens(os, ro, done) {
  const cfg = STORE.getCFG();
  const itens = os.itens || [];
  const prontos = itens.filter(i => i.pronto).length;
  const resumoEnt = resumoEntregaFichaTexto(os);

  const markGroup = (field, opts) => `<div class="mark-group" data-mark="${field}">${
    opts.map(o => `<button type="button" class="mark-opt ${os[field] === o ? 'on' : ''}" data-mark-val="${esc(o)}" ${ro ? 'disabled' : ''}>${esc(o)}</button>`).join('')
  }</div>`;

  // Itens são estáticos (vêm do pedido/PDF). Só itens adicionados manualmente
  // (it.manual) ficam editáveis. A verificação usa ✓ (verificado) / ✗ (reprovado).
  // O retrabalho que o instalador marcou no espelho (motivo, observação e a
  // foto do problema) aparece embaixo do item: quem decide o retrabalho é o
  // PCP, e a foto tirada em cima da escada não chegava a ninguém.
  // O código do item (uid, E1) vai em cada controle: o handler acha o item
  // por ele (itemDoDraft). Item antigo, ainda sem código, vai pela posição.
  /* A linha Entrega (E4), embaixo de cada item: a situação do item e os
     botões de quem pode marcar. Item com marca de entrega não sai da lista
     (o servidor o devolveria), e a quantidade dele não desce abaixo do que
     já foi entregue (o handler segura). Sem o motor (cache misto), a tabela
     é a de antes. O item que saiu do ERP (E8: a mescla horária o manteve
     porque tem marca) leva a linha 'Saiu do ERP' logo embaixo. */
  const comEntrega = temMotorEntrega();
  const cols = 6;
  const conferidos = itensConferidosDaFicha(os);
  const gestaoConf = ['admin', 'pcp'].includes(STATE.user && STATE.user.papel) && typeof conferirItensEntrega === 'function';
  const rows = itens.map((it, i) => {
    /* O ITEM CITADO NUMA CONFERÊNCIA (U5 da revisão da onda operação): o
       servidor devolve a identidade gravada (M12); a ficha já o mostra só
       leitura, sem "× remover", com a explicação e o caminho para revisar a
       parcial. */
    const conferido = conferidos.has(i);
    const lock = it.manual && !conferido ? '' : 'readonly';
    const marcado = temMarcaEntrega(it);
    const u = `data-iuid="${esc(uidItemOk(it.uid) ? it.uid : '')}"`;
    /* Quem não vê valores não tira item que já está gravado (M19, onda
       acabamento): ele pode ter valor que esta conta não vê, e o servidor o
       devolveria. O item que esta ficha acabou de criar ainda sai. */
    const gravadoSemVer = !podeVerValores() && itemJaGravado(os, it);
    const del = !it.manual ? ''
      : gravadoSemVer ? `<span class="ent-fica" title="Item já gravado: só a gestão do PCP tira item da O.S.">🔒 fica</span>`
      : conferido ? `<span class="ent-fica" title="Item numa entrega conferida: não muda nem sai da lista.">🔒 conferido</span>`
      : marcado ? `<span class="ent-fica" title="${esc(marcasSoLeituraFicha() ? `Item com marca de entrega não sai da lista. O saldo que falta se confere em ${ONDE_CONFERIR_FICHA}, pela gestão.` : 'Item com marca de entrega não sai da lista. Para tirar o saldo que falta, a gestão usa Cancelar item.')}">🔒 fica</span>`
      : `<button class="btn-xs btn-danger edit-only" data-item-del="${i}" ${u} title="Remover item" aria-label="Remover item ${esc(it.descricao || it.item || i+1)}">× remover</button>`;
    return `
    <tr data-item-row="${i}" ${u} class="${it.pronto ? 'item-ok' : ''} ${it.reprovado ? 'item-reprov' : ''}">
      <td data-label="Item"><input data-item="${i}.item" ${u} value="${esc(it.item)}" ${lock}></td>
      <td data-label="Descrição"><input data-item="${i}.descricao" ${u} value="${esc(it.descricao)}" ${lock}></td>
      <td data-label="Medidas"><input data-item="${i}.medidas" ${u} value="${esc(it.medidas)}" ${lock}></td>
      <td data-label="Qtde"><input data-item="${i}.qtde" ${u} value="${esc(it.qtde)}" inputmode="numeric" ${lock}${marcado && it.manual ? ' title="Item com entrega: a quantidade não fica abaixo do que já foi entregue."' : ''}></td>
      <td class="verif-cell" data-label="Verificação">
        <button type="button" class="verif-btn verif-ok ${it.pronto ? 'on' : ''}" data-item-verif="${i}.ok" ${u} title="Verificado" aria-label="Marcar verificado: ${esc(it.descricao || it.item || i+1)}" aria-pressed="${!!it.pronto}" ${ro ? 'disabled' : ''}>✓</button>
        <button type="button" class="verif-btn verif-no ${it.reprovado ? 'on' : ''}" data-item-verif="${i}.no" ${u} title="Reprovado" aria-label="Marcar reprovado: ${esc(it.descricao || it.item || i+1)}" aria-pressed="${!!it.reprovado}" ${ro ? 'disabled' : ''}>✗</button>
      </td>
      <td class="item-del-cell">${del}</td>
    </tr>
    ${conferido && it.manual ? `<tr class="motivo-row item-conferido"><td colspan="${cols}" data-label="Conferido">🔒 Este item está numa entrega conferida: número, descrição, medida, quantidade e valor não mudam, e ele não sai da lista. Para corrigi-lo, a gestão revisa ou anula antes a entrega conferida, com motivo${gestaoConf ? `: <button type="button" class="btn-ghost btn-xs" data-controle="itens" data-controle-os="${esc(os.id)}">Conferir itens e equipe</button>` : ', em "Conferir itens e equipe" (Conferência e acompanhamento).'}</td></tr>` : ''}
    ${it.saiuDoERP && typeof it.saiuDoERP === 'object' ? `<tr class="motivo-row item-saiu-erp"><td colspan="${cols}" data-label="ERP">Saiu do ERP${fmtDataBR(it.saiuDoERP.em) ? ' em ' + fmtDataBR(it.saiuDoERP.em) : ''}. Fica na O.S. porque tem marca.</td></tr>` : ''}
    ${comEntrega ? linhaEntregaHTML(it, i, os, ro, u, cols) : ''}
    ${valorItemHTML(it, i, os, ro, u, cols, conferido)}
    ${it.reprovado ? `<tr class="motivo-row"><td colspan="${cols}" data-label="O que deu errado?"><input data-item="${i}.motivoReprovado" ${u} value="${esc(it.motivoReprovado || '')}" placeholder="❗ O que deu errado neste item?"></td></tr>` : ''}
    ${it.statusInst === 'retrab' ? `<tr class="motivo-row"><td colspan="${cols}" data-label="Retrabalho na instalação">🔴 Retrabalho na instalação: ${esc(it.motivo || 'sem motivo')}${it.obsProb ? ` (${esc(it.obsProb)})` : ''}${it.fotoProbId ? `<div class="fotos-grid"><div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(it.fotoProbId)}" alt="foto do problema"></div></div>` : ''}</td></tr>` : ''}`;
  }).join('');

  return `
  <details class="card-fs ${done ? 'done' : ''}" data-bloco="itens">
    <summary>Serviço &amp; Itens ${done ? '<span class="sum-check">✓</span>' : ''}<span class="item-progress" style="margin-left:auto">${prontos}/${itens.length} prontos</span></summary>
    <div class="fs-body">
      <div class="field-row">
        <div class="field"><label>Acesso</label>${markGroup('acesso', ACESSO_OPTS)}</div>
        <div class="field"><label>Fixação</label>${markGroup('fixacao', FIXACAO_OPTS)}</div>
      </div>
      <div class="field">
        <label>Ferramentas</label>
        ${chipsField('ferramentas', os.ferramentas || [], cfg.ferramentas, ro)}
      </div>
      <div class="field">
        <label>Suprimentos (ex.: álcool, flanela)</label>
        ${chipsField('suprimentos', os.suprimentos || [], cfg.suprimentos, ro)}
      </div>
      ${comEntrega ? conferirEntregaFichaHTML(os, gestaoConf) : ''}
      <table class="items-table items-cards"${fmsgAttr('itens')}>
        <thead><tr><th>Item</th><th>Descrição</th><th>Medidas</th><th>Qtde</th><th>OK</th><th></th></tr></thead>
        <tbody id="itens-tbody">${rows || `<tr><td colspan="${cols}" class="text-muted" style="text-align:center;padding:12px">Nenhum item</td></tr>`}</tbody>
      </table>
      ${fmsgHTML(os, 'itens')}
      ${itens.length ? `<div class="items-total">${itens.length} ${itens.length === 1 ? 'item' : 'itens'}${resumoEnt ? ` · <span class="ent-resumo">${esc(resumoEnt)}</span>` : ''}</div>` : ''}
      ${(saldoERP => saldoERP ? erpSaldoAvisoHTML(saldoERP) : '')(canceladaNaTela(os) ? null : erpSaldoDoCard(os))}
      <div class="flex gap-8 edit-only">
        <button class="btn-ghost btn-sm" id="btn-add-item">+ Item manual</button>
        <button class="btn-ghost btn-sm" id="btn-import-itens">📄 Importar itens do PDF</button>
      </div>
    </div>
  </details>`;
}

/* O CAMINHO DA ENTREGA DOS ITENS NA O.S. ABERTA (revisão da onda acabamento,
   U1). Com as marcas por item só leitura (D-016), a linha "Entrega · a
   entregar (N)" de cada item ficou sem botão nem caminho. Uma vez no bloco,
   acima da lista: a gestão tem o "Conferir itens e equipe" (o mesmo de
   Conferência e acompanhamento); quem não é gestão lê quem confere e onde.
   Só na O.S. aberta, não cancelada, com saldo a entregar num item que não é
   serviço (ou saldo a conferir na conferência gravada). */
function conferirEntregaFichaHTML(os, gestao) {
  if (!os || os.finalizadaEm || !marcasSoLeituraFicha() || (typeof canceladaNaTela === 'function' && canceladaNaTela(os))) return '';
  let quanto = '';
  if (os.conferenciasEntrega?.length) {
    // Com conferência gravada, o saldo é o dela (D-016), não o das marcas antigas.
    let e = null;
    try { e = typeof CONFERENCIA_ENTREGA !== 'undefined' ? CONFERENCIA_ENTREGA.estado(os) : null; } catch { e = null; }
    if (!e) return '';
    if (e.situacao === 'inconsistente') quanto = 'A conferência desta O.S. precisa ser revista.';
    else if (e.saldoUnidades > 0) quanto = `${e.saldoUnidades === 1 ? '1 unidade' : e.saldoUnidades + ' unidades'} a conferir.`;
    else return '';
  } else {
    let comSaldo = 0;
    for (const it of Array.isArray(os.itens) ? os.itens : []) {
      if (!it || typeof it !== 'object') continue;
      try { if (!ENTREGA_ITEM.ehServico(it) && ENTREGA_ITEM.situacaoItem(it, os).saldo > 0) comSaldo++; } catch {}
    }
    if (!comSaldo) return '';
    quanto = `${comSaldo === 1 ? '1 item' : comSaldo + ' itens'} a ${isInterno(os) ? 'retirar' : 'entregar'}.`;
  }
  return gestao
    ? `<div class="ent-conferir" role="note"><span>${esc(quanto)} A entrega dos itens se confere pela gestão, por unidade e dia:</span><button type="button" class="btn-primary btn-sm" data-controle="itens" data-controle-os="${esc(os.id)}">Conferir itens e equipe</button></div>`
    : `<p class="ent-conferir" role="note">${esc(quanto)} A entrega dos itens não se marca na ficha: quem confere é a gestão do PCP, em ${esc(ONDE_CONFERIR_FICHA)}.</p>`;
}
// O item já está na O.S. guardada neste aparelho (pelo código do item); o rascunho salvo também conta.
function itemJaGravado(os, it) {
  const g = os && typeof STORE !== 'undefined' && typeof STORE.getOS === 'function' ? STORE.getOS(os.id) : null;
  if (!g || !Array.isArray(g.itens) || !it || !uidItemOk(it.uid)) return false;
  return g.itens.some(x => x && x.uid === it.uid);
}
/* Os itens da ficha citados numa conferência por entrega gravada (U5 da
   revisão da onda operação), pela posição: a mesma citação do servidor
   (protegerItensConferidos), pela chave da conferência. */
function itensConferidosDaFicha(os) {
  const regs = os && Array.isArray(os.conferenciasEntrega) ? os.conferenciasEntrega : [];
  if (!regs.length || typeof CONFERENCIA_ENTREGA === 'undefined') return new Set();
  const citadas = new Set();
  for (const e of regs) for (const p of (e && Array.isArray(e.itens) ? e.itens : [])) if (p && typeof p === 'object') citadas.add(String(p.chave ?? ''));
  let cat = [];
  try { cat = CONFERENCIA_ENTREGA.catalogo(os); } catch { cat = []; }
  return new Set(cat.filter(c => citadas.has(c.chave)).map(c => c.indice));
}

/* ── Bloco 3: Agendamento & Confirmação ──────────────────────────────────── */
function alertasAgendaHTML(os) {
  const base = STORE.getAllOS().filter(o => o.id !== os.id).concat(os);
  const conflitos = OPERACAO.diasAgenda(os).flatMap(dia => OPERACAO.conflitos(base,dia).filter(c => c.a.id===os.id || c.b.id===os.id).map(c => ({...c,dia})));
  if (!conflitos.length) return '';
  return `<div class="conflitos-agenda"><strong>Conferir disponibilidade antes da saída</strong><p>Possível uso simultâneo de equipe ou veículo. Confira duração e deslocamento.</p>${conflitos.map(c => `<div class="conflito-linha">${esc(fmtDataBR(c.dia))} · O.S ${esc((c.a.id===os.id?c.b:c.a).numero || '—')} · ${esc([...c.equipe,c.veiculo].filter(Boolean).join(', '))}</div>`).join('')}</div>`;
}

/* ── PRAZO COMBINADO E RETORNO PREVISTO (F15, 29/09/2026) ──────────────────
   Decisões do dono: o prazo é a PRIMEIRA data agendada no PCP, congelada (o
   servidor grava quando a O.S. ganha a primeira data; a O.S. antiga tem o
   prazo lido do histórico de remarcações). O retorno previsto é a hora
   DIGITADA pela gestão, por dia da agenda; sem hora digitada, o retorno
   antecipado não é medido (D-011: medido ou não, ele não tira nada sozinho).
   Os dois ficam fora de `instalacao` e não passam pelo setField: mexer neles
   não zera a confirmação do cliente nem o carro liberado. Só admin e pcp
   digitam; o servidor carimba quem e quando e guarda no diário. */
const podeDigitarPrevisto = () => ['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''));
// As linhas cruas da ficha (inclusive a que só tem a saída digitada), por dia.
function linhasRetornoPrevisto(os) {
  const v = os && os.retornoPrevisto;
  return (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []).filter(e => e && typeof e === 'object' && OPERACAO.dia(e.dia));
}
/* Troca a saída ou o retorno previsto de UM dia no rascunho. Dia que saiu da
   agenda (remarcada) sai da lista na próxima edição; dia sem saída e sem
   retorno sai também. Lista vazia vira null: a gestão limpando de propósito. */
function definirRetornoPrevisto(os, dia, campo, valor) {
  if (!os || !['saida', 'hora'].includes(campo) || !OPERACAO.dia(dia)) return false;
  const dias = OPERACAO.diasAgenda(os);
  // Dia que não está na agenda (a data mudou com a ficha aberta): a hora
  // sumiria da tela e não valeria em dia nenhum. Quem chama repinta o bloco.
  if (!dias.includes(dia)) return false;
  const linhas = linhasRetornoPrevisto(os);
  const velho = linhas.find(e => e.dia === dia) || { dia, hora: '', saida: '' };
  const lista = linhas.filter(e => e.dia !== dia && dias.includes(e.dia)).map(e => ({ ...e }));
  const novo = { ...velho, dia, [campo]: String(valor || '').trim() };
  if (novo.hora || novo.saida) lista.push(novo);
  lista.sort((a, b) => a.dia.localeCompare(b.dia));
  os.retornoPrevisto = lista.length ? lista : null;
  return true;
}
/* Pede ao servidor a correção do prazo (só admin e pcp, motivo de 15 letras
   ou mais). Devolve a causa quando não dá, ou ''. Remarcação pedida pelo
   cliente não se corrige aqui: vira abono. */
function pedirCorrecaoPrazo(os, data, motivo) {
  if (!podeDigitarPrevisto()) return 'Só a gestão do PCP (admin ou pcp) corrige o prazo combinado.';
  const d = OPERACAO.diaPlausivel(data);
  if (!d) return 'Escolha a data do prazo corrigido.';
  const m = String(motivo || '').trim();
  if (m.length < 15) return 'Escreva o motivo da correção com 15 letras ou mais.';
  const atual = OPERACAO.prazoCombinadoDe(os);
  if (atual && atual.data === d) return 'O prazo combinado já é ' + fmtDataBR(d) + '.';
  os.prazoCombinado = { corrigir: true, data: d, motivo: m.slice(0, 300), fonte: 'correcao' };
  return '';
}
/* O aviso e o "digitado por" de um dia. Ficam num rodapé próprio: digitar a
   hora repinta só ele, e não o campo (repintar o campo de hora no meio da
   digitação gravava outra hora no Chrome do PC da fábrica). */
function retornoRodapeHTML(os, d) {
  const e = linhasRetornoPrevisto(os).find(x => x.dia === d) || {};
  const saida = String(e.saida || ''), hora = String(e.hora || '');
  const aviso = saida && !hora ? 'Digite o retorno previsto: a saída sozinha não vale.'
    : saida && hora && saida >= hora ? 'A saída prevista precisa ser antes do retorno.' : '';
  const quem = e.por && hora ? `<small class="text-muted">digitado por ${esc(e.por)}${e.em ? ' em ' + esc(fmtDataBR(e.em)) : ''}</small>` : '';
  /* O retorno previsto não é obrigatório (decisão do dono): a Equipe fica
     "ok" sem ele, e a ficha só avisa o que se perde (revisão da F23). */
  const dica = !hora && !aviso ? '<p class="fe-dica">Sem retorno previsto: o retorno antecipado não é medido.</p>' : '';
  return `${aviso ? `<p class="retorno-aviso" role="alert">${esc(aviso)}</p>` : ''}${quem}${dica}`;
}
function prazoRetornoHTML(os, ro) {
  const pc = OPERACAO.prazoCombinadoDe(os);
  const agendaAtual = OPERACAO.dia(os.instalacao && os.instalacao.data);
  const gestao = podeDigitarPrevisto() && !ro;
  const pedido = os.prazoCombinado && os.prazoCombinado.corrigir;
  const origem = !pc ? '' : pedido ? 'correção enviada, o servidor confirma ao sincronizar'
    : pc.fonte === 'correcao' ? 'corrigido' + (os.prazoCombinado && os.prazoCombinado.motivo ? ': ' + os.prazoCombinado.motivo : '')
    : pc.derivado && pc.fonte === 'agendaLog' ? 'primeira data do histórico de remarcações'
    : 'primeira data agendada';
  const semPrazo = !pc && !pedido && os.prazoCombinado && typeof os.prazoCombinado === 'object' && os.prazoCombinado.fonte === OPERACAO.PRAZO_SEM_AGENDA;
  const prazo = pc
    ? `<p class="prazo-linha">Prazo combinado: <strong>${esc(fmtDataBR(pc.data))}</strong> <span class="text-muted">· ${esc(origem)}</span>${agendaAtual && agendaAtual !== pc.data ? ` <span class="badge sem-valor" title="Remarcar não muda o prazo combinado. Remarcação pedida pelo cliente vira abono.">agenda atual ${esc(fmtDataBR(agendaAtual))}</span>` : ''}</p>`
    : semPrazo ? '<p class="prazo-linha text-muted">Prazo combinado: <strong>sem prazo</strong>. A O.S. já estava entregue quando ganhou data ou equipe no PCP.</p>'
    : '<p class="prazo-linha text-muted">Prazo combinado: nasce com a primeira data agendada no PCP. A previsão do ERP não conta.</p>';
  /* O PRAZO PARA CONFERIR (M3, onda operação): mudado no mesmo minuto em que
     congelou, ou mais de 20 dias longe da previsão do ERP. Só a gestão vê; a
     correção é a de sempre, com motivo. */
  const alertaPrazo = podeDigitarPrevisto() && !pedido && typeof OPERACAO.prazoParaConferir === 'function' ? OPERACAO.prazoParaConferir(os) : null;
  const avisoPrazo = alertaPrazo ? `<p class="retorno-aviso prazo-conferir" role="note" data-prazo-conferir="${esc(alertaPrazo.tipo)}">Prazo para conferir: ${esc(alertaPrazo.motivo)}. Se estiver errado, use "Corrigir o prazo", com o motivo.</p>` : '';
  /* O prazo para conferir (U2 da revisão da onda operação): o "Prazo correto"
     já vem com a data da agenda, não com a congelada que está em dúvida. */
  const corrigir = gestao && (pc || semPrazo) ? `<details class="prazo-corrigir"${alertaPrazo ? ' open' : ''}><summary>Corrigir o prazo</summary>
      <p class="text-muted">Só para prazo gravado errado. Remarcação pedida pelo cliente não se corrige aqui: vira abono.</p>
      <div class="field-row"><div class="field"><label for="prazo-corr-data">Prazo correto</label><input type="date" id="prazo-corr-data" value="${esc(alertaPrazo && agendaAtual ? agendaAtual : pc ? pc.data : agendaAtual)}"></div>
      <div class="field"><label for="prazo-corr-motivo">Motivo (15 letras ou mais)</label><input id="prazo-corr-motivo" maxlength="300"></div></div>
      <button type="button" class="btn-ghost btn-sm" id="btn-prazo-corrigir">Gravar correção</button></details>` : '';
  const dias = OPERACAO.diasAgenda(os);
  const linhas = linhasRetornoPrevisto(os);
  const semana = d => { const x = parseLocalDate(d); return x ? DIAS_SEMANA[x.getDay()] + ' ' : ''; };
  const dia = d => {
    const e = linhas.find(x => x.dia === d) || {};
    const saida = String(e.saida || ''), hora = String(e.hora || '');
    const campos = gestao
      ? `<div class="field"><label for="rp-saida-${esc(d)}">Saída prevista</label><input type="time" id="rp-saida-${esc(d)}" data-rp-dia="${esc(d)}" data-rp-campo="saida" value="${esc(saida)}"></div>
         <div class="field"><label for="rp-hora-${esc(d)}">Retorno previsto</label><input type="time" id="rp-hora-${esc(d)}" data-rp-dia="${esc(d)}" data-rp-campo="hora" value="${esc(hora)}"></div>`
      : `<p>${hora ? `${saida ? 'Saída ' + esc(saida) + ' · ' : ''}Retorno previsto <strong>${esc(hora)}</strong>` : '<span class="text-muted">Sem retorno previsto digitado.</span>'}</p>`;
    return `<div class="retorno-dia"><strong>${esc(semana(d) + fmtDataBR(d))}</strong><div class="field-row">${campos}</div><div id="rp-rodape-${esc(d)}">${retornoRodapeHTML(os, d)}</div></div>`;
  };
  const retornos = dias.length
    ? dias.map(dia).join('')
    : '<p class="text-muted">Defina a data da instalação para digitar o retorno previsto.</p>';
  return `${prazo}${avisoPrazo}${corrigir}
    <div class="retorno-previsto"><p class="retorno-titulo">Retorno previsto <span class="text-muted">· digitado pela gestão; sem hora digitada, o retorno antecipado não é medido (com ou sem hora, ele fica só registrado, sem tirar nada sozinho)</span></p>${retornos}</div>`;
}

function blocoAgenda(os, ro, done) {
  const cfg = STORE.getCFG();
  const inst = os.instalacao || {};
  const periodoOpts = PERIODO_OPTS.map(o => `<option ${inst.periodo === o ? 'selected' : ''}>${o}</option>`).join('');
  const confClass = os.confirmacao === 'Confirmado' ? 'confirmado'
    : os.confirmacao === 'Pendente' ? 'pendente'
    : os.confirmacao === 'Recusado' ? 'recusado' : 'nenhum';
  const confOpts = CONF_OPTS.map(o => `<option value="${o}" ${os.confirmacao === o ? 'selected' : ''}>${o || 'Selecionar'}</option>`).join('');
  const canalSel = os.confCanal && !CANAL_OPTS.includes(os.confCanal) ? `<option selected>${esc(os.confCanal)}</option>` : '';
  const canalOpts = CANAL_OPTS.map(o => `<option ${os.confCanal === o ? 'selected' : ''}>${o}</option>`).join('');

  return `
  <details class="card-fs ${done ? 'done' : ''}" data-bloco="agenda">
    <summary>Agendamento &amp; Confirmação ${done ? '<span class="sum-check">✓ completo</span>' : ''}</summary>
    <div class="fs-body">
      <div class="field-row3">
        <div class="field"><label>Data instalação</label><input type="date" data-f="instalacao.data" value="${esc(inst.data)}"${fmsgAttr('instalacao.data')}>${fmsgHTML(os, 'instalacao.data')}</div>
        <div class="field"><label>Período *</label><select data-f="instalacao.periodo"${fmsgAttr('instalacao.periodo')}><option value=""></option>${periodoOpts}</select>${fmsgHTML(os, 'instalacao.periodo')}</div>
        <div class="field"><label>Hora (se "Horário")</label><input type="time" data-f="instalacao.hora" value="${esc(inst.hora)}"${fmsgAttr('instalacao.hora')}>${fmsgHTML(os, 'instalacao.hora')}</div>
      </div>
      <div class="field-row3">
        <div class="field"><label>Duração (dias)</label><input type="number" min="1" data-f="instalacao.duracaoDias" value="${esc(inst.duracaoDias || 1)}"></div>
        <div class="field"><label>Responsável pelo agendamento</label>${chipsField('responsavelAgenda', os.responsavelAgenda || [], cfg.responsaveis, ro)}</div>
        <div class="field"><label>Veículo</label>
          <select data-f="veiculo"><option value=""></option>${veiculoOptionsFicha(os.veiculo, cfg, os.veiculoId)}</select>
        </div>
      </div>
      <div class="field aloc-campo">
        <label>Equipe</label>
        ${!ro && typeof ALOCUI !== 'undefined' ? `<div class="aloc-host" id="ficha-equipe" role="group" aria-label="Equipe da O.S."${fmsgAttr('equipe')}></div>` : chipsField('equipe', os.equipe || [], cfg.instaladores, ro)}
        ${fmsgHTML(os, 'equipe')}
        ${notaACadastrarHTML(os)}
      </div>
      ${isInterno(os) ? '' : `<div class="prazo-retorno" id="prazo-retorno">${prazoRetornoHTML(os, ro)}</div>`}
      <div class="field"><label>Obs agenda</label><textarea data-f="obsAgenda">${esc(os.obsAgenda)}</textarea></div>
      <div id="agenda-alertas" aria-live="polite">${alertasAgendaHTML(os)}</div>

      <div class="conf-block">
        <div class="conf-head">
          <strong>Confirmação com o cliente</strong>
          <span class="conf-badge ${confClass}">${os.confirmacao || 'Não confirmado'}${os.confirmacao === 'Confirmado' && !OPERACAO.confirmadaHoje(os) ? ' · confirmar hoje' : ''}</span>
        </div>
        <div class="conf-ref">
          👤 <strong>${esc(os.cliente || 'Cliente não informado')}</strong>
          ${(() => {
            const dig = String(os.whatsapp || '').replace(/\D/g, '');
            if (dig.length >= 10) {
              const sem55 = (dig.startsWith('55') && dig.length > 11) ? dig : '55' + dig;
              return `· <a class="inline-link" target="_blank" href="https://wa.me/${esc(sem55)}">📱 ${esc(maskTel(os.whatsapp))}</a>`;
            }
            return `· <span class="conf-falta">⚠ sem WhatsApp: preencha na etapa Dados</span>`;
          })()}
        </div>
        <div class="field-row3">
          <div class="field"><label>Situação</label><select data-f="confirmacao"${fmsgAttr('confirmacao')}>${confOpts}</select>${fmsgHTML(os, 'confirmacao')}</div>
          <div class="field"><label>Canal</label><select data-f="confCanal"><option value="">Selecionar</option>${canalOpts}${canalSel}</select></div>
          <div class="field"><label>Hora</label><input type="time" data-f="confHora" value="${esc(os.confHora)}"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Confirmado por</label><select data-f="confPor"><option value="">Selecionar</option>${peopleOptions(cfg, os.confPor)}</select></div>
          <div class="field"><label>Obs</label><input data-f="confObs" value="${esc(os.confObs)}"></div>
        </div>
        <details class="conf-acomp"${(os.confAcompanha || os.confAcompanhaContato) ? ' open' : ''}>
          <summary>+ Acompanhante da empresa (opcional)</summary>
          <div class="field-row">
            <div class="field"><label>Nome</label><input data-f="confAcompanha" value="${esc(os.confAcompanha)}"></div>
            <div class="field"><label>Contato</label><input type="tel" inputmode="tel" data-f="confAcompanhaContato" data-mask="tel" value="${esc(maskTel(os.confAcompanhaContato))}" placeholder="(00) 00000-0000"></div>
          </div>
        </details>
        <button class="btn-success btn-sm edit-only mt-8" id="btn-confirmei">✓ Confirmei agora</button>
      </div>
    </div>
  </details>`;
}

/* ── EQUIPE E DIVISÃO NA FICHA (F10, 30/09/2026) ────────────────────────────
   O campo Equipe (bloco 3) é o componente único (alocacao-ui.js) no modo só
   pessoas: quem vai, com foto, equipe num toque, busca tolerante e o chip
   marcado quando a pessoa já está em outra O.S. no mesmo horário. Grava
   os.equipe como sempre (cada mudança, uma gravação da ficha).
   O bloco "Divisão da equipe" (5) é o mesmo componente com líder, percentual
   e prévia, só para admin e pcp e só em O.S. externa. Ele grava pelo caminho
   da F09: nada vai até "Confirmar divisão", e uma confirmação é uma gravação
   (o histórico da divisão tem teto de 40 linhas no servidor). Como a
   conferência da volta, não trava na O.S. finalizada: é da gestão e não mexe
   na execução. */
const podeDividirFicha = os => !!os && !isInterno(os) && typeof ALOCUI !== 'undefined'
  && ['admin', 'pcp'].includes(STATE.user && STATE.user.papel) && podeEditar();
function blocoDivisao(os, done) {
  /* A O.S. confirmada pela participação antiga da apuração (revisão da F23):
     a divisão dela aparece como confirmada, com os percentuais, e o
     componente fica recolhido, para quem quiser gravar uma divisão nova. */
  const antiga = participacaoAntigaFicha(os);
  const componente = `<div id="ficha-divisao" class="aloc-host"></div>
      <div class="aloc-acoes"><button type="button" class="btn-primary" id="ficha-div-ok">Confirmar divisão</button><button type="button" class="btn-ghost" id="ficha-div-recomecar" hidden>Recomeçar pela divisão gravada</button></div>
      <p class="aloc-status" id="ficha-div-status" role="status" aria-live="polite"></p>`;
  return `
  <details class="card-fs aloc-bloco-divisao lock-allow ${done ? 'done' : ''}" data-bloco="divisao">
    <summary>Divisão da equipe ${done ? '<span class="sum-check">✓ confirmada</span>' : ''}</summary>
    <div class="fs-body">
      <p class="aloc-dica">Quem liderou e a parte de cada um nesta O.S. Só a gestão (admin e PCP) divide. Confirmar grava a divisão, e a equipe da O.S. passa a ser a desta divisão.</p>
      ${antiga ? `${divisaoAntigaFichaHTML(antiga)}<details class="fe-div-refazer"><summary>Gravar uma divisão nova nesta O.S.</summary>${componente}</details>` : componente}
    </div>
  </details>`;
}
// A divisão desta O.S. conta como confirmada (a régua da F08: válida, não desatualizada, mesma gente).
const divisaoConfirmadaFicha = os => typeof DIVISAO !== 'undefined' && typeof DIVISAO.alocacaoConfirmada === 'function' && DIVISAO.alocacaoConfirmada(os);
/* A PARTICIPAÇÃO ANTIGA QUE AINDA CONFIRMA A O.S. (a régua da F11, a mesma
   da Performance, perfRegistro): sem divisão na O.S., a participação gravada
   no blob da apuração vale, se é válida e não é mais velha que a última
   mudança da divisão. Sem performance.js (o celular), não há. */
function participacaoAntigaFicha(os) {
  if (!os || isInterno(os) || typeof perfParticipacaoVale !== 'function' || typeof PERF === 'undefined') return null;
  if (os.alocacao && typeof os.alocacao === 'object' && !Array.isArray(os.alocacao)) return null;
  const pp = ((STORE.getCFG() || {}).performancePCP) || {};
  const p = (Array.isArray(pp.participacoes) ? pp.participacoes : []).find(x => x && x.id === os.id);
  const vale = p ? perfParticipacaoVale(os, p) : null;
  return vale && Array.isArray(vale.membros) && vale.membros.length && !PERF.validar(vale.membros) ? vale : null;
}
// 'alocacao' (a divisão da O.S.), 'antiga' (a participação da apuração) ou '' (a confirmar).
const estadoDivisaoFicha = os => (divisaoConfirmadaFicha(os) ? 'alocacao' : participacaoAntigaFicha(os) ? 'antiga' : '');
function divisaoAntigaFichaHTML(p) {
  const ms = typeof perfMembrosAntigos === 'function' ? perfMembrosAntigos(p) : p.membros;
  const pct = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const quando = p.em && Number.isFinite(Date.parse(p.em)) ? new Date(p.em).toLocaleDateString('pt-BR') : '';
  const quem = [p.por ? 'por ' + p.por : '', quando ? 'em ' + quando : ''].filter(Boolean).join(' ');
  return `<section class="aloc-antiga fe-div-antiga" aria-label="Divisão confirmada pelo jeito antigo">
      <h4>Confirmada pelo jeito antigo <small>a participação da apuração</small></h4>
      <p class="aloc-aviso">Esta O.S. conta na Performance com a divisão abaixo${quem ? ', conferida ' + esc(quem) : ''}. Não falta nada aqui. Gravar uma divisão nova nesta O.S. passa a valer no lugar dela.</p>
      <ul>${ms.map(m => `<li>${esc(m.nome)} · ${pct(m.percentual)}%</li>`).join('')}</ul>
      ${p.equipeNome ? `<p class="aloc-antiga-extra">Equipe: ${esc(p.emblema || '')} ${esc(p.equipeNome)}</p>` : ''}
    </section>`;
}
// Quem já está em outra O.S. no mesmo horário (e quem o RH diz que está fora), pelo que a ficha mostra agora.
function ocupadosDaFicha(os) {
  const i = (os && os.instalacao) || {};
  if (!os || isInterno(os) || !OPERACAO.dia(i.data)) return new Map();
  const extra = {os, hora: i.hora, duracaoDias: i.duracaoDias};
  if (typeof ocupadosNoDiaCasa === 'function') return ocupadosNoDiaCasa(i.data, {periodo: i.periodo, hora: i.hora, duracaoDias: i.duracaoDias}, os.id, extra).pessoas;
  return OPERACAO.ocupados(STORE.getAllOS(), i.data, {periodo: i.periodo, hora: i.hora, duracaoDias: i.duracaoDias}, os.id, extra).pessoas;
}
const chavesFicha = id => ({eq: 'ficha-eq:' + id, div: 'ficha-div:' + id});
const equipesDoCadastro = () => ((STORE.getCFG() || {}).performancePCP || {}).equipes || [];
function ligarEquipeDaFicha(ro) {
  if (typeof ALOCUI === 'undefined' || !_modalDraft) return;
  const os = _modalDraft, papel = STATE.user && STATE.user.papel, k = chavesFicha(os.id);
  const oc = ocupadosDaFicha(os);
  const host = document.getElementById('ficha-equipe');
  if (host && !ro) {
    ALOCUI.iniciar(k.eq, {os, equipes: equipesDoCadastro(), papel, modo: 'pessoas', seguirEquipe: true, ocupados: oc,
      dica: podeDividirFicha(os) ? 'Quem vai. Líder e percentuais ficam na etapa Divisão.' : ''});
    ALOCUI.montar(host, k.eq, {aoAlterar: () => equipeDaFichaMudou(k.eq), aoTirar: tirouDaEquipeDaFicha});
  }
  const box = document.getElementById('ficha-divisao');
  if (box && podeDividirFicha(os)) ligarDivisaoDaFicha(box, oc);
}
/* O campo Equipe mudou: a ficha grava os.equipe como sempre gravou (o
   seletor antigo fazia o mesmo no OK) e repinta, porque a etapa, o
   checklist e a divisão dependem da equipe. */
function equipeDaFichaMudou(chave) {
  if (!_modalDraft) return;
  const nova = ALOCUI.paraEquipe(chave).equipe;
  const antes = Array.isArray(_modalDraft.equipe) ? _modalDraft.equipe : [];
  if (nova.length === antes.length && nova.every((x, i) => x === antes[i])) return;
  _modalDraft.equipe = nova;
  saveDraft();
  const foco = document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-aloc-k') : null;
  reRenderModalKeepOpen();
  if (foco) { const alvo = [...document.querySelectorAll('#ficha-equipe [data-aloc-k]')].find(x => x.getAttribute('data-aloc-k') === foco && !x.disabled); if (alvo) try { alvo.focus({preventScroll: true}); } catch {} }
}
/* A EQUIPE TRAZIDA INTEIRA NO CAMPO EQUIPE GRAVA O equipeId AO FECHAR
   (revisão F10). Na Agenda e no Lançar entrega, "Trazer equipe" de admin e
   pcp grava a divisão com o equipeId no mesmo envio; aqui ela ficava no bloco
   5 esperando "Confirmar divisão", e fechar a ficha perdia a equipe
   escolhida, calado. Ao fechar, a divisão que o bloco 5 montou a partir da
   equipe trazida vai junto com o rascunho, numa gravação só (nunca a cada
   toque: o histórico da divisão tem teto de 40 linhas). Só a que veio do
   "Trazer equipe" desta ficha, e só se ninguém mexeu nela à mão: a divisão
   mexida e não confirmada não grava, e a tela diz. */
function divisaoAoFecharFicha() {
  if (typeof ALOCUI === 'undefined' || !_modalDraft || _fichaDivEnviando || !podeDividirFicha(_modalDraft)) return;
  const k = chavesFicha(_modalDraft.id), eq = ALOCUI.estado(k.eq), div = ALOCUI.estado(k.div);
  if (!div || div.modo !== 'divisao' || !ALOCUI.mudou(k.div)) return;
  const num = _modalDraft.numero || '';
  if (div.tocado) { toast(`O.S. ${num}: a divisão mexida na etapa Divisão não foi confirmada e não foi gravada; ela fica guardada neste aparelho. Para gravar, abra a ficha e toque em Confirmar divisão.`, 'error'); return; }
  const trazidas = eq && eq.tocado && Array.isArray(eq.trazidas) ? eq.trazidas : [];
  if (!(ALOCUI.estrutura(k.eq) || []).some(g => g.equipeId != null && trazidas.includes(String(g.equipeId)))) return;
  const r = ALOCUI.aplicarNaOS(k.div, _modalDraft);
  if (r.ok && r.estado === 'aplicada') { markDirty(); const h = _rascDivFicha.get(div); if (h) h.limpar(); }
  else if (!r.ok) toast(`O.S. ${num}: a equipe foi gravada, mas a divisão não: ${r.mensagem} Complete na etapa Divisão.`, 'error');
}
// A hora e a duração não repintam a ficha (o teclado não cai): só os chips.
function repintarOcupadosDaFicha() {
  if (typeof ALOCUI === 'undefined' || !_modalDraft) return;
  const oc = ocupadosDaFicha(_modalDraft), k = chavesFicha(_modalDraft.id);
  for (const ch of [k.eq, k.div]) if (ALOCUI.definirOcupados(ch, oc)) ALOCUI.repintar(ch);
}
let _fichaDivEnviando = false;
/* O RASCUNHO DA DIVISÃO DA FICHA (item 34 da fila de 11/10/2026): a divisão
   mexida e ainda não confirmada fica neste aparelho, pela conta e pela O.S.,
   até o Confirmar divisão; fechar a ficha, a aba ou o tablet não perde os
   percentuais e o líder (antes a ficha avisava "não foi gravada" e a montagem
   sumia). Um rascunho por montagem aberta (a ficha repinta e liga de novo: o
   mesmo estado do componente usa o mesmo rascunho). A divisão gravada que
   mudou em outro aparelho, ou a equipe da O.S. que mudou, não recebe o
   rascunho. Nunca R$. */
const _rascDivFicha = new WeakMap();
function rascunhoDivisaoDaFicha(box, chave, osId) {
  const st = ALOCUI.estado(chave);
  if (!st || typeof ligarRascunhoEstado !== 'function') return null;
  const aviso = h => {
    if (!h.recuperado() || !box || !box.parentNode) return;
    const antes = box.previousElementSibling;
    if (antes && antes.classList && antes.classList.contains('rasc-aviso')) return;
    avisoRascunhoEl(box, 'Voltou a divisão que você tinha montado nesta O.S. e não chegou a confirmar.', h.descartar);
  };
  let h = _rascDivFicha.get(st);
  if (h) { aviso(h); return h; }
  h = ligarRascunhoEstado('ficha-divisao', osId, {
    ler: () => ({aloc: ALOCUI.retrato(chave)}),
    aplicar: (e, como) => ALOCUI.estado(chave) === st && !!e && ALOCUI.aplicarRetrato(chave, e.aloc, como && como.descartar ? {tocado: !!(e.aloc && e.aloc.tocado)} : {}),
    aoRecuperar: () => aviso(h),
    aoDescartar: () => { const antes = box && box.previousElementSibling; if (antes && antes.classList && antes.classList.contains('rasc-aviso')) antes.remove(); },
  });
  _rascDivFicha.set(st, h);
  return h;
}
function ligarDivisaoDaFicha(box, oc) {
  const os = _modalDraft, id = os.id, k = chavesFicha(id);
  const ok = document.getElementById('ficha-div-ok'), status = document.getElementById('ficha-div-status'), recomecar = document.getElementById('ficha-div-recomecar');
  const abrir = reiniciar => ALOCUI.iniciar(k.div, {os: _modalDraft, equipes: equipesDoCadastro(), papel: STATE.user && STATE.user.papel, modo: 'divisao', semAntigo: true,
    seguirEquipe: true, estrutura: ALOCUI.estrutura(k.eq), ocupados: oc, reiniciar,
    valor: typeof valorDaOS === 'function' ? valorDaOS(_modalDraft) : _modalDraft.valorTotal,
    versoes: typeof perfRegrasFonte === 'function' ? perfRegrasFonte().versoes : []});
  abrir(false);
  rascunhoDivisaoDaFicha(box, k.div, id);
  const conferirBotao = () => {
    if (!ok || _fichaDivEnviando) return;
    const motivo = ALOCUI.bloqueio(k.div);
    ok.disabled = !!motivo;
    if (status && !status.classList.contains('erro')) status.textContent = motivo ? 'Para gravar: ' + motivo : '';
  };
  ALOCUI.montar(box, k.div, {aoMudar: () => { if (status) status.classList.remove('erro'); conferirBotao(); }, aoTirar: tirouDaDivisaoDaFicha,
    aoAlterar: () => { const h = _rascDivFicha.get(ALOCUI.estado(k.div)); if (h) h.mudou(); }});
  // Recomeçar parte do que está gravado: o rascunho desta divisão sai.
  if (recomecar) recomecar.onclick = () => { const h0 = _rascDivFicha.get(ALOCUI.estado(k.div)); if (h0) h0.limpar(); abrir(true); recomecar.hidden = true; rascunhoDivisaoDaFicha(box, k.div, id); if (status) { status.textContent = ''; status.classList.remove('erro'); } ALOCUI.repintar(k.div); };
  if (ok) ok.onclick = async () => {
    if (_fichaDivEnviando || ALOCUI.bloqueio(k.div)) return conferirBotao();
    _fichaDivEnviando = true; ok.disabled = true;
    if (status) { status.classList.remove('erro'); status.textContent = 'Gravando a divisão…'; }
    /* O que já estava digitado na ficha vai junto: o `salvar` grava o
       rascunho inteiro, uma vez. Gravar antes dele (revisão F10) punha um
       envio em voo, e a versão com a divisão ficava na fila até o próximo
       ciclo: a tela dizia "o servidor ainda não respondeu" sem motivo. */
    let r;
    const rascAgora = _rascDivFicha.get(ALOCUI.estado(k.div));
    try {
      r = await ALOCUI.gravarNaOS(k.div, {store: STORE, usuario: (STATE.user && STATE.user.nome) || '',
        alvo: () => (_modalDraft && _modalDraft.id === id ? _modalDraft : null),
        salvar: () => { markDirty(); saveDraft(); }});
    } catch (e) { r = {ok: false, estado: 'erro', mensagem: 'Não foi possível gravar: ' + ((e && e.message) || e)}; }
    finally { _fichaDivEnviando = false; }
    /* A FICHA AINDA ESTÁ NESTA O.S., MAS TALVEZ EM OUTRA ETAPA (revisão da
       F23): com todas as etapas no DOM, o #ficha-div-status sempre existe, e
       a falha ia calada para a etapa Divisão escondida. Fora dela, a falha
       vira um aviso que fica até um toque e marca a Divisão no stepper. */
    const mesma = !!_modalDraft && _modalDraft.id === id;
    const naEtapa = mesma && etapaAtualFicha(_modalDraft) === 'divisao' && !!document.getElementById('ficha-div-status');
    if (!mesma) { toast(`O.S. ${os.numero || ''}: ${r.mensagem}`, r.ok ? 'success' : 'error', r.ok ? undefined : { fica: true }); return; }
    if (r.ok) {
      if (rascAgora) rascAgora.limpar();
      _divErroFicha.delete(id);
      toast(r.estado === 'gravada' ? `Divisão gravada na O.S. ${os.numero || ''}.` : r.mensagem, r.estado === 'pendente' ? '' : 'success');
      reRenderModalKeepOpen();
      return;
    }
    if (!naEtapa) {
      _divErroFicha.set(id, r.mensagem);
      toast(`O.S. ${os.numero || ''}: a divisão não foi gravada. ${r.mensagem}`, 'error', { fica: true });
    }
    /* DESCARTE: a cópia do aparelho voltou à do servidor (o store repôs). O
       rascunho da ficha segue o store e a ficha repinta: a divisão recomeça
       pelo que está gravado. O motivo fica na tela. O bloco recomeça de
       verdade (revisão F10): a repintura reaproveitava o estado, e a tela
       dizia "voltou à divisão do servidor" mostrando a recusada, com o
       Confirmar pronto para a mesma recusa. */
    if (r.estado === 'descartada') {
      const doStore = STORE.getOS(id);
      if (doStore && doStore !== _modalDraft) for (const c of ['alocacao', 'alocacaoLog', 'equipe']) {
        if (Object.prototype.hasOwnProperty.call(doStore, c)) _modalDraft[c] = JSON.parse(JSON.stringify(doStore[c])); else delete _modalDraft[c];
      }
      ALOCUI.esquecer(k.div);
      reRenderModalKeepOpen();
    }
    const st2 = document.getElementById('ficha-div-status'), rec2 = document.getElementById('ficha-div-recomecar'), ok2 = document.getElementById('ficha-div-ok');
    if (st2) { st2.textContent = r.mensagem; st2.classList.add('erro'); }
    if (rec2) rec2.hidden = r.estado !== 'conflito';
    if (ok2) ok2.disabled = r.estado === 'conflito' || !!ALOCUI.bloqueio(k.div);
    if (!naEtapa) pintarPendenciasFicha();
  };
  conferirBotao();
}

/* ── Bloco 4: Embarque & Execução ────────────────────────────────────────── */
function blocoExec(os, ro, done) {
  const cfg = STORE.getCFG();
  const confirmado = os.confirmacao === 'Confirmado';
  const fotos = (os.fotosCheckinIds || []);
  const fotosRet = (os.fotosRetornoIds || []);
  const causaOpts = (cfg.causas_retrabalho || []).map(c => `<option ${os.causa === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const co = os.checkout || {};
  const SIT_OPTS = ['Finalizado', 'Retrabalho', 'Mais um dia de trabalho'];
  const sitOpts = SIT_OPTS.map(s => `<option ${co.situacao === s ? 'selected' : ''}>${esc(s)}</option>`).join('');
  const sitExtra = co.situacao && !SIT_OPTS.includes(co.situacao) ? `<option selected>${esc(co.situacao)}</option>` : '';
  // O resumo junto do Finalizar (revisão da F23), repintado ao vivo por pintarPendenciasFicha.
  const resumoFin = resumoFinalizarJornadaHTML(os);
  _hostsFicha.set('fe-fin-jornada', resumoFin);

  return `
  <details class="card-fs ${done ? 'done' : ''}" data-bloco="exec">
    <summary>Embarque &amp; Execução ${done ? '<span class="sum-check">✓ completo</span>' : ''}</summary>
    <div class="fs-body">
      <!-- ── Processo 1: Embarque · Saída ───────────────────────── -->
      <div class="exec-step"><span class="exec-step-tit">📦 Embarque · Saída</span></div>
      <label class="check-toggle"><input type="checkbox" data-conf-por="embarqueConferidoPor" ${os.embarqueConferidoPor?'checked':''} ${ro?'disabled':''}${fmsgAttr('embarqueConferidoPor')}> 📦 Embarque conferido${os.embarqueConferidoPor?`<span class="conf-por">✓ por ${esc(os.embarqueConferidoPor)}</span>`:''}</label>${fmsgHTML(os, 'embarqueConferidoPor')}
      <label class="check-toggle"><input type="checkbox" data-conf-por="produtosConferidosPor" ${os.produtosConferidosPor?'checked':''} ${ro?'disabled':''}${fmsgAttr('produtosConferidosPor')}> 📋 Produtos conferidos${os.produtosConferidosPor?`<span class="conf-por">✓ por ${esc(os.produtosConferidosPor)}</span>`:''}</label>${fmsgHTML(os, 'produtosConferidosPor')}
      <label class="check-toggle"><input type="checkbox" data-f-check="ferramentasConferidas" data-conf-por="ferramentasConferidasPor" ${os.ferramentasConferidas?'checked':''} ${ro?'disabled':''}${fmsgAttr('ferramentasConferidas')}> 🧰 Ferramentas conferidas${os.ferramentasConferidasPor?`<span class="conf-por">✓ por ${esc(os.ferramentasConferidasPor)}</span>`:''}</label>${fmsgHTML(os, 'ferramentasConferidas')}

      ${!confirmado ? `<div class="trava-msg">🔒 Confirme o horário com o cliente (POP EXI‑002) antes de liberar o carro / sair.</div>` : ''}
      <div class="edit-only">
        ${os.carroLiberado
          ? `<div class="liberar-status">${OPERACAO.semCarro(os) ? '🏠 Saída liberada (sem carro)' : '🚗 Carro liberado'} por ${esc(os.carroLiberadoPor||'não informado')}${os.carroLiberadoEm?' · '+new Date(os.carroLiberadoEm).toLocaleString('pt-BR'):''}
               <button class="btn-xs btn-ghost" id="btn-cancelar-carro" style="margin-left:auto">Cancelar</button></div>`
          : `<button class="btn-primary btn-sm" id="btn-liberar-carro" ${!confirmado?'disabled style="opacity:.5"':''}${fmsgAttr('carro')}>${OPERACAO.semCarro(os) ? '🏠 Liberar saída (sem carro)' : '🚗 Liberar carro / Saída'}</button>`}
      </div>
      ${fmsgHTML(os, 'carro')}
      <div class="field">
        <label>Fotos de antes (ao chegar, antes de começar)</label>
        <div class="fotos-grid" id="fotos-checkin">
          ${fotos.map(fid => `<div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(fid)}" data-foto-checkin="${esc(fid)}"><button class="${fotoRmClasse(os)}" data-foto-rm="${esc(fid)}">×</button></div>`).join('')}
        </div>
        ${fotoCameraGaleriaHTML('data-foto-checkin-input', 'antes', ro, fmsgAttr('fotosSaida'))}
        <p class="foto-dica">Pelo menos 1 foto de antes para finalizar. Anexar foto não informa a hora real da saída. Confirme o horário, especialmente em envio posterior.</p>
        ${fmsgHTML(os, 'fotosSaida')}
        ${(() => {
          /* A coordenada vem do celular da montagem e o servidor guarda o campo
             como chegou: só número entra no HTML. Texto ali rodaria script na
             sessão da gestão (o crachá mora no localStorage dos 7 sistemas). */
          const g = os.checkinGPS; if (!g) return '';
          const lat = Number(g.lat), lng = Number(g.lng), pr = Math.round(Number(g.precisao));
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
          return `<div class="gps-tag">📍 Local confirmado na saída · <a href="https://maps.google.com/?q=${lat},${lng}" target="_blank" rel="noopener">ver no mapa</a> (±${Number.isFinite(pr) ? pr : '?'}m)</div>`;
        })()}
      </div>
      <div class="field-row">
        <div class="field"><label>Hora saída</label><input type="time" data-f="horaSaida" value="${esc(os.horaSaida)}"></div>
        ${OPERACAO.semCarro(os) ? '' : `<div class="field"><label>KM saída</label><input type="number" inputmode="numeric" data-f="kmSaida" value="${esc(os.kmSaida)}" placeholder="km do veículo"></div>`}
      </div>

      <!-- ── Processo 2: Retorno · Execução ─────────────────────── -->
      <div class="exec-step"><span class="exec-step-tit">🔧 Retorno · Execução</span></div>
      <label class="check-toggle ok"><input type="checkbox" data-f-check="instalacaoOK" data-conf-por="conferidoPor" ${os.instalacaoOK?'checked':''} ${ro?'disabled':''}${fmsgAttr('instalacaoOK')}> ✅ Instalação OK${os.conferidoPor?`<span class="conf-por">✓ por ${esc(os.conferidoPor)}</span>`:''}</label>${fmsgHTML(os, 'instalacaoOK')}

      <label class="check-toggle retrab"><input type="checkbox" data-f-check="retrabalho" ${os.retrabalho?'checked':''} ${ro?'disabled':''}> 🔴 Retrabalho?</label>
      <div data-retrabalho-fields style="${os.retrabalho?'':'display:none'}">
        <div class="field"><label>Problema</label><input data-f="problema" value="${esc(os.problema)}"${fmsgAttr('problema')}>${fmsgHTML(os, 'problema')}</div>
        <div class="field-row">
          <div class="field"><label>Causa</label><select data-f="causa"><option value=""></option>${causaOpts}</select></div>
          <div class="field"><label>Quem resolveu</label><input data-f="resolvidoPor" value="${esc(OPERACAO.nomePessoa(os.resolvidoPor))}"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Etapa de origem</label>${origemNaJornadaHTML(os)}</div>
          <div class="field"><label>Causa raiz</label><select data-f="causaRaiz"><option value=""></option>${CAUSAS_RAIZ.map(v => `<option ${os.causaRaiz === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Responsável da etapa</label><input data-f="responsavelEtapa" value="${esc(os.responsavelEtapa || '')}" placeholder="nome ou setor"></div>
          <div class="field"><label>Data do retrabalho</label><input type="date" data-f="dataRetrabalho" value="${esc(os.dataRetrabalho || '')}"></div>
        </div>
        <div class="field"><label>Data resolvido</label><input type="date" data-f="dataResolvido" value="${esc(os.dataResolvido)}"></div>
        ${os.retrabalhoPerguntado ? `<p class="text-muted" style="font-size:.74rem">Pergunta feita em ${new Date(os.retrabalhoPerguntado.em).toLocaleString('pt-BR')} por ${esc(os.retrabalhoPerguntado.por || '')}: ${os.retrabalhoPerguntado.resposta === 'sim' ? 'gerou retrabalho' : 'não gerou'}.</p>` : ''}
      </div>


      <div class="field">
        <label>Fotos de depois (serviço pronto)</label>
        <div class="fotos-grid" id="fotos-retorno">
          ${fotosRet.map(fid => `<div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(fid)}"><button class="${fotoRmClasse(os)}" data-foto-rm-retorno="${esc(fid)}">×</button></div>`).join('')}
        </div>
        ${fotoCameraGaleriaHTML('data-foto-retorno-input', 'depois', ro, fmsgAttr('fotosRetorno'))}
        <p class="foto-dica">Pelo menos 1 foto de depois para finalizar. Anexar foto não informa a hora real do retorno. Confirme o horário, especialmente em envio posterior.</p>
        ${fmsgHTML(os, 'fotosRetorno')}
      </div>
      <div class="field-row">
        <div class="field"><label>Hora retorno</label><input type="time" data-f="horaRetorno" value="${esc(os.horaRetorno)}"${fmsgAttr('horaRetorno')}>${fmsgHTML(os, 'horaRetorno')}</div>
        ${OPERACAO.semCarro(os) ? '' : `<div class="field"><label>KM retorno</label><input type="number" inputmode="numeric" data-f="kmRetorno" value="${esc(os.kmRetorno)}" placeholder="km do veículo"></div>`}
      </div>
      ${conferenciaVoltaHTML(os, ro)}
      ${atalhoOcorrenciaJornadaHTML(os)}
      <div class="field-row">
        <div class="field"><label>Situação</label><select data-f="checkout.situacao"${fmsgAttr('checkout.situacao')}><option value="">Selecionar</option>${sitOpts}${sitExtra}</select>${fmsgHTML(os, 'checkout.situacao')}</div>
        <div class="field"><label>Obs de fechamento</label><input data-f="checkout.obs" value="${esc(co.obs)}"></div>
      </div>
      <div class="field"><label>Obs técnicas</label><textarea data-f="obsTecnicas">${esc(os.obsTecnicas)}</textarea></div>

      <div class="edit-only mt-12">
        ${os.finalizadaEm
          ? `<div class="liberar-status" style="background:#dcfce7;color:var(--green)">✓ Finalizada por ${esc(os.finalizadoPor||'não informado')} · ${new Date(os.finalizadaEm).toLocaleString('pt-BR')}</div>`
          : canceladaNaTela(os) ? FINALIZAR_CANCELADA_HTML
          : `<button class="btn-primary w-100" id="btn-finalizar">🏁 Finalizar instalação</button>
             <div class="fe-fin-resumo" id="fe-fin-jornada" aria-live="polite">${resumoFin}</div>`}
      </div>
    </div>
  </details>`;
}

/* O ATALHO DA OCORRÊNCIA NA JORNADA (revisão da F23): quem lança a jornada é
   quem fica sabendo da avaria ou do cliente ausente. O formulário é o mesmo
   do Status da entrega (no Fechamento), só da gestão. */
function atalhoOcorrenciaJornadaHTML(os) {
  if (!os || isInterno(os) || !temF17() || !podeAbonar() || !statusEntregaDe(os)) return '';
  return `<div class="fe-atalho-oc lock-allow"><button type="button" class="btn-ghost btn-sm" id="btn-jornada-ocorrencia">+ Registrar ocorrência</button><span class="text-muted">Equipamento faltante ou danificado, ou outra ocorrência. Ela fica no Status da entrega, no Fechamento.</span></div>`;
}
/* ── CONFERÊNCIA DA VOLTA: carro e equipamentos ───────────────────────────
   Pedido do dono (23/09/2026): "a limpeza do carro e a gestão dos equipamentos
   têm que ter peso nesse critério de avaliação". Esta conferência é feita pela
   GESTÃO quando o carro volta: quem avalia não é quem é avaliado, por isso fica
   travada para quem entra pelo nome (o servidor também não aceita o campo
   vindo da montagem). "Não conferido" é uma resposta válida e não pesa contra
   ninguém: é diferente de "não".

   24/09/2026: "preciso de algo que avalie a volta do carro pelo PCP, se está
   arrumado etc". Entraram "arrumado" (conta na nota junto com "limpo") e "sem
   avaria" (não conta: avaria nem sempre é culpa da equipe, mas o PCP precisa
   saber para agir). O lugar de conferir passou a ser a fila PCP › Volta do
   carro, uma vez por volta; a ficha continua mostrando e deixando corrigir.
   As perguntas são as de OPERACAO.PERGUNTAS_VOLTA: a fila, a ficha, a nota e o
   servidor leem a mesma lista. */
const VOLTA_ROTULO = {
  carroLimpo: '🚗 Carro limpo, por dentro e por fora',
  carroArrumado: '📦 Carro arrumado: material e ferramentas no lugar, sem lixo nem sobra solta',
  equipamentosOk: '🧰 Equipamentos devolvidos completos e em ordem',
  semAvaria: '🛡 Carro voltou sem avaria nova (lataria, vidro, pneu)',
};
// Rótulo curto dos selos (fila, diálogo, ficha e Lançar entrega).
const VOLTA_CURTO = { carroLimpo: 'limpo', carroArrumado: 'arrumado', equipamentosOk: 'equipamentos', semAvaria: 'sem avaria' };
/* O DIA CORRIGIDO DA MESMA VIAGEM NA TELA (revisão da onda volta, U2): a
   mesma régua do servidor (CONFERENCIA_ENTREGA.movimentoDaViagem): quando a
   mudança do rascunho troca o dia da volta sem ser viagem nova, a conferência
   e a limpeza da viagem do dia antigo passam ao dia novo, com a observação e
   as fotos (o servidor faz o mesmo e guarda a correção no diário). Viagem
   nova, ou conferência de outra viagem, ficam como estão. */
function acompanharDiaDaViagem(nova, gravada) {
  if (!nova || !gravada || typeof CONFERENCIA_ENTREGA === 'undefined' || !CONFERENCIA_ENTREGA || typeof CONFERENCIA_ENTREGA.movimentoDaViagem !== 'function') return nova;
  const mov = CONFERENCIA_ENTREGA.movimentoDaViagem(gravada, nova);
  if (!mov || mov.nova) return nova;
  for (const [campo, deDia] of [['retornoConf', CONFERENCIA_ENTREGA.confDaViagemDoDia], ['voltaEquipe', CONFERENCIA_ENTREGA.declaracaoDaViagemDoDia]]) {
    const c = nova[campo];
    if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
    const dc = String(c.dia ?? '').trim();
    if (dc === mov.para) continue;
    if (dc ? dc === mov.de : !!deDia(gravada, mov.de)) nova[campo] = {...c, dia: mov.para};
  }
  return nova;
}
const voltaGestao = () => ['admin', 'pcp'].includes(STATE.user && STATE.user.papel) && (typeof podeEditar !== 'function' || podeEditar());
function conferenciaVoltaHTML(os, ro) {
  if (!os || isInterno(os)) return '';
  // A conferência desta viagem; a de outra viagem não aparece como respondida (onda volta).
  const c = OPERACAO.confDaViagem(os) || {};
  const gestao = ['admin', 'pcp'].includes(STATE.user && STATE.user.papel);
  /* NÃO trava na O.S. finalizada. Revisão de 23/09/2026: a nota só lê O.S.
     finalizada, e quase toda O.S. é finalizada ANTES de o carro voltar (pelo
     instalador ou pela baixa do ERP). Travar aqui deixava conferir só o que o
     PCP finaliza pela própria tela, e reabrir para conferir mudava a data da
     entrega. A conferência é da gestão e não mexe na execução. */
  const trava = !voltaGestao();
  const op = (campo, valor) => `<select data-f="retornoConf.${campo}" ${trava ? 'disabled' : ''}>
      <option value="" ${!valor ? 'selected' : ''}>Não conferido</option>
      <option value="sim" ${valor === 'sim' ? 'selected' : ''}>Sim</option>
      <option value="nao" ${valor === 'nao' ? 'selected' : ''}>Não</option>
    </select>`;
  const respondida = OPERACAO.voltaRespondida(c);
  const fotos = Array.isArray(c.fotos) ? c.fotos : [];
  return `<div class="conf-volta ${trava ? '' : 'lock-allow'}">
      <div class="conf-volta-titulo">🔎 Conferência da volta <small>${gestao ? 'feita pela gestão · conta na nota de cada instalador' : 'feita pela gestão'}</small></div>
      ${gestao && !trava ? '<p class="conf-volta-dica">Mais rápido pela fila PCP › Volta do carro: uma conferência vale para todas as O.S. da mesma volta. Responda sim ou não: em branco não conta como OK.</p>' : ''}
      ${viagensDaOSHTML(os)}
      ${voltaEquipeHTML(OPERACAO.declaracaoDaViagem(os), { fotos: true })}
      <div class="conf-volta-grade">
        ${OPERACAO.PERGUNTAS_VOLTA.map(k => `<div class="field"><label>${esc(VOLTA_ROTULO[k])}</label>${op(k, OPERACAO.respostaVolta(c[k]))}</div>`).join('')}
      </div>
      <div class="field"><label>O que faltou ou precisa de atenção</label><input data-f="retornoConf.obs" maxlength="300" value="${esc(c.obs || '')}" placeholder="ex.: faltou a escada de 6 m; banco traseiro com cola" ${trava ? 'disabled' : ''}></div>
      ${fotos.length ? `<div class="fotos-grid">${fotos.map(fid => `<div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(fid)}" alt="foto da volta"></div>`).join('')}</div>` : ''}
      ${respondida && c.por ? `<p class="conf-por-linha">Conferido por ${esc(c.por)}${c.em ? ' · ' + esc(new Date(c.em).toLocaleString('pt-BR')) : ''}</p>` : ''}
    </div>`;
}
/* O QUE A EQUIPE REGISTROU (voltaEquipe, 25/09/2026): a limpeza do carro que
   a equipe declara no espelho, com foto. Só se MOSTRA: nunca pré-preenche a
   resposta do PCP e não conta na nota (a nota lê só retornoConf). Os selos
   são de contorno (.volta-resp.eq) para não parecerem a conferência do PCP.
   `fotos: true` desenha as miniaturas (diálogo, ficha, Lançar entrega); sem
   ele vai só a contagem: na fila, "Todas / 60 dias" seriam centenas de JPEGs
   de 1280 px baixados de uma vez. `veiculo` avisa quando a gestão trocou o
   carro depois do registro; `parte` diz em quantas O.S. da volta ele está. */
function voltaEquipeHTML(ve, opt = {}) {
  if (!OPERACAO.voltaRespondida(ve)) return '';
  const selo = k => {
    const r = OPERACAO.respostaVolta(ve[k]);
    return `<span class="volta-resp eq ${r === 'sim' ? 'ok' : r === 'nao' ? 'ruim' : ''}">${r === 'sim' ? '✓' : r === 'nao' ? '✗' : '·'} ${VOLTA_CURTO[k]}</span>`;
  };
  const fotos = Array.isArray(ve.fotos) ? ve.fotos.filter(f => typeof f === 'string' && f) : [];
  const quando = ve.em && Number.isFinite(Date.parse(ve.em)) ? new Date(ve.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const outroCarro = opt.veiculo != null && ve.veiculo && normNome(ve.veiculo) !== normNome(opt.veiculo);
  return `<div class="eq-registrou">
      <span class="eq-registrou-rotulo">Equipe registrou${opt.parte ? ` (em ${esc(opt.parte)})` : ''}:</span>
      ${OPERACAO.PERGUNTAS_VOLTA.map(selo).join('')}
      ${ve.obs ? `<span class="volta-obs">“${esc(ve.obs)}”</span>` : ''}
      ${ve.por || quando ? `<span class="volta-por">${esc(ve.por || '')}${quando ? ' ' + esc(quando) : ''}</span>` : ''}
      ${outroCarro ? `<span class="volta-por">registrado para ${esc(ve.veiculo)}</span>` : ''}
      ${fotos.length && !opt.fotos ? `<span class="volta-por">📷 ${fotos.length}</span>` : ''}
      ${fotos.length && opt.fotos ? `<div class="fotos-grid eq-registrou-fotos">${fotos.map(fid => `<div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(fid)}" alt="foto do carro registrada pela equipe"></div>`).join('')}</div>` : ''}
    </div>`;
}
// A linha da equipe na fila e no diálogo: com declaração, ou o aviso de que falta.
function voltaEquipeDaVolta(g, fotos) {
  if (!g.declaracao) return '<span class="volta-pendente">Equipe não registrou a limpeza</span>';
  const parte = g.equipeDisse === 'parte' ? `${g.os.length - g.semDeclaracao.length} de ${g.os.length} O.S.` : '';
  return voltaEquipeHTML(g.declaracao, { fotos, veiculo: g.veiculo, parte });
}
/* TODAS AS VIAGENS DA O.S. (revisão da onda volta, U3): a ficha, o Lançar, a
   fila e o lote mostravam só a viagem de hoje, e a conferência da primeira
   sumia da tela quando a O.S. ganhava outra viagem. Aqui vai cada viagem (o
   dia, o carro, a equipe, a conferência da gestão com a observação, e a
   limpeza que a equipe registrou), e a de hoje diz que é a que está sendo
   conferida. Só aparece quando a O.S. tem mais de uma viagem. */
function voltaRespostasHTML(c) {
  if (!OPERACAO.voltaRespondida(c)) return '<span class="volta-pendente">Não conferida</span>';
  const item = k => { const r = OPERACAO.respostaVolta(c[k]); return `<span class="volta-resp ${r === 'sim' ? 'ok' : r === 'nao' ? 'ruim' : ''}">${r === 'sim' ? '✓' : r === 'nao' ? '✗' : '·'} ${VOLTA_CURTO[k]}</span>`; };
  const quando = c.em && Number.isFinite(Date.parse(c.em)) ? new Date(c.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  return `${OPERACAO.PERGUNTAS_VOLTA.map(item).join('')}${c.obs ? `<span class="volta-obs">“${esc(c.obs)}”</span>` : ''}${Array.isArray(c.fotos) && c.fotos.length ? `<span class="volta-por">📷 ${c.fotos.length}</span>` : ''}${c.por || quando ? `<span class="volta-por">${esc(c.por || '')}${quando ? ' · ' + esc(quando) : ''}</span>` : ''}`;
}
function viagensDaOSHTML(os, opt = {}) {
  const vs = typeof OPERACAO.viagensDaOS === 'function' ? OPERACAO.viagensDaOS(os) : [];
  if (vs.length < 2) return '';
  const atual = vs.find(v => v.atual);
  const li = v => `<li class="viagem-os${v.atual ? ' atual' : ''}">
      <div class="viagem-os-topo"><strong>${esc(fmtInstalacao({ data: v.dia }))}</strong><span>🚗 ${esc(v.veiculo || 'carro não informado')}</span><span>👷 ${esc(v.equipe.join(', ') || 'sem equipe')}</span>${v.atual ? `<span class="badge viagem-os-esta">${opt.semConferir ? 'viagem de hoje' : 'esta é a que está sendo conferida'}</span>` : '<span class="badge viagem-os-outra">outra viagem</span>'}</div>
      <div class="volta-linha-resp">${voltaRespostasHTML(v.retornoConf || {})}</div>
      ${v.voltaEquipe ? voltaEquipeHTML(v.voltaEquipe) : ''}
    </li>`;
  return `<div class="viagens-os-bloco"><div class="viagens-os-titulo">Viagens desta O.S. (${vs.length})${atual && !opt.semConferir ? ` · a conferência ${opt.abaixo === false ? '' : 'abaixo '}é da viagem de ${esc(fmtInstalacao({ data: atual.dia }))}` : ''}</div><ul class="viagens-os">${vs.map(li).join('')}</ul></div>`;
}
// A linha do cartão da fila: as outras viagens das O.S. desta volta (U3).
function outrasViagensDaVolta(g) {
  const linhas = [];
  for (const o of g.os) for (const v of (typeof OPERACAO.viagensDaOS === 'function' ? OPERACAO.viagensDaOS(o) : [])) {
    if (v.atual || v.dia === g.dia) continue;
    linhas.push(`O.S ${esc(o.numero || '—')} teve outra viagem em ${esc(fmtInstalacao({ data: v.dia }))} (${OPERACAO.voltaConferidaParaNota(v.retornoConf) ? 'conferida' : OPERACAO.voltaRespondida(v.retornoConf) ? 'conferida em parte' : 'não conferida'})`);
  }
  return linhas.length ? `<div class="volta-linha-resp volta-outras">${linhas.map(t => `<span class="volta-por">↺ ${t}</span>`).join('')}</div>` : '';
}

/* ══ FILA "VOLTA DO CARRO" (PCP) ══════════════════════════════════════════
   A volta é o dia + o carro + a equipe (OPERACAO.voltasDoCarro): a equipe que
   fez três O.S. no dia devolve o carro uma vez, e é conferida uma vez. Salvar
   grava a mesma resposta em cada O.S. da volta, porque é por O.S. que a nota
   pesa a participação de cada instalador. */
const VOLTA_DIAS = [7, 30, 60]; // 60 = a janela que o aparelho guarda
function voltaEstado() {
  if (!STATE._volta) STATE._volta = { filtro: 'conferir', dias: 30 };
  return STATE._volta;
}
function voltasDoRecorte() {
  const est = voltaEstado();
  const hoje = hojeISO();
  const de = OPERACAO.somarDias(hoje, 1 - est.dias);
  /* AS VIAGENS ANTERIORES (revisão da onda volta, U3): a O.S. que ganhou outra
     viagem sumia da fila com a primeira. Elas entram em "Todas" e, as
     conferidas, em "Conferidas", só para ver (a conferência da gestão é a da
     viagem de hoje); "A conferir" fica só com as que dá para conferir. */
  const anteriores = typeof OPERACAO.voltasAnteriores === 'function' ? OPERACAO.voltasAnteriores(STORE.getAllOS(), de, hoje) : [];
  const todas = [...OPERACAO.voltasDoCarro(STORE.getAllOS(), de, hoje), ...anteriores];
  const q = String(STATE.filtroBusca || '').trim();
  const casa = q ? todas.filter(g => applyFilter(g.os, q).length || normNome(`${g.veiculo} ${g.equipe.join(' ')}`).includes(normNome(q))) : todas;
  return { todas: casa, lista: est.filtro === 'todas' ? casa : casa.filter(g => est.filtro === 'conferida' ? g.situacao === 'conferida' : g.situacao !== 'conferida' && !g.anterior) };
}
function voltaResumoHTML(g) {
  if (g.situacao === 'conferir') return '<span class="volta-pendente">Ainda não conferida</span>';
  /* "Em parte" tem dois motivos: faltam O.S. da volta, ou todas foram
     tocadas mas sem a resposta que conta na nota (carro E equipamentos). */
  const todasTocadas = g.os.every(o => OPERACAO.voltaRespondida(OPERACAO.confDaViagem(o)));
  if (!g.respostas) return `<span class="volta-pendente">${g.situacao === 'parcial' ? (todasTocadas ? 'Falta responder carro ou equipamentos' : 'Conferida só em parte das O.S. da volta') : 'As O.S. desta volta têm respostas diferentes'}</span>`;
  const rc = g.respostas;
  const item = k => {
    const r = OPERACAO.respostaVolta(rc[k]);
    return `<span class="volta-resp ${r === 'sim' ? 'ok' : r === 'nao' ? 'ruim' : ''}">${r === 'sim' ? '✓' : r === 'nao' ? '✗' : '·'} ${VOLTA_CURTO[k]}</span>`;
  };
  return `${OPERACAO.PERGUNTAS_VOLTA.map(item).join('')}${rc.obs ? `<span class="volta-obs">“${esc(rc.obs)}”</span>` : ''}${rc.por ? `<span class="volta-por">${esc(rc.por)}${rc.em ? ' · ' + esc(new Date(rc.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) : ''}</span>` : ''}`;
}
function voltasHTML() {
  const est = voltaEstado();
  const { todas, lista } = voltasDoRecorte();
  const n = f => todas.filter(g => f === 'todas' ? true : f === 'conferida' ? g.situacao === 'conferida' : g.situacao !== 'conferida' && !g.anterior).length;
  const chips = [['conferir', 'A conferir'], ['conferida', 'Conferidas'], ['todas', 'Todas']]
    .map(([k, r]) => `<button class="pcp-chip ${est.filtro === k ? 'active' : ''}" aria-pressed="${est.filtro === k}" data-volta-filtro="${k}">${r} <span class="pcp-chip-n">${n(k)}</span></button>`).join('');
  const dias = VOLTA_DIAS.map(d => `<option value="${d}" ${est.dias === d ? 'selected' : ''}>Últimos ${d} dias</option>`).join('');
  const gestao = voltaGestao();
  const cards = lista.map(g => {
    const dia = fmtInstalacao({ data: g.dia });
    // A viagem anterior de uma O.S. que já tem outra (U3): só para ver, sem o botão de conferir.
    if (g.anterior) return `<article class="volta-card st-${g.situacao} volta-anterior">
      <div class="volta-topo">
        <strong>${esc(dia)}</strong>
        <span>🚗 ${esc(g.veiculo || 'carro não informado')}</span>
        <span>👷 ${esc(g.equipe.join(', '))}</span>
        <span class="badge volta-badge-anterior">Viagem anterior · ${g.situacao === 'conferida' ? 'conferida' : g.situacao === 'parcial' ? 'em parte' : 'não conferida'}</span>
      </div>
      <div class="volta-os">${g.os.map(o => `<button class="inline-link" data-volta-os="${esc(o.id)}">O.S ${esc(o.numero || '—')}</button> <span class="text-muted">${esc(o.cliente || '')}</span>`).join('<br>')}</div>
      <div class="volta-linha-resp volta-linha-eq">${voltaEquipeDaVolta(g, false)}</div>
      <div class="volta-linha-resp">${g.respostas ? voltaRespostasHTML(g.respostas) : `<span class="volta-pendente">${g.situacao === 'conferir' ? 'Não conferida' : 'As O.S. desta viagem têm respostas diferentes'}</span>`}</div>
      <p class="volta-por volta-anterior-nota">Esta O.S. já tem outra viagem depois desta: a conferência da gestão vale para a viagem de hoje, e esta fica como foi.</p>
    </article>`;
    return `<article class="volta-card st-${g.situacao}">
      <div class="volta-topo">
        <strong>${esc(dia)}</strong>
        <span>🚗 ${esc(g.veiculo || 'carro não informado')}</span>
        <span>👷 ${esc(g.equipe.join(', '))}</span>
        <span class="badge volta-badge-${g.situacao}">${g.situacao === 'conferida' ? 'Conferida' : g.situacao === 'parcial' ? 'Em parte' : 'A conferir'}</span>
      </div>
      <div class="volta-os">${g.os.map(o => `<button class="inline-link" data-volta-os="${esc(o.id)}">O.S ${esc(o.numero || '—')}</button> <span class="text-muted">${esc(o.cliente || '')}</span>`).join('<br>')}</div>
      <div class="volta-linha-resp volta-linha-eq">${voltaEquipeDaVolta(g, false)}</div>
      <div class="volta-linha-resp">${voltaResumoHTML(g)}</div>
      ${outrasViagensDaVolta(g)}
      ${gestao ? `<button class="${g.situacao === 'conferida' ? 'btn-ghost' : 'btn-primary'} btn-sm volta-acao" data-volta-conferir="${esc(g.chave)}">${g.situacao === 'conferida' ? 'Rever' : 'Conferir a volta'}</button>` : ''}
    </article>`;
  }).join('');
  const vazio = todas.length
    ? emptyState('', est.filtro === 'conferir' ? 'Todas as voltas deste período foram conferidas' : 'Nenhuma volta neste filtro', 'Troque o filtro ou o período.')
    : emptyState('', 'Nenhuma volta do carro neste período', 'Aparecem aqui as O.S. externas com retorno registrado ou entregues, agrupadas por dia, carro e equipe.');
  return `<div class="volta-painel">
    <div class="volta-cabeca">
      <p>${gestao ? 'Confira cada volta uma vez: a resposta vale para todas as O.S. da volta e conta na nota de cada instalador (carro limpo e arrumado, equipamentos). Avaria não entra na nota.' : 'A conferência da volta é feita pela gestão (PCP).'}</p>
      <div class="volta-filtros"><div class="pcp-chips">${chips}</div><label class="pcp-ordenacao"><span>Período</span><select id="volta-dias">${dias}</select></label></div>
      ${est.dias >= Math.max(...VOLTA_DIAS) ? `<p class="text-muted">Este aparelho guarda ${Math.max(...VOLTA_DIAS)} dias de O.S. finalizadas: volta mais antiga não aparece aqui e não entra na conferência.</p>` : ''}
    </div>
    <div class="volta-lista">${cards || vazio}</div>
  </div>`;
}
function bindVoltas(root) {
  $$('[data-volta-filtro]', root).forEach(b => b.onclick = () => { voltaEstado().filtro = b.dataset.voltaFiltro; pcpRenderCards(); });
  const sel = $('#volta-dias', root);
  if (sel) sel.onchange = () => { voltaEstado().dias = Number(sel.value) || 30; pcpRenderCards(); };
  $$('[data-volta-os]', root).forEach(b => b.onclick = () => { const o = STORE.getOS(b.dataset.voltaOs); if (o) openModal(o, 'exec'); });
  $$('[data-volta-conferir]', root).forEach(b => b.onclick = () => {
    const g = voltasDoRecorte().todas.find(x => x.chave === b.dataset.voltaConferir);
    if (g) abrirConferenciaVolta(g);
  });
}
/* O ponto de partida do diálogo: o que o PCP já respondeu, da volta inteira ou
   da primeira O.S. conferida. Lê só retornoConf, nunca a declaração da equipe
   (voltaEquipe): pré-marcar o que a equipe disse faria o PCP "conferir" sem
   olhar o carro, e a nota passaria a ser a nota que a equipe se deu. */
function respostasIniciaisVolta(g) {
  const base = g.respostas || g.os.map(o => OPERACAO.confDaViagem(o)).find(c => OPERACAO.voltaRespondida(c)) || {};
  return {
    ...Object.fromEntries(OPERACAO.PERGUNTAS_VOLTA.map(k => [k, OPERACAO.respostaVolta(base[k])])),
    obs: String(base.obs || ''),
    fotos: Array.isArray(base.fotos) ? base.fotos.slice() : [],
  };
}
function abrirConferenciaVolta(g) {
  if (!voltaGestao()) { toast('A conferência da volta é feita pela gestão (PCP).', 'error'); return; }
  const ini = respostasIniciaisVolta(g);
  const resp = Object.fromEntries(OPERACAO.PERGUNTAS_VOLTA.map(k => [k, ini[k]]));
  let obs = ini.obs;
  // F17: o equipamento faltante ou danificado vira ocorrência em cada O.S. da volta.
  let ocTipo = 'equipamento_faltante', ocItem = '';
  const fotos = ini.fotos;
  let enviando = 0; // fotos ainda subindo: o Salvar espera, senão elas ficavam fora da volta
  let d = document.getElementById('volta-dialog');
  if (!d) { d = document.createElement('dialog'); d.id = 'volta-dialog'; document.body.appendChild(d); }
  // O <dialog> é um só para todas as voltas: cada abertura leva a sua marca,
  // e o envio de foto que termina depois de abrirem outra volta não redesenha.
  const sessao = {}; d._voltaSessao = sessao;
  const desenhar = () => {
    d.innerHTML = `<div class="perf-dialog-head"><h2>Volta do carro · ${esc(fmtInstalacao({ data: g.dia }))}</h2><button type="button" class="btn-ghost" data-volta-fechar aria-label="Fechar">✕</button></div>
      <p class="volta-dialog-sub">🚗 ${esc(g.veiculo || 'carro não informado')} · 👷 ${esc(g.equipe.join(', '))} · ${g.os.length === 1 ? 'O.S ' + esc(g.os[0].numero || '') : g.os.length + ' O.S: ' + esc(g.os.map(o => o.numero).join(', '))}</p>
      ${g.os.map(o => viagensDaOSHTML(o)).filter(Boolean).length ? `<p class="volta-dialog-sub"><strong>Esta conferência é da viagem de ${esc(fmtInstalacao({ data: g.dia }))}.</strong></p>${g.os.map(o => { const h = viagensDaOSHTML(o, { abaixo: false }); return h ? `<div class="volta-viagens-os"><small class="text-muted">O.S ${esc(o.numero || '—')}</small>${h}</div>` : ''; }).join('')}` : ''}
      <div class="eq-registrou-bloco"><div class="eq-registrou-titulo">O que a equipe registrou (não conta na nota)</div>${voltaEquipeDaVolta(g, true)}</div>
      ${g.situacao !== 'conferir' && !g.respostas ? '<p class="volta-aviso">As O.S. desta volta tinham respostas diferentes (ou só parte foi conferida). Salvar põe a mesma resposta em todas.</p>' : ''}
      ${OPERACAO.PERGUNTAS_VOLTA.map(k => `<div class="volta-pergunta"><span>${esc(VOLTA_ROTULO[k])}</span>
        <div class="seg" role="group" aria-label="${esc(VOLTA_ROTULO[k])}">
          <button type="button" data-volta-r="${k}|sim" aria-pressed="${resp[k] === 'sim'}" class="seg-ok ${resp[k] === 'sim' ? 'active' : ''}">✅ Sim</button>
          <button type="button" data-volta-r="${k}|nao" aria-pressed="${resp[k] === 'nao'}" class="seg-retrab ${resp[k] === 'nao' ? 'active' : ''}">🔴 Não</button>
          <button type="button" data-volta-r="${k}|" aria-pressed="${!resp[k]}" class="${!resp[k] ? 'active' : ''}">Não conferido</button>
        </div></div>`).join('')}
      <p class="volta-dica">Avaria não entra na nota: nem sempre é culpa da equipe. Serve para o PCP agir (oficina, seguro).</p>
      <label class="volta-campo">O que faltou ou precisa de atenção<input id="volta-obs" maxlength="300" value="${esc(obs)}" placeholder="ex.: faltou a escada de 6 m; sobra de lona na caçamba"></label>
      ${podeAbonar() ? `<div class="volta-campo volta-oc">Ocorrência de equipamento (opcional)
        <div class="volta-oc-linha"><select id="volta-oc-tipo" aria-label="Tipo da ocorrência">${Object.entries(TIPOS_MANUAIS_TXT).map(([k, v]) => `<option value="${k}" ${ocTipo === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <input id="volta-oc-item" maxlength="120" value="${esc(ocItem)}" placeholder="qual item (ex.: escada de 6 m)" aria-label="Qual item"></div>
        <small class="text-muted">Fica registrada com o seu nome em cada O.S. da volta. Não desconta de novo: o desconto de equipamento é o da pergunta acima.</small></div>` : ''}
      <div class="volta-campo">Fotos da volta (opcional)
        <div class="fotos-grid">${fotos.map(fid => `<div class="foto-thumb-wrap"><img class="foto-thumb" data-foto-img="${esc(fid)}" alt="foto da volta"><button type="button" class="foto-rm" data-volta-foto-rm="${esc(fid)}" aria-label="Tirar a foto">×</button></div>`).join('')}</div>
        <label class="foto-box"><span class="foto-hint">📷 Foto de como o carro voltou</span><input type="file" accept="image/*" multiple data-volta-foto></label>
      </div>
      <div class="volta-dialog-acoes"><button type="button" class="btn-ghost" data-volta-fechar>Cancelar</button><button type="button" class="btn-primary" id="volta-salvar" ${enviando ? 'disabled' : ''}>${enviando ? `Enviando ${enviando} foto(s)…` : g.os.length > 1 ? `Salvar para as ${g.os.length} O.S.` : 'Salvar'}</button></div>`;
    $$('[data-volta-fechar]', d).forEach(b => b.onclick = () => d.close());
    const ocT = $('#volta-oc-tipo', d), ocI = $('#volta-oc-item', d);
    if (ocT) ocT.onchange = () => { ocTipo = ocT.value; };
    if (ocI) ocI.oninput = () => { ocItem = ocI.value; };
    $$('[data-volta-r]', d).forEach(b => b.onclick = () => { const [k, v] = b.dataset.voltaR.split('|'); obs = $('#volta-obs', d).value; resp[k] = v; desenhar(); });
    $$('[data-volta-foto-rm]', d).forEach(b => b.onclick = () => {
      // Só desliga da volta: a mesma foto pode estar em outra O.S. da volta.
      obs = $('#volta-obs', d).value;
      fotos.splice(fotos.indexOf(b.dataset.voltaFotoRm), 1); desenhar();
    });
    const inp = $('[data-volta-foto]', d);
    if (inp) inp.onchange = async () => {
      obs = $('#volta-obs', d).value;
      let files = Array.from(inp.files || []); if (!files.length) return;
      // Acima de 10 o corte era calado no Salvar: avisa na hora.
      const cabe = Math.max(0, 10 - fotos.length - enviando);
      if (files.length > cabe) { toast('Máximo de 10 fotos por volta.', 'error'); files = files.slice(0, cabe); }
      if (!files.length) return;
      enviando += files.length; desenhar();
      // Foto que falha é dita pelo 'foto-falhou' do store, com o motivo certo.
      /* A FOTO COM O ID DA O.S. (item 35 da fila de 11/10/2026): a mesma foto
         vale para todas as O.S. da volta; o nome leva a primeira delas. */
      const osDaFoto = (g.os[0] && g.os[0].id) || '';
      for (const f of files) {
        const id = await STORE.pushPhoto(f, osDaFoto);
        if (id) fotos.push(id);
        enviando--;
      }
      // A observação é lida no FIM do envio: digitada enquanto a foto subia, ela sumia.
      if (!d.open || d._voltaSessao !== sessao) return;
      const campo = $('#volta-obs', d); if (campo) obs = campo.value;
      desenhar();
    };
    carregarFotos(d);
    $('#volta-salvar', d).onclick = () => {
      if (enviando) return;
      // Em branco não conta como OK: salvar pela metade tirava a volta de "A conferir" para sempre.
      const faltam = ['carroLimpo', 'carroArrumado', 'equipamentosOk'].filter(k => !resp[k]).length;
      if (faltam && !confirm(`Faltam ${faltam} pergunta(s) da nota do instalador. Salvar assim?`)) return;
      const ocorrencia = ocItem.trim() ? { tipo: ocTipo, item: ocItem.trim().slice(0, 120) } : null;
      const n = salvarConferenciaVolta(g, { ...resp, obs: $('#volta-obs', d).value.trim().slice(0, 300), fotos: fotos.slice(0, 10) }, ocorrencia);
      d.close();
      toast(n ? `Volta conferida · ${n} O.S. ${n === 1 ? 'atualizada' : 'atualizadas'}` : 'Nada mudou nesta volta.', n ? 'success' : '');
      pcpRenderCards();
    };
  };
  desenhar();
  if (!d.open) d.showModal();
}
// Grava a resposta em cada O.S. da volta. Devolve quantas mudaram.
/* `ocorrencia` (F17, opcional): {tipo, item}, o equipamento faltante ou
   danificado, registrado como pedido em cada O.S. da volta, com o mesmo
   grupo (conta uma vez só). Autor e hora são do servidor. */
function salvarConferenciaVolta(g, resp, ocorrencia) {
  if (!voltaGestao()) return 0;
  const quem = (STATE.user && STATE.user.nome) || '';
  const agora = nowISO();
  const grupo = ocorrencia && typeof OPERACAO.novoIdF17 === 'function' ? OPERACAO.novoIdF17('vl') : '';
  let n = 0;
  for (const o of g.os) {
    const os = STORE.getOS(o.id);   // relê: a fila pode ter sido desenhada antes do último sync
    if (!os) continue;
    /* A CONFERÊNCIA É DA VIAGEM (onda volta, 12/10/2026): a de outra viagem
       não é o ponto de partida; a desta vai com o dia da volta, e o servidor
       carimba de novo (a mesma resposta da viagem anterior também conta). */
    const daViagem = OPERACAO.confDaViagem(os), outraViagem = !!os.retornoConf && !daViagem;
    const antes = daViagem || {};
    const rc = { ...antes, ...resp };
    // Só a RESPOSTA carimba (mesma regra da ficha e do servidor).
    const mudou = OPERACAO.PERGUNTAS_VOLTA.some(k => OPERACAO.respostaVolta(rc[k]) !== OPERACAO.respostaVolta(antes[k]));
    if (!OPERACAO.voltaRespondida(rc)) { rc.por = ''; rc.em = ''; }
    else if (mudou || outraViagem) { rc.por = quem; rc.em = agora; if (outraViagem) rc.dia = g.dia; }
    const comOcorrencia = !!grupo && !OPERACAO.pedirOcorrencia(os, { tipo: ocorrencia.tipo, item: ocorrencia.item, fonte: 'volta', dia: g.dia, grupo });
    if (outraViagem && !OPERACAO.voltaRespondida(rc) && !comOcorrencia) continue;
    if (!comOcorrencia && JSON.stringify(rc) === JSON.stringify(antes)) continue;
    os.retornoConf = rc;
    os.atualizadoEm = agora; os.atualizadoPor = quem;
    STORE.saveOS(os);
    n++;
  }
  return n;
}

/* ── Campo de chips (autocomplete simples) ───────────────────────────────── */
// Campo de múltipla escolha via pop-up (ferramentas, suprimentos, equipe, etc.)
function chipsField(field, values, options, ro) {
  const arr = Array.isArray(values) ? values : (values ? [values] : []);
  // Equipe grava o ID do RH: o chip mostra o nome, e o ID fica na dica.
  const rotulo = v => field === 'equipe' ? OPERACAO.nomePessoa(v) : v;
  const dica = v => { if (field !== 'equipe') return ''; const p = OPERACAO.pessoaDe(v); return p ? ` title="${esc((p.nome ? p.nome + ' · ' : '') + 'ID ' + p.id)}"` : ' title="Sem ficha no RH"'; };
  const chips = arr.length
    ? arr.map((v, i) => `<span class="chip"${dica(v)}>${esc(rotulo(v))}<button class="chip-rm edit-only" data-chip-field="${esc(field)}" data-chip-idx="${i}">×</button></span>`).join('')
    : '<span class="foto-hint">Nenhum selecionado</span>';
  return `
    <div class="chips-wrap" data-chips="${field}">
      ${chips}
      ${ro ? '' : `<button type="button" class="chip-add edit-only" data-picker-open="${field}">＋ Selecionar</button>`}
    </div>`;
}

// Configuração de cada pop-up: rótulo + opções vindas do CFG.
function pickerConfig(field) {
  const cfg = STORE.getCFG();
  switch (field) {
    case 'ferramentas':       return { label: 'Ferramentas',                opcoes: cfg.ferramentas || [] };
    case 'suprimentos':       return { label: 'Suprimentos',                opcoes: cfg.suprimentos || [] };
    case 'equipe':            return { label: 'Equipe',                     opcoes: cfg.instaladores || [] };
    case 'responsavelAgenda': return { label: 'Responsável pelo agendamento', opcoes: cfg.responsaveis || [] };
    default:                  return { label: field, opcoes: [] };
  }
}

// Ordena as opções do pop-up com os mais usados da empresa no topo (histórico).
function ordenarMaisUsados(field, opcoes) {
  const freq = {};
  STORE.getAllOS().forEach(o => {
    const v = o[field];
    (Array.isArray(v) ? v : (v ? [v] : [])).forEach(x => { freq[x] = (freq[x] || 0) + 1; });
  });
  return (opcoes || []).slice().sort((a, b) => (freq[b] || 0) - (freq[a] || 0) || a.localeCompare(b))
    .map(o => ({ nome: o, n: freq[o] || 0 }));
}

// Tipos de instalação (serviço) que já apareceram nas O.S, mais usados primeiro,
// para seleção rápida via datalist — "pré-cadastrados" a partir do histórico.
function tiposServicoHist() {
  const freq = {};
  STORE.getAllOS().forEach(o => {
    const s = (o.servico || '').trim();
    if (s) freq[s] = (freq[s] || 0) + 1;
  });
  return Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b));
}

/* EQUIPE PELO ID DO RH (ordem do dono, 29/09/2026: "vamos usar o ID em todo
   o sistema e padrão pra não ter erro"). O pop-up mostra as pessoas do RH --
   primeiro quem está na lista de instaladores, depois o resto da casa por
   área -- e o que a O.S. grava é o ID (6 primeiros dígitos do CPF). Nome da
   lista sem ficha no RH (terceiro ainda sem cadastro) aparece marcado e
   segue como nome até ganhar ficha. Nome antigo já gravado na O.S. ("Lisandro")
   aparece marcado na linha da pessoa e, ao confirmar, vira o ID dela. */
/* FREELANCER NO SELETOR (F07, caminho B, decisão do dono de 29/09/2026).
   O prestador vem do CONTRATO de freelancer do RH, com o ID do CPF do
   contrato, e aparece no grupo "Freelancers" com a tag. Cadastro que não pode
   pontuar aparece travado, com o motivo, em vez de sumir calado: contrato sem
   CPF (não há ID) e ID que ficha e contrato dividem (o ponto iria para a
   pessoa errada). A busca acha por nome, apelido e pelos 6 dígitos do ID; o
   CPF inteiro nunca chega ao aparelho. */
const RH_CONTRATOS_FREELANCER = 'https://leogpereira-afk.github.io/impresilkrh/freelancers';
const MOTIVO_SEM_CPF = 'Contrato de freelancer sem CPF: o RH precisa preencher o CPF para ele entrar na equipe.';
const MOTIVO_ID_REPETIDO = 'ID repetido entre ficha e contrato de freelancer: o RH precisa conferir o CPF.';
const MOTIVO_CPF_INVALIDO = 'Contrato de freelancer com CPF que não confere: o RH precisa corrigir o CPF para ele entrar na equipe.';
function opcoesEquipe(atuais) {
  const cfg = STORE.getCFG();
  const freq = {};
  STORE.getAllOS().forEach(o => OPERACAO.equipe(o).forEach(x => { const k = OPERACAO.chavePessoa(x); freq[k] = (freq[k] || 0) + 1; }));
  const vistos = new Set(), out = [];
  /* NOME DA LISTA QUE É DE UM CADASTRO TRAVADO (revisão F10). "Rita" da lista
     de instaladores não vira ID quando o ID dela é repetido (ou o contrato de
     freelancer não tem CPF), e entrava livre, pelo nome, com a linha travada
     da própria Rita logo abaixo. O nome que casa só com cadastros travados
     (pelo apelido, pelo nome inteiro ou pelo começo do nome, a régua do
     casamento de sempre) leva o mesmo motivo. A decisão salva de que o nome
     não é ninguém do RH (terceiro, em Conferir nomes) continua valendo. */
  const normP = s => String(s == null ? '' : s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const cadastrosAtivos = ((STORE.elenco() || {}).pessoas || []).filter(p => p && p.ativo !== false);
  const motivoDoCadastro = p => OPERACAO.ehIdPessoa(p.id) ? (p.idRepetido || OPERACAO.idRepetido(p.id) ? MOTIVO_ID_REPETIDO : '')
    : p.freelancer ? (p.cpfInvalido ? MOTIVO_CPF_INVALIDO : MOTIVO_SEM_CPF) : '';
  const terceiros = new Set((Array.isArray(cfg.vinculosRH) ? cfg.vinculosRH : []).filter(v => v && v.semFicha === true).map(v => normP(v.apelido || v.nomePCP)));
  const travaDoNome = valor => {
    const ap = normP(valor);
    if (!ap || terceiros.has(ap)) return '';
    const tokens = ap.split(' ');
    const casam = [cadastrosAtivos.filter(p => normP(p.apelido) === ap), cadastrosAtivos.filter(p => normP(p.nome) === ap),
      cadastrosAtivos.filter(p => { const n = normP(p.nome).split(' '); return tokens.every((t, i) => n[i] === t); })].find(xs => xs.length) || [];
    return casam.length && casam.every(p => motivoDoCadastro(p)) ? motivoDoCadastro(casam[0]) : '';
  };
  const add = (valor, grupo, rh) => {
    const k = OPERACAO.chavePessoa(valor);
    if (!k || vistos.has(k)) return;
    vistos.add(k);
    const p = OPERACAO.pessoaDe(valor);
    const ficha = p && !p.semFicha ? p : null;
    const freelancer = !!(ficha && ficha.freelancer);
    out.push({ valor: p ? p.id : String(valor).trim(), chave: k, nome: OPERACAO.nomePessoa(valor),
      completo: ficha ? ficha.nome : '', apelido: ficha ? String(ficha.apelido || '') : '', id: p ? p.id : '',
      grupo: p ? grupo : 'Sem ficha no RH', freelancer, rh: rh || (ficha && ficha.chave) || '',
      bloqueio: p ? (OPERACAO.idRepetido(p.id) ? MOTIVO_ID_REPETIDO : '') : travaDoNome(valor), n: freq[k] || 0 });
  };
  // Cadastro que não pode ser escolhido: uma linha por cadastro, travada.
  const travado = (p, motivo) => {
    const rh = 'rh:' + String(p.chave || p.nome);
    if (vistos.has(rh)) return;
    vistos.add(rh);
    out.push({ valor: p.id || '', chave: p.id || rh, nome: String(p.nome || ''), completo: String(p.nome || ''),
      apelido: String(p.apelido || ''), id: p.id || '', grupo: p.freelancer ? 'Freelancers' : (p.area || 'Sem área'),
      freelancer: !!p.freelancer, rh: String(p.chave || ''), bloqueio: motivo, n: p.id ? (freq[p.id] || 0) : 0 });
  };
  (Array.isArray(cfg.instaladores) ? cfg.instaladores : []).forEach(n => add(n, 'Instaladores'));
  const ordem = p => p.freelancer ? '~~' : (p.area || '~');
  const repetidos = new Set();
  /* ID repetido que JÁ está na O.S.: UMA linha só, marcada, com o ID (os
     cadastros ficam no texto). Uma linha por cadastro, as duas marcadas com o
     mesmo valor, fazia "desmarcar a Rita" gravar o ID de novo pela linha do
     Renan. Desmarcar esta linha tira o ID da O.S. */
  const naOS = new Set((atuais || []).map(OPERACAO.chavePessoa));
  const linhaDoId = new Map();
  (STORE.elenco().pessoas || []).filter(p => p.ativo !== false && (OPERACAO.ehIdPessoa(p.id) || (p.freelancer && p.semCpf)))
    .slice().sort((a, b) => ordem(a).localeCompare(ordem(b), 'pt-BR') || String(a.nome).localeCompare(String(b.nome), 'pt-BR'))
    .forEach(p => {
      if (!OPERACAO.ehIdPessoa(p.id)) return travado(p, p.cpfInvalido ? MOTIVO_CPF_INVALIDO : MOTIVO_SEM_CPF);
      if (p.idRepetido || OPERACAO.idRepetido(p.id)) {
        repetidos.add(p.id);
        if (!naOS.has(p.id)) return travado(p, MOTIVO_ID_REPETIDO);
        const ja = linhaDoId.get(p.id);
        if (!ja && vistos.has(p.id)) return;   // o ID já tem linha (lista de instaladores)
        if (ja) { ja.nome += ' ou ' + String(p.nome || ''); ja.apelido += ' ' + String(p.apelido || ''); return; }
        const linha = { valor: p.id, chave: p.id, nome: String(p.nome || ''), completo: '', apelido: String(p.apelido || ''), id: p.id,
          grupo: p.freelancer ? 'Freelancers' : (p.area || 'Sem área'), freelancer: false, rh: '', bloqueio: MOTIVO_ID_REPETIDO, n: freq[p.id] || 0 };
        linhaDoId.set(p.id, linha); vistos.add(p.id);
        out.push(linha);
        return;
      }
      add(p.id, p.freelancer ? 'Freelancers' : (p.area || 'Sem área'), p.chave);
    });
  // O ID repetido já tem as linhas travadas de cada cadastro.
  repetidos.forEach(id => vistos.add(id));
  // O que já está na O.S. e não apareceu acima (ficha inativa, nome antigo sem
  // ficha): continua marcado, para não sumir calado ao confirmar.
  (atuais || []).forEach(v => add(v, 'Já na O.S.'));
  return out;
}
/* `marcadosAgora` e `novas` vêm do "Atualizar elenco": o que estava marcado
   continua marcado, e quem entrou no RH agora aparece destacado. */
function abrirPickerEquipe(marcadosAgora, novas) {
  const daOS = (() => { const v = _modalDraft.equipe; return Array.isArray(v) ? v.slice() : (v ? [v] : []); })();
  const marcadosLista = Array.isArray(marcadosAgora) ? marcadosAgora.filter(Boolean) : daOS;
  const atuais = [...daOS, ...marcadosLista];
  const marcadas = new Set(marcadosLista.map(OPERACAO.chavePessoa));
  const opcoes = opcoesEquipe(atuais);
  let grupo = '';
  const linhas = opcoes.map(o => {
    const cab = o.grupo !== grupo ? `<div class="picker-grupo">${esc(o.grupo)}</div>` : '';
    grupo = o.grupo;
    const sub = o.bloqueio ? '⚠️ ' + (o.id ? `ID ${o.id} · ` : '') + o.bloqueio
      : o.completo ? `${o.completo} · ID ${o.id}` : (o.id ? `ID ${o.id}` : '⚠️ sem ficha no RH: grava o nome');
    const busca = normNome([o.nome, o.completo, o.apelido, o.id].join(' '));
    const nova = !!(novas && o.rh && novas.has(o.rh));
    // Travado não entra; o que já estava na O.S. continua marcado e pode sair.
    const marcado = !!(o.valor && marcadas.has(o.chave));
    return `${cab}<label class="picker-opt${o.bloqueio ? ' bloqueado' : ''}${nova ? ' nova' : ''}" data-busca="${esc(busca)}" data-id="${esc(o.id || '')}">
      <input type="checkbox" value="${esc(o.valor)}" ${marcado ? 'checked' : ''} ${o.bloqueio && !marcado ? 'disabled' : ''}>
      <span class="picker-pessoa">${esc(o.nome)}${o.freelancer ? ' <span class="tag-freelancer">Freelancer</span>' : ''}${nova ? ' <span class="tag-nova">nova</span>' : ''}<small>${esc(sub)}</small></span>
      ${o.n > 0 ? `<span class="picker-n">${o.n}×</span>` : ''}
    </label>`;
  }).join('');
  const avisos = (STORE.elenco().avisos || []).map(a => `<p class="picker-aviso">⚠️ ${esc(a)}</p>`).join('');
  /* Pessoa nova nasce no RH, nunca aqui (o PCP não escreve no RH). O link
     abre a tela de contratos de freelancer em outra aba; de volta, "Atualizar
     elenco" relê a lista sem o cache do servidor. */
  const acoes = `<div class="picker-acoes">
      <a class="btn-ghost btn-sm" data-picker-cadastrar href="${esc(RH_CONTRATOS_FREELANCER)}" target="_blank" rel="noopener">Cadastrar novo no RH ↗</a>
      <button type="button" class="btn-ghost btn-sm" data-picker-atualizar>Atualizar elenco</button>
    </div>
    <p class="picker-dica text-muted">Freelancer entra pelo contrato no RH, com CPF (precisa de acesso ao RH). Depois toque em Atualizar elenco.</p>`;
  $('#picker-title').textContent = 'Equipe';
  $('#picker-list').innerHTML = opcoes.length
    ? `${avisos}${acoes}<input type="search" class="picker-busca" placeholder="Buscar por nome, apelido ou ID" autocomplete="off" aria-label="Buscar pessoa">${linhas}`
    : `${acoes}<p class="text-muted">Sem pessoas do RH neste aparelho ainda. Toque em Atualizar elenco.</p>`;
  const atualizar = document.querySelector('#picker-list [data-picker-atualizar]');
  if (atualizar) atualizar.onclick = () => atualizarElencoDoPicker();
  const busca = document.querySelector('#picker-list .picker-busca');
  /* BUSCA TOLERANTE (F10): o ID exato vence, o texto contido aparece, o
     parecido (erro de digitação) aparece marcado como sugestão; pedaço de CPF
     não acha ninguém (OPERACAO.buscaTolerante). */
  if (busca) busca.oninput = () => {
    const q = busca.value;
    $$('#picker-list .picker-opt').forEach(l => {
      const c = typeof OPERACAO.buscaTolerante === 'function' ? OPERACAO.buscaTolerante(q, { id: l.dataset.id || '', textos: [l.dataset.busca] })
        : { tipo: !normNome(q) || l.dataset.busca.includes(normNome(q)) ? 'direto' : '' };
      l.style.display = c.tipo ? '' : 'none';
      l.classList.toggle('picker-sugestao', c.tipo === 'sugestao');
    });
    $$('#picker-list .picker-grupo').forEach(g => {
      let el = g.nextElementSibling, algum = false;
      while (el && !el.classList.contains('picker-grupo')) { if (el.style.display !== 'none') algum = true; el = el.nextElementSibling; }
      g.style.display = algum ? '' : 'none';
    });
  };
  $('#picker-novo').value = '';
  const addBox = document.querySelector('#picker-overlay .picker-add');
  if (addBox) addBox.style.display = 'none';
  $('#picker-overlay').classList.remove('hidden');
}
/* "Atualizar elenco": relê o RH na hora (o servidor passa por cima da cópia
   de 60 s), mantém o que estava marcado e destaca quem é novo. Sem internet,
   diz que não atualizou em vez de fingir que a pessoa não existe. */
async function atualizarElencoDoPicker() {
  if (!STORE || typeof STORE.pullElenco !== 'function') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    toast('Sem internet: o elenco não foi atualizado. A pessoa nova aparece quando a conexão voltar.', 'error');
    return;
  }
  const antes = new Set((STORE.elenco().pessoas || []).map(p => p.chave));
  const ok = await STORE.pullElenco(true, { semCache: true });
  if (!ok) { toast('Não foi possível atualizar o elenco agora. Tente de novo.', 'error'); return; }
  if (OPERACAO.esquecerPessoas) OPERACAO.esquecerPessoas();
  const novas = new Set((STORE.elenco().pessoas || []).map(p => p.chave).filter(c => c && !antes.has(c)));
  if (_pickerField !== 'equipe' || !_modalDraft) return;   // o seletor fechou no meio
  // As caixas são lidas DEPOIS da resposta: o que a gestão marcou com o
  // pedido no ar continua marcado no redesenho.
  const marcados = $$('#picker-list input[type=checkbox]').filter(c => c.checked).map(c => c.value);
  abrirPickerEquipe(marcados, novas);
  toast(novas.size ? `Elenco atualizado: ${novas.size} pessoa${novas.size === 1 ? '' : 's'} nova${novas.size === 1 ? '' : 's'}.` : 'Elenco atualizado. Nenhuma pessoa nova.');
}

let _pickerField = null;
function abrirPicker(field) {
  _pickerField = field;
  if (field === 'equipe') return abrirPickerEquipe();
  const { label, opcoes } = pickerConfig(field);
  const atuais = (() => { const v = _modalDraft[field]; return Array.isArray(v) ? v.slice() : (v ? [v] : []); })();
  const ranked = ordenarMaisUsados(field, opcoes);
  // Inclui valores já marcados que não estão na lista do CFG.
  atuais.forEach(v => { if (!ranked.some(r => r.nome === v)) ranked.push({ nome: v, n: 0 }); });

  $('#picker-title').textContent = label;
  $('#picker-list').innerHTML = ranked.map((r, i) => `
    <label class="picker-opt${i < 5 && r.n > 0 ? ' top' : ''}">
      <input type="checkbox" value="${esc(r.nome)}" ${atuais.includes(r.nome) ? 'checked' : ''}>
      <span>${esc(r.nome)}</span>
      ${r.n > 0 ? `<span class="picker-n">${r.n}×</span>` : ''}
    </label>`).join('') || '<p class="text-muted">Cadastre opções em ⚙️ Configurações.</p>';
  $('#picker-novo').value = '';
  // Equipe e responsável vêm do cadastro: o campo de nome novo nem aparece.
  const addBox = document.querySelector('#picker-overlay .picker-add');
  if (addBox) addBox.style.display = (field === 'equipe' || field === 'responsavelAgenda') ? 'none' : '';
  $('#picker-overlay').classList.remove('hidden');
}

// Em qual chave do CFG persistir uma nova opção criada no pop-up.
function pickerCfgKey(field) {
  return { ferramentas: 'ferramentas', suprimentos: 'suprimentos', equipe: 'instaladores', responsavelAgenda: 'responsaveis' }[field];
}

function fecharPicker() { $('#picker-overlay').classList.add('hidden'); _pickerField = null; }

function initPicker() {
  $('#picker-close').onclick = fecharPicker;
  $('#picker-overlay').onclick = e => { if (e.target.id === 'picker-overlay') fecharPicker(); };

  $('#picker-add-btn').onclick = () => {
    const inp = $('#picker-novo');
    const val = inp.value.trim();
    if (!val) return;
    // Já existe na lista? apenas marca. Compara sem acento e sem caixa: "joao"
    // é o João da lista, não uma pessoa nova.
    const existente = $$('#picker-list input[type=checkbox]').find(c => normNome(c.value) === normNome(val));
    if (existente) { existente.checked = true; inp.value = ''; return; }
    /* Pessoa não nasce no pop-up. Nome novo na Equipe não bate com nenhum
       instalador: a O.S. some do espelho de todos, não conta na nota e, para
       o PCP, o servidor nem guarda o nome na lista. Quem cadastra é o admin. */
    if (_pickerField === 'equipe' || _pickerField === 'responsavelAgenda') {
      toast('"' + val + '" não está na lista. Cadastre a pessoa no RH e toque em Atualizar elenco.', 'error');
      return;
    }
    const label = document.createElement('label');
    label.className = 'picker-opt';
    label.innerHTML = `<input type="checkbox" value="${esc(val)}" checked><span>${esc(val)}</span>`;
    $('#picker-list').appendChild(label);
    // Persiste no CFG para reaproveitar depois.
    const key = pickerCfgKey(_pickerField);
    if (key) {
      const cfg = STORE.getCFG();
      if (!Array.isArray(cfg[key])) cfg[key] = [];
      if (!cfg[key].includes(val)) { cfg[key].push(val); STORE.saveCFG(cfg); }
    }
    inp.value = '';
  };

  $('#picker-ok').onclick = () => {
    if (!_pickerField || !_modalDraft) { fecharPicker(); return; }
    // Nome digitado e não adicionado: quem toca em OK espera que ele entre.
    // Sumia calado. Passa pelo mesmo Adicionar (que recusa pessoa nova).
    if ($('#picker-novo').value.trim()) {
      $('#picker-add-btn').onclick();
      if ($('#picker-novo').value.trim()) return; // recusado: o aviso já saiu
    }
    // Sem repetir: o ID repetido tem uma linha travada por cadastro (F07).
    const vals = [...new Set($$('#picker-list input[type=checkbox]').filter(c => c.checked).map(c => c.value).filter(Boolean))];
    _modalDraft[_pickerField] = vals;
    saveDraft();
    fecharPicker();
    reRenderModalKeepOpen();
  };
}

/* Veículo da ficha com a mesma fonte da Agenda (Ativos do RH + Configurações).
   O carro escolhido pela Agenda que só existe nos Ativos aparecia em branco
   aqui, como se ninguém tivesse escolhido. Valor fora das listas fica marcado. */
function veiculoOptionsFicha(atual, cfg, idAtual = '') {
  const doCfg = (cfg.veiculos || []);
  const doRH = typeof veiculosRH === 'function' ? (veiculosRH() || []).map(v => v.nome) : [];
  const base = typeof optionsVeiculoCasa === 'function'
    ? optionsVeiculoCasa(atual, idAtual)
    : doCfg.map(v => `<option ${atual === v ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const fora = atual && !doCfg.includes(atual) && !doRH.includes(atual) && !OPERACAO.semCarro({ veiculo: atual });
  return (fora ? `<option value="${esc(atual)}" selected>${esc(atual)}</option>` : '') + base;
}

/* REMARCAÇÃO É HISTÓRIA (agendaLog). Uma regra só para a ficha e para quem
   programa por fora dela (Agenda, Calendário): chame ANTES de trocar
   instalacao.data. Sem o log, a régua do tempo mostrava a O.S. no dia antigo
   afirmando que tinha reconstruído pelo histórico. */
/* Retorno previsto e correção do prazo (F15). O retorno fica fora do
   setField, para não zerar a confirmação do cliente nem o carro liberado.
   Digitar a hora NÃO repinta a ficha: no Chrome o campo de hora dispara
   "change" a cada parte completa, e trocar o campo no meio da digitação
   gravava outra hora (1-7-3-0 virava 00:03). Grava com atraso (a hora
   intermediária não vira envio) e repinta só o rodapé do dia e os alertas. */
function ligarPrazoRetorno(root, ro) {
  $$('[data-rp-dia]', root).forEach(el => {
    el.onchange = () => {
      if (ro || !podeDigitarPrevisto() || !_modalDraft) return;
      const d = el.dataset.rpDia;
      if (!definirRetornoPrevisto(_modalDraft, d, el.dataset.rpCampo, el.value)) {
        toast('Esse dia já não está na agenda da O.S. Digite o retorno no dia certo.', 'error');
        repintarPrazoRetorno(root, ro);
        return;
      }
      markDirty(); _debouncedSaveDraft();
      const rod = document.getElementById('rp-rodape-' + d);
      if (rod) rod.innerHTML = retornoRodapeHTML(_modalDraft, d);
      const alertas = $('#agenda-alertas', root); if (alertas) alertas.innerHTML = alertasAgendaHTML(_modalDraft);
    };
  });
  const corrPrazo = $('#btn-prazo-corrigir', root);
  if (corrPrazo) corrPrazo.onclick = () => {
    const erro = pedirCorrecaoPrazo(_modalDraft, ($('#prazo-corr-data', root) || {}).value, ($('#prazo-corr-motivo', root) || {}).value);
    if (erro) { toast(erro, 'error'); return; }
    markDirty(); saveDraft(); reRenderModalKeepOpen();
    toast('Correção do prazo enviada. Fica no histórico de alterações.', 'success');
  };
}
// A data ou a duração mudou: o bloco do prazo e do retorno ganha os dias novos.
function repintarPrazoRetorno(root, ro) {
  const box = $('#prazo-retorno', root);
  if (!box || !_modalDraft) return;
  box.innerHTML = prazoRetornoHTML(_modalDraft, ro);
  ligarPrazoRetorno(box, ro);
}

/* O ID DA O.S. ORIGINAL DO RETRABALHO (item 37 da fila de 11/10/2026, onda
   operação). O número que a ficha digita (osOriginal) aponta a original; a
   gestão grava também o ID dela (osOriginalId) quando o número é de uma O.S.
   só neste aparelho (as abertas, as finalizadas da janela e o histórico já
   buscado). Número vazio limpa o ID; número sem O.S. ou com mais de uma não
   grava ID (a medição pede a escolha). Quem não é da gestão não grava: o
   servidor fica com o gravado. Devolve {id, situacao}. */
function originaisPorNumero(numero, proprioId) {
  const n = String(numero || '').trim();
  if (!n) return [];
  const vistos = new Set();
  return (STORE.getAllOS() || []).concat(STORE.historico ? STORE.historico() : [])
    .filter(o => o && o.id !== proprioId && String(o.numero || '').trim() === n && !vistos.has(o.id) && vistos.add(o.id));
}
function ligarOsOriginal(os) {
  if (!os) return {id:'', situacao:''};
  const gestao = ['admin', 'pcp'].includes(STATE.user && STATE.user.papel);
  const n = String(os.osOriginal || '').trim();
  if (!n) { if (gestao && os.osOriginalId) os.osOriginalId = null; return {id:'', situacao:'vazio'}; }
  const xs = originaisPorNumero(n, os.id);
  /* O NÚMERO NOVO QUE NÃO APONTA UMA O.S. SÓ (D2 da revisão da onda
     operação): o ID da original de antes saía junto e ficava apontando o
     número velho. Agora o ID que não é de uma O.S. com o número novo sai
     (com 2 ou mais, fica só se for uma delas). */
  if (xs.length !== 1) {
    if (gestao && os.osOriginalId && !xs.some(o => o.id === os.osOriginalId)) os.osOriginalId = null;
    return {id:'', situacao:xs.length ? 'varias' : 'nenhuma'};
  }
  if (gestao) os.osOriginalId = xs[0].id;
  return {id:xs[0].id, situacao:'ligada'};
}
function registrarRemarcacao(os, novaData) {
  if (!os) return;
  const v = novaData || '';
  const antes = (os.instalacao || {}).data || '';
  if (antes === v) return;
  if (!Array.isArray(os.agendaLog)) os.agendaLog = [];
  const log = os.agendaLog;
  const ultimo = log[log.length - 1];
  // Ajuste em cima do ajuste (mexeu, olhou o calendário, mexeu de novo)
  // é UMA remarcação: corrige o destino e preserva o `de` original —
  // que é o que permite reconstruir a agenda de antes dela.
  if (ultimo && Date.now() - new Date(ultimo.em).getTime() < 120000) {
    ultimo.data = v;
    ultimo.em = nowISO();
  } else {
    // `de` guarda o que valia ANTES: sem isso, para um dia anterior à
    // primeira remarcação a régua não saberia a agenda de então.
    log.push({ de: antes, data: v, em: nowISO(), por: (STATE.user && STATE.user.nome) || '' });
    if (log.length > 40) os.agendaLog = log.slice(-40);
  }
}

/* APAGAR FOTO DE O.S. FINALIZADA (A2, 11/10/2026). A foto da O.S. finalizada
   é a prova da entrega física, e o servidor só a apaga pela gestão do PCP
   (admin ou pcp) com motivo, registrado no diário. A tela pergunta o motivo
   antes de tirar a foto da ficha e recusa na hora os outros papéis: tirar da
   ficha e depois ouvir a recusa deixaria a ficha sem a foto que continua
   guardada. O.S. aberta segue como sempre (só confirma). */
/* Revisão da onda-w1-backup (R1/S1): a régua é a do servidor
   (osComProvaDaFoto). Vale a O.S. finalizada, a O.S. que já foi reaberta e a
   foto que o servidor carimbou em fotosProva: reabrir não tira a proteção. */
function motivoParaApagarFoto(os, papel, { confirmar, perguntar, avisar }, fid) {
  const prova = !!(os && (os.finalizadaEm || os.reabertaEm || (fid && Array.isArray(os.fotosProva) && os.fotosProva.includes(fid))));
  if (!prova) return confirmar('Apagar esta foto? Ela sai do servidor e não volta.') ? { apagar: true, motivo: '' } : { apagar: false };
  if (!['admin', 'pcp'].includes(String(papel || ''))) {
    avisar('Esta O.S. já foi finalizada e a foto é a prova da entrega. Só a gestão do PCP apaga, com motivo.');
    return { apagar: false };
  }
  const motivo = String(perguntar('A O.S. já foi finalizada e esta foto é a prova da entrega. Para apagar, escreva o motivo (fica no histórico da O.S.):') || '').trim();
  if (motivo.length < 5 || motivo.length > 500) {
    if (motivo) avisar('O motivo precisa ter de 5 a 500 caracteres. A foto não foi apagada.');
    return { apagar: false };
  }
  return { apagar: true, motivo };
}

/* O × DA FOTO NA FICHA (revisão da onda-w1-backup, R1). A ficha da O.S.
   finalizada é travada (#modal-os.os-locked esconde .edit-only), e o × ficava
   escondido para todos: a gestão só apagava reabrindo, e sem motivo. Na O.S.
   finalizada, o × é da gestão do PCP (admin e pcp) e fica fora da trava
   (lock-allow); ele pede o motivo (motivoParaApagarFoto). Os outros papéis
   não o veem. Na O.S. aberta, a regra de sempre. */
function fotoRmClasse(os, papel) {
  const p = papel === undefined ? String((typeof STATE !== 'undefined' && STATE.user && STATE.user.papel) || '') : String(papel || '');
  return os && os.finalizadaEm && ['admin', 'pcp'].includes(p) ? 'foto-rm lock-allow' : 'foto-rm edit-only';
}

/* ══════════════════════════════════════════════════════════════════════════
   EVENTOS DO MODAL
   ══════════════════════════════════════════════════════════════════════════ */
function bindModalEvents(os, ro) {
  const root = $('#modal-os');

  $('#modal-close-btn').onclick = closeModal;
  $('#modal-save').onclick = closeModal;
  $('#modal-pdf').onclick = () => exportarFichaPDF(_modalDraft);
  $('#modal-wpp').onclick = () => abrirWhatsApp(_modalDraft);

  const delBtn = $('#modal-delete');
  if (delBtn) delBtn.onclick = () => controleExcluirOS(os);

  // Campos de texto/select genéricos
  $$('[data-f]', root).forEach(el => {
    el.oninput = el.onchange = () => {
      let v = el.value;
      // Máscara de telefone enquanto digita (mantém o cursor no fim).
      if (el.dataset.mask === 'tel') { v = maskTel(v); el.value = v; }
      if (el.dataset.f === 'instalacao.duracaoDias') v = Math.max(1, +v || 1);
      // Reagendamento é HISTÓRIA: a régua do tempo precisa saber para que dia a
      // O.S estava marcada NAQUELE dia, não para o dia de hoje. Sem este log,
      // remarcar apagava do passado o que já tinha sido combinado.
      //
      // Só data COMPLETA entra: `oninput` num campo de data dispara a cada
      // dígito e encheria o log de datas pela metade ("0002-08-05").
      if (el.dataset.f === 'instalacao.data' && _modalDraft &&
          (v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v))) registrarRemarcacao(_modalDraft, v);
      const confAntes = _modalDraft.confirmacao, carroAntes = !!_modalDraft.carroLiberado;
      /* A conferência de outra viagem (onda volta): mexer nela começa a desta
         viagem a partir do que a viagem guardou (ou do zero), com o dia dela;
         a outra fica guardada pelo servidor. */
      if (/^retornoConf\./.test(el.dataset.f) && _modalDraft.retornoConf) {
        const daViagem = OPERACAO.confDaViagem(_modalDraft);
        if (daViagem !== _modalDraft.retornoConf) _modalDraft.retornoConf = {...(daViagem ? JSON.parse(JSON.stringify(daViagem)) : {}), dia: OPERACAO.diaDaVolta(_modalDraft)};
      }
      setField(el.dataset.f, v);
      // O número da O.S. original do retrabalho leva o ID dela (item 37, onda operação).
      if (el.dataset.f === 'osOriginal') ligarOsOriginal(_modalDraft);
      // O carro escolhido na lista do Ativos leva o id dele (item 16); o de nome repetido vem pelo id (U5).
      if (el.dataset.f === 'veiculo' && typeof aplicarVeiculoEscolhido === 'function') aplicarVeiculoEscolhido(_modalDraft, v);
      else if (el.dataset.f === 'veiculo' && typeof definirVeiculoId === 'function') definirVeiculoId(_modalDraft);
      // "Abrir Zap" e "Ver no Mapa" seguem o que está digitado, sem repintar a
      // ficha (o teclado não cai). Antes abriam o número e o endereço antigos.
      if (el.dataset.f === 'whatsapp' || el.dataset.f === 'endereco') {
        const box = el.parentElement;
        const dig = String(v || '').replace(/\D/g, '');
        const href = el.dataset.f === 'whatsapp'
          ? (dig.length >= 10 ? 'https://wa.me/' + ((dig.startsWith('55') && dig.length > 11) ? dig : '55' + dig) : '')
          : (String(v || '').trim() ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v) : '');
        let a = box && box.querySelector('a.inline-link');
        if (href && !a && box) {
          a = document.createElement('a'); a.className = 'inline-link'; a.target = '_blank';
          a.textContent = el.dataset.f === 'whatsapp' ? 'Abrir Zap ↗' : 'Ver no Mapa ↗';
          box.appendChild(a);
        }
        if (a) { a.hidden = !href; if (href) a.href = href; }
        const curto = el.dataset.f === 'whatsapp' && box && box.querySelector('.foto-hint');
        if (curto) curto.hidden = !!href || !dig;
      }
      // Texto livre grava sozinho (como os itens): antes só gravava ao fechar,
      // e o WhatsApp que descarta a aba ou o voltar do aparelho levavam tudo.
      _debouncedSaveDraft();
      // A pendência ao lado do campo e o stepper acompanham o que foi digitado (F23).
      pintarPendenciasFicha();
      if (['instalacao.data','instalacao.periodo','instalacao.hora','instalacao.duracaoDias','veiculo'].includes(el.dataset.f)) {
        const alertas = $('#agenda-alertas',root); if(alertas) alertas.innerHTML=alertasAgendaHTML(_modalDraft);
      }
      // Os dias do retorno previsto seguem a data e a duração (F15).
      if (el.dataset.f === 'instalacao.data' || el.dataset.f === 'instalacao.duracaoDias') repintarPrazoRetorno(root, ro);
      // Quem está ocupado segue o dia, o período, a hora e a duração (F10).
      if (['instalacao.hora', 'instalacao.duracaoDias'].includes(el.dataset.f)) repintarOcupadosDaFicha();
      // Hora de saída/retorno sem dia não reconstrói o passado (carimbarMomento).
      if (el.dataset.f === 'horaSaida')   STORE.carimbarMomento(_modalDraft, 'horaSaida', 'saidaEm');
      if (el.dataset.f === 'horaRetorno') STORE.carimbarMomento(_modalDraft, 'horaRetorno', 'retornoEm');
      // O dia corrigido da MESMA viagem leva a conferência e a limpeza junto (revisão da onda volta, U2).
      acompanharDiaDaViagem(_modalDraft, STORE.getOS(_modalDraft.id));
      // A conferência da volta leva o nome de quem conferiu e quando — é
      // avaliação de pessoa, e avaliação sem autor não se sustenta. Só a
      // RESPOSTA carimba: anotar a observação depois não troca quem conferiu, e
      // voltar os dois para "não conferido" apaga o autor. (O servidor carimba
      // de novo pelo crachá; este é o que a ficha mostra até sincronizar.)
      if (OPERACAO.PERGUNTAS_VOLTA.some(k => el.dataset.f === 'retornoConf.' + k)) {
        const rc = _modalDraft.retornoConf || (_modalDraft.retornoConf = {});
        if (!OPERACAO.voltaRespondida(rc)) { rc.por = ''; rc.em = ''; }
        else { rc.por = (STATE.user && STATE.user.nome) || ''; rc.em = nowISO(); }
      }
      // Re-render leve em campos que afetam status/checklist/travas
      // veiculo: "Instalação interna" tira o KM e troca "Liberar carro" por "Liberar saída" na hora.
      if (['confirmacao','instalacao.periodo','instalacao.data','liberadoPCP','veiculo'].includes(el.dataset.f)) {
        saveDraft(); reRenderModalKeepOpen();
      } else if (confAntes !== _modalDraft.confirmacao || carroAntes !== !!_modalDraft.carroLiberado) {
        /* Hora e duração também zeram a confirmação e o carro (setField), e a
           tela seguia mostrando "Confirmado". Repinta e devolve o foco ao campo. */
        const campo = el.dataset.f;
        saveDraft(); reRenderModalKeepOpen();
        const de = root.querySelector('[data-f="' + campo + '"]') || document.querySelector('#modal-os [data-f="' + campo + '"]');
        if (de) try { de.focus(); } catch {}
      }
    };
  });

  // Tocar no rótulo foca o campo correspondente (aumenta a área de toque no
  // celular). Vale para os <label> simples dentro de .field (sem for/control).
  $$('.field > label', root).forEach(lb => {
    if (lb.querySelector('input,select,textarea')) return; // label que já envolve o controle
    lb.style.cursor = 'pointer';
    lb.onclick = () => {
      const ctrl = lb.parentElement && lb.parentElement.querySelector('input,select,textarea');
      if (ctrl) ctrl.focus();
    };
  });

  // Checkboxes. Quando o checkbox tem data-conf-por, quem marca é o usuário
  // logado (registra o nome no campo correspondente) — sem seleção manual.
  $$('[data-f-check],[data-conf-por]', root).forEach(el => {
    el.onchange = () => {
      if (ro) { el.checked = !el.checked; return; } // somente-leitura/finalizada não grava
      /* MARCAR O RETRABALHO PELA GESTÃO EXIGE A ORIGEM (D-010): a caixa abre a
         escolha da etapa de origem; Voltar deixa desmarcado. O servidor também
         recusa a marca da gestão sem origem (guardarOrigemRetrabalho). */
      if (el.dataset.fCheck === 'retrabalho' && el.checked && !_modalDraft.retrabalho && podeOrigemRetrabalho()) {
        el.checked = false;
        abrirOrigemRetrabalho(_modalDraft, gravarNaFichaF17, { marcar: true });
        return;
      }
      if (el.dataset.fCheck) setField(el.dataset.fCheck, el.checked);
      if (el.dataset.confPor) setField(el.dataset.confPor, el.checked ? STATE.user.nome : '');
      if (el.dataset.fCheck === 'retrabalho') {
        const box = $('[data-retrabalho-fields]', root);
        if (box) box.style.display = el.checked ? '' : 'none';
        if (!el.checked) {
          // Desmarcou: limpa os campos do retrabalho (senão o PDF/ficha sai
          // com "Problema/Causa" fantasmas de uma marcação desfeita). A origem
          // sai junto: a marca nova pede a origem de novo (D-010).
          ['problema', 'causa', 'resolvidoPor', 'dataResolvido', 'etapaOrigem'].forEach(f => setField(f, ''));
          delete _modalDraft.etapaOrigemMotivo;
          if (box) $$('input,select,textarea', box).forEach(i => { i.value = ''; });
        } else toast('Retrabalho marcado. A gestão do PCP define a etapa de origem; até lá ele fica com a origem a definir.', 'success');
        saveDraft();
        /* Marcou: a ficha repinta, e a origem "a definir" e o efeito aparecem
           na hora (revisão da onda a3, B3: o campo ficava vazio até a próxima
           pintura). Desmarcou: a caixa some e basta o checklist. */
        if (el.checked) reRenderModalKeepOpen(); else pintarPendenciasFicha();
        return;
      }
      if (el.dataset.confPor) { saveDraft(); reRenderModalKeepOpen(); }
    };
  });

  // A origem do retrabalho (D-010): a gestão define ou troca pelo diálogo (marcar e trocar pedem a origem e o motivo).
  $$('[data-origem-ficha]', root).forEach(b => { b.onclick = () => abrirOrigemRetrabalho(_modalDraft, gravarNaFichaF17); });

  // Itens — edição inline (salva no blur OU debounced para não perder edição
  // se o usuário fechar o modal sem trocar de campo).
  $$('[data-item]', root).forEach(el => {
    el.oninput = () => {
      const [idx, key] = el.dataset.item.split('.');
      const it = itemDoDraft(_modalDraft.itens, idx, el.dataset.iuid);
      if (!it) return;
      /* A QUANTIDADE NÃO DESCE ABAIXO DO QUE JÁ FOI ENTREGUE (E4): o saldo
         ficaria negativo. Enquanto o número digitado estiver abaixo, a O.S.
         fica com a quantidade de antes (nada vai para o servidor pela metade:
         apagar o "10" para digitar "12" passa por "1"); ao sair do campo, ele
         volta ao que vale. Para baixar de verdade, desfaz-se a marca a mais. */
      if (key === 'qtde' && temMotorEntrega()) {
        const minimo = entregueSemTeto(it);
        if (minimo > 0 && ENTREGA_ITEM.qtdeNum({ ...it, qtde: el.value }) < minimo) {
          el.setAttribute('aria-invalid', 'true');
          el.dataset.qtdeMinima = String(minimo);
          return;
        }
        el.removeAttribute('aria-invalid');
        delete el.dataset.qtdeMinima;
      }
      it[key] = el.value;
      if (key === 'qtde' || key === 'valorUnit') {
        /* O valor unitário vem com ponto decimal do PDF e da máscara (F24,
           '1234.56'): o parseBRNumber leria 123456. valorBR lê os dois jeitos. */
        it.subtotal = subtotalDoItem(it);
      }
      markDirty();
      _debouncedSaveDraft();
    };
    el.onblur = () => {
      if (el.dataset.qtdeMinima) {
        const [idx] = el.dataset.item.split('.');
        const it = itemDoDraft(_modalDraft.itens, idx, el.dataset.iuid);
        toast(`A quantidade não fica abaixo do que já foi entregue (${el.dataset.qtdeMinima}). Para baixar, ${podeMarcarEntrega('desfeito') ? 'desfaça antes a marca a mais' : marcasSoLeituraFicha() ? (gestaoDaFicha() ? `confira a entrega em ${ONDE_CONFERIR_FICHA}` : `fale com a gestão do PCP, que confere em ${ONDE_CONFERIR_FICHA}`) : 'fale com o PCP'}.`, 'error');
        el.value = it ? String(it.qtde == null ? '' : it.qtde) : el.value;
        el.removeAttribute('aria-invalid');
        delete el.dataset.qtdeMinima;
      }
      if (_modalDirty) saveDraft();
    };
  });
  // Verificação do item: ✓ verificado / ✗ reprovado (com motivo).
  $$('[data-item-verif]', root).forEach(el => {
    el.onclick = () => {
      if (ro) return;
      const [idx, kind] = el.dataset.itemVerif.split('.');
      const it = itemDoDraft(_modalDraft.itens, idx, el.dataset.iuid);
      if (!it) return;
      if (kind === 'ok') {
        it.pronto = !it.pronto;
        if (it.pronto) { it.reprovado = false; it.motivoReprovado = ''; }
      } else {
        it.reprovado = !it.reprovado;
        if (it.reprovado) it.pronto = false;
        else it.motivoReprovado = '';
      }
      saveDraft(); reRenderModalKeepOpen();
    };
  });
  $$('[data-item-del]', root).forEach(el => {
    el.onclick = () => {
      if (ro) return;
      const it = itemDoDraft(_modalDraft.itens, el.dataset.itemDel, el.dataset.iuid);
      if (!it) return;
      // Item com marca de entrega não sai (o servidor o devolveria à lista, E3).
      juntarMarcasDoStore(_modalDraft);
      if (temMarcaEntrega(it)) { toast(`O ${rotuloItemEntrega(it)} tem marca de entrega e não sai da lista. ${marcasSoLeituraFicha() ? `O saldo que falta se confere em ${ONDE_CONFERIR_FICHA}, pela gestão.` : 'Para tirar o saldo que falta, a gestão usa Cancelar item.'}`, 'error'); reRenderModalKeepOpen(); return; }
      if (itensConferidosDaFicha(_modalDraft).has(_modalDraft.itens.indexOf(it))) { toast('Este item está numa entrega conferida e não sai da lista: revise ou anule antes a entrega conferida, em "Conferir itens e equipe".', ''); reRenderModalKeepOpen(); return; }
      if (!confirm(`Remover o item "${it.descricao || it.item || ''}"?`)) return;
      const pos = _modalDraft.itens.indexOf(it);
      if (pos >= 0) _modalDraft.itens.splice(pos, 1);
      saveDraft(); reRenderModalKeepOpen();
    };
  });
  // Entrega por item (E4): Entregar tudo, parte, Retirado, Problema, Cancelar item, Desfazer.
  ligarEntregasDaFicha(root, ro);
  // Marcação de escolha única (Acesso / Fixação).
  $$('[data-mark]', root).forEach(grp => {
    const field = grp.dataset.mark;
    $$('[data-mark-val]', grp).forEach(b => {
      b.onclick = () => {
        if (ro) return;
        const val = b.dataset.markVal;
        setField(field, _modalDraft[field] === val ? '' : val);
        saveDraft(); reRenderModalKeepOpen();
      };
    });
  });
  const addItem = $('#btn-add-item');
  if (addItem) addItem.onclick = () => {
    _modalDraft.itens.push(novoItemManual(_modalDraft.itens));
    // Não persiste ainda: o item vazio contaria no checklist. O onblur da
    // descrição salva quando o usuário digitar algo.
    markDirty();
    reRenderModalKeepOpen();
  };
  const impItens = $('#btn-import-itens');
  if (impItens) impItens.onclick = () => importarItensPDF(_modalDraft);
  // O aviso do ERP no bloco Itens (revisão da E7): o link fecha a ficha e abre a lista de Entregas.
  document.querySelectorAll('#modal-overlay [data-erp-saldo-lista]').forEach(b => {
    b.onclick = () => { closeModal(); if (typeof abrirListaErpSaldo === 'function') abrirListaErpSaldo(); };
  });

  // Pop-up de múltipla escolha
  $$('[data-picker-open]', root).forEach(btn => {
    btn.onclick = () => abrirPicker(btn.dataset.pickerOpen);
  });
  $$('[data-chip-field]', root).forEach(btn => {
    btn.onclick = () => {
      const f = btn.dataset.chipField;
      const idx = +btn.dataset.chipIdx;
      const arr = Array.isArray(_modalDraft[f]) ? _modalDraft[f] : [];
      if (Number.isInteger(idx) && idx >= 0 && idx < arr.length) arr.splice(idx, 1);
      _modalDraft[f] = arr;
      saveDraft(); reRenderModalKeepOpen();
    };
  });

  // Liberar para instalação (FLAG)
  const libBtn = $('#btn-liberar');
  if (libBtn) libBtn.onclick = () => {
    const antes = fotoCampos(_modalDraft, CAMPOS_DESFAZER.liberar);
    _modalDraft.liberadoPCP = true;
    _modalDraft.aptoPor = STATE.user.nome;
    _modalDraft.aptoEm = nowISO();
    saveDraft(); reRenderModalKeepOpen();
    desfazerLiberacao(antes, true);
  };
  const cancelLib = $('#btn-cancelar-liberar');
  /* O "Cancelar" fica colado ao status no tablet: desfazer a liberação
     PERGUNTA antes (revisão da F24, B5: liberar de novo depois recomeça a
     contagem de espera). O aviso com Desfazer fica como segunda proteção. */
  if (cancelLib) cancelLib.onclick = () => {
    if (!confirm(`Cancelar a liberação do PCP da ${numeroOSF24(_modalDraft)}?\n\nSe liberar de novo depois, a contagem de dias de espera recomeça. Para voltar como estava, use o Desfazer do aviso.`)) return;
    const antes = fotoCampos(_modalDraft, CAMPOS_DESFAZER.liberar);
    _modalDraft.liberadoPCP = false; _modalDraft.aptoPor = ''; _modalDraft.aptoEm = '';
    saveDraft(); reRenderModalKeepOpen();
    desfazerLiberacao(antes, false);
  };

  ligarPrazoRetorno(root, ro);

  // Confirmei agora
  const confBtn = $('#btn-confirmei');
  if (confBtn) confBtn.onclick = () => {
    const antes = fotoCampos(_modalDraft, CAMPOS_DESFAZER.confirmar);
    _modalDraft.confirmacao = 'Confirmado';
    _modalDraft.confPor = STATE.user.nome;
    _modalDraft.confEm = nowISO();
    const d = new Date();
    _modalDraft.confHora = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    saveDraft(); reRenderModalKeepOpen();
    desfazerConfirmacao(antes);
  };

  // TRAVA 1 — Liberar carro / saída
  const carroBtn = $('#btn-liberar-carro');
  if (carroBtn) carroBtn.onclick = () => {
    // Diz a condição que falhou: de manhã, numa O.S. confirmada ontem, o botão
    // parecia disponível e a recusa citava as três de uma vez.
    const semCarro = !_modalDraft.liberadoPCP ? 'Falta liberar do PCP.'
      : !OPERACAO.agendaCompleta(_modalDraft) ? 'Falta completar a programação (data, período e equipe).'
      : !OPERACAO.confirmadaHoje(_modalDraft) ? 'Confirme o cliente hoje' + (_modalDraft.confEm ? ' (a confirmação é de ' + fmtDataBR(_modalDraft.confEm) + ').' : '.')
      : '';
    if (semCarro) { toast(semCarro, 'error'); return; }
    const antes = fotoCampos(_modalDraft, CAMPOS_DESFAZER.carro);
    _modalDraft.carroLiberado = true;
    _modalDraft.carroLiberadoPor = STATE.user.nome;
    _modalDraft.carroLiberadoEm = nowISO();
    saveDraft(); reRenderModalKeepOpen();
    desfazerCarro(antes, true);
  };
  const cancelCarro = $('#btn-cancelar-carro');
  /* Cancelar o carro PERGUNTA antes (revisão da F24, A2): liberar de novo
     obriga a confirmar o cliente hoje, e o serviço de vários dias perdia a
     confirmação de ontem num toque. A pergunta diz a consequência. O aviso
     com Desfazer fica como segunda proteção, só quando a volta passaria nas
     duas réguas (podeVoltarCarro: a da tela e a do servidor). */
  if (cancelCarro) cancelCarro.onclick = () => {
    const d = _modalDraft, n = numeroOSF24(d), c = carroOuSaidaF24(d);
    const volta = podeVoltarCarro(d), hoje = OPERACAO.confirmadaHoje(d);
    // O que custa liberar de novo, dito na pergunta e no aviso: confirmar o cliente hoje, ou só tocar em Liberar (com a hora de agora).
    const religar = hoje ? `Para liberar de novo, toque em Liberar: ${c.o} volta liberad${c.a} com a hora de agora.`
      : `Para liberar de novo será preciso confirmar o cliente hoje${d.confEm ? ' (a confirmação é de ' + fmtDataBR(d.confEm) + ')' : ''}.`;
    const depois = volta ? 'Dá para desfazer no aviso que aparece em seguida.' : religar;
    if (!confirm(`Cancelar ${c.o} liberad${c.a} da ${n}?\n\n${depois}`)) return;
    const antes = fotoCampos(d, CAMPOS_DESFAZER.carro);
    d.carroLiberado = false; d.carroLiberadoPor = ''; d.carroLiberadoEm = '';
    saveDraft(); reRenderModalKeepOpen();
    if (volta) desfazerCarro(antes, false);
    else toast(`Liberação ${c.de} da ${n} cancelada. ${religar}`, 'success');
  };

  // TRAVA 2 — Finalizar (com a pergunta do saldo da entrega por item, E4)
  const finBtn = $('#btn-finalizar');
  if (finBtn) finBtn.onclick = () => finalizarDaFicha(false);

  // Seletor de tipo (Interno / Externo)
  $$('[data-set-tipo]', root).forEach(btn => {
    btn.onclick = () => {
      const novo = btn.dataset.setTipo === 'interno' ? 'interno' : 'externo';
      if (osTipo(_modalDraft) === novo) return;
      /* Virar "Cliente retira" tira a O.S. da programação e troca o endereço
         por "Retirada na fábrica" no celular da equipe. Com instalação já
         marcada, um toque sem querer mandava a equipe não ir: pergunta antes. */
      const d = _modalDraft;
      if (novo === 'interno' && ((d.instalacao && d.instalacao.data) || (d.equipe || []).length || d.horaSaida) &&
          !confirm('Esta O.S. tem instalação ' + ((d.instalacao && d.instalacao.data) ? 'em ' + fmtInstalacao(d.instalacao) : 'com equipe escolhida') +
            '. Virar "Cliente retira" tira ela da programação e do celular da equipe.\n\nContinuar?')) return;
      const antes = d.tipo;
      _modalDraft.tipo = novo;
      saveDraft(); reRenderModalKeepOpen();
      toastDesfazer(novo === 'interno' ? 'Virou "Cliente retira"' : 'Virou instalação externa', () => {
        if (!_modalDraft || _modalDraft.id !== d.id) { const o = STORE.getOS(d.id); if (!o) return; o.tipo = antes; STORE.saveOS(o); renderActiveTab(); return; }
        _modalDraft.tipo = antes; saveDraft(); reRenderModalKeepOpen();
      });
    };
  });

  // Finalizar pedido interno (vai direto para "Finalizado")
  const finInterno = $('#btn-finalizar-interno');
  if (finInterno) finInterno.onclick = () => finalizarDaFicha(true);
  // Reabrir O.S finalizada (interno e externo): limpa a finalização e deixa o
  // status voltar sozinho para a etapa anterior (calcStatus recalcula).
  const reabrirOS = $('#btn-reabrir-os');
  if (reabrirOS) reabrirOS.onclick = () => {
    if (!confirm('Reabrir esta O.S? Ela volta para o status anterior e fica editável novamente.')) return;
    _modalDraft.finalizadaEm = ''; _modalDraft.finalizadoPor = '';
    // Reaberta = ativa: sai do arquivo também (senão fica presa em Arquivados
    // sem botão de saída — desarquivar exige finalizadaEm).
    _modalDraft.arquivadaEm = '';
    if (_modalDraft.checkout) { _modalDraft.checkout.situacao = ''; _modalDraft.checkout.confirmado = false; }
    // A justificativa automática da baixa do ERP vale para aquele encerramento.
    // Deixada, ela dispensava calada a foto e o retorno na próxima finalização,
    // agora por uma pessoa, e a O.S. contava como concluída sem prova.
    if (/^Encerrada no ERP/.test(String(_modalDraft.justificativaConclusao || ''))) _modalDraft.justificativaConclusao = '';
    saveDraft(); reRenderModalKeepOpen();
    toast('O.S reaberta', 'success');
  };

  // Persiste o draft após um upload de foto. O upload é lento (4G): se o
  // usuário fechou o modal no meio, NÃO gravamos o draft inteiro capturado
  // (atropelaria edições feitas depois de fechar/reabrir) — reaplicamos só os
  // campos que o upload alterou por cima da versão mais atual da O.S.
  const persistirAposFoto = (draft, campos) => {
    if (_modalDraft === draft) { saveDraft(); reRenderModalKeepOpen(); return; }
    const base = (_modalDraft && _modalDraft.id === draft.id) ? _modalDraft : (STORE.getOS(draft.id) || draft);
    (campos || []).forEach(c => { base[c] = draft[c]; });
    base.atualizadoEm = nowISO(); base.atualizadoPor = STATE.user.nome;
    STORE.saveOS(base);
    if (_modalDraft === base) reRenderModalKeepOpen(); // mesma O.S reaberta: mostra as fotos novas
  };

  // Fotos single (layout, embarque)
  $$('[data-foto-input]', root).forEach(inp => {
    inp.onchange = async () => {
      const draft = _modalDraft;
      const field = inp.dataset.fotoInput;
      const file = inp.files[0];
      if (!file || !draft) return;
      toast('Enviando foto…');
      const fileId = await STORE.pushPhoto(file, draft.id);
      if (!fileId) return;
      // A foto trocada de O.S. finalizada fica guardada: é da O.S. que já saiu (A2).
      if (draft[field] && !draft.finalizadaEm) STORE.delFotoSync(draft[field]);
      draft[field] = fileId;
      persistirAposFoto(draft, [field]);
    };
  });

  // Fotos de antes (check-in, múltiplas): a câmera e a galeria (F24) fazem o mesmo.
  $$('[data-foto-checkin-input]', root).forEach(ckInput => { ckInput.onchange = async () => {
    const draft = _modalDraft;
    const files = Array.from(ckInput.files || []);
    if (!files.length || !draft) return;
    if (!draft.fotosCheckinIds) draft.fotosCheckinIds = [];
    toast(`Enviando ${files.length} foto(s)…`);
    for (const f of files) {
      const fileId = await STORE.pushPhoto(f, draft.id);
      if (fileId) draft.fotosCheckinIds.push(fileId);
    }
    persistirAposFoto(draft, ['fotosCheckinIds']);
    toast('Fotos anexadas. Confirme a data e hora real em “Horários das fotos”; a saída não foi preenchida.', 'success');
  }; });
  $$('[data-foto-rm]', root).forEach(btn => {
    btn.onclick = () => {
      const fid = btn.dataset.fotoRm;
      // O × fica no canto da miniatura, que agora abre a foto grande: um toque
      // torto apagava a foto da rua do servidor, sem volta. Pergunta antes.
      // O.S. finalizada: só a gestão, com motivo (motivoParaApagarFoto).
      const pedido = motivoParaApagarFoto(_modalDraft, STATE.user && STATE.user.papel, { confirmar: t => confirm(t), perguntar: t => prompt(t), avisar: t => toast(t, 'error') }, fid);
      if (!pedido.apagar) return;
      STORE.delFotoSync(fid, pedido.motivo);
      _modalDraft.fotosCheckinIds = (_modalDraft.fotosCheckinIds || []).filter(x => x !== fid);
      // Anotada: o envio velho do celular da equipe soma as listas e traria a foto de volta.
      _modalDraft.fotosTiradas = [...new Set([...(_modalDraft.fotosTiradas || []), fid])].slice(-100);
      saveDraft(); reRenderModalKeepOpen();
    };
  });

  // Fotos de depois (retorno, múltiplas): a foto carimba a hora de retorno. Câmera e galeria (F24).
  $$('[data-foto-retorno-input]', root).forEach(retInput => { retInput.onchange = async () => {
    const draft = _modalDraft;
    const files = Array.from(retInput.files || []);
    if (!files.length || !draft) return;
    if (!draft.fotosRetornoIds) draft.fotosRetornoIds = [];
    toast(`Enviando ${files.length} foto(s)…`);
    for (const f of files) {
      const fileId = await STORE.pushPhoto(f, draft.id);
      if (fileId) draft.fotosRetornoIds.push(fileId);
    }
    persistirAposFoto(draft, ['fotosRetornoIds']);
    toast('Fotos anexadas. Confirme a data e hora real em “Horários das fotos”; o retorno não foi preenchido.', 'success');
  }; });
  $$('[data-foto-rm-retorno]', root).forEach(btn => {
    btn.onclick = () => {
      const fid = btn.dataset.fotoRmRetorno;
      const pedido = motivoParaApagarFoto(_modalDraft, STATE.user && STATE.user.papel, { confirmar: t => confirm(t), perguntar: t => prompt(t), avisar: t => toast(t, 'error') }, fid);
      if (!pedido.apagar) return;
      STORE.delFotoSync(fid, pedido.motivo);
      _modalDraft.fotosRetornoIds = (_modalDraft.fotosRetornoIds || []).filter(x => x !== fid);
      _modalDraft.fotosTiradas = [...new Set([...(_modalDraft.fotosTiradas || []), fid])].slice(-100);
      saveDraft(); reRenderModalKeepOpen();
    };
  });

  // Entradas rápidas (F24): máscara R$ dos itens, cliente tolerante e a animação da troca de etapa.
  ligarEntradasRapidasDaFicha(root, ro);
  // Carrega imagens (lazy do IndexedDB/servidor)
  carregarFotos(root);
}

/* MINIATURA QUE ABRE GRANDE. A gestão decide "Instalação OK", o retrabalho e
   a volta do carro olhando a foto do instalador; 80 px no tablet não mostra
   sujeira no banco nem o acabamento da lona. Foto que não chegou (offline, ou
   ainda na fila do celular) diz isso em vez de virar um quadrado vazio.
   <dialog> porque a volta do carro também é um <dialog>: só a camada de cima
   passa por cima dele. */
function carregarFotos(root) {
  $$('[data-foto-img]', root).forEach(async img => {
    const b64 = await STORE.pullPhoto(img.dataset.fotoImg);
    if (b64) img.src = b64;
    else { img.alt = 'Foto ainda não chegou do celular'; img.title = img.alt; }
  });
  $$('img.foto-thumb[data-foto-img]', root).forEach(img => {
    img.onclick = () => { if (img.src) abrirFotoGrande(img.src, img.alt); };
  });
}
function abrirFotoGrande(src, legenda) {
  const dl = document.createElement('dialog');
  dl.style.cssText = 'padding:12px;border:0;border-radius:12px;max-width:100vw;max-height:100vh;background:var(--surface)';
  const img = document.createElement('img');
  img.src = src; img.alt = legenda || 'foto';
  img.style.cssText = 'display:block;max-width:calc(100vw - 48px);max-height:calc(100vh - 110px);object-fit:contain';
  const bt = document.createElement('button');
  bt.type = 'button'; bt.className = 'btn-primary'; bt.textContent = 'Fechar';
  bt.style.cssText = 'min-height:44px;width:100%;margin-top:10px';
  bt.onclick = () => dl.close();
  dl.onclick = e => { if (e.target === dl) dl.close(); };
  dl.onclose = () => dl.remove();
  dl.append(img, bt);
  document.body.appendChild(dl);
  if (dl.showModal) dl.showModal(); else dl.setAttribute('open', '');
}

// Geolocalização automática no check‑in (espelho de gestão). Registra só uma vez.
function capturarLocalCheckin() {
  if (!_modalDraft || _modalDraft.checkinGPS || !navigator.geolocation) return;
  const draft = _modalDraft; // o GPS pode demorar (timeout 8s) e o modal mudar
  navigator.geolocation.getCurrentPosition(
    pos => {
      // Só grava se o modal ainda é da MESMA O.S (senão as coordenadas iriam
      // parar na O.S errada) e se ninguém registrou o GPS nesse meio-tempo.
      if (_modalDraft !== draft || draft.checkinGPS) return;
      _modalDraft.checkinGPS = {
        lat: +pos.coords.latitude.toFixed(6),
        lng: +pos.coords.longitude.toFixed(6),
        precisao: Math.round(pos.coords.accuracy || 0),
        ts: nowISO()
      };
      saveDraft();
      toast('📍 Localização da saída registrada', 'success');
    },
    () => {},
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
  );
}

function reRenderModalKeepOpen() {
  /* Preserva os blocos abertos PELA CHAVE (data-bloco), não pela posição
     (F01, 29/09/2026): um bloco que aparece ou some no meio (a alocação que
     vem antes da agenda) fazia o índice abrir o bloco vizinho. Bloco novo,
     que não existia antes do render, fica como o render o desenhou. */
  const abertos = new Map($$('#modal-os .card-fs').filter(d => d.dataset && d.dataset.bloco).map(d => [d.dataset.bloco, d.open]));
  renderModal();
  $$('#modal-os .card-fs').forEach(d => {
    const k = d.dataset && d.dataset.bloco;
    if (k && abertos.has(k)) d.open = abertos.get(k);
  });
}

/* ── PERGUNTA OBRIGATÓRIA: "Este serviço gerou retrabalho?" ──────────────────
   Regra da casa (14/09/2026): em todo serviço de INSTALAÇÃO, sempre, sem
   exceção. Não é checkbox que se ignora: é um diálogo que só fecha com
   resposta. Sim → cadastro com taxonomia fixa (etapa de origem, causa raiz),
   porque o objetivo é uma base para achar causa recorrente -- texto livre não
   agrupa. A resposta fica carimbada (quem, quando) mesmo quando é "não". */
// As etapas de origem são as da régua das perdas (regras.js, carregado antes); a lista fica de reserva para o cache misto.
const ETAPAS_ORIGEM = (typeof REGRAS !== 'undefined' && REGRAS && Array.isArray(REGRAS.ETAPAS_ORIGEM) && REGRAS.ETAPAS_ORIGEM) || ['Medição', 'Arte', 'Produção', 'Instalação'];
const CAUSAS_RAIZ = ['Erro humano', 'Material', 'Comunicação', 'Especificação', 'Outro'];
// A origem do retrabalho é uma das quatro etapas (regras.js); sem o regras.js novo, não se sabe e não se cobra.
const origemDefinidaFicha = os => !(typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.origemRetrabalho === 'function') || !!REGRAS.origemRetrabalho(String((os && os.etapaOrigem) || ''));
// Só a gestão (admin e pcp) define e troca a origem (D-010: ela decide dinheiro), nunca o crachá sem senha.
const podeOrigemRetrabalho = () => ['admin', 'pcp'].includes(String((STATE.user || {}).papel || '')) && !(typeof crachaEhToque === 'function' && crachaEhToque());
/* A ETAPA DE ORIGEM DO RETRABALHO (D-010, decisão do dono de 11/10/2026:
   "retrabalho marcado já tira os pontos e a comissão", "mas é retrabalho de
   instalação"). A origem decide dinheiro: o retrabalho de Instalação tira os
   pontos e a comissão da O.S.; o de Medição, Arte ou Produção não tira nada da
   instalação; sem a origem, fica a definir e a comissão da O.S. fica pendente.
   Só a gestão (admin e pcp) define e troca. Trocar a origem gravada pede o
   motivo (15 letras ou mais), que vai no pedido etapaOrigemMotivo: o servidor
   carimba quem e quando e registra no diário (guardarOrigemRetrabalho), e o
   pedido nunca fica gravado na O.S. `marcar`: a gestão está marcando o
   retrabalho agora, e marcar exige a origem. O diálogo vale na ficha aberta
   (gravarNaFichaF17) e no Status da entrega da O.S. finalizada. */
const ORIGEM_MOTIVO_MIN_TELA = 15;
function abrirOrigemRetrabalho(os, gravar, { marcar = false } = {}) {
  if (!os || !podeOrigemRetrabalho()) { toast('Só a gestão do PCP (admin ou pcp) define a origem do retrabalho.', 'error'); return; }
  const R = typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.origemRetrabalho === 'function' ? REGRAS : null;
  if (!R) { toast('As regras do programa não carregaram nesta aba. Atualize a página.', 'error'); return; }
  const atual = os.retrabalho && !marcar ? R.origemRetrabalho(String(os.etapaOrigem || '')) : '';
  /* A ÚLTIMA ORIGEM DO HISTÓRICO (revisão da onda a3): marcar de novo depois de
     desmarcar, ou definir a que ficou a definir, com outra origem é troca e pede
     o motivo, como no servidor (guardarOrigemRetrabalho). */
  const ultima = !atual && typeof R.ultimaOrigemDoLog === 'function' ? R.ultimaOrigemDoLog(os.etapaOrigemLog) : '';
  const ref = atual || ultima;
  const velho = document.getElementById('origem-box'); if (velho) velho.remove();
  const box = document.createElement('div');
  box.id = 'origem-box';
  box.className = 'wpp-picker-overlay';
  const opcoes = R.ETAPAS_ORIGEM.map(e => `<label class="origem-opcao"><input type="radio" name="etapa" value="${esc(e)}" ${e === atual ? 'checked' : ''}> <strong>${esc(e)}</strong> <small>${esc(fraseComPonto(R.textoDoEfeito('retrabalho', e)))}</small></label>`).join('');
  const titulo = marcar ? 'Marcar retrabalho' : atual ? 'Trocar a origem do retrabalho' : 'Definir a origem do retrabalho';
  box.innerHTML = `
    <div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-labelledby="origem-tit">
      <div class="wpp-picker-head"><strong id="origem-tit">${esc(titulo)} · O.S ${esc(os.numero || '')}</strong><button type="button" class="modal-close" data-origem-fechar aria-label="Fechar">×</button></div>
      <form class="wpp-picker-body ent-form" novalidate>
        <p class="text-muted ent-texto">${esc(atual ? `Origem gravada: ${atual}. Trocar pede o motivo, que fica registrado com o seu nome.` : ultima ? `A última origem desta O.S. foi ${ultima}. Escolher outra é uma troca: pede o motivo, que fica registrado com o seu nome.` : 'Escolha a etapa em que o problema nasceu. A origem decide o efeito do retrabalho nos pontos e na comissão.')}</p>
        <fieldset class="origem-opcoes"><legend>Etapa de origem <span class="req">*</span></legend>${opcoes}</fieldset>
        ${atual ? '<div class="field"><label>Motivo da troca (15 letras ou mais) <span class="req">*</span><textarea name="motivo" rows="3" maxlength="300"></textarea></label></div>'
          : ultima ? `<div class="field"><label>Motivo da troca, se a origem não for ${esc(ultima)} (15 letras ou mais)<textarea name="motivo" rows="3" maxlength="300"></textarea></label></div>` : ''}
        <p class="ent-erro" role="alert" hidden></p>
        <div class="wpp-acoes"><button type="submit" class="btn-primary">${marcar ? 'Marcar retrabalho' : 'Gravar a origem'}</button><button type="button" class="btn-ghost" data-origem-fechar>Voltar</button></div>
      </form>
    </div>`;
  document.body.appendChild(box);
  const form = box.querySelector('form'), erro = box.querySelector('.ent-erro');
  const fechar = () => box.remove();
  box.querySelectorAll('[data-origem-fechar]').forEach(b => { b.onclick = fechar; });
  form.onsubmit = ev => {
    ev.preventDefault();
    const marcada = form.querySelector('input[name="etapa"]:checked');
    const etapa = R.origemRetrabalho(marcada ? marcada.value : '');
    const campo = form.querySelector('[name="motivo"]'), motivo = String((campo && campo.value) || '').trim();
    const mostrar = t => { erro.textContent = t; erro.hidden = false; };
    if (!etapa) return mostrar('Escolha a etapa de origem.');
    if (!marcar && etapa === atual) return fechar();
    const troca = !!ref && etapa !== ref;
    if (troca && OPERACAO.letrasMotivoSt(motivo) < ORIGEM_MOTIVO_MIN_TELA) return mostrar('Escreva o motivo da troca, com 15 letras ou mais.');
    const msg = gravar(alvo => {
      if (marcar) alvo.retrabalho = true;
      alvo.etapaOrigem = etapa;
      if (troca) alvo.etapaOrigemMotivo = motivo; else delete alvo.etapaOrigemMotivo;
      return '';
    }, marcar ? 'Retrabalho marcado, com a origem.' : troca ? 'Origem do retrabalho trocada. O motivo fica no histórico.' : 'Origem do retrabalho gravada.');
    if (msg) return mostrar(msg);
    fechar();
  };
  const primeiro = form.querySelector('input[name="etapa"]');
  if (primeiro) try { primeiro.focus(); } catch {}
}
// A origem na Jornada (Embarque e Execução): só leitura, com o efeito, e o botão da gestão.
function origemNaJornadaHTML(os) {
  const R = typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.origemRetrabalho === 'function' ? REGRAS : null;
  const etapa = R ? R.origemRetrabalho(String(os.etapaOrigem || '')) : String(os.etapaOrigem || '');
  const efeito = R && os.retrabalho ? `<small class="bloco">${esc(fraseComPonto(textoDoEfeitoFicha('retrabalho', etapa)))}</small>` : '';
  const botao = !os.retrabalho ? '' : podeOrigemRetrabalho() ? `<button type="button" class="btn-ghost btn-sm" data-origem-ficha>${etapa ? 'Trocar a origem' : 'Definir a origem'}</button>`
    : '<small class="bloco">A gestão do PCP define a origem.</small>';
  return `<div class="origem-ficha"><span class="origem-ficha-valor">${esc(etapa || (os.retrabalho ? 'a definir' : ''))}</span>${botao}${efeito}</div>`;
}
/* `volta`: quem chama pode trocar o "Voltar" (rótulo e o que fazer). O Lançar
   entrega volta ao próprio formulário, com a data, a equipe e a conferência
   que já estavam marcadas. */
// A origem já gravada numa O.S. marcada: trocar pede motivo.
const origemGravadaPergunta = os => (os && os.retrabalho && typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.origemRetrabalho === 'function' ? REGRAS.origemRetrabalho(String(os.etapaOrigem || '')) : '');
// A de referência: a gravada; sem ela (desmarcada, ou a definir), a última do histórico (etapaOrigemLog). Escolher outra é troca e pede motivo.
const origemReferenciaPergunta = os => origemGravadaPergunta(os) || (os && typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.ultimaOrigemDoLog === 'function' ? REGRAS.ultimaOrigemDoLog(os.etapaOrigemLog) : '');
// O campo da origem na pergunta: obrigatório para a gestão, com o efeito da etapa escolhida; para os outros, só o aviso.
function origemNaPerguntaHTML(os, opt) {
  if (!podeOrigemRetrabalho()) return '<div class="field"><label>Etapa de origem</label><p class="text-muted" style="font-size:.78rem">A gestão do PCP define a etapa de origem. Até lá o retrabalho fica com a origem a definir.</p></div>';
  return `<div class="field"><label>Etapa de origem <span class="req">*</span></label><select name="etapaOrigem" required><option value="">Escolher</option>${opt(ETAPAS_ORIGEM, os.etapaOrigem)}</select><small class="bloco" data-retrab-efeito aria-live="polite"></small></div>`;
}
function perguntarRetrabalho(os, aoResponder, volta = {}) {
  const old = $('#retrab-pergunta'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'retrab-pergunta';
  box.className = 'wpp-picker-overlay';
  const elenco = (STORE.elenco && STORE.elenco().pessoas) || [];
  const setores = [...new Set(elenco.map(p => p.setor).filter(Boolean))].sort();
  const jaSim = !!os.retrabalho;
  const opt = (lista, sel) => lista.map(v => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  box.innerHTML = `
    <div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-labelledby="retrab-tit">
      <div class="wpp-picker-head"><strong id="retrab-tit">${volta.apontar ? 'Apontar retrabalho' : '🔴 Este serviço gerou retrabalho?'}</strong></div>
      <div class="wpp-picker-body">
        <p class="text-muted" style="font-size:.8rem;margin-bottom:10px">O.S ${esc(os.numero || '—')} · ${esc(os.cliente || '')}. ${volta.apontar ? 'Informe o problema e confirme para registrar nesta O.S.' : 'A pergunta é obrigatória em toda instalação.'}</p>
        <div class="wpp-acoes" ${volta.apontar ? 'hidden' : ''}>
          <button class="btn-success" id="retrab-nao" ${jaSim || volta.apontar ? '' : 'autofocus'}>Não</button>
          <button class="btn-danger" id="retrab-sim">Sim, gerou</button>
        </div>
        <button type="button" class="btn-ghost w-100" id="retrab-voltar" style="margin-top:8px">${esc(volta.rotulo || 'Voltar sem finalizar')}</button>
        <form id="retrab-form" class="retrab-form" ${jaSim || volta.apontar ? '' : 'hidden'}>
          <div class="field"><label>Descrição do problema <span class="req">*</span> <span class="text-muted">(o que precisou ser refeito)</span></label><textarea name="problema" rows="2" required>${esc(os.problema || '')}</textarea></div>
          <div class="field-row">
            ${origemNaPerguntaHTML(os, opt)}
            <div class="field"><label>Causa raiz <span class="req">*</span></label><select name="causaRaiz" required><option value="">Escolher</option>${opt(CAUSAS_RAIZ, os.causaRaiz)}</select></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Responsável da etapa <span class="req">*</span> <span class="text-muted">(nome ou setor)</span></label><input name="responsavelEtapa" list="retrab-resp" required value="${esc(os.responsavelEtapa || '')}"><datalist id="retrab-resp">${setores.map(x => `<option value="${esc(x)}">`).join('')}${elenco.map(p => `<option value="${esc(p.nome)}">`).join('')}</datalist></div>
            <div class="field"><label>Data do retrabalho <span class="req">*</span></label><input name="dataRetrabalho" type="date" required value="${esc(os.dataRetrabalho || hojeISO())}"></div>
          </div>
          ${origemReferenciaPergunta(os) ? `<div class="field" data-retrab-motivo hidden><label>Motivo da troca da origem <span class="req">*</span> <span class="text-muted">(a origem ${esc(origemGravadaPergunta(os) ? 'gravada' : 'anterior')} é ${esc(origemReferenciaPergunta(os))}; 15 letras ou mais)</span><textarea name="etapaOrigemMotivo" rows="2" maxlength="300"></textarea></label></div>` : ''}
          <button class="btn-primary w-100" type="submit">${volta.apontar ? 'Confirmar retrabalho' : 'Registrar retrabalho e continuar'}</button>
        </form>
      </div>
    </div>`;
  (volta.container || document.body).appendChild(box);
  // Sem × e sem fechar no fundo: a regra diz "não pode ser pulado". Voltar
  // sem finalizar não pula a regra (não existe finalização sem resposta), e
  // quem tocou 🏁 por engano não é obrigado a finalizar para sair.
  // Voltar com o cadastro digitado pergunta se descarta o rascunho (revisão da F24, B4).
  $('#retrab-voltar', box).onclick = () => {
    const sair = () => { box.remove(); if (typeof volta.aoVoltar === 'function') volta.aoVoltar(); };
    if (typeof fecharDialogoComRascunho === 'function') fecharDialogoComRascunho(rasc, sair); else sair();
  };
  const carimbo = resposta => ({ em: nowISO(), por: (STATE.user && STATE.user.nome) || '', resposta });
  $('#retrab-nao', box).onclick = () => {
    /* O.S. já marcada como retrabalho (o instalador marcou no espelho): "Não"
       por hábito gravava "não gerou" ao lado do 🔴 e a base ficava
       contraditória. Pergunta; confirmado, desmarca de verdade. */
    const marcado = !!os.retrabalho || (os.checkout && os.checkout.situacao === 'Retrabalho');
    /* SÓ A GESTÃO DESMARCA (revisão da F17): para quem não é admin nem pcp, o
       "Não" numa O.S. marcada não mexe no retrabalho nem na resposta (o
       servidor também não aceitaria) e segue a finalização. */
    if (marcado && !['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''))) {
      if (!confirm('Esta O.S. está marcada como retrabalho. O retrabalho fica marcado; só o PCP desmarca. Continuar assim?')) return;
      rasc.limpar();
      box.remove(); aoResponder();
      return;
    }
    if (marcado) {
      if (!confirm('Esta O.S. está marcada como retrabalho. Responder Não desmarca o retrabalho. Continuar?')) return;
      os.retrabalho = false;
      if (os.checkout && os.checkout.situacao === 'Retrabalho') os.checkout.situacao = '';
      os.problema = ''; os.etapaOrigem = ''; os.causaRaiz = ''; os.responsavelEtapa = '';
      delete os.etapaOrigemMotivo;
    }
    os.retrabalhoPerguntado = carimbo('nao');
    rasc.limpar();
    box.remove(); aoResponder();
  };
  const form = $('#retrab-form', box);
  /* O cadastro do retrabalho fica guardado até a resposta (F24): a tela que
     fecha no meio não perde a descrição. "Não" e o envio limpam. */
  const rasc = typeof ligarRascunhoForm === 'function' ? ligarRascunhoForm(form, 'retrabalho', os.id, { aoRecuperar: () => { form.hidden = false; } }) : { limpar() {} };
  $('#retrab-sim', box).onclick = () => { form.hidden = false; form.querySelector('[name=problema]').focus(); };
  /* A ORIGEM NA PERGUNTA (D-010): o efeito de cada etapa aparece ao escolher;
     trocar a origem já gravada pede o motivo. Quem não é da gestão não grava
     a origem (o servidor também não aceita): o retrabalho fica a definir. */
  const selOrigem = form.querySelector('[name=etapaOrigem]'), efeitoOrigem = form.querySelector('[data-retrab-efeito]'), caixaMotivo = form.querySelector('[data-retrab-motivo]');
  // A origem de referência: a gravada, ou a última do histórico depois de um desmarcar (revisão da onda a3).
  const gravadaAntes = origemReferenciaPergunta(os);
  const repintarOrigem = () => {
    const e = selOrigem ? selOrigem.value : '';
    if (efeitoOrigem) efeitoOrigem.textContent = e && typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.textoDoEfeito === 'function' ? fraseComPonto(REGRAS.textoDoEfeito('retrabalho', e)) : '';
    if (caixaMotivo) caixaMotivo.hidden = !(gravadaAntes && e && e !== gravadaAntes);
  };
  if (selOrigem) { selOrigem.onchange = repintarOrigem; repintarOrigem(); }
  form.onsubmit = ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    const v = k => String(fd.get(k) || '').trim();
    const origemExigida = podeOrigemRetrabalho();
    if (!v('problema') || (origemExigida && !v('etapaOrigem')) || !v('causaRaiz') || !v('responsavelEtapa') || !v('dataRetrabalho')) { toast(origemExigida ? 'Preencha os cinco campos do retrabalho.' : 'Preencha os campos do retrabalho.', 'error'); return; }
    const troca = origemExigida && !!gravadaAntes && v('etapaOrigem') !== gravadaAntes;
    if (troca && OPERACAO.letrasMotivoSt(v('etapaOrigemMotivo')) < ORIGEM_MOTIVO_MIN_TELA) { toast('Escreva o motivo da troca da origem, com 15 letras ou mais.', 'error'); return; }
    os.retrabalho = true;
    os.problema = v('problema'); if (origemExigida) os.etapaOrigem = v('etapaOrigem'); os.causaRaiz = v('causaRaiz');
    if (troca) os.etapaOrigemMotivo = v('etapaOrigemMotivo'); else delete os.etapaOrigemMotivo;
    os.responsavelEtapa = v('responsavelEtapa'); os.dataRetrabalho = v('dataRetrabalho');
    os.retrabalhoPerguntado = carimbo('sim');
    if (typeof volta.antesDeRegistrar === 'function') {
      const erro = volta.antesDeRegistrar(os);
      if (erro) { toast(erro, 'error'); return; }
    }
    rasc.limpar();
    box.remove(); aoResponder();
  };
  if (volta.apontar) form.querySelector('[name=problema]').focus();
}

function validarFinalizacao(os) {
  const f = [];
  if (!os.liberadoPCP) f.push('PCP liberar');
  // Pedido interno só precisa de PCP liberado + ≥1 item
  if (isInterno(os)) {
    if (!(os.itens || []).length) f.push('≥1 item');
    return f;
  }
  if (os.confirmacao !== 'Confirmado') f.push('confirmação do cliente');
  // Processo 1 (Embarque · Saída): conferências e saída registrada.
  if (!os.embarqueConferidoPor) f.push('embarque conferido');
  if (!os.produtosConferidosPor) f.push('produtos conferidos');
  if (!os.ferramentasConferidas) f.push('ferramentas conferidas');
  if (!os.carroLiberado && !os.horaSaida) f.push('liberar carro / saída');
  // Processo 2 (Retorno · Execução). "Instalação OK" e "conferido por" são o
  // mesmo checkbox: uma falta só. E a foto leva o nome do campo da ficha
  // ("Fotos de retorno"), senão o PCP procurava um campo que não existe.
  if (!os.instalacaoOK || !os.conferidoPor) f.push('marcar Instalação OK');
  if (!(os.fotosCheckinIds || []).length) f.push('≥1 foto de saída');
  const excecao = ['admin','pcp'].includes(STATE.user?.papel) && String(os.justificativaConclusao || '').trim().length >= 15;
  if (!excecao && !(os.fotosRetornoIds || []).length) f.push('foto de retorno (serviço pronto)');
  if (!excecao && !os.retornoEm) f.push('data e hora do retorno');
  if (os.retrabalho && !os.problema) f.push('descrição do problema (retrabalho)');
  // Serviço de vários dias: a equipe voltou do 1º dia e marcou que volta. Não
  // é hora de finalizar, senão a entrega conta no dia errado.
  if (os.checkout && os.checkout.situacao === 'Mais um dia de trabalho') f.push('trocar a Situação para Finalizado (a equipe marcou mais um dia de trabalho)');
  return f;
}

// Marca a O.S como finalizada e atualiza o status para "Finalizado" (item 1).
// Usado pelo botão do modal e pelo botão "Finalizar Serviço" do card (item 6).
function aplicarFinalizacao(os) {
  os.finalizadaEm = nowISO();
  os.finalizadoPor = STATE.user.nome;
  os.checkout = os.checkout || {};
  if (!os.checkout.situacao) os.checkout.situacao = 'Finalizado';
  if (!os.checkout.confirmado) os.checkout.confirmado = true;
}


/* ══════════════════════════════════════════════════════════════════════════
   CARD DE O.S (reutilizável)
   ══════════════════════════════════════════════════════════════════════════ */
/* ── STATUS DA ENTREGA EM 7 ESTADOS E CANCELAMENTO (F16, 30/09/2026) ───────
   O selo vem de OPERACAO.statusEntrega, a mesma régua do servidor
   (_shared/pcp-status.mjs): Cancelado > Retrabalho > Retorno antecipado >
   Com atraso > No prazo > Em execução > Agendado, sempre com o motivo (na
   dica do selo e na ficha). NÃO é o status de agenda (calcStatus e
   OPERACAO.status continuam como estão: o Painel copia aquele). Cancelar a
   O.S. é só da gestão (admin e pcp), com motivo, pelo botão da ficha; o
   servidor guarda o pedido (carimbarCancelamento) e desfazer fica no
   histórico. Sem o operacao.js novo (cache misto), a tela segue sem o selo. */
const temStatusEntrega = () => typeof OPERACAO !== 'undefined' && typeof OPERACAO.statusEntrega === 'function';
/* O CONTEXTO DO STATUS (F17): a regra vigente no dia (a tolerância do retorno
   e as perdas) e as O.S. da mesma volta, porque o retorno antecipado é medido
   pela volta. A volta só é procurada quando a O.S. tem chegada conferida. */
const temF17 = () => temStatusEntrega() && typeof OPERACAO.voltaNaLista === 'function';
/* A REGRA DO DIA NA REPINTURA (revisão da F17): as versões são lidas uma vez
   por volta do laço de eventos e a regra de cada dia, uma vez só. A lista de
   cards pergunta pela regra de centenas de O.S. de uma vez. */
let _regrasTela = null;
function regraDoDiaTela(dia) {
  if (typeof REGRAS === 'undefined' || typeof versoesRegrasCasa !== 'function') return null;
  if (!_regrasTela) {
    let versoes = [];
    try { versoes = versoesRegrasCasa(); } catch { versoes = []; }
    const c = _regrasTela = { versoes, porDia: new Map() };
    Promise.resolve().then(() => { if (_regrasTela === c) _regrasTela = null; });
  }
  if (!_regrasTela.porDia.has(dia)) {
    let r = null;
    try { r = REGRAS.regraVigente(_regrasTela.versoes, dia); } catch { r = null; }
    _regrasTela.porDia.set(dia, r);
  }
  return _regrasTela.porDia.get(dia);
}
/* A volta vem do índice das voltas (OPERACAO.voltaNaLista): feito uma vez por
   repintura, não uma vez por card (revisão da F17: era O(N²)). */
/* A regra é a do dia do serviço (a chegada conferida, senão a entrega lançada
   ou a finalização), nunca a de hoje: a O.S. de setembro vista em outubro
   segue fora do programa (revisão da F17). A aberta, a de hoje. */
function diaDaRegraDe(os) {
  const ch = OPERACAO.chegadaConferida(os);
  if (ch) return ch.dia;
  const l = typeof OPERACAO.entregaLancadaValida === 'function' ? OPERACAO.entregaLancadaValida(os) : null;
  return OPERACAO.dia(l && l.data) || OPERACAO.dia(os.finalizadaEm) || hojeISO();
}
function contextoStatusDe(os) {
  const ctx = { regra: null, volta: null };
  if (!temF17() || !os || typeof os !== 'object') return ctx;
  const ch = OPERACAO.chegadaConferida(os);
  ctx.regra = regraDoDiaTela(diaDaRegraDe(os));
  if (ch) try { ctx.volta = OPERACAO.voltaNaLista(os, STORE.getAllOS()); } catch { ctx.volta = null; }
  return ctx;
}
function statusEntregaDe(os) {
  if (!temStatusEntrega() || !os || typeof os !== 'object') return null;
  const ctx = contextoStatusDe(os);
  try {
    const st=OPERACAO.statusEntrega(os, undefined, ctx.regra, ctx.volta);
    /* A CONFERÊNCIA PODADA (U2 da auditoria de 12/10/2026): quem não é da
       gestão recebe a O.S. sem as conferências, só com a marca de que elas
       existem. O prazo medido sem elas não é o da gestão: o selo diz
       "Conferência só para a gestão", não "No prazo". */
    // Só para quem não vê os valores (a gestão recebe a conferência inteira e ignora a marca: item 3 da revisão).
    if(os.conferenciaSoGestao===true && !(typeof podeVerValores==='function'&&podeVerValores()) && !os.conferenciasEntrega?.length && st.estado!=='cancelado')return {...st,conferenciaSoGestao:true};
    const conf=os.conferenciasEntrega?.length && typeof CONFERENCIA_ENTREGA!=='undefined'?CONFERENCIA_ENTREGA.estado(os):null;
    return conf && ['parcial','inconsistente'].includes(conf.situacao) && st.estado!=='cancelado'?{...st,conferenciaParcial:conf.resumo}:st;
  } catch { return null; }
}
const canceladaNaTela = os => temStatusEntrega() && typeof OPERACAO.cancelada === 'function' && OPERACAO.cancelada(os);
// No lugar do "Finalizar" e do "Cliente retirou" da ficha da O.S. cancelada (revisão da junção F16+E7).
const FINALIZAR_CANCELADA_HTML = '<div class="liberar-status" style="background:#e2e8f0;color:#334155">⛔ O.S. cancelada: para finalizar, desfaça o cancelamento no Status da entrega.</div>';
// "Entregue" é o neutro (revisão da F16): entregue sem medida de prazo, sem o verde do "No prazo".
const ICONE_STATUS_ENTREGA = { cancelado: '⛔', retrabalho: '🔴', retorno_antecipado: '↩', atraso: '⏰', no_prazo: '✅', entregue: '📦', execucao: '🔧', agendado: '📅' };
function seloStatusEntregaHTML(st) {
  if (!st || !st.estado) return '';
  if(st.conferenciaParcial)return `<span class="selo-entrega se-agendado" title="${esc(st.conferenciaParcial)}">Conferência parcial · prazo do registro anterior: ${esc(st.rotulo)}</span>`;
  if(st.conferenciaSoGestao)return `<span class="selo-entrega se-agendado" title="A entrega desta O.S. foi conferida item a item pela gestão do PCP. O prazo e o resultado da conferência ficam com a gestão.">Conferência só para a gestão</span>`;
  const dica = (st.aplicaveis || []).map(a => `${a.rotulo}: ${a.motivo}`).join('\n');
  // O abonado (F17) tem cor própria: não é perda.
  const abonado = st.aplicaveis && st.aplicaveis[0] && st.aplicaveis[0].abonado ? ' se-abonado' : '';
  return `<span class="selo-entrega se-${esc(st.estado)}${abonado}" title="${esc(dica)}"><span aria-hidden="true">${ICONE_STATUS_ENTREGA[st.estado] || ''}</span> ${esc(st.rotulo)}</span>`;
}
const podeCancelarOS = () => ['admin', 'pcp'].includes(String((STATE.user || {}).papel || '')) && !(typeof crachaEhToque === 'function' && crachaEhToque());
/* NA FICHA: o selo, o motivo, os outros estados que também valem, o retorno
   antecipado "sem dado" (entra com a F17) e, para a gestão, "Cancelar O.S."
   ou "Desfazer cancelamento". Vale também na O.S. finalizada (lock-allow): a
   baixa do ERP fora da carteira é justamente a que a gestão cancela. */
/* A PENDÊNCIA DECIDIDA POR COMPENSAÇÃO NA FICHA (verificação do D2): só a
   gestão (perdas.js, perdasPode), só leitura. "Paga por compensação" ou
   "Perdida por compensação", com a data; a ficha repinta quando a decisão chega. */
function compensacaoFichaHTML(os) {
  if (!os || !os.id || typeof perdasPode !== 'function' || !perdasPode() || typeof perdasCompensacaoDaOS !== 'function') return '';
  const dia = typeof diaEntrega === 'function' ? diaEntrega(os) : String(os.finalizadaEm || '').slice(0, 10);
  let c = null;
  try { c = perdasCompensacaoDaOS(os.id, dia, () => { if (_modalDraft && _modalDraft.id === os.id) pintarHostFicha('fe-status', () => statusEntregaFichaHTML(_modalDraft), ligarStatusEntregaDaFicha); }); } catch { c = null; }
  if (!c) return '';
  const quando = c.em ? ' em ' + esc(fmtDataBR(c.em)) : '', qual = c.seq != null ? ` (compensação ${esc(c.seq)})` : '';
  const texto = c.perda ? `<strong>Perdida por compensação${quando}:</strong> retrabalho de instalação${qual}.`
    : c.falha ? `<strong>Perdida por compensação${quando}:</strong> falha comprovada da instalação${qual}.`
    : `<strong>Paga por compensação${quando}</strong>${qual}, com a origem ${esc(c.etapaOrigem || 'definida')}.`;
  return `<p class="st-ent-hist st-ent-compensacao" role="note">${texto} No demonstrativo do mês ela tinha ficado com a origem a definir.</p>`;
}
function statusEntregaFichaHTML(os) {
  const st = statusEntregaDe(os);
  if (!st) return '';
  const c = st.cancelamento;
  const motivoExibido=st.conferenciaSoGestao?'a entrega foi conferida item a item pela gestão do PCP; o prazo e o resultado da conferência ficam com a gestão':st.conferenciaParcial?st.conferenciaParcial+'. Referência do registro anterior: '+st.motivo.replace(/entregue em/gi,'declarada em'):st.motivo;
  // Com a conferência podada (U2), as outras medidas de prazo também seriam as do lançamento: não aparecem.
  const outros = st.conferenciaSoGestao ? '' : (st.aplicaveis || []).slice(1).map(a => `<li><strong>${esc(a.rotulo)}:</strong> ${esc(a.motivo)}</li>`).join('');
  const g = os.cancelamento && typeof os.cancelamento === 'object' ? os.cancelamento : null;
  const desfeito = !c && g && g.ativo === false && g.desfeitoEm
    ? `<p class="st-ent-hist">Cancelamento desfeito${g.desfeitoPor ? ' por ' + esc(g.desfeitoPor) : ''} em ${esc(fmtDataBR(g.desfeitoEm))}${g.motivo ? ` (o motivo era: ${esc(g.motivo)})` : ''}.</p>` : '';
  let acao = '';
  if (podeCancelarOS() && c && c.origem === 'manual') acao = '<button type="button" class="btn-ghost btn-sm st-ent-btn" id="btn-desfazer-cancelamento">↩ Desfazer cancelamento</button>';
  else if (podeCancelarOS() && !c) acao = '<button type="button" class="btn-ghost btn-sm st-ent-btn st-ent-cancelar" id="btn-cancelar-os">Cancelar O.S.</button>';
  const erp = c && c.origem === 'erp' ? '<p class="st-ent-hist">Cancelada no ERP: ela só volta se for reaberta no ERP.</p>' : '';
  /* TRABALHO REGISTRADO NUMA O.S. CANCELADA (C1 da auditoria de 12/10/2026):
     a marca que o servidor põe quando a finalização ou o carro liberado
     chegam (pela fila do celular) numa O.S. já cancelada. O trabalho ficou
     gravado; a gestão decide se a O.S. continua cancelada. */
  const tc = Array.isArray(os.trabalhoCancelada) ? os.trabalhoCancelada.filter(x => x && typeof x === 'object') : [];
  const trabalhoCancelada = tc.length ? `<p class="st-ent-hist st-ent-trab-cancelada" role="note"><strong>Trabalho registrado numa O.S. cancelada:</strong> ${tc.slice(-3).map(x => `${esc((Array.isArray(x.oque) ? x.oque : []).map(q => q === 'finalizacao' ? 'finalização' : q === 'carro' ? 'carro liberado' : String(q)).join(' e ') || 'registro')}${x.por ? ' por ' + esc(x.por) : ''}${x.em ? ' em ' + esc(fmtDataBR(x.em)) : ''}`).join('; ')}. O que foi registrado ficou guardado; confira se a O.S. continua cancelada.</p>` : '';
  return `<section class="st-entrega lock-allow" aria-label="Status da entrega">
      <div class="st-ent-linha"><span class="st-ent-rot">Status da entrega</span>${seloStatusEntregaHTML(st)}</div>
      <p class="st-ent-motivo">${esc(motivoExibido.charAt(0).toUpperCase() + motivoExibido.slice(1))}.</p>
      ${outros ? `<ul class="st-ent-outros" aria-label="Também vale">${outros}</ul>` : ''}
      ${retornoFichaHTML(st.retornoAntecipado, st.motivo, st.perdas, !foraDoProgramaFicha(os))}
      ${erp}${desfeito}${trabalhoCancelada}${typeof compensacaoFichaHTML === 'function' ? compensacaoFichaHTML(os) : ''}
      ${acao ? `<div class="st-ent-acoes">${acao}</div>` : ''}
      ${ocorrenciasFichaHTML(os, st)}
    </section>`;
}
/* ── OCORRÊNCIAS, RETORNO ANTECIPADO E ABONOS (F17, 30/09/2026) ────────────
   Toda perda aponta para uma ocorrência com id (OPERACAO.ocorrenciasDaOS, a
   mesma régua do servidor em _shared/pcp-status.mjs). Abonar (atraso e
   retorno antecipado, motivo de 15 letras ou mais), revogar o abono,
   registrar e anular a ocorrência manual (equipamento faltante ou danificado)
   são só da gestão (admin e pcp). A tela grava o PEDIDO; autor e hora são do
   servidor. Os botões moram na ficha, no card (Abonar) e no Fechar o dia. */
const podeAbonar = () => ['admin', 'pcp'].includes(String((STATE.user || {}).papel || '')) && !(typeof crachaEhToque === 'function' && crachaEhToque());
const RETORNO_SITUACAO_TXT = { antecipado: 'ocorrência registrada', abonado: 'abonado', 'no horário': 'no horário', 'na volta': 'medido na volta',
  'sem retorno previsto': 'sem retorno previsto', 'sem dado': 'chegada ainda não conferida', 'não se aplica': 'não se aplica' };
/* O RETORNO NA FICHA, um por dia da jornada (revisão da F17). O antecipado
   fica REGISTRADO como ocorrência (D-011: não tira nada sozinho; a gestão
   pode julgar como falha comprovada no demonstrativo); só "tira os pontos"
   se a régua das perdas um dia disser (st.perdas). Sem retorno previsto ou
   sem a chegada conferida, "não medido", nunca "no horário". O motivo que já
   começa pela situação não a repete, e o que a ficha já mostrou em cima
   (`jaDito`) não volta. */
function retornoFichaHTML(r, jaDito, perdas, noPrograma = true) {
  if (!r) return '';
  const conta = Array.isArray(perdas) && perdas.includes('retornoAntecipado');
  const linha = d => {
    // Antes do programa (sem regra no dia) a medida fica só como registro, sem efeito.
    const sit = d.situacao !== 'antecipado' ? RETORNO_SITUACAO_TXT[d.situacao] || d.situacao
      : conta ? 'tira os pontos e a comissão desta O.S.' : noPrograma ? 'ocorrência registrada' : 'antes do previsto, fora do programa (sem efeito)';
    const m = String(d.motivo || '');
    const repete = m.toLowerCase().startsWith(String(RETORNO_SITUACAO_TXT[d.situacao] || '').toLowerCase());
    const motivo = !m || (jaDito && jaDito.includes(m)) ? '' : ` ${esc(m.charAt(0).toUpperCase() + m.slice(1))}.`;
    const cls = d.situacao === 'antecipado' && conta ? 'ruim' : d.situacao === 'abonado' ? 'abonado' : d.situacao === 'no horário' ? 'ok' : '';
    return `<p class="st-ent-retorno ${cls}"><strong>Retorno antecipado:</strong> ${repete && motivo ? motivo.trim() : `${esc(sit)}.${motivo}`}</p>`;
  };
  const dias = Array.isArray(r.dias) && r.dias.length > 1 ? r.dias : [r];
  return dias.map(linha).join('');
}
// Uma ocorrência na lista: o rótulo, o motivo, o abono (ou a anulação) e os botões da gestão.
/* O SELO DE CADA OCORRÊNCIA sai do efeito da régua das perdas (oc.efeito,
   D-010 e D-011), contado só quando ela vale agora (oc.vale: no programa,
   não abonada; o atraso, só o da entregue):
     "tira pontos e comissão"  o retrabalho de instalação (oc.conta);
     "origem a definir"        o retrabalho sem a etapa de origem;
     "não tira nada"           o retrabalho de medição, arte ou produção;
     "marcada"                 o atraso e o retorno antecipado: marcados como
                               ocorrência, sem efeito sozinhos (D-011).
   O atraso da aberta, a abonada e a de antes do programa ficam sem selo de
   efeito. O retrabalho tem o botão da origem para a gestão. */
const SELO_EFEITO_OC = { tira: ['perda', 'tira pontos e comissão'], definir: ['definir', 'origem a definir'], acompanha: ['acompanha', 'não tira nada'], registrada: ['registrada', 'marcada'] };
function ocorrenciaLinhaHTML(oc, gestao, perdas) {
  const ab = oc.abono;
  const ef = oc.vale && SELO_EFEITO_OC[oc.efeito];
  const selo = oc.origem === 'manual' ? (oc.anulada ? '<span class="oc-selo anulada">anulada</span>' : '<span class="oc-selo manual">registrada</span>')
    : oc.abonado ? '<span class="oc-selo abonado">abonada</span>' : ef ? `<span class="oc-selo ${ef[0]}">${ef[1]}</span>` : oc.volta ? '<span class="oc-selo volta">volta do carro</span>' : '';
  const pend = (oc.pendente || oc.anulacaoPendente || (ab && (ab.pendente || ab.revogacaoPendente))) ? ' <small class="oc-pend">(a enviar)</small>' : '';
  const quem = oc.origem === 'manual' && oc.por ? ` <small>por ${esc(oc.por)}</small>` : '';
  const anulacao = oc.anulada && oc.anuladaPor ? ` <small>anulada por ${esc(oc.anuladaPor)}</small>` : '';
  let botoes = '';
  // A origem do retrabalho (D-010): a gestão define a que está a definir, ou troca a gravada, com motivo.
  if (oc.tipo === 'retrabalho' && oc.origem === 'derivada' && podeOrigemRetrabalho()) botoes = `<button type="button" class="btn-ghost btn-sm" data-f17-acao="origem" data-oc="${esc(oc.id)}">${origemDefinidaFicha({etapaOrigem:oc.etapaOrigem}) && String(oc.etapaOrigem || '') ? 'Trocar a origem' : 'Definir a origem'}</button>`;
  else if (gestao && oc.abonavel && !oc.abonado) botoes = `<button type="button" class="btn-ghost btn-sm" data-f17-acao="abonar" data-oc="${esc(oc.id)}">Abonar</button>`;
  else if (gestao && oc.abonado && ab && !ab.pendente) botoes = `<button type="button" class="btn-ghost btn-sm" data-f17-acao="revogar" data-ab="${esc(ab.id)}">Revogar abono</button>`;
  else if (gestao && oc.origem === 'manual' && !oc.anulada) botoes = `<button type="button" class="btn-ghost btn-sm" data-f17-acao="anular" data-oc="${esc(oc.id)}">Anular</button>`;
  // A frase da régua, a mesma da aba Perdas por retrabalho e da comissão (regras.js).
  const efeito = oc.vale && oc.efeito && typeof REGRAS !== 'undefined' && REGRAS && typeof REGRAS.textoDoEfeito === 'function'
    ? `<br><small class="oc-efeito">${esc(fraseComPonto(textoDoEfeitoFicha(oc.tipo, oc.etapaOrigem || '')))}</small>` : '';
  return `<li class="oc-linha${oc.anulada ? ' oc-anulada' : ''}"><div><strong>${esc(oc.rotulo)}</strong> ${selo}${pend}${quem}${anulacao}<br><small>${esc(oc.motivo)}</small>${efeito}</div>${botoes ? `<div class="oc-acoes">${botoes}</div>` : ''}</li>`;
}
/* A CONTA DAS OCORRÊNCIAS pela régua das perdas (D-010 e D-011): a que tira
   os pontos e a comissão (o retrabalho de instalação), a de origem a definir,
   o retrabalho que não tira nada da instalação e a registrada (atraso e
   retorno antecipado); as abonadas, as da volta do carro, as registradas à mão
   e as que ainda não valem (o atraso da aberta, antes do programa) vêm à
   parte. */
function contaOcorrenciasTxt(lista, perdas) {
  const vivas = lista.filter(o => !o.anulada);
  const n = f => vivas.filter(f).length;
  const tira = n(o => o.conta && (!Array.isArray(perdas) || perdas.includes(o.perda)));
  const definir = n(o => o.vale && o.efeito === 'definir'), acompanha = n(o => o.vale && o.efeito === 'acompanha'), registradas = n(o => o.vale && o.efeito === 'registrada');
  const partes = [];
  if (tira) partes.push(`${tira} ${tira === 1 ? 'tira' : 'tiram'} pontos e comissão`);
  if (definir) partes.push(`${definir} com origem a definir`);
  if (acompanha) partes.push(`${acompanha} sem efeito na instalação`);
  if (registradas) partes.push(`${registradas} ${registradas === 1 ? 'marcada' : 'marcadas'}, sem efeito sozinha${registradas === 1 ? '' : 's'}`);
  const abonadas = n(o => o.abonado), volta = n(o => o.volta), manuais = n(o => o.origem === 'manual');
  const semContar = n(o => o.origem === 'derivada' && !o.volta && !o.abonado && !o.vale);
  if (abonadas) partes.push(`${abonadas} ${abonadas === 1 ? 'abonada' : 'abonadas'}`);
  if (semContar) partes.push(`${semContar} sem efeito agora`);
  if (volta) partes.push(`${volta} da volta do carro`);
  if (manuais) partes.push(`${manuais} ${manuais === 1 ? 'registrada' : 'registradas'}`);
  return partes.join(' · ') || 'nenhuma valendo';
}
function ocorrenciasFichaHTML(os, st) {
  if (!temF17() || !st) return '';
  const lista = Array.isArray(st.ocorrencias) ? st.ocorrencias : [];
  const gestao = podeAbonar();
  const registrar = gestao ? '<button type="button" class="btn-ghost btn-sm" data-f17-acao="registrar">+ Registrar ocorrência</button>' : '';
  if (!lista.length && !registrar) return '';
  return `<div class="st-ocorrencias" aria-label="Ocorrências da O.S.">
      <div class="st-ent-linha"><span class="st-ent-rot">Ocorrências</span><span class="text-muted">${lista.length ? contaOcorrenciasTxt(lista, st.perdas) : 'nenhuma'}</span></div>
      ${lista.length ? `<ul class="oc-lista">${lista.map(oc => ocorrenciaLinhaHTML(oc, gestao, st.perdas)).join('')}</ul>` : ''}
      ${registrar ? `<div class="st-ent-acoes">${registrar}</div>` : ''}
    </div>`;
}
/* O DIÁLOGO DA F17: abonar (a ocorrência, quando há mais de uma, e o motivo)
   ou registrar a ocorrência manual (tipo, item e o que aconteceu). A frase
   de erro vem da mesma régua do servidor. */
const TIPOS_MANUAIS_TXT = { equipamento_faltante: 'Equipamento faltante', equipamento_danificado: 'Equipamento danificado', outra: 'Outra ocorrência' };
function abrirDialogoF17(cfg, aoConfirmar) {
  const velho = document.getElementById('f17-box'); if (velho) velho.remove();
  const box = document.createElement('div');
  box.id = 'f17-box';
  box.className = 'wpp-picker-overlay';
  const escolha = Array.isArray(cfg.escolhas) && cfg.escolhas.length > 1
    ? `<div class="field"><label>Ocorrência <span class="req">*</span><select name="oc">${cfg.escolhas.map(o => `<option value="${esc(o.id)}">${esc(o.rotulo)}: ${esc(o.motivo.slice(0, 90))}</option>`).join('')}</select></label></div>` : '';
  const tipos = cfg.registrar ? `<div class="field"><label>Tipo <span class="req">*</span><select name="tipo">${Object.entries(TIPOS_MANUAIS_TXT).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label></div>
      <div class="field"><label>Qual item <span class="text-muted">(ex.: escada de 6 m)</span><input name="item" maxlength="120" autocomplete="off"></label></div>` : '';
  const obrigatorio = !cfg.registrar && !cfg.semObrigatorio;
  const titulo = [cfg.prefixo, cfg.titulo].filter(Boolean).join(' ');
  box.innerHTML = `
    <div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-labelledby="f17-tit">
      <div class="wpp-picker-head"><strong id="f17-tit">${esc(titulo)}</strong><button type="button" class="modal-close" data-f17-fechar aria-label="Fechar">×</button></div>
      <form class="wpp-picker-body ent-form" novalidate>
        <p class="text-muted ent-texto">${esc(cfg.texto)}</p>
        ${escolha}${tipos}
        <div class="field"><label>${esc(cfg.rotuloTexto || 'Motivo')} ${obrigatorio ? '<span class="req">*</span>' : ''}<textarea name="motivo" rows="3" maxlength="300" ${obrigatorio ? 'required' : ''}></textarea></label></div>
        <p class="ent-erro" role="alert" hidden></p>
        <div class="wpp-acoes">${cfg.botaoTodas ? `<button type="button" class="btn-primary" data-f17-todas>${esc(cfg.botaoTodas)}</button>` : ''}<button type="submit" class="${cfg.botaoTodas ? 'btn-ghost' : 'btn-primary'}">${esc(cfg.botao)}</button><button type="button" class="btn-ghost" data-f17-fechar>Voltar</button></div>
      </form>
    </div>`;
  document.body.appendChild(box);
  const form = box.querySelector('form'), erro = box.querySelector('.ent-erro');
  const fechar = () => box.remove();
  // O motivo digitado fica guardado até gravar (F24): fechar a tela no meio não perde o texto.
  const rasc = cfg.rascunho && typeof ligarRascunhoForm === 'function' ? ligarRascunhoForm(form, cfg.rascunho.tela, cfg.rascunho.osId) : null;
  box.querySelectorAll('[data-f17-fechar]').forEach(b => { b.onclick = () => fecharDialogoComRascunho(rasc, fechar); });
  // `todas`: o botão da volta inteira (anular a ocorrência em todas as O.S. dela, num toque).
  const enviar = todas => {
    const val = n => { const el = form.querySelector(`[name="${n}"]`); return el ? String(el.value || '').trim() : ''; };
    const oc = val('oc') || (cfg.escolhas && cfg.escolhas[0] ? cfg.escolhas[0].id : '');
    const msg = aoConfirmar({ oc, motivo: val('motivo'), tipo: val('tipo'), item: val('item'), todas });
    if (msg) { erro.textContent = msg; erro.hidden = false; return; }
    if (rasc) rasc.limpar();
    fechar();
  };
  form.onsubmit = ev => { ev.preventDefault(); enviar(false); };
  const bTodas = box.querySelector('[data-f17-todas]');
  if (bTodas) bTodas.onclick = () => enviar(true);
  const primeiro = form.querySelector('select,input,textarea');
  if (primeiro) try { primeiro.focus(); } catch {}
}
const TEXTO_ABONO = 'O abono justifica a ocorrência e fica registrado com o seu nome. Use para a remarcação pedida pelo cliente ou para o retorno antecipado que tem explicação. Retrabalho não se abona: quem discorda da origem troca a origem, com motivo.';
// Abonar e revogar, registrar e anular: no rascunho que a função entrega (a ficha aberta ou a O.S. do STORE).
function abonarOcorrenciaEm(os, ocorrencias, gravar) {
  const abonaveis = (ocorrencias || []).filter(o => o.abonavel && !o.abonado);
  if (!abonaveis.length) { toast('Nenhuma ocorrência para abonar nesta O.S.', 'error'); return; }
  abrirDialogoF17({ titulo: `Abonar na O.S ${os.numero || ''}`, texto: TEXTO_ABONO, escolhas: abonaveis, botao: 'Abonar',
    rotuloTexto: 'Motivo do abono (15 letras ou mais)', rascunho: { tela: 'abonar', osId: os.id } }, dados => {
    const ctx = contextoStatusDe(os);
    return gravar(alvo => OPERACAO.pedirAbono(alvo, dados.oc, dados.motivo, { regra: ctx.regra, volta: ctx.volta, hoje: hojeISO() }), 'Abono registrado. Para voltar atrás, use Revogar abono.');
  });
}
function registrarOcorrenciaEm(os, gravar, extra = {}) {
  abrirDialogoF17({ titulo: `Registrar ocorrência na O.S ${os.numero || ''}`, registrar: true,
    texto: 'Equipamento faltante ou danificado, ou outra ocorrência. Fica registrada com o seu nome e não se apaga: se foi engano, use Anular.',
    rotuloTexto: 'O que aconteceu', botao: 'Registrar' }, dados =>
    gravar(alvo => OPERACAO.pedirOcorrencia(alvo, { tipo: dados.tipo, item: dados.item, obs: dados.motivo, fonte: extra.fonte || 'ficha', dia: extra.dia || '' }), 'Ocorrência registrada.'));
}
// Grava na ficha aberta (o rascunho): o autosave leva o pedido.
function gravarNaFichaF17(mudar, ok) {
  const d = _modalDraft;
  if (!d || !podeAbonar()) return 'Só a gestão do PCP (admin ou pcp) faz isso.';
  const erro = mudar(d);
  if (erro) return erro;
  saveDraft(); reRenderModalKeepOpen();
  toast(ok, 'success');
  return '';
}
// Grava direto na O.S. do STORE (card e Fechar o dia): relê a O.S. na hora.
function gravarNaOSF17(osId, mudar, ok, depois) {
  if (!podeAbonar()) return 'Só a gestão do PCP (admin ou pcp) faz isso.';
  const os = STORE.getOS(osId);
  if (!os) return 'Esta O.S. não está mais neste aparelho.';
  const erro = mudar(os);
  if (erro) return erro;
  os.atualizadoEm = nowISO(); os.atualizadoPor = STATE.user.nome;
  STORE.saveOS(os);
  toast(ok, 'success');
  if (typeof depois === 'function') depois(); else if (typeof renderActiveTab === 'function') renderActiveTab();
  return '';
}
function ligarOcorrenciasDaFicha() {
  const raiz = document.querySelector('#modal-os .st-ocorrencias');
  if (!raiz) return;
  raiz.querySelectorAll('[data-f17-acao]').forEach(b => {
    b.onclick = () => {
      const d = _modalDraft;
      if (!d) return;
      const acao = b.dataset.f17Acao;
      if (acao === 'abonar') {
        const st = statusEntregaDe(d);
        return abonarOcorrenciaEm(d, (st && st.ocorrencias || []).filter(o => o.id === b.dataset.oc), gravarNaFichaF17);
      }
      if (acao === 'registrar') return registrarOcorrenciaEm(d, gravarNaFichaF17, { fonte: 'ficha' });
      // A origem do retrabalho (D-010): definir a que está a definir, ou trocar a gravada com motivo.
      if (acao === 'origem') return abrirOrigemRetrabalho(d, gravarNaFichaF17);
      if (acao === 'revogar') {
        if (!confirm('Revogar o abono? A ocorrência volta a valer. O abono fica no histórico, marcado como revogado.')) return;
        const erro = gravarNaFichaF17(alvo => OPERACAO.pedirRevogarAbono(alvo, b.dataset.ab), 'Abono revogado.');
        if (erro) toast(erro, 'error');
        return;
      }
      if (acao === 'anular') {
        /* A ocorrência registrada na volta está em cada O.S. dela (o mesmo
           grupo): anular em todas num toque (revisão da F17). As outras O.S.
           são gravadas direto, esta pela ficha aberta. */
        const x = (Array.isArray(d.ocorrencias) ? d.ocorrencias : []).find(y => y && String(y.id) === b.dataset.oc);
        const outras = x && x.grupo && typeof OPERACAO.ocorrenciasDoGrupo === 'function'
          ? OPERACAO.ocorrenciasDoGrupo(STORE.getAllOS(), x.grupo).filter(g => g.os.id !== d.id) : [];
        abrirDialogoF17({ titulo: 'Anular a ocorrência', texto: 'A ocorrência fica no histórico, marcada como anulada, com o seu nome.', botao: outras.length ? 'Anular só nesta O.S.' : 'Anular',
          rotuloTexto: 'Motivo (opcional)', semObrigatorio: true, ...(outras.length ? { botaoTodas: `Anular nas ${outras.length + 1} O.S. da volta` } : {}) },
          dados => {
            const erro = gravarNaFichaF17(alvo => OPERACAO.pedirAnularOcorrencia(alvo, b.dataset.oc, dados.motivo), 'Ocorrência anulada.');
            if (erro || !dados.todas) return erro;
            for (const g of outras) gravarNaOSF17(g.os.id, alvo => OPERACAO.pedirAnularOcorrencia(alvo, g.ocorrenciaId, dados.motivo), `Ocorrência anulada nas ${outras.length + 1} O.S. da volta.`, () => {});
            return '';
          });
      }
    };
  });
}
/* NO CARD, "Abonar" só em dois casos (revisão da F17; aparecia em 35% dos
   cards abertos, sem perda nenhuma): (a) a O.S. tem uma ocorrência abonável
   que vale agora (oc.vale: o atraso da entregue e o retorno antecipado,
   registrados, D-011); (b) a O.S. aberta está
   atrasada e foi remarcada (o agendaLog tem a remarcação: o cliente pediu
   para mudar a data). Nos outros casos, Abonar fica na ficha e no Fechar o
   dia. Só a gestão. */
function abonarCardHTML(os, st) {
  if (!podeAbonar() || !st || !Array.isArray(st.ocorrencias)) return '';
  // A ocorrência registrada que vale agora (D-011: atraso da entregue, retorno antecipado), não abonada: a que o abono justifica.
  const perdaAbonavel = st.ocorrencias.some(o => o.abonavel && !o.abonado && o.vale);
  const remarcada = !st.entregue && st.ocorrencias.some(o => o.tipo === 'atraso' && o.abonavel && !o.abonado)
    && (Array.isArray(os.agendaLog) ? os.agendaLog : []).some(x => x && typeof x === 'object' && OPERACAO.dia(x.data));
  return perdaAbonavel || remarcada ? `<button class="btn-ghost btn-sm card-abonar" data-abonar-os="${esc(os.id)}" title="Abonar o atraso ou o retorno antecipado, com motivo">Abonar</button>` : '';
}
function abonarDoCard(osId) {
  const os = STORE.getOS(osId);
  if (!os) return;
  const st = statusEntregaDe(os);
  abonarOcorrenciaEm(os, st && st.ocorrencias, (mudar, ok) => gravarNaOSF17(osId, mudar, ok));
}
/* CANCELAR A O.S. (só admin e pcp): o motivo é obrigatório (15 letras ou mais,
   a mesma frase do servidor). Grava o PEDIDO no rascunho da hora; o servidor
   carimba quem e quando. O que já foi entregue por item fica; o saldo é
   cancelado, a O.S. sai da fila "a lançar" e da apuração. */
function cancelarOSDaFicha() {
  if (!_modalDraft || !podeCancelarOS()) return;
  const id = _modalDraft.id;
  abrirDialogoEntrega({ titulo: `Cancelar a O.S ${_modalDraft.numero || ''}`,
    texto: 'A O.S. sai da fila a lançar e da apuração da performance. O que já foi entregue por item fica; o saldo é cancelado. Dá para desfazer depois, na ficha.',
    motivo: true, botao: 'Cancelar a O.S.', rascunho: { tela: 'cancelar', osId: id } }, dados => {
    const d = _modalDraft;
    if (!d || d.id !== id) return 'A ficha mudou: feche e abra de novo.';
    const erro = OPERACAO.motivoCancelamentoInvalido(dados.motivo);
    if (erro) return erro;
    d.cancelamento = { cancelar: true, motivo: String(dados.motivo || '').trim(), por: String((STATE.user || {}).nome || ''), em: nowISO() };
    saveDraft(); reRenderModalKeepOpen();
    toast(`O.S ${d.numero || ''} cancelada. Para voltar atrás, use Desfazer cancelamento na ficha.`, 'success');
    return '';
  });
}
function desfazerCancelamentoDaFicha() {
  const d = _modalDraft;
  if (!d || !podeCancelarOS()) return;
  if (!confirm(`Desfazer o cancelamento da O.S ${d.numero || ''}? Ela volta para a fila a lançar e para a apuração.`)) return;
  d.cancelamento = { desfazer: true };
  saveDraft(); reRenderModalKeepOpen();
  toast(`Cancelamento da O.S ${d.numero || ''} desfeito.`, 'success');
}
function ligarStatusEntregaDaFicha() {
  const c = document.getElementById('btn-cancelar-os'); if (c) c.onclick = cancelarOSDaFicha;
  const u = document.getElementById('btn-desfazer-cancelamento'); if (u) u.onclick = desfazerCancelamentoDaFicha;
  ligarOcorrenciasDaFicha();
}

/* PESSOA A CADASTRAR (item 20 da fila de 11/10/2026): a O.S. com alguém na
   equipe que não tem ficha nem contrato de freelancer no RH (o nome que não
   vira ID; a régua é OPERACAO.aCadastrarDaOS). A gestão do PCP vê quais O.S.
   esperam cadastro antes do fechamento. Só com o elenco da gestão (fichaRH,
   que traz também quem já saiu): sem ele, quem saiu pareceria sem cadastro. */
function aCadastrarOS(os) {
  try {
    const el = STORE && typeof STORE.elenco === 'function' ? STORE.elenco() : null;
    if (!el || el.fichaRH !== true || typeof OPERACAO.aCadastrarDaOS !== 'function') return [];
    return OPERACAO.aCadastrarDaOS(os);
  } catch (e) { return []; }
}
function seloACadastrarHTML(os) {
  const n = aCadastrarOS(os);
  return n.length ? ` <span class="tag-a-cadastrar" title="${esc('Sem cadastro no RH: ' + n.join(', ') + '. Cadastre no RH (ficha ou contrato de freelancer), ou, se a pessoa já tem ficha, ligue o nome em Performance › Conferência › Conferir nomes.')}">👤 pessoa a cadastrar</span>` : '';
}
function notaACadastrarHTML(os) {
  const n = aCadastrarOS(os);
  return n.length ? `<p class="aviso-a-cadastrar" role="note">👤 <strong>Pessoa a cadastrar no RH:</strong> ${esc(n.join(', '))}. Sem ficha ou contrato de freelancer no RH, ${n.length === 1 ? 'ela fica' : 'elas ficam'} fora do ranking e da comissão. Cadastre no RH, ou, se a pessoa já tem ficha (o nome pode estar digitado diferente), ligue o nome em Performance › Conferência › Conferir nomes.</p>` : '';
}
function osCardHTML(os) {
  const st = calcStatus(os);
  const itens = os.itens || [];
  const prontos = itens.filter(i => i.pronto).length;
  const pct = fichaPercent(os);
  // Sem nome: "não informado", não um travessão solto (U5 da auditoria de 12/10/2026).
  const resp = os.atualizadoPor || os.responsavelPCP || os.criadoPor || 'responsável não informado';
  const interno = isInterno(os);
  const pp = proximoPasso(os); // próximo passo do funil (null se finalizada)
  // Botões de etapa: abrem o modal direto no bloco escolhido. Interno só tem
  // PCP e Itens; externo tem as quatro etapas do processo.
  const etapasCard = interno
    ? [['pcp', '📋 PCP'], ['itens', '📦 Itens']]
    : [['pcp', '📋 PCP'], ['itens', '📦 Itens'], ['agenda', '📅 Agenda'], ['exec', '🔧 Execução']];
  // Card finalizado e 100% preenchido: botões de etapa ficam verdes.
  const etapaDone = os.finalizadaEm && pct >= 100;
  // Cliente retira, pronto: botão para avisar o cliente pelo WhatsApp.
  const avisarBtn = interno && !os.finalizadaEm && st === 'apto'
    ? `<button class="btn-ghost btn-sm card-avisar ${os.avisadoEm ? 'avisado' : ''}" data-avisar-os="${esc(os.id)}" title="${os.avisadoEm ? `Cliente avisado em ${new Date(os.avisadoEm).toLocaleString('pt-BR')}${os.avisadoPor ? ' por ' + esc(os.avisadoPor) : ''} (clique para avisar de novo)` : 'Avisar o cliente no WhatsApp que o pedido está pronto'}">${os.avisadoEm ? '✅ Avisado ' + fmtDataBR(os.avisadoEm) : '📢 Avisar cliente'}</button>`
    : '';
  /* O SELO. Sem a etapa no funil, o badge do card volta a dizer "Apto" -- e a
     O.S parada some de vista no meio das outras, que e o oposto do pedido. A
     tag fica ao lado de "⏰ atrasada" e "🔴 retrabalho", que e onde o olho ja
     procura o que esta errado. */
  const seloParado = OPERACAO.paradoNoCliente(os) ? ' <span class="tag-parado">⏸ parado no cliente</span>' : '';
  /* O.S. excluída que a conciliação do ERP trouxe de volta (pcp-mubisys,
     restauradaPeloERPEm): sem o selo, quem excluiu achava que o app desfez a
     exclusão sozinho. */
  const seloVoltouERP = os.restauradaPeloERPEm && !os.finalizadaEm
    ? ` <span class="badge sem-valor" title="Voltou porque o ERP ainda lista esta O.S. Para sair de vez, baixe no ERP.">↩ voltou pelo ERP ${esc(fmtDataBR(os.restauradaPeloERPEm))}</span>` : '';
  // O selo do status da entrega (F16) vem primeiro; o "⏰ atrasada" e o "🔴 retrabalho" antigos só aparecem quando dizem outra coisa.
  const stE = statusEntregaDe(os);
  const seloStatus = stE ? ' ' + seloStatusEntregaHTML(stE) : '';
  const tagAtraso = estaAtrasada(os) && !(stE && stE.estado === 'atraso') ? ' <span class="tag-atraso">⏰ atrasada</span>' : '';
  /* O selo "Retrabalho" vale para o pendente e para o resolvido (revisão da
     F16): o que ainda falta resolver leva a marca "a resolver" ao lado, como
     o card da v139 distinguia. */
  const retrabAResolver = (os.retrabalho && !os.finalizadaEm) || retrabPendente(os);
  const tagRetrab = !retrabAResolver ? ''
    : stE && stE.estado === 'retrabalho' ? ' <span class="tag-retrab" title="Retrabalho ainda a resolver">a resolver</span>'
    : ' <span class="tag-retrab">🔴 retrabalho</span>';
  const etapasBtns = `<div class="card-etapas">${etapasCard
    .map(([b, lbl]) => `<button class="card-etapa-btn ${etapaDone ? 'done' : ''}" data-etapa-os="${esc(os.id)}" data-etapa-bloco="${b}" title="Abrir em ${esc(lbl)}">${esc(lbl)}</button>`)
    .join('')}</div>`;
  // CTA dinâmico: quando já está pronto pra finalizar, age direto pelo card;
  // nas demais etapas, abre a O.S no bloco certo (clique no card já faz isso).
  const ctaBtn = pp
    ? (pp.acao === 'finalizar'
        ? `<button class="btn-success btn-sm edit-only card-finalizar" data-finalizar-os="${esc(os.id)}" title="Finalizar serviço">${esc(pp.cta)}</button>`
        : `<button class="btn-primary btn-sm edit-only card-cta" data-cta-os="${esc(os.id)}" data-cta-acao="${esc(pp.acao)}" title="${esc(pp.label)}">${esc(pp.cta)}</button>`)
    : (stE && stE.estado === 'cancelado'
        ? `<span class="card-fin-tag card-fin-cancelada" title="${esc(stE.motivo)}">Cancelada</span>`
        : OPERACAO.encerradaERP(os)
        ? `<span class="card-fin-tag card-fin-erp" title="Encerrada pela baixa do ERP; a execução não foi registrada no PCP. A data é a da sincronização, não a da entrega.">Baixa do ERP</span>`
        : `<span class="card-fin-tag" title="Serviço finalizado">✓ ${interno ? 'Retirado' : 'Finalizado'}</span>`);
  /* O BOTAO DA LIBERACAO DO CLIENTE. So aparece onde a duvida existe: O.S
     EXTERNA, ja liberada pelo PCP e ainda sem agenda -- que e exatamente o
     ponto em que "pronto e ninguem agendou" e "pronto e o cliente nao liberou"
     eram a mesma coisa na tela. O mesmo botao marca e desmarca, porque estado
     que so se liga e estado que ninguem desliga. */
  /* (O botão "Parado no cliente / Cliente liberou" que morava aqui virou uma
     linha do menu Etapa, visível sem abrir o recolhido -- e o "liberou" agora
     guarda o período no log em vez de apagar a data.) */
  // Finalizada recente: opção de arquivar já (sem esperar os 7 dias automáticos);
  // arquivada manualmente: opção de desfazer.
  const diasFin = diasDesdeFinal(os);
  const arquivarBtn = os.finalizadaEm && (diasFin == null || diasFin < 7)
    ? (os.arquivadaEm
        ? `<button class="btn-ghost btn-sm edit-only" data-desarquivar-os="${esc(os.id)}" title="Voltar para Finalizados/Ativos">↩ Desarquivar</button>`
        : `<button class="btn-ghost btn-sm edit-only" data-arquivar-os="${esc(os.id)}" title="Mandar agora para a vista Arquivados">🗄 Arquivar</button>`)
    : '';
  return `
    <div class="os-card st-${st} ${alertaOS(os)} ${urgenciaOS(os)} tipo-${interno ? 'interno' : 'externo'}" data-os-id="${esc(os.id)}">
      <div class="card-header card-header-os">
        <div class="card-meta">
          <div class="card-numero">O.S ${esc(os.numero || '—')}${seloStatus}${tagAtraso}${tagRetrab}${seloParado}${seloVoltouERP}${seloACadastrarHTML(os)}${seloEntregaCardHTML(os)}${os.statusERP === 'CONCLUIDO' && !os.liberadoPCP && !os.finalizadaEm ? ` <span class="tag-erp-pronta" title="O ERP diz que a produção terminou${os.statusERPDesde ? ' em ' + esc(fmtDataBR(os.statusERPDesde)) : ''}; falta liberar no PCP">🏭 ERP: produção concluída</span>` : ''}${erpMudancasAConferir(os).length ? ' <span class="badge sem-valor">ERP mudou · conferir</span>' : ''}</div>
          <span class="badge st-${st}">${statusLabelDe(os, st)}</span>
        </div>
        <div class="card-visual">${typeof rotaIcone==='function'?rotaIcone(interno?'caixa':'rota'):''}<div class="card-cliente">${esc(os.cliente || 'Sem cliente')}</div></div>
        ${os.servico ? `<div class="card-servico" title="${esc(os.servico)}">${esc(os.servico)}</div>` : ''}
      </div>
      ${erpFechouHTML(os)}
      ${erpConferirHTML(os)}
      ${etapaCardHTML(os)}
      <details class="card-detalhes" data-card-det="detalhes" ${STATE._cardsAbertos && STATE._cardsAbertos.has(os.id + ':detalhes') ? 'open' : ''}><summary>Detalhes e outras ações</summary>
      <div class="card-tipo-row">
        <span class="tipo-badge tipo-${interno ? 'interno' : 'externo'}">${interno ? '🏬 Cliente retira' : '🚚 Externo'}</span>
        ${os.finalizadaEm ? '' : `<button class="btn-xs btn-ghost edit-only card-toggle-tipo" data-toggle-tipo="${esc(os.id)}" title="Alternar entre Cliente retira e Externo">⇄ ${interno ? 'Tornar Externo' : 'Tornar Cliente retira'}</button>`}
      </div>
      ${os.finalizadaEm ? stepperHTML(os, true) : ''}
      ${cardTempoHTML(os)}
      ${(os.equipe||[]).length ? `<div class="card-equipe">👷 ${esc(OPERACAO.equipeTexto(os, ', '))}</div>` : ''}
      <div class="card-pct" title="${pct}% da ficha preenchida">
        <div class="card-pct-bar"><div class="card-pct-fill" style="width:${pct}%"></div></div>
        <span class="card-pct-num">Ficha ${pct}%</span>
      </div>
      ${pp ? `<div class="prox-passo" title="${esc(pp.label)}"><span class="prox-passo-tag">Próximo passo</span><span class="prox-passo-texto">${esc(pp.label)}</span></div>` : ''}
      <div class="card-resp">✍ ${esc(resp)}${itens.length ? ` · ${prontos}/${itens.length} itens` : ''}</div>
      ${os.erpAlteracoes?.length ? `<details class="erp-historico"><summary>Alterações recebidas do Mubisys</summary>${os.erpAlteracoes.slice(-5).reverse().map(h => `<p><strong>${esc(new Date(h.em).toLocaleString('pt-BR'))}</strong><br>${h.campos.map(c => `${esc(c.campo)}: ${esc(c.antes ?? '—')} → ${esc(c.depois)}`).join('<br>')}</p>`).join('')}</details>` : ''}
      ${etapasBtns}
      <div class="card-acoes">
        ${arquivarBtn}
      </div>
      </details>
      <div class="card-principal">${prazoPrincipalHTML(os)}<small>${esc(os.responsavelPCP || OPERACAO.equipeTexto(os, ', ') || 'Responsável a definir')}</small>${pp ? `<p>${esc(pp.label)}</p>` : ''}${ctaBtn}${avisarBtn}${abonarCardHTML(os, stE)}</div>
    </div>`;
}

function prazoPrincipalHTML(os) {
  const interno = isInterno(os);
  if (canceladaNaTela(os)) {
    const c = OPERACAO.cancelamentoDe(os) || {};
    return `<span class="prazo-tag prazo-cancelada" title="${esc(c.motivo || '')}">Cancelada${c.em ? ' ' + esc(fmtDataBR(c.em)) : ''}</span>`;
  }
  if (os.finalizadaEm) {
    if (OPERACAO.encerradaERP(os)) return `<span class="prazo-tag prazo-erp" title="Data da sincronização com o ERP, não da entrega">Baixa do ERP ${esc(fmtDataBR(os.finalizadaEm))}</span>`;
    return `<span class="prazo-tag prazo-ok">Finalizada ${esc(fmtDataBR(os.finalizadaEm))}</span>`;
  }
  const instData = os.instalacao && os.instalacao.data;
  if (instData) {
    const dd = diasEntre(todayISO(), instData);
    const per = os.instalacao.periodo ? ' · ' + esc(os.instalacao.periodo) : '';
    /* A importação põe a previsão de entrega do ERP em instalacao.data. Sem
       equipe escalada ela é PREVISÃO, não instalação programada: "HOJE" num
       card "Aguardando produção" afirmava uma visita que ninguém marcou. */
    const prev = !interno && !OPERACAO.agendaCompleta(os) ? 'Previsão ' : '';
    const dica = prev ? ' title="Data prevista no ERP; ninguém programou a instalação ainda"' : '';
    if (dd === 0) return `<span class="prazo-tag ${interno ? 'prazo-retira' : (prev ? 'prazo-urgente' : 'prazo-hoje')}"${dica}>${interno ? 'Retirada HOJE' : prev + 'HOJE'}${per}</span>`;
    if (dd === 1) return `<span class="prazo-tag prazo-amanha"${dica}>${interno ? 'Retirada AMANHÃ' : prev + 'AMANHÃ'}${per}</span>`;
  }
  if (interno && calcStatus(os) === 'apto') {
    const desde = os.aptoEm ? diasDesde(os.aptoEm) : null;
    const cls = desde != null && desde >= 3 ? 'prazo-urgente' : 'prazo-info';
    const txt = desde != null && desde > 0 ? `aguardando retirada há ${desde}d` : 'aguardando retirada';
    return `<span class="prazo-tag ${cls}">${txt}</span>`;
  }
  const entrega = dataEntregaOS(os);
  const paraEntrega = entrega ? diasEntre(todayISO(), entrega) : null;
  if (paraEntrega != null) {
    const cls = paraEntrega < 0 ? 'prazo-atraso' : (paraEntrega <= 2 ? 'prazo-urgente' : 'prazo-ok');
    const txt = paraEntrega < 0 ? `atrasada ${-paraEntrega}d` : (paraEntrega === 0 ? 'entrega hoje' : `entrega em ${paraEntrega}d`);
    return `<span class="prazo-tag ${cls}">${txt}</span>`;
  }
  if (instData) {
    const ag = fmtDataBR(instData) + (os.instalacao.periodo ? ' · ' + os.instalacao.periodo : '');
    return `<span class="prazo-tag prazo-info">${esc(ag)}</span>`;
  }
  const naEmpresa = os.dataEntrada ? diasDesde(os.dataEntrada) : null;
  if (naEmpresa != null && naEmpresa >= 0) {
    return `<span class="prazo-tag prazo-empresa">${naEmpresa}d na casa</span>`;
  }
  return '';
}


// Bloco compacto de tempo/datas no card. Junta tudo num só lugar para evitar
// duplicidade: data do pedido, dias na empresa, contador de entrega, data
// agendada e — se finalizada — data de conclusão.
function cardTempoHTML(os) {
  const tags = [];

  // Data do pedido (data de entrada)
  if (os.dataEntrada) {
    tags.push(`<span class="prazo-tag prazo-info" title="Data do pedido">📋 ${fmtDataBR(os.dataEntrada)}</span>`);
  }
  /* O.S. CANCELADA (revisão da F16): contador de entrega ("atrasada 5d",
     "entrega em 3d"), HOJE, agenda e finalização contradiziam o "Cancelada"
     do prazo principal. Fica só a data do pedido. */
  if (canceladaNaTela(os)) return tags.length ? `<div class="card-prazo">${tags.join('')}</div>` : '';

  if (os.finalizadaEm) {
    // Quando finalizada: mostra agenda (se existiu) + data da conclusão.
    if (os.instalacao && os.instalacao.data) {
      tags.push(`<span class="prazo-tag prazo-info" title="${!isInterno(os) && !OPERACAO.agendaCompleta(os) ? 'Data prevista no ERP' : 'Agendada'}">📅 ${fmtDataBR(os.instalacao.data)}</span>`);
    }
    tags.push(`<span class="prazo-tag prazo-ok" title="Finalizada em">✅ ${fmtDataBR(os.finalizadaEm)}</span>`);
  } else {
    // Selo HOJE/AMANHÃ: instalação marcada para hoje é o primeiro filtro
    // mental do PCP de manhã — merece saltar aos olhos antes de tudo.
    // Quando o selo aparece, as tags de entrega/agenda somem (repetiriam a
    // mesma informação três vezes no card).
    const instData = os.instalacao && os.instalacao.data;
    let selo = null;
    if (instData) {
      const dd = diasEntre(todayISO(), instData);
      // Cliente retira fala outra língua: é RETIRADA hoje/amanhã, não instalação.
      const rt = isInterno(os);
      const per = os.instalacao.periodo ? ' · ' + esc(os.instalacao.periodo) : '';
      // Sem equipe escalada, a data é a PREVISÃO do ERP (o mesmo que o prazo principal diz).
      const prev = !rt && !OPERACAO.agendaCompleta(os);
      if (dd === 0) { selo = 0; tags.unshift(`<span class="prazo-tag ${rt ? 'prazo-retira' : 'prazo-hoje'}" title="${rt ? 'Cliente retira hoje' : (prev ? 'Data prevista no ERP; ninguém programou a instalação ainda' : 'Instalação marcada para hoje')}">${rt ? '🛍 Retirada HOJE' : (prev ? '📌 Previsão HOJE' : '📌 HOJE')}${per}</span>`); }
      else if (dd === 1) { selo = 1; tags.unshift(`<span class="prazo-tag prazo-amanha" title="${rt ? 'Cliente retira amanhã' : (prev ? 'Data prevista no ERP; ninguém programou a instalação ainda' : 'Instalação marcada para amanhã')}">${rt ? '🛍 Retirada AMANHÃ' : (prev ? 'Previsão AMANHÃ' : 'AMANHÃ')}${per}</span>`); }
    }

    // Em aberto: dias na empresa
    const naEmpresa = os.dataEntrada ? diasDesde(os.dataEntrada) : null;
    if (naEmpresa != null && naEmpresa >= 0) {
      tags.push(`<span class="prazo-tag prazo-empresa" title="Dias desde o pedido">🏭 ${naEmpresa}d</span>`);
    }

    if (isInterno(os) && calcStatus(os) === 'apto') {
      // Cliente retira, já pronto: o que importa é há quanto tempo o produto
      // está parado esperando o cliente — não o prazo de entrega.
      const desde = os.aptoEm ? diasDesde(os.aptoEm) : null;
      const cls = desde != null && desde >= 3 ? 'prazo-urgente' : 'prazo-info';
      tags.push(`<span class="prazo-tag ${cls}" title="Pronto para retirada${os.aptoEm ? ' desde ' + fmtDataBR(os.aptoEm) : ''}">🛍 ${desde != null && desde > 0 ? `aguardando retirada há ${desde}d` : 'aguardando retirada'}</span>`);
    } else if (selo == null) {
      // Contador de entrega
      const entrega = dataEntregaOS(os);
      const paraEntrega = entrega ? diasEntre(todayISO(), entrega) : null;
      if (paraEntrega != null) {
        const cls = paraEntrega < 0 ? 'prazo-atraso' : (paraEntrega <= 2 ? 'prazo-urgente' : 'prazo-ok');
        const txt = paraEntrega < 0 ? `atrasada ${-paraEntrega}d` : (paraEntrega === 0 ? 'entrega hoje' : `entrega em ${paraEntrega}d`);
        tags.push(`<span class="prazo-tag ${cls}" title="Entrega prevista: ${esc(entrega)}">📦 ${txt}</span>`);
      }
    }

    // Data agendada (instalação) — só se houver e o selo HOJE/AMANHÃ não já disser
    if (os.instalacao && os.instalacao.data && selo == null) {
      const ag = fmtDataBR(os.instalacao.data) + (os.instalacao.periodo ? ' · ' + os.instalacao.periodo : '');
      tags.push(`<span class="prazo-tag prazo-info" title="Agendada">📅 ${ag}</span>`);
    }
  }

  return tags.length ? `<div class="card-prazo">${tags.join('')}</div>` : '';
}

function bindCardClicks(container) {
  $$('[data-os-id]', container).forEach(c => {
    if (c.tagName !== 'BUTTON') {
      c.tabIndex = 0;
      c.setAttribute('aria-label','Abrir O.S '+(STORE.getOS(c.dataset.osId)?.numero || ''));
      c.onkeydown = e => { if(e.target===c && (e.key==='Enter'||e.key===' ')){e.preventDefault();c.click();} };
    }
    c.onclick = e => {
      if (e.target.closest('summary, details button, details input, .card-etapa, .card-erp-conferir')) return;
      const os = STORE.getOS(c.dataset.osId);
      // data-ficha-etapa: quem abre diz a etapa (o "Abrir a ficha" da vista Por O.S. abre no Fechamento, F23).
      if (os) openModal(os, c.dataset.fichaEtapa || undefined);
    };
  });
  // F17: "Abonar" direto no card (só a gestão).
  $$('[data-abonar-os]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); abonarDoCard(b.dataset.abonarOs); };
  });
  // Item 6: botão "Finalizar Serviço" direto no card.
  $$('[data-finalizar-os]', container).forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      finalizarServicoDoCard(b.dataset.finalizarOs);
    };
  });
  // Arquivar / desarquivar O.S finalizada (a vista Arquivados também pega
  // automaticamente as finalizadas há 7+ dias).
  const setArquivo = (id, valor) => {
    const os = STORE.getOS(id);
    if (!os) return;
    os.arquivadaEm = valor;
    os.atualizadoEm = nowISO();
    os.atualizadoPor = STATE.user.nome;
    STORE.saveOS(os);
    toast(valor ? 'O.S arquivada 🗄' : 'O.S desarquivada ↩', 'success');
    renderActiveTab();
  };
  $$('[data-arquivar-os]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); setArquivo(b.dataset.arquivarOs, nowISO()); };
  });
  $$('[data-desarquivar-os]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); setArquivo(b.dataset.desarquivarOs, ''); };
  });
  // Avisar cliente (Cliente retira): abre o WhatsApp com mensagem pronta.
  $$('[data-avisar-os]', container).forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      const os = STORE.getOS(b.dataset.avisarOs);
      if (!os) return;
      const dig = String(os.whatsapp || '').replace(/\D/g, '');
      if (!dig) { toast('Sem WhatsApp cadastrado nesta O.S: preencha no bloco PCP & Cliente.', 'error'); return; }
      // Mesma régua da ficha (10 dígitos ou mais): sem DDD o Zap abria um número
      // que não existe e o card marcava "Avisado" com o cliente sem saber.
      if (dig.length < 10) { toast('WhatsApp sem DDD nesta O.S.: corrija no bloco PCP & Cliente.', 'error'); return; }
      // Número do ERP pode já vir com DDI 55 — não duplicar (5555…). O guard
      // de comprimento preserva DDD 55 (RS) de número local com 10-11 dígitos.
      const num = (dig.startsWith('55') && dig.length > 11) ? dig : '55' + dig;
      const msg = `Olá${os.contato ? ' ' + os.contato : ''}! Seu pedido nº ${os.numero || ''}${os.servico ? ' (' + os.servico + ')' : ''} está pronto para retirada na Impresilk. 🛍`;
      window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank');
      // Registra o aviso (evita avisar 2x em tablet compartilhado).
      if (podeEditar()) {
        os.avisadoEm = nowISO(); os.avisadoPor = STATE.user.nome;
        os.atualizadoEm = nowISO(); os.atualizadoPor = STATE.user.nome;
        STORE.saveOS(os);
        renderActiveTab();
      }
    };
  });
  // Botões de etapa do card: abrem o modal direto no bloco escolhido.
  $$('[data-etapa-os]', container).forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      const os = STORE.getOS(b.dataset.etapaOs);
      if (os) openModal(os, b.dataset.etapaBloco);
    };
  });
  // CTA dinâmico (próximo passo): abre a O.S no bloco relevante da etapa.
  /* O PRÓXIMO PASSO AGE quando a ação é de um toque. Antes, "✓ Liberar PCP"
     e "▶ Cliente liberou" só abriam a ficha -- o botão dizia uma coisa e fazia
     outra, e o "liberou" daqui nem fechava o período parado. */
  $$('[data-cta-os]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); agirProximoPasso(b.dataset.ctaOs, b.dataset.ctaAcao); };
  });
  $$('[data-erp-baixa]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); erpConfirmarBaixa(b.dataset.erpBaixa); };
  });
  $$('[data-erp-saldo-lista]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); if (typeof abrirListaErpSaldo === 'function') abrirListaErpSaldo(); };
  });
  $$('[data-erp-conferi]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); erpConferi(b.dataset.erpConferi); };
  });
  // Menu Etapa do card (ver etapasDoCard).
  $$('[data-etapa-acao]', container).forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); moverEtapa(b.dataset.etapaId, b.dataset.etapaAcao); };
  });
  /* Recolhido do card fica como o usuário deixou. O sync redesenha a lista a
     cada poucos segundos e fechava o que ele tinha acabado de abrir. */
  $$('details[data-card-det]', container).forEach(d => {
    d.ontoggle = () => {
      const card = d.closest('[data-os-id]'); if (!card) return;
      const k = card.dataset.osId + ':' + d.dataset.cardDet;
      STATE._cardsAbertos = STATE._cardsAbertos || new Set();
      if (d.open) STATE._cardsAbertos.add(k); else STATE._cardsAbertos.delete(k);
    };
  });
  // Alternar tipo Interno/Externo direto no card (triagem rápida).
  $$('[data-toggle-tipo]', container).forEach(b => {
    b.onclick = (e) => {
      e.stopPropagation();
      const os = STORE.getOS(b.dataset.toggleTipo);
      if (!os) return;
      const novo = isInterno(os) ? 'externo' : 'interno';
      os.tipo = novo;
      os.atualizadoEm = nowISO();
      os.atualizadoPor = STATE.user.nome;
      registrarEtapa(os);
      STORE.saveOS(os);
      toast(`Pedido marcado como ${novo === 'interno' ? 'Cliente retira 🏬' : 'Externo 🚚'}`, 'success');
      renderActiveTab();
    };
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   ETAPA NO CARD
   ─────────────────────────────────────────────────────────────────────────
   Pedido do dono (23/09/2026): "no card tem que ter a opção de vincular as
   etapas do painel esquerdo, parado cliente etc".

   As abas da esquerda não são uma etiqueta gravada na O.S.: cada uma é o que
   os campos dizem (liberada pelo PCP, programada, saiu, voltou, finalizou).
   Uma etiqueta "etapa" solta mentiria no primeiro campo que mudasse. Então
   mover pelo card é fazer a AÇÃO que leva até lá:
     - o que é seguro num toque acontece no toque, diz para onde a O.S. foi e
       oferece Desfazer (liberar do PCP, voltar ao PCP, parado, cliente liberou);
     - o que precisa de dado (data, saída, retrabalho, finalização) abre a ficha
       no bloco certo, ou o finalizar do card, que já confere o checklist.
   Opção indisponível continua na lista e diz por quê: botão que some ensina
   que a função não existe.
   ══════════════════════════════════════════════════════════════════════════ */
/* O QUE O ERP MUDOU E AINDA NÃO FOI CONFERIDO. Mesma régua do servidor
   (pedeConferencia): valor que chegou pela primeira vez e o valor em R$ não
   pedem conferência. Assim os selos acesos pela carga de 14/09 apagam sem
   ninguém precisar gravar nada em produção. */
const ERP_ROTULO = { cliente: 'Cliente', servico: 'Serviço', vendedor: 'Vendedor', dataEntrada: 'Entrada', cnpjCpf: 'CNPJ/CPF', valorTotal: 'Valor' };
/* SITUAÇÃO DO ERP no card (statusERP, gravada pela importação horária). */
const ERP_SITUACAO = { PRODUCAO: 'em produção', PENDENTE: 'pendente', PAUSADO: 'pausada', CONCLUIDO: 'produção concluída' };
function erpSituacaoTxt(os) { return os && ERP_SITUACAO[os.statusERP] ? 'ERP: ' + ERP_SITUACAO[os.statusERP] : ''; }
/* O ERP FECHOU uma O.S. em que alguém já trabalhou: a conciliação não fecha
   mais sozinha, deixa a marca erpSaiuDaCarteiraEm. A gestão confirma a baixa
   num toque (com justificativa carimbada, como toda baixa sem foto de retorno)
   ou segue o fluxo normal e finaliza quando terminar. */
/* ERP DIZ ENTREGUE E O PCP TEM SALDO (revisão da E7). Com entrega parcial
   marcada, o card NÃO oferece "Confirmar baixa": ela finalizava a O.S. como
   "fora da carteira aberta", com itens a entregar numa O.S. finalizada e o
   Lançar pondo o dia do toque. No lugar, o mesmo aviso da ficha, nos dois
   caminhos do ERP (a marca da baixa e a carteira), com o link para a lista
   de Entregas, onde a gestão decide (casa.js, erpSaldoNaOS). */
const erpSaldoDoCard = os => typeof erpSaldoNaOS === 'function' ? erpSaldoNaOS(os) : null;
/* CANCELADA NO PCP (revisão da junção F16+E7): nem "Confirmar baixa" (ela
   finalizava a O.S. cancelada, e desfazer o cancelamento deixava o saldo
   preso numa O.S. finalizada) nem o aviso da E7 (a lista de Entregas não
   mostra a cancelada). A saída da carteira fica dita, sem botão; o aviso
   volta quando o cancelamento é desfeito. */
function erpFechouHTML(os) {
  if (!os || os.finalizadaEm) return '';
  if (canceladaNaTela(os)) {
    return os.erpSaiuDaCarteiraEm ? `<div class="card-erp-conferir card-erp-fechou"><div><b>O ERP fechou esta O.S.</b> em ${esc(fmtDataBR(os.erpSaiuDaCarteiraEm))} (saiu da carteira aberta). Ela está cancelada no PCP: desfaça o cancelamento na ficha para decidir.</div></div>` : '';
  }
  const saldo = erpSaldoDoCard(os);
  if (saldo) return erpSaldoAvisoHTML(saldo);
  if (!os.erpSaiuDaCarteiraEm) return '';
  const pode = ['admin', 'pcp'].includes(STATE.user && STATE.user.papel) && (typeof podeEditar !== 'function' || podeEditar());
  return `<div class="card-erp-conferir card-erp-fechou"><div><b>O ERP fechou esta O.S.</b> em ${esc(fmtDataBR(os.erpSaiuDaCarteiraEm))} (saiu da carteira aberta). Se o serviço terminou, confirme a baixa; se não, siga e finalize quando terminar.</div>${pode ? `<button type="button" class="btn-ghost card-erp-ok" data-erp-baixa="${esc(os.id)}">Confirmar baixa</button>` : ''}</div>`;
}
function erpConfirmarBaixa(id) {
  const os = STORE.getOS(id);
  if (!os || os.finalizadaEm || !os.erpSaiuDaCarteiraEm) return;
  if (!['admin', 'pcp'].includes(STATE.user && STATE.user.papel)) { toast('Só a gestão do PCP confirma a baixa do ERP.', 'error'); return; }
  // O card desenhado antes do cancelamento (revisão da junção F16+E7): a cancelada não confirma a baixa.
  if (canceladaNaTela(os)) { toast(`O.S ${os.numero || ''} cancelada pelo PCP: para decidir a baixa, desfaça o cancelamento na ficha.`, 'error'); renderActiveTab(); return; }
  // O card desenhado antes da marca parcial chegar: relida, a O.S. vai para a decisão em Entregas.
  if (erpSaldoDoCard(os)) { toast(`A O.S ${os.numero || ''} tem entrega parcial marcada: decida em Entregas, na lista "ERP diz entregue, PCP tem saldo".`, 'error'); renderActiveTab(); return; }
  if (!confirm(`Confirmar a baixa do ERP da O.S ${os.numero || ''}? Ela vai para Finalizados como "Baixa do ERP" e a entrega fica para lançar em Entregas.`)) return;
  const quem = STATE.user.nome, agora = nowISO();
  const antes = JSON.parse(JSON.stringify({ finalizadaEm: os.finalizadaEm || '', finalizadoPor: os.finalizadoPor || '', baixaAutoERP: os.baixaAutoERP || null, justificativaConclusao: os.justificativaConclusao || '', historico: os.historico || [] }));
  os.finalizadaEm = agora;
  os.finalizadoPor = 'Mubisys · baixa confirmada por ' + quem;
  os.baixaAutoERP = { em: agora, status: 'FORA DA CARTEIRA ABERTA', confirmadoPor: quem };
  os.justificativaConclusao = 'Encerrada no ERP (saiu da carteira aberta); baixa confirmada pela gestão.';
  os.atualizadoEm = agora; os.atualizadoPor = quem;
  registrarEtapa(os); STORE.saveOS(os); renderActiveTab();
  toastDesfazer(`Baixa do ERP confirmada · O.S ${os.numero || ''}`, () => {
    const atual = STORE.getOS(id); if (!atual) return;
    atual.finalizadaEm = antes.finalizadaEm; atual.finalizadoPor = antes.finalizadoPor; atual.justificativaConclusao = antes.justificativaConclusao;
    if (antes.baixaAutoERP) atual.baixaAutoERP = antes.baixaAutoERP; else delete atual.baixaAutoERP;
    atual.historico = antes.historico;
    atual.atualizadoEm = nowISO(); atual.atualizadoPor = quem;
    STORE.saveOS(atual); renderActiveTab(); toast('Desfeito', 'success');
  });
}
function erpMudancasAConferir(os) {
  if (!os || !os.erpConferirEm) return [];
  const desde = os.erpConferidoEm || '';
  const pede = a => a && a.campo !== 'valorTotal' && a.antes != null && String(a.antes).trim() !== '';
  return (os.erpAlteracoes || []).filter(h => String(h.em || '') > desde).flatMap(h => (h.campos || []).filter(pede).map(c => ({ ...c, em: h.em })));
}
function erpConferirHTML(os) {
  const m = erpMudancasAConferir(os);
  if (!m.length) return '';
  const pode = ['admin', 'pcp'].includes(STATE.user && STATE.user.papel) && (typeof podeEditar !== 'function' || podeEditar());
  return `<div class="card-erp-conferir"><div><b>O ERP mudou</b> ${m.slice(-3).map(c => `${esc(ERP_ROTULO[c.campo] || c.campo)}: <s>${esc(c.antes)}</s> → ${esc(c.depois)}`).join(' · ')}</div>${pode ? `<button type="button" class="btn-ghost card-erp-ok" data-erp-conferi="${esc(os.id)}">✓ Conferi</button>` : ''}</div>`;
}
function erpConferi(id) {
  const os = STORE.getOS(id);   // relê: o card pode estar velho
  if (!os || !os.erpConferirEm) return;
  if (!['admin', 'pcp'].includes(STATE.user && STATE.user.papel)) { toast('Só a gestão do PCP dá a mudança do ERP por conferida.', 'error'); return; }
  os.erpConferiuSelo = os.erpConferirEm;   // qual selo foi visto: o servidor só apaga esse
  os.erpConferirEm = ''; os.erpConferidoEm = nowISO(); os.erpConferidoPor = STATE.user.nome;   // o servidor recarimba pelo crachá
  os.atualizadoEm = nowISO(); os.atualizadoPor = STATE.user.nome;
  STORE.saveOS(os);
  renderActiveTab();
  // Sem "Desfazer": o servidor não deixa o aparelho reacender o selo, e um
  // desfazer que só valesse aqui sumiria calado na próxima sincronização.
  toast('Mudança do ERP conferida', 'success');
}

/* "Quem resolveu" alimenta o gráfico Retrabalho por técnico. Em O.S. finalizada
   a ficha está travada, então a pergunta vem aqui, antes de gravar. */
function escolherQuemResolveu(os, aoEscolher) {
  const velho = document.getElementById('quem-resolveu-box'); if (velho) velho.remove();
  // Pessoas (ID quando há ficha), sem repetir quem aparece com dois nomes.
  const vistos = new Set();
  const nomes = [...OPERACAO.equipe(os), ...((STORE.getCFG().instaladores) || [])].map(n => String(n || '').trim()).filter(Boolean)
    .filter(n => { const k = OPERACAO.chavePessoa(n); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map(n => ({ valor: OPERACAO.idPessoa(n) || n, rotulo: OPERACAO.nomePessoa(n) }));
  const box = document.createElement('div');
  box.id = 'quem-resolveu-box';
  box.className = 'wpp-picker-overlay';
  box.innerHTML = `<div class="wpp-picker retrab-box" role="dialog" aria-modal="true" aria-label="Quem resolveu o retrabalho">
      <div class="wpp-picker-head"><strong>Quem resolveu o retrabalho da O.S ${esc(os.numero || '')}?</strong><button class="modal-close" data-qr-fechar>×</button></div>
      <div class="wpp-picker-body"><p class="text-muted" style="font-size:.8rem;margin-bottom:8px">Conta no gráfico "Retrabalho por técnico".</p>
      <div class="quem-resolveu-lista">${nomes.map(n => `<button type="button" class="btn-ghost" data-qr="${esc(n.valor)}">${esc(n.rotulo)}</button>`).join('')}<button type="button" class="btn-ghost" data-qr="">Não sei</button></div></div>
    </div>`;
  document.body.appendChild(box);
  const fechar = () => box.remove();
  box.querySelector('[data-qr-fechar]').onclick = fechar;
  box.querySelectorAll('[data-qr]').forEach(b => { b.onclick = () => { fechar(); aoEscolher(b.dataset.qr); }; });
}

// O botão "próximo passo" faz o que diz -- o mesmo no card e na Execução.
function agirProximoPasso(id, acao) {
  const os = STORE.getOS(id);
  if (!os) return;
  if (acao === 'pcp') return moverEtapa(os.id, 'liberar');
  if (acao === 'liberou') return moverEtapa(os.id, 'liberou');
  if (acao === 'confirmar' || acao === 'agenda') return openModal(os, 'agenda');
  if (acao === 'saida' || acao === 'exec') return openModal(os, 'exec');
  if (acao === 'finalizar') return finalizarServicoDoCard(os.id);
  openModal(os);
}

function etapasDoCard(os) {
  const interno = isInterno(os), fin = !!os.finalizadaEm;
  const lib = !!os.liberadoPCP, parado = OPERACAO.paradoNoCliente(os);
  const agenda = OPERACAO.agendaCompleta(os);
  const saiu = !!(os.horaSaida || os.saidaEm), voltou = !!(os.horaRetorno || os.retornoEm);
  const st = calcStatus(os);
  const filhasRetrab = filhasRetrabDe(os);
  const retrab = retrabPendente(os);
  const filhaAberta = filhasRetrab.find(f => !f.finalizadaEm);
  /* O.S. CANCELADA PELO PCP (revisão da F16): o menu não oferece "Registrar
     saída" nem "Finalizar", como o celular; a ficha não tem "Finalizar" nem
     "Cliente retirou" (finalizarDaFicha recusa, revisão da junção F16+E7) e o
     aviso do ERP não oferece "Confirmar baixa" (erpFechouHTML). A equipe que
     já saiu ainda abre a execução (para registrar a volta). */
  const canc = !fin && canceladaNaTela(os);
  const MOTIVO_CANC = 'Cancelada pelo PCP: para seguir, desfaça o cancelamento na ficha.';
  const L = [];
  // Equipe escalada numa O.S. não liberada não a vê no espelho (o espelho só
  // lista liberadas): dito aqui, para ninguém esperar a equipe aparecer.
  const escaladaInvisivel = !fin && !lib && OPERACAO.equipe(os).length > 0;
  const sitERP = erpSituacaoTxt(os);
  L.push({ aba: 'pcp', icone: '📋', nome: 'PCP', sub: (escaladaInvisivel ? 'aguardando produção · a equipe escalada ainda não vê esta O.S.' : 'aguardando produção') + (sitERP && !fin ? ' · ' + sitERP : ''), atual: !fin && !lib,
    acao: !fin && lib && !(saiu && !voltou) ? 'voltar' : '', rotulo: '↩ Voltar ao PCP',
    motivo: fin ? 'Finalizada: para reabrir, use a ficha.' : (lib && saiu && !voltou ? 'A equipe saiu e não voltou: registre o retorno antes.' : '') });
  if (interno) {
    L.push({ aba: 'pronto', icone: '🛍', nome: 'Pronto p/ retirada', sub: 'aguardando o cliente', atual: !fin && lib,
      acao: !fin && !lib ? 'liberar' : '', rotulo: '✓ Liberar do PCP', motivo: fin ? 'Já foi retirado.' : '' });
  } else {
    const destino = !lib ? STATUS_LABEL[OPERACAO.status({ ...os, liberadoPCP: true })] : '';
    L.push({ aba: 'instalacao', icone: '🚚', nome: 'Instalação', sub: lib && !parado && !saiu && !fin ? statusLabelDe(os, st) : 'programar e confirmar',
      atual: !fin && lib && !parado && !saiu,
      acao: fin || saiu ? '' : (!lib ? 'liberar' : parado ? 'liberou' : 'programar'),
      rotulo: !lib ? '✓ Liberar do PCP' : parado ? '▶ Cliente liberou' : (agenda ? '📅 Reprogramar' : '📅 Programar'),
      dica: !lib && destino ? 'vai para ' + destino : (parado ? 'volta para a fila de programar' : ''),
      motivo: fin ? 'Finalizada.' : saiu ? 'A equipe já saiu.' : '' });
    L.push({ aba: 'parado', icone: '⏸', nome: 'Parado Cliente', sub: 'o cliente ainda não liberou', atual: parado,
      acao: !parado && !fin && !saiu && !agenda ? 'parado' : '', rotulo: '⏸ Marcar parado',
      dica: !lib ? 'libera do PCP junto' : '',
      motivo: parado ? '' : fin ? 'Finalizada.' : saiu ? 'A equipe já saiu.' : agenda ? 'Tem data marcada: tire a data na programação para marcar parado.' : '' });
    L.push({ aba: 'execucao', icone: '⚡', nome: 'Execução', sub: saiu && !fin ? (voltou ? 'voltou · conferir e finalizar' : 'equipe na rua') : 'saída e retorno', atual: saiu && !fin,
      acao: fin || !lib || !agenda || (canc && !saiu) ? '' : 'exec', rotulo: saiu ? '🔧 Abrir execução' : '🚗 Registrar saída',
      motivo: fin ? 'Finalizada.' : canc && !saiu ? MOTIVO_CANC : !lib ? 'Libere do PCP primeiro.' : !agenda ? 'Programe a data primeiro.' : '' });
  }
  /* Retrabalho pendente sai daqui com "resolvido" -- inclusive em O.S.
     finalizada, onde a ficha travada não deixava preencher a data. */
  /* Retrabalho: com correção em O.S. filha, quem resolve é a filha (a mesma
     régua da aba Retrabalho). Retirada não tem campo de retrabalho de
     instalação: a ficha dela só tem PCP e Itens. */
  L.push({ aba: 'retrabalho', icone: '🔧', nome: 'Retrabalho',
    sub: filhaAberta ? `correção na O.S ${filhaAberta.numero || ''} (aberta)` : (retrab ? 'em aberto' : 'refazer parte do serviço'), atual: retrab,
    acao: filhaAberta ? '' : retrab ? 'resolver' : (fin || interno ? '' : 'retrabalho'),
    rotulo: retrab ? '✓ Retrabalho resolvido' : '🔴 Registrar retrabalho',
    dica: retrab && !filhaAberta ? 'sai da vista Retrabalho' : '',
    motivo: filhaAberta ? 'Resolve quando a O.S. de correção for finalizada.' : (!retrab && interno ? 'Retirada não tem retrabalho de instalação.' : (fin && !retrab ? 'Finalizada: retrabalho novo vira O.S. (aba Retrabalho).' : '')) });
  L.push({ aba: 'finalizados', icone: interno ? '📦' : '🏁', nome: interno ? 'Retirado' : 'Finalizados', sub: fin ? statusLabelDe(os, st) : canc ? (os.erpSaiuDaCarteiraEm ? 'o ERP já fechou esta O.S.' : 'confere o checklist antes') : erpSaldoDoCard(os) ? 'o ERP diz entregue e o PCP tem saldo: veja o aviso acima' : (os.erpSaiuDaCarteiraEm ? 'o ERP já fechou: confirme a baixa no aviso acima' : 'confere o checklist antes'), atual: fin,
    acao: fin || canc ? '' : 'finalizar', rotulo: interno ? '📦 Cliente retirou' : '🏁 Finalizar', motivo: canc ? MOTIVO_CANC : '' });
  return L;
}
function etapaCardHTML(os) {
  const etapas = etapasDoCard(os);
  const atual = etapas.filter(e => e.atual).map(e => e.nome).join(' + ') || 'sem etapa';
  const pode = typeof podeEditar !== 'function' || podeEditar();
  const aberto = STATE._cardsAbertos && STATE._cardsAbertos.has(os.id + ':etapa');
  const linha = e => {
    const botao = e.acao && pode
      ? `<button type="button" class="btn-ghost card-etapa-acao" data-etapa-acao="${e.acao}" data-etapa-id="${esc(os.id)}">${esc(e.rotulo)}</button>${e.dica ? `<small class="card-etapa-dica">${esc(e.dica)}</small>` : ''}`
      : (e.acao && !pode ? '<small class="card-etapa-motivo">Somente leitura.</small>' : (e.motivo ? `<small class="card-etapa-motivo">${esc(e.motivo)}</small>` : ''));
    return `<li class="${e.atual ? 'atual' : ''}"><span class="card-etapa-nome"><span aria-hidden="true">${e.icone}</span> <b>${esc(e.nome)}</b>${e.atual ? '<span class="card-etapa-aqui">está aqui</span>' : ''}<small>${esc(e.sub || '')}</small></span><span class="card-etapa-lado">${botao}</span></li>`;
  };
  return `<details class="card-etapa" data-card-det="etapa" ${aberto ? 'open' : ''}><summary><span class="card-etapa-rot">Etapa</span> <b>${esc(atual)}</b><span class="card-etapa-mover">mover ▾</span></summary><ul class="card-etapa-menu">${etapas.map(linha).join('')}</ul></details>`;
}
function moverEtapa(id, acao, opcoes = {}) {
  const os = STORE.getOS(id);   // relê: o card pode ter sido desenhado antes do último sync
  if (!os) return;
  if (typeof podeEditar === 'function' && !podeEditar()) { toast('Seu acesso é somente leitura.', 'error'); return; }
  if (STATE._cardsAbertos) STATE._cardsAbertos.delete(id + ':etapa');
  // Cancelada pelo PCP (revisão da F16): o menu desenhado antes do último sync não registra saída nem finaliza.
  if (!os.finalizadaEm && canceladaNaTela(os) && (acao === 'finalizar' || (acao === 'exec' && !(os.horaSaida || os.saidaEm)))) {
    toast(`O.S ${os.numero || ''} cancelada pelo PCP: para seguir, desfaça o cancelamento na ficha.`, 'error');
    return;
  }
  // O que precisa de dado abre a ficha no bloco certo.
  if (acao === 'programar') return openModal(os, 'agenda');
  if (acao === 'exec' || acao === 'retrabalho') return openModal(os, 'exec');
  if (acao === 'finalizar') return finalizarServicoDoCard(id);
  if (acao === 'resolver' && !os.resolvidoPor && !opcoes.quemResolveu) {
    return escolherQuemResolveu(os, nome => moverEtapa(id, 'resolver', { quemResolveu: nome || '(não informado)' }));
  }
  const campos = ['liberadoPCP', 'aptoPor', 'aptoEm', 'paradoClienteEm', 'paradoClientePor', 'paradoClienteLog', 'dataResolvido', 'resolvidoPor', 'retrabalhoResolvidoMarca', 'historico'];
  const antes = JSON.parse(JSON.stringify(Object.fromEntries(campos.map(k => [k, os[k] === undefined ? null : os[k]]))));
  const quem = (STATE.user && STATE.user.nome) || '';
  const agora = nowISO();
  const saiuSemVoltar = (os.horaSaida || os.saidaEm) && !(os.horaRetorno || os.retornoEm);
  let msg = '';
  if (acao === 'liberar') {
    if (os.liberadoPCP || os.finalizadaEm) return;
    os.liberadoPCP = true; os.aptoPor = quem; os.aptoEm = agora;
    msg = `O.S ${os.numero || ''} liberada do PCP → ${statusLabelDe(os, calcStatus(os))}`;
  } else if (acao === 'voltar') {
    if (!os.liberadoPCP || os.finalizadaEm) return;
    if (saiuSemVoltar) { toast('A equipe saiu e não voltou: registre o retorno antes de voltar ao PCP.', 'error'); return; }
    if (!confirm(`Voltar a O.S ${os.numero || ''} para o PCP (aguardando produção)?${OPERACAO.agendaCompleta(os) ? ' A programação fica guardada.' : ''}`)) return;
    OPERACAO.fecharParado(os, agora, quem, 'voltou ao PCP');
    os.liberadoPCP = false; os.aptoPor = ''; os.aptoEm = '';
    msg = `O.S ${os.numero || ''} voltou para o PCP · aguardando produção`;
  } else if (acao === 'parado') {
    if (isInterno(os) || os.finalizadaEm || OPERACAO.paradoNoCliente(os) || OPERACAO.agendaCompleta(os) || os.horaSaida || os.saidaEm) return;
    const liberouJunto = !os.liberadoPCP;
    if (liberouJunto) { os.liberadoPCP = true; os.aptoPor = quem; os.aptoEm = agora; }
    os.paradoClienteEm = agora; os.paradoClientePor = quem;
    msg = `O.S ${os.numero || ''} parada no cliente${liberouJunto ? ' · liberada do PCP junto' : ''}`;
  } else if (acao === 'resolver') {
    _filhasRetrab = null;
    if (!retrabPendente(os) || filhasRetrabDe(os).length) return;
    // "Quem resolveu" é o técnico (alimenta o gráfico por técnico): não recebe
    // o nome de quem marcou. Quem marcou fica no carimbo próprio.
    os.dataResolvido = todayISO(); os.retrabalhoResolvidoMarca = { em: agora, por: quem };
    if (!os.resolvidoPor && opcoes.quemResolveu && opcoes.quemResolveu !== '(não informado)') os.resolvidoPor = opcoes.quemResolveu;
    msg = `Retrabalho da O.S ${os.numero || ''} resolvido${os.resolvidoPor ? ' por ' + OPERACAO.nomePessoa(os.resolvidoPor) : ''}`;
  } else if (acao === 'liberou') {
    if (!OPERACAO.fecharParado(os, agora, quem, 'cliente liberou')) return;
    msg = `Cliente liberou · O.S ${os.numero || ''} volta para programar`;
  } else return;
  os.atualizadoEm = agora; os.atualizadoPor = quem;
  registrarEtapa(os);
  STORE.saveOS(os);
  renderActiveTab();
  toastDesfazer(msg, () => {
    const atual = STORE.getOS(id); if (!atual) return;
    // Devolve os campos E o histórico de etapas como estavam: registrar uma
    // etapa nova aqui faria a ficha dizer "0d nesta etapa" numa O.S. parada há
    // semanas (revisão de 23/09/2026).
    for (const k of campos) { if (antes[k] === null) delete atual[k]; else atual[k] = antes[k]; }
    atual.atualizadoEm = nowISO(); atual.atualizadoPor = quem;
    STORE.saveOS(atual);
    renderActiveTab();
    toast('Desfeito', 'success');
  });
}

/* Os 'desfeito' das marcas que a finalização pelo card criou (`criadas`,
   de marcarSaldoNaFinalizacao), conferidos pelo motor na O.S. como ela vai
   ficar: sem a finalização (o motor recusa marca em O.S. finalizada; o
   servidor aceita reabrir e desfazer na mesma gravação). Marca que não está
   mais valendo (o servidor recusou, alguém já desfez) fica de fora. Tudo ou
   nada: se um não passa, nada muda e a O.S. continua finalizada. */
function desfeitosDaFinalizacao(os, criadas) {
  const lista = [];
  if (!temMotorEntrega() || !os || !Array.isArray(os.itens)) return { erro: '', lista };
  const hoje = hojeEntrega(), papel = papelEntrega(), ctxOS = { ...os, finalizadaEm: '' };
  for (const c of criadas) {
    const it = itemDoDraft(os.itens, c.idx, uidItemOk(c.uid) ? c.uid : '');
    if (!it || !ENTREGA_ITEM.eventosAtivos(it).some(e => idMarca(e) === c.id)) continue;
    const ev = { id: novoIdMarca(), tipo: 'desfeito', dia: hoje, alvo: c.id, motivo: 'Finalização desfeita pelo card', por: String((STATE.user || {}).nome || ''), em: nowISO() };
    const v = ENTREGA_ITEM.validarEvento(ev, it, { papel, os: ctxOS, hoje });
    if (!v.ok) return { erro: `Não deu para desfazer a marca do ${rotuloItemEntrega(it)}: ${v.erro} A O.S. continua finalizada.`, lista: [] };
    lista.push([it, v.evento]);
  }
  return { erro: '', lista };
}
// Finaliza a O.S a partir do card. Se faltar algum requisito, abre o modal
// para o usuário completar (foto de check‑in, confirmação, etc.).
function finalizarServicoDoCard(osId) {
  const os = STORE.getOS(osId);
  if (!os) return;
  // Cancelada pelo PCP (revisão da F16): não finaliza pelo card.
  if (!os.finalizadaEm && canceladaNaTela(os)) { toast(`O.S ${os.numero || ''} cancelada pelo PCP: para seguir, desfaça o cancelamento na ficha.`, 'error'); return; }
  const faltas = validarFinalizacao(os);
  if (faltas.length) {
    toast('Para finalizar, falta: ' + faltas.map(faltaNaTela).join(', '), 'error');
    openModal(os, etapaParaFinalizar(os));   // a ficha abre na etapa da primeira falta (F23)
    finalizarRecusadoNaFicha();               // e as faltas aparecem ao lado dos campos (revisão da F23)
    return;
  }
  /* O saldo da entrega por item vem antes (E4): "Manter aberta" não grava
     finalizadaEm. Depois da pergunta a O.S. é RELIDA do STORE: o diálogo
     pode ter durado um pull, e gravar o objeto de antes atropelaria. */
  finalizarComSaldo(os, escolha => {
    const alvo = STORE.getOS(osId) || os;
    /* O RETRATO DO RETRABALHO É DE ANTES DA PERGUNTA (revisão da F24, M1): a
       lista de campos já tinha a resposta, mas o retrato era tirado depois
       dela, e o Desfazer devolvia a resposta dada. */
    const antesPergunta = fotoCampos(alvo, CAMPOS_RETRAB_DESFAZER);
    const concluir = () => {
      // Um toque no card finaliza: a volta também é de um toque (a lista se
      // redesenha com o sync e o dedo acerta o card do lado).
      const campos = ['finalizadaEm', 'finalizadoPor', 'checkout', 'historico', 'retrabalhoPerguntado', 'retrabalho', 'problema', 'etapaOrigem', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho'];
      const antes = { ...JSON.parse(JSON.stringify(Object.fromEntries(campos.map(k => [k, alvo[k] === undefined ? null : alvo[k]])))), ...antesPergunta };
      const marcaRetrabMudou = CAMPOS_MARCA_RETRAB.some(k => canonF24(antes[k]) !== canonF24(alvo[k]));
      const m = escolha === 'marcar' ? marcarSaldoNaFinalizacao(alvo) : { erro: '', marcadas: 0, eventos: [] };
      if (m.erro) { toast(m.erro, 'error'); return; }
      aplicarFinalizacao(alvo);
      alvo.atualizadoEm = nowISO();
      alvo.atualizadoPor = STATE.user.nome;
      registrarEtapa(alvo);
      STORE.saveOS(alvo);
      renderActiveTab();
      // Quem declara (montagem com senha) não diz "marcados" (revisão da E5).
      const extra = !m.marcadas ? '' : papelDeclara()
        ? ` · ${m.marcadas} ${m.marcadas === 1 ? 'item declarado' : 'itens declarados'} pela equipe hoje`
        : ` · ${m.marcadas} ${m.marcadas === 1 ? 'item marcado' : 'itens marcados'} ${m.quando || 'hoje'}`;
      const msg = (isInterno(alvo) ? 'Retirada registrada 📦' : 'Serviço finalizado 🏁') + extra;
      /* O DESFAZER DE UM TOQUE (revisão da E4) volta a finalização E as marcas
         que ela criou: sem isso a O.S. reabria com o saldo "entregue hoje",
         valendo R$. A gestão (admin e pcp) desfaz marca: cada marca criada
         ganha um 'desfeito', na mesma gravação que tira o finalizadaEm. Quem
         não desfaz marca (a operação) não recebe o Desfazer de um toque
         quando a finalização marcou saldo. Sem marca criada, como antes. */
      const criadas = Array.isArray(m.eventos) ? m.eventos : [];
      // Quem não é da gestão não desmarca nem muda o retrabalho no servidor (guardarRetrabalho): sem o Desfazer de um toque.
      const gestao = ['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''));
      if ((criadas.length && !podeMarcarEntrega('desfeito')) || (marcaRetrabMudou && !gestao)) { toast(msg + '. Para desfazer, fale com o PCP.', 'success'); return; }
      const nOS = `O.S ${alvo.numero || ''}`.trim();
      toastDesfazer(msg, () => {
        const atual = STORE.getOS(osId); if (!atual) return;
        const d = criadas.length ? desfeitosDaFinalizacao(atual, criadas) : { erro: '', lista: [] };
        if (d.erro) { toast(d.erro, 'error'); return; }
        for (const k of Object.keys(antes)) { if (antes[k] === null) delete atual[k]; else atual[k] = antes[k]; }
        for (const [it, ev] of d.lista) it.entregas = (Array.isArray(it.entregas) ? it.entregas : []).concat(ev);
        atual.atualizadoEm = nowISO(); atual.atualizadoPor = STATE.user.nome;
        STORE.saveOS(atual); renderActiveTab();
        toast(d.lista.length ? `Desfeito: a finalização e ${d.lista.length} ${d.lista.length === 1 ? 'marca de entrega' : 'marcas de entrega'} da ${nOS}` : `Desfeito: a finalização da ${nOS}`, 'success');
      }, { chave: osId + '|finalizar' });
    };
    // Retirada não é instalação: sem a pergunta. Instalação: sempre.
    if (isInterno(alvo)) concluir(); else perguntarRetrabalho(alvo, concluir);
  });
}

function applyFilter(list, busca) {
  if (!busca) return list;
  const b = busca.toLowerCase();
  return list.filter(os =>
    String(os.numero).toLowerCase().includes(b) ||
    String(os.cliente).toLowerCase().includes(b) ||
    String(os.endereco).toLowerCase().includes(b) ||
    String(os.servico).toLowerCase().includes(b)
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: PCP
   ══════════════════════════════════════════════════════════════════════════ */
// Ordenações do PCP.
const PCP_SORTS = {
  entrega: { label: 'Entrega (mais próxima)', fn: (a, b) => (dataEntregaOS(a) || '9999-12-31').localeCompare(dataEntregaOS(b) || '9999-12-31') },
  pedido:  { label: 'Pedido (mais recente)',  fn: (a, b) => (b.dataEntrada || '0000-00-00').localeCompare(a.dataEntrada || '0000-00-00') },
  empresa: { label: 'Tempo na empresa',        fn: (a, b) => (a.dataEntrada || '9999-12-31').localeCompare(b.dataEntrada || '9999-12-31') }
};

// Dias desde a finalização (a partir da data LOCAL, ignorando a hora).
function diasDesdeFinal(os) {
  if (!os || !os.finalizadaEm) return null;
  return diasDesde(os.finalizadaEm);
}

// Lista-base do PCP conforme a vista escolhida:
//  - ''           → ativos: em aberto + finalizadas recentes (<7 dias — o chip
//                    Finalizada as mostra; "Em aberto" as esconde);
//  - 'retrabalho' → O.S marcadas como retrabalho ainda em aberto;
//  - 'arquivados' → finalizadas há 1 semana ou mais (saem da vista Ativos).
// Arquivada = marcada manualmente (arquivadaEm) OU finalizada há 7+ dias.
// Só O.S FINALIZADA pode estar arquivada — solta retroativamente qualquer
// reaberta que tenha ficado com arquivadaEm gravado (dado antigo preso).
function estaArquivada(o) {
  if (!o.finalizadaEm) return false;
  if (o.arquivadaEm) return true;
  const d = diasDesdeFinal(o);
  return d != null && d >= 7;
}

function pcpBaseList() {
  const all = STORE.getAllOS().slice();
  if (STATE.pcpVista === 'retrabalho') return all.filter(retrabPendente);
  /* A MESMA REGUA DO CARD, nao uma parecida. Filtrar so por `paradoClienteEm`
     pareceria igual e criaria fantasma: a O.S marcada e depois agendada ficaria
     nesta vista para sempre, e ninguem saberia como tirar -- o botao de
     desmarcar nem aparece mais quando ja ha agenda. `paradoNoCliente` ja
     resolve isso (exige externo, liberado, sem agenda e nao finalizada), e e a
     mesma funcao que o selo e o proximo passo usam. Duas reguas para o mesmo
     estado e como a tela e o servidor discordarem: um dos dois esta mentindo. */
  if (STATE.pcpVista === 'parado') return all.filter(o => OPERACAO.paradoNoCliente(o));
  if (STATE.pcpVista === 'voltas') return voltasDoRecorte().lista.flatMap(g => g.os);
  if (STATE.pcpVista === 'arquivados') {
    // Aparelho (janela local) + o que a busca sob demanda já trouxe do servidor.
    const vistos = new Set();
    return all.concat(STORE.historico ? STORE.historico() : []).filter(o => !vistos.has(o.id) && vistos.add(o.id)).filter(estaArquivada);
  }
  return all.filter(o => !estaArquivada(o));
}

/* ── VISTA ARQUIVADOS: leve de propósito (pedido do dono, 14/09/2026) ──────
   "Pesquisa pelo nome do cliente e número da O.S, chips de ano e mês; o card
   não precisa abrir aqui, até para deixar o sistema mais leve." Então:
   linhas de uma tabela em vez de 563 cards, um recorte por vez (ano + mês),
   e o servidor só é consultado quando o recorte sai da janela local ou
   quando há busca digitada. Tocar na linha abre a O.S normalmente. */
const MESES_ARQ = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
function arqEstado() {
  if (!STATE._arq) {
    const h = hojeISO();
    STATE._arq = { ano: h.slice(0, 4), mes: h.slice(5, 7) };
  }
  return STATE._arq;
}
function arqRecorte() {
  const a = arqEstado();
  if (a.mes) {
    const ultimo = new Date(Number(a.ano), Number(a.mes), 0).getDate();
    return { de: `${a.ano}-${a.mes}-01`, ate: `${a.ano}-${a.mes}-${String(ultimo).padStart(2, '0')}` };
  }
  return { de: `${a.ano}-01-01`, ate: `${a.ano}-12-31` };
}
function arqAnos() {
  const atual = Number(hojeISO().slice(0, 4));
  const fx = STATE._arqFaixa;
  const primeiro = fx && fx.de ? Number(fx.de.slice(0, 4)) : atual;
  const anos = [];
  for (let y = atual; y >= Math.max(primeiro, atual - 15); y--) anos.push(String(y));
  return anos;
}
function arqChipsHTML() {
  const a = arqEstado();
  const hoje = hojeISO();
  const anos = arqAnos().map(y => `<button class="pcp-chip ${a.ano === y ? 'active' : ''}" data-arq-ano="${y}">${y}</button>`).join('');
  const meses = MESES_ARQ.map((m, i) => {
    const mm = String(i + 1).padStart(2, '0');
    const futuro = `${a.ano}-${mm}` > hoje.slice(0, 7);
    return futuro ? '' : `<button class="pcp-chip ${a.mes === mm ? 'active' : ''}" data-arq-mes="${mm}">${m}</button>`;
  }).join('');
  return `<div class="pcp-chips" role="group" aria-label="Ano">${anos}</div>
    <div class="pcp-chips" role="group" aria-label="Mês"><button class="pcp-chip ${a.mes === '' ? 'active' : ''}" data-arq-mes="">Ano inteiro</button>${meses}</div>`;
}
let _arqBuscaTimer = null, _arqChave = '', _arqNotaTxt = '';
// Nota da busca no servidor. O texto fica guardado fora do DOM porque o span
// nasce vazio a cada repintura: sem isso o aviso de lista cortada sumia no
// primeiro toque em outro chip, e a lista incompleta passava por completa.
// O servidor pagina por id, não por data: o corte não traz "as mais antigas".
// Ele procura número, cliente, endereço e serviço (pcp-sync, escopo finalizadas).
function notaServidorTxt(r, q, vazio) {
  if (r.offline) return 'sem rede: só o que está neste aparelho';
  if (r.truncou) return `servidor: só ${r.itens.length} vieram, pode faltar O.S; refine a busca`;
  if (r.itens.length) return `${r.itens.length} do servidor`;
  return q ? 'nada no servidor com esse termo' : vazio;
}
function arqPrecisaDoServidor() {
  const { de } = arqRecorte();
  const dias = (typeof STORE.JANELA_LOCAL_DIAS === 'number') ? STORE.JANELA_LOCAL_DIAS : 60;
  const corte = OPERACAO.somarDias(hojeISO(), -dias);
  return !!String(STATE.filtroBusca || '').trim() || de < corte;
}
function arqBuscar(depois) {
  if (!STORE.buscarHistorico || !arqPrecisaDoServidor()) {
    _arqChave = ''; _arqNotaTxt = '';
    const n = $('#arq-nota'); if (n) n.textContent = '';
    return;
  }
  const q = String(STATE.filtroBusca || '').trim();
  const { de, ate } = q ? { de: '', ate: '' } : arqRecorte();   // busca = histórico inteiro
  const chave = JSON.stringify([de, ate, q]);
  if (chave === _arqChave) return;
  clearTimeout(_arqBuscaTimer);
  _arqBuscaTimer = setTimeout(async () => {
    _arqChave = chave;   // marca antes: a repintura durante a espera não dispara outra busca igual
    const pintar = t => { _arqNotaTxt = t; const n = $('#arq-nota'); if (n) n.textContent = t; };
    pintar('buscando no servidor…');
    let r;
    try { r = await STORE.buscarHistorico({ de, ate, q }); }
    catch (e) {
      // Timeout ou crachá vencido: sem soltar a chave, a nota ficava em
      // "buscando" para sempre e a volta da rede não refazia a busca.
      _arqChave = '';
      pintar('o servidor não respondeu: toque no filtro para tentar de novo');
      return;
    }
    if (r.offline) _arqChave = '';   // sem rede nada foi buscado: a próxima pintura tenta de novo
    pintar(notaServidorTxt(r, q, 'nada mais no servidor'));
    if (r.offline) return;           // lista igual; repintar aqui só giraria em falso
    if (typeof depois === 'function') depois();
  }, q ? 350 : 0);
}
function arqListaHTML(list) {
  const dt = iso => { const d = parseLocalDate(diaLocalISO(iso)); return d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}` : '—'; };
  const linhas = list.map(os => `<tr data-os-id="${esc(os.id)}">
      <td class="num"><strong>${esc(os.numero || '—')}</strong></td>
      <td>${esc(os.cliente || 'Sem cliente')}${os.servico ? `<br><small class="text-muted">${esc(os.servico)}</small>` : ''}</td>
      <td>${osTipo(os) === 'interno' ? '🏬 retira' : '🚚 externa'}</td>
      <td class="num">${dt(os.finalizadaEm)}</td>
      <td>${esc(OPERACAO.equipeTexto(os, ', ') || '—')}</td>
      <td>${os.retrabalho ? '<span class="badge st-retrabalho">retrabalho</span>' : ''}${OPERACAO.encerradaERP(os) ? '<span class="badge st-aguardando_producao" title="Baixa automática do ERP">ERP</span>' : ''}</td>
    </tr>`).join('');
  return `<div class="casa-tabela-wrap"><table class="casa-tabela pcp-arq-tabela">
    <thead><tr><th>O.S</th><th>Cliente · serviço</th><th>Tipo</th><th class="num">Finalizada</th><th>Equipe</th><th></th></tr></thead>
    <tbody>${linhas}</tbody></table></div>`;
}

// Recalcula os números dos chips considerando os OUTROS filtros ativos — cada
// dimensão conta sobre a base filtrada pelas dimensões ortogonais + busca
// (senão os números não batem com os cards exibidos).
function pcpAtualizarChips() {
  const el = $('#panel-pcp');
  if (!el) return;
  const busca = STATE.filtroBusca || '';
  const porTipo = list => STATE.pcpTipo === 'todos' ? list : list.filter(o => osTipo(o) === STATE.pcpTipo);
  const porStatus = list => {
    if (STATE.pcpVista !== '') return list;
    // "Em aberto" sem os estados finais: a finalizada e a cancelada (item 19).
    if (STATE.pcpStatus === 'todos') return list.filter(o => !STATUS_FINAIS_FUNIL.includes(calcStatus(o)));
    return list.filter(o => calcStatus(o) === STATE.pcpStatus);
  };
  const setN = (sel, n) => { const s = el.querySelector(`${sel} .pcp-chip-n`); if (s) s.textContent = n; };

  const base = pcpBaseList();
  // Chips de status: base da vista × tipo × busca
  const bST = applyFilter(porTipo(base), busca);
  setN('[data-pcp-status="todos"]', bST.filter(o => !STATUS_FINAIS_FUNIL.includes(calcStatus(o))).length);
  Object.keys(STATUS_LABEL).forEach(k => setN(`[data-pcp-status="${k}"]`, bST.filter(o => calcStatus(o) === k).length));
  // Chips de tipo: base da vista × status × busca
  const bTP = applyFilter(porStatus(base), busca);
  setN('[data-pcp-tipo="todos"]', bTP.length);
  ['externo', 'interno'].forEach(k => setN(`[data-pcp-tipo="${k}"]`, bTP.filter(o => osTipo(o) === k).length));
  // Botões de vista: cada vista com a própria base × tipo × busca
  const fAll = applyFilter(porTipo(STORE.getAllOS().slice()), busca);
  setN('[data-pcp-vista=""]', fAll.filter(o => !o.finalizadaEm && calcStatus(o) !== 'cancelada').length);
  setN('[data-pcp-vista="parado"]', fAll.filter(o => OPERACAO.paradoNoCliente(o)).length);
  setN('[data-pcp-vista="retrabalho"]', fAll.filter(retrabPendente).length);
  setN('[data-pcp-vista="voltas"]', voltasDoRecorte().todas.filter(g => g.situacao !== 'conferida').length);
  // Arquivados conta aparelho + o que a busca já trouxe do servidor — senão o
  // selo dizia 324 com a lista mostrando 564, e parecia bug.
  const vistosArq = new Set();
  const comHist = STORE.getAllOS().concat(STORE.historico ? STORE.historico() : []).filter(o => !vistosArq.has(o.id) && vistosArq.add(o.id));
  setN('[data-pcp-vista="arquivados"]', applyFilter(porTipo(comHist), busca).filter(estaArquivada).length);
}

// Recalcula a lista filtrada do PCP e atualiza SÓ a grade de cards.
// Usada na busca em tempo real para não reconstruir o painel (o que destruía
// o próprio <input> em digitação e fazia o filtro só "pegar" depois do clique).
function pcpRenderCards() {
  const grid = $('#panel-pcp .cards-grid');
  if (!grid) return;
  let list = pcpBaseList();
  if (STATE.pcpTipo !== 'todos') list = list.filter(o => osTipo(o) === STATE.pcpTipo);
  if (STATE.pcpVista === '') {
    // "Em aberto" esconde finalizadas; os demais chips filtram pelo status exato.
    if (STATE.pcpStatus === 'todos') list = list.filter(o => !STATUS_FINAIS_FUNIL.includes(calcStatus(o)));
    else list = list.filter(o => calcStatus(o) === STATE.pcpStatus);
  }
  list = applyFilter(list, STATE.filtroBusca);
  // A PRIORIDADE manda antes da vista: "Para hoje" mostra exatamente as O.S
  // contadas, mesmo com Arquivados escolhido (regra já testada em telas.test).
  if (STATE.pcpVista === 'arquivados' && !STATE._prioridade) {
    // Recorte por ano/mês da finalização; linhas, não cards; servidor só se preciso.
    // BUSCA VALE PARA O HISTÓRICO INTEIRO. Quem digita o nome de um cliente
    // quer achá-lo — não adivinhar em que mês a O.S foi finalizada. Com texto
    // na busca, o recorte de ano/mês sai do caminho (aqui e no servidor).
    const buscando = !!String(STATE.filtroBusca || '').trim();
    const { de, ate } = arqRecorte();
    if (!buscando) list = list.filter(o => { const d = diaLocalISO(o.finalizadaEm); return d >= de && d <= ate; });
    list = list.sort((a, b) => String(b.finalizadaEm || '').localeCompare(String(a.finalizadaEm || '')));
    grid.classList.add('pcp-lista');
    grid.innerHTML = list.length ? arqListaHTML(list)
      : emptyState('', 'Nenhuma O.S arquivada neste recorte', arqPrecisaDoServidor() ? 'Se acabou de escolher o período, o servidor ainda pode estar respondendo.' : 'Troque o ano ou o mês, ou digite um cliente ou número.');
    const resultado = $('#pcp-resultado');
    if (resultado) resultado.textContent = `${list.length} arquivada${list.length === 1 ? '' : 's'} ${buscando ? 'na busca (todo o histórico)' : 'no recorte'}`;
    bindCardClicks(grid);
    pcpAtualizarChips();
    arqBuscar(pcpRenderCards);
    return;
  }
  if (STATE.pcpVista === 'voltas' && !STATE._prioridade) {
    grid.classList.add('pcp-lista', 'pcp-voltas');
    grid.innerHTML = voltasHTML();
    const resultado = $('#pcp-resultado');
    if (resultado) { const n = voltasDoRecorte().lista.length; resultado.textContent = `${n} volta${n === 1 ? '' : 's'}`; }
    bindVoltas(grid);
    $$('[data-foto-img]', grid).forEach(async img => { const b64 = await STORE.pullPhoto(img.dataset.fotoImg); if (b64) img.src = b64; });
    pcpAtualizarChips();
    return;
  }
  grid.classList.remove('pcp-voltas');
  list = list.sort((PCP_SORTS[STATE.pcpSort] || PCP_SORTS.entrega).fn);
  const missao = STATE._prioridade;
  if (missao) {
    // Prioridade mostra exatamente as O.S. contadas, sem herdar filtro da carteira.
    list = (OPERACAO.resumo(STORE.getAllOS())[missao] || []).slice();
    list = list.sort((PCP_SORTS[STATE.pcpSort] || PCP_SORTS.entrega).fn);
  }
  // Empty state honesto: se a busca/tipo é que zerou a lista, diz isso (a
  // mensagem da vista sugeriria que não existe nada, contradizendo os números).
  const filtrosAtivos = (STATE.filtroBusca || '').trim() || STATE.pcpTipo !== 'todos' || !!STATE._prioridade;
  const vazio = STATE._prioridade
    ? emptyState('', 'Nenhuma O.S nesta prioridade', 'Feche a prioridade para ver a carteira.')
    : filtrosAtivos
    ? emptyState('', 'Nenhuma O.S neste filtro', 'Limpe a busca ou o filtro de tipo para ver as O.S desta vista.')
    : STATE.pcpVista === 'arquivados'
      ? emptyState('', 'Nenhuma O.S arquivada', 'Aparecem aqui as finalizadas há 1 semana ou mais.')
      : STATE.pcpVista === 'parado'
        ? emptyState('', 'Nada parado no cliente', 'Aparecem aqui os serviços prontos que o cliente ainda não liberou para instalar.')
      : STATE.pcpVista === 'retrabalho'
        ? emptyState('', 'Nenhum retrabalho em aberto', 'Tudo certo: nada voltou para correção.')
        : emptyState('', 'Nenhuma O.S neste filtro', 'Troque o filtro, limpe a busca ou crie uma nova O.S.');
  grid.classList.remove('pcp-lista');
  grid.innerHTML = list.map(osCardHTML).join('') || vazio;
  const resultado = $('#pcp-resultado');
  // A prioridade não herda busca nem tipo (regra testada em telas.test); dizer
  // isso no contador, senão digitar um número e ver a grade parada parece defeito.
  const semFiltro = missao && ((STATE.filtroBusca || '').trim() || STATE.pcpTipo !== 'todos');
  if (resultado) resultado.textContent = `${list.length} O.S ${list.length === 1 ? 'exibida' : 'exibidas'}${semFiltro ? ' · busca e tipo não valem na prioridade' : ''}`;
  const limpar = $('#pcp-limpar-filtros');
  if (limpar) limpar.hidden = !((STATE.filtroBusca || '').trim() || STATE.pcpTipo !== 'todos' || (STATE.pcpVista === '' && STATE.pcpStatus !== 'todos'));
  bindCardClicks(grid);
  pcpAtualizarChips();
}

// Cada indicador abre exatamente as O.S contadas, sem combinar filtros da grade.
function renderPrioridades() {
  const el = $('#pcp-prioridades'); if (!el) return;
  const resumo = OPERACAO.resumo(STORE.getAllOS());
  const defs = [
    ['hoje','Para hoje','Entrega prevista ou instalação em curso','Abrir o trabalho de hoje'],
    ['atrasadas','Prazo vencido','Conferir os itens entregues ou remarcar','Revisar prazos'],
    ['semPrazo','Sem prazo','Definir uma data com o responsável','Planejar entregas'],
    ['retirada','Prontas para retirada','Combinar retirada com o cliente','Organizar retiradas'],
    ['semRetorno','Saída a conferir','Registro antigo ou sem data válida','Conferir saídas'],
    ['retrabalho','Retrabalhos pendentes','Conferir correção e responsável','Cuidar dos ajustes']
  ];
  const foco = defs.find(d => d[0] === STATE._prioridade);
  el.innerHTML = `<div class="pcp-missoes" role="group" aria-label="Prioridades da operação">${defs.map(([key,nome,dica,acao]) => {
    const n = resumo[key].length;
    const sel = key === STATE._prioridade;
    return `<button type="button" class="pcp-missao ${sel ? 'selecionado' : ''} ${n === 0 ? 'zero' : ''}" aria-pressed="${sel}" data-prioridade="${key}" aria-label="${esc(nome)}: ${n}. ${esc(dica)}">${typeof rotaIcone==='function'?rotaIcone(({hoje:'calendario',atrasadas:'relogio',semPrazo:'calendario',retirada:'caixa',semRetorno:'rota',retrabalho:'caixa'})[key]):''}<strong>${n}</strong><span class="pcp-missao-nome">${esc(nome)}</span>${sel ? `<span class="pcp-missao-acao">${esc(acao)}</span>` : ''}</button>`;
  }).join('')}</div>
    ${foco ? `<p class="pcp-missao-dica">${esc(foco[2])}. A carteira abaixo mostra só estas O.S. <button type="button" class="pcp-ver-carteira" data-fechar-prioridade>Ver carteira</button></p>` : '<p class="pcp-missao-dica">Carteira completa. Toque numa prioridade para recortar o trabalho.</p>'}`;
  $$('[data-prioridade]',el).forEach(b => b.onclick = () => {
    const key = b.dataset.prioridade;
    STATE._prioridade = STATE._prioridade === key ? '' : key;
    renderPrioridades();
    pcpRenderCards();
  });
  const fechar = el.querySelector('[data-fechar-prioridade]');
  if (fechar) fechar.onclick = () => {
    STATE._prioridade = '';
    renderPrioridades();
    pcpRenderCards();
  };
}

function renderPCP() {
  const el = $('#panel-pcp');
  STATE.pcpStatus = STATE.pcpStatus || 'todos';
  STATE.pcpSort   = STATE.pcpSort   || 'entrega';
  STATE.pcpTipo   = STATE.pcpTipo   || 'todos';
  STATE.pcpVista  = STATE.pcpVista  || '';

  // Chips com contagem 0 de placeholder — pcpRenderCards() (chamado logo
  // abaixo) delega a pcpAtualizarChips() os números reais, já consistentes
  // com os filtros/busca ativos.
  const chipLabel = (_icone, texto) => `<span class="pcp-chip-label">${esc(texto)}</span>`;
  const chips = [['todos', 'Em aberto'], ...Object.entries(STATUS_LABEL)]
    .map(([k, lbl]) => `<button class="pcp-chip ${STATE.pcpStatus === k ? 'active' : ''}" aria-pressed="${STATE.pcpStatus === k}" data-pcp-status="${k}">${chipLabel('', lbl)} <span class="pcp-chip-n">0</span></button>`).join('');

  const tipoChips = [
    ['todos', '', 'Todos'], ['externo', '', 'Externa'], ['interno', '', 'Cliente retira']
  ].map(([k, icone, lbl]) => `<button class="pcp-chip pcp-chip-tipo tipo-${k} ${STATE.pcpTipo === k ? 'active' : ''}" aria-pressed="${STATE.pcpTipo === k}" data-pcp-tipo="${k}">${chipLabel(icone, lbl)} <span class="pcp-chip-n">0</span></button>`).join('');

  const vistaBtns = [
    ['',           '', 'Ativos'],
    ['parado',     '⏸', 'Parado Cliente'],
    ['retrabalho', '', 'Retrabalho'],
    ['voltas',     '🚗', 'Volta do carro'],
    ['arquivados', '', 'Arquivados']
  ].map(([k, icone, lbl]) => `<button class="pcp-chip pcp-vista ${STATE.pcpVista === k ? 'active' : ''}" aria-pressed="${STATE.pcpVista === k}" data-pcp-vista="${k}">${chipLabel(icone, lbl)} <span class="pcp-chip-n">0</span></button>`).join('');

  const sorts = Object.entries(PCP_SORTS)
    .map(([k, v]) => `<option value="${k}" ${STATE.pcpSort === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('');

  el.innerHTML = `
    <section class="pcp-controles" aria-labelledby="pcp-carteira-titulo">
      <div class="pcp-controles-topo">
        <div class="pcp-carteira-heading"><h2 id="pcp-carteira-titulo">Ordens de serviço</h2><span id="pcp-resultado" role="status" aria-live="polite"></span></div>
        ${podeEditar() ? '<div class="pcp-criar-acoes"><button class="btn-primary" id="pcp-nova-ext">+ O.S externa</button><button class="btn-ghost" id="pcp-nova-int">+ O.S retirada</button></div>' : ''}
      </div>
      <div class="pcp-chips pcp-vistas" role="group" aria-label="Situação das ordens de serviço">${vistaBtns}</div>
      <div class="pcp-busca-linha">
        <label class="pcp-busca-campo">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
          <input type="search" id="busca-pcp" aria-label="Buscar na carteira" placeholder="Buscar por O.S, cliente, endereço ou serviço" value="${esc(STATE.filtroBusca)}">
        </label>
        <label class="pcp-ordenacao" ${STATE.pcpVista === 'voltas' ? 'hidden' : ''}><span>Ordenar por</span><select id="pcp-sort">${sorts}</select></label>
      </div>
      ${STATE.pcpVista === 'voltas' ? '' : `<div class="pcp-filtro-linha" role="group" aria-label="Tipo de serviço"><span class="pcp-filtro-label">Tipo</span><div class="pcp-chips">${tipoChips}</div></div>`}
      ${STATE.pcpVista === '' ? `<div class="pcp-filtro-linha" role="group" aria-label="Etapa do serviço"><span class="pcp-filtro-label">Etapa</span><div class="pcp-chips">${chips}</div></div>` : ''}
      ${STATE.pcpVista === 'arquivados' ? `<div class="pcp-filtro-linha" role="group" aria-label="Período arquivado"><span class="pcp-filtro-label">Período</span><div><div id="arq-chips" class="pcp-arq-chips">${arqChipsHTML()}</div><span id="arq-nota" class="text-muted" style="font-size:.75rem">${esc(_arqNotaTxt)}</span></div></div>` : ''}
      <div class="pcp-controles-rodape">
        <button class="btn-ghost btn-sm" id="pcp-pdf">PDF do recorte</button><button class="pcp-limpar" id="pcp-limpar-filtros" hidden>Limpar filtros</button>
      </div>
    <details class="pcp-legenda" ${STATE.legendaAberta ? 'open' : ''} ${STATE.pcpVista === 'voltas' ? 'hidden' : ''}><summary>Entenda as cores dos cards</summary>
      <div class="leg-linhas">
        <span><span class="leg-sw" style="background:linear-gradient(90deg,#fffdf5,#fef3c7,#fed7aa,#fca5a5)"></span><strong>Fundo do card</strong> = prazo de entrega: quanto mais quente, mais perto. Faixa superior vermelha = atraso ou retrabalho; o aviso escrito identifica o motivo.</span>
        <span><span class="leg-sw" style="background:#3b82f6"></span>Borda esquerda azul = 🚚 Externo · <span class="leg-sw" style="background:#db2777"></span>magenta = 🏬 Cliente retira.</span>
        <span><span class="badge st-agendada">Agendada</span> Badge = etapa do funil · pastel = esperando · <span class="badge st-em_andamento">Em andamento</span> sólido = acontecendo agora.</span>
        <span><span class="badge" style="background:#fee2e2;color:#b91c1c">⏰ atrasada</span> <span class="badge st-retrabalho">🔴 retrabalho</span> <span class="prazo-tag prazo-hoje">📌 HOJE</span> = atenção imediata.</span>
      </div>
    </details>
    </section>
    <div class="cards-grid"></div>`;

  el.insertAdjacentHTML('afterbegin','<section id="pcp-prioridades" aria-label="Prioridades da operação"></section>');
  if(typeof rotaSilkHTML==='function'){
    el.insertAdjacentHTML('afterbegin', `<header class="pcp-silk-faixa">${rotaSilkHTML()}<div><span class="rota-eyebrow">SILK COM A EQUIPE</span><h2>Vamos organizar o próximo passo?</h2><p>Prioridades à vista, equipe alinhada e entregas no caminho.</p></div>${typeof rotasPode==='function'&&rotasPode()?'<button type="button" id="pcp-abrir-rotas">Planejar rotas ↗</button>':''}</header>`);
    const atalho=el.querySelector('#pcp-abrir-rotas');if(atalho)atalho.onclick=()=>{STATE._entAba='rotas';document.querySelector('[data-tab="entregas"]').click();};
  }
  renderPrioridades();
  pcpRenderCards(); // preenche a grade conforme os filtros atuais

  const busca = $('#busca-pcp');
  // Busca em tempo real: atualiza só a grade, sem reconstruir o input.
  busca.oninput = () => { STATE.filtroBusca = busca.value; pcpRenderCards(); };
  // Legenda: lembra aberta/fechada entre re-renders (pull de 30s etc.).
  const leg = el.querySelector('.pcp-legenda');
  if (leg) leg.ontoggle = () => { STATE.legendaAberta = leg.open; };
  const pdfRecorte=document.getElementById?.('pcp-pdf');if(pdfRecorte)pdfRecorte.onclick=pdfRecortePCP;
  $('#pcp-sort').onchange = (e) => { STATE.pcpSort = e.target.value; pcpRenderCards(); };
  $('#pcp-limpar-filtros').onclick = () => {
    STATE.filtroBusca = ''; STATE.pcpTipo = 'todos'; STATE.pcpStatus = 'todos';
    renderPCP();
    $('#busca-pcp').focus();
  };
  // A faixa pode rolar no celular: o filtro escolhido continua visível e
  // mantém o foco depois de reconstruir a carteira, inclusive pelo teclado.
  const focarFiltro = (atributo, valor) => {
    const botao = [...el.querySelectorAll(`[${atributo}]`)].find(b => b.getAttribute(atributo) === valor);
    if (botao) { botao.focus({preventScroll:true}); botao.scrollIntoView({block:'nearest',inline:'nearest'}); }
  };
  $$('[data-pcp-vista]', el).forEach(b => {
    b.onclick = () => {
      if (b.dataset.pcpVista === STATE.pcpVista && !STATE._prioridade) return; // clique redundante não reseta o status
      STATE.pcpVista = b.dataset.pcpVista;
      STATE.pcpStatus = 'todos';
      STATE._prioridade = '';   // escolher uma vista fecha a prioridade (senão o toque parecia morto)
      renderPCP();
      marcarLateral();
      focarFiltro('data-pcp-vista', b.dataset.pcpVista);
    };
  });
  $$('[data-pcp-status]', el).forEach(b => {
    b.onclick = () => { STATE.pcpStatus = b.dataset.pcpStatus; renderPCP(); focarFiltro('data-pcp-status', b.dataset.pcpStatus); };
  });
  $$('[data-pcp-tipo]', el).forEach(b => {
    b.onclick = () => { STATE.pcpTipo = b.dataset.pcpTipo; renderPCP(); focarFiltro('data-pcp-tipo', b.dataset.pcpTipo); };
  });
  if (STATE.pcpVista === 'arquivados') {
    const religar = () => {
      const box = $('#arq-chips'); if (!box) return;
      box.innerHTML = arqChipsHTML();
      $$('[data-arq-ano]', box).forEach(b => b.onclick = () => { arqEstado().ano = b.dataset.arqAno; if (`${arqEstado().ano}-${arqEstado().mes}` > hojeISO().slice(0, 7)) arqEstado().mes = ''; religar(); pcpRenderCards(); });
      $$('[data-arq-mes]', box).forEach(b => b.onclick = () => { arqEstado().mes = b.dataset.arqMes; religar(); pcpRenderCards(); });
    };
    religar();
    // Até onde os anos voltam: pergunta ao servidor uma vez por sessão.
    if (!STATE._arqFaixa && STORE.faixaHistorico) STORE.faixaHistorico().then(f => { if (f) { STATE._arqFaixa = f; religar(); } }).catch(() => {});
  }
  const novaExt = $('#pcp-nova-ext');
  if (novaExt) novaExt.onclick = () => openModal(novaOS('externo'));
  const novaInt = $('#pcp-nova-int');
  if (novaInt) novaInt.onclick = () => openModal(novaOS('interno'));
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: PAINEL (KPIs)
   ══════════════════════════════════════════════════════════════════════════ */
/* Fase 4 — item 5: visão salva (blocos abertos/fechados + modo) em localStorage. */
const PAINEL_VISTA_LS = 'impresilk_painel_vista';
function painelVistaGet() { STATE._painelVista = STATE._painelVista || {}; return STATE._painelVista; }
function painelVistaAberta(id) { const v = painelVistaGet(); return id in v ? !!v[id] : true; }
function painelVistaToggle(id) { const v = painelVistaGet(); v[id] = !painelVistaAberta(id); }
function carregarPainelVista() {
  try {
    const o = JSON.parse(localStorage.getItem(PAINEL_VISTA_LS));
    if (o && typeof o === 'object') {
      STATE._painelVista = o.vista || {};
      if (o.modo) STATE.painelModo = o.modo;
    }
  } catch {}
}
function salvarPainelVista() {
  try {
    localStorage.setItem(PAINEL_VISTA_LS, JSON.stringify({ vista: painelVistaGet(), modo: STATE.painelModo }));
    toast('Visão salva neste aparelho', 'success');
  } catch { toast('Não foi possível salvar a visão', 'error'); }
}
// Bloco recolhível do Painel (item 5) com título padrão (item 4).
// Ícones Tabler (SVG inline, traço branco) por bloco do Painel — item 2.
const TABLER_ICOS = {
  linhatempo: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  exec:    '<path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 17h-2v-11a1 1 0 0 1 1 -1h9v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5"/>',
  tend:    '<path d="M3 17l6 -6l4 4l8 -8"/><path d="M14 7l7 0l0 7"/>',
  func:    '<path d="M10 13a3 3 0 1 0 0 -6a3 3 0 0 0 0 6z"/><path d="M21 21l-2.35 -2.35"/><path d="M3 19a4 4 0 0 1 4 -4h2"/>',
  oper:    '<path d="M8 21l8 0"/><path d="M12 17l0 4"/><path d="M7 4l10 0"/><path d="M17 4v8a5 5 0 0 1 -10 0v-8"/><path d="M5 9a2 2 0 0 1 -2 -2v-1a1 1 0 0 1 1 -1h3"/><path d="M19 9a2 2 0 0 0 2 -2v-1a1 1 0 0 0 -1 -1h-3"/>',
  nota:    '<path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z"/>',
  desemp:  '<path d="M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>',
  prodfunc:'<path d="M3 3v18h18"/><path d="M9 17v-5"/><path d="M13 17v-3"/><path d="M17 17v-7"/>',
  cmp:     '<path d="M3 6l4 0"/><path d="M3 12l4 0"/><path d="M3 18l4 0"/><path d="M11 5l10 0"/><path d="M11 12l10 0"/><path d="M11 19l10 0"/>'
};
/* ── Linha do tempo (Painel): régua arrastável passado ⟷ AGORA ⟷ futuro ─── */
// Em que etapa a O.S estava no instante T (reconstruído do historico[]).
// O.S sem histórico até T: se já existia, aproxima como "aguardando produção".
function etapaEmT(os, T) {
  /* Cancelada até T é cancelada (item 19, onda operação): o cancelamento
     gravado tem o carimbo do servidor; a cancelada no ERP, o da baixa. O
     desfeito, ou o cancelado depois de T, segue a régua de sempre. */
  const canc = typeof OPERACAO.cancelamentoDe === 'function' ? OPERACAO.cancelamentoDe(os) : null;
  if (canc && !canc.pendente && canc.em && new Date(canc.em) <= T) return 'cancelada';
  // Finalizada até T é finalizada — o espelho da equipe finaliza SEM gravar
  // no histórico, então sem este fallback a O.S ficava eterna no funil.
  if (os.finalizadaEm && new Date(os.finalizadaEm) <= T) return 'finalizada';
  const h = (Array.isArray(os.historico) ? os.historico : []).filter(x => x && x.em && new Date(x.em) <= T);
  if (h.length) return h[h.length - 1].etapa;
  const nasc = os.criadoEm || (os.dataEntrada ? os.dataEntrada + 'T12:00:00' : null);
  if (!nasc || new Date(nasc) > T) return null; // ainda não existia
  return 'aguardando_producao';
}

// Para que dia a O.S estava agendada NAQUELE momento (T), e não hoje.
//
// `agendaLog` guarda cada remarcação ({de, data, em}); com ele a resposta é
// exata. Sem ele (O.S que nunca foi remarcada desde que o log existe, ou O.S
// antiga) sobra o agendamento atual — que é o certo enquanto ninguém remarcou,
// mas é palpite depois. `exato:false` marca esse palpite para a tela avisar em
// vez de afirmar "reconstruído pelo histórico".
function agendaEmT(os, T) {
  const log = (Array.isArray(os.agendaLog) ? os.agendaLog : []).filter(x => x && x.em);
  if (!log.length) return { data: (os.instalacao || {}).data || '', exato: false };
  const ate = log.filter(x => new Date(x.em) <= T);
  if (ate.length) return { data: ate[ate.length - 1].data || '', exato: true };
  return { data: log[0].de || '', exato: true }; // T é anterior à 1ª remarcação
}
// 'HH:MM' de um carimbo ISO local, com a hora solta como reserva.
function horaDe(stamp, reserva) {
  const s = String(stamp || '');
  const m = s.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : (reserva || '');
}

// Fotografia do momento escolhido na régua (offset em dias: <0 passado, 0 agora, >0 futuro)
// Recebe `todas` já lido uma vez (evita re-parsear o localStorage a cada arrasto).
function fotografiaLT(offset, todas) {
  todas = todas || STORE.getAllOS();
  const base = parseLocalDate(todayISO());
  const dia = new Date(base); dia.setDate(dia.getDate() + offset);
  const diaISO = ymdLocal(dia);
  const rotDia = `${DIAS_SEMANA[dia.getDay()]}, ${fmtDataBR(diaISO)}`;
  const item = (o, extra, stO) => {
    const st = stO || calcStatus(o);
    return `<div class="lt-item" data-os-id="${esc(o.id)}"><span class="badge st-${st}">${statusLabelDe(o, st)}</span> <strong>O.S ${esc(o.numero || '—')}</strong> <span class="lt-cli">${esc(o.cliente || '')}</span>${extra ? `<span class="text-muted lt-extra">${extra}</span>` : ''}</div>`;
  };
  const sec = (tit, arr, vazio) => `<div class="lt-sec"><div class="lt-sec-tit">${tit} <span class="pcp-chip-n">${arr.length}</span></div>${arr.length ? arr.join('') : `<div class="text-muted lt-vazio">${vazio}</div>`}</div>`;

  if (offset > 0) {
    // FUTURO: o que já está estruturado para o dia
    const agendadas = OPERACAO.programadas(todas,diaISO,diaISO)
      .sort((a, b) => String((a.instalacao || {}).periodo || 'zz').localeCompare(String((b.instalacao || {}).periodo || 'zz')));
    const entregas = todas.filter(o => !o.finalizadaEm && dataEntregaOS(o) === diaISO && !(o.instalacao && o.instalacao.data === diaISO));
    const retiradas = todas.filter(o => isInterno(o) && !o.finalizadaEm && o.liberadoPCP);
    const equipes = [...new Set(agendadas.flatMap(o => OPERACAO.equipeNomes(o)))];
    return `
      <div class="lt-resumo">📐 <strong>Estruturado para ${rotDia}</strong> <span class="text-muted">(em ${offset} dia${offset > 1 ? 's' : ''})</span>${equipes.length ? `<br>👷 Escalados: ${equipes.map(esc).join(', ')}` : ''}</div>
      ${sec('📅 Instalações previstas', agendadas.map(o => item(o, `${esc((o.instalacao || {}).periodo || 'sem período')}${(o.equipe || []).length ? ' · 👷 ' + esc(OPERACAO.equipeTexto(o, ', ')) : ' · <strong>⚠ sem equipe</strong>'}`)), 'Nenhuma programação registrada para este dia')}
      ${sec('📦 Entregas prometidas vencendo no dia', entregas.map(o => item(o)), 'Nenhuma entrega vencendo')}
      ${sec('🛍 Estarão aguardando retirada (se não forem retirados antes)', retiradas.map(o => item(o)), 'Nenhum pedido pronto aguardando')}`;
  }

  // PASSADO / AGORA: reconstrução pelo histórico
  const T = offset === 0 ? new Date() : new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 23, 59, 59);
  const hhT = `${String(T.getHours()).padStart(2, '0')}:${String(T.getMinutes()).padStart(2, '0')}`;
  const cont = {};
  todas.forEach(o => { const st = offset === 0 ? calcStatus(o) : etapaEmT(o, T); if (st && !STATUS_FINAIS_FUNIL.includes(st)) cont[st] = (cont[st] || 0) + 1; });
  const funil = ETAPAS_EXT.filter(k => k !== 'finalizada')
    .map(k => `<span class="pcp-chip">${esc(STATUS_LABEL[k])} <span class="pcp-chip-n">${cont[k] || 0}</span></span>`).join('');
  // PASSADO: o dia da saída vem do CARIMBO (saidaEm), não do agendamento de
  // hoje — remarcar uma O.S movia a saída de dia e reescrevia a história. O.S
  // sem carimbo (anteriores a este campo) caem na regra velha, e a seção avisa
  // que ali há reconstrução por aproximação em vez de afirmar histórico.
  // Uma passada só: a régua re-renderiza a cada pixel de arrasto.
  const agendaT = offset === 0 ? null : new Map(todas.map(o => [o.id, agendaEmT(o, T)]));
  const doDia = offset === 0
    ? OPERACAO.programadas(todas,diaISO,diaISO)
    : todas.filter(o => (agendaT.get(o.id) || {}).data === diaISO);
  const agendaAdivinhada = offset === 0 ? 0
    : doDia.filter(o => !(agendaT.get(o.id) || {}).exato).length;
  const saiuNoDia = o => o.saidaEm
    ? diaLocalISO(o.saidaEm) === diaISO
    : (!!o.horaSaida && (agendaT.get(o.id) || {}).data === diaISO);
  const naRua = offset === 0
    ? todas.filter(o => OPERACAO.naRua(o,diaISO))
    : todas.filter(o => !isInterno(o) && saiuNoDia(o));
  const saidaAdivinhada = offset === 0 ? 0 : naRua.filter(o => !o.saidaEm).length;
  const finalizadasDia = OPERACAO.conclusoes(todas,diaISO,diaISO);
  const erpDia = todas.filter(o => OPERACAO.encerradaERP(o) && diaLocalISO(o.finalizadaEm) === diaISO);
  const retAguard = offset === 0 ? todas.filter(o => isInterno(o) && !o.finalizadaEm && o.liberadoPCP) : [];
  // "voltou HH:MM" só quando o retorno foi NESTE dia (serviço de dois dias, ou
  // O.S que voltou depois, não devem carimbar retorno no dia da saída).
  const extraRua = o => {
    const saiu = offset === 0 ? (o.horaSaida || '') : horaDe(o.saidaEm, o.horaSaida);
    const voltouNoDia = o.retornoEm ? diaLocalISO(o.retornoEm) === diaISO : !!o.horaRetorno;
    const voltou = voltouNoDia ? (offset === 0 ? o.horaRetorno : horaDe(o.retornoEm, o.horaRetorno)) : '';
    return `👷 ${esc(OPERACAO.equipeTexto(o, ', ') || '—')} · saiu ${esc(saiu)}${voltou ? ' → voltou ' + esc(voltou) : ''}`;
  };
  const nota = t => `<div class="text-muted lt-vazio" style="margin-top:6px">${t}</div>`;
  return `
    <div class="lt-resumo">${offset === 0
      ? `📸 <strong>Agora: ${rotDia} · ${hhT}</strong>`
      : `🕰 <strong>Como estava em ${rotDia}</strong> <span class="text-muted">(há ${-offset} dia${offset < -1 ? 's' : ''} · fim do dia, reconstruído pelo histórico)</span>`}</div>
    <div class="lt-funil">${funil}</div>
    ${sec(offset === 0 ? '🚗 Na rua agora' : '🚗 Rodaram na rua neste dia',
      naRua.map(o => item(o, extraRua(o), offset === 0 ? null : etapaEmT(o, T) || undefined)),
      offset === 0 ? 'Ninguém na rua neste momento' : 'Nenhuma equipe saiu neste dia')}
    ${saidaAdivinhada ? nota(`⚠ ${saidaAdivinhada} sem carimbo de dia na saída (O.S antiga): posicionada pelo agendamento atual.`) : ''}
    ${sec(offset === 0 ? '📅 Instalações previstas hoje' : '📅 Estava agendado para o dia', doDia.map(o => item(o, esc((o.instalacao || {}).periodo || ''))), 'Nada agendado para este dia')}
    ${agendaAdivinhada ? nota(`⚠ ${agendaAdivinhada} sem histórico de remarcação: mostradas pela agenda de hoje.`) : ''}
    ${offset === 0 ? sec('🛍 Aguardando retirada', retAguard.map(o => item(o)), 'Nenhum pedido pronto aguardando') : ''}
    ${sec(offset === 0 ? '✅ Conclusões registradas hoje' : '✅ Conclusões registradas neste dia', finalizadasDia.map(o => item(o, isInterno(o) ? 'retirado' : 'instalado', 'finalizada')), 'Nenhuma conclusão registrada neste dia')}
    ${erpDia.length ? sec('↻ Encerramentos recebidos do ERP', erpDia.map(o => item(o,'Data de sincronização; não comprova entrega no dia.')), '') : ''}`;
}

function corpoLinhaTempo() {
  return `
    <div class="lt-barra">
      <button class="btn-ghost btn-xs" id="lt-menos" title="1 dia para trás">◀</button>
      <input type="range" id="lt-range" min="-30" max="30" step="1" value="${STATE.ltOffset || 0}" aria-label="Régua do tempo: arraste para ver passado e futuro">
      <button class="btn-ghost btn-xs" id="lt-mais" title="1 dia para frente">▶</button>
      <button class="btn-ghost btn-xs" id="lt-hoje">Agora</button>
    </div>
    <div class="lt-escala"><span>◂ 30 dias atrás</span><span class="lt-agora">AGORA</span><span>30 dias à frente ▸</span></div>
    <div id="lt-foto"></div>`;
}

function wireLinhaTempo(el) {
  const r = $('#lt-range', el);
  if (!r) return;
  const foto = $('#lt-foto', el);
  // Lê as O.S UMA vez (o painel re-renderiza quando o dado muda) e coalesce o
  // arrasto com requestAnimationFrame — antes cada pixel re-parseava ~570 O.S
  // do localStorage e reconstruía o DOM, travando o celular.
  const todas = STORE.getAllOS();
  let raf = 0;
  const pintar = () => {
    STATE.ltOffset = +r.value;
    foto.innerHTML = fotografiaLT(STATE.ltOffset, todas);
    bindCardClicks(foto);
  };
  const agendar = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; pintar(); }); };
  r.oninput = agendar;
  $('#lt-hoje', el).onclick = () => { r.value = 0; pintar(); };
  $('#lt-menos', el).onclick = () => { r.value = Math.max(-30, +r.value - 1); pintar(); };
  $('#lt-mais', el).onclick = () => { r.value = Math.min(30, +r.value + 1); pintar(); };
  pintar();
}

function tablerIco(id) {
  const p = TABLER_ICOS[id];
  if (!p) return '';
  return `<span class="bloco-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg></span>`;
}
function painelBloco(id, titulo, corpo) {
  const aberto = painelVistaAberta(id);
  return `<div class="painel-bloco ${aberto ? 'aberto' : ''}" data-bloco="${id}">
    <h3 class="bloco-titulo painel-h" role="button" tabindex="0" aria-expanded="${aberto}" data-bloco-tog="${id}">${tablerIco(id)}${titulo}<span class="bloco-chevron">${aberto ? '▾' : '▸'}</span></h3>
    <div class="painel-bloco-corpo"${aberto ? '' : ' hidden'}>${corpo}</div>
  </div>`;
}

function renderPainel() {
  const el = $('#panel-painel');
  if (!STATE._vistaCarregada) { carregarPainelVista(); STATE._vistaCarregada = true; }
  el.innerHTML = `
    <div class="casa-pagina-head"><div><h2>Painel da operação</h2><p>O que foi programado, o que foi entregue e o que precisa de atenção.</p></div><button class="btn-ghost" id="painel-pdf">📄 Relatório PDF</button></div>
    <div class="filter-bar">
      <div class="view-toggle">
        <button id="modo-dia" class="${STATE.painelModo==='dia'?'active':''}">Dia</button>
        <button id="modo-periodo" class="${STATE.painelModo==='periodo'?'active':''}">Período</button>
      </div>
      <div id="painel-range" class="flex gap-8"></div>
      <button class="btn-ghost btn-sm" id="btn-salvar-vista" title="Memorizar quais blocos ficam abertos e o modo de período" style="margin-left:auto">💾 Salvar visão</button>
      <button class="btn-ghost btn-sm" id="diagnostico-itens">Identidade dos itens</button><button class="btn-ghost btn-sm" id="btn-export-backup">⬇ Backup</button>
      <button class="btn-ghost btn-sm admin-only" id="btn-import-backup">⬆ Restaurar</button>
    </div>
    <div id="painel-content"></div>`;

  $('#modo-dia').onclick = () => { STATE.painelModo = 'dia'; renderPainel(); };
  $('#modo-periodo').onclick = () => { STATE.painelModo = 'periodo'; renderPainel(); };
  $('#painel-pdf').onclick = () => imprimirAnalisePCP('Painel da operação',document.getElementById('painel-content'),painelIntervalo());
  $('#btn-salvar-vista').onclick = salvarPainelVista;
  $('#diagnostico-itens').onclick = mostrarDiagnosticoItens;
  $('#btn-export-backup').onclick = exportarBackup;
  $('#btn-import-backup').onclick = importarBackup;

  renderPainelRange();
  renderPainelKPIs();
}

function renderPainelRange() {
  const el = $('#painel-range');
  const hoje = ymdLocal(new Date());
  if (STATE.painelModo === 'dia') {
    if (!STATE._painelDia) STATE._painelDia = hoje;
    el.innerHTML = `<input type="date" id="painel-data" aria-label="Dia dos indicadores" value="${STATE._painelDia}">`;
    $('#painel-data').onchange = e => { STATE._painelDia = e.target.value; renderPainelKPIs(); };
  } else {
    if (!STATE._painelDe) STATE._painelDe = hoje.slice(0,7)+'-01';
    if (!STATE._painelAte) STATE._painelAte = hoje;
    el.innerHTML = `
      <input type="date" id="painel-de" aria-label="Data inicial dos indicadores" value="${STATE._painelDe}">
      <span class="text-muted">até</span>
      <input type="date" id="painel-ate" aria-label="Data final dos indicadores" value="${STATE._painelAte}">
      <button class="btn-ghost btn-xs" data-quick="7">7d</button>
      <button class="btn-ghost btn-xs" data-quick="30">30d</button>
      <button class="btn-ghost btn-xs" data-quick="mes">Mês</button>
      <button class="btn-ghost btn-xs" data-quick="ano">Ano</button>`;
    const mudar = (campo,valor) => {
      const de = campo === '_painelDe' ? valor : STATE._painelDe, ate = campo === '_painelAte' ? valor : STATE._painelAte;
      if(!de || !ate || de > ate){toast('Preencha um período válido: início até fim.','error');renderPainelRange();return;}
      STATE[campo]=valor;renderPainelKPIs();
    };
    $('#painel-de').onchange = e => mudar('_painelDe',e.target.value);
    $('#painel-ate').onchange = e => mudar('_painelAte',e.target.value);
    $$('[data-quick]', el).forEach(b => b.onclick = () => {
      const now = new Date();
      let de = new Date();
      if (b.dataset.quick === '7') de.setDate(now.getDate() - 6);
      else if (b.dataset.quick === '30') de.setDate(now.getDate() - 29);
      else if (b.dataset.quick === 'mes') de = new Date(now.getFullYear(), now.getMonth(), 1);
      else if (b.dataset.quick === 'ano') de = new Date(now.getFullYear(), 0, 1);
      STATE._painelDe = ymdLocal(de); STATE._painelAte = ymdLocal(now);
      renderPainel();
    });
  }
}

function painelIntervalo() {
  return STATE.painelModo === 'dia' ? {de:STATE._painelDia || hojeISO(),ate:STATE._painelDia || hojeISO()} : {de:STATE._painelDe,ate:STATE._painelAte};
}
function osNoRange(os) {
  const {de,ate} = painelIntervalo();
  return !isInterno(os) && OPERACAO.diasAgenda(os).some(d => OPERACAO.emIntervalo(d,de,ate));
}

function horasExec(os) {
  return OPERACAO.horas(os);
}

// A pessoa `quem` (ID, nome da lista ou nome antigo) está na equipe da O.S.?
// Pela pessoa, nunca pelo texto: "Lisandro" acha a O.S. gravada com o ID dele.
function naEquipe(os, quem) {
  const k = OPERACAO.chavePessoa(quem);
  return !!k && OPERACAO.equipe(os).some(x => OPERACAO.chavePessoa(x) === k || OPERACAO.nomePessoa(x) === String(quem || '').trim());
}
// Estatísticas de um conjunto de O.S finalizadas, por pessoa da equipe
function statsPorInstalador(finalizadas) {
  const porInst = {};
  finalizadas.filter(o => OPERACAO.concluida(o) && !isInterno(o)).forEach(os => {
    // Por pessoa: a O.S. gravada por ID e a antiga pelo nome somam na mesma
    // linha, com o nome de exibição (único por pessoa) como rótulo.
    OPERACAO.equipe(os).map(OPERACAO.nomePessoa).forEach(nome => {
      if (!porInst[nome]) porInst[nome] = { entregas: 0, retrab: 0, checkin: 0, horas: [] };
      porInst[nome].entregas++;
      if (os.retrabalho) porInst[nome].retrab++;
      if ((os.fotosCheckinIds || []).length) porInst[nome].checkin++;
      const h = horasExec(os);
      if (h != null) porInst[nome].horas.push(h);
    });
  });
  return porInst;
}

// Índice de registros de 0 a 10 (NÃO é a nota da avaliação, que mora na Performance):
// prioriza menos retrabalho, com bônus de check‑in. Sem entregas → 0.
// %retrab pesa 70%, check‑in 30%. Na tela e no PDF ele se chama "Índice".
function notaInstalador(d) {
  if (!d || !d.entregas) return 0;
  const semRetrab = 1 - (d.retrab / d.entregas);   // 0..1 (quanto menos retrab, maior)
  const comCheckin = d.checkin / d.entregas;         // 0..1
  return Math.max(0, Math.min(10, (semRetrab * 0.7 + comCheckin * 0.3) * 10));
}

// Contagem de ocorrências para tendências (campo simples ou array)
function contar(list, getter) {
  const m = {};
  list.forEach(os => {
    const v = getter(os);
    (Array.isArray(v) ? v : [v]).forEach(x => { if (x) m[x] = (m[x] || 0) + 1; });
  });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

function trendBlock(titulo, tipo, pares) {
  const top = pares.slice(0, 6);
  const max = top.length ? top[0][1] : 1;
  return `<div class="trend-card">
    <div class="trend-titulo">${titulo}</div>
    ${top.length ? top.map(([nome, n]) => `
      <div class="trend-row" data-detail="trend:${esc(tipo)}:${esc(nome)}">
        <span class="trend-nome">${esc(nome)}</span>
        <span class="trend-bar"><span style="width:${Math.round(n/max*100)}%"></span></span>
        <span class="trend-n">${n}</span>
      </div>`).join('') : '<p class="text-muted" style="font-size:.78rem">Sem dados</p>'}
  </div>`;
}

function renderPainelKPIs() {
  const el = $('#painel-content');
  const base = osAnalise();   // aparelho + histórico já buscado (ver analiseCobertura)
  const todas = base.filter(osNoRange);
  const {de,ate} = painelIntervalo();
  const finalizadas = OPERACAO.conclusoes(base,de,ate);
  const recebidasERP = base.filter(o => OPERACAO.encerradaERP(o) && OPERACAO.emIntervalo(o.finalizadaEm,de,ate));
  const comRetrab = finalizadas.filter(o => o.retrabalho).length;
  const horas = finalizadas.filter(o => !isInterno(o)).map(horasExec).filter(h => h != null);
  const mediaH = horas.length ? (horas.reduce((a, b) => a + b, 0) / horas.length) : 0;

  const porInst = statsPorInstalador(finalizadas);
  const linhas = Object.entries(porInst).sort((a, b) => b[1].entregas - a[1].entregas).map(([nome, d]) => {
    const mh = d.horas.length ? (d.horas.reduce((a, b) => a + b, 0) / d.horas.length).toFixed(1) : '—';
    return `<tr class="row-click" data-detail="inst:${esc(nome)}"><td>${esc(nome)}</td><td>${d.entregas}</td><td>${d.entregas?Math.round(d.retrab/d.entregas*100):0}%</td><td>${d.entregas?Math.round(d.checkin/d.entregas*100):0}%</td><td>${mh}h</td></tr>`;
  }).join('');

  const rankNota = Object.entries(porInst).sort((a,b)=>a[0].localeCompare(b[0])).map(([nome,d])=>
    `<tr class="row-click" data-detail="inst:${esc(nome)}"><td>${esc(nome)}</td><td>${d.checkin} de ${d.entregas}</td><td>${d.entregas}</td><td>${d.retrab}</td></tr>`).join('');

  // ── Em execução AGORA + indicadores ao vivo (independe do período) ───────
  const todasOS = STORE.getAllOS();
  const emRua = todasOS.filter(o => OPERACAO.naRua(o))
    .sort((a, b) => (a.horaSaida || '').localeCompare(b.horaSaida || ''));
  const agendadasHoje = OPERACAO.programadas(todasOS,hojeISO(),hojeISO()).length;
  const aptas = todasOS.filter(o => calcStatus(o) === 'apto').length;

  const execCards = emRua.map(os => `
    <div class="exec-now-card st-em_andamento" data-os-id="${esc(os.id)}">
      <div class="enc-top"><strong>O.S ${esc(os.numero||'—')}</strong> · ${esc(os.cliente||'')}</div>
      <div class="enc-sub">👷 ${esc(OPERACAO.equipeTexto(os, ', ')||'—')}${os.horaSaida?` · 🚗 saída ${esc(os.horaSaida)}`:''}</div>
    </div>`).join('');

  // ── Ranking de operadores (preenchimento do sistema) ─────────────────────
  const porOper = {};
  todasOS.forEach(os => {
    const nome = os.atualizadoPor || os.aptoPor || os.criadoPor;
    if (!nome || /mubisys|autom[aá]tic|sistema/i.test(nome)) return;
    if (!porOper[nome]) porOper[nome] = { os: 0, soma: 0 };
    porOper[nome].os++;
    porOper[nome].soma += fichaPercent(os);
  });
  const rankOper = Object.entries(porOper).sort((a, b) => b[1].soma - a[1].soma).map(([nome, d], i) => {
    const medalha = `${i+1}.`;
    const media = d.os ? Math.round(d.soma / d.os) : 0;
    return `<tr class="row-click" data-detail="oper:${esc(nome)}"><td>${medalha} ${esc(nome)}</td><td>${d.os}</td><td>${media}%</td></tr>`;
  }).join('');

  // ── Comparativo com período anterior (mesmo tamanho) ─────────────────────
  let prevTxt = '', deCobertura = de;
  if (STATE.painelModo === 'periodo' && STATE._painelDe && STATE._painelAte) {
    const de = parseLocalDate(STATE._painelDe), ate = parseLocalDate(STATE._painelAte);
    const dias = Math.round((ate - de) / 86400000) + 1;
    const pAte = new Date(de); pAte.setDate(de.getDate() - 1);
    const pDe = new Date(pAte); pDe.setDate(pAte.getDate() - (dias - 1));
    const pDeS = ymdLocal(pDe), pAteS = ymdLocal(pAte);
    const prev = base.filter(o => !isInterno(o) && OPERACAO.diasAgenda(o).some(d => OPERACAO.emIntervalo(d,pDeS,pAteS)));
    deCobertura = pDeS;   // o comparativo também precisa do período anterior inteiro
    const delta = todas.length - prev.length;
    const seta = delta > 0 ? '▲' : (delta < 0 ? '▼' : '▬');
    const cor = delta > 0 ? 'var(--green)' : (delta < 0 ? 'var(--red)' : 'var(--muted)');
    prevTxt = `<span class="prev-cmp" style="color:${cor}">${seta} ${Math.abs(delta)} vs período anterior (${prev.length})</span>`;
  }
  const cobertura = analiseCobertura(deCobertura, ate, () => { if (STATE.activeTab === 'painel') repintarSeLivre(); });

  // ── Tendências ────────────────────────────────────────────────────────────
  const trendHTML = `
    ${trendBlock('🚚 Carro mais utilizado', 'veiculo', contar(todas.filter(o => !OPERACAO.semCarro(o)), o => o.veiculo))}
    ${trendBlock('🛠 Ferramentas mais usadas', 'ferramenta', contar(todas, o => o.ferramentas))}
    ${trendBlock('📅 Períodos programados', 'periodo', contar(todas, o => (o.instalacao && o.instalacao.periodo)))}
    ${trendBlock('📦 Insumos mais utilizados', 'suprimento', contar(todas, o => o.suprimentos))}`;

  // ── Serviços por funcionário ─────────────────────────────────────────────
  const pessoas = peopleList();
  const selFunc = STATE._painelFunc || '';
  const funcOpts = pessoas.map(p => `<option ${selFunc===p?'selected':''}>${esc(p)}</option>`).join('');

  // ── Produtividade por funcionário (relatório mensal — movido do Painel de Controle, item 7) ──
  const prodMes = STATE._prodMes || hojeISO().slice(0, 7);

  el.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card clickable" data-detail="todas"><div class="kpi-val">${todas.length}</div><div class="kpi-lbl">Agendadas no período · inclui encerradas</div></div>
      <div class="kpi-card clickable" data-detail="finalizadas"><div class="kpi-val">${finalizadas.length}</div><div class="kpi-lbl">Conclusões registradas no período</div></div>
      <div class="kpi-card clickable" data-detail="retrab"><div class="kpi-val">${comRetrab}</div><div class="kpi-lbl">Com retrabalho</div></div>
      <div class="kpi-card"><div class="kpi-val">${horas.length ? mediaH.toFixed(1)+'h' : '—'}</div><div class="kpi-lbl">Tempo entre saída e retorno · ${horas.length} ${horas.length===1?'registro':'registros'}</div></div>
      <div class="kpi-card clickable live" data-detail="emrua"><div class="kpi-val">${emRua.length}</div><div class="kpi-lbl">Em execução agora</div></div>
      <div class="kpi-card clickable" data-detail="hoje"><div class="kpi-val">${agendadasHoje}</div><div class="kpi-lbl">Instalações em aberto hoje</div></div>
      <div class="kpi-card clickable" data-detail="aptas"><div class="kpi-val">${aptas}</div><div class="kpi-lbl">Aptas (aguardando)</div></div>
    </div>
    ${cobertura.txt ? `<p class="metricas-nota"><strong>${esc(cobertura.txt)}</strong></p>` : ''}
    <p class="metricas-nota">Conclusões usam a data de finalização registrada pela equipe e incluem retiradas. Tempo inclui deslocamento; não mede horas produtivas. Os três últimos indicadores mostram a situação atual.</p>
    ${recebidasERP.length ? `<button class="btn-ghost erp-aviso" data-detail="erp">↻ ${recebidasERP.length} ${recebidasERP.length===1?'encerramento recebido':'encerramentos recebidos'} do ERP no período · conferir separadamente</button>` : ''}
    ${prevTxt ? `<div style="margin:-6px 0 10px">${prevTxt}</div>` : ''}

    ${painelBloco('linhatempo', 'Linha do tempo <span class="text-muted" style="font-weight:400;font-size:.75rem">(arraste a régua: passado · agora · futuro)</span>', corpoLinhaTempo())}

    ${painelBloco('exec', 'Trabalhos em execução agora',
      `<div class="exec-now-grid">${execCards || emptyState('🚗', 'Ninguém na rua agora', 'Quando uma equipe iniciar uma instalação ela aparece aqui.')}</div>`)}

    ${painelBloco('tend', 'Tendências',
      `<div class="trend-grid">${trendHTML}</div>`)}

    ${painelBloco('func', 'Serviços por funcionário',
      `<div class="filter-bar"><select id="painel-func"><option value="">Selecionar funcionário</option>${funcOpts}</select></div>`)}

    ${painelBloco('oper', 'Qualidade do cadastro por último responsável · histórico completo',
      `<p class="metricas-nota">Agrupa pelo último autor registrado; não mede trabalho realizado por pessoa. O percentual indica campos preenchidos, sem avaliar se o conteúdo está correto.</p><table class="control-table">
        <thead><tr><th>Operador</th><th>O.S preenchidas</th><th>Média preenchimento</th></tr></thead>
        <tbody>${rankOper || '<tr><td colspan="3" class="text-muted" style="text-align:center;padding:12px">Sem dados</td></tr>'}</tbody>
      </table>`)}

    ${painelBloco('nota', 'Evidências nas entregas por pessoa',
      `<p class="metricas-nota">Quantidade de entregas com check-in registrado e serviços de retrabalho. Esses registros não atribuem a causa do problema à pessoa e não geram uma nota automática.</p><table class="control-table">
        <thead><tr><th>Instalador</th><th>Com check-in</th><th>Entregas</th><th>Retrabalhos</th></tr></thead>
        <tbody>${rankNota || '<tr><td colspan="4" class="text-muted" style="text-align:center;padding:12px">Sem dados no período</td></tr>'}</tbody>
      </table>`)}

    ${painelBloco('desemp', 'Desempenho por instalador <span class="text-muted" style="font-weight:400;font-size:.75rem">(clique para ver os serviços)</span>',
      `<table class="control-table">
        <thead><tr><th>Instalador</th><th>Entregas</th><th>%Retrab</th><th>%Check‑in</th><th>Média h</th></tr></thead>
        <tbody>${linhas || '<tr><td colspan="5" class="text-muted" style="text-align:center;padding:12px">Sem dados no período</td></tr>'}</tbody>
      </table>`)}

    ${painelBloco('prodfunc', 'Participação nas instalações concluídas · mês independente',
      `<div class="flex gap-6"><input type="month" id="prod-mes" value="${prodMes}"><button class="btn-primary btn-sm" id="prod-mes-pdf">📄 PDF</button></div>
       <div id="prod-mes-out" style="margin-top:8px"></div>`)}

    ${painelBloco('cmp', 'Comparar colaboradores',
      `<div class="filter-bar">
        <select id="cmp-a"><option value="">Colaborador A</option>${pessoas.map(p=>`<option ${STATE._cmpA===p?'selected':''}>${esc(p)}</option>`).join('')}</select>
        <select id="cmp-b"><option value="">Colaborador B</option>${pessoas.map(p=>`<option ${STATE._cmpB===p?'selected':''}>${esc(p)}</option>`).join('')}</select>
      </div>
      <div id="cmp-out"></div>`)}

    <div id="painel-detail"></div>`;

  bindCardClicks(el);
  wireLinhaTempo(el);

  // Recolher/expandir blocos do Painel (item 5)
  $$('[data-bloco-tog]', el).forEach(h => h.onclick = () => {
    painelVistaToggle(h.dataset.blocoTog);
    const bloco = h.closest('.painel-bloco');
    const corpo = bloco.querySelector('.painel-bloco-corpo');
    const aberto = painelVistaAberta(h.dataset.blocoTog);
    h.setAttribute('aria-expanded',String(aberto));
    corpo.hidden = !aberto;
    bloco.classList.toggle('aberto', aberto);
    const chev = h.querySelector('.bloco-chevron');
    if (chev) chev.textContent = aberto ? '▾' : '▸';
  });

  $$('[data-bloco-tog]', el).forEach(h => h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.click(); } });

  // Cliques em itens (cards KPI, linhas, tendências)
  $$('[data-detail]', el).forEach(node => { node.tabIndex=0; node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click();}};node.onclick = () => {
    STATE._painelDetail = node.dataset.detail;
    renderPainelDetalhe(todas, todasOS, finalizadas, porInst, true);
  }; });

  // Serviços por funcionário
  $('#painel-func').onchange = e => {
    STATE._painelFunc = e.target.value;
    STATE._painelDetail = e.target.value ? ('func:' + e.target.value) : null;
    renderPainelDetalhe(todas, todasOS, finalizadas, porInst, true);
  };

  // Comparativo de colaboradores
  const cmpA = $('#cmp-a'), cmpB = $('#cmp-b');
  const doCmp = () => {
    STATE._cmpA = cmpA.value; STATE._cmpB = cmpB.value;
    renderComparativo(finalizadas);
  };
  cmpA.onchange = doCmp; cmpB.onchange = doCmp;

  // Produtividade por funcionário (relatório mensal — item 7)
  const prodMesInp = $('#prod-mes', el);
  const renderProdMes = () => { const out = $('#prod-mes-out', el); if (out) out.innerHTML = tabelaProdutividadeMes(prodMesInp.value, () => { if (STATE.activeTab === 'painel') renderProdMes(); }); };
  if (prodMesInp) {
    prodMesInp.onchange = () => { STATE._prodMes = prodMesInp.value; renderProdMes(); };
    renderProdMes();
  }
  const prodMesPdf = $('#prod-mes-pdf', el);
  if (prodMesPdf) prodMesPdf.onclick = () => relatorioMensalPorPessoa($('#prod-mes', el).value);

  if (STATE._cmpA || STATE._cmpB) renderComparativo(finalizadas);
  if (STATE._painelDetail) renderPainelDetalhe(todas, todasOS, finalizadas, porInst);
}

// Lista compacta clicável de O.S
function osMiniList(list) {
  if (!list.length) return '<p class="text-muted">Nenhuma O.S.</p>';
  return `<div class="os-list">${list.map(os => `
    <div class="os-list-item st-${calcStatus(os)} ${alertaOS(os)}" data-os-id="${esc(os.id)}">
      <div class="list-info">
        <div class="list-numero">O.S ${esc(os.numero||'—')} <span class="badge st-${calcStatus(os)}">${statusLabelDe(os, calcStatus(os))}</span></div>
        <div class="list-cliente">${esc(os.cliente||'Sem cliente')}${os.servico?' · '+esc(os.servico):''}</div>
        <div class="list-date">📅 ${esc(fmtInstalacao(os.instalacao))}${(os.equipe||[]).length?' · 👷 '+esc(OPERACAO.equipeTexto(os, ', ')):''}</div>
      </div>
    </div>`).join('')}</div>`;
}

// rolar: só quando o detalhe foi pedido por toque. A repintura de cada
// sincronização também passa aqui, e rolar nela puxava a página para baixo
// enquanto o gestor arrastava a Linha do tempo.
function renderPainelDetalhe(todas, todasOS, finalizadas, porInst, rolar) {
  const box = $('#painel-detail');
  if (!box) return;
  const d = STATE._painelDetail;
  if (!d) { box.innerHTML = ''; return; }

  let titulo = '', list = [];
  if (d === 'todas')            { titulo = 'Instalações agendadas no período · inclui encerradas'; list = todas; }
  else if (d === 'finalizadas') { titulo = 'Finalizadas no período'; list = finalizadas; }
  else if (d === 'retrab')      { titulo = 'Com retrabalho'; list = finalizadas.filter(o => o.retrabalho); }
  else if (d === 'erp')         { titulo = 'Encerramentos recebidos do ERP (data de sincronização)'; const {de,ate}=painelIntervalo(); list=todasOS.filter(o => OPERACAO.encerradaERP(o) && OPERACAO.emIntervalo(o.finalizadaEm,de,ate)); }
  else if (d === 'emrua')       { titulo = 'Em execução agora'; list = todasOS.filter(o => OPERACAO.naRua(o)); }
  else if (d === 'hoje')        { titulo = 'Instalações em aberto hoje'; list = OPERACAO.programadas(todasOS,hojeISO(),hojeISO()); }
  else if (d === 'aptas')       { titulo = 'Aptas (aguardando)'; list = todasOS.filter(o => calcStatus(o) === 'apto'); }
  else if (d.startsWith('inst:')) { const n = d.slice(5); titulo = 'Serviços de ' + n; list = finalizadas.filter(o => naEquipe(o, n)); }
  else if (d.startsWith('oper:')) { const n = d.slice(5); titulo = 'O.S preenchidas por ' + n; list = todasOS.filter(o => (o.atualizadoPor||o.aptoPor||o.criadoPor) === n); }
  else if (d.startsWith('func:')) { const n = d.slice(5); titulo = 'Todos os serviços de ' + n; list = todasOS.filter(o => naEquipe(o, n) || (o.atualizadoPor||o.criadoPor) === n); }
  else if (d.startsWith('trend:')) {
    const [, tipo, ...rest] = d.split(':'); const val = rest.join(':');
    titulo = `${val}`;
    const has = { veiculo: o => o.veiculo === val, ferramenta: o => (o.ferramentas||[]).includes(val), periodo: o => (o.instalacao&&o.instalacao.periodo) === val, suprimento: o => (o.suprimentos||[]).includes(val) }[tipo];
    list = has ? todas.filter(has) : [];
  }

  box.innerHTML = `
    <div class="painel-detail-head">
      <h3 class="painel-h" style="margin:0">📋 ${esc(titulo)} <span class="text-muted" style="font-weight:400">(${list.length})</span></h3>
      <button class="btn-ghost btn-xs" id="detail-close">✕ fechar</button>
    </div>
    ${osMiniList(list)}`;
  bindCardClicks(box);
  $('#detail-close').onclick = () => { STATE._painelDetail = null; STATE._painelFunc = ''; box.innerHTML = ''; const sf = $('#painel-func'); if (sf) sf.value = ''; };
  if (rolar) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderComparativo(finalizadas) {
  const out = $('#cmp-out');
  if (!out) return;
  const a = STATE._cmpA, b = STATE._cmpB;
  if (!a && !b) { out.innerHTML = ''; return; }
  const stats = statsPorInstalador(finalizadas);
  const col = nome => {
    const d = stats[nome] || { entregas: 0, retrab: 0, checkin: 0, horas: [] };
    const mh = d.horas.length ? (d.horas.reduce((x, y) => x + y, 0) / d.horas.length).toFixed(1) + 'h' : '—';
    return { entregas: d.entregas, retrab: d.entregas ? Math.round(d.retrab / d.entregas * 100) + '%' : '0%', checkin: d.entregas ? Math.round(d.checkin / d.entregas * 100) + '%' : '0%', mh };
  };
  const ca = col(a), cb = col(b);
  const linha = (lbl, va, vb) => `<tr><td>${lbl}</td><td>${va}</td><td>${vb}</td></tr>`;
  out.innerHTML = `
    <table class="control-table" style="margin-top:8px">
      <thead><tr><th>Métrica</th><th>${esc(a||'A')}</th><th>${esc(b||'B')}</th></tr></thead>
      <tbody>
        ${linha('Entregas', ca.entregas, cb.entregas)}
        ${linha('% Retrabalho', ca.retrab, cb.retrab)}
        ${linha('% Check‑in', ca.checkin, cb.checkin)}
        ${linha('Tempo entre saída e retorno', ca.mh, cb.mh)}
      </tbody>
    </table>`;
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: PROGRAMAÇÃO (Instalação) — Calendário / Lista
   ══════════════════════════════════════════════════════════════════════════ */
function renderConferenciaDia() {
  const el = $('#prog-conferencia'); if (!el) return;
  const data = STATE._progDia || hojeISO();
  const all = STORE.getAllOS(), lista = OPERACAO.programadas(all,data,data);
  const grupos = {
    todas:lista,
    pcp:lista.filter(o => !o.liberadoPCP),
    equipe:lista.filter(o => !OPERACAO.equipe(o).length),
    veiculo:lista.filter(o => !String(o.veiculo || '').trim()),
    // Confirmação vale NO DIA (mesma regra do "Liberar carro" e do próximo
    // passo): a de sexta não libera o carro de segunda. Quem já saiu não reconfirma.
    cliente:lista.filter(o => o.confirmacao !== 'Confirmado' || (!o.horaSaida && !OPERACAO.confirmadaHoje(o, data))),
    // Instalação que não saiu (chuva, cliente fechado) continua aberta com a data
    // velha e sumia do dia: fica à parte até ganhar nova data.
    vencidas:all.filter(o => {
      if (o.finalizadaEm || OPERACAO.interno(o)) return false;
      // Já saiu (ou foi e voltou): o serviço aconteceu, falta só finalizar.
      // Convidar a remarcar zerava a confirmação de um serviço feito.
      if (o.horaSaida || o.saidaEm || o.horaRetorno || o.retornoEm) return false;
      const dias = OPERACAO.diasAgenda(o), ult = dias[dias.length - 1];
      return !!ult && ult < data && ult >= OPERACAO.somarDias(data, -7);
    })
  };
  const conflitos = OPERACAO.conflitos(all,data);
  const defs=[['todas','Instalações previstas'],['pcp','PCP pendente'],['equipe','Sem equipe'],['veiculo','Sem veículo'],['cliente','Cliente a confirmar'],['vencidas','Agenda passou, sem nova data']];
  const foco = STATE._progFoco || 'todas';
  el.innerHTML = `<div class="gestao-head"><div><h2>Conferência do dia · ${fmtDataBR(data)}</h2><p>Somente instalações em aberto. Inclui serviços de vários dias em andamento. As que ficaram para trás nos últimos 7 dias aparecem à parte. Confira os impedimentos antes de liberar a equipe.</p></div></div>
    <div class="gestao-indicadores">${defs.map(([k,n]) => `<button class="gestao-indicador ${foco===k?'selecionado':''}" data-dia-grupo="${k}" aria-pressed="${foco===k}"><span>${n}</span><strong>${grupos[k].length}</strong></button>`).join('')}</div>
    ${conflitos.length ? `<details class="conflitos-agenda" open><summary>${conflitos.length} ${conflitos.length===1?'possível conflito':'possíveis conflitos'} de equipe ou veículo</summary><p>São cruzamentos no mesmo dia e período. Horários sem duração exigem conferência; vários serviços podem caber no mesmo turno.</p>${conflitos.map(c => `<div class="conflito-linha"><strong>${esc([...c.equipe,c.veiculo].filter(Boolean).join(' · '))}</strong><span>${[c.a,c.b].map(o => `<button class="btn-ghost btn-sm" data-os-id="${esc(o.id)}">O.S ${esc(o.numero||'—')} · ${esc(rotuloHora(o))}</button>`).join(' × ')}</span></div>`).join('')}</details>` : '<p class="metricas-nota">Nenhuma sobreposição encontrada entre os recursos cadastrados. Isso não comprova capacidade disponível: faltam duração e deslocamento por serviço.</p>'}
    <div class="gestao-detalhe">${osMiniList(grupos[foco] || lista)}</div>`;
  $$('[data-dia-grupo]',el).forEach(b => b.onclick = () => { STATE._progFoco=b.dataset.diaGrupo; renderConferenciaDia(); });
  bindCardClicks(el);
}

function renderProgramacao() {
  const el = $('#panel-programacao');
  if (!STATE._fProg) STATE._fProg = {...OPERACAO.periodoRapido('7',hojeISO(),true), rapido: '7'};
  periodoVivo('_fProg');
  el.innerHTML = `
    <div class="filter-bar">
      <div class="view-toggle">
        <button id="vt-cal" class="${STATE.calView==='cal'?'active':''}">📋 Kanban</button>
        <button id="vt-lista" class="${STATE.calView==='lista'?'active':''}">☰ Lista</button>
      </div>
      <div class="rel-dia">
        <label>Conferir dia <input type="date" id="rel-data" value="${STATE._progDia || hojeISO()}"></label>
        <button class="btn-ghost btn-sm" id="rel-pdf" title="Lista de serviços do dia em PDF">📄 Serviços do dia</button>
        <button class="btn-ghost btn-sm" id="rel-wpp" title="Enviar a lista do dia por WhatsApp">💬 Enviar dia</button>
      </div>
    </div>
    <div id="prog-conferencia" class="gestao-box"></div>
    <h2 class="secao-titulo">Agenda de instalações em aberto</h2>
    <div class="filter-bar">${filtroPeriodoHTML('_fProg')}</div>
    <div id="prog-content"></div>`;
  $('#vt-cal').onclick = () => { STATE.calView = 'cal'; renderProgramacao(); };
  $('#vt-lista').onclick = () => { STATE.calView = 'lista'; renderProgramacao(); };
  $('#rel-pdf').onclick = () => relatorioServicosDia($('#rel-data').value);
  $('#rel-wpp').onclick = () => whatsappServicosDia($('#rel-data').value);
  $('#rel-data').onchange = e => { STATE._progDia=e.target.value || hojeISO(); renderConferenciaDia(); };
  renderConferenciaDia();
  wireFiltroPeriodo(el, '_fProg', () => renderProgramacao());
  if (STATE.calView === 'cal') renderKanban();
  else renderProgLista();
}

// Ordena por horário dentro do dia: Manhã < Tarde < Dia inteiro; "Horário" usa a hora.
function ordemHora(os) {
  const inst = os.instalacao || {};
  if (inst.periodo === 'Horário' && inst.hora) return inst.hora;
  if (inst.periodo === 'Manhã') return '08:00';
  if (inst.periodo === 'Tarde') return '13:00';
  if (inst.periodo === 'Dia inteiro') return '00:00';
  return '23:59';
}
function rotuloHora(os) {
  const inst = os.instalacao || {};
  if (inst.periodo === 'Horário' && inst.hora) return inst.hora;
  return inst.periodo || '—';
}

function renderProgLista() {
  const el = $('#prog-content');
  const f = STATE._fProg || {};
  const list = OPERACAO.programadas(STORE.getAllOS(),f.de,f.ate)
    .sort((a, b) => a.instalacao.data.localeCompare(b.instalacao.data));
  el.innerHTML = `<div class="cards-grid">${list.map(osCardHTML).join('') || emptyState('📅', 'Nenhuma O.S no período', 'Ajuste o filtro de datas ou confirme datas na aba PCP.')}</div>`;
  bindCardClicks(el);
}

function renderKanban() {
  const el = $('#prog-content');
  const hojeStr = ymdLocal(new Date());
  const all = OPERACAO.programadas(STORE.getAllOS());

  // indexa O.S por dia (considerando duracaoDias)
  const porDia = {};
  all.forEach(os => {
    OPERACAO.diasAgenda(os).forEach(d => (porDia[d] = porDia[d] || []).push(os));
  });

  // Com filtro de período ativo, usa o intervalo; senão, de hoje em diante.
  const f = STATE._fProg;
  const temFiltro = f && (f.de || f.ate);
  const dias = Object.keys(porDia)
    .filter(k => dentroPeriodo(k, '_fProg'))
    .sort();

  if (!dias.length) {
    el.innerHTML = `<p class="text-muted">${temFiltro ? 'Nenhuma instalação no período selecionado.' : 'Nenhuma instalação agendada de hoje em diante.'}</p>`;
    return;
  }

  const colunas = dias.map(key => {
    const d = parseLocalDate(key);
    const titulo = `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;
    const lista = porDia[key].slice().sort((a, b) => ordemHora(a).localeCompare(ordemHora(b)));
    const cards = lista.map(os => {
      const st = calcStatus(os);
      return `<div class="kanban-card st-${st} ${alertaOS(os)}" data-kan-os="${esc(os.id)}">
        <div class="kanban-hora">⏰ ${esc(rotuloHora(os))}</div>
        <div class="kanban-os">O.S ${esc(os.numero || '—')}</div>
        <div class="kanban-cliente">${esc(os.cliente || 'Sem cliente')}</div>
        <div class="kanban-pendencias">${esc([!os.liberadoPCP && 'PCP pendente',!OPERACAO.equipe(os).length && 'Sem equipe',!os.veiculo && 'Sem veículo'].filter(Boolean).join(' · ') || statusLabelDe(os,st))}</div>
        ${(os.equipe||[]).length ? `<div class="kanban-equipe">👷 ${esc(OPERACAO.equipeTexto(os, ', '))}</div>` : ''}
      </div>`;
    }).join('');
    return `<div class="kanban-col ${key===hojeStr?'today':''}">
      <div class="kanban-col-head">
        ${esc(titulo)}${key===hojeStr?' · Hoje':''}
        <span class="kanban-count">${lista.length}</span>
        <button class="btn-xs btn-ghost" data-kan-pdf="${key}" title="Espelho do dia">🖨</button>
      </div>
      <div class="kanban-col-body">${cards}</div>
    </div>`;
  }).join('');

  el.innerHTML = `<div class="kanban">${colunas}</div>`;

  $$('[data-kan-os]', el).forEach(c => { c.tabIndex=0; c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();c.click();}}; c.onclick = () => {
    const os = STORE.getOS(c.dataset.kanOs);
    if (os) openModal(os);
  }; });
  $$('[data-kan-pdf]', el).forEach(b => b.onclick = e => {
    e.stopPropagation();
    const key = b.dataset.kanPdf;
    exportarDiaPDF(key, (porDia[key] || []));
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: EXECUÇÃO ("na rua")
   ══════════════════════════════════════════════════════════════════════════ */
function renderExecucao() {
  const el = $('#panel-execucao');
  const list = STORE.getAllOS().filter(o => !isInterno(o) && !o.finalizadaEm && (o.liberadoPCP || o.horaSaida || o.saidaEm))
    // Serviço de vários dias entra em qualquer dia da agenda, não só no de início;
    // e saída sem retorno fica sempre, porque pede conferência seja qual for o filtro.
    .filter(o => OPERACAO.situacaoSaida(o) !== ''
      || OPERACAO.diasAgenda(o).some(d => dentroPeriodo(d, '_fExec'))
      || dentroPeriodo(o.instalacao && o.instalacao.data, '_fExec'));
  // na-rua primeiro
  list.sort((a, b) => {
    const ra = OPERACAO.naRua(a) ? 0 : 1;
    const rb = OPERACAO.naRua(b) ? 0 : 1;
    if (ra !== rb) return ra - rb;
    return (a.instalacao?.data || '').localeCompare(b.instalacao?.data || '');
  });

  const naRua = list.filter(o => OPERACAO.naRua(o)).length;
  const conferir = list.filter(o => ['sem-retorno','conferir'].includes(OPERACAO.situacaoSaida(o))).length;
  const atrasadas = list.filter(estaAtrasada).length;

  el.innerHTML = `
    <div class="casa-pagina-head">
      <div><h2>Execução</h2><p>O.S externas em aberto que o PCP já liberou ou que têm saída registrada. Quem está na rua vem primeiro.</p></div>
    </div>
    <div class="filter-bar">${filtroPeriodoHTML('_fExec')}</div>
    <div class="exec-resumo">
      <span class="exec-chip">🛠 ${list.length} instalações para acompanhar</span>
      <span class="exec-chip">🚗 ${naRua} saída${naRua === 1 ? '' : 's'} sem retorno hoje</span>
      ${conferir ? `<span class="exec-chip exec-chip-atraso">${conferir} saída${conferir === 1 ? '' : 's'} a conferir</span>` : ''}
      ${atrasadas ? `<span class="exec-chip exec-chip-atraso">⏰ ${atrasadas} atrasada${atrasadas === 1 ? '' : 's'}</span>` : ''}
    </div>
    <div class="os-list">${list.map(execItemHTML).join('') || emptyState('🛠', 'Nenhuma O.S para acompanhar', 'Aparecem aqui as O.S externas em aberto que o PCP já liberou ou que têm saída registrada.')}</div>`;
  wireFiltroPeriodo(el, '_fExec', () => renderExecucao());

  $$('[data-os-id]', el).forEach(item => {
    item.onclick = e => {
      if (e.target.closest('[data-inline]')) return;
      const os = STORE.getOS(item.dataset.osId);
      if (os) openModal(os);
    };
  });
  // botões inline
  $$('[data-inline="carro"]', el).forEach(b => b.onclick = () => {
    const os = STORE.getOS(b.dataset.id);
    if (!os) { toast('O.S não encontrada (pode ter sido removida em outro aparelho).', 'error'); renderExecucao(); return; }
    if (!os.liberadoPCP || !OPERACAO.agendaCompleta(os) || !OPERACAO.confirmadaHoje(os)) { toast('Libere o PCP, complete a programação e confirme o cliente hoje antes de liberar o carro.', 'error'); return; }
    os.carroLiberado = true; os.carroLiberadoPor = STATE.user.nome; os.carroLiberadoEm = nowISO();
    os.atualizadoEm = nowISO(); os.atualizadoPor = STATE.user.nome;
    STORE.saveOS(os); renderExecucao(); toast('Carro liberado', 'success');
  });
  $$('[data-inline="checkout"]', el).forEach(b => b.onclick = () => {
    const os = STORE.getOS(b.dataset.id);
    if (os) openModal(os, 'exec');
  });
  $$('[data-inline="passo"]', el).forEach(b => b.onclick = () => agirProximoPasso(b.dataset.id, b.dataset.acao));
}

function execItemHTML(os) {
  const st = calcStatus(os);
  const naRua = OPERACAO.naRua(os);
  const conferir = ['sem-retorno','conferir'].includes(OPERACAO.situacaoSaida(os));
  /* "🚗 Liberar" só quando dá para liberar. Antes ele aparecia em toda linha
     sem carro liberado e falhava em quase todas (falta confirmar hoje, falta
     programar); agora a linha diz o próximo passo -- a MESMA régua do card
     (proximoPasso) -- e o botão faz esse passo. */
  const pp = proximoPasso(os);
  const podeLiberarCarro = !os.carroLiberado && !os.horaSaida && os.liberadoPCP && OPERACAO.agendaCompleta(os) && OPERACAO.confirmadaHoje(os);
  const passo = pp && !podeLiberarCarro && pp.acao !== 'saida'
    ? `<button class="btn-ghost btn-sm" data-inline="passo" data-acao="${esc(pp.acao)}" data-id="${esc(os.id)}" title="${esc(pp.label)}">${esc(pp.cta)}</button>` : '';
  return `
    <div class="os-list-item st-${st} ${alertaOS(os)}" data-os-id="${esc(os.id)}">
      <div class="list-info">
        <div class="list-numero">O.S ${esc(os.numero || '—')} <span class="badge st-${st}">${esc(statusLabelDe(os, st))}</span>${OPERACAO.paradoNoCliente(os) ? ' <span class="tag-parado">⏸ parado no cliente</span>' : ''} ${naRua ? '🚗 na rua' : ''}${conferir ? ' <span class="tag-atraso">Saída antiga ou sem data · conferir retorno</span>' : ''}${estaAtrasada(os) ? ' <span class="tag-atraso">⏰ atrasada</span>' : ''}</div>
        <div class="list-cliente">${esc(os.cliente)} · ${esc(os.endereco || '')}</div>
        <div class="list-date">📅 ${esc(fmtInstalacao(os.instalacao))} · 👷 ${esc(OPERACAO.equipeTexto(os, ', ') || '—')}</div>
        ${pp && !podeLiberarCarro && !os.horaSaida ? `<div class="exec-proximo">Próximo passo: ${esc(pp.label)}</div>` : ''}
      </div>
      <div class="list-actions edit-only">
        ${podeLiberarCarro ? `<button class="btn-primary btn-sm" data-inline="carro" data-id="${esc(os.id)}">${OPERACAO.semCarro(os) ? '🏠 Liberar saída' : '🚗 Liberar carro'}</button>` : passo}
        <button class="btn-ghost btn-sm" data-inline="checkout" data-id="${esc(os.id)}">Check‑out</button>
      </div>
    </div>`;
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: RETRABALHO
   ══════════════════════════════════════════════════════════════════════════ */
// A chave do técnico usa a identidade existente do RH; o responsável pode ser nome ou setor.
function retrabalhoTecnicos(p) {
  const equipe = p.filha ? OPERACAO.equipe(p.filha) : [];
  return equipe.length ? equipe : (p.orig?.resolvidoPor ? [p.orig.resolvidoPor] : []);
}
function retrabalhoResponsavelChave(p) {
  const nome = String(p.orig?.responsavelEtapa || '').trim().replace(/\s+/g, ' ');
  return nome ? 'r:' + nome.toLocaleLowerCase('pt-BR') : '__sem__';
}
function retrabalhoTecnicoChave(pessoa) {
  return 't:' + OPERACAO.chavePessoa(pessoa);
}
function retrabalhoResolvido(p) {
  return !!(p.filha ? p.filha.finalizadaEm : p.orig?.dataResolvido);
}
function retrabalhoFiltrarPessoas(pares, filtro = {}) {
  return pares.filter(p => (!filtro.responsavel || retrabalhoResponsavelChave(p) === filtro.responsavel)
    && (!filtro.tecnico || (filtro.tecnico === '__sem__'
      ? !retrabalhoTecnicos(p).length
      : retrabalhoTecnicos(p).some(x => retrabalhoTecnicoChave(x) === filtro.tecnico))));
}
// Índices por número e ID evitam procurar a carteira inteira para cada filha.
// Número duplicado só vincula com originalId explícito; nunca escolhe por acaso.
function retrabalhoPares(todas, cfg) {
  const porNumero = new Map(), porId = new Map(), filhaDe = new Map();
  for (const o of todas) {
    const numero = String(o.numero || '').trim();
    if (!porNumero.has(numero)) porNumero.set(numero, []);
    porNumero.get(numero).push(o);
    if (!porId.has(o.id)) porId.set(o.id, o);
    const original = String(o.osOriginal || '').trim();
    if (original) {
      if (!filhaDe.has(original)) filhaDe.set(original, []);
      filhaDe.get(original).push(o);
    }
  }
  const originalDe = (f, numero) => {
    const id = cfg.medicoesRetrabalho?.[f.id]?.originalId;
    if (id) return porId.get(id) || null;
    const candidatas = porNumero.get(numero) || [];
    return candidatas.length === 1 ? candidatas[0] : null;
  };
  const pares = [], filhasVistas = new Set();
  for (const o of todas.filter(x => x.retrabalho)) {
    const num = String(o.numero || '').trim();
    const filhas = num ? (filhaDe.get(num) || []).filter(f => originalDe(f, num) === o) : [];
    if (filhas.length) for (const filha of filhas) {
      pares.push({num, orig:o, filha}); filhasVistas.add(filha.id);
    }
    else pares.push({num, orig:o, filha:null});
  }
  for (const filha of todas) {
    const num = String(filha.osOriginal || '').trim();
    if (num && !filhasVistas.has(filha.id)) pares.push({num, orig:originalDe(filha, num), filha});
  }
  return pares;
}
function renderRetrabalho() {
  const el = $('#panel-retrabalho');
  const todas = osAnalise(); // Inclui o histórico já buscado.
  const cfg = STORE.getCFG();
  const pares = retrabalhoPares(todas, cfg);
  const dataPar = p => (p.orig && p.orig.dataRetrabalho) || (p.filha
    ? (OPERACAO.dia(p.filha.finalizadaEm) || OPERACAO.dia(p.filha.instalacao && p.filha.instalacao.data) || diaLocalISO(p.filha.criadoEm) || '')
    : (p.orig ? (p.orig.dataResolvido || diaLocalISO(p.orig.atualizadoEm) || '') : ''));
  const filtroPessoas = STATE._fRetraPessoas || {};
  const situacao = ['', 'pendentes', 'resolvidos'].includes(STATE._fRetraSituacao) ? STATE._fRetraSituacao : 'pendentes';
  const rotuloSituacao = situacao === 'pendentes' ? 'Pendentes' : situacao === 'resolvidos' ? 'Resolvidos' : 'Todos';
  const responsaveis = new Map(), tecnicos = new Map();
  for (const p of pares) {
    const nome = String(p.orig?.responsavelEtapa || '').trim().replace(/\s+/g, ' ');
    if (nome) responsaveis.set(retrabalhoResponsavelChave(p), nome);
    for (const pessoa of retrabalhoTecnicos(p)) tecnicos.set(retrabalhoTecnicoChave(pessoa), OPERACAO.nomePessoa(pessoa));
  }
  const opcoes = (mapa, valor) => [...mapa, ...(valor && valor !== '__sem__' && !mapa.has(valor) ? [[valor, 'Não disponível neste recorte']] : [])].sort((a,b) => a[1].localeCompare(b[1], 'pt-BR'))
    .map(([chave,nome]) => `<option value="${esc(chave)}" ${valor === chave ? 'selected' : ''}>${esc(nome)}</option>`).join('');
  const filtroAtivo = !!(filtroPessoas.responsavel || filtroPessoas.tecnico);
  const rotuloFiltro = (mapa, valor) => !valor ? 'Todos' : valor === '__sem__' ? 'Não informado' : mapa.get(valor) || 'Não disponível neste recorte';
  const resumoFiltro = `Situação: ${rotuloSituacao} · Responsável da etapa: ${rotuloFiltro(responsaveis, filtroPessoas.responsavel)} · Técnico da correção: ${rotuloFiltro(tecnicos, filtroPessoas.tecnico)}`;
  const noPeriodo = pares.filter(p => dentroPeriodo(dataPar(p), '_fRetra'));
  const porPessoas = retrabalhoFiltrarPessoas(noPeriodo, filtroPessoas);
  const totalResolvidos = porPessoas.filter(retrabalhoResolvido).length;
  const totalPendentes = porPessoas.length - totalResolvidos;
  const lista = porPessoas
    .filter(p => !situacao || retrabalhoResolvido(p) === (situacao === 'resolvidos'))
    .sort((a, b) => String(dataPar(b)).localeCompare(String(dataPar(a))));

  // Custo: horas (saída→retorno) e km (retorno−saída) da O.S FILHA -- a
  // viagem da correção, não a original. Em reais só se a casa cadastrou
  // R$/hora e R$/km em Configurações; senão mostra horas e km crus.
  const cc = cfg.custoRetrabalho || {};
  const rHora = Number(cc.hora) || 0, rKm = Number(cc.km) || 0;
  const custoDe = f => {
    if (!f) return { horas: null, km: null, reais: null };
    const h = OPERACAO.horas(f);
    const ks = Number(f.kmSaida), kr = Number(f.kmRetorno);
    const km = ks > 0 && kr > ks ? kr - ks : null;
    const reais = (rHora || rKm) && (h != null || km != null) ? (h || 0) * rHora + (km || 0) * rKm : null;
    return { horas: h, km, reais };
  };
  const custosVistos = new Set();
  const custos = lista.map(p => {
    if (p.filha?.id && custosVistos.has(p.filha.id))
      return {horas:null, km:null, reais:null, rotulo:'Correção já contabilizada'};
    if (p.filha?.id) custosVistos.add(p.filha.id);
    if (typeof OPREV === 'undefined') return custoDe(p.filha);
    const medido = OPREV.custoCorrecao(p.filha, cfg, OPERACAO);
    return {...medido, reais:medido.centavos == null ? null : medido.centavos / 100};
  });
  const somaH = custos.reduce((s, c) => s + (c.horas || 0), 0);
  const somaKm = custos.reduce((s, c) => s + (c.km || 0), 0);
  const somaR = custos.reduce((s, c) => s + (c.reais || 0), 0);
  const semCusto = custos.filter(c => c.reais == null).length;
  const f = STATE._fRetra || { de: '', ate: '' };
  const indicador = OPERACAO.taxaRetrabalho(todas, f.de, f.ate);
  const entregues = indicador.entregues, taxa = indicador.taxa;
  const pendentes = lista.filter(p => !retrabalhoResolvido(p)).length;
  const fmtH = h => h == null ? '—' : (h < 1 ? Math.round(h * 60) + ' min' : (Math.round(h * 10) / 10).toString().replace('.', ',') + ' h');

  // Barras: por técnico (equipe da filha, senão quem resolveu) e por serviço da original.
  const conta = (chaves) => { const m = new Map(); for (const k of chaves) if (k) m.set(k, (m.get(k) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8); };
  const porTecnico = conta(lista.flatMap(p => retrabalhoTecnicos(p).map(x => OPERACAO.nomePessoa(x))));
  const porEtapa = conta(lista.map(p => p.orig ? String(p.orig.etapaOrigem || '').trim() : ''));
  const porCausa = conta(lista.map(p => p.orig ? String(p.orig.causaRaiz || p.orig.causa || '').trim() : ''));
  const semTaxonomia = lista.filter(p => p.orig && !(p.orig.etapaOrigem && p.orig.causaRaiz)).length;
  const barras = (pares_, total, cor) => pares_.map(([nome, n]) => `<div class="fin-colab">
      <span class="fin-colab-nome" title="${esc(nome)}">${esc(nome)}</span>
      <span class="fin-colab-bar"><span style="width:${Math.round(n / total * 100)}%;${cor ? 'background:' + cor : ''}"></span></span>
      <span class="fin-colab-num">${n} <span class="fin-colab-pct">(${Math.round(n / total * 100)}%)</span></span>
    </div>`).join('') || '<p class="text-muted">Sem dados no período.</p>';

  el.innerHTML = `
    <div class="casa-pagina-head">
      <div><h2>Retrabalho</h2><p>O.S que voltaram e a correção emitida para cada uma. Quem refez, de onde veio e quanto custou.</p></div><button class="btn-ghost" id="retra-pdf">🖨 Salvar análise em PDF</button>
    </div>
    <div class="filter-bar">${filtroPeriodoHTML('_fRetra')}</div>
    <div class="filter-bar retra-filtros-pessoas">
      <label for="retra-situacao">Situação <select id="retra-situacao"><option value="">Todos</option><option value="pendentes" ${situacao === 'pendentes' ? 'selected' : ''}>Pendentes</option><option value="resolvidos" ${situacao === 'resolvidos' ? 'selected' : ''}>Resolvidos</option></select></label>
      <label for="retra-responsavel">Responsável da etapa <select id="retra-responsavel"><option value="">Todos</option><option value="__sem__" ${filtroPessoas.responsavel === '__sem__' ? 'selected' : ''}>Não informado</option>${opcoes(responsaveis, filtroPessoas.responsavel)}</select></label>
      <label for="retra-tecnico">Técnico da correção <select id="retra-tecnico"><option value="">Todos</option><option value="__sem__" ${filtroPessoas.tecnico === '__sem__' ? 'selected' : ''}>Não informado</option>${opcoes(tecnicos, filtroPessoas.tecnico)}</select></label>
      <button class="btn-ghost btn-sm" id="retra-limpar-pessoas" ${filtroAtivo ? '' : 'disabled'}>Limpar responsável e técnico</button>
    </div>
    <p class="metricas-nota retra-contagens"><button type="button" id="retra-contagem-todos" class="badge retra-todos retra-contagem" aria-pressed="${situacao === ''}">Todos · ${porPessoas.length}</button> · <button type="button" id="retra-contagem-pendentes" class="badge st-retrabalho retra-contagem" aria-pressed="${situacao === 'pendentes'}">${totalPendentes} pendente${totalPendentes === 1 ? '' : 's'}</button> · <button type="button" id="retra-contagem-resolvidos" class="badge st-finalizada retra-contagem" aria-pressed="${situacao === 'resolvidos'}">${totalResolvidos} resolvido${totalResolvidos === 1 ? '' : 's'}</button> <button type="button" class="btn-ghost btn-sm" id="retra-limpar-todos">Limpar todos os filtros</button> · totais do período e pessoas selecionados, antes do filtro de situação.</p>
    <p class="metricas-nota">${esc(resumoFiltro)} · ${lista.length} de ${noPeriodo.length} retrabalhos no período.</p>
    <div class="casa-kpi-cards">
      <div class="casa-kpi"><b>${lista.length}</b><small>retrabalhos no período${pendentes ? ` · <span class="badge st-retrabalho">${pendentes} pendente${pendentes === 1 ? '' : 's'}</span>` : ''}</small></div>
      <div class="casa-kpi ${semCusto ? 'alerta' : ''}"><b>${semCusto === custos.length ? 'Custo não medido' : custos.some(c=>c.reais!=null) ? brMoney(somaR) : `${custos.some(c => c.horas != null) ? fmtH(somaH) : 'tempo não apurado'} · ${custos.some(c => c.km != null) ? Math.round(somaKm) + ' km' : 'km não apurado'}`}</b><small>custo conhecido · ${custos.length - semCusto} de ${custos.length} intervenções com medição${somaR ? ` · ${fmtH(somaH)} · ${Math.round(somaKm)} km` : ''}${semCusto ? ` · ${semCusto} sem custo monetário medido` : ''}${!(rHora || rKm) ? ' · sem R$/h e R$/km em Configurações' : ''}</small></div>
      <div class="casa-kpi"><b>${taxa == null ? '—' : taxa.toString().replace('.', ',') + '%'}</b><small>${situacao ? (filtroAtivo ? 'Taxa geral do período, sem filtros de pessoas ou situação · ' : 'Taxa geral do período, sem filtro de situação · ') : filtroAtivo ? 'Taxa geral do período, sem filtro de pessoas · ' : ''}O.S. com retrabalho · ${indicador.afetadas} em ${entregues} entrega${entregues === 1 ? '' : 's'} no período</small></div>
    </div>
    <p class="metricas-nota">Taxa calculada sobre entregas originais concluídas pela equipe no período, com retrabalho conhecido até agora. Cancelamentos e O.S. filhas não entram na base. Duas correções da mesma O.S. contam uma vez na taxa. Original = O.S marcada com o problema. Retrabalho = a O.S nova que o ERP emite (aponte a original na ficha dela, campo "🔁 retrabalho da O.S nº"). Sem filha apontada, o custo fica em branco.${semTaxonomia ? ` <strong>${semTaxonomia} sem etapa de origem/causa raiz</strong>: abra a ficha e complete.` : ''}</p>
    <div class="casa-tabela-wrap"><table class="casa-tabela">
      <thead><tr><th>O.S original</th><th>O.S retrabalho</th><th>Cliente</th><th>Motivo</th><th>Responsável da etapa</th><th>Técnico da correção</th><th class="num">Custo</th><th>Data</th></tr></thead>
      <tbody>${lista.map((p, i) => {
        const c = custos[i];
        const o = p.orig, fi = p.filha;
        const tec = retrabalhoTecnicos(p).map(x => OPERACAO.nomePessoa(x)).join(', ') || '—';
        const medicao=cfg.medicoesRetrabalho?.[fi?.id];
        const motivo = o ? [medicao?.causa,medicao?.prevencao&&('prevenção: '+medicao.prevencao),o.problema, o.etapaOrigem && ('origem: ' + o.etapaOrigem), o.causaRaiz || o.causa].filter(Boolean).join(' · ') || '—' : '—';
        const custoTxt = c.reais != null ? brMoney(c.reais) : (c.horas != null || c.km != null ? `${fmtH(c.horas)}${c.km != null ? ' · ' + Math.round(c.km) + ' km' : ''}` : '<span class="badge sem-valor">sem viagem</span>');
        const d = dataPar(p);
        const pendente = !retrabalhoResolvido(p);
        const abre = o || fi;
        // A ficha abre na Jornada, onde ficam etapa de origem e causa raiz (revisão da F23: a finalizada caía no Fechamento).
        return `<tr class="os-list-item st-${pendente ? 'retrabalho' : 'finalizada'}" data-os-id="${esc(abre.id)}" data-ficha-etapa="exec">
          <td>${o ? `O.S ${esc(p.num)}` : `O.S ${esc(p.num)} <span class="text-muted">(fora do que este aparelho guarda)</span>`} ${pendente ? '<span class="badge st-retrabalho">pendente</span>' : '<span class="badge st-finalizada">resolvido</span>'}</td>
          <td>${fi ? `<button type="button" class="btn-ghost btn-xs" data-abrir-os="${esc(fi.id)}">O.S ${esc(fi.numero || '—')}</button>${fi.finalizadaEm ? ' <span class="badge st-finalizada">feita</span>' : ' <span class="badge st-agendada">aberta</span>'}` : '<span class="badge st-aguardando_producao">sem O.S de retrabalho</span>'}</td>
          <td>${esc((o || fi || {}).cliente || '')}</td>
          <td>${esc(motivo)}</td>
          <td>${esc(String(o?.responsavelEtapa || '').trim() || 'Não informado')}</td>
          <td>${esc(tec)}</td>
          <td class="num">${custoTxt}${c.rotulo?`<small class="bloco">${esc(c.rotulo)}</small>`:''}</td>
          <td>${d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4) : '—'}</td>
        </tr>`;
      }).join('') || `<tr><td colspan="8">${emptyState('✅', 'Nenhum retrabalho neste recorte', 'Ajuste o período, a situação ou os filtros de responsável e técnico.')}</td></tr>`}</tbody>
    </table></div>
    <div class="casa-perf-grid" style="margin-top:14px">
      <section class="casa-prod-box"><h3>Retrabalho por técnico</h3><p>Participação na O.S de retrabalho (quem foi corrigir), ou quem resolveu quando não há O.S filha. Não diz quem causou.</p><div class="fin-colab-lista">${barras(porTecnico, lista.length)}</div></section>
      <section class="casa-prod-box"><h3>Etapa de origem e causa raiz</h3><p>É a base para achar a causa recorrente: onde nasceu (Medição / Arte / Produção / Instalação) e por quê (Erro humano / Material / Comunicação / Especificação / Outro).</p><div class="fin-colab-lista">${barras(porEtapa, lista.length, '#0ea5e9')}</div><hr style="border:0;border-top:1px solid #eef2f7;margin:10px 0"><div class="fin-colab-lista">${barras(porCausa, lista.length, '#8b5cf6')}</div></section>
    </div>`;
  wireFiltroPeriodo(el, '_fRetra', () => renderRetrabalho());
  const seletorSituacao = $('#retra-situacao', el);
  seletorSituacao.onchange = () => {
    STATE._fRetraSituacao = seletorSituacao.value;
    renderRetrabalho();
    $('#retra-situacao', el)?.focus();
  };
  for (const [nome, estado] of [['todos', ''], ['pendentes', 'pendentes'], ['resolvidos', 'resolvidos']]) {
    const id = '#retra-contagem-' + nome;
    $(id, el).onclick = () => {
      STATE._fRetraSituacao = estado;
      renderRetrabalho();
      $(id, el)?.focus();
    };
  }
  for (const [id, campo] of [['retra-responsavel', 'responsavel'], ['retra-tecnico', 'tecnico']]) {
    const seletor = $('#' + id, el);
    seletor.onchange = () => {
      STATE._fRetraPessoas = {...(STATE._fRetraPessoas || {}), [campo]: seletor.value};
      renderRetrabalho();
      $('#' + id, el)?.focus();
    };
  }
  $('#retra-limpar-pessoas', el).onclick = () => { STATE._fRetraPessoas = {}; renderRetrabalho(); $('#retra-responsavel', el)?.focus(); };
  $('#retra-limpar-todos', el).onclick = () => {
    STATE._fRetra = {de: '', ate: '', rapido: 'todos'};
    STATE._fRetraPessoas = {};
    STATE._fRetraSituacao = 'pendentes';
    renderRetrabalho();
    $('#retra-limpar-todos', el)?.focus();
  };
  bindCardClicks(el);
  // A O.S de retrabalho abre pelo botão da célula, sem abrir a original junto.
  $$('[data-abrir-os]', el).forEach(b => b.onclick = ev => { ev.stopPropagation(); const os = STORE.getOS(b.dataset.abrirOs); if (os) openModal(os, os.finalizadaEm ? 'exec' : undefined); });
  const imprimir = $('#retra-pdf',el);
  if (imprimir) imprimir.onclick = () => imprimirAnalisePCP('Retrabalho',el,STATE._fRetra || {});

}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: FINALIZADOS (arquivo das O.S concluídas)
   ══════════════════════════════════════════════════════════════════════════ */
// Iniciais para avatar (ex.: "João Silva" → "JS")
function iniciais(nome) {
  const ps = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!ps.length) return '—';
  return (ps[0][0] + (ps.length > 1 ? ps[ps.length - 1][0] : '')).toUpperCase();
}

// Finalizadas dentro do período do filtro (_fFin), mais recentes primeiro.
/* O aparelho guarda finalizadas de STORE.JANELA_LOCAL_DIAS; o resto vem por
   busca (ordem do dono, 14/09/2026). Esta lista une as duas fontes, e
   `finPrecisaDoServidor` decide quando ir buscar. */
function finFinalizadasPeriodo() {
  const vistos = new Set();
  return STORE.getAllOS().concat(STORE.historico ? STORE.historico() : [])
    .filter(o => (o.finalizadaEm || o.conferenciasEntrega?.length) && !vistos.has(o.id) && vistos.add(o.id))
    .filter(o => dentroPeriodo(o.finalizadaEm, '_fFin') || (o.conferenciasEntrega || []).some(e=>dentroPeriodo(e.dia, '_fFin')))
    .sort((a, b) => (b.finalizadaEm || '').localeCompare(a.finalizadaEm || ''));
}
function finCorteLocal() {
  const dias = (typeof STORE.JANELA_LOCAL_DIAS === 'number') ? STORE.JANELA_LOCAL_DIAS : 60;
  return OPERACAO.somarDias(hojeISO(), -dias);
}

/* ANÁLISE ALÉM DA JANELA DO APARELHO. O aparelho guarda só as finalizadas dos
   últimos STORE.JANELA_LOCAL_DIAS; Painel, Retrabalho e a participação do mês
   contavam só isso e mostravam como total ("Ano" trazia 60 dias; junho dizia
   "nenhuma instalação"). osAnalise junta o que já veio do servidor, e
   analiseCobertura vai buscar quando o recorte começa antes da janela. */
function osAnalise() {
  const vistos = new Set();
  return STORE.getAllOS().concat(STORE.historico ? STORE.historico() : [])
    .filter(o => o && !vistos.has(o.id) && vistos.add(o.id));
}
const _analiseBuscas = new Map();   // "de|ate" -> { est, em }
// Devolve { txt, pronto }: txt é o aviso para a tela ('' quando está completo);
// pronto diz se já dá para confiar no número. depois() repinta quando chega.
function analiseCobertura(de, ate, depois) {
  const corte = finCorteLocal();
  if (!STORE.buscarHistorico || (de && de >= corte)) return { txt: '', pronto: true };
  const ateBusca = ate && ate < corte ? ate : corte;
  const chave = (de || '') + '|' + ateBusca;
  const antes = `Antes de ${fmtDataBR(corte)} este aparelho não guarda as finalizadas`;
  const b = _analiseBuscas.get(chave);
  // Falha e sem rede tentam de novo só depois de 1 min: a repintura da
  // sincronização não pode virar uma busca por volta.
  if (!b || ((b.est === 'sem-rede' || b.est === 'falhou') && Date.now() - b.em > 60000)) {
    _analiseBuscas.set(chave, { est: 'buscando', em: Date.now() });
    const fim = est => { _analiseBuscas.set(chave, { est, em: Date.now() }); if (typeof depois === 'function') depois(); };
    Promise.resolve().then(() => STORE.buscarHistorico({ de: de || '', ate: ateBusca }))
      .then(r => fim(r.offline ? 'sem-rede' : (r.truncou ? 'cortado' : 'ok')), () => fim('falhou'));
    return { txt: antes + ': buscando no servidor…', pronto: false };
  }
  if (b.est === 'ok') return { txt: '', pronto: true };
  if (b.est === 'cortado') return { txt: antes + ': o servidor mandou só parte, pode faltar O.S.', pronto: true };
  if (b.est === 'buscando') return { txt: antes + ': buscando no servidor…', pronto: false };
  return { txt: antes + ': conecte para buscar no servidor. Os números estão incompletos.', pronto: false };
}
// Periodo que comeca antes da janela local, "todos", ou busca digitada: o
// aparelho nao tem como responder sozinho.
function finPrecisaDoServidor() {
  const f = STATE._fFin || { de: '', ate: '' };
  const termo = String(STATE.filtroFinalizados || '').trim();
  return !!termo || !f.de || f.de < finCorteLocal();
}
let _finBuscaTimer = null, _finBuscaChave = '', _finNotaTxt = '';
function finBuscarNoServidor(depois) {
  if (!STORE.buscarHistorico || !finPrecisaDoServidor()) {
    _finBuscaChave = ''; _finNotaTxt = '';
    const n = $('#fin-nota-servidor'); if (n) n.textContent = '';
    return;
  }
  const f = STATE._fFin || { de: '', ate: '' };
  const q = String(STATE.filtroFinalizados || '').trim();
  const chave = JSON.stringify([f.de, f.ate, q]);
  if (chave === _finBuscaChave) return;            // ja buscado para este recorte
  clearTimeout(_finBuscaTimer);
  _finBuscaTimer = setTimeout(async () => {
    _finBuscaChave = chave;   // mesma regra de Arquivados (notaServidorTxt)
    const pintar = t => { _finNotaTxt = t; const n = $('#fin-nota-servidor'); if (n) n.textContent = t; };
    pintar('buscando no servidor…');
    let r;
    try { r = await STORE.buscarHistorico({ de: f.de, ate: f.ate, q }); }
    catch (e) {
      _finBuscaChave = '';
      pintar('o servidor não respondeu: troque o filtro para tentar de novo');
      return;
    }
    if (r.offline) _finBuscaChave = '';
    pintar(notaServidorTxt(r, q, ''));
    if (r.offline) return;
    if (typeof depois === 'function') depois();
  }, q ? 350 : 0);
}

function renderFinalizados() {
  const el = $('#panel-finalizados');
  if (!STATE.finView) STATE.finView = 'lista';
  el.innerHTML = `
    <div class="casa-pagina-head">
      <div><h2>Finalizados</h2>${typeof controleGestao==='function' && controleGestao()?'<button class="btn-ghost btn-sm" data-controle="fila">Fila diária de conferência</button> <button class="btn-ghost btn-sm" data-controle="recuperar">Recuperar excluídas</button>':''}<p>Conferências totais ou parciais, conclusões da equipe e baixas ERP. A baixa ERP não comprova a entrega física.</p></div>
    </div>
    <div class="filter-bar">
      <div class="view-toggle">
        <button id="fv-lista" class="${STATE.finView==='lista'?'active':''}">☰ Lista</button>
        <button id="fv-dash" class="${STATE.finView==='dash'?'active':''}">📊 Painel</button>
      </div>
      ${filtroPeriodoHTML('_fFin')}
      <span id="fin-nota-servidor" class="text-muted" style="font-size:.75rem">${esc(_finNotaTxt)}</span>
      <button class="btn-ghost btn-sm" id="fin-pdf" title="Exportar relatório do período em PDF" style="margin-left:auto">📄 Relatório PDF</button>
    </div>
    <div id="fin-content"></div>`;
  wireFiltroPeriodo(el, '_fFin', () => renderFinalizados());
  // A resposta chega segundos depois; se a pessoa já está digitando na busca,
  // remontar a aba derrubava o campo e fechava o teclado no meio da palavra.
  finBuscarNoServidor(() => {
    if (STATE.activeTab !== 'finalizados') return;
    const foco = document.activeElement;
    if (foco && foco.id === 'busca-fin') finRenderCards(); else renderFinalizados();
  });
  $('#fv-lista').onclick = () => { STATE.finView = 'lista'; renderFinalizados(); };
  $('#fv-dash').onclick = () => { STATE.finView = 'dash'; renderFinalizados(); };
  $('#fin-pdf').onclick = () => exportarFinalizadosPDF(finFinalizadasPeriodo());
  if (STATE.finView === 'dash') finRenderDash();
  else finRenderLista();
}

// Atualiza SÓ a lista de finalizados (usada pela busca em tempo real, para não
// reconstruir o painel e perder o foco do <input> durante a digitação).
function finRenderCards() {
  const lista = $('#fin-content .os-list');
  if (!lista) return;
  const periodo = finFinalizadasPeriodo();
  const list = applyFilter(periodo, STATE.filtroFinalizados || '');
  const cards = list.map(os => {
    // Toda O.S aqui já está finalizada (filtrada por finalizadaEm). O status
    // principal é sempre "Finalizado"; retrabalho vira apenas uma tag secundária.
    const teveRetrabalho = os.retrabalho || (os.checkout && os.checkout.situacao === 'Retrabalho');
    const dF = parseLocalDate(diaLocalISO(os.finalizadaEm || os.conferenciasEntrega?.at(-1)?.dia));
    const dataF = dF ? `${String(dF.getDate()).padStart(2,'0')}/${String(dF.getMonth()+1).padStart(2,'0')}/${dF.getFullYear()}` : '—';
    const diasFin = diasDesdeFinal(os);
    const podeArquivar = !!os.finalizadaEm && !os.arquivadaEm && (diasFin == null || diasFin < 7);
    return `<div class="os-list-item st-finalizada" data-os-id="${esc(os.id)}">
      <div class="list-info">
        <div class="list-numero">O.S ${esc(os.numero || '—')} <span class="badge st-finalizada">${os.conferenciasEntrega?.length ? esc(resumoEntregaFichaTexto(os)) : statusLabelDe(os,'finalizada')}</span>${teveRetrabalho ? ' <span class="badge st-retrabalho" title="Houve retrabalho neste serviço">↻ Retrabalho</span>' : ''}${estaArquivada(os) ? ' <span class="badge" title="Está na vista Arquivados do PCP">🗄 Arquivada</span>' : ''}</div>
        <div class="list-cliente">${esc(os.cliente || 'Sem cliente')}${os.servico ? ' · ' + esc(os.servico) : ''}</div>
        <div class="list-date">${OPERACAO.encerradaERP(os) ? '↻ Recebida do ERP em' : os.finalizadaEm ? '🏁 Conclusão registrada em' : 'Última conferência em'} ${esc(dataF)}${(os.equipe||[]).length ? ' · 👷 ' + esc(OPERACAO.equipeTexto(os, ', ')) : ''}${OPERACAO.encerradaERP(os) ? ' · '+esc(os.baixaAutoERP?.status || 'encerramento')+' · não comprova entrega nesta data' : ''}</div>
      </div>
      ${podeArquivar ? `<button class="btn-ghost btn-sm edit-only" data-arquivar-os="${esc(os.id)}" title="Mandar agora para a vista Arquivados">🗄</button>` : ''}
    </div>`;
  }).join('');
  lista.innerHTML = cards || emptyState('🏁', 'Nenhuma O.S no período', 'Ajuste o filtro de datas para ver o histórico.');
  bindCardClicks(lista);
}

function finRenderLista() {
  const el = $('#fin-content');
  const periodo = finFinalizadasPeriodo();

  el.innerHTML = `
    <div class="filter-bar">
      <input type="search" id="busca-fin" placeholder="Buscar O.S, cliente, serviço…" value="${esc(STATE.filtroFinalizados || '')}">
      <span class="text-muted" style="margin-left:auto">${periodo.length} no período</span>
    </div>
    <div class="os-list"></div>`;

  finRenderCards();
  const busca = $('#busca-fin');
  // Busca em tempo real: atualiza só a lista, mantendo o input intacto.
  busca.oninput = () => { STATE.filtroFinalizados = busca.value; finRenderCards(); finBuscarNoServidor(finRenderCards); };
}

/* ── Fase 3: dashboards de Finalizados ─────────────────────────────────────
   item 12: serviços do mês + gráfico + comparação; item 13: ranking de
   retrabalho por colaborador; item 14: produtividade por colaborador. */
function finRenderDash() {
  const el = $('#fin-content');
  const periodo = finFinalizadasPeriodo();
  const list = periodo.filter(o => OPERACAO.concluida(o));
  if (!list.length) {
    el.innerHTML = emptyState('📊', 'Nenhuma conclusão registrada pela equipe no período', `${periodo.length} encerramentos recebidos do ERP podem ser conferidos na lista. A data de sincronização não comprova entrega.`);
    return;
  }

  // — item 12: serviços por mês (últimos 6 meses, de TODAS as finalizadas) —
  const todasFin = OPERACAO.conclusoes(osAnalise());
  const porMes = {};
  todasFin.forEach(o => { const k = mesLocalISO(o.finalizadaEm); if (k) porMes[k] = (porMes[k] || 0) + 1; });
  const mesesOrd = Object.keys(porMes).sort().slice(-6);
  const maxMes = mesesOrd.reduce((m, k) => Math.max(m, porMes[k]), 0) || 1;
  const agora = new Date();
  const kAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
  const dPrev = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const kPrev = `${dPrev.getFullYear()}-${String(dPrev.getMonth() + 1).padStart(2, '0')}`;
  const diaComparacao = Math.min(agora.getDate(),new Date(agora.getFullYear(),agora.getMonth(),0).getDate());
  const ateAtual = `${kAtual}-${String(diaComparacao).padStart(2,'0')}`;
  const atePrev = `${kPrev}-${String(diaComparacao).padStart(2,'0')}`;
  const nAtual = todasFin.filter(o => OPERACAO.emIntervalo(o.finalizadaEm,kAtual+'-01',ateAtual)).length;
  const nPrev = todasFin.filter(o => OPERACAO.emIntervalo(o.finalizadaEm,kPrev+'-01',atePrev)).length;
  const delta = nPrev ? Math.round((nAtual - nPrev) / nPrev * 100) : null;
  const deltaCls = delta > 0 ? 'pos' : (delta < 0 ? 'neg' : '');
  const barras = mesesOrd.map(k => {
    const [y, m] = k.split('-');
    const lbl = `${MESES[+m - 1].slice(0, 3)}/${y.slice(2)}`;
    return `<div class="fin-mes-bar" title="${porMes[k]} serviço(s)">
      <span class="fin-mes-val">${porMes[k]}</span>
      <span class="fin-mes-track"><span class="fin-mes-fill ${k===kAtual?'atual':''}" style="height:${Math.round(porMes[k]/maxMes*100)}%"></span></span>
      <span class="fin-mes-lbl">${lbl}</span>
    </div>`;
  }).join('');

  // — item 13 e 14: estatísticas por colaborador (no período filtrado) —
  const porInst = statsPorInstalador(list);
  const nomes = Object.keys(porInst);

  // Ranking de retrabalho (mais retrabalhos primeiro; só quem tem >0)
  const rankRetrab = nomes.map(n => ({ nome: n, ...porInst[n] }))
    .filter(x => x.retrab > 0)
    .sort((a, b) => b.retrab - a.retrab);
  const retrabHTML = rankRetrab.length ? rankRetrab.map(x => {
    const pct = Math.round(x.retrab / x.entregas * 100);
    return `<div class="fin-colab">
      <span class="fin-avatar">${esc(iniciais(x.nome))}</span>
      <span class="fin-colab-nome">${esc(x.nome)}</span>
      <span class="fin-colab-bar"><span style="width:${pct}%"></span></span>
      <span class="fin-colab-num">${x.retrab} <span class="fin-colab-pct">(${pct}%)</span></span>
    </div>`;
  }).join('') : '<p class="text-muted" style="padding:8px">Nenhum retrabalho em instalações com equipe identificada neste período.</p>';
  const retrabSemEquipe = list.filter(o => o.retrabalho && !isInterno(o) && !OPERACAO.equipe(o).length).length;
  const retrabRetiradas = list.filter(o => o.retrabalho && isInterno(o)).length;

  // Produtividade (ordenável: entregas | tempo | nota)
  const sort = STATE._finSort || 'entregas';
  const prod = nomes.map(n => {
    const d = porInst[n];
    const horas = d.horas || [];
    const media = horas.length ? horas.reduce((a, b) => a + b, 0) / horas.length : 0;
    return { nome: n, entregas: d.entregas, retrab: d.retrab, media, nota: notaInstalador(d), horas };
  }).sort((a, b) => {
    if (sort === 'tempo') return (a.horas.length ? a.media : Infinity) - (b.horas.length ? b.media : Infinity);
    if (sort === 'nota') return b.nota - a.nota;
    return b.entregas - a.entregas;
  });
  const maxH = prod.reduce((m, p) => Math.max(m, ...(p.horas.length ? p.horas : [0])), 0) || 1;
  const spark = horas => horas.length
    ? `<span class="fin-spark">${horas.slice(-8).map(h => `<span style="height:${Math.max(8, Math.round(h / maxH * 100))}%"></span>`).join('')}</span>`
    : '<span class="text-muted" style="font-size:.7rem">—</span>';
  const prodHTML = prod.map(p => `
    <div class="fin-prod-linha">
      <span class="fin-avatar">${esc(iniciais(p.nome))}</span>
      <span class="fin-prod-nome">${esc(p.nome)}</span>
      <span class="fin-prod-col">${p.entregas}</span>
      <span class="fin-prod-col">${p.horas.length ? p.media.toFixed(1) + 'h' : '—'}</span>
      <span class="fin-prod-col">${p.nota.toFixed(1)}</span>
      <span class="fin-prod-spark">${spark(p.horas)}</span>
    </div>`).join('');

  const totalRetrab = list.filter(o => o.retrabalho).length;
  const taxa = list.length ? Math.round(totalRetrab / list.length * 100) : 0;

  el.innerHTML = `
    <div class="fin-kpis">
      <div class="fin-kpi"><span class="fin-kpi-num">${list.length}</span><span class="fin-kpi-lbl">conclusões registradas no período</span></div>
      <div class="fin-kpi"><span class="fin-kpi-num">${nAtual}</span><span class="fin-kpi-lbl">${MESES[agora.getMonth()]} até dia ${diaComparacao} <span class="fin-delta ${deltaCls}">${delta == null ? 'sem base percentual' : (delta>0?'▲ ':delta<0?'▼ ':'')+Math.abs(delta)+'%'}</span> vs os mesmos dias de ${MESES[dPrev.getMonth()].slice(0,3)} · independente do filtro</span></div>
      <div class="fin-kpi"><span class="fin-kpi-num">${totalRetrab}</span><span class="fin-kpi-lbl">O.S com retrabalho (${taxa}%)</span></div>
    </div>

    <div class="fin-bloco">
      <h3 class="bloco-titulo">📅 Conclusões registradas por mês · últimos 6 meses com dados</h3>
      ${mesesOrd.length && mesesOrd[0] + '-01' < finCorteLocal() ? `<p class="metricas-nota">Antes de ${esc(fmtDataBR(finCorteLocal()))} entram só as O.S que já vieram do servidor. Escolha o período no filtro para buscar.</p>` : ''}
      <p class="metricas-nota">Encerramentos automáticos do ERP no período: ${periodo.length-list.length}. Ficam fora dos indicadores de entrega. Retiradas estão no total; os indicadores por instalador consideram somente instalações externas.</p>
      <div class="fin-mes-chart">${barras}</div>
    </div>

    <div class="fin-bloco">
      <h3 class="bloco-titulo">🔁 Participação em O.S com retrabalho</h3>
      <p class="metricas-nota">Participação não identifica quem causou o retrabalho. Confira a causa registrada na O.S.</p>
      <div class="fin-colab-lista">${retrabHTML}</div>
      ${retrabSemEquipe || retrabRetiradas ? `<p class="metricas-nota">Retrabalhos fora da lista por colaborador: ${retrabSemEquipe} em instalações sem equipe identificada · ${retrabRetiradas} em pedidos de retirada. Estão incluídos no total de O.S com retrabalho acima.</p>` : ''}
    </div>

    <div class="fin-bloco">
      <h3 class="bloco-titulo">Instalações por colaborador</h3>
      <p class="metricas-nota">Uma O.S pode contar para várias pessoas. Tempo inclui deslocamento. Índice: 70% ausência de retrabalho registrado e 30% presença de foto; não mede produtividade.</p>
      <div class="fin-prod-head">
        <span class="fin-avatar" style="visibility:hidden">··</span>
        <span class="fin-prod-nome">Colaborador</span>
        <button class="fin-prod-col fin-sort ${sort==='entregas'?'ativo':''}" data-sort="entregas">Entregas</button>
        <button class="fin-prod-col fin-sort ${sort==='tempo'?'ativo':''}" data-sort="tempo">Tempo méd.</button>
        <button class="fin-prod-col fin-sort ${sort==='nota'?'ativo':''}" data-sort="nota">Índice</button>
        <span class="fin-prod-spark">Tempos</span>
      </div>
      <div class="fin-prod-lista">${prodHTML}</div>
    </div>`;

  $$('[data-sort]', el).forEach(b => b.onclick = () => { STATE._finSort = b.dataset.sort; finRenderDash(); });
}

// item 16: relatório do período em PDF (impressão do navegador).
function exportarFinalizadosPDF(list) {
  if (!list.length) { toast('Nenhuma O.S finalizada no período', 'error'); return; }
  const f = STATE._fFin || {};
  const periodoTxt = (!f.de && !f.ate) ? 'Todos os períodos'
    : `${f.de ? f.de.split('-').reverse().join('/') : '…'} a ${f.ate ? f.ate.split('-').reverse().join('/') : '…'}`;
  const logo = (typeof LOGO_IMPRESILK !== 'undefined') ? `<img src="${LOGO_IMPRESILK}" style="height:34px">` : '';

  const porInst = statsPorInstalador(list);
  const totalRetrab = list.filter(o => o.retrabalho).length;
  const horas = list.filter(o => OPERACAO.concluida(o) && !isInterno(o)).map(horasExec).filter(h => h != null);
  const mediaH = horas.length ? (horas.reduce((a, b) => a + b, 0) / horas.length) : 0;

  const linhasOS = list.map(os => {
    const dF = parseLocalDate(diaLocalISO(os.finalizadaEm || os.conferenciasEntrega?.at(-1)?.dia));
    const dataF = dF ? `${String(dF.getDate()).padStart(2,'0')}/${String(dF.getMonth()+1).padStart(2,'0')}/${dF.getFullYear()}` : '—';
    // Toda O.S listada aqui está finalizada; retrabalho é apenas observação.
    const teveRetrabalho = os.retrabalho || (os.checkout && os.checkout.situacao === 'Retrabalho');
    const sit = (os.conferenciasEntrega?.length ? resumoEntregaFichaTexto(os) : statusLabelDe(os,'finalizada')) + (teveRetrabalho ? ' (c/ retrabalho)' : '');
    return `<tr>
      <td>${esc(dataF)}</td><td><strong>${esc(os.numero||'—')}</strong></td>
      <td>${esc(os.cliente||'')}</td><td>${esc(os.servico||'')}</td>
      <td>${esc(OPERACAO.equipeTexto(os, ', '))}</td><td>${esc(sit)}</td>
    </tr>`;
  }).join('');

  const linhasInst = Object.keys(porInst).sort((a, b) => porInst[b].entregas - porInst[a].entregas).map(n => {
    const d = porInst[n];
    const h = (d.horas || []);
    const media = h.length ? (h.reduce((a, b) => a + b, 0) / h.length).toFixed(1) + 'h' : '—';
    return `<tr><td>${esc(n)}</td><td>${d.entregas}</td><td>${d.retrab}</td><td>${media}</td><td>${notaInstalador(d).toFixed(1)}</td></tr>`;
  }).join('');

  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Relatório de finalizados</title>
    <style>
      body{font-family:-apple-system,Arial,sans-serif;padding:24px;color:#111}
      .top{display:flex;align-items:center;gap:12px;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:14px}
      h1{font-size:18px;margin:0}.sub{color:#666;font-size:13px;margin:2px 0 16px}
      .kpis{display:flex;gap:16px;margin-bottom:18px}
      .kpi{border:1px solid #ddd;border-radius:8px;padding:8px 14px}
      .kpi b{display:block;font-size:20px}.kpi span{font-size:12px;color:#666}
      h2{font-size:14px;margin:18px 0 8px}
      table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px}
      th{text-align:left;padding:5px 8px;border-bottom:2px solid #ccc;color:#666;font-size:11px}
      td{padding:5px 8px;border-bottom:1px solid #eee}
    </style></head><body>
    <div class="top">${logo}<h1>Relatório de O.S finalizadas</h1></div>
    <p class="sub">Período: ${esc(periodoTxt)} · Gerado em ${new Date().toLocaleString('pt-BR')}</p>
    <p>${list.filter(o => OPERACAO.concluida(o)).length} conclusões registradas pela equipe · ${list.filter(o => OPERACAO.encerradaERP(o)).length} encerramentos recebidos do ERP (data de sincronização, não de entrega). Tempo inclui deslocamento.</p>
    <div class="kpis">
      <div class="kpi"><b>${list.length}</b><span>finalizadas</span></div>
      <div class="kpi"><b>${totalRetrab}</b><span>retrabalhos</span></div>
      <div class="kpi"><b>${mediaH ? mediaH.toFixed(1) + 'h' : '—'}</b><span>tempo médio</span></div>
    </div>
    <h2>Participação nas instalações concluídas pela equipe</h2>
    <p>Uma O.S pode envolver várias pessoas. Índice de registros: 70% ausência de retrabalho e 30% presença de foto; não mede produtividade.</p>
    <table><thead><tr><th>Colaborador</th><th>Entregas</th><th>Retrab.</th><th>Tempo méd.</th><th>Índice de registros</th></tr></thead><tbody>${linhasInst || '<tr><td colspan="5">—</td></tr>'}</tbody></table>
    <h2>Detalhe das O.S</h2>
    <table><thead><tr><th>Data</th><th>O.S</th><th>Cliente</th><th>Serviço</th><th>Equipe</th><th>Situação</th></tr></thead><tbody>${linhasOS}</tbody></table>
    <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>`);
  prepararPDFJanela(w,{titulo:'Finalizados',periodo:f,filtros:JSON.stringify(f),cobertura:list.length+' O.S. no recorte carregado'});
  w.document.close();
}

/* ══════════════════════════════════════════════════════════════════════════
   ESPELHOS (admin) — gera espelhos para instaladores e comercial
   ══════════════════════════════════════════════════════════════════════════ */
function abrirEspelhos() {
  const overlay = $('#modal-overlay');
  const modal = $('#modal-os');
  const instaladores = STORE.getCFG().instaladores || [];
  const porPessoa = instaladores.length
    ? `<p class="text-muted mt-12" style="font-size:.8rem">Espelho de cada instalador. Abrir aqui autoriza ESTE aparelho para ele e tira a gestão deste aparelho. Use no celular do instalador.</p>
       <div class="espelhos-pessoas">
         ${instaladores.map(n => `<a class="btn-ghost btn-sm" href="equipe.html#i=${encodeURIComponent(n)}" target="_blank" rel="noopener">👤 ${esc(n)}</a>`).join('')}
       </div>`
    : '<p class="text-muted mt-12" style="font-size:.8rem">Cadastre instaladores em ⚙️ Configurações para abrir a visão individual.</p>';
  modal.innerHTML = `
    <div class="modal-header">
      <div style="flex:1"><div class="modal-title">🪞 Espelhos</div></div>
      <button class="modal-close" id="esp-fechar">×</button>
    </div>
    <div class="espelhos-box">
      <p class="text-muted">Abra o espelho no celular de quem vai usar. O espelho dos instaladores registra fotos e finaliza O.S; o comercial só consulta.</p>
      <div class="espelhos-opts">
        <a class="btn-primary w-100" href="equipe.html" target="_blank" rel="noopener">👷 Espelho dos Instaladores</a>
        <a class="btn-ghost w-100 mt-8" href="equipe.html#comercial" target="_blank" rel="noopener">💼 Espelho Comercial (vê todas)</a>
      </div>
      ${porPessoa}
    </div>`;
  overlay.classList.remove('hidden');
  $('#esp-fechar').onclick = () => overlay.classList.add('hidden');
}

/* ══════════════════════════════════════════════════════════════════════════
   ABA: PAINEL DE CONTROLE (gerencia o CFG)
   ══════════════════════════════════════════════════════════════════════════ */
/* A FICHA DO RH AO LADO DO NOME (conferência de 29/09/2026): a lista de
   instaladores é texto do PCP; é aqui que ela é editada, então é aqui que se
   vê a quem cada nome chega no RH. */
function fichaRHDoChip(nome) {
  const p = typeof fichaDoApelido === 'function' ? fichaDoApelido(nome) : null;
  return p
    ? `<small class="cfg-chip-rh" title="Ficha do RH">→ ${esc(p.nome)}${p.id ? ' · ID ' + esc(p.id) : ''}</small>`
    : '<small class="cfg-chip-rh sem" title="Nenhuma ficha do RH para este nome">sem ficha no RH</small>';
}
/* INSTALADOR NOVO VEM DO RH (ordem do dono, 29/09/2026: "usar o ID em todo o
   sistema"). Escolhe a pessoa; entra na lista o nome de exibição e, junto, o
   vínculo nome -> ID: a lista continua sendo a porta do toque no nome, e cada
   nome dela aponta para uma ficha. Digitar fica só para terceiro sem ficha. */
function instaladorDoRHHTML(cfg) {
  const naLista = new Set((cfg.instaladores || []).map(OPERACAO.chavePessoa));
  // ID repetido entre ficha e contrato (F07) não entra: o nome da lista não o alcançaria.
  const livres = (STORE.elenco().pessoas || []).filter(p => p.ativo !== false && OPERACAO.ehIdPessoa(p.id) && !naLista.has(p.id) && !p.idRepetido && !OPERACAO.idRepetido(p.id));
  if (!livres.length) return '';
  const porArea = new Map();
  for (const p of livres) { const k = p.freelancer ? 'Freelancers' : (p.area || 'Sem área'); if (!porArea.has(k)) porArea.set(k, []); porArea.get(k).push(p); }
  const grupos = [...porArea.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([area, ps]) =>
    `<optgroup label="${esc(area)}">${ps.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(p => `<option value="${esc(p.id)}">${esc(p.nome)} · ID ${esc(p.id)}</option>`).join('')}</optgroup>`).join('');
  return `<div class="flex gap-6 mt-8"><select class="w-100" data-cfg-rh aria-label="Pessoa do RH"><option value="">Adicionar pessoa do RH…</option>${grupos}</select><button class="btn-primary btn-sm" data-cfg-rh-add>+</button></div>`;
}
function adicionarInstaladorDoRH(id) {
  const p = (STORE.elenco().pessoas || []).find(x => x.id === id);
  if (!p) return '';
  const nome = OPERACAO.nomePessoa(id);
  const c = STORE.getCFG();
  if (!Array.isArray(c.instaladores)) c.instaladores = [];
  if (!c.instaladores.some(x => OPERACAO.chavePessoa(x) === id)) c.instaladores.push(nome);
  const v = (Array.isArray(c.vinculosRH) ? c.vinculosRH : []).filter(x => x && normNome(x.apelido || x.nomePCP) !== normNome(nome));
  v.push({ id: p.id, chave: p.chave, nome: p.nome, apelido: nome });
  c.vinculosRH = v;
  STORE.saveCFG(c);
  OPERACAO.esquecerPessoas();
  if (typeof esquecerVinculosCasa === 'function') esquecerVinculosCasa();
  return nome;
}
const CFG_LISTAS = [
  { key: 'instaladores',      label: 'Instaladores' },
  { key: 'veiculos',          label: 'Veículos' },
  { key: 'responsaveis',      label: 'Responsáveis (PCP)' },
  { key: 'gerentes_montagem', label: 'Gerentes de Montagem' },
  { key: 'ferramentas',       label: 'Ferramentas' },
  { key: 'suprimentos',       label: 'Suprimentos' },
  { key: 'causas_retrabalho', label: 'Causas de Retrabalho' }
];

/* OS GRUPOS ABERTOS DE CONFIGURAÇÕES, PELO NOME DO GRUPO, NÃO PELA POSIÇÃO
   (U1 da revisão da onda pessoas): o painel de saúde tem grupos `cfg-grupo`
   próprios que aparecem e somem conforme a consulta, e a posição deslocava:
   gravar "Quem aprova a comissão" fechava o grupo e escondia o aviso do
   servidor. O estado mora no STATE e acompanha cada abrir e fechar. */
const cfgGruposDe = el => el && el.querySelectorAll ? [...el.querySelectorAll(':scope > details.cfg-grupo[data-grupo]')] : [];
function cfgGruposGuardar(el) {
  const m = STATE._cfgGruposAbertos || (STATE._cfgGruposAbertos = {});
  for (const d of cfgGruposDe(el)) m[d.dataset.grupo] = !!d.open;
  return m;
}
function cfgGruposRestaurar(el) {
  const m = STATE._cfgGruposAbertos || (STATE._cfgGruposAbertos = {});
  for (const d of cfgGruposDe(el)) {
    const k = d.dataset.grupo;
    if (Object.prototype.hasOwnProperty.call(m, k)) d.open = m[k];
    d.addEventListener('toggle', () => { m[k] = !!d.open; });
  }
}
function renderControle() {
  const el = $('#panel-controle');
  const cfg = STORE.getCFG();
  const ro = !podeCadastrar();
  // O servidor só aceita do papel pcp as chaves de operação (agenda, bônus,
  // performance, vínculos, mensagem do dia): listas, contatos e custo que ele
  // editasse com "Cadastrar" diziam "Adicionado" e eram desfeitos calados.
  const roListas = ro || STATE.user.papel !== 'admin';

  // Listas simples em chips compactos, lado a lado num grid (antes cada nome
  // ocupava uma linha inteira da tela e a aba passava de 2.800px de altura).
  const listasHTML = CFG_LISTAS.map(({ key, label }) => `
    <div class="cfg-section">
      <h3>${label}</h3>
      <div class="cfg-list cfg-list-chips">
        ${(cfg[key] || []).map(v => `
          <span class="cfg-chip">${esc(v)}${key === 'instaladores' ? fichaRHDoChip(v) : ''}${roListas ? '' : `<button data-cfg-del="${key}|${esc(v)}" title="Remover">×</button>`}</span>`).join('') || '<p class="text-muted">Vazio</p>'}
      </div>
      ${key === 'instaladores' ? '<p class="text-muted" style="font-size:.75rem;margin-top:6px">Ao lado de cada nome, a ficha do RH e o ID a que ele chega. A O.S. grava o ID. Para conferir ou trocar: Performance › Conferência › Conferir nomes do PCP × fichas do RH.</p>' : ''}
      ${key === 'instaladores' && !roListas ? instaladorDoRHHTML(cfg) : ''}
      ${roListas ? '' : `<div class="flex gap-6 mt-8">
        <input class="w-100" data-cfg-input="${key}" placeholder="${key === 'instaladores' ? 'Terceiro sem ficha no RH (nome)…' : `Adicionar ${esc(label.toLowerCase())}…`}">
        <button class="btn-primary btn-sm" data-cfg-add="${key}">+</button>
      </div>`}
    </div>`).join('');

  // ── Usuários — SOMENTE admin (papel com "Cadastrar" edita listas, não logins;
  // senão qualquer um com o flag criaria um admin novo ou apagaria os existentes).
  const isAdmin = STATE.user.papel === 'admin';

  // ── Saúde da conexão (admin): nuvem, importação automática e fila local ──
  const saudeHTML = ['admin','pcp'].includes(STATE.user.papel) ? `
    <div class="cfg-section">
      <h3>🩺 Saúde da conexão</h3>
      <div id="saude-box" class="saude-box text-muted">Verificando servidor…</div>
      <button class="btn-ghost btn-xs mt-8" id="saude-refresh">↻ Verificar de novo</button>
    </div>` : '';
  const usuariosHTML = isAdmin ? `
    <div class="cfg-section">
      <h3>👤 Acessos da gestão</h3>
      <p class="text-muted" style="font-size:12px;margin:-4px 0 8px">
        A senha fica no servidor, embaralhada: ninguém consegue lê-la, nem eu.
        Senha que você cria para outra pessoa é temporária: ela troca na primeira entrada.
        <br>A montagem usa conta própria ou um aparelho autorizado pela gestão. Escolher um nome, sozinho, não libera acesso.
      </p>
      <div class="cfg-list" id="acessos-lista">
        <div class="text-muted">Carregando…</div>
        <div class="field-row3 mt-8">
          <input data-user-nome placeholder="Nome (é o login)">
          <select data-user-papel>
            <option value="pcp">PCP</option><option value="montagem">Montagem</option>
            <option value="operacao">Operação</option><option value="comercial">Comercial</option>
            <option value="admin">Admin</option>
          </select>
          <input type="password" data-user-senha placeholder="Senha (mínimo 6)" autocomplete="new-password">
        </div>
        <button class="btn-primary btn-sm mt-8" data-user-add>+ Adicionar usuário</button>
      </div>
    </div>` : '';

  // ── Contatos / Funcionários (envio rápido via WhatsApp) ──────────────────
  const contatos = cfg.funcionarios || [];
  const contatosHTML = `
    <div class="cfg-section">
      <h3>📇 Contatos / Funcionários (WhatsApp)</h3>
      <p class="text-muted" style="font-size:.75rem;margin-bottom:8px">Cadastre nome, departamento e número para enviar O.S e programações rapidamente.</p>
      <div class="cfg-list">
        ${contatos.map((c, i) => `
          <div class="cfg-item">
            <span>${esc(c.nome)} <span class="text-muted">(${esc(c.departamento||'—')})</span> · ${esc(c.numero||'')}</span>
            <span class="flex gap-6">
              <a class="btn-xs btn-success" href="https://wa.me/55${String(c.numero||'').replace(/\D/g,'')}" target="_blank" rel="noopener" title="Abrir conversa">💬</a>
              ${roListas ? '' : `<button class="btn-xs btn-danger" data-cont-del="${i}">🗑</button>`}
            </span>
          </div>`).join('') || '<p class="text-muted">Nenhum contato cadastrado</p>'}
        ${roListas ? '' : `<div class="field-row3 mt-8">
          <input data-cont-nome placeholder="Nome">
          <input data-cont-dep placeholder="Departamento">
          <input data-cont-num placeholder="Número (DDD+nº)" inputmode="tel">
        </div>
        <button class="btn-primary btn-sm mt-8" data-cont-add>+ Adicionar contato</button>`}
      </div>
    </div>`;

  // ── Mensagem da programação (WhatsApp) — o formato que o dono usa ────────
  const msg = mensagemDiaCfg();
  const gerentes = (STORE.elenco().pessoas || []).filter(p => /montagem|instala|produ|gest|dire/i.test(p.setor || '') || true);
  const mensagemHTML = `
    <div class="cfg-section">
      <h3>💬 Mensagem da programação do dia</h3>
      <p class="text-muted" style="font-size:.75rem;margin-bottom:8px">É o texto que sai no botão "Mensagem do dia" (Calendário e Instalação). O cabeçalho, as O.S, a equipe e o veículo são montados sozinhos; aqui ficam as partes fixas.</p>
      <div class="field"><label>Regra crítica (sai logo abaixo do título)</label>
        <textarea data-msg-campo="regra" rows="4" ${ro ? 'disabled' : ''}>${esc(msg.regra)}</textarea></div>
      <div class="field"><label>Lembretes (um por linha; saem no fim, se houver)</label>
        <textarea data-msg-campo="lembretes" rows="3" ${ro ? 'disabled' : ''} placeholder="Ex.: Conferir EPI antes de sair">${esc((msg.lembretes || []).join('\n'))}</textarea></div>
      <div class="field"><label>Gerente de instalação (assina a mensagem)</label>
        <input data-msg-campo="gerente" list="msg-gerentes" value="${esc(msg.gerente)}" placeholder="Nome como deve aparecer" ${ro ? 'disabled' : ''}>
        <datalist id="msg-gerentes">${gerentes.map(p => `<option value="${esc(p.nome)}">`).join('')}</datalist></div>
      <p class="text-muted" style="font-size:.72rem">Equipe sai como <em>Apelido (Nome completo)</em> pela ficha do RH e o veículo com lugares/grade/motorista pelo Ativos do Painel: uma base só. Elenco atualizado ${STORE.elenco().em ? new Date(STORE.elenco().em).toLocaleString('pt-BR') : 'ainda não neste aparelho'}.</p>
    </div>`;

  // ── Custo do retrabalho (R$/hora da equipe e R$/km) ──────────────────────
  const cr = cfg.custoRetrabalho || {};
  const custoHTML = `
    <div class="cfg-section">
      <h3>🔁 Custo do retrabalho</h3>
      <p class="text-muted" style="font-size:.75rem;margin-bottom:8px">A aba Retrabalho soma horas (saída→retorno) e km (retorno−saída) da O.S de retrabalho. Com estes dois valores, mostra em reais.</p>
      <div class="field-row">
        <div class="field"><label>R$ por hora de equipe</label><input type="number" min="0" step="0.01" data-custo-campo="hora" value="${esc(cr.hora || '')}" placeholder="ex.: 45" ${roListas ? 'disabled' : ''}></div>
        <div class="field"><label>R$ por km rodado</label><input type="number" min="0" step="0.01" data-custo-campo="km" value="${esc(cr.km || '')}" placeholder="ex.: 1,20" ${roListas ? 'disabled' : ''}></div>
      </div>
    </div>`;

  // ── Níveis de acesso configuráveis (somente admin) ───────────────────────
  const PERM = getPermissoes();
  const PAPEIS = ['pcp', 'montagem', 'operacao', 'comercial'];
  /* O NOME DE GENTE DO PAPEL (U4 da auditoria de 12/10/2026): a tabela
     mostrava "operacao" e "pcp", os nomes internos. */
  const ROTULO_PAPEL = { pcp: 'PCP', montagem: 'Montagem', operacao: 'Operação', comercial: 'Comercial' };
  const niveisHTML = isAdmin ? `
    <div class="cfg-section">
      <h3>🔐 Níveis de acesso</h3>
      <p class="text-muted" style="font-size:.75rem;margin-bottom:8px">Defina o que cada nível pode ver/editar. Admin tem acesso total (não editável).</p>
      <div class="niveis-rolagem" role="region" aria-label="Níveis de acesso (a tabela rola de lado)" tabindex="0"><table class="control-table niveis-table">
        <thead><tr><th>Nível</th>${ABAS_DISPONIVEIS.map(a=>`<th>${esc(ABAS_NOMES[a])}</th>`).join('')}<th>Editar</th><th>Cadastrar</th></tr></thead>
        <tbody>
          ${PAPEIS.map(papel => {
            const p = PERM[papel];
            const abas = p.abas === '*' ? ABAS_DISPONIVEIS : p.abas;
            const rot = ROTULO_PAPEL[papel] || papel;
            return `<tr><th scope="row"><strong>${esc(rot)}</strong></th>
              ${ABAS_DISPONIVEIS.map(a => `<td><input type="checkbox" aria-label="${esc(rot)}: acesso a ${esc(ABAS_NOMES[a])}" data-nivel-aba="${papel}|${a}" ${abas.includes(a)?'checked':''}></td>`).join('')}
              <td><input type="checkbox" aria-label="${esc(rot)}: editar" data-nivel-flag="${papel}|editar" ${p.editar?'checked':''}></td>
              <td><input type="checkbox" aria-label="${esc(rot)}: cadastrar" data-nivel-flag="${papel}|cadastrar" ${p.cadastrar?'checked':''}></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table></div>
      <button class="btn-ghost btn-sm mt-8" data-nivel-reset>↺ Restaurar padrão</button>
    </div>` : '';

  // ── Integração Mubisys (importar O.S) — somente admin ────────────────────
  const mubisysHTML = isAdmin ? `
    <div class="cfg-section">
      <h3>🔌 Integração Mubisys (Importar O.S)</h3>
      <p class="text-muted" style="font-size:.75rem;margin-bottom:8px">Cadastre a chave da API para puxar as O.S automaticamente. O <strong>Access-Token fica guardado só no servidor</strong>: nunca é enviado aos aparelhos da equipe.</p>
      <div id="mubisys-status" class="text-muted" style="font-size:.78rem;margin-bottom:10px">Verificando configuração…</div>
      <div class="field"><label>publicKey (chave da empresa)</label><input data-mub-pk placeholder="publicKey"></div>
      <div class="field mt-8"><label>Access-Token</label><input type="password" data-mub-token placeholder="cole o token (em branco mantém o atual)" autocomplete="off"></div>
      <div class="field mt-8"><label>Status das O.S a importar</label>
        <select data-mub-status>
          ${['PRODUCAO','PENDENTE','PAUSADO','CONCLUIDO','ENTREGUE','TODOS'].map(s=>`<option value="${s}">${s}</option>`).join('')}
        </select>
      </div>
      <div class="flex gap-6 mt-8" style="flex-wrap:wrap">
        <button class="btn-primary btn-sm" data-mub-salvar>💾 Salvar credenciais</button>
        <button class="btn-ghost btn-sm" data-mub-testar>🔌 Testar conexão</button>
        <button class="btn-success btn-sm" data-mub-importar>⬇ Importar O.S agora</button>
      </div>
    </div>` : '';

  // Cada gravação (e o eco do servidor) refaz a aba: sem guardar quais grupos
  // estavam abertos, o grupo em uso fechava a cada "+" e a cada campo salvo.
  cfgGruposGuardar(el);
  // Ordem: administração no topo (Usuários, Níveis, Integração), depois
  // contatos e por fim as listas do dia a dia em grid compacto.
  el.innerHTML =
    (roListas ? '<p class="text-muted" style="margin-bottom:12px">Listas, contatos e custo: só o admin edita.</p>' : '') +
    `<div class="casa-pagina-head"><div><h2>Configurações</h2><p>Conexão, pessoas e regras da operação, cada uma no seu lugar.</p></div></div>` +
    `<details class="cfg-grupo" data-grupo="conexoes" open><summary>🔌 Conexões e sincronização</summary>${saudeHTML}${mubisysHTML}</details>` +
    `<details class="cfg-grupo" data-grupo="equipe"><summary>👥 Equipe e acesso</summary>${usuariosHTML}${niveisHTML}${contatosHTML}</details>` +
    `<details class="cfg-grupo" data-grupo="regras"><summary>🛠 Regras e recursos da operação</summary>${custoHTML}<div class="cfg-grid">${listasHTML}</div></details>` +
    `<details class="cfg-grupo" data-grupo="mensagens"><summary>💬 Mensagens da programação</summary>${mensagemHTML}</details>` +
    // Quem aprova a comissão (D-013 e D-014): admin e pcp veem; só o admin designa.
    (typeof comissaoAprovadorSecaoHTML === 'function' && ['admin','pcp'].includes(STATE.user.papel) ? `<details class="cfg-grupo" data-grupo="aprovacao"><summary>✅ Aprovação da comissão</summary>${comissaoAprovadorSecaoHTML()}</details>` : '');
  cfgGruposRestaurar(el);

  // Handlers da Integração Mubisys e do painel de saúde (admin)
  if (isAdmin) wireMubisys(el);
  if (['admin','pcp'].includes(STATE.user.papel)) wireSaude(el);
  if (typeof comissaoAprovadorWire === 'function') comissaoAprovadorWire(el, () => { if (typeof repintarSeLivre === 'function') repintarSeLivre(); else renderControle(); });

  // Handlers de níveis (admin) — funcionam mesmo quando ro é false
  if (isAdmin) {
    function salvarNivel(mutator) {
      const c = STORE.getCFG();
      const base = getPermissoes();
      c.niveis = c.niveis || {};
      PAPEIS.forEach(papel => {
        const p = base[papel];
        c.niveis[papel] = c.niveis[papel] || { abas: p.abas === '*' ? ABAS_DISPONIVEIS.slice() : p.abas.slice(), editar: p.editar, cadastrar: p.cadastrar };
        if (Array.isArray(c.niveis[papel].abas) === false) c.niveis[papel].abas = ABAS_DISPONIVEIS.slice();
      });
      mutator(c.niveis);
      STORE.saveCFG(c);
    }
    $$('[data-nivel-aba]', el).forEach(cb => cb.onchange = () => {
      const [papel, aba] = cb.dataset.nivelAba.split('|');
      salvarNivel(niveis => {
        const set = new Set(niveis[papel].abas);
        if (cb.checked) set.add(aba); else set.delete(aba);
        set.add('painel'); // painel sempre disponível
        niveis[papel].abas = ABAS_DISPONIVEIS.filter(a => set.has(a));
      });
      aplicarPermissoes(); // reflete a visibilidade das abas na hora
      // Diz o que mudou: com 15 caixas por linha, um toque torto tirava uma aba
      // de um papel e o único retorno era "Nível atualizado".
      toast(`${papel}: ${ABAS_NOMES[aba] || aba} ${cb.checked ? 'liberada' : 'retirada'}`, 'success');
    });
    $$('[data-nivel-flag]', el).forEach(cb => cb.onchange = () => {
      const [papel, flag] = cb.dataset.nivelFlag.split('|');
      salvarNivel(niveis => { niveis[papel][flag] = cb.checked; });
      aplicarPermissoes();
      toast(`${papel}: ${flag === 'editar' ? 'Editar' : flag === 'cadastrar' ? 'Cadastrar' : flag} ${cb.checked ? 'ligado' : 'desligado'}`, 'success');
    });
    const resetBtn = $('[data-nivel-reset]', el);
    if (resetBtn) resetBtn.onclick = () => {
      if (!confirm('Restaurar TODOS os níveis de acesso ao padrão? As permissões personalizadas serão perdidas.')) return;
      const c = STORE.getCFG(); c.niveis = null; STORE.saveCFG(c);
      renderControle(); toast('Níveis restaurados ao padrão', 'success');
    };
  }

  if (ro) return;

  // Handlers de contatos
  $$('[data-cont-del]', el).forEach(b => b.onclick = () => {
    const c = STORE.getCFG();
    const ct = (c.funcionarios || [])[+b.dataset.contDel];
    if (ct && !confirm(`Excluir o contato "${ct.nome}"?`)) return;
    (c.funcionarios || []).splice(+b.dataset.contDel, 1);
    STORE.saveCFG(c); renderControle();
  });
  // Mensagem da programação: grava ao sair do campo
  $$('[data-msg-campo]', el).forEach(inp => inp.onchange = () => {
    const c = STORE.getCFG();
    const m = Object.assign({}, mensagemDiaCfg(), c.mensagemDia || {});
    const k = inp.dataset.msgCampo;
    if (k === 'lembretes') m.lembretes = inp.value.split('\n').map(x => x.trim()).filter(Boolean);
    else m[k] = inp.value.trim();
    c.mensagemDia = m;
    STORE.saveCFG(c);
    toast('Mensagem da programação salva', 'success');
  });
  $$('[data-custo-campo]', el).forEach(inp => inp.onchange = () => {
    const c = STORE.getCFG();
    c.custoRetrabalho = Object.assign({}, c.custoRetrabalho || {}, { [inp.dataset.custoCampo]: Math.max(0, Number(inp.value) || 0) });
    STORE.saveCFG(c);
    toast('Custo do retrabalho salvo', 'success');
  });
  const addCont = $('[data-cont-add]', el);
  if (addCont) addCont.onclick = () => {
    const nome = $('[data-cont-nome]', el).value.trim();
    const numero = $('[data-cont-num]', el).value.trim();
    if (!nome || !numero) { toast('Informe nome e número', 'error'); return; }
    const c = STORE.getCFG();
    c.funcionarios = c.funcionarios || [];
    c.funcionarios.push({ nome, departamento: $('[data-cont-dep]', el).value.trim(), numero });
    STORE.saveCFG(c); renderControle(); toast('Contato adicionado', 'success');
  };

  function addToList(key, val) {
    if (!val.trim()) return;
    const c = STORE.getCFG();
    if (!c[key]) c[key] = [];
    /* O campo digitado dos instaladores é o do TERCEIRO SEM FICHA: o nome fica
       marcado como "sem ficha" e nunca casa sozinho com um xará do RH (um
       "Cirilo" terceirizado virava o Cirilo da ficha). Quem é do RH entra
       pela lista acima, com o ID. */
    if (key === 'instaladores') {
      const nome = val.trim();
      const p = OPERACAO.pessoaDe(nome);
      if (p && p.nome && !confirm(`"${nome}" casa com ${p.nome} (ID ${p.id}) no RH. Para ele, use "Adicionar pessoa do RH". Cadastrar "${nome}" como terceiro, sem ficha, mesmo assim?`)) return;
      const v = (Array.isArray(c.vinculosRH) ? c.vinculosRH : []).filter(x => x && normNome(x.apelido || x.nomePCP) !== normNome(nome));
      v.push({ id: '', chave: '', nome: '', apelido: nome, semFicha: true });
      c.vinculosRH = v;
    }
    if (!c[key].includes(val.trim())) c[key].push(val.trim());
    STORE.saveCFG(c); OPERACAO.esquecerPessoas(); if (typeof esquecerVinculosCasa === 'function') esquecerVinculosCasa();
    renderControle(); toast('Adicionado', 'success');
    // Devolve o foco ao mesmo campo: cadastrar vários em sequência sem
    // precisar clicar de novo a cada item (o re-render destrói o input).
    const inp = $(`[data-cfg-input="${key}"]`);
    if (inp) inp.focus();
  }
  $$('[data-cfg-add]', el).forEach(b => b.onclick = () => {
    const key = b.dataset.cfgAdd;
    addToList(key, $(`[data-cfg-input="${key}"]`, el).value);
  });
  $$('[data-cfg-input]', el).forEach(inp => inp.onkeydown = e => {
    if (e.key === 'Enter') addToList(inp.dataset.cfgInput, inp.value);
  });
  const selRH = $('[data-cfg-rh]', el), addRH = $('[data-cfg-rh-add]', el);
  if (selRH && addRH) addRH.onclick = () => {
    if (!selRH.value) return;
    const nome = adicionarInstaladorDoRH(selRH.value);
    if (!nome) { toast('Pessoa não encontrada no RH deste aparelho. Atualize e tente de novo.', 'error'); return; }
    renderControle(); toast(`${nome} entrou na lista de instaladores`, 'success');
  };
  $$('[data-cfg-del]', el).forEach(b => b.onclick = () => {
    const [key, val] = b.dataset.cfgDel.split('|');
    const lst = CFG_LISTAS.find(l => l.key === key);
    if (!confirm(`Remover "${val}" de ${lst ? lst.label : key}?`)) return;
    const c = STORE.getCFG();
    c[key] = (c[key] || []).filter(x => x !== val);
    STORE.saveCFG(c); renderControle();
  });
  pintarAcessos(el);
  const addUser = $('[data-user-add]', el);
  if (addUser) addUser.onclick = async () => {
    const nome = $('[data-user-nome]', el).value.trim();
    const senha = $('[data-user-senha]', el).value;
    if (!nome) { toast('Informe o nome', 'error'); return; }
    if (senha.length < 6) { toast('A senha precisa de ao menos 6 caracteres', 'error'); return; }
    try {
      await AUTH.salvarConta({ usuario: nome, nome, papel: $('[data-user-papel]', el).value, senha, ativo: true });
    } catch (e) { toast(e.erro || 'Não consegui salvar', 'error'); return; }
    $('[data-user-nome]', el).value = ''; $('[data-user-senha]', el).value = '';
    toast('Acesso criado: a pessoa troca a senha na primeira entrada', 'success');
    pintarAcessos(el);
  };
}

// Desenha a lista de acessos com o que o SERVIDOR diz. Antes vinha do pacote de
// configuração que todo aparelho baixava — junto com a senha de cada um.
async function pintarAcessos(el) {
  const box = $('#acessos-lista', el);
  if (!box) return;
  if (!AUTH.temCracha()) {
    box.innerHTML = '<div class="text-muted">Sua sessão é anterior ao login novo. Saia e entre de novo para administrar os acessos.</div>';
    return;
  }
  let contas = [];
  try {
    contas = (await AUTH.listarContas()).contas || [];
  } catch (e) {
    box.innerHTML = '<div class="text-muted">' +
      (e.status === 401 || e.status === 403
        ? 'Sua sessão expirou. Saia e entre de novo para administrar os acessos.'
        : 'Não consegui ler os acessos: ' + esc(e.erro || e.message) + '. Esta lista precisa de internet.') + '</div>';
    return;
  }
  box.innerHTML = contas.map(u => `
    <div class="cfg-item">
      <span>${esc(u.nome)} <span class="text-muted">(${esc(u.papel)}${u.ativo === false ? ' · desativado' : u.trocarSenha ? ' · senha temporária' : ''})</span></span>
      <span>
        <button class="btn-xs" data-user-senha-de="${esc(u.usuario)}">🔑</button>
        <button class="btn-xs btn-danger" data-user-del="${esc(u.usuario)}">🗑</button>
      </span>
    </div>`).join('') || '<div class="text-muted">Nenhum acesso cadastrado.</div>';

  $$('[data-user-del]', box).forEach(b => b.onclick = async () => {
    const u = b.dataset.userDel;
    if (!confirm('Tirar o acesso de "' + u + '"? As O.S. dele continuam onde estão.')) return;
    try { await AUTH.removerConta(u); } catch (e) { toast(e.erro || 'Não consegui remover', 'error'); return; }
    toast('Acesso removido', 'success'); pintarAcessos(el);
  });
  $$('[data-user-senha-de]', box).forEach(b => b.onclick = async () => {
    const u = b.dataset.userSenhaDe;
    const nova = prompt('Senha nova para "' + u + '" (mínimo 6). Ela vai ser obrigada a trocar na primeira entrada:');
    if (nova == null) return;
    if (nova.length < 6) { toast('A senha precisa de ao menos 6 caracteres', 'error'); return; }
    const conta = contas.find(c => c.usuario === u) || {};
    try { await AUTH.salvarConta({ usuario: u, nome: conta.nome || u, papel: conta.papel, senha: nova }); }
    catch (e) { toast(e.erro || 'Não consegui trocar', 'error'); return; }
    toast('Senha definida: ela troca na primeira entrada', 'success'); pintarAcessos(el);
  });
}

/* ── Saúde da conexão: nuvem OK? importação automática rodando? fila local? ─ */
function imprimirAnalisePCP(titulo,elemento,periodo,fonteApuracao) {
  const copia = elemento.cloneNode(true);
  const completo=elemento.dataset?.pdfModo!=='resumo';
  // Só campos operacionais explicitamente marcados no lote entram como texto.
  const camposLote=[...elemento.querySelectorAll('[data-lote-campo]')];
  copia.querySelectorAll('[data-lote-campo]').forEach((n,i)=>{
    const o=camposLote[i];if(!o||!['INPUT','SELECT','TEXTAREA'].includes(o.tagName)||o.type==='password'||o.type==='hidden')return;
    const texto=document.createElement('span');texto.textContent=o.type==='checkbox'?(o.checked?'Sim':'Não'):o.value||'—';n.replaceWith(texto);
  });
  if(typeof RELATORIOS_PCP!=='undefined')RELATORIOS_PCP.sanearCopia(copia,{completo,valores:podeVerValores()});
  copia.querySelectorAll('.rel-ent-indicador').forEach(n=>{const d=document.createElement('div');d.className=n.className;d.style.cssText=n.style.cssText;d.innerHTML=n.innerHTML;n.replaceWith(d);});
  copia.querySelectorAll('button,input,select,.filter-bar,.perf-toolbar').forEach(n => { if(n.matches('button.perf-equipe-chip,button.retra-contagem')) { const s=document.createElement('span');s.className=n.className;s.textContent=n.textContent;n.replaceWith(s); } else if(n.matches('button[data-os-id],button[data-perf-os],button[data-rel-ponto]')) n.replaceWith(document.createTextNode(n.textContent)); else n.remove(); });

  const fonte = STORE.getLastSync?.();
  const em = typeof fonte === 'string' && Number.isFinite(Date.parse(fonte)) ? new Date(fonte).toLocaleString('pt-BR') : 'consulte a conexão do aparelho';
  let box = document.getElementById('impressao-pcp');
  if (!box) { box = document.createElement('dialog'); box.id = 'impressao-pcp'; document.body.appendChild(box); }
  box.innerHTML = `<div class="impressao-acoes"><button class="btn-ghost" id="impressao-fechar">Fechar prévia</button><label>Conteúdo <select id="impressao-modo"><option value="completo" ${completo?'selected':''}>Completo (inclui seções recolhidas)</option><option value="resumo" ${!completo?'selected':''}>Resumo (sem detalhes)</option></select></label><button class="btn-primary" id="impressao-salvar">Imprimir ou salvar PDF</button></div>
    <h1>${esc(titulo)} · Impresilk</h1><p>Período: ${esc(periodo.de || 'início do recorte carregado')} a ${esc(periodo.ate || 'fim do recorte carregado')} · Gerado em ${esc(new Date().toLocaleString('pt-BR'))}</p>
    <p>Fonte: ${esc(String(fonteApuracao || ('registros do PCP disponíveis neste aparelho. Última sincronização: '+em)).trim().replace(/[.!?]+$/,''))}. ${STORE.getQueue().length} alterações locais aguardando envio.</p>
    ${typeof RELATORIOS_PCP!=='undefined'?'<style>'+RELATORIOS_PCP.CSS+'</style>'+RELATORIOS_PCP.metadados({titulo,periodo,fonte:fonteApuracao||'Cópia local do PCP',consulta:em,versao:typeof APP_VERSAO!=='undefined'?APP_VERSAO:'prévia',modo:completo?'Completo (seções recolhidas incluídas)':'Resumo',cobertura:elemento.dataset?.pdfCobertura||'Recorte carregado indicado nesta prévia'}):''}
    ${copia.innerHTML}<footer>Conferir a cobertura e as medições indicadas. Esta análise não lança pagamentos.</footer>`;
  // Navegador que não dispara afterprint: fechar a prévia também devolve a tela.
  $('#impressao-fechar',box).onclick = () => { box.close(); document.body.classList.remove('imprimindo-pcp'); };
  box.onclose=()=>document.body.classList.remove('imprimindo-pcp');
  // No Safari do iPad e no Chrome do Android o print() volta antes de montar a
  // impressão: tirar a classe na linha seguinte fazia o PDF sair com o app por
  // trás. A classe só sai quando a impressão termina (afterprint).
  $('#impressao-salvar',box).onclick = () => {
    document.body.classList.add('imprimindo-pcp');
    window.addEventListener('afterprint', () => document.body.classList.remove('imprimindo-pcp'), { once: true });
    window.print();
  };
  const modoPDF=box.querySelector('#impressao-modo');if(modoPDF)modoPDF.onchange=()=>{elemento.dataset.pdfModo=modoPDF.value;box.close();imprimirAnalisePCP(titulo,elemento,periodo,fonteApuracao);};
  box.showModal();
}

/* A mesma saída em PDF em todas as vistas de Entregas e Performance.
   Imprimir/salvar é explícito; nunca confirma a entrega ou paga comissão. */
function wirePDFsEntregaPerformance(el) {
  if(!el || !['panel-entregas','panel-performance'].includes(el.id))return;
  const periodo=()=>{
    if(el.id==='panel-performance')return periodoOuMes('_fPerf');
    const dia=el.querySelector('[data-lote-campo="dia"]')?.value,mes=el.querySelector('[data-lote-campo="mes"]')?.value;
    if(dia)return {de:dia,ate:dia};
    if(mes){const [a,m]=mes.split('-').map(Number);return {de:mes+'-01',ate:mes+'-'+String(new Date(a,m,0).getDate()).padStart(2,'0')};}
    return periodoEntregas();
  };
  const origem=()=>el.id==='panel-performance'?perfFonteTexto():el.querySelector('.lote')?'Rascunho de conferência exibido na tela. Campos editados podem não estar gravados.':'ERP e PCP. Cada indicador informa o período e a origem. Lista limitada aos registros exibidos; filtros e limites acompanham o relatório.';
  const exportar=(alvo,titulo)=>{
    const p=periodo(), filtros=[...el.querySelectorAll('.filter-bar input,.perf-filtros input,.perf-filtros select,.casa-filtros select,.lote-filtro input')].map(n=>`${n.closest('label')?.childNodes[0]?.textContent?.trim()||n.getAttribute('aria-label')||'Filtro'}: ${n.tagName==='SELECT'?n.selectedOptions[0]?.textContent:n.value}`).join(' · ');
    imprimirAnalisePCP(titulo,alvo,p,origem()+(filtros?' Filtros: '+filtros:''));
  };
  const head=el.querySelector('.casa-pagina-head');
  if(head&&!el.querySelector('#perf-pdf,#perf-rel-pdf,#rel-ent-pdf')&&!head.querySelector('[data-pdf-tela]')){
    const b=document.createElement('button');b.type='button';b.className='btn-ghost btn-sm';b.dataset.pdfTela='';b.textContent='📄 PDF desta tela';
    b.onclick=()=>exportar(el.querySelector('.casa-pagina')||el,(head.querySelector('h2')?.textContent||'Entregas')+(el.querySelector('[data-perf-aba].active')?' · '+(el.querySelector('[data-perf-aba].active').dataset.perfRotulo||el.querySelector('[data-perf-aba].active').textContent):''));head.appendChild(b);
  }
  el.querySelectorAll('details.casa-quadro').forEach(d=>{
    const corpo=d.querySelector('.casa-quadro-corpo');if(!corpo||corpo.querySelector(':scope > .pdf-secao-acao'))return;
    const b=document.createElement('button');b.type='button';b.className='btn-ghost btn-sm pdf-secao-acao';b.textContent='📄 PDF deste quadro';
    b.onclick=()=>exportar(d,d.querySelector('summary')?.textContent.trim()||'Performance');corpo.prepend(b);
  });
}

/* AVISO FIXO DA DIVISÃO RECUSADA (F08). Uma linha por O.S., com o motivo que
   o servidor deu; "Entendi" dispensa só aquela. */
function pintarAvisosAlocacao() {
  const lista = typeof STORE.avisosAlocacao === 'function' ? STORE.avisosAlocacao() : [];
  let box = document.getElementById('aviso-alocacao');
  if (!lista.length) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'aviso-alocacao';
    box.className = 'aviso-alocacao';
    box.setAttribute('role', 'alert');
    const main = document.querySelector('#app main') || document.body;
    main.insertBefore(box, main.firstChild);
  }
  box.innerHTML = lista.map(a => `<div class="trava-msg"><span>⚠️ A divisão da equipe da O.S. ${esc(a.numero || a.id)} não foi gravada. ${esc(a.motivo)} Este aparelho voltou à divisão que está no servidor.</span><button type="button" class="btn-ghost" data-aloc-ok="${esc(a.id)}">Entendi</button></div>`).join('');
  box.querySelectorAll('[data-aloc-ok]').forEach(b => { b.onclick = () => { STORE.dispensarAvisoAlocacao(b.getAttribute('data-aloc-ok')); pintarAvisosAlocacao(); }; });
}

/* AVISO FIXO DA MARCA DE ENTREGA RECUSADA (E4, no molde da divisão). A
   gravação da O.S. passou, mas a marca não (saldo que outro aparelho já
   usou, O.S. finalizada no meio, papel): ela saiu deste aparelho, e o aviso
   diz qual e por quê até alguém tocar em "Entendi". Marcar de novo é ação
   nova. */
function ligarEntregasDescartadas() {
  if (typeof STORE.on !== 'function') return;
  STORE.on('entregas-descartadas', d => { tirarRecusadasDaFicha(d); pintarAvisosEntregas(); });
  pintarAvisosEntregas();
}
function tirarRecusadasDaFicha(d) {
  const ids = new Set(((d && Array.isArray(d.recusadas)) ? d.recusadas : []).map(idMarca).filter(Boolean));
  if (!ids.size) return 0;
  ids.forEach(id => _marcasRecusadas.add(id));
  if (!_modalDraft || String(_modalDraft.id) !== String(d.id)) return 0;
  const n = tirarMarcasRecusadas(_modalDraft, ids);
  if (!n) return 0;
  // Quem está digitando na ficha não perde o campo: a marca já saiu, a tela acompanha na próxima pintura.
  const ae = typeof document !== 'undefined' ? document.activeElement : null;
  const digitando = ae && ae.closest && ae.closest('#modal-os') && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName);
  if (!digitando) reRenderModalKeepOpen();
  return n;
}
function pintarAvisosEntregas() {
  const lista = typeof STORE.avisosEntregas === 'function' ? STORE.avisosEntregas() : [];
  let box = document.getElementById('aviso-entregas');
  if (!lista.length) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'aviso-entregas';
    box.className = 'aviso-alocacao aviso-entregas';
    box.setAttribute('role', 'alert');
    const main = document.querySelector('#app main') || document.body;
    main.insertBefore(box, main.firstChild);
  }
  box.innerHTML = lista.map(a => {
    const marcas = (Array.isArray(a.marcas) ? a.marcas : []).slice(0, 5);
    const txt = marcas.map(m => `${m.item || 'um item'}: ${m.motivo || 'o servidor não aceitou'}`).join(' ');
    const mais = (a.marcas || []).length > 5 ? ` E mais ${(a.marcas || []).length - 5}.` : '';
    return `<div class="trava-msg"><span>⚠️ ${marcas.length === 1 ? 'A marca de entrega' : 'Marcas de entrega'} da O.S. ${esc(a.numero || a.id)} não ${marcas.length === 1 ? 'foi gravada' : 'foram gravadas'}. ${esc(txt)}${esc(mais)} ${marcas.length === 1 ? 'Ela saiu' : 'Elas saíram'} deste aparelho: confira o item e marque de novo, se for o caso.</span><button type="button" class="btn-ghost" data-ent-desc-ok="${esc(a.id)}">Entendi</button></div>`;
  }).join('');
  box.querySelectorAll('[data-ent-desc-ok]').forEach(b => { b.onclick = () => { STORE.dispensarAvisoEntregas(b.getAttribute('data-ent-desc-ok')); pintarAvisosEntregas(); }; });
}

function mostrarConflitoCFG(c) {
  let box = document.getElementById('cfg-conflito');
  if (!box) { box = document.createElement('dialog'); box.id = 'cfg-conflito'; document.body.appendChild(box); }
  // Só os campos em conflito, lado a lado e legíveis: dois blocos de JSON da
  // configuração inteira não deixavam revisar nada. Regravar a minha vence só
  // no que este aparelho mudou (STORE.resolverCFG); a do servidor segue como
  // botão principal porque a minha ainda desfaz o conflito do outro.
  const valorDe = (obj, campo) => String(campo).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const mostra = v => v === undefined || v === '' ? '(vazio)' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
  // O servidor às vezes manda uma frase no lugar do nome do campo: vai inteira.
  const linhas = (c.campos || []).map(k => /\s/.test(String(k))
    ? `<tr><td colspan="3">${esc(k)}</td></tr>`
    : `<tr><td>${esc(k)}</td><td>${esc(mostra(valorDe(c.local, k)))}</td><td>${esc(mostra(valorDe(c.remoto, k)))}</td></tr>`).join('');
  box.innerHTML = `<h2>Conferir alterações simultâneas</h2><p>Outro aparelho alterou os mesmos campos. Suas mudanças estão guardadas neste aparelho.</p>
    <table class="control-table"><thead><tr><th>Campo</th><th>Neste aparelho</th><th>No servidor</th></tr></thead><tbody>${linhas}</tbody></table>
    <p class="text-muted">Regravar a minha troca só o que você mudou neste aparelho. O resto fica como o outro aparelho deixou.</p>
    <button class="btn-ghost" id="cfg-adiar">Conferir depois</button><button class="btn-ghost" id="cfg-local">Regravar a minha</button><button class="btn-primary" id="cfg-remoto">Usar a do servidor</button>`;
  document.getElementById('cfg-adiar').onclick = () => box.close();
  document.getElementById('cfg-remoto').onclick = () => { STORE.resolverCFG(false); box.close(); };
  document.getElementById('cfg-local').onclick = () => { STORE.resolverCFG(true); box.close(); };
  if (!box.open) box.showModal();
}

function wireSaude(el) {
  const box = $('#saude-box', el);
  if (!box) return;
  const pintar = () => {
    const fila = STORE.getQueue().length;
    const filaTxt = fila
      ? `⏳ <strong>${fila}</strong> alteração(ões) deste aparelho aguardando envio`
      : '✅ Nada pendente neste aparelho';
    box.innerHTML = 'Verificando servidor…';
    STORE.api({ action: 'saude' }).then(s => {
      if (!s || s.error) {
        box.innerHTML = `❌ <strong>Servidor com problema:</strong> ${esc((s && s.error) || 'sem resposta')}<br>${filaTxt}`;
        return;
      }
      const ult = s.ultimaImportacao;
      let impIcone = '⚠️', impTxt = 'ainda sem registro (aguarde a próxima hora cheia)';
      if (ult && ult.em) {
        const horas = (Date.now() - new Date(ult.em).getTime()) / 3600000;
        const quando = new Date(ult.em).toLocaleString('pt-BR');
        if (ult.ok === false) { impIcone = '❌'; impTxt = `${quando} · ERRO: ${esc(ult.erro || 'desconhecido')}`; }
        else {
          impIcone = horas < 2 ? '✅' : '⚠️';
          impTxt = `${quando} · ${ult.novas || 0} nova(s)` +
            (ult.duplicatasRemovidas ? `, ${ult.duplicatasRemovidas} duplicata(s) limpas` : '') +
            (horas >= 2 ? ` — <strong>há mais de ${Math.floor(horas)}h sem rodar!</strong>` : '');
        }
      }
      // A última que DEU CERTO, separada da última tentativa (pedido do dono,
      // 14/09/2026: um dia de ERP fora escondia desde quando a fábrica estava
      // sem O.S nova). O servidor carrega esse carimbo através das falhas.
      const bom = (ult && ult.ultimoSucesso && ult.ultimoSucesso.em) ? ult.ultimoSucesso
        : (ult && ult.ok !== false && ult.em ? { em: ult.em, novas: ult.novas } : null);
      const completaTxt = bom
        ? `${new Date(bom.em).toLocaleString('pt-BR')} · ${bom.novas || 0} nova(s)`
        : 'nenhuma registrada ainda';
      const dif = ult?.baixa?.divergencias || [];
      const semNoticia = Number(ult?.baixa?.semNoticiaDoErp || 0);
      const pendencias = STORE.getAllOS().filter(o => OPERACAO.pendencias(o).length);
      box.innerHTML = `<div class="conexao-grid">
        <section><h4>☁️ Servidor</h4><strong>Conectado</strong><p>${Number(s.totalOS) || 0} O.S. guardadas</p></section>
        <section><h4>🔄 Atualização do ERP</h4><p>${impIcone} ${impTxt}</p><small>Último sucesso: ${completaTxt}</small><p>${Number(ult?.atualizadas || 0)} fichas atualizadas na última carga</p></section>
        <section><h4>📤 Este aparelho</h4><p>${filaTxt}</p><small>Versão ${typeof APP_VERSAO !== 'undefined' ? APP_VERSAO : '—'}</small>${STORE.conflitoCFG?.() ? '<button class="btn-ghost btn-sm" id="cfg-rever-conflito">Revisar conflito de configurações</button>' : ''}</section>
        <section><h4>🔎 Consistência da carteira</h4><strong>${semNoticia ? semNoticia + ' O.S. para conferir no ERP' : ult?.baixa?.ok ? 'Nenhuma ausência nesta consulta' : 'Conferência não disponível'}</strong><p>Ausência numa resposta não cancela nem conclui uma O.S.</p></section>
      </div>
      <details class="cfg-grupo" ${semNoticia ? 'open' : ''}><summary>O.S. sem confirmação na última consulta (${semNoticia})</summary>
        ${dif.length ? dif.map(o => `<button class="btn-ghost" data-divergencia-os="${esc(o.id)}">O.S. ${esc(o.numero)} · ${esc(o.motivo)}</button>`).join('') : `<p>${semNoticia ? 'A lista será registrada na próxima importação com esta versão. A contagem acima veio da carga anterior.' : 'Sem lista de divergências.'}</p>`}
      </details>
      <details class="cfg-grupo"><summary>Pendências por etapa (${pendencias.length})</summary><p>Equipe e veículo são cobrados após a liberação do PCP. Estes números cobrem as O.S. disponíveis neste aparelho.</p>
        ${pendencias.map(o => `<button class="btn-ghost" data-divergencia-os="${esc(o.id)}">O.S. ${esc(o.numero)} · ${esc(OPERACAO.pendencias(o).join(' · '))}</button>`).join('') || '<p>Nenhuma pendência no recorte carregado.</p>'}
      </details>`;
      $$('[data-divergencia-os]',box).forEach(b => b.onclick = () => { const os = STORE.getOS(b.dataset.divergenciaOs); if (os) openModal(os); else toast('O.S. fora do cache deste aparelho. Atualize a carteira para conferir.','error'); });
      const revisar = $('#cfg-rever-conflito',box); if (revisar) revisar.onclick = () => mostrarConflitoCFG(STORE.conflitoCFG());
    }).catch(() => {
      box.innerHTML = `❌ <strong>Sem conexão com o servidor.</strong><br>${filaTxt}<br>📦 Versão do app neste aparelho: <strong>${typeof APP_VERSAO !== 'undefined' ? APP_VERSAO : '—'}</strong>`;
    });
  };
  pintar();
  const btn = $('#saude-refresh', el);
  if (btn) btn.onclick = pintar;
}

/* ══════════════════════════════════════════════════════════════════════════
   INTEGRAÇÃO MUBISYS — cadastro da chave + importação de O.S
   ══════════════════════════════════════════════════════════════════════════ */
function wireMubisys(el) {
  const statusEl = $('#mubisys-status', el);
  const pkEl     = $('[data-mub-pk]', el);
  const tokenEl  = $('[data-mub-token]', el);
  const statEl   = $('[data-mub-status]', el);

  // Carrega o estado atual (sem expor o token)
  STORE.apiFn('mubisys', { action: 'statusConfig' }).then(s => {
    if (s.error) { statusEl.textContent = '⚠️ ' + s.error; return; }
    if (s.configurado) {
      statusEl.innerHTML = `✅ Configurado: publicKey <code>${esc(s.publicKey)}</code>, token <code>${esc(s.tokenMascarado)}</code>`;
    } else {
      statusEl.textContent = '➖ Ainda não configurado.';
    }
    if (s.publicKey) pkEl.value = s.publicKey;
    if (s.status) statEl.value = s.status;
  }).catch(() => { statusEl.textContent = '⚠️ Não foi possível verificar (servidor offline?).'; });

  $('[data-mub-salvar]', el).onclick = async () => {
    const publicKey = pkEl.value.trim();
    const accessToken = tokenEl.value.trim();
    if (!publicKey) { toast('Informe a publicKey', 'error'); return; }
    try {
      const r = await STORE.apiFn('mubisys', { action: 'salvarConfig', publicKey, accessToken, status: statEl.value });
      if (r.error) throw new Error(r.error);
      tokenEl.value = '';
      toast('Credenciais salvas', 'success');
      renderControle();
    } catch (e) { toast('Falha ao salvar: ' + (e.message || ''), 'error'); }
  };

  $('[data-mub-testar]', el).onclick = async () => {
    toast('Testando conexão…');
    try {
      const r = await STORE.apiFn('mubisys', { action: 'ping', status: statEl.value });
      if (r.error) throw new Error(r.error);
      toast(r.ok ? '✅ Conexão OK com o Mubisys' : `⚠️ Mubisys respondeu HTTP ${r.http}`, r.ok ? 'success' : 'error');
    } catch (e) { toast('Falha na conexão: ' + (e.message || ''), 'error'); }
  };

  const impBtn = $('[data-mub-importar]', el);
  impBtn.onclick = async () => {
    if (!confirm('Importar as O.S do Mubisys? As que já existirem (mesmo número) não serão alteradas.')) return;
    impBtn.disabled = true; const txt = impBtn.textContent; impBtn.textContent = '⏳ Importando…';
    try {
      const r = await STORE.apiFn('mubisys', { action: 'listarOS', status: statEl.value }, 30000);
      if (r.error) throw new Error(r.error);
      const lista = r.os || [];
      const existentes = new Set(STORE.getAllOS().map(o => String(o.numero)));
      let novas = 0;
      lista.forEach(remoto => {
        if (!remoto.numero || existentes.has(String(remoto.numero))) return;
        STORE.saveOS(montarOSImportada(remoto));
        existentes.add(String(remoto.numero));
        novas++;
      });
      toast(`${novas} O.S nova(s) importada(s) de ${lista.length} encontrada(s).`, novas ? 'success' : 'warn');
      renderActiveTab();
    } catch (e) {
      toast('Falha ao importar: ' + (e.message || ''), 'error');
    } finally {
      impBtn.disabled = false; impBtn.textContent = txt;
    }
  };
}

// Funde os campos vindos do Mubisys numa O.S nova e válida do Impresilk.
function montarOSImportada(remoto) {
  // Respeita o tipo calculado pelo backend (logística "Cliente retira" → interno),
  // igual ao sync automático — antes a importação manual forçava tudo como externo.
  const os = novaOS(remoto.tipo === 'interno' ? 'interno' : 'externo');
  ['numero', 'servico', 'vendedor', 'dataEntrada', 'previsaoEntrega', 'cliente', 'contato', 'whatsapp', 'cnpjCpf', 'endereco']
    .forEach(k => { if (remoto[k]) os[k] = remoto[k]; });
  if (remoto.instalacao) os.instalacao = Object.assign(os.instalacao, remoto.instalacao);
  if (Array.isArray(remoto.itens) && remoto.itens.length) os.itens = remoto.itens;
  // Período fica em branco até o PCP agendar de verdade (default "Manhã" criava
  // um agendamento matinal fictício para pedidos sem hora de entrega).
  os.origemMubisys = true;
  // Id determinístico pelo número (mesma regra do mubisys-sync): importar o
  // mesmo pedido 2x — manual + automático em paralelo — cai na MESMA ficha.
  const num = String(os.numero || '').trim();
  if (num) os.id = 'mub-' + num;
  return os;
}

/* ══════════════════════════════════════════════════════════════════════════
   INSTRUÇÕES (modal acessível pelo topo)
   ══════════════════════════════════════════════════════════════════════════ */
function abrirInstrucoes() {
  const overlay = $('#modal-overlay');
  $('#modal-os').innerHTML = `
    <div class="modal-header">
      <div style="flex:1"><div class="modal-title">❔ Como usar o sistema</div></div>
      <button class="modal-close" id="instr-fechar">×</button>
    </div>
    <div class="instrucoes fs-body" style="max-height:70vh;overflow:auto">
      <h2>Visão geral</h2>
      <p>App <strong>offline‑first</strong>: funciona sem internet e sincroniza sozinho ao reconectar. O indicador no topo mostra o estado da sincronização:</p>
      <ul>
        <li><strong>✅ Edições salvas</strong>: nada deste aparelho esperando envio. Não cobre a importação do ERP (essa se confere em Configurações).</li>
        <li><strong>⏳ N pendente(s)</strong>: N alterações suas aguardando envio. Toque no indicador para ver o detalhe. Some sozinho quando reconecta.</li>
        <li><strong>⚠️ Offline</strong>: sem conexão; pode trabalhar normalmente que envia depois.</li>
        <li><strong>🔒 Entre de novo</strong>: a sessão venceu. O que você fez está guardado neste aparelho, mas só é enviado depois de entrar de novo. Toque no indicador para entrar.</li>
      </ul>

      <h2>As 2 únicas travas</h2>
      <ul>
        <li><strong>🔒 Saída / liberar carro:</strong> só após <em>Confirmação = Confirmado</em> (POP EXI‑002).</li>
        <li><strong>🔒 Finalizar:</strong> exige PCP liberado + cliente confirmado + conferências do embarque (embarque, produtos e ferramentas) + saída registrada + Instalação OK + conferido por + ≥1 foto de antes (ao chegar, antes de começar) + foto de depois (serviço pronto) + data e hora do retorno (+ descrição do problema, se retrabalho). PCP e admin podem trocar a foto de depois e a hora do retorno por uma exceção de encerramento com justificativa.<br>
          <em>Pedido interno (retirada) é diferente:</em> basta PCP liberado + ≥1 item; não há agenda, nem embarque, nem foto.</li>
      </ul>
      <p>Todo o resto é guia: nenhum campo trava por ordem. Preencha na ordem que quiser; a barra de <strong>% preenchida</strong> no topo da ficha mostra o quanto falta.</p>

      <h2>A ficha em etapas</h2>
      <p>A ficha da O.S. tem cinco etapas, na barra logo abaixo do próximo passo: <strong>Dados</strong>, <strong>Equipe</strong>, <strong>Divisão</strong>, <strong>Jornada</strong> e <strong>Fechamento</strong>. Toque numa etapa para ir até ela; nada trava a troca, e o que você digitou fica onde estava. A ficha abre na etapa que a situação pede.</p>
      <ul>
        <li><strong>Dados:</strong> PCP e cliente, liberar para instalação, serviço e itens.</li>
        <li><strong>Equipe:</strong> data, período, veículo, quem vai, prazo combinado, retorno previsto e a confirmação com o cliente. Sem retorno previsto, o retorno antecipado não é medido.</li>
        <li><strong>Divisão:</strong> líder e percentuais, só da gestão (admin e PCP). A O.S. confirmada pela participação antiga da apuração aparece como confirmada.</li>
        <li><strong>Jornada:</strong> embarque, saída, fotos, retorno, conferência da volta, <em>+ Registrar ocorrência</em> e o botão <em>Finalizar instalação</em>, com o resumo do que falta logo abaixo dele.</li>
        <li><strong>Fechamento:</strong> o Finalizar, o checklist de fechamento, a Exceção de encerramento e o <strong>Status da entrega</strong>, com o retorno antecipado, as ocorrências, os abonos e o <em>Cancelar O.S.</em> O selo do status no alto da ficha é um atalho: toque nele para ir ao Status da entrega.</li>
      </ul>
      <p><strong>Atalhos no computador</strong> (a linha "Atalhos" fica embaixo da barra das etapas; no tablet ela some): <em>Alt+1</em> a <em>Alt+5</em> vão direto para a etapa de mesmo número; <em>Ctrl+Enter</em> (<em>Cmd+Enter</em> no Mac) passa para a próxima; <em>Esc</em> fecha a ficha, gravando o que foi digitado. Dentro de um campo de texto as teclas são do campo. Fora de um campo, <em>Ctrl+Z</em> (<em>Cmd+Z</em>) usa o <em>Desfazer</em> do último aviso.</p>
      <p><strong>Desfazer:</strong> liberar, cancelar a liberação, confirmar o cliente, liberar ou cancelar o carro, tirar alguém da equipe e finalizar mostram um aviso com <em>Desfazer</em>, que diz a ação e a O.S. O aviso fica 10 segundos e espera enquanto o mouse está em cima dele. Cancelar a liberação e cancelar o carro perguntam antes.</p>
      <p>Na barra das etapas, o número em amarelo conta o que <strong>impede finalizar</strong>; "a completar" é o que falta e não impede. O <strong>checklist de fechamento</strong> não trava o Finalizar: cada item diz o efeito que tem na pontuação (o retrabalho de instalação tira os pontos e a comissão da O.S.; o de medição, arte ou produção não tira nada da instalação; o atraso e o retorno antecipado ficam registrados como ocorrência e não tiram nada sozinhos; a volta conferida dá bônus ou redutor; a baixa do ERP só pontua depois de lançada) ou só que falta. O efeito segue o dia da entrega, o mesmo do Status da entrega: o que foi entregue antes de 01/10/2026 fica fora do programa. O retrabalho sem a etapa de origem fica a definir: a gestão define no Status da entrega, e até lá a comissão da O.S. fica pendente. Tudo aparece em Performance › Perdas por retrabalho.</p>

      <h2>Fluxo típico</h2>
      <ol>
        <li><strong>PCP:</strong> cria/importa a O.S, define itens, clica <em>"✓ Liberar para instalação"</em>.</li>
        <li><strong>Agendamento:</strong> data + período (obrigatório) + equipe → confirma com o cliente.</li>
        <li><strong>Equipe e divisão:</strong> no campo Equipe, <em>Trazer equipe</em> traz os integrantes num toque. A busca acha pelo nome, pelo apelido ou pelo ID inteiro (6 dígitos); o nome digitado com erro aparece em <em>Você quis dizer</em>. Quem já está em outra O.S. no mesmo horário (ou de férias) aparece marcado antes de gravar. Líder e percentuais ficam na etapa <strong>Divisão</strong>, só da gestão (admin e PCP); operação e montagem escolhem só as pessoas. A Agenda e o Lançar entrega usam o mesmo quadro.</li>
        <li><strong>⏸ Parado no cliente</strong> (quando for o caso): a O.S está pronta e o cliente ainda não liberou a instalação. No card, toque em <strong>Etapa</strong> e escolha <em>"⏸ Marcar parado"</em>. Ela some da fila de agendamento e passa a aparecer na vista <strong>Parado Cliente</strong>, que separa o que está parado <em>por culpa nossa</em> do que está parado esperando o cliente. Quando ele liberar, a mesma lista traz <em>"▶ Cliente liberou"</em> e ela volta para a fila; o tempo que ficou parada fica guardado.</li>
        <li><strong>Etapa no card:</strong> todo card tem a linha <strong>Etapa</strong>, com as etapas da barra lateral (PCP, Instalação, Parado Cliente, Execução, Retrabalho, Finalizados). O que é de um toque acontece no toque e o aviso traz <em>Desfazer</em>; o que precisa de dado (data, saída, retrabalho, finalização) abre a ficha no lugar certo. Etapa que ainda não dá diz por quê.</li>
        <li><strong>Embarque:</strong> confere embarque/produtos/ferramentas e registra o <strong>KM de saída</strong>.</li>
        <li><strong>Execução:</strong> libera o carro (após confirmar); ao chegar ao cliente, a equipe tira as fotos de antes.</li>
        <li><strong>Check‑out:</strong> registra situação, <strong>KM de retorno</strong> e finaliza. A O.S vai para <em>Finalizados</em>.</li>
      </ol>

      <h2>A barra lateral</h2>
      <ul>
        <li><strong>Operação</strong>: 📋 <strong>PCP</strong> (todas as O.S por data de entrega, com % preenchido e responsável), 🚚 <strong>Instalação</strong> (quadro <em>Kanban</em> por dia; o 🖨 gera o espelho), ⚡ <strong>Execução</strong> (o que está na rua agora), ⏸ <strong>Parado Cliente</strong>, 🔧 <strong>Retrabalho</strong>, 🏁 <strong>Finalizados</strong> e 🚗 <strong>Volta do carro</strong>.</li>
        <li><strong>Entrega</strong>: 📦 Entregas e 🏅 Performance. Em Entregas fica a aba ✅ Fechar o dia, o lote da gestão, por dia ou pelas pendências do mês. A vista Por O.S. mostra um cartão por O.S. entregue, com status, prazo, retorno, equipe e a linha do tempo, e filtra por status, equipe e busca (número, cliente ou pessoa) sem mudar os cartões de cima.</li>
        <li><strong>Agenda</strong>: 📅 Calendário, ☑️ Demandas, ⏰ Plantões e 🗓️ Programação. Em Demandas, use os chips de atenção e o botão Filtros para localizar responsáveis, situações e O.S.</li>
        <li><strong>Casa</strong>: 📊 <strong>Painel</strong> (indicadores, ranking e tendências; clique nos números para abrir o detalhe) e ⚙️ <strong>Configurações</strong> (admin: listas, usuários, contatos e níveis de acesso).</li>
      </ul>
      <p><strong>⏸ Parado Cliente e 🚗 Volta do carro são atalhos, não telas separadas:</strong> cada um abre o próprio PCP já na vista certa. É a mesma lista que o botão da barra de vistas mostra: um caminho a mais para o mesmo lugar, não um segundo lugar.</p>

      <h2>As vistas do PCP</h2>
      <p>Logo acima dos cards há cinco botões, e o número em cada um conta o que aquela vista mostra:</p>
      <ul>
        <li><strong>Ativos</strong>: a carteira em aberto. Só aqui aparecem os chips de etapa (Aguardando produção, Apto, Agendado…).</li>
        <li><strong>⏸ Parado Cliente</strong>: prontas, esperando o cliente liberar a instalação.</li>
        <li><strong>Retrabalho</strong>: voltou com problema e ainda não foi resolvido.</li>
        <li><strong>🚗 Volta do carro</strong>: as voltas que a gestão ainda não conferiu (o número conta só essas).</li>
        <li><strong>Arquivados</strong>: o histórico finalizado, por ano e mês. A busca aqui vale para o histórico inteiro, não só para o recorte escolhido.</li>
      </ul>

      <h2>🚗 Volta do carro</h2>
      <p>Quando a equipe devolve o carro, o PCP confere como ele voltou. A volta é o <strong>dia + o carro + a equipe</strong>: se a equipe fez três O.S. no dia, é uma volta só, e a resposta vale para as três. Entram as O.S. externas com retorno registrado ou já entregues; carro ainda na rua não aparece.</p>
      <ul>
        <li>Toque em <strong>Conferir a volta</strong> e responda <em>Sim</em>, <em>Não</em> ou <em>Não conferido</em> para: carro limpo, carro arrumado (material e ferramentas no lugar, sem lixo nem sobra solta), equipamentos completos e em ordem, e carro sem avaria nova. Se algo faltou, escreva no campo de atenção e, se quiser, tire uma foto.</li>
        <li><strong>Limpo e arrumado</strong> contam juntos como o critério do carro na nota da Performance, e <strong>equipamentos</strong> conta como o seu. Um "não" em limpo ou em arrumado derruba o carro daquela volta. <strong>Avaria não entra na nota</strong> (nem sempre é culpa da equipe): serve para o PCP agir.</li>
        <li>"Não conferido" não pesa contra ninguém. Mas o critério só entra na nota quando pelo menos 80% das voltas do período têm resposta, então confira todas.</li>
        <li>Só a gestão (PCP e admin) confere; quem é avaliado não confere a própria volta. A resposta leva o nome de quem conferiu e a hora. Dá para rever depois pelo filtro <em>Conferidas</em>, e a ficha de cada O.S. também mostra e deixa corrigir.</li>
        <li>A equipe registra no celular (espelho do instalador) como o carro voltou, com foto. Aparece como <em>Equipe registrou</em> na fila, no Conferir, na ficha e no Lançar entrega, com selos de contorno. Não conta na nota e não substitui a conferência do PCP: o Conferir nunca vem marcado com o que a equipe disse. Volta sem registro mostra <em>Equipe não registrou a limpeza</em>.</li>
      </ul>

      <h2>Importar do PDF do ERP</h2>
      <p>Botão <code>📄 Importar PDF</code> no topo cria uma O.S já preenchida (puxa a data de "Entrega"). Dentro de uma O.S aberta dá para importar <em>só os itens</em>.</p>

      <h2>Espelhos &amp; WhatsApp</h2>
      <p>O botão <strong>🪞 Espelhos</strong> (admin) abre os espelhos dos instaladores (registram fotos e finalizam O.S, use no celular deles) e o comercial (só consulta). Na ficha e no PDF do dia há envio rápido via WhatsApp para contatos cadastrados (nome · departamento · número) em ⚙️ Configurações.</p>

      <h2>Backup</h2>
      <p>No <em>Painel</em> há <code>⬇ Backup</code> (baixa um .json) e <code>⬆ Restaurar</code>. A nuvem (Supabase) é a fonte da verdade; o backup é rede de segurança extra. Restaurar só funciona com as alterações deste aparelho já enviadas, e fotos não vêm no arquivo.</p>
    </div>`;
  overlay.classList.remove('hidden');
  $('#instr-fechar').onclick = () => overlay.classList.add('hidden');
}

/* ══════════════════════════════════════════════════════════════════════════
   BACKUP
   ══════════════════════════════════════════════════════════════════════════ */
function exportarBackup() {
  const data = STORE.exportarBackup();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `impresilk_backup_${ymdLocal(new Date())}.json`;
  a.click();
  // Revogar na mesma hora aborta o download no Safari do iPad; o toast dizia
  // "exportado" de um arquivo que não foi salvo.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('Backup exportado', 'success');
}

function importarBackup() {
  // Restaurar substitui a base inteira: só o administrador (o botão já some
  // para os outros papéis; a trava fica aqui também, porque botão escondido
  // não é porta fechada).
  if (!STATE.user || STATE.user.papel !== 'admin') { toast('Só o administrador restaura backup.', 'error'); return; }
  // Restaurar zera a fila de edições (menos as fotos): o que este aparelho
  // ainda não enviou se perderia calado. Envia primeiro, restaura depois.
  const pendentes = STORE.getQueue().filter(x => x.action !== 'putPhoto' && x.action !== 'deletePhoto').length;
  if (pendentes) { toast(`Há ${pendentes} alteração(ões) deste aparelho sem enviar. Espere enviar antes de restaurar.`, 'error'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json';
  inp.onchange = () => {
    const file = inp.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const quando = data.exportadoEm ? ` de ${new Date(data.exportadoEm).toLocaleString('pt-BR')}` : '';
        /* Quem restaura precisa saber o custo antes: O.S. do arquivo com versão
           mais velha que a deste aparelho foi mexida depois do backup e vai
           abrir "Conflito de edição", uma por uma. */
        const revAqui = new Map(STORE.getAllOS().map(o => [o.id, Number(o.rev) || 0]));
        const velhas = (data.os || []).filter(o => o && revAqui.has(o.id) && (Number(o.rev) || 0) < revAqui.get(o.id)).length;
        const avisoVelhas = velhas ? `\n${velhas} O.S do arquivo são mais velhas que as deste aparelho e vão pedir conferência (conflito), uma por uma.` : '';
        if (!confirm(`Restaurar ${(data.os||[]).length} O.S do arquivo${quando}?\nSubstitui as O.S deste aparelho e regrava na nuvem as que mudaram. Fotos não vêm no backup.${avisoVelhas}`)) return;
        // Guarda cada O.S ANTES de trocar: a que o aparelho já tem idêntica não
        // precisa ir de novo (era reenvio de tudo). A que mudou vai, e a mais
        // nova no servidor cai no aviso de conflito de sempre.
        const antes = new Map(STORE.getAllOS().map(o => [o.id, JSON.stringify(o)]));
        STORE.importarBackup(data);
        (data.os || []).forEach(os => { if (antes.get(os.id) !== JSON.stringify(os)) STORE.saveOS(os); });
        if (data.cfg) STORE.saveCFG(data.cfg);
        renderActiveTab();
        toast('Backup restaurado', 'success');
      } catch (e) { toast('Arquivo inválido', 'error'); }
    };
    reader.readAsText(file);
  };
  inp.click();
}

/* ══════════════════════════════════════════════════════════════════════════
   EXPORTAÇÕES — PDF (window.print) + WhatsApp
   ══════════════════════════════════════════════════════════════════════════ */
function kv(label, val) {
  if (val == null || val === '' || val === false) return '';
  return `<tr><td style="padding:3px 8px;color:#666;font-weight:600;width:38%">${esc(label)}</td><td style="padding:3px 8px">${esc(val)}</td></tr>`;
}

async function exportarFichaPDF(os) {
  // A janela abre ANTES de baixar as fotos: depois dos awaits o toque já
  // "venceu" e o bloqueador de pop-up do Safari barrava a janela; w vinha null,
  // a função quebrava e nada aparecia na tela.
  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', 'error'); return; }
  w.document.write('<p style="font-family:Arial,sans-serif;padding:24px">Preparando a ficha e as fotos…</p>');
  // Coluna OK: o que o instalador marcou na rua (statusInst) vem antes do
  // campo da produção; a O.S que voltou com retrabalho dizia só "✓" ou nada.
  const okItem = i => i.statusInst === 'retrab'
    ? '✗ ' + esc(i.motivo || 'retrabalho') + (i.obsProb ? ': ' + esc(i.obsProb) : '')
    : (i.statusInst === 'ok' || i.pronto) ? '✓' : (i.reprovado ? '✗ ' + esc(i.motivoReprovado || 'reprovado') : '');
  const itens = (os.itens || []).map(i =>
    `<tr><td style="padding:3px 6px;border-bottom:1px solid #eee">${esc(i.item)}</td><td style="padding:3px 6px;border-bottom:1px solid #eee">${esc(i.descricao)}</td><td style="padding:3px 6px;border-bottom:1px solid #eee">${esc(i.medidas)}</td><td style="padding:3px 6px;border-bottom:1px solid #eee">${esc(i.qtde)}</td><td style="padding:3px 6px;border-bottom:1px solid #eee">${okItem(i)}</td></tr>`
  ).join('');
  // Foto que não baixa (sem cache e sem rede) sumia calada e parecia que a
  // equipe não fotografou: conta e avisa no PDF.
  let fotosFalharam = 0;

  // Carrega as imagens anexadas (layout, embarque e check‑in) como base64
  async function imgTag(id, legenda) {
    if (!id) return '';
    try {
      const b64 = await STORE.pullPhoto(id);
      // Lugar marcado com a legenda: sem ele a foto sumia do PDF e parecia
      // que a equipe não fotografou.
      if (!b64) { fotosFalharam++; return legenda ? `<figure style="margin:0 8px 12px 0;display:inline-block;vertical-align:top;width:120px;height:80px;border:1px dashed #bbb;border-radius:6px;text-align:center;font-size:11px;color:#666;padding-top:24px;box-sizing:border-box">${esc(legenda)}<br>foto não carregou</figure>` : ''; }
      const src = b64.startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`;
      return `<figure style="margin:0 8px 12px 0;display:inline-block;vertical-align:top">
        <img src="${src}" style="max-width:240px;max-height:240px;border:1px solid #ddd;border-radius:6px">
        ${legenda ? `<figcaption style="font-size:11px;color:#666;text-align:center;margin-top:2px">${esc(legenda)}</figcaption>` : ''}
      </figure>`;
    } catch { fotosFalharam++; return ''; }
  }

  const layoutImg = await imgTag(os.layoutFotoId, 'Layout');
  const checkinImgs = (await Promise.all(
    (os.fotosCheckinIds || []).map((id, i) => imgTag(id, `Foto de antes ${i + 1}`))
  )).join('');
  const retornoImgs = (await Promise.all(
    (os.fotosRetornoIds || []).map((id, i) => imgTag(id, `Foto de depois ${i + 1}`))
  )).join('');
  // Foto do problema que o instalador tirou no retrabalho do item.
  const problemaImgs = (await Promise.all(
    (os.itens || []).filter(i => i && i.fotoProbId).map(i => imgTag(i.fotoProbId, 'Problema: ' + (i.item || 'item')))
  )).join('');

  const avisoFotos = fotosFalharam ? `<p style="color:#b45309;font-size:12px">${fotosFalharam} foto(s) não puderam ser baixadas neste aparelho.</p>` : '';
  const galeria = (layoutImg || checkinImgs || retornoImgs || problemaImgs || avisoFotos)
    ? `<h2>5 · Anexos &amp; Fotos</h2>${avisoFotos}<div style="margin-top:6px">${layoutImg}${checkinImgs}${retornoImgs}${problemaImgs}</div>`
    : '';

  w.document.open();
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>O.S ${esc(os.numero)}</title>
    <style>body{font-family:-apple-system,Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;background:#f0f4fa;padding:6px 8px;margin:16px 0 4px;border-radius:6px}table{width:100%;border-collapse:collapse;font-size:13px}.date{font-size:15px;color:#0d9488;font-weight:700;margin-bottom:12px}</style>
    </head><body>
    <h1>Impresilk · O.S ${esc(os.numero || '—')}</h1>
    <div class="date">📅 ${esc(fmtInstalacao(os.instalacao))}</div>

    <h2>1 · PCP &amp; Cliente</h2><table>
      ${kv('Cliente', os.cliente)}${kv('Contato', os.contato)}${kv('WhatsApp', os.whatsapp)}
      ${kv('CNPJ/CPF', os.cnpjCpf)}${kv('Endereço', os.endereco)}${kv('Serviço', os.servico)}
      ${kv('Data entrada', os.dataEntrada)}${kv('Responsável PCP', os.responsavelPCP)}${kv('Obs PCP', os.obsPCP)}${kv('Vendedor', os.vendedor)}
      ${kv('Liberado p/ instalação', os.liberadoPCP ? `Sim, ${os.aptoPor||''}` : 'Não')}
    </table>

    <h2>2 · Serviço &amp; Itens</h2><table>${kv('Acesso', os.acesso)}${kv('Fixação', os.fixacao)}${kv('Ferramentas', (os.ferramentas||[]).join(', '))}${kv('Suprimentos', (os.suprimentos||[]).join(', '))}</table>
    <table style="margin-top:6px"><thead><tr><th style="text-align:left;padding:3px 6px;border-bottom:2px solid #ccc">Item</th><th style="text-align:left;padding:3px 6px;border-bottom:2px solid #ccc">Descrição</th><th style="text-align:left;padding:3px 6px;border-bottom:2px solid #ccc">Medidas</th><th style="text-align:left;padding:3px 6px;border-bottom:2px solid #ccc">Qtde</th><th style="text-align:left;padding:3px 6px;border-bottom:2px solid #ccc">OK</th></tr></thead><tbody>${itens}</tbody></table>

    <p>${esc(resumoEntregaFichaTexto(os))}</p>
    <h2>3 · Agendamento &amp; Confirmação</h2><table>
      ${kv('Data', fmtInstalacao(os.instalacao))}${kv('Equipe', OPERACAO.equipeTexto(os, ', '))}
      ${kv('Veículo', os.veiculo)}${kv('Responsável pelo agendamento', Array.isArray(os.responsavelAgenda) ? os.responsavelAgenda.join(', ') : os.responsavelAgenda)}${kv('Obs', os.obsAgenda)}
      ${kv('Confirmação', os.confirmacao)}${kv('Canal', os.confCanal)}${kv('Confirmado por', os.confPor)}
      ${kv('Acompanha (cliente)', os.confAcompanha)}${kv('Contato acompanhante', os.confAcompanhaContato)}
    </table>

    <h2>4 · Embarque &amp; Execução</h2><table>
      ${kv('Embarque conferido por', os.embarqueConferidoPor)}${kv('Produtos conferidos por', os.produtosConferidosPor)}
      ${kv('Ferramentas conferidas', os.ferramentasConferidas ? `Sim, ${os.ferramentasConferidasPor||''}` : '')}
      ${kv('Carro liberado', os.carroLiberado?`Sim, ${os.carroLiberadoPor||''}`:'Não')}
      ${kv('Hora saída', os.horaSaida)}${kv('KM saída', os.kmSaida)}${kv('Hora retorno', os.horaRetorno)}${kv('KM retorno', os.kmRetorno)}
      ${kv('KM rodado', (os.kmSaida && os.kmRetorno && (+os.kmRetorno - +os.kmSaida) >= 0) ? (+os.kmRetorno - +os.kmSaida) + ' km' : '')}
      ${kv('Instalação OK', os.instalacaoOK?'Sim':'Não')}
      ${kv('Conferido por', os.conferidoPor)}${kv('Situação', os.checkout && os.checkout.situacao)}${kv('Retrabalho', os.retrabalho?'Sim':'')}${kv('Problema', os.problema)}${kv('Etapa de origem', os.etapaOrigem)}${kv('Causa raiz', os.causaRaiz)}${kv('Responsável da etapa', os.responsavelEtapa)}${kv('Causa', os.causa)}
      ${kv('Obs técnicas', os.obsTecnicas)}${kv('Fotos de antes', (os.fotosCheckinIds||[]).length+' foto(s)')}${kv('Fotos de depois', (os.fotosRetornoIds||[]).length ? (os.fotosRetornoIds||[]).length+' foto(s)' : '')}
      ${os.checkinGPS ? kv('Local do check‑in', `${os.checkinGPS.lat}, ${os.checkinGPS.lng} (±${os.checkinGPS.precisao||'?'}m) · maps.google.com/?q=${os.checkinGPS.lat},${os.checkinGPS.lng}`) : ''}
      ${kv('Finalizada', os.finalizadaEm?`${new Date(os.finalizadaEm).toLocaleString('pt-BR')} · ${os.finalizadoPor||''}`:'')}
    </table>

    ${galeria}

    <script>
    // Só imprime depois que TODAS as imagens (base64) terminarem de carregar,
    // senão o PDF sai com a foto em branco (bug do JPG que não aparecia).
    (function(){
      function imprimir(){ setTimeout(function(){ window.print(); }, 250); }
      function aguardar(){
        var imgs = [].slice.call(document.images);
        var faltam = imgs.filter(function(i){ return !i.complete || i.naturalWidth === 0; });
        if (!faltam.length) { imprimir(); return; }
        var resta = faltam.length;
        function ok(){ if (--resta <= 0) imprimir(); }
        faltam.forEach(function(i){ i.addEventListener('load', ok); i.addEventListener('error', ok); });
        setTimeout(imprimir, 4000); // rede de segurança
      }
      window.onload = aguardar;
    })();
    <\/script>
    </body></html>`);
  prepararPDFJanela(w,{titulo:'Ficha O.S. '+os.numero,periodo:{de:os.dataEntrada,ate:os.finalizadaEm?.slice(0,10)},cobertura:'Uma O.S.; revisão '+(os.rev||0)});
  w.document.close();
}

/* ── MENSAGEM DA PROGRAMAÇÃO DO DIA ─────────────────────────────────────────
   Formato dado pelo dono em 14/09/2026 ("hoje uso esse padrão"), montado a
   partir do que a O.S já tem. Partes fixas (regra crítica, lembretes,
   gerente) vêm de Configurações; equipe e veículo vêm do elenco (RH + Ativos),
   uma base só. Nada aqui inventa: sem ficha, sai o apelido; sem lotação
   cadastrada, sai só o nome do carro. */
const REGRA_CRITICA_PADRAO = '“Serviço só sai do Comercial quando houver OS validada, prazo acordado, dossiê completo, exportação total e liberação do Diretor (na fase inicial). Instalação só sai com confirmação no dia.”\nQuem liberar a equipe sem essa confirmação por telefone ou WhatsApp assume a responsabilidade pelos problemas causados (tempo, custo, retrabalho e desgaste).';
function mensagemDiaCfg() {
  const m = (STORE.getCFG().mensagemDia) || {};
  return {
    regra: typeof m.regra === 'string' ? m.regra : REGRA_CRITICA_PADRAO,
    lembretes: Array.isArray(m.lembretes) ? m.lembretes : [],
    gerente: typeof m.gerente === 'string' ? m.gerente : '',
  };
}
// Emoji do serviço pelo que o nome diz. Sem palavra conhecida, ferramenta.
function emojiServico(servico) {
  const t = String(servico || '').toLowerCase();
  const mapa = [
    [/solar|fotovolt|energia/, '☀️'], [/acr[ií]l|letra|caixa|lumin|neon/, '💎'],
    [/plotag|adesiv|envelop|vinil|pelic/, '🖼️'], [/lona|banner|faixa|tenda/, '🏳️'],
    [/placa|fachada|acm|totem|sinaliz|painel|letreiro/, '🪧'], [/evento|feira|stand/, '🎪'],
    [/manuten|troca|reparo|retrab/, '🔧'], [/entrega|retirad/, '📦'],
  ];
  for (const [re, e] of mapa) if (re.test(t)) return e;
  return '🛠️';
}
function emojiVeiculo(v) {
  const c = String((v && v.categoria) || '').toLowerCase();
  if (/caminh/.test(c)) return '🚚';
  if (/utilit|picape|pickup|strada|saveiro/.test(c) || /strada|saveiro|montana/i.test((v && v.nome) || '')) return '🛻';
  if (/moto/.test(c)) return '🏍️';
  return '🚗';
}
function normNome(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
// Apelido da O.S → "Apelido (Nome completo)" pela ficha do RH.
function pessoaDoElenco(apelido) {
  const ap = normNome(apelido);
  if (!ap) return null;
  const pessoas = STORE.elenco().pessoas || [];
  // A equipe nova grava o ID do RH: acha a ficha por ele (quem já saiu vem
  // na lista dos antigos, só com nome).
  if (OPERACAO.ehIdPessoa(ap)) return pessoas.find(p => p.id === ap) || (STORE.elenco().antigos || []).find(p => p.id === ap) || null;
  // Como o PCP escreve: "Ervane" (apelido do RH), "Juviano Pacheco" (início
  // do nome, que separa os dois Juvianos). Um só nome sem apelido no RH fica
  // ambíguo de propósito -- melhor sair só o apelido do que o nome errado.
  const tokens = ap.split(' ');
  const prefixo = p => { const n = normNome(p.nome).split(' '); return tokens.every((t, i) => n[i] === t); };
  const porPrefixo = pessoas.filter(prefixo);
  return pessoas.find(p => normNome(p.apelido) === ap)
      || pessoas.find(p => normNome(p.nome) === ap)
      || (tokens.length >= 2 && porPrefixo.length === 1 ? porPrefixo[0] : null)
      || (tokens.length === 1 && porPrefixo.length === 1 ? porPrefixo[0] : null)
      || null;
}
function rotuloPessoaMsg(apelido) {
  const p = pessoaDoElenco(apelido);
  if (!p) return OPERACAO.nomePessoa(apelido);
  // ID gravado na equipe: o rótulo é o nome de exibição, nunca o número.
  const ap = OPERACAO.ehIdPessoa(apelido) ? OPERACAO.nomePessoa(apelido) : String(apelido || '').trim();
  return normNome(ap) === normNome(p.nome) ? p.nome : `${ap} (${p.nome})`;
}
function veiculoDoElenco(nome) {
  const n = normNome(nome);
  if (!n) return null;
  const vs = STORE.elenco().veiculos || [];
  return vs.find(v => normNome(v.nome) === n) || vs.find(v => normNome(v.nome).replace(/\s+/g, '') === n.replace(/\s+/g, '')) || null;
}
function rotuloVeiculoMsg(nomeNaOS) {
  // Sem carro: a mensagem diz que é instalação interna, não "Veículo: ...".
  if (OPERACAO.semCarro({ veiculo: nomeNaOS })) return { emoji: '🏠', texto: 'Instalação interna (sem carro)' };
  const v = veiculoDoElenco(nomeNaOS);
  if (!v) return { emoji: '🚗', texto: String(nomeNaOS || '').trim() };
  const partes = [];
  if (v.lugares) partes.push(`${String(v.lugares).padStart(2, '0')} lugares`);
  if (v.grade) partes.push('possui grade');
  if (v.motorista) partes.push(`motorista: ${rotuloPessoaMsg(v.motorista).replace(/^.*\((.*)\)$/, '$1')}`);
  const nome = v.modelo && !normNome(v.nome).includes(normNome(v.modelo).split(' ')[0]) ? `${v.modelo} ${v.nome}` : v.nome;
  return { emoji: emojiVeiculo(v), texto: partes.length ? `${nome} (${partes.join('; ')})` : nome };
}
function listarPessoasMsg(nomes) {
  const r = (nomes || []).map(rotuloPessoaMsg).filter(Boolean);
  if (!r.length) return '—';
  return r.length === 1 ? r[0] : r.slice(0, -1).join(', ') + ' e ' + r[r.length - 1];
}
function montarMensagemDia(dia, lista) {
  const cfgMsg = mensagemDiaCfg();
  const d = parseLocalDate(dia);
  const dataBR = d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : dia;
  const sep = '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
  const ordenada = lista.slice().sort((a, b) => ordemHora(a).localeCompare(ordemHora(b)));
  let txt = `🗓️ PROGRAMAÇÃO DE INSTALAÇÃO ATUALIZADA - ${dataBR} 🛠️\n\n`;
  if (cfgMsg.regra) txt += `⚠️ REGRA CRÍTICA (Fluxo de Liberação): ${cfgMsg.regra}\n\n`;
  for (const os of ordenada) {
    const inst = os.instalacao || {};
    const hora = inst.periodo === 'Horário' || /^\d{2}:\d{2}$/.test(inst.hora || '') ? (inst.hora || inst.periodo) : (inst.periodo || '—');
    const veic = rotuloVeiculoMsg(os.veiculo);
    txt += `${sep}\n`;
    txt += `⏰ ${hora} 📍 O.S: ${os.numero || '—'} · ${os.cliente || ''}\n`;
    txt += `${emojiServico(os.servico)} Serviço: ${os.servico || '—'}\n`;
    txt += `👥 Equipe: ${listarPessoasMsg(os.equipe)}\n`;
    txt += os.veiculo ? `${veic.emoji} Veículo: ${veic.texto}\n` : `🚗 Veículo: a definir\n`;
    /* SEM ENDEREÇO (pedido do Léo, 29/09/2026). O endereço da O.S. vem do
       CADASTRO do cliente no ERP (o do CNPJ), não do local da instalação: ir
       no grupo da equipe mandava gente para a sede do cliente. */
    txt += `\n`;
  }
  txt += `${sep}\n`;
  if (cfgMsg.lembretes.length) txt += `\n📌 Lembretes:\n${cfgMsg.lembretes.map(l => `• ${l}`).join('\n')}\n`;
  if (cfgMsg.gerente) txt += `\n👷 Gerente de instalação: ${cfgMsg.gerente}`;
  return txt.trim();
}
// Preview antes de enviar: dá para ler, ajustar, copiar e abrir. Registra o
// envio no aparelho e na config (quem mandou, quando) — antes ninguém sabia
// se a programação do dia tinha ido para o grupo.
function abrirMensagemDia(dia) {
  const lista = servicosDoDia(dia);
  if (!lista.length) { toast('Nenhum serviço agendado nesse dia', 'error'); return; }
  const texto = montarMensagemDia(dia, lista);
  const contatos = (STORE.getCFG().funcionarios || []);
  const envios = (STORE.getCFG().mensagemDia || {}).envios || {};
  const ja = envios[dia];
  const old = $('#wpp-picker'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'wpp-picker';
  box.className = 'wpp-picker-overlay';
  box.innerHTML = `
    <div class="wpp-picker wpp-picker-larga">
      <div class="wpp-picker-head"><strong>💬 Programação de ${esc(dia.slice(8, 10))}/${esc(dia.slice(5, 7))} · ${lista.length} serviço${lista.length === 1 ? '' : 's'}</strong><button class="modal-close" id="wpp-x">×</button></div>
      <div class="wpp-picker-body">
        ${ja ? `<p class="metricas-nota">Já enviada em ${new Date(ja.em).toLocaleString('pt-BR')}${ja.por ? ' por ' + esc(ja.por) : ''}. Enviar de novo substitui o registro.</p>` : ''}
        <textarea id="wpp-texto" class="wpp-texto" rows="16" spellcheck="false">${esc(texto)}</textarea>
        <div class="wpp-acoes">
          <button class="btn-primary" id="wpp-copiar">📋 Copiar texto</button>
          <button class="btn-success" data-wpp-num="">🟢 Abrir WhatsApp Web</button>
        </div>
        ${contatos.length ? `<p class="text-muted" style="font-size:.75rem;margin:10px 0 4px">Ou mandar direto para:</p>${contatos.map(c => `<button class="btn-ghost w-100 mt-6" data-wpp-num="${esc(String(c.numero || '').replace(/\D/g, ''))}">👤 ${esc(c.nome)} <span class="text-muted">(${esc(c.departamento || '—')})</span></button>`).join('')}` : ''}
      </div>
    </div>`;
  document.body.appendChild(box);
  const fechar = () => box.remove();
  const registrar = () => {
    try {
      const c = STORE.getCFG();
      const m = Object.assign({}, mensagemDiaCfg(), c.mensagemDia || {});
      const env = Object.assign({}, m.envios || {});
      env[dia] = { em: nowISO(), por: (STATE.user && STATE.user.nome) || '' };
      // Guarda só os últimos 90 dias — a config viaja para todo aparelho.
      const corte = OPERACAO.somarDias(hojeISO(), -90);
      for (const k of Object.keys(env)) if (k < corte) delete env[k];
      m.envios = env; c.mensagemDia = m; STORE.saveCFG(c);
    } catch (e) { /* registro é conveniência; o envio já aconteceu */ }
  };
  const textoAtual = () => $('#wpp-texto', box).value;
  $('#wpp-x', box).onclick = fechar;
  box.onclick = e => { if (e.target === box) fechar(); };
  $('#wpp-copiar', box).onclick = async () => {
    const t = textoAtual();
    try { await navigator.clipboard.writeText(t); }
    catch { const ta = $('#wpp-texto', box); ta.focus(); ta.select(); document.execCommand('copy'); }
    registrar(); toast('Mensagem copiada: cole no grupo.', 'success');
  };
  $$('[data-wpp-num]', box).forEach(b => b.onclick = () => {
    const num = b.dataset.wppNum;
    window.open(num ? `https://wa.me/55${num}?text=${encodeURIComponent(textoAtual())}` : `https://wa.me/?text=${encodeURIComponent(textoAtual())}`, '_blank');
    registrar(); fechar();
  });
}

function montarTextoWhatsApp(os) {
  const co = os.checkout || {};
  return `*O.S ${os.numero || '—'}* · ${os.cliente || ''}\n` +
    `📅 ${fmtInstalacao(os.instalacao)}\n` +
    // Sem o endereço do cadastro do cliente (o do CNPJ): não é o local da instalação.
    `👷 ${OPERACAO.equipeTexto(os, ', ') || '—'}\n` +
    (os.confirmacao ? `✅ ${os.confirmacao}\n` : '') +
    (os.finalizadaEm ? `🏁 Finalizada${co.situacao ? ': ' + co.situacao : ''}\n` : '') +
    `\n_Obs: gere o PDF (🖨) e anexe na conversa, se precisar do documento completo._`;
}

function abrirWhatsApp(os) {
  const txt = montarTextoWhatsApp(os);
  const contatos = (STORE.getCFG().funcionarios || []);
  const numCliente = String(os.whatsapp || '').replace(/\D/g, '');

  // Sem contatos cadastrados e sem número do cliente → compartilhamento genérico
  if (!contatos.length && !numCliente) {
    window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
    return;
  }

  // Picker de destino
  const old = $('#wpp-picker'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'wpp-picker';
  box.className = 'wpp-picker-overlay';
  const abrir = num => window.open(num ? `https://wa.me/55${num}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
  box.innerHTML = `
    <div class="wpp-picker">
      <div class="wpp-picker-head"><strong>💬 Enviar O.S por WhatsApp</strong><button class="modal-close" id="wpp-x">×</button></div>
      <div class="wpp-picker-body">
        <button class="btn-ghost w-100" id="wpp-pdf">🖨 Gerar PDF para anexar</button>
        <p class="text-muted" style="font-size:.78rem;margin:6px 0 8px">Gere o PDF, salve, e anexe na conversa após escolher o contato.</p>
        ${numCliente ? `<button class="btn-success w-100" data-wpp-num="${esc(numCliente)}">📱 Cliente: ${esc(os.cliente||'')}</button>` : ''}
        ${contatos.map((c, i) => `<button class="btn-ghost w-100 mt-6" data-wpp-num="${esc(String(c.numero||'').replace(/\D/g,''))}">👤 ${esc(c.nome)} <span class="text-muted">(${esc(c.departamento||'—')})</span></button>`).join('')}
        <button class="btn-ghost w-100 mt-6" data-wpp-num="">🔗 Escolher na hora (sem número)</button>
      </div>
    </div>`;
  document.body.appendChild(box);
  const fechar = () => box.remove();
  $('#wpp-x', box).onclick = fechar;
  box.onclick = e => { if (e.target === box) fechar(); };
  $('#wpp-pdf', box).onclick = () => exportarFichaPDF(os);
  $$('[data-wpp-num]', box).forEach(b => b.onclick = () => { abrir(b.dataset.wppNum); fechar(); });
}

function exportarDiaPDF(dia, lista) {
  const d = parseLocalDate(dia);
  const titulo = d ? `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}` : dia;
  const ordenada = lista.slice().sort((a, b) => ordemHora(a).localeCompare(ordemHora(b)));
  const logo = (typeof LOGO_IMPRESILK !== 'undefined') ? `<img src="${LOGO_IMPRESILK}" style="height:34px">` : '';

  // Tabela-resumo com Horário
  const linhas = ordenada.map(os => `<tr>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;white-space:nowrap"><strong>${esc(rotuloHora(os))}</strong></td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee"><strong>${esc(os.numero||'—')}</strong></td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee">${esc(os.cliente)}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee">${esc(os.endereco||'')}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee">${esc(OPERACAO.equipeTexto(os, ', '))}</td>
  </tr>`).join('');

  // Espelho do instalador: equipamentos (ferramentas) + suprimentos por O.S
  const espelho = ordenada.map(os => {
    const ferr = (os.ferramentas || []);
    const sup  = (os.suprimentos || []);
    return `<div class="esp-os">
      <div class="esp-head"><strong>⏰ ${esc(rotuloHora(os))}</strong> · O.S ${esc(os.numero||'—')} · ${esc(os.cliente||'')}</div>
      <div class="esp-end">📍 ${esc(os.endereco||'—')}</div>
      <div class="esp-eq">👷 ${esc(OPERACAO.equipeTexto(os, ', ')||'—')}${os.veiculo?` · 🚚 ${esc(os.veiculo)}`:''}</div>
      <div class="esp-cols">
        <div><span class="esp-lbl">🛠 Equipamentos</span>${ferr.length?`<ul>${ferr.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`:'<p class="esp-vazio">—</p>'}</div>
        <div><span class="esp-lbl">📦 Suprimentos</span>${sup.length?`<ul>${sup.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:'<p class="esp-vazio">—</p>'}</div>
      </div>
    </div>`;
  }).join('');

  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Programação ${esc(titulo)}</title>
    <style>
      body{font-family:-apple-system,Arial,sans-serif;padding:24px;color:#111}
      .top{display:flex;align-items:center;gap:12px;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:14px}
      h1{font-size:18px;margin:0}
      th{text-align:left;padding:5px 8px;border-bottom:2px solid #ccc;font-size:12px;color:#666}
      table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px}
      h2{font-size:14px;margin:18px 0 8px}
      .esp-os{border:1px solid #ddd;border-radius:8px;padding:10px 12px;margin-bottom:10px;page-break-inside:avoid}
      .esp-head{font-size:14px;margin-bottom:2px}
      .esp-end,.esp-eq{font-size:12px;color:#444;margin-bottom:2px}
      .esp-cols{display:flex;gap:24px;margin-top:8px}
      .esp-cols>div{flex:1}
      .esp-lbl{display:block;font-size:11px;font-weight:bold;color:#666;text-transform:uppercase;margin-bottom:2px}
      .esp-cols ul{margin:0;padding-left:18px;font-size:13px}
      .esp-vazio{margin:0;color:#999;font-size:13px}
      @media print{.esp-os{border-color:#bbb}}
    </style></head><body>
    <div class="top">${logo}<h1>Programação: ${esc(titulo)}</h1></div>
    <table><thead><tr><th>Horário</th><th>O.S</th><th>Cliente</th><th>Endereço</th><th>Equipe</th></tr></thead><tbody>${linhas}</tbody></table>
    <h2>Espelho do instalador: equipamentos &amp; suprimentos</h2>
    ${espelho || '<p style="color:#999">Sem O.S neste dia.</p>'}
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
  prepararPDFJanela(w,{titulo:'Execução do dia',periodo:{de:dia,ate:dia},cobertura:lista.length+' O.S. da lista selecionada'});
  w.document.close();
}

// Data de hoje em formato YYYY-MM-DD (local).
function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// O.S agendadas para um dia, ordenadas por horário.
function servicosDoDia(dataISO) {
  return OPERACAO.programadas(STORE.getAllOS(),dataISO,dataISO)
    .sort((a, b) => ordemHora(a).localeCompare(ordemHora(b)));
}

// Lista de serviços do dia via WhatsApp (link de compartilhamento).
function whatsappServicosDia(dataISO) {
  // Desde 14/09/2026 abre o preview (formato do dono, copiar/abrir). O
  // abrirWhatsAppDia antigo fica só como reserva.
  abrirMensagemDia(dataISO);
}

// Relatório dos serviços do dia em PDF (impressão).
function relatorioServicosDia(dataISO) {
  const lista = servicosDoDia(dataISO);
  if (!lista.length) { toast('Nenhum serviço agendado nesse dia', 'error'); return; }
  const d = parseLocalDate(dataISO);
  const titulo = d
    ? `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
    : dataISO;
  const linhas = lista.map(os => {
    const st = calcStatus(os);
    const alerta = estaAtrasada(os) ? ' style="background:#fff5f5"' : (os.retrabalho ? ' style="background:#fff5f5"' : '');
    return `<tr${alerta}>
      <td>${esc(rotuloHora(os))}</td>
      <td>${esc(os.numero || '—')}</td>
      <td>${esc(os.cliente || '')}</td>
      <td>${esc(os.endereco || '')}</td>
      <td>${esc(OPERACAO.equipeTexto(os, ', '))}</td>
      <td>${esc(os.veiculo || '')}</td>
      <td>${esc(statusLabelDe(os, st))}</td>
    </tr>`;
  }).join('');
  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Serviços ${esc(titulo)}</title>
    <style>body{font-family:-apple-system,Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}.date{font-size:15px;color:#0d9488;font-weight:700;margin-bottom:12px}
    table{width:100%;border-collapse:collapse;font-size:12px}th{text-align:left;background:#f0f4fa;padding:6px;border-bottom:2px solid #ccc}td{padding:5px 6px;border-bottom:1px solid #eee}</style>
    </head><body>
    <h1>Impresilk · Serviços do dia</h1>
    <div class="date">📅 ${esc(titulo)} · ${lista.length} serviço(s)</div>
    <table><thead><tr><th>Hora</th><th>O.S</th><th>Cliente</th><th>Endereço</th><th>Equipe</th><th>Veículo</th><th>Status</th></tr></thead>
    <tbody>${linhas}</tbody></table>
    <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script>
    </body></html>`);
  prepararPDFJanela(w,{titulo:'Instalação: serviços do dia',periodo:{de:dataISO,ate:dataISO},cobertura:lista.length+' serviços abertos de instalação externa'});
  w.document.close();
}

// Conta quantas O.S cada instalador entregou (finalizou) no mês. mesISO = 'YYYY-MM'.
// Uma O.S com 2 pessoas na equipe conta +1 para cada uma.
function produtividadeMes(mesISO) {
  return OPERACAO.mensal(osAnalise(),mesISO).pessoas;
}
function mesCobertura(mesISO, depois) {
  const [y, m] = String(mesISO || '').split('-').map(Number);
  if (!y || !m) return { txt: '', pronto: true };
  const fim = new Date(y, m, 0);
  return analiseCobertura(`${mesISO}-01`, ymdLocal(fim), depois);
}

function tabelaProdutividadeMes(mesISO, depois) {
  const r = OPERACAO.mensal(osAnalise(),mesISO), dados = r.pessoas;
  // Mês fora da janela do aparelho: "nenhuma instalação" era falso.
  const cob = mesCobertura(mesISO, depois);
  const aviso = cob.txt ? `<p class="metricas-nota"><strong>${esc(cob.txt)}</strong></p>` : '';
  if (!r.total) return aviso || '<p class="text-muted mt-8">Nenhuma instalação concluída pela equipe nesse mês.</p>';
  return `${aviso}<p class="metricas-nota">${r.total} O.S únicas · ${r.participacoes} participações · ${r.semEquipe} sem equipe. Uma O.S pode envolver várias pessoas. Retiradas e baixas automáticas do ERP ficam fora desta contagem.</p><table class="control-table" style="margin-top:8px">
    <thead><tr><th>Instalador</th><th>Participações em O.S</th><th>O.S com retrabalho</th></tr></thead>
    <tbody>${dados.map(d => `<tr><td>${esc(d.nome)}</td><td>${d.entregas}</td><td>${d.retrab}</td></tr>`).join('')}
      <tr style="font-weight:700;border-top:2px solid #ccc"><td>O.S únicas concluídas</td><td>${r.total}</td><td>${r.retrabalho}</td></tr>
    </tbody></table>`;
}

function relatorioMensalPorPessoa(mesISO) {
  // PDF com meio mês apresentado como mês inteiro não sai: espera a busca.
  const cob = mesCobertura(mesISO);
  if (!cob.pronto) { toast(cob.txt, 'error'); return; }
  const r = OPERACAO.mensal(osAnalise(),mesISO), dados = r.pessoas;
  if (!r.total) { toast('Nenhuma instalação concluída pela equipe nesse mês', 'error'); return; }
  const [y, m] = String(mesISO).split('-');
  const titulo = `${m}/${y}`;
  const total = r.total;
  const linhas = dados.map(d => `<tr><td>${esc(d.nome)}</td><td>${d.entregas}</td><td>${d.retrab}</td></tr>`).join('');
  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela do PDF. Permita pop-ups para este site.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Produtividade ${esc(titulo)}</title>
    <style>body{font-family:-apple-system,Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px;margin:0 0 4px}.date{font-size:15px;color:#0d9488;font-weight:700;margin-bottom:12px}
    table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;background:#f0f4fa;padding:6px;border-bottom:2px solid #ccc}td{padding:6px;border-bottom:1px solid #eee}tfoot td{font-weight:700;border-top:2px solid #ccc}</style>
    </head><body>
    <h1>Impresilk · Participação nas instalações concluídas</h1>
    <div class="date">📅 ${esc(titulo)} · ${total} O.S únicas · ${r.participacoes} participações · ${r.semEquipe} sem equipe</div>
    <p>Uma O.S pode envolver várias pessoas. Retiradas e baixas automáticas do ERP ficam fora desta contagem.</p>
    <table><thead><tr><th>Instalador</th><th>Participações em O.S</th><th>Com retrabalho</th></tr></thead>
    <tbody>${linhas}</tbody>
    <tfoot><tr><td>O.S únicas concluídas</td><td>${total}</td><td>${r.retrabalho}</td></tr></tfoot></table>
    <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script>
    </body></html>`);
  prepararPDFJanela(w,{titulo:'Participação mensal',periodo:{de:mesISO+'-01',ate:mesISO+'-'+String(new Date(+mesISO.slice(0,4),+mesISO.slice(5,7),0).getDate())},cobertura:total+' O.S. únicas; '+cob.txt});
  w.document.close();
}

function abrirWhatsAppDia(dia, lista) {
  const d = parseLocalDate(dia);
  const titulo = d ? `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}` : dia;
  let txt = `*Programação ${titulo}*\n\n`;
  lista.forEach(os => {
    // Sem o endereço do cadastro do cliente (o do CNPJ): não é o local da instalação.
    txt += `*O.S ${os.numero||'—'}* · ${os.cliente||''}\n⏰ ${os.instalacao?.periodo||''} · 👷 ${OPERACAO.equipeTexto(os, ', ')||'—'}\n\n`;
  });
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
}

// __EXPORTS__

/* ══════════════════════════════════════════════════════════════════════════
   IMPORTAR O.S DO PDF DO ERP (pdf.js)
   ══════════════════════════════════════════════════════════════════════════ */
// Lê o PDF retornando texto por linhas E itens com posição (x,y,página)
/* A BIBLIOTECA DE LEITURA DE PDF CHEGA SO QUANDO ALGUEM IMPORTA UM PDF.
 *
 * Sao 87 kB, de uma CDN externa, e estavam no <script> do index.html: todo
 * mundo que abria a lista de O.S baixava, em toda visita. Medido na rede, era
 * 51% de tudo o que a primeira tela pedia (87 de 171 kB) -- para um recurso
 * usado quando se clica em "Importar PDF", e por poucas pessoas.
 *
 * Uma promessa so, e zerada em caso de falha para a proxima tentativa poder
 * tentar de novo (sem isto, uma queda momentanea de rede deixaria o botao
 * quebrado ate recarregar a pagina).
 */
const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
let _pdfJsPronto = null;
function garantirPdfJs() {
  if (typeof pdfjsLib !== 'undefined') return Promise.resolve();
  if (_pdfJsPronto) return _pdfJsPronto;
  _pdfJsPronto = new Promise((ok, falhou) => {
    const s = document.createElement('script');
    s.src = PDFJS_CDN + '/pdf.min.js';
    s.onload = () => ok();
    s.onerror = () => {
      _pdfJsPronto = null;
      falhou(new Error('pdf.js indisponível (sem internet): use o cadastro manual.'));
    };
    document.head.appendChild(s);
  });
  return _pdfJsPronto;
}

async function lerPDF(file) {
  await garantirPdfJs();
  if (typeof pdfjsLib === 'undefined') {
    throw new Error('pdf.js indisponível (sem internet): use o cadastro manual.');
  }
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_CDN + '/pdf.worker.min.js';
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  let texto = '';
  const itensPos = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    content.items.forEach(it => {
      if (!it.str.trim()) return;
      itensPos.push({ str: it.str, x: it.transform[4], y: Math.round(it.transform[5]), page: p });
    });
    // texto reconstruído por linha (posição Y)
    const linhas = {};
    content.items.forEach(it => {
      const y = Math.round(it.transform[5]);
      (linhas[y] = linhas[y] || []).push(it.str);
    });
    Object.keys(linhas).sort((a, b) => b - a).forEach(y => { texto += linhas[y].join(' ') + '\n'; });
  }
  return { texto, itensPos };
}

function nearestCol(x, cols) {
  let best = cols[0], bd = Infinity;
  for (const c of cols) { const d = Math.abs(x - c.x); if (d < bd) { bd = d; best = c; } }
  return best.k;
}

// Cabeçalho em 3 colunas (Cliente | Contato | Telefone) e 2 colunas (CNPJ | Endereço)
// usando a posição X de cada rótulo. Mais robusto que regex por linha.
function parseCabecalho(itensPos, os) {
  if (!itensPos || !itensPos.length) return false;
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const lbl = re => itensPos.find(i => re.test(norm(i.str)));

  const Lcli  = lbl(/^Cliente$/i);
  const Lcon  = lbl(/^Contato$/i);
  const Ltel  = lbl(/^Telefone$|^Fone$|^WhatsApp$|^Celular$/i);
  const Lcnpj = lbl(/^CNPJ\/CPF$/i) || lbl(/^CNPJ/i);
  const Lend  = lbl(/^Endere[çc]o$/i);
  const Lentr = lbl(/^Entrega/i);
  if (!Lcli) return false;

  const pg = Lcli.page;
  const join = arr => arr.sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim();
  const within = (i, yTop, yBot) => i.page === pg && i.y < yTop - 3 && i.y > yBot + 3;

  // Bloco 1: Cliente / Contato / Telefone
  const cols1 = [{ k: 'cliente', x: Lcli.x }];
  if (Lcon) cols1.push({ k: 'contato', x: Lcon.x });
  if (Ltel) cols1.push({ k: 'telefone', x: Ltel.x });
  const yBot1 = Lcnpj ? Lcnpj.y : (Lentr ? Lentr.y : -Infinity);
  const b1 = { cliente: [], contato: [], telefone: [] };
  itensPos.filter(i => within(i, Lcli.y, yBot1)).forEach(i => b1[nearestCol(i.x, cols1)].push(i));

  // Contato: somente o nome (primeira linha = maior Y), sem cargo/e-mail/etc.
  const primeiraLinha = arr => {
    if (!arr.length) return '';
    const yTop = Math.max(...arr.map(i => i.y));
    return arr.filter(i => Math.abs(i.y - yTop) <= 3)
      .sort((a, b) => a.x - b.x).map(i => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim();
  };

  os.cliente  = join(b1.cliente);
  os.contato  = primeiraLinha(b1.contato);   // apenas o nome
  os.whatsapp = join(b1.telefone);   // Telefone → WhatsApp

  // Bloco 2: CNPJ / Endereço
  if (Lcnpj) {
    const cols2 = [{ k: 'cnpj', x: Lcnpj.x }];
    if (Lend) cols2.push({ k: 'endereco', x: Lend.x });
    const yBot2 = Lentr ? Lentr.y : -Infinity;
    const b2 = { cnpj: [], endereco: [] };
    itensPos.filter(i => within(i, Lcnpj.y, yBot2)).forEach(i => b2[nearestCol(i.x, cols2)].push(i));
    const cnpjTxt = join(b2.cnpj);
    const m = cnpjTxt.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{3}\.\d{3}\.\d{3}-\d{2}/);
    os.cnpjCpf = m ? m[0] : cnpjTxt;
    os.endereco = join(b2.endereco);
  }
  return true;
}

function parsePDF(texto, itensPos) {
  const os = novaOS();
  const find = (re) => { const m = texto.match(re); return m ? m[1].trim() : ''; };

  os.numero  = find(/Ordem de servi[çc]o[:\s]*([0-9]+)/i) || find(/O\.?S[:\s]*([0-9]+)/i);
  os.servico = find(/Ref\.?[:\s]*(.+)/i);
  os.vendedor = find(/Vendedor[:\s]*(.+?)(?:\s{2,}|$)/i);
  os.dataEntrada = converterDataBR(find(/Aprova[çc][ãa]o[:\s]*([\d/]+)/i));

  // Cabeçalho por colunas (cliente/contato/telefone/cnpj/endereço)
  const ok = parseCabecalho(itensPos, os);
  if (!ok) {
    // fallback por regex de linha
    os.cliente  = find(/Cliente[:\s]*(.+)/i);
    os.contato  = find(/Contato[:\s]*(.+)/i);
    os.whatsapp = find(/(?:WhatsApp|Telefone|Fone|Celular)[:\s]*([\d()+\-\s]+)/i);
    os.cnpjCpf  = find(/(?:CNPJ|CPF)[:\s]*([\d./\-]+)/i);
    os.endereco = find(/Endere[çc]o[:\s]*(.+)/i);
  }

  // Entrega: "29/06/2026 às 14:00" → data + hora de instalação
  const entrega = texto.match(/Entrega[:\s]*([\d]{2}\/[\d]{2}\/[\d]{4})(?:\s*(?:às|as)?\s*([\d]{2}:[\d]{2}))?/i);
  if (entrega) {
    os.instalacao.data = converterDataBR(entrega[1]);
    /* A data de entrega do PDF é a previsão do ERP, não agenda do PCP (F15):
       marcada assim, ela não vira o prazo combinado ao gravar. O prazo nasce
       quando o PCP troca a data ou escala a equipe. */
    if (os.instalacao.data) { os.previsaoEntrega = os.previsaoEntrega || os.instalacao.data; os.origemPDF = true; }
    if (entrega[2]) {
      os.instalacao.hora = entrega[2];
      const h = parseInt(entrega[2].split(':')[0], 10);
      os.instalacao.periodo = h >= 12 ? 'Tarde' : 'Manhã';
    } else {
      // Sem hora no PDF o período fica em branco (mesma regra da importação do
      // ERP): "Manhã" inventada ia para a Mensagem do dia e para o cliente.
      os.instalacao.periodo = '';
    }
  }

  os.itens = parseItensPDF(texto);
  return os;
}

// dd/mm/yyyy → yyyy-mm-dd (local, sem fuso)
function converterDataBR(str) {
  if (!str) return '';
  const m = str.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function parseItensPDF(texto) {
  const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean);
  const itens = [];
  let n = 1, started = false, descBuf = [];
  const VAL = /R?\$?\s*\d{1,3}(?:\.\d{3})*,\d{2}/g;

  for (const linha of linhas) {
    if (/^Item\b.*Descri/i.test(linha)) { started = true; descBuf = []; continue; }
    if (!started) continue;
    if (/^(Descontos?|Total|Sinal|Saldo|Subtotal|Faturamento|Log[íi]stica|Parcela|Vencimento)/i.test(linha)) { started = false; continue; }

    const medida = linha.match(/(\d+[.,]\d+)\s*[xX]\s*(\d+[.,]\d+)/);
    const valores = linha.match(VAL);
    if (medida && valores && valores.length) {
      const aposMedida = linha.slice(medida.index + medida[0].length);
      const qm = aposMedida.match(/\b(\d{1,4})\b/);
      const valorUnit = parseBRNumber(valores.length >= 2 ? valores[valores.length - 2] : valores[0]);
      const subtotal  = parseBRNumber(valores[valores.length - 1]);
      let desc = descBuf.join(' ').replace(/^\d+\s*/, '').replace(/\.\.\./g, '').replace(/\s+/g, ' ').trim();
      const pre = linha.slice(0, medida.index).replace(/^\d+\s*/, '').replace(/\.\.\./g, '').trim();
      if (pre) desc = (desc + ' ' + pre).trim();
      itens.push({
        // Código próprio do item (E1): o "Substituir" não herda a marca do velho.
        uid: novoUidItemSeguro(),
        item: String(n++),
        descricao: desc || 'Item',
        medidas: `${medida[1]}x${medida[2]}`,
        qtde: qm ? qm[1] : '1',
        valorUnit: String(valorUnit),
        subtotal, pronto: false, reprovado: false, motivoReprovado: '',
        // O parse do PDF é heurístico e erra às vezes — deixa editável para
        // o PCP poder corrigir (o lock readonly fica só para itens do ERP).
        manual: true
      });
      descBuf = [];
    } else {
      descBuf.push(linha);
    }
  }
  return itens;
}

function importarPDF() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/pdf';
  inp.onchange = async () => {
    const file = inp.files[0];
    if (!file) return;
    try {
      toast('Lendo PDF…');
      const { texto, itensPos } = await lerPDF(file);
      const os = parsePDF(texto, itensPos);
      // A importação do ERP de hora em hora quase sempre já trouxe esta O.S:
      // gravar o PDF criava uma segunda ficha com o mesmo número (dois cards,
      // equipe numa e conferência na outra). Abre a que existe.
      const num = String(os.numero || '').trim();
      const ja = num && STORE.getAllOS().concat(STORE.historico ? STORE.historico() : [])
        .find(o => String(o.numero || '').trim() === num);
      if (ja) {
        if (confirm(`A O.S ${num} já existe no PCP. Abrir a ficha que existe?\nPara trazer os itens do PDF, use "Importar itens do PDF" dentro dela.`)) openModal(ja);
        return;
      }
      openModal(os);
      toast('O.S importada: confira os campos', 'success');
    } catch (e) {
      toast(e.message || 'Falha ao ler PDF: use cadastro manual', 'error');
      openModal(novaOS());
    }
  };
  inp.click();
}

/* O "SUBSTITUIR" DO PDF COM ITEM JÁ ENTREGUE (revisão da E4). O item com
   marca de entrega fica na lista; antes, o mesmo produto vindo do PDF entrava
   de novo, sem marca: o item aparecia duas vezes, o saldo voltava a pedir o
   que já foi, e a soma dos itens quase dobrava o valor da O.S. Agora o item
   do PDF que é o MESMO PRODUTO de um item marcado atualiza esse item (medida,
   valor unitário e quantidade, que não desce abaixo do entregue), sem
   repetir. O casamento, no molde do preservarItens do servidor: pelo código
   quando o do PDF é um código que a O.S. tem; senão pela descrição (sem
   acento, caixa e espaço) com a medida; e, quando a descrição só aparece uma
   vez de cada lado, só por ela (a medida mudou na revisão). Dois iguais, sem
   medida que separe, não se adivinha: o "Substituir" fica bloqueado e só
   o "Adicionar" é oferecido. Devolve { par: Map(posição no PDF, item
   marcado), ambiguos: [itens marcados sem casamento seguro] }. */
const textoCasaPDF = v => String(v == null ? '' : v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
// '2,00 x 1,00', '2.00X1.00' e '2x1' são a mesma medida.
const medidaCasaPDF = v => textoCasaPDF(v).replace(/\s+/g, '').replace(/×/g, 'x').replace(/\d+(?:[.,]\d+)?/g, n => String(Number(n.replace(',', '.'))));
function casarPDFComMarcados(marcados, pdf) {
  const par = new Map(), usados = new Set();
  marcados.forEach(m => {
    if (!uidItemOk(m.uid)) return;
    const j = pdf.findIndex((p, k) => !par.has(k) && p && p.uid === m.uid);
    if (j >= 0) { par.set(j, m); usados.add(m); }
  });
  const chaves = [it => textoCasaPDF(it.descricao) + '|' + medidaCasaPDF(it.medidas), it => textoCasaPDF(it.descricao)];
  for (const chave of chaves) {
    for (const m of marcados) {
      if (usados.has(m) || !textoCasaPDF(m.descricao)) continue;
      const k = chave(m);
      const js = pdf.map((p, j) => j).filter(j => !par.has(j) && pdf[j] && chave(pdf[j]) === k);
      const ms = marcados.filter(o => !usados.has(o) && chave(o) === k);
      if (js.length === 1 && ms.length === 1) { par.set(js[0], m); usados.add(m); }
    }
  }
  // Sobrou item marcado com o mesmo produto no PDF: dois iguais, sem como separar.
  const ambiguos = marcados.filter(m => !usados.has(m) && textoCasaPDF(m.descricao) &&
    pdf.some((p, j) => !par.has(j) && p && textoCasaPDF(p.descricao) === textoCasaPDF(m.descricao)));
  return { par, ambiguos };
}
/* Atualiza o item marcado com o do PDF. A quantidade não desce abaixo do
   que já foi entregue: o item fica com a do entregue, e volta o aviso. */
function atualizarMarcadoPeloPDF(m, p) {
  const entregue = entregueSemTeto(m);
  let qtde = p.qtde == null || p.qtde === '' ? m.qtde : p.qtde, aviso = '';
  if (entregue > 0 && ENTREGA_ITEM.qtdeNum({ ...m, qtde }) < entregue) {
    aviso = `${rotuloItemEntrega(m)}: o PDF traz quantidade ${qtde}, abaixo do que já foi entregue (${entregue}); o item ficou com ${entregue}.`;
    qtde = String(entregue);
  }
  if (p.medidas != null && String(p.medidas).trim()) m.medidas = p.medidas;
  if (p.valorUnit != null && String(p.valorUnit).trim()) m.valorUnit = p.valorUnit;
  m.qtde = qtde;
  /* O valor unitário do PDF (parseItensPDF) e o do ERP vêm com ponto
     decimal ('1234.56'); o parseBRNumber leria 123456. Com vírgula, é o
     número digitado à brasileira. */
  const unit = v => typeof v === 'number' ? v : String(v ?? '').includes(',') ? parseBRNumber(v) : (Number(String(v ?? '').replace(/[R$\s]/g, '')) || 0);
  m.subtotal = !aviso && qtde === p.qtde && p.subtotal != null ? p.subtotal : Math.round(parseBRNumber(m.qtde) * unit(m.valorUnit) * 100) / 100;
  return aviso;
}
function importarItensPDF(draft) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/pdf';
  inp.onchange = async () => {
    const file = inp.files[0];
    if (!file) return;
    try {
      toast('Lendo itens…');
      const { texto } = await lerPDF(file);
      const itens = parseItensPDF(texto);
      if (!itens.length) { toast('Nenhum item reconhecido', 'warn'); return; }
      /* QUEM NÃO VÊ VALORES (M19, onda acabamento): o PDF só ADICIONA itens,
         sem o valor (só a gestão grava valor; o servidor repõe o item com
         valor que sumisse e não grava valor de item novo). O "Substituir" tiraria
         itens com valor que esta conta nem vê. */
      const semValores = !podeVerValores();
      if (semValores) for (const it of itens) { delete it.valorUnit; delete it.subtotal; }
      // Importar 2x o mesmo PDF duplicava a tabela: se já há itens, pergunta
      // se substitui; e renumera a partir do total para não repetir números.
      // Duas perguntas: no tablet "Cancelar" quer dizer desistir, e antes ele
      // adicionava os itens no fim, já gravados.
      /* O PDF leva segundos: a ficha pode ter trocado de rascunho no meio
         (a resposta do servidor, o pull). Os itens vão para o rascunho DE
         AGORA, relido do STORE (E4), senão o saveDraft gravava o outro. */
      const alvo = _modalDraft && draft && _modalDraft.id === draft.id ? _modalDraft : draft;
      if (alvo === _modalDraft && temMotorEntrega()) juntarMarcasDoStore(alvo);
      let atuais = alvo.itens || [];
      /* ITEM COM ENTREGA NÃO É TROCADO (E4): o "Substituir" troca só os itens
         sem marca de entrega; os com marca ficam na lista (o servidor os
         devolveria de qualquer jeito). */
      const comEntrega = atuais.filter(temMarcaEntrega);
      /* O item do PDF que é o mesmo produto de um item com entrega atualiza
         esse item no "Substituir", sem repetir (casarPDFComMarcados). */
      const casa = comEntrega.length && temMotorEntrega() ? casarPDFComMarcados(comEntrega, itens) : { par: new Map(), ambiguos: [] };
      let novos = itens, avisos = [], atualizados = 0;
      if (atuais.length) {
        const rotulos = [...new Set(casa.ambiguos.map(rotuloItemEntrega))];
        const nomes = rotulos.slice(0, 3).join(', ') + (rotulos.length > 3 ? ` e mais ${rotulos.length - 3}` : '');
        const casados = casa.par.size;
        const pergunta = casa.ambiguos.length ? ''
          : comEntrega.length
          ? `Esta O.S já tem ${atuais.length} item(ns), ${comEntrega.length} com marca de entrega. Substituir os ${atuais.length - comEntrega.length} sem marca pelos ${itens.length - casados} do PDF? Os itens com entrega ficam na lista${casados ? `, e ${casados === 1 ? 'o que é o mesmo produto do PDF é atualizado' : `os ${casados} que são o mesmo produto do PDF são atualizados`} (medida, valor e quantidade), sem repetir` : ''}.`
          : `Esta O.S já tem ${atuais.length} item(ns). Substituir pelos ${itens.length} do PDF?`;
        if (semValores) {
          if (!confirm(`Adicionar os ${itens.length} item(ns) do PDF no fim da lista? Os itens que já estão ficam (trocar ou tirar item é da gestão do PCP), e o valor do PDF não entra: só a gestão grava valor.`)) return;
        } else if (casa.ambiguos.length) {
          // Dois iguais: não se adivinha qual é qual. Só o Adicionar, com a explicação.
          if (!confirm(`Substituir está bloqueado: o PDF tem mais de um item igual a item com marca de entrega (${nomes}), e não dá para saber qual é qual. Adicionar os ${itens.length} item(ns) do PDF no fim da lista?`)) return;
        } else if (confirm(pergunta)) {
          atuais = comEntrega;
          for (const [j, m] of casa.par) { const a = atualizarMarcadoPeloPDF(m, itens[j]); if (a) avisos.push(a); atualizados++; }
          novos = itens.filter((_, j) => !casa.par.has(j));
        } else if (!confirm(`Adicionar os ${itens.length} item(ns) do PDF no fim da lista?`)) return;
      }
      const base = Math.max(atuais.length, ...atuais.map(i => parseInt(i && i.item, 10) || 0));
      novos.forEach((it, k) => { it.item = String(base + k + 1); if (!uidItemOk(it.uid)) it.uid = novoUidItemSeguro(); });
      alvo.itens = atuais.concat(novos);
      saveDraft(); reRenderModalKeepOpen();
      toast(`${novos.length} item(ns) importado(s)${atualizados ? `, ${atualizados} ${atualizados === 1 ? 'item com entrega atualizado' : 'itens com entrega atualizados'}` : ''}`, 'success');
      for (const a of avisos) toast(a, 'error');
    } catch (e) {
      toast(e.message || 'Falha ao ler PDF', 'error');
    }
  };
  inp.click();
}

// __PDF_IMPORT__

/* ══════════════════════════════════════════════════════════════════════════
   ENTRADAS RÁPIDAS (F24, 01/10/2026): desfazer de um toque na ficha, a
   câmera nas fotos de antes e de depois, atalhos de teclado nas etapas,
   máscara R$ nos itens da O.S. manual, cliente achado com erro de
   digitação, a animação da troca de etapa (desligada com
   prefers-reduced-motion, no styles.css) e o rascunho dos diálogos.
   ══════════════════════════════════════════════════════════════════════════ */

/* ── DESFAZER DE UM TOQUE ──────────────────────────────────────────────────
   Liberar e Cancelar a liberação, Confirmei, Liberar e Cancelar o carro,
   tirar alguém da equipe e Finalizar devolvem o estado de antes num toque,
   no lugar da pergunta. Devolver é de verdade, inclusive no servidor:
   - o campo volta ao valor de antes; o que não existia volta a não existir;
   - o campo que o servidor guarda quando não vem (preservarAusentes, os
     CAMPOS_GESTAO do _shared) volta ao vazio com null PRESENTE, que a
     gestão limpa (revisão da F01); os de só acréscimo não voltam ao vazio,
     e o Desfazer que precisasse disso não desfaz e diz por quê;
   - o histórico de etapas volta junto (uma etapa nova faria a ficha dizer
     "0d nesta etapa" numa O.S. parada há semanas);
   - só desfaz se a ação ainda está lá (a marca dela, pelo carimbo de hora)
     e se nada que dependia dela mudou depois (a guarda); senão diz e não mexe.
   O que fica SEM o Desfazer de um toque, e por quê:
   - "Confirmei agora" numa O.S. que já estava confirmada: o servidor
     recarimba quem confirmou (confPor do crachá) quando a confirmação muda,
     e a de antes voltaria com o nome de quem desfez;
   - Cancelar o carro liberado num dia que não é o da confirmação: a
     liberação de volta seria recusada pelo servidor (422, que prende a
     fila). Fica a pergunta de antes;
   - a finalização que marcou o saldo dos itens, para quem não desfaz marca
     de entrega (só admin e pcp desfazem), como no card.
   Rastro que fica no servidor, como em qualquer gravação: o diário e o
   histórico da divisão ganham as linhas do desfazer, e desfazer a
   finalização que já chegou lá é reabrir (reabertaEm e reabertaPor, os
   mesmos do botão Reabrir e do Desfazer do card). */
const CAMPOS_DESFAZER = {
  liberar: ['liberadoPCP', 'aptoPor', 'aptoEm', 'historico'],
  // confRecebidoEm é o carimbo do servidor da confirmação nova: some junto.
  confirmar: ['confirmacao', 'confPor', 'confEm', 'confHora', 'confRecebidoEm', 'historico'],
  carro: ['carroLiberado', 'carroLiberadoPor', 'carroLiberadoEm', 'historico'],
  // excecaoConclusao: o servidor carimba na finalização com justificativa.
  finalizar: ['finalizadaEm', 'finalizadoPor', 'checkout', 'historico', 'excecaoConclusao'],
  equipe: ['equipe', 'historico'],
};
/* A RESPOSTA DO RETRABALHO VOLTA JUNTO COM A FINALIZAÇÃO (revisão da F24, M1).
   O Finalizar pergunta do retrabalho no mesmo gesto: o "Não" numa O.S.
   marcada desmarca o retrabalho e limpa a descrição; o "Sim" marca. O retrato
   destes campos é tirado ANTES da pergunta: tirado depois, o Desfazer dizia
   "Desfeito" e deixava o retrabalho desmarcado (a O.S. passava a pontuar). O
   checkout também é o de antes da pergunta (o "Não" tira a situação
   "Retrabalho"). Só a gestão (admin e pcp) desmarca e muda o retrabalho no
   servidor (guardarRetrabalho): para os outros papéis, a finalização cuja
   resposta mudou o retrabalho não ganha o Desfazer de um toque. */
const CAMPOS_RETRAB_DESFAZER = ['retrabalhoPerguntado', 'retrabalho', 'problema', 'etapaOrigem', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho', 'checkout'];
const CAMPOS_MARCA_RETRAB = ['retrabalho', 'problema', 'etapaOrigem', 'causaRaiz', 'responsavelEtapa', 'dataRetrabalho'];
// A mesma lista do _shared (CAMPOS_GESTAO), separada pelo que a gestão limpa com null e pelo que só cresce.
const F24_GESTAO_LIMPAVEL = ['alocacao', 'retornoPrevisto', 'retornoConferido', 'osOriginalId'];
const F24_GESTAO_SO_ACRESCIMO = ['conferenciaERP', 'regularizacaoSaida', 'revisaoSolicitada', 'cicloRegistro', 'alocacaoLog', 'prazoCombinado', 'cancelamento', 'ocorrencias', 'abonos', 'chegadasConferidas'];
const temCampoF24 = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined;
const copiaF24 = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const vazioF24 = v => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
// O mesmo valor para a comparação: '' e ausente são o mesmo vazio.
const canonF24 = v => JSON.stringify(v == null || v === '' ? null : v);
// "O.S. 1234" (a O.S. manual ainda sem número também é dita).
const numeroOSF24 = os => { const n = String((os && os.numero) || '').trim(); return n ? 'O.S. ' + n : 'O.S. sem número'; };
// "Ana", "Ana e Bia", "Ana, Bia e Caio".
const nomesEmFraseF24 = nomes => nomes.length <= 1 ? String(nomes[0] || '') : nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1];
/* O aviso com Desfazer; sem como mostrar o botão (tela sem toast), fica o
   aviso simples: a ação já gravou. `chave` (O.S. e ação): o aviso novo da
   mesma O.S. e ação tira o anterior da tela. */
function avisoComDesfazer(msg, desfazer, chave) {
  try { return toastDesfazer(msg, desfazer, chave ? { chave } : {}); } catch (e) { toast(msg, 'success'); return null; }
}
// O aviso ainda vale? (sem o handle do toast, como nos testes, vale até ser usado).
const avisoVivoF24 = (h, usado) => !usado() && (!h || typeof h.vivo !== 'function' || h.vivo());
// O retrato dos campos: null = o campo não existia (ou era null).
function fotoCampos(os, campos) {
  const f = {};
  for (const k of campos) f[k] = temCampoF24(os, k) ? copiaF24(os[k]) : null;
  return f;
}
// Devolve o retrato no alvo. Devolve '' ou o motivo de não ter mexido em nada.
function devolverCampos(alvo, antes) {
  for (const [k, v] of Object.entries(antes)) {
    if (v === null && F24_GESTAO_SO_ACRESCIMO.includes(k) && !vazioF24(alvo[k]))
      return `Não deu para desfazer: ${String(AUD_ROTULOS[k] || k).toLowerCase()} só cresce e não volta ao vazio.`;
  }
  for (const [k, v] of Object.entries(antes)) {
    if (v !== null) alvo[k] = copiaF24(v);
    else if (F24_GESTAO_LIMPAVEL.includes(k)) alvo[k] = null;   // limpeza explícita: o servidor grava null
    else delete alvo[k];
  }
  return '';
}
/* O toast com Desfazer. `marca(o)`: a ação ainda está na O.S.; `guarda`: os
   campos que não podem ter mudado depois; `conferir(o)`: a última régua (a do
   servidor), '' ou o motivo; `depois(o, aberta)`: o que vai junto na mesma
   gravação; `feito()`: o texto do aviso final, que diz o que voltou e de qual
   O.S. (revisão da F24); `grupo`: a ação, para um aviso só por O.S. e ação. A
   ficha aberta desfaz no rascunho (o autosave leva); fechada, na O.S. do
   STORE. O Desfazer de um aviso só mexe na O.S. dele (o id). Devolve
   { vivo() }. */
function oferecerDesfazer(msg, os, antes, opt = {}) {
  const id = os && os.id;
  if (!id) return null;
  const n = numeroOSF24(os);
  const guarda = Array.isArray(opt.guarda) ? opt.guarda : [];
  const fixo = JSON.stringify(fotoCampos(os, guarda));
  let usado = false;
  const h = avisoComDesfazer(msg, () => {
    usado = true;
    const aberta = !!_modalDraft && _modalDraft.id === id;
    const alvo = aberta ? _modalDraft : STORE.getOS(id);
    if (!alvo) { toast(`Não deu para desfazer: a ${n} não está mais neste aparelho.`, 'error'); return; }
    if ((typeof opt.marca === 'function' && !opt.marca(alvo)) || JSON.stringify(fotoCampos(alvo, guarda)) !== fixo) {
      toast(`Não deu para desfazer: a ${n} mudou depois. Confira a ficha.`, 'error');
      return;
    }
    const motivo = typeof opt.conferir === 'function' ? opt.conferir(alvo) : '';
    if (motivo) { toast(motivo, 'error'); return; }
    const erro = devolverCampos(alvo, antes);
    if (erro) { toast(erro, 'error'); return; }
    if (typeof opt.depois === 'function') opt.depois(alvo, aberta);
    if (aberta) { markDirty(); saveDraft(); reRenderModalKeepOpen(); }
    else {
      alvo.atualizadoEm = nowISO(); alvo.atualizadoPor = STATE.user.nome;
      STORE.saveOS(alvo);
      if (typeof renderActiveTab === 'function') renderActiveTab();
    }
    toast(typeof opt.feito === 'function' ? opt.feito() : `Desfeito na ${n}.`, 'success');
  }, opt.grupo ? id + '|' + opt.grupo : '');
  return { vivo: () => avisoVivoF24(h, () => usado) };
}
/* Liberar do PCP (liberou) e Cancelar a liberação. O Cancelar pergunta antes
   (revisão da F24, B5: liberar de novo depois recomeça a contagem de espera
   da O.S.); o aviso com Desfazer fica como segunda proteção. */
function desfazerLiberacao(antes, liberou) {
  const d = _modalDraft;
  if (!d) return;
  const em = d.aptoEm, n = numeroOSF24(d);
  oferecerDesfazer(liberou ? `${n} liberada para instalação` : `Liberação do PCP da ${n} cancelada`, d, antes, {
    grupo: 'liberacao',
    marca: o => liberou ? (o.liberadoPCP === true && o.aptoEm === em) : !o.liberadoPCP,
    guarda: ['carroLiberado', 'finalizadaEm', 'historico'],
    feito: () => liberou ? `Desfeito: a ${n} voltou a aguardar a liberação do PCP.` : `Desfeito: a ${n} está liberada para instalação de novo, como antes.`,
  });
}
/* "Confirmei agora". A O.S. que já estava confirmada fica sem o Desfazer: a
   confirmação de antes voltaria e o servidor (confPor do crachá) a daria a
   quem desfez. O aviso diz que a confirmação foi renovada, diferente do
   aviso com Desfazer (revisão da F24, B3). A primeira confirmação se desfaz:
   confirmacao vazia não é carimbada. */
function desfazerConfirmacao(antes) {
  const d = _modalDraft;
  if (!d) return;
  const n = numeroOSF24(d);
  if (antes.confirmacao === 'Confirmado') { toast(`Confirmação do cliente da ${n} renovada para agora.`, 'success'); return; }
  const em = d.confEm;
  oferecerDesfazer(`Cliente da ${n} confirmado`, d, antes, {
    grupo: 'confirmacao',
    marca: o => o.confirmacao === 'Confirmado' && o.confEm === em,
    guarda: ['carroLiberado', 'finalizadaEm', 'historico'],
    feito: () => `Desfeito: a ${n} voltou a ficar sem a confirmação do cliente.`,
  });
}
// O dia em São Paulo como o pcp-sync conta (o instante menos 3 horas): a mesma régua da liberação do carro.
const diaSPServidor = x => { const t = Date.parse(String(x || '')); return Number.isFinite(t) ? new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10) : ''; };
/* O CARRO LIBERADO DE VOLTA PASSA PELAS DUAS RÉGUAS (revisão da F24, A2):
   - a do servidor (pcp-sync, upsert): cliente confirmado no dia da saída;
   - a da tela (o botão Liberar carro): cliente confirmado HOJE.
   Só com as duas o Desfazer do Cancelar carro é oferecido. Num serviço de
   vários dias (carro liberado e cliente confirmado ontem), o Desfazer
   passava pela régua do servidor e, passado o aviso, o botão recusava: o
   único caminho de volta era confirmar sem ter ligado. */
function podeVoltarCarro(o) {
  if (!o || !o.carroLiberado) return false;
  const dia = diaSPServidor(o.carroLiberadoEm);
  return !!dia && o.confirmacao === 'Confirmado' && diaSPServidor(o.confEm) === dia && OPERACAO.confirmadaHoje(o);
}
// O nome do que se libera: o carro, ou a saída da instalação interna (sem carro).
const carroOuSaidaF24 = os => OPERACAO.semCarro(os) ? { nome: 'Saída', o: 'a saída', de: 'da saída', a: 'a' } : { nome: 'Carro', o: 'o carro', de: 'do carro', a: 'o' };
// Liberar o carro (liberou) e Cancelar o carro.
function desfazerCarro(antes, liberou) {
  const d = _modalDraft;
  if (!d) return;
  const em = d.carroLiberadoEm, n = numeroOSF24(d), c = carroOuSaidaF24(d);
  oferecerDesfazer(liberou ? `${c.nome} da ${n} liberad${c.a}` : `Liberação ${c.de} da ${n} cancelada`, d, antes, {
    grupo: 'carro',
    marca: o => liberou ? (o.carroLiberado === true && o.carroLiberadoEm === em) : !o.carroLiberado,
    guarda: ['confirmacao', 'confEm', 'finalizadaEm', 'historico'],
    conferir: o => liberou || podeVoltarCarro({ ...o, ...antes }) ? ''
      : `Não deu para desfazer: para liberar ${c.o} da ${n} de novo, confirme o cliente hoje e toque em Liberar.`,
    feito: () => liberou ? `Desfeito: ${c.o} da ${n} voltou a não estar liberad${c.a}.` : `Desfeito: ${c.o} da ${n} está liberad${c.a} de novo, como antes.`,
  });
}
/* O Finalizar da ficha, como o do card (revisão da E4): o Desfazer volta a
   finalização E as marcas de entrega que ela criou (um 'desfeito' para cada,
   na mesma gravação), E a resposta do retrabalho dada no mesmo gesto
   (revisão da F24: `antes` traz o retrato de antes da pergunta). Quem não
   desfaz marca de entrega não recebe o Desfazer de um toque quando a
   finalização marcou saldo; quem não é da gestão, quando a resposta mudou o
   retrabalho (o servidor não deixaria voltar). */
function desfazerFinalizacaoDaFicha(msg, os, antes, eventos, opt = {}) {
  const criadas = Array.isArray(eventos) ? eventos : [];
  const n = numeroOSF24(os);
  const gestao = ['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''));
  const marcaMudou = CAMPOS_MARCA_RETRAB.some(k => Object.prototype.hasOwnProperty.call(antes, k) && canonF24(antes[k]) !== canonF24(os[k]));
  const respostaMudou = marcaMudou || (Object.prototype.hasOwnProperty.call(antes, 'retrabalhoPerguntado') && canonF24(antes.retrabalhoPerguntado) !== canonF24(os.retrabalhoPerguntado));
  if ((criadas.length && !podeMarcarEntrega('desfeito')) || (marcaMudou && !gestao)) { toast(msg + '. Para desfazer, fale com o PCP.', 'success'); return; }
  const em = os.finalizadaEm;
  let desfeitos = [];
  oferecerDesfazer(msg, os, antes, {
    grupo: 'finalizar',
    marca: o => !!o.finalizadaEm && o.finalizadaEm === em,
    guarda: ['historico'],
    conferir: o => {
      const d = criadas.length ? desfeitosDaFinalizacao(o, criadas) : { erro: '', lista: [] };
      desfeitos = d.lista.map(([it, ev]) => [it, { ...ev, motivo: 'Finalização desfeita na ficha' }]);
      return d.erro;
    },
    depois: () => { for (const [it, ev] of desfeitos) it.entregas = (Array.isArray(it.entregas) ? it.entregas : []).concat(ev); },
    feito: () => {
      const partes = [`Desfeito: ${opt.interno ? 'a retirada saiu e ' : ''}a ${n} voltou a ficar aberta`];
      if (desfeitos.length) partes.push(`${desfeitos.length} ${desfeitos.length === 1 ? 'marca de entrega desfeita' : 'marcas de entrega desfeitas'}`);
      if (respostaMudou) partes.push('a resposta do retrabalho voltou a ser a de antes');
      return partes.length === 1 ? partes[0] + '.' : partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] + '.';
    },
  });
}
/* TIRAR GENTE DA EQUIPE E DA DIVISÃO (revisão da F24, M1). Tirar a Ana e
   depois a Bia dava dois avisos: o da Ana respondia "a O.S. mudou depois"
   (quem mudou foi a mesma pessoa), e só a Bia voltava. Agora as tiradas
   seguidas da mesma O.S. viram um aviso só ("Ana e Bia saíram da equipe da
   O.S. 1234"), que devolve todas: o retrato é o de antes da primeira, e as
   voltas do componente (ALOCUI) rodam da última para a primeira. Junta só
   enquanto o aviso anterior está na tela e não foi usado. */
const _tiradasF24 = new Map();   // `${id da O.S.}|equipe` ou `|divisao` -> { antes, voltas, nomes, aviso }
const nomeDaTiradaF24 = (msg, info) => (info && info.nome) || String(msg || '').replace(/\s+sa(?:iu|íram) d[ao] (?:equipe|divisão)\.?$/, '');
function juntarTiradaF24(chave, msg, voltar, info, antesNovo) {
  const ant = _tiradasF24.get(chave);
  const junta = !!ant && !!ant.aviso && ant.aviso.vivo();
  const reg = {
    antes: junta ? ant.antes : antesNovo,
    voltas: (junta ? ant.voltas : []).concat(typeof voltar === 'function' ? [voltar] : []),
    nomes: (junta ? ant.nomes : []).concat(nomeDaTiradaF24(msg, info)),
    aviso: null,
  };
  _tiradasF24.set(chave, reg);
  return reg;
}
/* Tirar alguém do campo Equipe da ficha grava os.equipe na hora
   (equipeDaFichaMudou). O Desfazer devolve a equipe da O.S. como estava (a
   mesma ordem) e o componente como estava (ALOCUI, `voltar`). A divisão que
   o servidor marcou "desatualizada" volta a valer sozinha quando a gente
   volta a ser a mesma (sanearAlocacao: "reatualizar"; o histórico da divisão
   junta as duas linhas do mesmo autor na mesma janela). */
function tirouDaEquipeDaFicha(msg, voltar, info) {
  const d = _modalDraft;
  if (!d || typeof ALOCUI === 'undefined') return;
  const nova = JSON.stringify(ALOCUI.paraEquipe(chavesFicha(d.id).eq).equipe || []);
  const reg = juntarTiradaF24(d.id + '|equipe', msg, voltar, info, fotoCampos(d, CAMPOS_DESFAZER.equipe));
  const n = numeroOSF24(d), quem = nomesEmFraseF24(reg.nomes), varios = reg.nomes.length > 1;
  const voltas = reg.voltas.slice();
  reg.aviso = oferecerDesfazer(`${quem} ${varios ? 'saíram' : 'saiu'} da equipe da ${n}.`, d, reg.antes, {
    grupo: 'equipe',
    marca: o => JSON.stringify(Array.isArray(o.equipe) ? o.equipe : []) === nova,
    guarda: ['finalizadaEm', 'carroLiberado'],
    depois: (o, aberta) => { if (aberta) for (const v of voltas.slice().reverse()) v(); },
    feito: () => `Desfeito: ${quem} ${varios ? 'voltaram' : 'voltou'} para a equipe da ${n}.`,
  });
}
// Na Divisão nada é gravado até "Confirmar divisão": o Desfazer só devolve a montagem.
function tirouDaDivisaoDaFicha(msg, voltar, info) {
  const d = _modalDraft;
  const id = d && d.id ? d.id : '';
  const reg = juntarTiradaF24(id + '|divisao', msg, voltar, info, null);
  const n = numeroOSF24(d), quem = nomesEmFraseF24(reg.nomes), varios = reg.nomes.length > 1;
  const voltas = reg.voltas.slice();
  let usado = false;
  const h = avisoComDesfazer(`${quem} ${varios ? 'saíram' : 'saiu'} da divisão da ${n}.`, () => {
    usado = true;
    let erro = '';
    for (const v of voltas.slice().reverse()) { const e = v(); if (e && !erro) erro = e; }
    toast(erro || `Desfeito: ${quem} ${varios ? 'voltaram' : 'voltou'} para a divisão da ${n}.`, erro ? 'error' : 'success');
  }, id ? id + '|divisao' : '');
  reg.aviso = { vivo: () => avisoVivoF24(h, () => usado) };
}

/* A FOTO QUE O STORE RENOMEOU (revisão da F24, M4: o pcp-sync velho recusa o
   id com a O.S.) troca de id também no rascunho da ficha aberta: sem isso, a
   próxima gravação da ficha mandaria de novo o id recusado. Troca no lugar
   (o rascunho é o mesmo objeto) e nos atributos da tela (miniatura e ×). */
function trocarIdFotoNoObjeto(o, de, para) {
  let n = 0;
  if (Array.isArray(o)) o.forEach((x, i) => { if (x === de) { o[i] = para; n++; } else if (x && typeof x === 'object') n += trocarIdFotoNoObjeto(x, de, para); });
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (o[k] === de) { o[k] = para; n++; } else if (o[k] && typeof o[k] === 'object') n += trocarIdFotoNoObjeto(o[k], de, para); }
  return n;
}
function trocarIdFotoNaFicha(de, para) {
  if (!de || !para || !_modalDraft) return 0;
  const n = trocarIdFotoNoObjeto(_modalDraft, de, para);
  if (!n) return 0;
  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const el of Array.from(document.querySelectorAll('#modal-os *'))) {
      for (const a of Array.from(el.attributes || [])) if (a.name.startsWith('data-') && a.value === de) el.setAttribute(a.name, para);
    }
  }
  /* A ficha aberta grava o próprio rascunho com o id trocado: ele toma o
     lugar da cópia que o store pôs na fila, e o número de versão que o
     servidor devolver volta para o rascunho (sem isso, a gravação seguinte
     da ficha levava "Conflito de edição"). */
  markDirty(); saveDraft();
  return n;
}

/* ── A CÂMERA NAS FOTOS DE ANTES E DE DEPOIS ──────────────────────────────
   capture="environment" abre a câmera de trás no tablet; ao lado fica a
   galeria, porque em alguns Android o capture tira a galeria, e a foto da
   equipe costuma chegar pelo WhatsApp. No computador (mouse) o botão da
   câmera some e o outro diz "Escolher foto" (styles.css): os dois abririam a
   mesma janela de arquivo. O Layout continua só com a galeria. Os rótulos "Fotos de antes" e "Fotos de
   depois" são os mesmos do celular (equipe.js). */
function fotoCameraGaleriaHTML(attr, quando, ro, extra = '') {
  const dis = ro ? ' disabled' : '';
  return `<div class="eq-fotos-acoes fotos-acoes-f24 edit-only">
          <label class="foto-box foto-camera"><span class="foto-hint">📷 Tirar foto de ${quando}</span><input type="file" accept="image/*" capture="environment" ${attr}${dis}${extra}></label>
          <label class="foto-box"><span class="foto-hint"><span class="foto-toque">🖼 Da galeria</span><span class="foto-mouse">📎 Escolher foto de ${quando}</span></span><input type="file" accept="image/*" multiple ${attr}${dis}${extra}></label>
        </div>`;
}

/* ── MÁSCARA R$ NOS ITENS DA O.S. MANUAL ──────────────────────────────────
   O dinheiro da O.S. manual já existe: itens[].valorUnit e o subtotal (a
   soma deles é o valor da O.S. sem ERP, valorDaOS do casa.js). Nenhum campo
   novo de valor (crítica 3). Só admin e pcp veem e digitam R$, como na
   divisão. Vírgula e ponto valem os dois jeitos: "1.234,56", "1234,56",
   "1234.56" e "1,234.56" são 1234,56; "1.234" é mil duzentos e trinta e
   quatro (o milhar à brasileira); "12,5" e "12.5" são doze e meio. Guarda o
   valor unitário com ponto decimal, como o PDF ('1234.56'). */
/* O número à brasileira e o do PDF, SEM arredondar (a quantidade usa este;
   o valor arredonda para centavos). NaN quando não é número. */
function numeroBR(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  let t = String(v == null ? '' : v).replace(/R\$/gi, '').replace(/\s/g, '');
  if (!/^[\d.,]+$/.test(t) || !/\d/.test(t)) return NaN;
  const virg = t.lastIndexOf(','), ponto = t.lastIndexOf('.');
  const milhar = partes => partes.slice(1).every(p => p.length === 3);
  if (virg >= 0 && ponto >= 0) {
    const dec = virg > ponto ? ',' : '.', mil = dec === ',' ? '.' : ',';
    const [inteiro, ...resto] = t.split(dec);
    if (resto.length !== 1 || resto[0].includes(mil) || !milhar(inteiro.split(mil))) return NaN;
    t = inteiro.split(mil).join('') + '.' + resto[0];
  } else if (virg >= 0) {
    const partes = t.split(',');
    if (partes.length > 2) { if (!milhar(partes)) return NaN; t = partes.join(''); }
    else t = partes[0] + '.' + partes[1];   // a vírgula decimal da casa: 12,5 e 12,50
  } else if (ponto >= 0) {
    const partes = t.split('.');
    if (partes.length > 2 || partes[1].length === 3) { if (!milhar(partes)) return NaN; t = partes.join(''); }
    else t = partes[0] + '.' + partes[1];   // o ponto decimal: 12.5 e 1234.56 (o do PDF)
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}
function valorBR(v) {
  const n = numeroBR(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
/* A QUANTIDADE DO ITEM PELA MESMA RÉGUA DO VALOR (revisão da F24, B3): o
   parseBRNumber apaga o ponto, e "1.5" virava 15 no subtotal (e no valor da
   O.S. manual, que entra no ranking e na comissão). "1.5" e "1,5" são um e
   meio; "1.500" é mil e quinhentos (o milhar à brasileira); a unidade depois
   do número não conta ("2 un", "1,5 m²"). Sem número, zero, como antes. */
function qtdeBR(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const m = /^\s*([\d.,]+)/.exec(String(v == null ? '' : v));
  const n = m ? numeroBR(m[1].replace(/[.,]$/, '')) : NaN;
  return Number.isFinite(n) ? n : 0;
}
// 1234.5 -> "1.234,50" (sem depender do Intl do aparelho).
function fmtValorBR(n) {
  if (!Number.isFinite(n)) return '';
  const c = Math.round(Math.abs(n) * 100);
  return (n < 0 ? '-' : '') + String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + String(c % 100).padStart(2, '0');
}
// O subtotal do item, em centavos redondos: a quantidade vezes o valor unitário.
function subtotalDoItem(it) {
  const u = valorBR(it && it.valorUnit);
  return Number.isFinite(u) ? Math.round(qtdeBR(it.qtde) * u * 100) / 100 : 0;
}
const verValorDosItens = os => !!os && !os.origemMubisys && ['admin', 'pcp'].includes(String((STATE.user || {}).papel || ''));
/* O ITEM COM DESCRIÇÃO E SEM VALOR É DITO AO LADO DO CAMPO (revisão da F24,
   A1): zero ou vazio entra no valor da O.S. manual como R$ 0,00, calado. */
const itemSemValorF24 = it => !!it && !!String(it.descricao || '').trim() && !(valorBR(it.valorUnit) > 0);
const TEXTO_ITEM_SEM_VALOR = 'Falta o valor unitário deste item: sem ele, o item entra com R$ 0,00 no valor da O.S.';
const idAvisoValorF24 = i => 'valor-aviso-' + String(i).replace(/[^\w-]/g, '-');
/* A linha do valor, embaixo do item: o campo só no item manual da O.S.
   manual, e o subtotal ao lado. O CAMPO NASCE VAZIO (revisão da F24, A1): o
   "0,00" escrito fazia o clique no meio virar 1500,00 e o clique no fim
   virar 0,00150. Zero aparece vazio, com o "0,00" só de dica. A 375 px a
   linha cola no cartão do item e diz de qual item é (B6). */
function valorItemHTML(it, i, os, ro, u, cols, conferido = false) {
  if (!it || !verValorDosItens(os)) return '';
  /* O item numa entrega conferida (onda acabamento, da verificação da v171):
     o valor é o peso do rateio, e o servidor devolve o gravado. Só leitura. */
  if (conferido) ro = true;
  const unit = valorBR(it.valorUnit), sub = it.subtotal == null || it.subtotal === '' ? NaN : Number(it.subtotal);
  // Item que não é manual e não tem valor nenhum: a linha só diria "—".
  if (!it.manual && !Number.isFinite(unit) && !Number.isFinite(sub)) return '';
  const subTxt = Number.isFinite(sub) ? 'R$ ' + fmtValorBR(sub) : '—';
  const codigo = String(it.item || String(i + 1));
  const deQual = `Item ${codigo}${String(it.descricao || '').trim() ? ': ' + String(it.descricao).trim().slice(0, 40) : ''}`;
  const semValor = !ro && it.manual && itemSemValorF24(it);
  const aviso = !ro && it.manual ? `<p class="fe-msg valor-item-aviso" id="${idAvisoValorF24(i)}" data-valor-aviso="${i}" aria-live="polite">${semValor ? esc(TEXTO_ITEM_SEM_VALOR) : ''}</p>` : '';
  const campo = !ro && it.manual
    ? `<label class="valor-item-rot">Valor unitário <span class="valor-item-campo"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" autocomplete="off" data-valor-item="${i}" ${u} value="${esc(unit > 0 ? fmtValorBR(unit) : '')}" placeholder="0,00" aria-label="Valor unitário do item ${esc(codigo)}, em reais" aria-describedby="${idAvisoValorF24(i)}"${semValor ? ' aria-invalid="true"' : ''}></span></label>`
    : `<span class="valor-item-rot">Valor unitário ${Number.isFinite(unit) ? 'R$ ' + esc(fmtValorBR(unit)) : 'não informado'}</span>`;
  return `<tr class="valor-row"><td colspan="${cols}" data-label="Valor"><div class="valor-item"><span class="valor-item-de">${esc(deQual)}</span>${campo}<span class="valor-item-sub">Subtotal <strong data-valor-sub="${i}" ${u}>${esc(subTxt)}</strong></span></div>${aviso}</td></tr>`;
}
function ligarValoresDaFicha(root, ro) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const pintarSub = (chave, it) => {
    const s = $$('[data-valor-sub]', root).find(x => x.dataset && x.dataset.valorSub === chave);
    if (s) s.textContent = 'R$ ' + fmtValorBR(Number(it.subtotal) || 0);
  };
  // O aviso preso ao campo: aparece e some com o que está digitado.
  const pintarAviso = (chave, it, el) => {
    const p = $$('[data-valor-aviso]', root).find(x => x.dataset && x.dataset.valorAviso === chave);
    const falta = itemSemValorF24(it);
    /* Resolvido, o aviso guarda o lugar (fica invisível) até a ficha
       repintar: o que está embaixo não sobe sob o próximo clique (a régua da
       F23 para a falta ao lado do campo). */
    if (p) {
      if (falta) { if (p.textContent !== TEXTO_ITEM_SEM_VALOR) p.textContent = TEXTO_ITEM_SEM_VALOR; if (p.classList) p.classList.remove('fe-msg-feita'); }
      else if (p.textContent && p.classList) p.classList.add('fe-msg-feita');
    }
    if (el && typeof el.setAttribute === 'function') { if (falta) el.setAttribute('aria-invalid', 'true'); else if (el.getAttribute('aria-invalid') === 'true' && !el.dataset.valorErrado) el.removeAttribute('aria-invalid'); }
  };
  $$('[data-valor-item]', root).forEach(el => {
    const item = () => itemDoDraft(_modalDraft && _modalDraft.itens, el.dataset.valorItem, el.dataset.iuid);
    /* SELECIONA TUDO AO RECEBER O FOCO (revisão da F24, A1), no clique e no
       toque: o que se digita troca o valor inteiro, sem depender de onde o
       cursor caiu. O soltar do mouse (ou do dedo) logo depois do foco não
       desfaz a seleção. */
    let soltar = false, prazo = null;
    const selecionar = () => { try { if (typeof el.select === 'function') el.select(); } catch {} };
    if (typeof el.addEventListener === 'function') {
      el.addEventListener('focus', () => {
        soltar = true; selecionar();
        setTimeout(() => { if (typeof document !== 'undefined' && document.activeElement === el) selecionar(); }, 0);
        if (prazo) clearTimeout(prazo);
        prazo = setTimeout(() => { soltar = false; }, 600);
      });
      el.addEventListener('mouseup', ev => { if (soltar) { soltar = false; if (ev && typeof ev.preventDefault === 'function') ev.preventDefault(); selecionar(); } });
      el.addEventListener('touchend', () => { if (soltar) setTimeout(selecionar, 0); });
      el.addEventListener('keydown', () => { soltar = false; });
    }
    el.oninput = () => {
      if (ro || !_modalDraft) return;
      const it = item();
      if (!it) return;
      const t = String(el.value || '').trim();
      const n = t === '' ? null : valorBR(t);
      if (n !== null && !Number.isFinite(n)) { el.dataset.valorErrado = '1'; el.setAttribute('aria-invalid', 'true'); return; }
      delete el.dataset.valorErrado;
      el.removeAttribute('aria-invalid');
      it.valorUnit = n === null ? '' : String(n);
      it.subtotal = subtotalDoItem(it);
      pintarSub(el.dataset.valorItem, it);
      pintarAviso(el.dataset.valorItem, it, el);
      markDirty(); _debouncedSaveDraft();
    };
    el.onblur = () => {
      const it = item();
      const valido = it ? valorBR(it.valorUnit) : NaN;
      if (el.dataset.valorErrado) {
        toast('Valor inválido: use só números, com vírgula ou ponto nos centavos (ex.: 1.234,56).', 'error');
        delete el.dataset.valorErrado;
        el.removeAttribute('aria-invalid');
      }
      el.value = valido > 0 ? fmtValorBR(valido) : '';
      if (it) pintarAviso(el.dataset.valorItem, it, el);
      if (_modalDirty) saveDraft();
    };
  });
  // A quantidade muda o subtotal na hora (o handler dos itens já recalcula; aqui só a tela); a descrição liga o aviso.
  $$('[data-item]', root).filter(el => /\.(qtde|descricao)$/.test(el.dataset.item || '')).forEach(el => {
    if (typeof el.addEventListener !== 'function') return;
    el.addEventListener('input', () => {
      const [idx, campo] = String(el.dataset.item).split('.');
      const it = itemDoDraft(_modalDraft && _modalDraft.itens, idx, el.dataset.iuid);
      if (!it) return;
      if (campo === 'qtde') pintarSub(idx, it);
      const inp = $$('[data-valor-item]', root).find(x => x.dataset && x.dataset.valorItem === idx);
      if (inp) pintarAviso(idx, it, inp);
    });
  });
}

/* ── CLIENTE ACHADO COM ERRO DE DIGITAÇÃO (O.S. manual) ───────────────────
   A lista é a dos clientes que já existem nas O.S. deste aparelho (cada um
   com a grafia mais usada). A régua é a mesma da equipe
   (OPERACAO.buscaTolerante): palavra começada é achado, erro de digitação
   vira sugestão ("Você quis dizer"). Número no que foi digitado (a "Loja 2")
   procura pelo pedaço. Só o nome: endereço e contato não vêm de outra O.S. */
function clientesDoAparelho(excetoId) {
  const m = new Map();
  for (const o of (STORE.getAllOS() || [])) {
    if (!o || o.id === excetoId) continue;
    const nome = String(o.cliente || '').replace(/\s+/g, ' ').trim();
    if (!nome) continue;
    const k = normNome(nome);
    const x = m.get(k) || { n: 0, grafias: new Map() };
    x.n++; x.grafias.set(nome, (x.grafias.get(nome) || 0) + 1);
    m.set(k, x);
  }
  return [...m.values()].map(x => ({ nome: [...x.grafias.entries()].sort((a, b) => b[1] - a[1])[0][0], n: x.n }));
}
function buscarClientes(consulta, clientes, max = 6) {
  const q = String(consulta || '').replace(/\s+/g, ' ').trim(), nq = normNome(q);
  if (nq.length < 2) return [];
  const comNumero = /\d/.test(q), tolerante = typeof OPERACAO.buscaTolerante === 'function';
  /* Com 2 letras só o nome que começa por elas (ou uma palavra dele):
     "Lo" achava "pelo" no meio do nome (revisão da F24). */
  const curto = nq.length < 3;
  const out = [];
  for (const c of (Array.isArray(clientes) ? clientes : [])) {
    const nc = normNome(c.nome);
    if (!nc || nc === nq) continue;   // o que já está digitado não vira sugestão
    if (curto && !nc.split(/\s+/).some(p => p.startsWith(nq))) continue;
    const r = comNumero || !tolerante || curto ? (nc.includes(nq) ? { tipo: 'direto', dist: 0 } : { tipo: '', dist: Infinity })
      : OPERACAO.buscaTolerante(q, { textos: [c.nome] });
    if (!r || !r.tipo) continue;
    out.push({ ...c, tipo: r.tipo === 'sugestao' ? 'sugestao' : 'achado', dist: Number(r.dist) || 0, comeca: nc.startsWith(nq) });
  }
  const ordem = t => t === 'achado' ? 0 : 1;
  out.sort((a, b) => ordem(a.tipo) - ordem(b.tipo) || (b.comeca - a.comeca) || a.dist - b.dist || b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
  return out.slice(0, max);
}
/* A LISTA DO CLIENTE NÃO TOMA O TECLADO (revisão da F24, M3). Tab ia para a
   sugestão (o "Você quis dizer") e Enter trocava o cliente novo pelo antigo.
   Agora o foco fica no campo: as setas destacam uma opção
   (aria-activedescendant), Enter só escolhe a destacada, Tab sai do campo
   sem escolher e Esc fecha a lista. As opções não entram no Tab
   (tabindex -1); o clique e o toque escolhem. A lista fica POR CIMA dos
   campos de baixo (styles.css), sem empurrar Contato e WhatsApp a cada
   letra, e quebra o nome comprido em vez de alargar a ficha a 375 px. */
function ligarClienteTolerante(root) {
  if (!root || typeof root.querySelector !== 'function') return;
  const inp = root.querySelector('input[data-f="cliente"]'), caixa = root.querySelector('#cli-sug');
  if (!inp || !caixa || inp.readOnly || typeof inp.addEventListener !== 'function') return;
  inp.setAttribute('autocomplete', 'off');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-autocomplete', 'list');
  inp.setAttribute('aria-controls', 'cli-sug');
  inp.setAttribute('aria-expanded', 'false');
  let clientes = null, ativa = -1;
  const opcoes = () => Array.from(caixa.querySelectorAll('[data-cli-nome]'));
  const destacar = i => {
    const ops = opcoes();
    ativa = ops.length ? Math.max(-1, Math.min(i, ops.length - 1)) : -1;
    ops.forEach((b, k) => { b.setAttribute('aria-selected', k === ativa ? 'true' : 'false'); if (b.classList) b.classList.toggle('ativa', k === ativa); });
    if (ativa >= 0) { inp.setAttribute('aria-activedescendant', ops[ativa].id); try { ops[ativa].scrollIntoView({ block: 'nearest' }); } catch {} }
    else if (typeof inp.removeAttribute === 'function') inp.removeAttribute('aria-activedescendant');
  };
  const fechar = () => { caixa.hidden = true; caixa.innerHTML = ''; ativa = -1; inp.setAttribute('aria-expanded', 'false'); if (typeof inp.removeAttribute === 'function') inp.removeAttribute('aria-activedescendant'); };
  const escolher = nome => {
    if (!_modalDraft) return;
    inp.value = nome; fechar();
    setField('cliente', nome); saveDraft(); reRenderModalKeepOpen();
    const de = document.querySelector('#modal-os input[data-f="cliente"]');
    if (de) try { de.focus(); } catch {}
  };
  const pintar = () => {
    if (!clientes) clientes = clientesDoAparelho(_modalDraft && _modalDraft.id);
    const r = buscarClientes(inp.value, clientes);
    if (!r.length) { fechar(); return; }
    let k = 0;
    const op = c => `<button type="button" role="option" tabindex="-1" id="cli-sug-op-${k++}" aria-selected="false" class="cli-sug-op" data-cli-nome="${esc(c.nome)}"><span>${esc(c.nome)}</span><small>${c.n} O.S.</small></button>`;
    const achados = r.filter(c => c.tipo === 'achado'), sug = r.filter(c => c.tipo === 'sugestao');
    caixa.innerHTML = achados.map(op).join('') + (sug.length ? `<p class="cli-sug-tit" aria-hidden="true">Você quis dizer</p>${sug.map(op).join('')}` : '');
    caixa.hidden = false; inp.setAttribute('aria-expanded', 'true');
    // Logo embaixo do campo, mesmo com a falta do campo (F23) guardando o lugar entre os dois.
    if (caixa.style && typeof inp.offsetHeight === 'number' && inp.offsetHeight > 0) caixa.style.top = (inp.offsetTop + inp.offsetHeight + 4) + 'px';
    ativa = -1;
    if (typeof inp.removeAttribute === 'function') inp.removeAttribute('aria-activedescendant');
    opcoes().forEach(b => {
      b.onmousedown = e => e.preventDefault();   // o clique escolhe sem tirar o foco do campo antes
      b.onclick = () => escolher(b.dataset.cliNome);
    });
  };
  inp.addEventListener('input', pintar);
  inp.addEventListener('keydown', e => {
    if (caixa.hidden) return;
    const n = opcoes().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); destacar(ativa + 1 >= n ? n - 1 : ativa + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); destacar(ativa - 1); }
    else if (e.key === 'Enter') {
      // Enter só escolhe a opção destacada pelas setas; sem destaque, fica o que foi digitado.
      if (ativa >= 0) { e.preventDefault(); const b = opcoes()[ativa]; if (b) escolher(b.dataset.cliNome); }
      else fechar();
    }
    else if (e.key === 'Escape') { e.preventDefault(); if (typeof e.stopPropagation === 'function') e.stopPropagation(); fechar(); }
    else if (e.key === 'Tab') fechar();   // Tab sai do campo sem escolher
  });
  inp.addEventListener('blur', () => setTimeout(() => { if (!caixa.contains(document.activeElement)) fechar(); }, 150));
}

/* ── ATALHOS DA FICHA ─────────────────────────────────────────────────────
   Alt+1 a Alt+5: a etapa de mesmo número no stepper ("Etapa 2 de 4").
   Ctrl+Enter (Cmd+Enter no Mac): a próxima etapa. Esc: fecha a ficha,
   gravando o que estiver pendente (o closeModal grava o rascunho sujo).
   Nunca dentro de campo de texto (o Esc do campo é do campo; o Alt+número
   do teclado do Mac escreve símbolo), nem com outra janela por cima da ficha
   (a pergunta do retrabalho, o diálogo de entrega, o seletor, a foto
   grande, o conflito de edição) ou com a busca da equipe aberta. A troca usa a API das etapas da
   F23 (etapasDaFicha, etapaAtualFicha, irParaEtapaFicha), sem mexer nela. */
const TIPOS_SEM_TEXTO = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file', 'color', 'image']);
function campoDeTexto(el) {
  if (!el || !el.tagName) return false;
  const tag = String(el.tagName).toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') return !TIPOS_SEM_TEXTO.has(String(el.type || 'text').toLowerCase());
  return el.isContentEditable === true;
}
// O que a tecla pede na ficha `os`: {tipo:'etapa', k}, {tipo:'fechar'}, {tipo:'nada'} ou null (a tecla não é da ficha).
function acaoDoAtalhoFicha(ev, os) {
  if (!ev || !os || ev.defaultPrevented || ev.isComposing || campoDeTexto(ev.target)) return null;
  const lista = etapasDaFicha(os), atual = etapaAtualFicha(os);
  if (ev.key === 'Escape' && !ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) return { tipo: 'fechar' };
  if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !ev.altKey) {
    const prox = lista[lista.indexOf(atual) + 1];
    return prox ? { tipo: 'etapa', k: prox } : { tipo: 'nada' };
  }
  if (ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    const m = /^(?:Digit|Numpad)([1-5])$/.exec(String(ev.code || '')) || /^([1-5])$/.exec(String(ev.key || ''));
    if (m) { const k = lista[Number(m[1]) - 1]; return k ? { tipo: 'etapa', k } : { tipo: 'nada' }; }
  }
  return null;
}
function fichaLivreParaAtalho() {
  if (!_modalDraft || STATE.modalOSId !== _modalDraft.id || typeof document.getElementById !== 'function') return false;
  const ov = document.getElementById('modal-overlay');
  if (!ov || (ov.classList && ov.classList.contains('hidden')) || !document.getElementById('ficha-etapas')) return false;
  // Outra janela por cima da ficha (o conflito de edição inclusive), ou a busca da equipe aberta: a tecla é dela.
  const cima = typeof document.querySelector === 'function'
    ? document.querySelector('dialog[open], .wpp-picker-overlay, #picker-overlay:not(.hidden), #conflict-dialog:not(.hidden), #modal-os [data-aloc-busca]') : null;
  return !cima;
}
function aoTeclarNaFicha(ev) {
  if (!fichaLivreParaAtalho()) return;
  if(ev.key==='Tab') {
    const caixa=document.getElementById('modal-os'),lista=[...caixa.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter(e=>!e.disabled && e.getClientRects().length);
    const primeiro=lista[0],ultimo=lista[lista.length-1];
    if(primeiro && ((ev.shiftKey && (document.activeElement===primeiro || document.activeElement===caixa)) || (!ev.shiftKey && document.activeElement===ultimo))) {ev.preventDefault();(ev.shiftKey?ultimo:primeiro).focus();return;}
  }
  if (ev && ev.target && typeof ev.target.closest === 'function' && ev.target.closest('.cli-sug')) return;
  const a = acaoDoAtalhoFicha(ev, _modalDraft);
  if (!a) return;
  ev.preventDefault();
  if (a.tipo === 'fechar') closeModal();
  else if (a.tipo === 'etapa') irParaEtapaFicha(a.k, { foco: 'titulo' });
}
if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
  document.addEventListener('keydown', aoTeclarNaFicha);
  // Ctrl+Z (Cmd+Z) fora de campo: o Desfazer do aviso mais recente (revisão da F24, M2).
  document.addEventListener('keydown', desfazerPeloTeclado);
}

/* ── A TROCA DE ETAPA ANIMA UMA VEZ ───────────────────────────────────────
   A ficha repinta a cada campo gravado: animar a etapa visível a cada
   pintura piscaria a tela. Só a troca em que a etapa MUDOU (na mesma O.S.)
   ganha a classe fe-entrou; a pintura seguinte já nasce sem ela. Desde a
   revisão da F23 a troca de etapa não repinta (mostrarEtapaFicha só esconde
   e mostra): a classe sai das outras seções e volta na que chega, com um
   reflow no meio para a animação recomeçar. O CSS só anima com
   prefers-reduced-motion: no-preference. */
let _etapaPintadaF24 = { id: '', k: '' };
// `de`: a etapa de onde a troca saiu (irParaEtapaFicha); sem ela, a última pintada desta O.S.
function animarTrocaDeEtapa(de) {
  const os = _modalDraft;
  if (!os) return;
  const k = etapaAtualFicha(os);
  const trocou = de !== undefined ? !!de && de !== k : _etapaPintadaF24.id === os.id && !!_etapaPintadaF24.k && _etapaPintadaF24.k !== k;
  _etapaPintadaF24 = { id: os.id, k };
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  $$('#modal-os .ficha-etapa.fe-entrou').forEach(s => { if (s.classList) s.classList.remove('fe-entrou'); });
  if (!trocou || typeof document.querySelector !== 'function') return;
  const sec = document.querySelector(`#modal-os [data-etapa-sec="${k}"]`);
  if (!sec || !sec.classList) return;
  void sec.offsetWidth;
  sec.classList.add('fe-entrou');
}
// O que a ficha liga a cada pintura (bindModalEvents).
function ligarEntradasRapidasDaFicha(root, ro) {
  ligarValoresDaFicha(root, ro);
  ligarClienteTolerante(root);
  animarTrocaDeEtapa();
}

/* ── O RASCUNHO DOS DIÁLOGOS (crítica 3: "Rascunho automático") ──────────
   Abonar, Cancelar a O.S. e o cadastro do retrabalho guardam o que foi
   digitado no IndexedDB deste aparelho, por conta, tela e O.S., a cada
   mudança. Reabrir o mesmo diálogo devolve o texto que não chegou a gravar,
   e diz isso; dar certo (ou responder "Não" ao retrabalho) apaga. O campo que
   a pessoa já mexeu nesta abertura não é trocado. Rascunho com mais de 7
   dias não volta. Sem IndexedDB (aba privada), vale só nesta aba. Sair do
   app apaga a base (STORE.limparCache). */
const RASC_BASE = 'impresilk_rascunhos', RASC_LOJA = 'dialogos', RASC_VALIDADE_MS = 7 * 24 * 3600 * 1000;
const _rascMem = new Map();
let _rascDb = null, _rascAbrindo = null, _rascCadeia = Promise.resolve();
function baseRascunhos() {
  if (_rascDb) return Promise.resolve(_rascDb);
  if (typeof indexedDB === 'undefined' || !indexedDB) return Promise.resolve(null);
  if (_rascAbrindo) return _rascAbrindo;
  _rascAbrindo = new Promise(resolve => {
    let feito = false;
    const fim = db => { if (feito) return; feito = true; resolve(db); };
    const prazo = setTimeout(() => fim(null), 3000);
    try {
      const req = indexedDB.open(RASC_BASE, 1);
      req.onupgradeneeded = e => { const db = e.target.result; if (!db.objectStoreNames.contains(RASC_LOJA)) db.createObjectStore(RASC_LOJA); };
      req.onsuccess = e => {
        clearTimeout(prazo);
        const db = e.target.result;
        if (feito) { try { db.close(); } catch {} return; }
        // Sair do app apaga esta base: a conexão aberta não pode segurar o delete.
        db.onversionchange = () => { try { db.close(); } catch {} if (_rascDb === db) _rascDb = null; };
        _rascDb = db; fim(db);
      };
      req.onerror = () => { clearTimeout(prazo); fim(null); };
    } catch (e) { clearTimeout(prazo); fim(null); }
  }).finally(() => { _rascAbrindo = null; });
  return _rascAbrindo;
}
/* A CHAVE É A CONTA (revisão da F24, B1): STATE.user.usuario. Pelo nome de
   exibição, duas contas com o mesmo nome no mesmo aparelho viam o rascunho
   uma da outra. O nome só fica de reserva (sessão antiga sem usuário). */
const chaveRascunhoF24 = (tela, osId) => [String((STATE.user && (STATE.user.usuario || STATE.user.login || STATE.user.nome)) || ''), tela, osId].join('|');
/* A base dos rascunhos sai junto com a sessão: no Sair (STORE.limparCache),
   na sessão que expirou e quando o crachá passa a ser de outra pessoa
   (revisão da F24, B1). Guardava o motivo do abono e o responsável do
   retrabalho por até 7 dias depois disso. */
function apagarRascunhosF24() {
  _rascMem.clear();
  try { if (_rascDb) { const db = _rascDb; _rascDb = null; db.close(); } } catch {}
  try { if (typeof indexedDB !== 'undefined' && indexedDB && typeof indexedDB.deleteDatabase === 'function') indexedDB.deleteDatabase(RASC_BASE); } catch {}
}
/* FECHAR COM ALGO DIGITADO PERGUNTA (revisão da F24, B4): o motivo de um
   cancelamento desistido voltava por 7 dias, com "Cancelar a O.S." ao lado.
   OK descarta o rascunho; Cancelar fecha e guarda. */
function fecharDialogoComRascunho(rasc, fechar) {
  if (rasc && typeof rasc.sujo === 'function' && rasc.sujo()
    && confirm('Descartar o rascunho?\n\nOK apaga o que você digitou aqui. Cancelar fecha e guarda o texto para quando abrir de novo.')) rasc.limpar();
  fechar();
}
async function lerRascunhoF24(chave) {
  const mem = _rascMem.has(chave) ? _rascMem.get(chave) : null;
  // Lê depois das gravações já pedidas: o apagar de um rascunho não perde para a leitura de logo depois (Recomeçar).
  try { await _rascCadeia; } catch (e) {}
  const db = await baseRascunhos();
  if (!db) return mem;
  return new Promise(resolve => {
    try {
      const q = db.transaction(RASC_LOJA, 'readonly').objectStore(RASC_LOJA).get(chave);
      q.onsuccess = () => resolve(q.result == null ? mem : q.result);
      q.onerror = () => resolve(mem);
    } catch (e) { resolve(mem); }
  });
}
// As gravações vão em fila: o apagar nunca chega antes do guardar que veio antes dele.
function gravarRascunhoF24(chave, valor) {
  if (valor == null) _rascMem.delete(chave); else _rascMem.set(chave, valor);
  const passo = () => baseRascunhos().then(db => db && new Promise(resolve => {
    try {
      const tx = db.transaction(RASC_LOJA, 'readwrite'), loja = tx.objectStore(RASC_LOJA);
      if (valor == null) loja.delete(chave); else loja.put(valor, chave);
      tx.oncomplete = () => resolve(true); tx.onerror = () => resolve(false); tx.onabort = () => resolve(false);
    } catch (e) { resolve(false); }
  }));
  _rascCadeia = _rascCadeia.then(passo, passo);
  return _rascCadeia;
}
/* Liga o rascunho a um <form> já na tela. Devolve { limpar(), sujo(),
   descartar() }: limpar para quem grava com sucesso; sujo diz se há algo
   digitado diferente do que o diálogo abriu; descartar volta o formulário
   ao que abriu e apaga o rascunho (o botão "Descartar" do aviso azul).
   `opt.aoRecuperar()`: roda quando algo voltou. */
function ligarRascunhoForm(form, tela, osId, opt = {}) {
  const nada = { limpar() {}, sujo: () => false, descartar() {} };
  if (!form || !osId || typeof form.querySelectorAll !== 'function') return nada;
  const chave = chaveRascunhoF24(tela, osId);
  const campos = () => Array.from(form.querySelectorAll('input[name], textarea[name], select[name]'))
    .filter(el => !['hidden', 'file', 'password', 'submit', 'button'].includes(String(el.type || '').toLowerCase()));
  const iniciais = new Map(campos().map(el => [el.name, String(el.value ?? '')]));
  const tocados = new Set();
  let timer = null, vivo = true, aviso = null;
  const sujo = () => campos().some(el => String(el.value ?? '') !== (iniciais.has(el.name) ? iniciais.get(el.name) : ''));
  const descartar = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    for (const el of campos()) if (iniciais.has(el.name)) el.value = iniciais.get(el.name);
    tocados.clear();
    gravarRascunhoF24(chave, null);
    if (aviso && typeof aviso.remove === 'function') aviso.remove();
    aviso = null;
    const primeiro = campos()[0];
    if (primeiro && typeof primeiro.focus === 'function') try { primeiro.focus(); } catch {}
  };
  const guardar = () => {
    timer = null;
    if (!vivo) return;
    const valores = {};
    for (const el of campos()) valores[el.name] = String(el.value ?? '');
    const mudou = Object.keys(valores).some(k => valores[k] !== (iniciais.has(k) ? iniciais.get(k) : ''));
    gravarRascunhoF24(chave, mudou ? { em: nowISO(), valores } : null);
  };
  const aoMudar = ev => {
    if (ev && ev.target && ev.target.name) tocados.add(ev.target.name);
    if (timer) clearTimeout(timer);
    timer = setTimeout(guardar, 400);
  };
  if (typeof form.addEventListener === 'function') { form.addEventListener('input', aoMudar); form.addEventListener('change', aoMudar); }
  lerRascunhoF24(chave).then(r => {
    if (!vivo || !r || typeof r !== 'object' || !r.valores || typeof r.valores !== 'object') return;
    const t = Date.parse(String(r.em || ''));
    if (!Number.isFinite(t) || Date.now() - t > RASC_VALIDADE_MS) { gravarRascunhoF24(chave, null); return; }
    let voltou = 0;
    for (const el of campos()) {
      if (tocados.has(el.name) || !Object.prototype.hasOwnProperty.call(r.valores, el.name)) continue;
      const v = String(r.valores[el.name] ?? '');
      if (v === String(el.value ?? '')) continue;
      if (String(el.tagName).toUpperCase() === 'SELECT' && !Array.from(el.options || []).some(o => o.value === v)) continue;
      el.value = v; voltou++;
    }
    if (!voltou) return;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof form.insertBefore === 'function') {
      aviso = document.createElement('p');
      aviso.className = 'rasc-aviso'; aviso.setAttribute('role', 'status');
      const txt = document.createElement('span');
      txt.textContent = 'Voltou o que você tinha digitado aqui e não chegou a gravar.';
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn-ghost btn-sm rasc-descartar'; b.textContent = 'Descartar';
      b.onclick = descartar;
      if (typeof aviso.append === 'function') aviso.append(txt, ' ', b); else aviso.textContent = txt.textContent;
      form.insertBefore(aviso, form.firstChild);
    }
    if (typeof opt.aoRecuperar === 'function') opt.aoRecuperar();
  });
  return { limpar() { vivo = false; if (timer) { clearTimeout(timer); timer = null; } gravarRascunhoF24(chave, null); }, sujo, descartar };
}
/* O RASCUNHO DE UMA TELA INTEIRA (itens 22 e 34 da fila de 11/10/2026): a
   conferência por entrega, o Lançar entrega avulso, a Agenda, a divisão da
   ficha, o Conferir da Performance e a nova versão da regra. A mesma base dos
   rascunhos dos diálogos (no aparelho, pela conta, 7 dias, apagada ao sair),
   mas o que se guarda é o ESTADO da tela, não só os campos com nome: os itens
   marcados, as quantidades e a montagem da equipe (ALOCUI.retrato). Nunca R$:
   quem chama monta o `ler` sem valor nenhum. Volta ao reabrir a mesma tela da
   mesma O.S., com o aviso e o Descartar (`aoRecuperar`), só se ninguém mexeu
   antes de ele chegar; some quando a tela grava (`limpar`). `assinatura`: o
   que precisa ser igual para o rascunho valer (outra entrega, outro dia); a
   montagem da equipe também confere a dela (aplicarRetrato).
   opt: {ler(), aplicar(estado, {descartar}) -> false se não voltou,
   assinatura(), aoRecuperar({em, descartar}), aoDescartar()}. */
function ligarRascunhoEstado(tela, id, opt = {}) {
  const nada = { mudou() {}, limpar() {}, apagar() {}, sujo: () => false, descartar() {}, recuperado: () => false, chave: '' };
  if (!tela || !id || typeof opt.ler !== 'function' || typeof opt.aplicar !== 'function') return nada;
  const chave = chaveRascunhoF24(tela, String(id));
  const assinatura = typeof opt.assinatura === 'function' ? String(opt.assinatura() ?? '') : '';
  const txtInicial = JSON.stringify(opt.ler() ?? null);
  let timer = null, vivo = true, tocou = false, voltou = false;
  const guardar = () => {
    timer = null;
    if (!vivo) return;
    const atual = opt.ler() ?? null;
    gravarRascunhoF24(chave, JSON.stringify(atual) === txtInicial ? null : { em: nowISO(), assinatura, estado: atual });
  };
  const mudou = () => { if (!vivo) return; tocou = true; if (timer) clearTimeout(timer); timer = setTimeout(guardar, 400); };
  const descartar = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    try { opt.aplicar(JSON.parse(txtInicial), { descartar: true }); } catch (e) {}
    voltou = false;
    gravarRascunhoF24(chave, null);
    if (typeof opt.aoDescartar === 'function') opt.aoDescartar();
  };
  // `naoRecuperar`: a tela já repôs o que estava na memória desta aba (a Agenda repintada).
  (opt.naoRecuperar ? Promise.resolve(null) : lerRascunhoF24(chave)).then(r => {
    if (!vivo || tocou || !r || typeof r !== 'object' || !Object.prototype.hasOwnProperty.call(r, 'estado')) return;
    const t = Date.parse(String(r.em || ''));
    if (!Number.isFinite(t) || Date.now() - t > RASC_VALIDADE_MS) { gravarRascunhoF24(chave, null); return; }
    // Outra entrega, outro dia, outra versão: o rascunho não é desta tela.
    if (String(r.assinatura ?? '') !== assinatura) return;
    if (JSON.stringify(r.estado) === txtInicial) return;
    let ok = false;
    try { ok = opt.aplicar(r.estado, { descartar: false }) !== false; } catch (e) { ok = false; }
    if (!ok) return;
    voltou = true;
    if (typeof opt.aoRecuperar === 'function') opt.aoRecuperar({ em: t, descartar });
  });
  // `apagar`: a pessoa desistiu (fechou o formulário de propósito); o que ela mexer depois volta a ser guardado.
  return { mudou, limpar() { vivo = false; voltou = false; if (timer) { clearTimeout(timer); timer = null; } gravarRascunhoF24(chave, null); },
    apagar() { voltou = false; tocou = true; if (timer) { clearTimeout(timer); timer = null; } gravarRascunhoF24(chave, null); },
    sujo: () => JSON.stringify(opt.ler() ?? null) !== txtInicial, descartar, recuperado: () => voltou, chave };
}
// O aviso azul do rascunho que voltou, antes de `antes` (no mesmo pai). Devolve o elemento.
function avisoRascunhoEl(antes, texto, descartar) {
  if (!antes || !antes.parentNode || typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const aviso = document.createElement('p');
  aviso.className = 'rasc-aviso'; aviso.setAttribute('role', 'status');
  const txt = document.createElement('span');
  txt.textContent = texto;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn-ghost btn-sm rasc-descartar'; b.textContent = 'Descartar';
  b.onclick = () => { if (typeof aviso.remove === 'function') aviso.remove(); descartar(); };
  if (typeof aviso.append === 'function') aviso.append(txt, ' ', b); else aviso.textContent = texto;
  antes.parentNode.insertBefore(aviso, antes);
  return aviso;
}
/* Os campos de um formulário para o rascunho: o valor de cada campo com
   nome e, nas caixas de marcar e nas opções, se está marcada (pelo nome e
   pelo valor). Nada de senha nem arquivo. */
function camposDoForm(form) {
  const out = {};
  if (!form || typeof form.querySelectorAll !== 'function') return out;
  for (const el of Array.from(form.querySelectorAll('input[name], textarea[name], select[name]'))) {
    const tipo = String(el.type || '').toLowerCase();
    if (['hidden', 'file', 'password', 'submit', 'button'].includes(tipo)) continue;
    if (tipo === 'checkbox' || tipo === 'radio') out[el.name + '=' + el.value] = el.checked ? '1' : '';
    else out[el.name] = String(el.value ?? '');
  }
  return out;
}
function aplicarCamposDoForm(form, valores) {
  if (!form || typeof form.querySelectorAll !== 'function' || !valores || typeof valores !== 'object') return 0;
  let n = 0;
  for (const el of Array.from(form.querySelectorAll('input[name], textarea[name], select[name]'))) {
    const tipo = String(el.type || '').toLowerCase();
    if (['hidden', 'file', 'password', 'submit', 'button'].includes(tipo)) continue;
    const k = tipo === 'checkbox' || tipo === 'radio' ? el.name + '=' + el.value : el.name;
    if (!Object.prototype.hasOwnProperty.call(valores, k)) continue;
    if (tipo === 'checkbox' || tipo === 'radio') { const v = valores[k] === '1'; if (el.checked !== v) { el.checked = v; n++; } continue; }
    const v = String(valores[k] ?? '');
    if (String(el.tagName).toUpperCase() === 'SELECT' && !Array.from(el.options || []).some(o => o.value === v)) continue;
    if (String(el.value ?? '') !== v) { el.value = v; n++; }
  }
  return n;
}

/* ══════════════════════════════════════════════════════════════════════════
   BOOT
   ══════════════════════════════════════════════════════════════════════════ */
/* ENTRADA COM GOOGLE. O crachá que o servidor devolve é o mesmo da senha
   (equipe-auth não muda). Quem já tem sessão útil entra como antes. Crachá
   que já está na chave, mesmo vencido, não é apagado nem trocado em silêncio:
   a fila deste aparelho pode ser de quem estava aqui. A pessoa escolhe Google
   ou senha, e aí a chave é substituída como no login de sempre. Crachá de
   toque no nome também fica: o espelho não vira gestão sozinho. */
const ESPERA_GOOGLE_MS = 8000;
const AVISO_GOOGLE_ABRIR = 'Não consegui abrir o Google neste navegador. Entre com usuário e senha.';
const AVISO_GOOGLE_BOTAO = 'Não consegui carregar o botão do Google. Entre com usuário e senha.';
const MOTIVOS_ABRIR_SENHA = { pendente: 1, nao_vinculada: 1, desativada: 1, revogada: 1, sem_config: 1 };

function mostrarEntrando(sim) {
  const box = $('#login-entrando');
  const portas = $('#login-portas');
  if (box) {
    if (sim) box.classList.remove('hidden'); else box.classList.add('hidden');
    box.setAttribute('aria-busy', sim ? 'true' : 'false');
  }
  if (portas) { if (sim) portas.classList.add('hidden'); else portas.classList.remove('hidden'); }
}

function pintarLogoLogin() {
  const logoEl = $('#login-logo');
  if (logoEl && typeof LOGO_IMPRESILK !== 'undefined') logoEl.src = LOGO_IMPRESILK;
}

function mostrarAvisoGoogle(texto) {
  const el = $('#login-google-aviso');
  if (!el || !texto) return;
  el.textContent = texto;
  el.classList.remove('hidden');
}

function falhaBotaoGoogle(texto) {
  mostrarAvisoGoogle(texto);
  definirSenhaAberta(true);
  const rot = $('#login-google-rotulo');
  if (rot) rot.classList.add('hidden');
}

function scriptGoogle() {
  const pronto = () => window.google && window.google.accounts && window.google.accounts.id;
  if (pronto()) return Promise.resolve(window.google.accounts.id);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('script')), 8000);
    const ok = () => {
      clearTimeout(timer);
      if (pronto()) resolve(window.google.accounts.id);
      else reject(new Error('sem google'));
    };
    const ruim = () => { clearTimeout(timer); reject(new Error('script')); };
    const ja = document.querySelector('script[src^="https://accounts.google.com/gsi/client"]');
    if (ja) {
      ja.addEventListener('load', ok);
      ja.addEventListener('error', ruim);
      if (pronto()) ok();
      return;
    }
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client?hl=pt-BR';
    tag.async = true;
    tag.onload = ok;
    tag.onerror = ruim;
    document.head.appendChild(tag);
  });
}

function montarBotaoGoogle() {
  const caixa = $('#login-google-botao');
  if (!caixa || typeof EntradaGoogle === 'undefined' || caixa.dataset.pronto === '1') return;
  EntradaGoogle.clientId().then(id => {
    if (!id) { falhaBotaoGoogle(AVISO_GOOGLE_ABRIR); return null; }
    return scriptGoogle().then(gis => {
      if (caixa.dataset.pronto === '1') return;
      const desenhar = () => {
        if (caixa.dataset.pronto === '1') return;
        try {
          caixa.dataset.pronto = '1';
          gis.initialize({
            client_id: id,
            callback: resp => { if (resp && resp.credential) entrarPeloBotaoGoogle(resp.credential); },
            ux_mode: 'popup',
            auto_select: false,
            cancel_on_tap_outside: true,
          });
          if (caixa.replaceChildren) caixa.replaceChildren();
          else caixa.innerHTML = '';
          const livre = caixa.getBoundingClientRect ? caixa.getBoundingClientRect().width : 0;
          const largura = Math.max(200, Math.min(280, Math.floor(livre || 240)));
          gis.renderButton(caixa, {
            type: 'standard', theme: 'outline', size: 'large', text: 'signin_with',
            shape: 'rectangular', width: largura, locale: 'pt-BR', logo_alignment: 'left',
          });
        } catch {
          caixa.dataset.pronto = '';
          falhaBotaoGoogle(AVISO_GOOGLE_BOTAO);
        }
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(desenhar);
      else desenhar();
    });
  }).catch(() => falhaBotaoGoogle(AVISO_GOOGLE_BOTAO));
}

let _googleEntrando = false;
function entrarPeloBotaoGoogle(credential) {
  if (_googleEntrando || STATE.user || typeof EntradaGoogle === 'undefined') return;
  _googleEntrando = true;
  mostrarAvisoGoogle('Entrando…');
  EntradaGoogle.comCredencial('pcp', 'impresilk_inst_cracha', credential).then(r => {
    _googleEntrando = false;
    if (r && r.token) {
      const aviso = $('#login-google-aviso');
      if (aviso) aviso.classList.add('hidden');
      try { localStorage.removeItem(K_CRACHA_TOQUE); } catch {}
      initLogin();
      if (!STATE.user) aplicarQuedaGoogle(r);
      return;
    }
    aplicarQuedaGoogle(r || { motivo: 'recusado', erro: 'Não consegui entrar com o Google.' });
  }).catch(() => {
    _googleEntrando = false;
    aplicarQuedaGoogle({ motivo: 'rede', erro: 'Não consegui falar com o servidor. Entre com usuário e senha.' });
  });
}

function aplicarQuedaGoogle(r) {
  if (typeof crachaEhToque === 'function' && crachaEhToque()) definirSenhaAberta(true);
  if (!r) { montarBotaoGoogle(); return; }
  if (r.motivo === 'sem-client-id' || r.motivo === 'script') {
    falhaBotaoGoogle(r.motivo === 'sem-client-id' ? AVISO_GOOGLE_ABRIR : AVISO_GOOGLE_BOTAO);
    return;
  }
  if (r.erro && (MOTIVOS_ABRIR_SENHA[r.motivo] || r.motivo === 'rede')) {
    mostrarAvisoGoogle(r.erro);
    definirSenhaAberta(true);
  }
  montarBotaoGoogle();
}

function googleSemAuto() {
  try { return localStorage.getItem('impresilk_google_sem_auto') === '1'; } catch { return false; }
}

function iniciarEntrada() {
  pintarLogoLogin();
  if (typeof AUTH !== 'undefined' && AUTH.temCracha()) {
    mostrarEntrando(false);
    initLogin();
    if (!STATE.user) {
      if (typeof crachaEhToque === 'function' && crachaEhToque()) definirSenhaAberta(true);
      montarBotaoGoogle();
    }
    return;
  }
  if (typeof EntradaGoogle === 'undefined') {
    mostrarEntrando(false);
    initLogin();
    falhaBotaoGoogle(AVISO_GOOGLE_BOTAO);
    return;
  }
  if (googleSemAuto()) {
    mostrarEntrando(false);
    initLogin();
    montarBotaoGoogle();
    return;
  }
  mostrarEntrando(true);
  let terminou = false;
  const seguir = r => {
    if (terminou) return;
    terminou = true;
    clearTimeout(teto);
    mostrarEntrando(false);
    initLogin();
    if (STATE.user) return;
    aplicarQuedaGoogle(r);
  };
  const teto = setTimeout(() => {
    if (terminou) return;
    try { EntradaGoogle.cancelar(); } catch {}
    setTimeout(() => seguir({ motivo: 'cancelado' }), 400);
  }, ESPERA_GOOGLE_MS);
  EntradaGoogle.entrarSistema('pcp', 'impresilk_inst_cracha').then(seguir, () => seguir({ motivo: 'script' }));
}

document.addEventListener('DOMContentLoaded', iniciarEntrada);

// Metadados consistentes também nas janelas de ficha, serviços e produtividade.
function prepararPDFJanela(w,meta) {
  if(typeof RELATORIOS_PCP==='undefined')return;
  RELATORIOS_PCP.prepararJanela(w,{consulta:STORE.getLastSync?.()||'Cópia local sem sincronização confirmada',versao:typeof APP_VERSAO!=='undefined'?APP_VERSAO:'prévia',...meta});
}
function pdfRecortePCP() {
  const origem=document.querySelector('#panel-pcp .cards-grid');
  if(!origem)return;
  const nome=STATE.pcpVista==='voltas'?'Volta do carro':STATE.pcpVista==='parado'?'Parado · Cliente':'PCP';
  const hoje=OPERACAO.dia(new Date()),volta=STATE.pcpVista==='voltas'?voltaEstado():null;
  const periodo=volta?{de:OPERACAO.somarDias(hoje,1-volta.dias),ate:hoje}:{};
  imprimirAnalisePCP(nome,origem,periodo,'Cópia local; vista '+nome+'; busca: '+(STATE.filtroBusca||'todas')+'; tipo: '+STATE.pcpTipo+'; situação: '+(volta?volta.filtro:STATE.pcpStatus)+'; somente cards e voltas exibidos, incluindo pendências, autoria e datas registradas.');
}
function mostrarDiagnosticoItens() {
  if(!podeVerValores())return;
  const r=DIAGNOSTICO_ITENS.medir(STORE.getAllOS()),el=document.createElement('section');
  el.innerHTML='<h2>Identidade dos itens</h2><p>'+r.itens+' itens; '+r.semUID+' sem UID; '+r.ambiguos+' ambíguos. Ausência de UID não comprova perda de entrega. Mescla automática permanece desligada.</p><table><thead><tr><th>O.S.</th><th>Itens</th><th>Sem UID</th><th>Ambíguos</th><th>Alternativa válida</th><th>UID repetido</th><th>Posição ausente/repetida</th><th>Referência órfã</th></tr></thead><tbody>'+r.linhas.map(l=>'<tr>'+[l.numero,l.itens,l.semUID,l.ambiguos,l.alternativasValidas,l.uidDuplicado.join(', ')||'—',l.posicaoAusente+' / '+l.posicaoDuplicada.join(', '),l.referenciasOrfas].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><p>Candidatos ERP por O.S.: '+esc(JSON.stringify(r.linhas.map(l=>({os:l.numero,candidatos:l.candidatosERP}))))+'</p>';
  imprimirAnalisePCP('Diagnóstico de identidade',el,{},r.fonte);
}
/* A FAIXA DA FILA (linha Baixa da auditoria de 11/10/2026, "faixa de
   sincronização em UTC e piscando"): a hora da pendência mais antiga sai no
   horário de São Paulo (antes, o carimbo cru em UTC), e a chamada sem status
   (a conferência da importação, de tempos em tempos) usa o último status do
   envio: antes ela trocava "edição recusada" ou "entre novamente" pela fila
   comum, e a faixa piscava entre os dois. */
let _statusFilaPCP;
const horaFilaSP = iso => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? new Date(t).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', timeZone:'America/Sao_Paulo'}) : ''; };
function vigiarFilaPCP(status) {
  if (status !== undefined) _statusFilaPCP = status; else status = _statusFilaPCP;
  if(typeof ALERTAS_SYNC==='undefined')return;
  const av=ALERTAS_SYNC.fila(STORE.getQueue(),{online:navigator.onLine,sessao:!!STATE.user&&status!=='sem-sessao'&&(typeof AUTH==='undefined'||AUTH.temCracha()),recusada:status==='recusa'});
  const r=ALERTAS_SYNC.registrar(localStorage,'fila',av);
  let box=document.getElementById('alerta-fila');
  if(!av){box?.remove();return;}
  if(!box){box=document.createElement('div');box.id='alerta-fila';box.className='alerta-importacao';document.querySelector('main')?.prepend(box);}
  if(r.notificar)box.setAttribute('role','alert');else box.removeAttribute('role');
  box.textContent='Sincronização: '+({'sem-sessao':'entre novamente para enviar','offline':'aparelho sem conexão','recusa':'há edição recusada; confira o motivo exibido','fila-sem-data':'fila legada sem data confiável; conferir envio','fila-antiga':'há alterações aguardando há pelo menos 30 minutos'}[av.tipo])+'. '+av.quantidade+' pendência(s). Mais antiga: '+(horaFilaSP(av.desde)||'não registrada');
}

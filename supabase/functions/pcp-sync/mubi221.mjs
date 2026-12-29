// Leitura privada de uma O.S. A carteira comercial expande os kits por produto.
// O PCP usa os pais, uma vez cada, com os mesmos códigos da importação.
import { carimbarUidsERP } from '../_shared/pcp-integridade.mjs';

const BASE = 'https://api.mubisys.com/api';
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
const presente = v => v != null && v !== '';
const texto = v => typeof v === 'string' ? v.trim() : '';
const falha = v => !objeto(v) || v.error || v.erro || v.ok === false || v.success === false || v.partial || v.parcial;
const identificador = v => (typeof v === 'string' || Number.isSafeInteger(v)) && /^[1-9]\d{0,19}$/.test(String(v)) ? String(v) : '';
const semAcento = v => texto(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

class ErroConsulta extends Error {
  constructor(mensagem, status = 503) {
    super(mensagem);
    this.status = status;
  }
}
function validar(condicao) {
  if (!condicao) throw new ErroConsulta('O Mubi não confirmou uma única ficha completa para esta O.S.', 409);
}
function unico(d) {
  if (!Array.isArray(d)) {
    validar(!falha(d));
    if (presente(d.sequencial_ordem) || presente(d.numero) || presente(d.numeroOS)) {
      validar(!d.results && !objeto(d.data) && !Array.isArray(d.data));
      return d;
    }
    const chaves = ['data','results','items'].filter(k => Object.hasOwn(d,k));
    validar(chaves.length === 1);
    for (const p of [d,d.pagination,d.meta].filter(objeto)) {
      validar(!p.has_more && !p.next_page_url &&
        ['total','total_pages','current_page','last_page'].every(k => !presente(p[k]) || String(p[k]) === '1'));
    }
    d = d[chaves[0]];
  }
  if (Array.isArray(d)) {
    validar(d.length === 1);
    d = d[0];
  }
  validar(!falha(d));
  return d;
}
function dataISO(valor) {
  if (!presente(valor)) return '';
  const v = texto(valor).replace(/^(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1');
  const dia = v.slice(0,10);
  validar(/^\d{4}-\d{2}-\d{2}(?:[ T]|$)/.test(v) && Number.isFinite(Date.parse(dia)) &&
    new Date(dia).toISOString().slice(0,10) === dia);
  return dia;
}
function numeroERP(v) {
  validar((typeof v === 'string' || typeof v === 'number') && /^\d{1,16}(?:[.,]\d{1,15})?$/.test(String(v)));
  const n = Number(String(v).replace(',','.'));
  validar(Number.isFinite(n) && n <= Number.MAX_SAFE_INTEGER);
  return n;
}
function componente(i) {
  validar(objeto(i));
  const quantidade = numeroERP(i.quantidade ?? i.qtde ?? i.qtd);
  validar(quantidade > 0);
  return { produto: texto(i.item) || texto(i.produto), modelo: texto(i.modelo), quantidade };
}
function mapearLinha(i,indice) {
  const linha = componente(i);
  const id = identificador(i.id);
  // O Mubi usa id zero na linha virtual que reúne os componentes.
  // A identidade da O.S. e as linhas avulsas continuam exigindo IDs válidos.
  validar(!presente(i.id) || id || ((i.id===0||i.id==='0') && Array.isArray(i.itens_agrupados) && i.itens_agrupados.length));
  const item = String(i.posicao || (indice+1));
  validar(/^\d{1,20}$/.test(item));
  const descricao = i.descricao || i.item || i.produto || i.nome || 'Item';
  validar(typeof descricao === 'string');
  const larg = i.largura || i.pcp_largura, alt = i.altura || i.pcp_altura;
  const medidas = i.medidas || i.medida || i.dimensoes || (larg && alt ? larg+'x'+alt : '');
  validar(!presente(i.itens_agrupados) || Array.isArray(i.itens_agrupados));
  const partes = i.itens_agrupados || [];
  validar(partes.length <= 1000);
  const agrupado = partes.length > 0 || !!texto(i.uniao_item) || i.uniao_item === true;
  const unit = i.valor_unitario ?? i.valorUnitario;
  const subtotal = i.sub_total ?? i.subtotal ?? i.valor_final;
  return { id, item, ...linha, descricao, medidas: String(medidas),
    valorUnit: presente(unit) ? numeroERP(unit) : null, valorTotal: presente(subtotal) ? numeroERP(subtotal) : null,
    agrupado, ...(partes.length ? { componentes: partes.map(componente) } : {}) };
}

export function projetar(o,numero) {
  const ns = [o.sequencial_ordem,o.numero,o.numeroOS].filter(presente);
  const id = identificador(o.id);
  validar(id && ns.length && ns.every(n => identificador(n) === numero));
  const nomes = [typeof o.empresa === 'string' ? o.empresa : o.empresa?.nome, o.empresaNome, o.empresa_nome].filter(presente);
  const empresaNome = texto(nomes[0]);
  validar(empresaNome && nomes.every(n => texto(n) === empresaNome));
  const estados = [o.status,o.situacao,o.status_os].filter(presente);
  if (!estados.length || !estados.every(e => /^(EM )?PRODUCAO$/.test(semAcento(e))) ||
      [o.cancelado,o.cancelada].some(v => presente(v) && v !== false) ||
      [o.data_cancelamento,o.data_entregue,o.dataCancelamento,o.dataEntregue].some(presente) || texto(o.motivo_cancelamento))
    throw new ErroConsulta('O Mubi não confirmou a O.S. em produção ativa. Confira a situação antes de prosseguir.',409);
  const cliente = typeof o.cliente === 'string' ? o.cliente : o.cliente?.nome || o.cliente?.razaoSocial;
  const vendedor = texto(o.vendedor) || texto(o.atendente);
  const data = dataISO(o.data_cadastro);
  const tipo = texto(o.tipo);
  validar(texto(cliente) && vendedor && data && tipo);
  const bruto = numeroERP(o.valor_total);
  const desconto = presente(o.valor_desconto) ? numeroERP(o.valor_desconto) : 0;
  const centavos = Math.round((bruto-desconto)*100);
  validar(centavos >= 0 && Number.isSafeInteger(centavos));
  validar(Array.isArray(o.itens) && o.itens.length > 0 && o.itens.length <= 1000);
  const raiz = carimbarUidsERP(numero,o.itens.map(mapearLinha));
  const ids = raiz.map(i=>i.id).filter(Boolean);
  validar(new Set(ids).size === ids.length);
  return {id, numero, empresaNome, tipo, cancelada:false, statusERP:'PRODUCAO', cliente, vendedor, data,
    valor:centavos/100, previsaoEntrega:dataISO(o.data_entrega),
    tipoEntrega:/retir/i.test(texto(o.logistica))?'interno':'externo',
    itens:raiz.map(({item,...linha})=>({...linha,posicao:item}))};
}

// O GET nunca importa, baixa, altera saldo ou envia as credenciais ao navegador.
export async function buscarMubi221(sb,numero) {
  numero = identificador(numero);
  validar(numero);
  try {
    const r = await sb.from('pcp_meta').select('valor').eq('chave','mubisys').maybeSingle();
    if (!r || r.error) throw new ErroConsulta('Não foi possível consultar a configuração do Mubi.');
    const cfg = r.data?.valor ?? {};
    const ambiente = k => globalThis.Deno?.env?.get(k);
    const base = texto(cfg.base || ambiente('MUBI_BASE_URL') || BASE).replace(/\/+$/,'');
    const chave = texto(cfg.publicKey || ambiente('MUBI_PUBLIC_KEY'));
    const token = texto(cfg.accessToken || ambiente('MUBI_TOKEN'));
    if (base !== BASE || !chave || !token || chave === '.' || chave === '..')
      throw new ErroConsulta('Confira a configuração da conexão com o Mubi.');
    const resposta = await fetch(BASE+'/'+encodeURIComponent(chave)+'/ordem-servico/numero/'+numero,{
      method:'GET', redirect:'error', signal:AbortSignal.timeout(8500),
      headers:{'Access-Token':token,Accept:'application/json'}
    });
    if (resposta.status === 429) throw new ErroConsulta('O Mubi atingiu o limite de consultas. Aguarde antes de tentar novamente.',429);
    if (resposta.redirected || resposta.status !== 200) throw new ErroConsulta('O Mubi não confirmou a consulta desta O.S.');
    return projetar(unico(await resposta.json()),numero);
  } catch (e) {
    if (e instanceof ErroConsulta) throw e;
    // Erros nativos do fetch podem conter a URL inteira, inclusive a chave da conta.
    throw new ErroConsulta('Não foi possível consultar o Mubi agora. Tente novamente.');
  }
}

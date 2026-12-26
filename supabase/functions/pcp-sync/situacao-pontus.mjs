// Consulta individual do servidor. Registrar o que o Mubi declarou é distinto
// de conferir a entrega física. O motor não recebe instruções de crédito.
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
const presente = v => v != null && v !== '' && v !== false && !(Array.isArray(v) && !v.length);
const inteiroOuTexto = v => typeof v === 'string' ? v.trim() :
  Number.isSafeInteger(v) && v > 0 ? String(v) : '';
const texto = v => typeof v === 'string' ? v.trim().normalize('NFC') : '';
const invalido = v => /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/u.test(v);
function instante(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)) return NaN;
  const ms = Date.parse(v);
  const iso = v.includes('.') ? v : v.slice(0, -1) + '.000Z';
  return Number.isFinite(ms) && new Date(ms).toISOString() === iso ? ms : NaN;
}

// Uma baixa anterior ao corte podia ter gerado crédito mesmo sem lançamento.
// Deve acompanhar CORTE_LANCAMENTO_MANUAL de pcp-sync, na virada de Brasília.
const corteManual = Date.parse('2026-09-15T00:00:00-03:00');
const fora = 'FORA DA CARTEIRA ABERTA';
function baixaAutomatica(os) {
  const baixa = os.baixaAutoERP;
  if (!objeto(baixa) || baixa.status !== fora || baixa.carteira !== true ||
      baixa.em !== os.finalizadaEm || presente(baixa.confirmadoPor) ||
      !/^Mubisys\b/i.test(texto(os.finalizadoPor)) ||
      presente(os.finalizadoPorId) || os.origemMubisys !== true) return false;
  if (os.erpCarteira != null && (os.erpCarteira.aberta !== false ||
      (os.erpCarteira.em != null && os.erpCarteira.em !== baixa.em))) return false;
  return instante(baixa.em) >= corteManual;
}

// As previsões de data e período da instalação vêm do ERP. Elas não provam
// execução. Qualquer marca física, inclusive uma marca em revisão, exige análise.
const camposConflitantes = [
  'apagado', 'cancelamento', 'conferenciaERP', 'conferenciasEntrega', 'conferenciasRevisoes',
  'entregaLancada', 'entregaConfirmada', 'entregueEm', 'dataEntregue', 'retiradaConfirmada',
  'retiradoEm', 'retiradoPor', 'instalacaoOK', 'instalacaoConfirmada', 'instaladoEm',
  'conferidoPor', 'confirmacao', 'confPor', 'equipe', 'liberadoPCP', 'aptoEm',
  'alocacao', 'alocacaoLog', 'vinculosEquipes', 'saidaEm', 'horaSaida', 'retornoEm',
  'horaRetorno', 'retornoConferido', 'regularizacaoSaida', 'retrabalho', 'trabalhoCancelada',
  'revisaoSolicitada', 'erpComSaldo', 'erpSaiuDaCarteiraEm', 'reabertaEm', 'osOriginalId',
  'fotosCheckinIds', 'fotosRetornoIds', 'checkinGPS', 'carroLiberado', 'carroLiberadoEm',
  'embarqueConferidoPor', 'produtosConferidosPor', 'paradoClienteEm', 'voltas', 'retornoConf',
  'chegadasConferidas', 'finalizadaPorCampo', 'erpSaldoDecisao', 'retornoRecebidoEm'
];
function conflito(os) {
  if (camposConflitantes.some(k => presente(os[k]))) return true;
  if (os.checkout != null && (!objeto(os.checkout) || Object.values(os.checkout).some(presente))) return true;
  if (os.instalacao != null && (!objeto(os.instalacao) ||
      ['confirmada','conferida','finalizadaEm','equipe','entregueEm'].some(k => presente(os.instalacao[k])))) return true;
  return os.itens != null && (!Array.isArray(os.itens) || os.itens.some(item =>
    !objeto(item) || ['entregas','entregue','retirado','instalado'].some(k => presente(item[k]))));
}

export function resolverSituacao(os, contexto) {
  if (!objeto(os) || !objeto(contexto)) return {erro:'Atualize a ficha e consulte novamente.'};
  const {consulta, motivo, autor, em, fechada} = contexto;
  if (fechada !== false) return {erro:'Período fechado ou fechamento não confirmado. Nada foi alterado.'};
  if (os.resolucaoPontus != null) return {erro:'Esta O.S. já tem uma resolução registrada.'};
  if (!baixaAutomatica(os)) return {erro:'Somente a baixa automática por saída da carteira aberta, após o corte do lançamento manual, pode ser resolvida aqui.'};
  if (conflito(os)) return {erro:'Há registros de trabalho, conferência ou divergência. Revise a O.S. com a gestão.'};
  if (!objeto(consulta) || !['cancelada','retirada','entregue'].includes(consulta.situacao))
    return {erro:'O Mubi não confirmou uma situação final para esta O.S.'};
  const numero = inteiroOuTexto(consulta.numero), erpId = inteiroOuTexto(consulta.erpId);
  if (!/^\d{1,20}$/.test(numero) || /^0+$/.test(numero) || numero !== inteiroOuTexto(os.numero) ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(erpId) || /^0+$/.test(erpId) ||
      (os.erpId != null && inteiroOuTexto(os.erpId) !== erpId))
    return {erro:'Número ou identificador do Mubi ausente ou divergente.'};
  const por = texto(autor?.por), porId = autor?.porId;
  if (!por || por.length > 150 || invalido(por) || typeof porId !== 'string' || !/^\d{6}$/.test(porId))
    return {erro:'Entre com uma conta pessoal vinculada ao RH.'};
  if (!(instante(em) >= instante(os.finalizadaEm))) return {erro:'Horário da resolução inválido.'};
  const razao = texto(motivo);
  if (razao.length < 15 || razao.length > 500 || invalido(razao) || !/\p{L}/u.test(razao))
    return {erro:'Informe um motivo de 15 a 500 caracteres.'};
  const resolucaoPontus = {situacao:consulta.situacao, numero, erpId, por, porId, em, motivo:razao, semCredito:true};
  return {registro:{...os,resolucaoPontus}};
}

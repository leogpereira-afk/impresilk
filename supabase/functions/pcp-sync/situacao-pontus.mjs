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

// A data da baixa não substitui uma data de lançamento ausente ou inválida.
export function diaLancadoPontus(o){
  const l=o?.entregaLancada, d=l?.data;
  return l?.desfazer!==true && typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d ? d : '';
}
const camposERP=['empresa','diaEntrega','canceladaEm','motivoERP','logistica','haTrabalho','quantidades','detalhe','retrabalhoERP','origemERP','divergeCliente','divergeItens','tempoInstalacao'];
export function consultaPontus(info) {
  const base={numero:info?.numero,erpId:String(info?.erpId||''),situacao:info?.situacao};
  for(const campo of camposERP)if(info?.[campo]!=null)base[campo]=info[campo];
  return base;
}
const diaBR=d=>d.split('-').reverse().join('/');
function impedimentoERP(os,consulta){
  const avisos=[];
  if(consulta.empresa && consulta.empresa!=='Impresilk')
    avisos.push('Empresa diferente da Impresilk. Confira o vínculo de origem antes de decidir.');
  if(consulta.divergeCliente)avisos.push('Cliente da ficha diferente ou ausente no Mubi. Confira o vínculo da O.S.');
  if(consulta.divergeItens)avisos.push('Os itens não puderam ser conciliados. Confira descrição, quantidade e subtotal.');
  if(os.modalidadeERP && consulta.logistica && os.modalidadeERP!==consulta.logistica)
    avisos.push('A modalidade da ficha diverge da consulta atual. Revise o destino.');
  if(consulta.retrabalhoERP||consulta.origemERP||os.retrabalhoERP||os.origemERP)
    avisos.push('Retrabalho do Mubi. Confira o retorno separadamente da ordem original, sem atribuir crédito ou desconto automático.');
  if(consulta.canceladaEm && consulta.situacao!=='cancelada')
    avisos.push('Há cancelamento anterior à entrega. Confira o histórico antes de decidir.');
  if(consulta.situacao==='entregue'&&consulta.logistica==='outra')
    avisos.push('Modalidade sem classificação. Confirme o destino antes de decidir.');
  if(consulta.diaEntrega && instante(os.finalizadaEm)>=0){
    const diaBaixa=new Date(instante(os.finalizadaEm)-10800000).toISOString().slice(0,10);
    if(consulta.diaEntrega.slice(0,7)!==diaBaixa.slice(0,7))
      avisos.push('Competência da entrega diferente da baixa de '+diaBR(diaBaixa)+'. Revise o mês do serviço.');
  }
  if(consulta.quantidades){
    const locais=Array.isArray(os.itens)?os.itens.map(i=>Number(i?.qtde)).sort((a,b)=>a-b):[];
    if(JSON.stringify(locais)!==JSON.stringify(consulta.quantidades))
      avisos.push('Quantidade de itens divergente entre a ficha e o Mubi. Confira a revisão da O.S.');
  }
  if(consulta.situacao==='cancelada' && consulta.haTrabalho)
    avisos.push('Há tempo de trabalho apontado no Mubi. Preserve o histórico e revise a produção.');
  if(consulta.diaEntrega && os.entregaLancada && diaLancadoPontus(os)!==consulta.diaEntrega){
    const local=diaLancadoPontus(os);
    avisos.push('Data do lançamento no PCP '+(local?diaBR(local):'inválida')+' e data do Mubi '+diaBR(consulta.diaEntrega)+'. Preserve a competência até esclarecer.');
  }
  if(os.entregaLancada)avisos.push('A entrega já tem lançamento no PCP. Não lançar novamente.');
  if(consulta.situacao==='retirada' && consulta.logistica && consulta.logistica!=='retirada')
    avisos.push('Situação e modalidade divergentes. Confirme o destino.');
  if(consulta.situacao==='entregue' && consulta.logistica==='instalacao')
    avisos.push('A modalidade é instalação. Confira a equipe e a entrega física antes da apuração.');
  return avisos.join(' ');
}
export function resolverSituacao(os, contexto) {
  if (!objeto(os) || !objeto(contexto)) return {erro:'Atualize a ficha e consulte novamente.'};
  const {consulta, motivo, autor, em, fechada} = contexto;
  if (fechada !== false) return {erro:'Período fechado ou fechamento não confirmado. Nada foi alterado. '+impedimentoERP(os,consulta||{})};
  if (os.resolucaoPontus != null) return {erro:'Esta O.S. já tem uma resolução registrada.'};
  if (!baixaAutomatica(os)) return {erro:'Somente a baixa automática por saída da carteira aberta, após o corte do lançamento manual, pode ser resolvida aqui.'};
  const bloqueio=impedimentoERP(os,consulta||{});
  if (bloqueio)return {erro:bloqueio};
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
  // Conserva a origem e a data do ato. O texto livre do ERP fica apenas na prévia.
  for(const k of ['empresa','diaEntrega','canceladaEm','logistica','haTrabalho'])
    if(consulta[k]!=null)resolucaoPontus[k]=consulta[k];
  return {registro:{...os,resolucaoPontus}};
}

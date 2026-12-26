'use strict';
// Todos os dados são fictícios. Nenhuma chamada à rede ou a banco.
const test = require('node:test');
const A = require('node:assert/strict');
const {resolverSituacao} = require('../supabase/functions/pcp-sync/situacao-pontus.mjs');
const baixaEm = '2026-10-08T12:00:00.000Z';
function baixa(em = baixaEm) {
  return {
    finalizadaEm:em, finalizadoPor:'Mubisys · saiu da carteira aberta',
    baixaAutoERP:{em, status:'FORA DA CARTEIRA ABERTA', carteira:true},
    erpCarteira:{aberta:false, em}
  };
}
function ficha() {
  return {
    id:'teste-a', numero:'900000001', rev:7, tipo:'externo', origemMubisys:true,
    ...baixa(), arquivadaEm:baixaEm, finalizadoPorId:'', equipe:[], statusERP:'PRODUCAO',
    cliente:'Exemplo fictício', valorTotal:123, itens:[{uid:'teste-i',qtde:2,entregas:[]}],
    instalacao:{data:'2026-10-10',periodo:'Manhã',duracaoDias:1},
    conferidoPor:'', confirmacao:'', instalacaoOK:false, fotosRetornoIds:[],
    checkout:{situacao:'',hora:'',por:'',obs:'',confirmado:false}, conferenciasEntrega:[]
  };
}
function decisao(situacao = 'cancelada') {
  return {
    consulta:{numero:'900000001', erpId:'erp-teste-a', situacao},
    motivo:'Consulta individual da ordem no ERP.',
    autor:{por:'Pessoa de teste',porId:'000001'},
    em:'2026-10-12T16:55:15.123Z', fechada:false
  };
}
function bloqueia(campos={}, pedido={}) {
  const os={...ficha(),...campos}, contexto={...decisao(),...pedido};
  const antes=structuredClone([os,contexto]), resultado=resolverSituacao(os,contexto);
  A.ok(resultado.erro, 'A resolução precisava ser bloqueada '+JSON.stringify([campos,pedido]));
  A.equal(resultado.registro,undefined);
  A.deepEqual([os,contexto],antes);
}

for (const situacao of ['cancelada','retirada','entregue']) {
  test('Pontus · '+situacao+' no ERP registra só a constatação, sem entrega física, comissão ou lançamento',()=>{
    const os=ficha(),antes=structuredClone(os),ctx=decisao(situacao);
    Object.assign(ctx.consulta,{semCredito:false,valor:999,equipe:['outro'],motivo:'forjado',por:'Outro'});
    const {registro,erro}=resolverSituacao(os,ctx);
    A.equal(erro,undefined);
    A.notEqual(registro,os);
    A.deepEqual(os,antes);
    A.deepEqual(registro,{...antes,resolucaoPontus:{
      situacao, numero:os.numero, erpId:'erp-teste-a', por:'Pessoa de teste', porId:'000001',
      em:ctx.em,motivo:ctx.motivo,semCredito:true
    }});
    A.equal(registro.entregaLancada,undefined);
    A.equal(registro.cancelamento,undefined);
    A.equal(registro.conferenciaERP,undefined);
    bloqueia(registro,ctx);
    bloqueia(registro,decisao(situacao==='cancelada'?'retirada':'cancelada'));
  });
}

test('Pontus · consulta aberta, ambígua, incompleta ou de outra ordem nunca encerra pendência',()=>{
  const {consulta}=decisao();
  for (const situacao of ['aberta','inconclusiva','cancelado',null,'',{},'pendente'])
    bloqueia({}, {consulta:{...consulta,situacao}});
  for (const c of [null,[],{},undefined,{...consulta,numero:'900000002'},{...consulta,numero:''},
    {...consulta,erpId:''},{...consulta,erpId:0},{...consulta,erpId:{}},{...consulta,numero:['900000001']}])
    bloqueia({}, {consulta:c});
  bloqueia({erpId:'outra-identidade'});
  bloqueia({numero:[]});
  A.ok(resolverSituacao({...ficha(),erpId:'erp-teste-a'},decisao()).registro);
});

test('Pontus · exige a própria baixa automática vigente, sem inferir pelo texto ou pela ausência na carteira',()=>{
  const b=ficha().baixaAutoERP;
  for (const extra of [{origemMubisys:false},{apagado:true},{finalizadaEm:''},{finalizadoPor:'Gestão'},
    {finalizadoPorId:'000001'},{erpCarteira:{aberta:true,em:baixaEm}},{erpCarteira:{aberta:false,em:'divergente'}},
    {erpSaiuDaCarteiraEm:baixaEm},{erpComSaldo:{}},{reabertaEm:baixaEm},{baixaAutoERP:null},
    {baixaAutoERP:{...b,carteira:false,confirmadoPor:'Gestão'}},{baixaAutoERP:{...b,status:'ENTREGUE'}},
    {baixaAutoERP:{...b,em:'2026-10-08T11:59:59.000Z'}}]) bloqueia(extra);
  for (const x of [null,[],undefined]) {
    A.ok(resolverSituacao(x,decisao()).erro);
    A.ok(resolverSituacao(ficha(),x).erro);
  }
});

test('Pontus · recusa fechamento incerto ou vigente e baixa que podia contar sem lançamento',()=>{
  for (const fechada of [true,'false',null,undefined,0]) bloqueia({}, {fechada});
  bloqueia(baixa('2026-09-15T02:59:59.999Z'));
  A.ok(resolverSituacao({...ficha(), ...baixa('2026-09-15T03:00:00.000Z')},decisao()).registro);
  const fonte=require('node:fs').readFileSync(require.resolve('../supabase/functions/pcp-sync/index.ts'),'utf8');
  A.match(fonte,/const CORTE_LANCAMENTO_MANUAL\s*=\s*['"]2026-09-15['"]/);
});

test('Pontus · recusa lançamentos, conferências, cancelamentos, vínculos e revisões em conflito',()=>{
  for (const extra of [
    {entregaLancada:{data:'2026-10-08'}},{entregaLancada:{desfazer:true}},
    {conferenciaERP:{classificacao:'retirada'}},{conferenciaERP:{classificacao:'divergencia'}},
    {conferenciasEntrega:[{id:'confere'}]},{conferenciasEntrega:{}},{conferenciasRevisoes:[{}]},
    {cancelamento:{ativo:true,motivo:'Duplicação'}},{cancelamento:{ativo:false}},
    {alocacao:{grupos:[]}},{osOriginalId:'outra'},{vinculosEquipes:[{}]},{trabalhoCancelada:[{}]},
    {equipe:['Pessoa de teste']},{revisaoSolicitada:[{}]},{saidaEm:baixaEm},{horaRetorno:'12:00'},
    {carroLiberado:true},{aptoEm:baixaEm},{regularizacaoSaida:{}},{retrabalho:true},
    {instalacaoOK:true},{instalacao:{confirmada:true}},{conferidoPor:'Outra pessoa'},
    {confirmacao:'Confirmado'},{checkout:{confirmado:true}},{checkout:{situacao:'Retirada'}},
    {fotosRetornoIds:['foto']},{retiradoPor:'Cliente'},{retiradaConfirmada:true}
  ]) bloqueia(extra);
});

test('Pontus · qualquer item com marca de entrega, retirada, conferência ou pendência exige revisão',()=>{
  for (const tipo of ['entregue','retirado','conferido','problema','cancelado','desfeito'])
    bloqueia({itens:[ficha().itens[0],{uid:'i2',entregas:[{tipo}]}]});
  for (const itens of [{},[null],[{entregas:{}}],[{entregue:true}],[{retirado:true}]]) bloqueia({itens});
});

test('Pontus · identidade pessoal, motivo e horário são obrigatórios e não vêm da consulta',()=>{
  for (const autor of [null,{}, {por:'Gestão'}, {por:'',porId:'000001'}, {por:'Gestão',porId:123456},
    {por:'Gestão',porId:'12345x'}, {por:'<img>',porId:'000001'}]) bloqueia({}, {autor});
  for (const motivo of [null,undefined,{},'   ', 'Sem prova', 'a'.repeat(501), 'Motivo com <script>'])
    bloqueia({}, {motivo});
  for (const em of ['',null,'2026-10-10','2026-02-30T00:00:00.000Z','2026-10-08T11:59:59.000Z'])
    bloqueia({}, {em});
  const ctx=decisao();ctx.motivo='  '+ctx.motivo+'  ';
  A.equal(resolverSituacao(ficha(),ctx).registro.resolucaoPontus.motivo,decisao().motivo);
});

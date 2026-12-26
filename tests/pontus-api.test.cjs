'use strict';
// Contrato HTTP do servidor no banco em memória. O Mubi é um stub local.
// O relógio e todos os dados, inclusive os identificadores, são fictícios.
const {test} = require('node:test');
const A = require('node:assert/strict');
const {edge} = require('./helpers/edge.cjs');
const C = require('../conferencia-entrega.js');
const D = require('../divisao.js');

const em = '2026-11-08T12:00:00.000Z', hoje = '2026-12-17T16:00:00.000Z';
const pessoa = {papel:'pcp', nome:'Gestão fictícia', sub:'gestor-teste', id:'101010'};
const pedido = {action:'resolverSituacao', osId:'mub-901', rev:1, modo:'consultar'};
const consulta = {numero:'901', erpId:'99001', situacao:'cancelada'};
const gravar = {...pedido, modo:'registrar', consulta, motivo:'Ordem confirmada em consulta individual.'};
const periodo = {action:'performancePeriodo', de:'2026-11-01', ate:'2026-11-30', notaPorValor:true};
function baixa() {
  return {
    id:pedido.osId, rev:1, numero:'901', tipo:'externo', cliente:'Cliente fictício', valorTotal:500,
    origemMubisys:true, finalizadaEm:em, finalizadoPor:'Mubisys · saiu da carteira aberta',
    finalizadoPorId:'', arquivadaEm:em, erpCarteira:{aberta:false,em},
    baixaAutoERP:{em, status:'FORA DA CARTEIRA ABERTA', carteira:true},
    equipe:[], itens:[{item:'1',uid:'f-1',descricao:'Placa fictícia',qtde:'2',subtotal:'500'}]
  };
}
const ficha = e => e.db.pcp_registros.find(r=>r.colecao==='os' && r.id===pedido.osId).registro;
const copiar = e => structuredClone(ficha(e));
function selo(de,ate,registros) {
  const id=de+':'+ate+':000001';
  return {id,colecao:'performance_fechamentos',apagado:false,atualizado_em:hoje,
    registro:{id,de,ate,registros,inteiras:registros.filter(r=>!r.id.includes('::entrega:')),
      revisao:1,fechadoEm:hoje}};
}
async function bancada({extra={},selos=[],cron='cron-test',respostas=[consulta]}={}) {
  const os={...baixa(),...extra}, chamadas=[];
  const initial={
    pcp_registros:[{colecao:'os',id:os.id,registro:os,apagado:false,atualizado_em:em},...selos],
    painel_ordens:[{numero:'901',valor:500}],
    registros:[{id:'teste',colecao:'colaboradores',apagado:false,registro:{nome:'Pessoa fictícia',cpf:'10000111111'}}],
    pcp_config_global:[{id:true,atualizado_em:em,config:{performancePCP:{equipes:[],participacoes:[]}}}]
  };
  const e=await edge('pcp-sync',initial,{cron,fetch:async(url,op)=>{
    const r=new Request(url,op), body=await r.json();
    const ret=respostas[Math.min(chamadas.length,respostas.length-1)];
    chamadas.push({url:r.url,metodo:r.method,token:r.headers.get('x-token'),body});
    if(ret instanceof Error) throw ret;
    return ret instanceof Response?ret:Response.json(ret);
  }});
  e.run('{const R=Date;globalThis.agora='+JSON.stringify(hoje)+';globalThis.Date=class extends R{'+
    'constructor(...args){super(...(args.length?args:[agora]));} static now(){return Date.parse(agora);}};}');
  return {...e,chamadas};
}
function recusada(r) {
  A.ok(r.status>=400 && r.status<500 && r.ok!==true && r.error,JSON.stringify(r));
}

test('Pontus API · consulta individual usa o servidor e a identidade da ficha, sem gravar', async()=>{
  const e=await bancada(), antes=structuredClone(e.db);
  const r=await e.call({...pedido,numero:'902',erpId:'2222'},pessoa);
  A.equal(r.status,200,JSON.stringify(r));
  A.equal(r.ok,true); A.deepEqual(r.consulta,consulta); A.equal(r.impedimento,'');
  A.deepEqual(e.db,antes);
  A.equal(e.chamadas.length,1);
  const c=e.chamadas[0];
  A.equal(c.url,'https://example.invalid/functions/v1/pcp-mubisys');
  A.equal(c.metodo,'POST'); A.equal(c.token,'cron-test');
  A.equal(c.body.action,'situacaoIndividual'); A.equal(c.body.numero,'901');
  A.ok(!c.body.token && !c.body.motivo && !c.body.cliente);
  A.doesNotMatch(JSON.stringify(r),/cron-test/);
});

test('Pontus API · registro reconsulta, usa o autor da sessão e não converte pendência em crédito', async()=>{
  const e=await bancada(), antes=copiar(e);
  const fila=await e.call(periodo,pessoa);
  A.equal(fila.status,200,JSON.stringify(fila)); A.equal(fila.cobertura.aLancar,1);
  const previa=await e.call(pedido,pessoa);
  const r=await e.call({...gravar,consulta:previa.consulta,porId:'999999',por:'Outro',em,semCredito:false},pessoa);
  A.equal(r.status,200,JSON.stringify(r)); A.equal(r.ok,true);
  A.equal(e.chamadas.length,2);
  const os=ficha(e);
  A.equal(os.rev,2); A.equal(r.os.rev,2);
  A.deepEqual(os.resolucaoPontus,{...consulta,motivo:gravar.motivo,por:pessoa.nome,porId:pessoa.id,em:hoje,semCredito:true});
  for(const [k,v] of Object.entries(antes)) if(k!=='rev') A.deepEqual(os[k],v,k);
  A.ok(!os.entregaLancada && !os.cancelamento && !os.conferenciasEntrega?.length);
  // Em produção uma leitura iniciada no mesmo milissegundo da gravação recebe 409.
  e.run("agora='2026-12-17T16:00:01.000Z'");
  const fora=await e.call(periodo,pessoa);
  A.equal(fora.status,200,JSON.stringify(fora));
  A.equal(fora.cobertura.aLancar,0); A.equal(fora.cobertura.entregas,0);
  A.equal(fora.cobertura.entregasCentavos,0); A.deepEqual(fora.registros,[]);
  const gravada=copiar(e);
  for (const rev of [1,2]) {
    recusada(await e.call({...gravar,rev},pessoa));
    A.deepEqual(ficha(e),gravada);
  }
});

test('Pontus API · exige gestão pessoal, sem máquina, toque, operação ou ID em branco', async()=>{
  const e=await bancada(), antes=copiar(e);
  for(const conta of ['machine',null,{...pessoa,papel:'montagem',montagemIndividual:true},
    {...pessoa,papel:'operacao'},{...pessoa,papel:'comercial'},{...pessoa,id:''}]) {
    recusada(await e.call({...gravar,porId:'101010'},conta));
    A.deepEqual(ficha(e),antes);
  }
});

test('Pontus API · revisão desatualizada, modo inválido e registro sem motivo ou sem consulta', async()=>{
  const e=await bancada(), antes=copiar(e);
  for(const patch of [{rev:2},{rev:undefined},{modo:'forcar'},{motivo:''},{consulta:undefined},{consulta:{}}]) {
    recusada(await e.call({...gravar,...patch},pessoa));
    A.deepEqual(ficha(e),antes);
  }
});

test('Pontus API · se o Mubi mudar a situação, identidade ou número depois da consulta, nada se grava',async()=>{
  for(const novo of [{situacao:'retirada'},{situacao:'aberta'},{situacao:'inconclusiva'},{erpId:'99002'},{numero:'902'}]) {
    const e=await bancada({respostas:[consulta,{...consulta,...novo}]}),antes=copiar(e);
    const previa=await e.call(pedido,pessoa);
    A.deepEqual(previa.consulta,consulta);
    const r=await e.call({...gravar,consulta:previa.consulta},pessoa);
    A.equal(r.status,novo.numero?503:409,JSON.stringify(r));
    A.equal(e.chamadas.length,2); A.deepEqual(ficha(e),antes);
  }
});

test('Pontus API · falta de token, indisponibilidade e falha HTTP não viram cancelamento', async()=>{
  for(const op of [{cron:''},{respostas:[new Error('Falha da simulação')]},
    {respostas:[Response.json(consulta,{status:401})]}]) {
    const e=await bancada(op),antes=copiar(e),r=await e.call(gravar,pessoa);
    A.ok(r.status>=400 && r.ok!==true,JSON.stringify(r)); A.deepEqual(ficha(e),antes);
    if(!op.cron && Object.hasOwn(op,'cron')) A.equal(e.chamadas.length,0);
    A.doesNotMatch(JSON.stringify(r),/cron-test/);
  }
});

test('Pontus API · protege o período da baixa e o crédito de outro mês, inteiro ou por item', async()=>{
  for(const anterior of [
    selo('2026-11-01','2026-11-30',[]),
    selo('2026-10-01','2026-10-31',[{id:pedido.osId,dia:'2026-10-07'}]),
    selo('2026-10-01','2026-10-31',[{id:pedido.osId+'::entrega:e1',osId:pedido.osId,dia:'2026-10-07'}])
  ]) {
    const e=await bancada({selos:[anterior]}),antes=copiar(e);
    recusada(await e.call(gravar,pessoa)); A.deepEqual(ficha(e),antes);
    A.deepEqual(e.db.pcp_registros.find(row=>row.id===anterior.id),anterior);
  }
});

test('Pontus API · uma mudança concorrente da ficha impede o salvamento sobre a nova revisão', async()=>{
  const e=await bancada();
  e.cliente.beforeWrite=db=>{
    const r=db.pcp_registros.find(x=>x.colecao==='os');
    r.atualizado_em='2026-12-17T15:59:59Z'; r.registro.rev=2;
    r.registro.entregaLancada={data:'2026-11-08'};
  };
  const r=await e.call(gravar,pessoa);
  A.equal(r.status,409,JSON.stringify(r));
  A.equal(ficha(e).entregaLancada.data,'2026-11-08'); A.equal(ficha(e).resolucaoPontus,undefined);
});

test('Pontus API · upsert comum não pode criar a resolução nem adulterá-la depois', async()=>{
  const e=await bancada();
  const falsa={...consulta,motivo:gravar.motivo,por:pessoa.nome,porId:pessoa.id,em:hoje,semCredito:true};
  await e.call({action:'upsert',os:{...copiar(e),resolucaoPontus:falsa}},pessoa);
  A.equal(ficha(e).resolucaoPontus,undefined);
  const e2=await bancada(),r=await e2.call(gravar,pessoa);
  A.equal(r.status,200,JSON.stringify(r));
  const original=copiar(e2).resolucaoPontus;
  for(const patch of [{resolucaoPontus:null},{resolucaoPontus:{...falsa,situacao:'entregue',semCredito:false}},
    {entregaLancada:{data:'2026-11-08'}},{finalizadaEm:'',baixaAutoERP:null,entregaLancada:{data:'2026-11-08'}}]) {
    await e2.call({action:'upsert',os:{...copiar(e2),...patch}},pessoa);
    A.deepEqual(ficha(e2).resolucaoPontus,original); A.ok(!ficha(e2).entregaLancada);
  }
});

test('Pontus API · conferência de instalação não cria nova entrega depois da resolução', async()=>{
  const e=await bancada({respostas:[{...consulta,situacao:'entregue'}]});
  const r=await e.call({...gravar,consulta:{...consulta,situacao:'entregue'}},pessoa);
  A.equal(r.status,200,JSON.stringify(r));
  const os=copiar(e),item=C.catalogo(os)[0];
  const entrega={id:'e1',dia:'2026-11-08',itens:[{chave:item.chave,identidade:item.identidade,qtde:1}],
    alocacao:D.montar([{equipeId:null,liderId:'100001',membros:['100001']}])};
  recusada(await e.call({action:'conferenciaEntrega',osId:os.id,rev:os.rev,entrega},pessoa));
  A.deepEqual(ficha(e),os);
});

test('Pontus API · um número associado a duas fichas ativas bloqueia a decisão antes da chamada',async()=>{
  const e=await bancada();
  e.db.pcp_registros.push({...structuredClone(e.db.pcp_registros[0]),id:'outra-ficha'});
  const antes=structuredClone(e.db);
  recusada(await e.call(gravar,pessoa));
  A.equal(e.chamadas.length,0);
  A.deepEqual(e.db,antes);
});

const test=require('node:test'), A=require('node:assert/strict');
const {consultarSituacaoIndividual:consultar}=require('../supabase/functions/pcp-mubisys/situacao-os.mjs');
const {edge}=require('./helpers/edge.cjs');
const p={numero:'901',erpId:'71',empresaId:'17'};
const o={id:71,sequencial_ordem:901,empresa_id:17,status:'CANCELADO',cliente:'Cliente fictício',valor_total:123};
const ler=(d=o, req=p, code=200)=>consultar(req,async()=>new Response(JSON.stringify(d),{status:code}));
test('consulta individual exige situação explícita e devolve só campos mínimos',async()=>{
  for(const [status,situacao] of Object.entries({CANCELADO:'cancelada',CANCELADA:'cancelada',ENTREGUE:'entregue',RETIRADO:'retirada',PRODUÇÃO:'aberta',PENDENTE:'aberta',PAUSADO:'aberta'})){
    const row={...o,status};
    for(const d of [row,[row],{data:row},{data:[row]},{items:[row]},{results:[row]},{...row,items:[{},{}],data:'2026-12-01'}])
      A.deepEqual(await ler(d),{numero:p.numero,erpId:p.erpId,situacao});
  }
});
test('não infere pelo texto, logística, sumiço, empresa divergente ou status conflitantes',async()=>{
  for(const status of [undefined,'FINALIZADO','CONCLUÍDO','ORÇAMENTO','NÃO CANCELADO','']){
    A.equal((await ler({...o,status,logistica:'Cliente retira',observacao:'cancelada'})).situacao,'inconclusiva');
  }
  for(const d of [null,[],[o,o],{data:[o,o]},{data:[o],total:2},{...o,numero:902},{...o,id:72},{...o,id:null},{...o,empresa_id:18},{...o,empresa_id:null},{...o,status_os:'ENTREGUE'},{...o,cancelado:false},{...o,status:'PENDENTE',data_cancelamento:'2026-01-01'}])
    A.equal((await ler(d)).situacao,'inconclusiva');
  for(const empresa of ['Outra',null])A.equal((await ler({...o,empresa},{numero:'901'})).situacao,'inconclusiva');
  A.equal((await ler({...o,empresa:'Impresilk C. V. Ltda'},{numero:'901'})).situacao,'cancelada');
});
test('erro HTTP ou de transporte não vaza dados',async()=>{
  for(const code of [401,404,429,500])A.equal((await ler(o,p,code)).situacao,'inconclusiva');
  const r=await consultar(p,async()=>{throw Error('segredo-interno');});
  A.equal(r.situacao,'inconclusiva');A.doesNotMatch(JSON.stringify(r),/segredo-interno/);
});
test('identificação inválida bloqueia a chamada externa',async()=>{
  let chamadas=0;
  for(const req of [{},{...p,numero:'../901'},{...p,numero:0},{...p,erpId:'a/b'},{...p,empresaId:[]},{...p,numero:Number.MAX_SAFE_INTEGER+1}])
    A.equal((await consultar(req,async()=>{chamadas++;})).situacao,'inconclusiva');
  A.equal(chamadas,0);
});
test('ação interna não aceita usuário, admin, máquina ou ausência de credencial',async()=>{
  const e=await edge('pcp-mubisys'),antes=structuredClone(e.db);
  for(const who of ['machine',null,{papel:'admin'},{papel:'pcp'}])
    A.equal((await e.call({...p,action:'situacaoIndividual'},who)).status,403);
  A.deepEqual(e.db,antes);
});
test('carteira reaberta após resolução exige revisão sem recriar crédito',async()=>{
  const em='2026-10-12T16:00:00Z';
  const registro={id:'mub-901',numero:'901',origemMubisys:true,cliente:'Exemplo',finalizadaEm:em,
    baixaAutoERP:{em},resolucaoPontus:{semCredito:true,situacao:'cancelada'}};
  const e=await edge('pcp-mubisys',{pcp_registros:[{id:registro.id,colecao:'os',apagado:false,registro,atualizado_em:em}]});
  const r=await e.run("reconciliarCarteira(sb,[{numero:'901',cliente:'Exemplo'}])");
  A.equal(r.restauradas,0);A.equal(r.conflitosCarteira,1);
  A.equal(e.db.pcp_registros[0].registro.finalizadaEm,em);
  A.equal(e.db.pcp_registros[0].registro.resolucaoPontus.semCredito,true);
});

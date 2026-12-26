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

test('retorno realista fictício: cancelamento conserva motivo e data, sem usar a agenda como entrega',async()=>{
  const d={...o,status:'Cancelada',empresa:'Impresilk C. V. Ltda',data_entrega:'2026-10-12',
    data_cancelamento:'2026-10-06 11:45:00',motivo_cancelamento:'Somente cotação',data_entregue:null,
    logistica:'Instalado',tempo_total_realizado:0,processos_realizados:[],itens:[{quantidade:2}]};
  const r=await ler(d);
  A.equal(r.situacao,'cancelada'); A.equal(r.canceladaEm,d.data_cancelamento);
  A.equal(r.motivoERP,d.motivo_cancelamento); A.equal(r.diaEntrega,undefined);
  A.equal(r.empresa,'Impresilk'); A.deepEqual(r.quantidades,[2]); A.equal(r.haTrabalho,false);
  A.doesNotMatch(JSON.stringify(r),/Cliente fictício|valor_total/);
  for(const v of [{tempo_total_realizado:3},{processos_realizados:[{tempo:'7'}]}])
    A.equal((await ler({...d,...v})).haTrabalho,true);
  for(const v of [{data_entregue:'2026-10-12'},{data_cancelamento:'2026-02-30 12:00:00'},{tempo_total_realizado:'?'}])
    A.equal((await ler({...d,...v})).situacao,'inconclusiva');
});
test('empresa do grupo e retirada prevista não equivalem a uma instalação',async()=>{
  const d={...o,empresa:'Universo C. V. Ltda',status:'Entregue',data_entregue:'2026-10-08',logistica:'Cliente Retira'};
  const r=await ler(d,{numero:'901'});
  A.equal(r.empresa,'Universo'); A.equal(r.situacao,'entregue'); A.equal(r.logistica,'retirada');
  A.equal(r.diaEntrega,d.data_entregue);
  A.equal((await ler({...d,status:'Pendente',data_entregue:null})).situacao,'aberta');
  A.equal((await ler({...d,empresa:'Empresa desconhecida'})).situacao,'inconclusiva');
});
test('volta à carteira não reabre baixa com lançamento, instalação ou conferência por item',async()=>{
  const em='2026-10-12T16:00:00Z';
  for(const extra of [{entregaLancada:{data:'2026-10-10'}},{instalacaoOK:true},{conferenciasEntrega:[{dia:'2026-10-10'}]}]){
    const registro={id:'mub-901',numero:'901',origemMubisys:true,cliente:'Exemplo',finalizadaEm:em,baixaAutoERP:{em},...extra};
    const e=await edge('pcp-mubisys',{pcp_registros:[{id:registro.id,colecao:'os',apagado:false,registro,atualizado_em:em}]});
    const r=await e.run("reconciliarCarteira(sb,[{numero:'901',cliente:'Exemplo'}])");
    A.equal(r.restauradas,0); A.equal(r.conflitosCarteira,1);
    A.deepEqual(e.db.pcp_registros[0].registro,registro);
  }
});

test('entrega posterior a cancelamento antigo preserva os dois fatos e não presume reativação no mesmo dia',async()=>{
  const d={...o,status:'Entregue',data_cancelamento:'2026-10-04 16:00:00',data_entregue:'2026-10-05',logistica:'Entrega própria'};
  const r=await ler(d);
  A.equal(r.situacao,'entregue'); A.equal(r.logistica,'propria'); A.equal(r.canceladaEm,d.data_cancelamento);
  for(const data_entregue of ['2026-10-03','2026-10-04',null])
    A.equal((await ler({...d,data_entregue})).situacao,'inconclusiva');
  A.equal((await ler({...d,cancelada:true})).situacao,'inconclusiva');
});
test('retrabalho não imputa falta e tempo de produção não comprova instalação',async()=>{
  const d={...o,status:'Entregue',tipo:'Retrabalho',sequencial_ordem_origem:800,logistica:'Instalado',
    motivo_retrabalho:'Problemas na Instalação - texto privado',data_entregue:'2026-10-12',tempo_total_realizado:80,
    processos_realizados:[{processo:'Impressão',tempo:'80'},{processo:'Instalação',tempo:'0'}]};
  const r=await ler(d);
  A.equal(r.retrabalhoERP,true); A.equal(r.origemERP,'800'); A.equal(r.tempoInstalacao,'zerado');
  A.doesNotMatch(JSON.stringify(r),/texto privado|Cliente fictício/);
  A.equal((await ler({...d,processos_realizados:[]})).tempoInstalacao,'ausente');
  A.equal((await ler({...d,processos_realizados:[{processo:'Instalação',tempo:'1'}]})).tempoInstalacao,'positivo');
  A.equal((await ler({...d,sequencial_ordem_origem:901})).situacao,'inconclusiva');
});
test('comparação interna une descrição, quantidade e subtotal mesmo quando o total geral coincide',async()=>{
  const req={...p,referencia:{cliente:'Cliente Fictício',itens:[{descricao:'A',qtde:1,subtotal:144},{descricao:'B',qtde:2,subtotal:252}]}};
  const itens=[{descricao:'B',quantidade:2,sub_total:252},{descricao:'A',quantidade:1,sub_total:144}];
  const ok=await ler({...o,itens},req);
  A.equal(ok.divergeCliente,false); A.equal(ok.divergeItens,false);
  for(const edit of [{descricao:'C'},{sub_total:251},{quantidade:3}]){
    const r=await ler({...o,cliente:'Outro fictício',itens:[{...itens[0],...edit},itens[1]]},req);
    A.equal(r.divergeCliente,true); A.equal(r.divergeItens,true); A.doesNotMatch(JSON.stringify(r),/fictício|subtotal|252|144/i);
  }
  const troca=await ler({...o,itens:[{...itens[0],quantidade:1},{...itens[1],quantidade:2}]},req);
  A.equal(troca.divergeItens,true);
});
test('resumo de baixas separa entrega própria e guarda referência do retrabalho sem apontar executor',async()=>{
  const e=await edge('pcp-mubisys');
  const r=e.run("linhaEntregue(mapearOS({sequencial_ordem:901,tipo:'Retrabalho',sequencial_ordem_origem:800,logistica:'Entrega própria',data_entregue:'2026-10-05'}))");
  A.equal(r.modalidadeERP,'propria'); A.equal(r.retrabalhoERP,true); A.equal(r.origemERP,'800');
  A.ok(!r.retrabalho && !r.equipe);
});

test('a carteira não finaliza sozinha retorno do Mubi, entrega própria ou visita documentada',async()=>{
  for(const dados of [{tipo:'Retrabalho',sequencial_ordem_origem:120},{logistica:'Entrega própria'},{logistica:'Instalado'}]){
    const e=await edge('pcp-mubisys');
    const os=e.run("montarOSImportada(mapearOS("+JSON.stringify({sequencial_ordem:901,cliente:'Cliente fictício',...dados})+"))");
    os.id='mub-901';
    if(dados.logistica==='Instalado')os.checkout.confirmado=true;
    if(dados.tipo) {A.equal(os.retrabalhoERP,true); A.equal(os.origemERP,'120'); A.equal(os.retrabalho,false);}
    e.db.pcp_registros??=[];
    e.db.pcp_registros.push({colecao:'os',id:os.id,apagado:false,registro:os,atualizado_em:'2026-10-06T10:00:00Z'});
    const r=await e.run("reconciliarCarteira(sb,[{numero:'902',cliente:'Teste'}])");
    A.equal(r.arquivadas,0);A.equal(r.marcadasParaConferir,1);
    const ficha=e.db.pcp_registros.find(x=>x.id===os.id).registro;
    A.ok(ficha.erpSaiuDaCarteiraEm);A.ok(!ficha.finalizadaEm && !ficha.entregaLancada);
  }
});

test('consulta com ficha não permite resolver entrega sem data real ou sem destino',async()=>{
  const pedido={...p,referencia:{cliente:o.cliente,itens:[]}};
  for(const dados of [{status:'Retirada'},{status:'Entregue',data_entrega:'2026-10-02',logistica:'Cliente retira'},
      {status:'Entregue',data_entregue:'2026-10-02'}]){
    const r=await ler({...o,...dados},pedido);
    A.equal(r.situacao,'inconclusiva'); A.match(r.detalhe,/data efetiva/);
  }
});

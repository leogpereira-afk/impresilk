'use strict';
// Integração da API com origens fictícias. Nenhuma chamada a serviços externos.
const test=require('node:test'), A=require('node:assert/strict');
const {atenderFluxo}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {analisar221}=require('../supabase/functions/pcp-sync/desbloqueio221.mjs');
const copia=structuredClone, numero='9900001', id='111111',empresa='impresilk';
function exemplo(){
 const em=new Date().toISOString();
 const componentes=Array.from({length:21},(_,i)=>({produto:'Peça '+(i+1),modelo:'Lona',quantidade:1}));
 const x={id:'88',numero,empresaNome:'Impresilk C. V. Ltda',cliente:'Loja fictícia',vendedor:'Ensaio',
  tipo:'Normal',cancelada:false,data:'2026-01-03',valor:300,itens:componentes.map(g=>({...g,emUniao:true}))};
 const p={id:'mub-'+numero,apagado:false,registro:{numero,cliente:x.cliente,vendedor:x.vendedor,origemMubisys:true,
  statusERP:'PRODUCAO',dataEntrada:x.data,valorTotal:300.00000000000006,itens:[{uid:numero+':1:1',
   descricao:'Item',qtde:'1',pronto:false,subtotal:'300'}]}};
 const m={...x,statusERP:'PRODUCAO',tipoEntrega:'interno',itens:[{uid:numero+':1:1',descricao:'Item',
  agrupado:true,quantidade:1,valorTotal:300,componentes}]};
 const s=vazio(empresa);s.piloto=true;
 const d={em,x,p,m,ordens:[],rows:[p],consultas:0,gravacoes:0,row:{estado:s,revisao:0},colisao:false,carteira:{[numero]:'PRODUCAO'}};
 const sb={storage:{from:()=>({})},from(tab){
  let escrita;const filtros={};
  const q={select:()=>q,eq:(k,v)=>{filtros[k]=v;return q},in:(k,v)=>{filtros[k]=v;return q},
   then:(a,b)=>q.maybeSingle().then(a,b),
   update:e=>{A.equal(tab,'pcp_fluxo');escrita=copia(e);return q},
   async maybeSingle(){
    switch(tab){
     case 'acesso_conta':return {data:[{id:'conta',usuario:'gestor',id_pessoa:id,tipo:'pessoa',ativo:true}]};
     case 'acesso_papel':return {data:[{conta_id:'conta',login:'gestor'}]};
     case 'painel_registros':return {data:[]};
     case 'pcp_meta':return {data:null};
     case 'painel_pcp_comercial_carteira':return {data:{ordens:copia(d.carteira),em:d.em}};
     case 'painel_cache':return {data:{atualizado_em:d.em,valor:copia([d.x,...d.repetidas||[]])}};
     case 'pcp_registros':return {data:copia(d.rows.filter(r=>(filtros.apagado===undefined||r.apagado===filtros.apagado)&&
        (!filtros.id||filtros.id.includes(r.id))))};
     case 'pcp_fluxo':
      if(!escrita)return {data:copia(d.row)};
      if(d.colisao||filtros.revisao!==d.row.revisao)return {data:null};
      A.equal(escrita.revisao,d.row.revisao+1);d.gravacoes++;d.row=escrita;return {data:{revisao:d.row.revisao}};
     default:A.fail(tab);
    }
   }};
  return q;
 },async rpc(op){
  if(op==='acesso_revogado')return {data:false};
  if(op==='pcp_fluxo_candidatas209')return {data:{em:d.em,ordens:copia(d.ordens)}};
  if(op==='pcp_fluxo_catalogo209')return {data:[{id:'teste',fonte:'estudo',ativo:true,passos:[]}]};
  A.fail(op);
 }};
 const dep={sb,empresa,piloto:true,produtos209:true,fontes:{},cfg:async()=>null,
  cracha:{sis:'pcp',sub:'gestor',papel:'pcp',nome:'Responsável de ensaio'},
  rh:async()=>[{idPessoa:id,nome:'Teste',statusId:'ativo',empresa:'Impresilk'}],
  buscarMubi221:async()=>{d.consultas++;return copia(d.m)}};
 const rodar=b=>atenderFluxo(copia(b),dep);
 const conferir=(consultar=true)=>rodar({op:'conferir221',numero,versao:d.row.revisao,consultar});
 const comando=(r,op={})=>({op:'executar',cmd:{tipo:'os.destravar221',evento:crypto.randomUUID(),
  versaoFluxo:d.row.revisao,numero,assinatura:r.assinatura,justificativa:'Agrupamento conferido no ensaio',vinculos:[],...op}});
 return {d,dep,rodar,conferir,comando};
}
test('Detalhe só lê. Consulta conta um pai, conserva 21 componentes e não expõe valores, vendedor ou dados privados',async()=>{
 const {conferir,d}=exemplo();
 const sem=await conferir(false);A.equal(sem.consultado,false);A.equal(d.consultas,0);
 const r=await conferir();A.equal(r.podeDestravar,true);A.equal(r.mubi.length,1);A.equal(r.mubi[0].componentes.length,21);
 A.equal(r.pcp.length,1);A.equal(d.gravacoes,0);
 A.doesNotMatch(JSON.stringify(r),/"(valor|valorUnit|valorTotal|vendedor|subtotal|contato|cnpj|accessToken)":/);
});
test('Destravar é explícito, idempotente e persistido só no quadro. Releitura, autoria, abertura e revalidação',async()=>{
 const {rodar,conferir,comando,d}=exemplo();
 const original=copia(d.row.estado),r=await conferir(),cmd=comando(r,{autor:'forjado',por:'999999'});
 const v=await rodar(cmd);A.equal(v.s.pedidos.length,1);A.equal(v.s.pedidos[0].itens.length,1);
 A.equal(v.s.pedidos[0].itens[0].contexto.componentes221.length,21);
 A.equal(v.s.fontes.bloqueios212.linhas.length,0);A.equal(d.gravacoes,1);A.equal(d.consultas,2);
 const a=d.row.estado.historico.at(-1);A.equal(a.por,id);A.notEqual(a.autor,'forjado');A.ok(a.em);A.equal(a.justificativa,cmd.cmd.justificativa);
 for(const k of ['os','tarefas','materiais','visitas','pranchas','setores'])A.deepEqual(d.row.estado[k],original[k]);
 A.equal(d.row.estado.fontes,undefined);
 await rodar(cmd);A.equal(d.gravacoes,1);
 const relido=await rodar({op:'ler'});A.equal(relido.s.pedidos.length,1);A.equal(d.consultas,2);
 const abrir={op:'executar',cmd:{tipo:'os.abrir',pedidoId:d.p.id,evento:crypto.randomUUID(),versaoFluxo:1}};
 const aberto=await rodar(abrir);A.equal(aberto.s.os.length,1);A.equal(aberto.s.os[0].liberada,false);
 const quadro=(await rodar({op:'ler'})).s;A.equal(quadro.os[0].bloqueada,false);A.equal(quadro.fontes.bloqueios212.linhas.length,0);
 d.p.registro.finalizadaEm='2027-01-01';
 A.equal((await rodar({op:'ler'})).s.os[0].bloqueada,true);
});
test('Sem ficha ou pendente pode planejar, mas não liberar produção ou alterar a ficha do importador',async()=>{
 for(const caso of ['ausente','pendente']){
  const {d,rodar,conferir,comando}=exemplo();
  if(caso==='ausente')d.rows=[];else d.p.registro.statusERP='PENDENTE';
  const antes=copia(d.rows);
  const v=await rodar(comando(await conferir()));A.equal(v.s.pedidos[0].somentePlano221,true);
  const a=await rodar({op:'executar',cmd:{tipo:'os.abrir',pedidoId:d.p.id,evento:crypto.randomUUID(),versaoFluxo:1}});
  await A.rejects(rodar({op:'executar',cmd:{tipo:'os.liberar',osId:a.s.os[0].id,versaoFluxo:2,evento:crypto.randomUUID()}}),/ficha do PCP/);
  A.deepEqual(d.rows,antes);
 }
});
test('Alteração de produto, ficha ou situação entre a consulta e a confirmação impede gravação',async()=>{
 for(const mudar of [d=>d.m.itens[0].componentes.pop(),d=>d.m.itens[0].quantidade=2,d=>d.m.id='999',
  d=>d.p.registro.valorTotal=301,d=>d.p.registro.finalizadaEm='2026-05-12',d=>d.p.registro.itens[0].pronto=true,
  d=>d.p.apagado=true,d=>d.p.registro.cancelamento={ativo:true},d=>d.carteira[numero]='CONCLUIDO',d=>d.colisao=true,
  d=>d.rows.push({...d.p,id:'outro'}),d=>d.repetidas=[copia(d.x),{...d.x,numero:'9900002'}]]){
  const {d,rodar,conferir,comando}=exemplo();const c=comando(await conferir()); mudar(d);
  await A.rejects(rodar(c),String(mudar));A.equal(d.gravacoes,0);
 }
});
test('Perfil sem PCP consulta mas não grava. Terminal, crachá inválido, revisão antiga e comando forjado não alteram o quadro',async()=>{
 const {d,dep,rodar,conferir,comando}=exemplo();
 const r=await conferir();
 for(const v of [{assinatura:'0'.repeat(64)},{justificativa:''},{justificativa:'1234'},{versaoFluxo:3},{vinculos:[{linha:1,mubi:1}]}])
  await A.rejects(rodar(comando(r,v)));
 dep.cracha.papel='admin';A.equal((await conferir()).podeDestravar,false);await A.rejects(rodar(comando(r)));
 await A.rejects(rodar({...comando(r),terminal:{id:'nao-existe'}}));
 dep.cracha.sis='fora';await A.rejects(conferir());A.equal(d.gravacoes,0);
});
test('Encerrada, amostra, outro CNPJ, cancelada, duplicidade e lápide não ganham liberação',async()=>{
 for(const mudar of [d=>d.p.registro.finalizadaEm='2027-01-01',d=>d.x.tipo='Amostra',d=>d.x.empresaNome='Outra',
  d=>d.x.cancelada=true,d=>d.p.apagado=true,d=>d.rows.push({...d.p,id:'outra'})]){
  const {d,conferir}=exemplo();mudar(d);A.equal((await conferir()).podeDestravar,false);A.equal(d.gravacoes,0);
 }
});
test('Associação ambígua não casa por posição nem duplica item. Correção manual exige permutação válida',async()=>{
 const {d,rodar,conferir,comando}=exemplo();
 const [a,b]=['a','b'].map(uid=>({uid,produto:'Vinil',modelo:'Liso',descricao:'Vinil',quantidade:1,valorTotal:150}));
 d.x.itens=[a,b];d.m.itens=[a,b];d.p.registro.itens=[a,b].map(i=>({uid:i.uid,descricao:'Vinil',qtde:1,subtotal:150,pronto:false}));
 const r=await conferir();A.equal(r.pares.length,2);
 await A.rejects(rodar(comando(r)));await A.rejects(rodar(comando(r,{vinculos:[{linha:1,mubi:1},{linha:2,mubi:1}]})));
 const resp=await rodar(comando(r,{vinculos:[{linha:1,mubi:2},{linha:2,mubi:1}]}));A.equal(resp.s.pedidos[0].itens.length,2);
});
test('Arredondamento em centavos não contorna quantidade, medida, valor ou estado inválido',()=>{
 const {d}=exemplo();const f={x:d.x,p:d.p,n:numero,erpId:d.x.id};
 A.ok(analisar221(f,d.m).ok);
 for(const patch of [{valorTotal:300.01},{statusERP:'PAUSADO'},{arquivadaEm:'2026-02-02'},{origemMubisys:false}]){
  A.equal(analisar221({...f,p:{...d.p,registro:{...d.p.registro,...patch}}},d.m).ok,false);
 }
 d.p.registro.itens[0].medidas='30x10';A.equal(analisar221(f,d.m).ok,false);
});

test('A ficha oficial que chega depois de aberta mantém uma só ordem e fica bloqueada se a composição mudar',async()=>{
 const {d,conferir,comando,rodar}=exemplo();
 d.rows=[];
 await rodar(comando(await conferir()));
 const abrir={op:'executar',cmd:{tipo:'os.abrir',pedidoId:d.p.id,versaoFluxo:1,evento:crypto.randomUUID()}};
 await rodar(abrir);
 d.p.registro.tipo='interno';d.rows=[d.p];
 const quadro=(await rodar({op:'ler'})).s;
 A.equal(quadro.os.length,1);A.equal(quadro.pedidos.length,1);
 A.equal(quadro.os[0].bloqueada,false);A.ok(!quadro.os[0].somentePlano221);
 A.ok(!quadro.pedidos[0].somentePlano221);
 d.p.registro.itens[0].qtde=3;
 const invalida=(await rodar({op:'ler'})).s;
 A.equal(invalida.os[0].bloqueada,true);A.equal(invalida.pedidos.length,0);
 A.equal(d.gravacoes,2);
});
test('Transferência de um pedido sem ficha para a seleção oficial quando o produto confere, com bloqueio se mudar a medida',async()=>{
 const {d,conferir,comando,rodar}=exemplo();d.rows=[];
 d.x.itens=[{produto:'Placa',modelo:'Azul',quantidade:1}];
 Object.assign(d.m.itens[0],{agrupado:false,componentes:[],produto:'Placa',modelo:'Azul',descricao:'Placa',medidas:'10x20'});
 await rodar(comando(await conferir()));
 await rodar({op:'executar',cmd:{tipo:'os.abrir',pedidoId:d.p.id,versaoFluxo:1,evento:crypto.randomUUID()}});
 d.p.registro.tipo='interno';
 Object.assign(d.p.registro.itens[0],{descricao:'Placa',medidas:'10x20',produto:'Placa',modelo:'Azul'});
 d.rows=[d.p];d.ordens=[{...d.p,erpId:d.m.id,categoria:'Teste'}];
 const v=(await rodar({op:'ler'})).s;
 A.equal(v.os[0].bloqueada,false);A.ok(!v.os[0].somentePlano221);A.equal(v.pedidos.length,1);
 d.p.registro.itens[0].medidas='10x21';
 A.equal((await rodar({op:'ler'})).s.os[0].bloqueada,true);
});
test('Uma O.S. com mais linhas comerciais que pais recebe o aviso de conjunto, sem liberar produção',async()=>{
 const {d,rodar}=exemplo();
 const r=(await rodar({op:'ler'})).s;
 A.equal(r.fontes.bloqueios212.linhas[0].codigo,'agrupamento');
 A.equal(d.gravacoes,0);A.equal(d.consultas,0);
});

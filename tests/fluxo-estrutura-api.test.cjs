'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {atenderFluxo,ficha,digest}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {base}=require('../supabase/functions/pcp-sync/estrutura.mjs');

const empresa='impresilk',id='000101',outro='000102';
const origem={id:'ordem-A',erpId:'erp-A',categoria:'LONAS',
 registro:{numero:'Exemplo A',cliente:'Exemplo',itens:[{uid:'item-A',descricao:'Lona de teste',qtde:1}]}};
const ativa=idPessoa=>({empresa:'Impresilk',nome:'Pessoa de ensaio '+idPessoa,statusId:'ativo',idPessoa});
const copia=v=>structuredClone(v);
const status=n=>e=>e.status===n;
const ler={op:'ler'};
function requisicao(tipo,versao,versaoFluxo,extra={}){
 return {op:'executar',cmd:{tipo,versao,versaoFluxo,evento:crypto.randomUUID(),...extra}};
}
function salvar(){
 const catalogo=base();
 catalogo.setores.find(k=>k.id==='impressao').nome='Impressão de ensaio';
 return requisicao('estrutura.salvar',0,7,{catalogo});
}
function cenario(opcoes={}){
 const s=vazio(empresa);
 s.piloto=true;s.versao=7;s.setores=s.setores.filter(x=>['impressao','acabamento'].includes(x.id));
 s.os=[{...ficha(origem,empresa),id:'o',liberada:true}];
 s.tarefas=[{id:'t',osId:'o',itemId:'item-A',nome:'Imprimir',estado:'fila',setorId:'impressao',
  qtd:1,grupo:'Produção',dependencias:[],recurso:true,pessoaId:id,passagens:[{entrada:1000,bloqueios:[]}]}];
 s.terminais=[{id:'posto',setores:['impressao'],ate:Date.now()+60000}];
 s.acessos=[{setorId:'impressao',pessoaId:id,executar:true}];
 s.aprovadores=[{pessoaId:outro,setores:['impressao'],funcao:'Coordenação'}];
 s.historico=[{acao:'anterior',versao:7}];
 s.eventos=[{id:'evento-antigo',por:outro}];
 // Na tabela persistida as coleções externas ficam em suas próprias fontes.
 for(const k of ['pessoas','maquinas','veiculos','pedidos','equipes','evidencias'])delete s[k];
 const dados={row:{revisao:7,estado:copia(s)},original:copia(s),gravacoes:0,posto:null,concorrente:false,
  conta:{id:'conta',usuario:'conta-teste',id_pessoa:id,ativo:true,tipo:'pessoa',...opcoes.conta},
  rh:[ativa(id),ativa(outro)]};
 const sb={
  storage:{from:k=>{A.equal(k,'pcp-fluxo-privado');return {}}},
  from(tab){
   let escrita=null;
   const filtros={};
   const q={select:()=>q,eq:(k,v)=>{filtros[k]=v;return q},in:()=>q,
    update(v){A.equal(tab,'pcp_fluxo');escrita=copia(v);return q},
    then(ok,falha){return q.maybeSingle().then(ok,falha)},
    async maybeSingle(){
     switch(tab){
      case 'acesso_conta':return {data:[copia(dados.conta)]};
      case 'acesso_papel':return {data:[{conta_id:dados.conta.id,login:'conta-teste'}]};
      case 'painel_registros':return {data:[]};
      case 'pcp_fluxo_postos':
       A.equal(filtros.empresa,empresa);A.equal(filtros.terminal,'posto');return {data:copia(dados.posto)};
      case 'pcp_fluxo':
       A.equal(filtros.empresa,empresa);
       if(!escrita)return {data:copia(dados.row)};
       A.ok(Number.isSafeInteger(filtros.revisao));
       if(dados.concorrente||filtros.revisao!==dados.row.revisao)return {data:null};
       A.equal(escrita.empresa,empresa);A.equal(escrita.revisao,dados.row.revisao+1);
       dados.gravacoes++;dados.row=escrita;return {data:{revisao:escrita.revisao}};
      default:A.fail('Tabela inesperada '+tab);
     }
    }
   };
   return q;
  },
  async rpc(k){
   if(k==='acesso_revogado')return {data:!!opcoes.revogado};
   if(k==='pcp_fluxo_candidatas')return {data:{em:new Date().toISOString(),ordens:opcoes.semOrigem?[]:[copia(origem)]}};
   A.fail('RPC inesperado '+k);
  }
 };
 const dep={empresa,sb,piloto:true,fontes:{},planejadorId:id,rh:async()=>copia(dados.rh),cfg:async()=>null,
  cracha:{sis:'pcp',sub:'conta-teste',nome:'Gestor de ensaio',papel:'admin'}};
 return {dep,dados,rodar:(b,extra={})=>atenderFluxo(copia(b),{...dep,...extra})};
}
test('Projeção 209 · catálogo privado carregado pela API sem persistir a base',async()=>{
 const {dep,dados,rodar}=cenario();
 const anterior=dep.sb.rpc;
 dep.sb.rpc=async k=>k==='pcp_fluxo_catalogo209'?{data:[{id:'teste',fonte:'estudo',ativo:true,passos:[]}]}:anterior(k==='pcp_fluxo_candidatas209'?'pcp_fluxo_candidatas':k);
 const r=await rodar(ler,{produtos209:true});A.equal(r.s.produtos209.length,1);
 A.equal(dados.gravacoes,0);await rodar(salvar(),{produtos209:true});
 A.equal(dados.row.estado.baseProdutos209,undefined);A.equal(dados.row.estado.pedidos,undefined);
});
test('Estrutura API · leitura recalcula bloqueios, gravação mantém o estado operacional exato da tabela',async()=>{
 const {dados,rodar}=cenario({semOrigem:true});
 const vista=await rodar(ler);
 A.equal(vista.s.os[0].bloqueada,true);
 A.equal(vista.s.tarefas[0].estado,'espera');
 A.equal(vista.s.tarefas[0].passagens[0].bloqueios.length,1);
 A.equal(dados.gravacoes,0);
 const comando=salvar(),resp=await rodar(comando);
 A.equal(resp.s.central209.rascunho.versao,1);
 A.equal(dados.gravacoes,1);
 const recarga=await rodar(ler);
 A.deepEqual(recarga.s.central209.rascunho,resp.s.central209.rascunho);
 const ativar=requisicao('estrutura.ativar',1,8,{confirmar:true});
 const final=await rodar(ativar);
 A.equal(final.s.central209.rascunho,null);
 A.equal(final.s.mapa209.find(x=>x.id==='impressao').nome,'Impressão de ensaio');
 A.equal(dados.gravacoes,2);
 const {estrutura,versao,historico,eventos,...operacional}=dados.row.estado;
 A.equal(versao,9);A.equal(estrutura.ativa.versao,2);
 A.equal(historico.length,3);A.equal(eventos.length,3);
 A.deepEqual(historico[0],dados.original.historico[0]);
 A.deepEqual({...operacional,versao:7,historico:historico.slice(0,1),eventos:eventos.slice(0,1)},dados.original);
});
test('Estrutura API · reenvio do mesmo evento não grava duas vezes, mesmo após ativar',async()=>{
 const {dados,rodar}=cenario(),a=salvar(),b=requisicao('estrutura.ativar',1,8,{confirmar:true});
 await rodar(a);await rodar(a);A.equal(dados.gravacoes,1);
 await rodar(b);await rodar(b);
 const reenvio=await rodar(a);
 A.equal(reenvio.s.central209.rascunho,null);A.equal(dados.gravacoes,2);
 A.equal(dados.row.estado.estrutura.historico.filter(h=>h.acao==='estrutura.ativar').length,1);
});
test('Estrutura API · conflito de quadro, de estrutura e de atualização concorrente não altera a linha',async()=>{
 const {dados,rodar}=cenario();await rodar(salvar());
 const antes=copia(dados.row);
 await A.rejects(rodar(requisicao('estrutura.descartar',1,7)),status(409));
 await A.rejects(rodar(requisicao('estrutura.descartar',0,8)),status(409));
 dados.concorrente=true;
 const ativar=requisicao('estrutura.ativar',1,8,{confirmar:true});
 await A.rejects(rodar(ativar),status(409));
 A.deepEqual(dados.row,antes);
 dados.concorrente=false;await rodar(ativar);A.equal(dados.gravacoes,2);
});
test('Estrutura API · só o admin pessoal indicado no servidor ganha o planejamento adicional',async()=>{
 const {dep,dados,rodar}=cenario();
 const pessoal=await rodar(ler);
 A.equal(pessoal.ctx.gestao,true);A.equal(pessoal.ctx.pcp,true);
 for(const planejadorId of [undefined,'',outro,Number(id)]){
  const vista=await rodar({...ler,planejadorId:id},{planejadorId,cracha:{...dep.cracha,planejaTambem:true}});
  A.equal(vista.ctx.gestao,true);A.equal(vista.ctx.pcp,false);
  await A.rejects(rodar(requisicao('os.abrir',0,7,{pedidoId:'ordem-A',planejadorId:id}),{planejadorId}),status(403));
 }
 A.equal(dados.gravacoes,0);
});
test('Estrutura API · conta inválida ou revogada e vínculo ambíguo ou inativo não configuram',async()=>{
 for(const opcoes of [{conta:{tipo:'funcao'}},{conta:{ativo:false}},{conta:{id_pessoa:null}},
  {conta:{valido_ate:'2000-01-01'}},{revogado:true},{rh:[ativa(id),ativa(id)]},{rh:[{...ativa(id),statusId:'desligado'}]}]){
  const {dados,rodar}=cenario(opcoes);if(opcoes.rh)dados.rh=opcoes.rh;
  await A.rejects(rodar(salvar()),status(403));A.equal(dados.gravacoes,0);
 }
});
test('Estrutura API · PCP, aprovador e posto não veem rascunho e não têm comando administrativo',async()=>{
 const {dados,dep,rodar}=cenario();
 await rodar(salvar());
 const descartar=requisicao('estrutura.descartar',1,8);
 for(const [papel,pessoa] of [['pcp',id],['consulta',outro]]){
  dados.conta.id_pessoa=pessoa;
  const acesso={cracha:{...dep.cracha,papel}};
  const vista=await rodar(ler,acesso);
  A.equal(vista.ctx.gestao,false);A.equal(vista.s.central209,undefined);
  await A.rejects(rodar(descartar,acesso),status(403));
 }
 dados.posto={prova:await digest('prova-simulada'),sessao:await digest('sessao-simulada'),validade:Date.now()+60000,pessoa:id,revisao:2};
 const posto={terminal:'posto',prova:'prova-simulada',sessao:'sessao-simulada'};
 const vista=await rodar({...ler,...posto});
 A.ok(vista.ctx.posto);A.equal(vista.s.central209,undefined);
 await A.rejects(rodar({...descartar,...posto}),status(403));
 A.equal(dados.gravacoes,1);
});


test('O atalho do mapa publica só a estrutura ativa, sem ordens, IDs de pessoas ou controles',async()=>{
 const {rodar}=cenario();
 await rodar(salvar());
 const r=await rodar({op:'mapa'});
 A.equal(r.mapa.length,37);A.deepEqual(Object.keys(r).sort(),['mapa','versao']);
 A.equal(r.mapa.find(x=>x.id==='impressao').nome,'Impressão');
 await rodar(requisicao('estrutura.ativar',1,8,{confirmar:true}));
 const v=await rodar({op:'mapa'});
 A.equal(v.mapa.find(k=>k.id==='impressao').nome,'Impressão de ensaio');
 for(const x of v.mapa)A.ok(Object.keys(x).every(k=>['id','nome','area','tipo','descricao','cor','icone','apelido'].includes(k)));
});

const {ordensMubi210}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const instante=Date.parse('2026-01-02T10:00:00Z');
const simulada=(id,extra={})=>({id,empresaNome:'Impresilk C. V. Ltda',numero:'EX',data:'2025-09-18',tipo:'Normal',cliente:'Estúdio teste',cancelada:false,itens:[{produto:'Filme',modelo:'Branco'}],...extra});
const espelho=valor=>ordensMubi210({atualizado_em:new Date(instante).toISOString(),valor},instante);
test('Carteira • inclui registros antigos com o mesmo número, filtrando por empresa',()=>{
 const a=espelho([simulada(1),simulada(2),simulada(3,{empresaNome:'Externa'})]);
 A.deepEqual(a.map(o=>o.erpId),['1','2']);A.deepEqual(a[0].produtos,['Filme · Branco']);
});
test('Carteira • só dados de identificação e produto são projetados',()=>{
 const [o]=espelho([simulada(1,{valor:100,cnpj:'reservado',vendedor:'reservado',itens:[{produto:'contato: reservado',modelo:'senha',valorUnit:90}]})]);
 A.deepEqual(Object.keys(o).sort(),['cancelada','cliente','data','erpId','numero','produtos','tipo']);
 A.deepEqual(o.produtos,[]);A.doesNotMatch(JSON.stringify(o),/reservado/);
});
test('Carteira • não trunca na primeira página nem unifica por número',()=>{
 const lista=espelho(Array.from({length:6100},(_,i)=>simulada(i)));
 A.equal(lista.length,6100);A.equal(lista.at(-1).erpId,'6099');
});
test('Carteira • IDs duplicados não são associados à primeira ficha',()=>A.throws(()=>espelho([simulada(2),simulada('2')]),status(409)));
test('Carteira • uma origem ausente ou trocada evita juntar duas leituras',()=>{
 A.throws(()=>ordensMubi210(null,0),status(409));
 A.throws(()=>ordensMubi210({valor:[],atualizado_em:new Date(instante).toISOString()},instante+1),status(409));
});
function consulta210(opts={}){
 const c=cenario(opts),{dep}=c,old=dep.sb.from,em=new Date(instante).toISOString();
 const rpc=dep.sb.rpc;
 dep.sb.rpc=async k=>k==='pcp_fluxo_candidatas209'?{data:{em,ordens:[copia(origem)]}}:rpc(k);
 dep.sb.from=k=>{
  if(k!=='painel_cache')return old(k);
  const q={select:()=>q,eq:(chave,valor)=>{A.equal(chave,'chave');A.equal(valor,'ordens');return q},
   maybeSingle:async()=>({data:{valor:[simulada(1)],atualizado_em:em}})};
  return q;
 };
 dep.produtos209=true;
 c.b={op:'carteira210',versao:7,em:instante};return c;
}
test('Carteira • a leitura pessoal da carteira não grava dado ou entrega',async()=>{
 const c=consulta210(),r=await c.rodar(c.b);
 A.equal(r.ordens.length,1);A.equal(c.dados.gravacoes,0);A.deepEqual(c.dados.original,c.dados.row.estado);
});
test('Carteira • revisão divergente e horário divergente são recusados',async()=>{
 const c=consulta210();for(const ch of [{versao:6},{em:instante+1}])await A.rejects(c.rodar({...c.b,...ch}),status(409));
});
test('Carteira • um crachá revogado não ganha consulta',async()=>{
 const c=consulta210({revogado:true});await A.rejects(c.rodar(c.b));A.equal(c.dados.gravacoes,0);
});
test('Carteira • chamada fora da versão do catálogo é recusada',async()=>{
 const c=consulta210();await A.rejects(c.rodar(c.b,{produtos209:false}),status(403));
});

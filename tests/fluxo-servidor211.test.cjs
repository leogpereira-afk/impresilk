'use strict';
// V211. Todos os dados são fictícios. O simulador da Edge roda sem rede.
const test=require('node:test'), A=require('node:assert/strict');
const {edge}=require('./helpers/edge.cjs');
const {painelMubi211,atenderFluxo,digest}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {base}=require('../supabase/functions/pcp-sync/estrutura.mjs');

const agora=Date.parse('2028-03-01T03:08:00.000Z'),iso=(delta=0)=>new Date(agora+delta).toISOString();
const lista=(ordens={'901':'PRODUCAO','902':'CONCLUIDO'},em=iso())=>({em,ordens});
const datas=(prazos={'901':'2028-02-29','902':''},em=iso())=>({em,prazos});
const ler=(l,e)=>painelMubi211(l,e,agora);
const proj=(nome,fn)=>test('V211 · Projeção de prazos · '+nome,fn);
const conc=(nome,fn)=>test('V211 · Carteira · '+nome,fn);
const api=(nome,fn)=>test('V211 · Acesso ao painel · '+nome,fn);
const novoERP=()=>edge('pcp-mubisys');
async function projetar(remotas,falhas={}){
 const e=await novoERP();
 return structuredClone(e.run('prazosCarteira211('+JSON.stringify({remotas,falhas})+','+JSON.stringify(iso())+')'));
}
proj('o prazo informado prevalece sobre a saída de fato, a data de cadastro e a duração',async()=>{
 const e=await novoERP();
 const r=structuredClone(e.run('prazosCarteira211({remotas:[mapearOS({sequencial_ordem:"901",data_entrega:"29/02/2028 08:00:00",data_entregue:"02/03/2028",data_cadastro:"2028-02-01",prazo:"8 dias"})]},"'+iso()+'")'));
 A.deepEqual(r,datas({'901':'2028-02-29'}));
});
proj('sem prazo do ERP, a previsão calculada não entra nem como atraso nem como hoje',async()=>{
 const e=await novoERP();
 const r=structuredClone(e.run('(()=>{const o=mapearOS({numero:901,data_cadastro:"2028-02-01",prazo:"8 dias",data_entregue:"2028-02-03"});return [o.previsaoEntrega,prazosCarteira211({remotas:[o]},"'+iso()+'")]})()'));
 A.equal(r[0],'2028-02-09');A.deepEqual(r[1],datas({'901':''}));
});
proj('mantém O.S. sem data e jamais inclui a ficha ou valores do pedido',async()=>{
 const r=await projetar([{numero:' 901 ',cliente:'Dado privado',valorTotal:17,observacao:'Observação privada',dataEntrega:null},{numero:902,instalacao:{data:'2028-02-27'},prazoCombinado:'2028-03-01'}]);
 A.deepEqual(r,datas({'901':'','902':''}));
});
proj('datas sentinela, inexistentes e sem mês não viram prazos',async()=>{
 const entradas=['1900-01-01','0000-00-00','2027-02-29','2028-04-31','2028-13-01','2028-03-01T11:00:00Z','2028-02-29'];
 const r=await projetar(entradas.map((dataEntrega,i)=>({numero:i+1,dataEntrega})));
 A.deepEqual(Object.values(r.prazos),['','','','','','','2028-02-29']);
});
proj('um status com falha invalida o lote mesmo havendo O.S. recebidas',async()=>{
 A.equal(await projetar([{numero:901,dataEntrega:'2028-02-01'}],{PAUSADO:'tempo esgotado'}),null);
});
proj('ausência de carteira não publica zero',async()=>{
 A.equal(await projetar([]),null);A.equal(await projetar(null),null);
});
proj('duas chaves iguais após normalização invalidam a projeção',async()=>{
 A.equal(await projetar([{numero:901},{numero:' 901 ',dataEntrega:'2028-03-01'}]),null);
});
proj('chaves inválidas não contaminam os números de uma carteira válida',async()=>{
 const e=await novoERP();
 for(const numero of [null,'','__proto__','A-2','9'.repeat(21)]){
  A.equal(e.run('prazosCarteira211('+JSON.stringify({remotas:[{numero:'901'},{numero}]})+',"teste")'),null);
 }
});
proj('situações válidas são preservadas para distinguir atrasos das ordens concluídas',async()=>{
 const e=await novoERP();
 e.run('erpGet=async u=>({PRODUCAO:[{numero:901,data_entrega:"2028-02-29"}],PENDENTE:[{numero:902}],PAUSADO:[{numero:903}],CONCLUIDO:[{numero:904,data_entrega:"2028-02-26"}]})[new URL(u).searchParams.get("status")]');
 const r=structuredClone(await e.run('buscarCarteira("https://teste.invalid","demo",{},"2028-03-01").then(c=>prazosCarteira211(c,"'+iso()+'"))'));
 A.deepEqual(r,{...datas({901:'2028-02-29',902:'',903:'',904:'2028-02-26'}),situacoes:{901:'PRODUCAO',902:'PENDENTE',903:'PAUSADO',904:'CONCLUIDO'}});
});
proj('com situação inválida ou ausente, o mapa parcial de situações não é publicado',async()=>{
 for (const statusCarteira of [undefined,'FORA',null,'__proto__']){
  const r=await projetar([{numero:'901',statusCarteira:'CONCLUIDO'},{numero:'902',statusCarteira}]);
  A.deepEqual(r,datas({901:'',902:''}));
 }
});
proj('a mesma ordem repetida no mesmo status não cria ambiguidade',async()=>{
 const e=await novoERP();
 e.run('erpGet=async u=>new URL(u).searchParams.get("status")==="PENDENTE"?[{numero:901},{numero:901}]:[]');
 const r=structuredClone(await e.run('buscarCarteira("https://teste.invalid","demo",{},"2028-03-01").then(c=>prazosCarteira211(c,"'+iso()+'"))'));
 A.deepEqual(r,{...datas({901:''}),situacoes:{901:'PENDENTE'}});
});
proj('em transição, não duplica a ordem nem assume se o prazo vencido é um atraso',async()=>{
 const e=await novoERP();
 e.run('erpGet=async u=>({PRODUCAO:[{numero:901,data_entrega:"2028-02-29"}],PENDENTE:[{numero:902}],PAUSADO:[{numero:903}],CONCLUIDO:[{numero:901},{numero:904}]})[new URL(u).searchParams.get("status")]');
 const r=structuredClone(await e.run('buscarCarteira("https://teste.invalid","demo",{},"2028-03-01").then(c=>prazosCarteira211(c,"'+iso()+'"))'));
 A.deepEqual(r,{...datas({901:'2028-02-29',902:'',903:'',904:''}),statusAmbiguo212:true});
});
proj('se uma situação falhar, o coletor conserva o que recebeu mas não gera indicadores parciais',async()=>{
 const e=await novoERP();
 e.run('erpGet=async u=>{const s=new URL(u).searchParams.get("status");if(s==="PAUSADO")throw Error("indisponível");return s==="PENDENTE"?[{numero:901}]:[]}');
 const r=structuredClone(await e.run('buscarCarteira("https://teste.invalid","demo",{},"2028-03-01").then(c=>[c.remotas.length,Object.keys(c.falhas),prazosCarteira211(c,"teste")])'));
 A.deepEqual(r,[1,['PAUSADO'],null]);
});
conc('sem qualquer origem íntegra, os indicadores ficam indisponíveis',()=>{
 A.equal(ler(null,null),null);A.equal(ler(lista({}),datas({})),null);
});
conc('a carteira comercial sozinha fornece o total, sem inventar prazos',()=>{
 A.deepEqual(ler(lista({901:'PRODUCAO',902:'PENDENTE',903:'PAUSADO',904:'CONCLUIDO'}),null),{em:agora,numeros:['901','902','903','904'],prazos:null,prazosEm:null,situacoes:{901:'PRODUCAO',902:'PENDENTE',903:'PAUSADO',904:'CONCLUIDO'}});
});
conc('a projeção integral basta quando a fonte comercial falha',()=>{
 A.deepEqual(ler(null,datas()),{em:agora,numeros:['901','902'],prazos:datas().prazos,prazosEm:agora});
});
conc('preserva o instante dos prazos anteriores quando a carteira mais nova tem os mesmos números',()=>{
 const r=ler(lista(),datas(undefined,iso(-600000)));
 A.equal(r.em,agora);A.equal(r.prazosEm,agora-600000);A.deepEqual(r.prazos,datas().prazos);
});
conc('mesmo tamanho, números diferentes, carteira comercial mais recente',()=>{
 const r=ler(lista({901:'PAUSADO',907:'PENDENTE'}),datas(undefined,iso(-1)));
 A.deepEqual(r,{em:agora,numeros:['901','907'],prazos:null,prazosEm:null,situacoes:{901:'PAUSADO',907:'PENDENTE'}});
});
conc('a carteira comercial nova pode ter diminuído, sem recuperar ordens históricas',()=>{
 const r=ler(lista({902:'PRODUCAO'}),datas(undefined,iso(-120000)));
 A.deepEqual(r.numeros,['902']);A.equal(r.prazos,null);A.equal(r.prazosEm,null);
});
conc('a projeção integral mais recente substitui a lista anterior sem unir as fontes',()=>{
 const r=ler(lista({903:'PAUSADO'},iso(-1)),datas());
 A.deepEqual(r.numeros,['901','902']);A.deepEqual(r.prazos,datas().prazos);
});
conc('espelho legado só recebe situações de uma lista integral com as mesmas chaves',()=>{
 const l=lista(undefined,iso(-100));
 A.deepEqual(ler(l,datas()).situacoes,l.ordens);
 for(const mapa of [{901:''},{901:'',903:''},{901:'',902:'',903:''}]){
  const r=ler(l,datas(mapa));
  A.equal(r.situacoes,undefined);A.deepEqual(r.prazos,mapa);
 }
 A.equal(ler(lista(undefined,iso(-7200001)),datas()).situacoes,undefined);
});
conc('a fonte mais recente decide a situação quando os estados mudam',()=>{
 const novas={901:'CONCLUIDO',902:'PENDENTE'};
 const e={...datas(),situacoes:novas};
 A.deepEqual(ler(lista(undefined,iso(-1)),e).situacoes,novas);
 A.deepEqual(ler(null,e).situacoes,novas);
 A.deepEqual(ler(lista(),{...e,em:iso(-1)}).situacoes,lista().ordens);
 A.equal(ler(lista(),e).situacoes,undefined);
 A.deepEqual(ler(lista(novas),e).situacoes,novas);
});
conc('uma nova carteira integral pode substituir chaves antigas sem misturar os dois lotes',()=>{
 const e={...datas({909:'2028-02-01'}),situacoes:{909:'CONCLUIDO'}};
 const r=ler(lista(undefined,iso(-1)),e);
 A.deepEqual(r.numeros,['909']);A.deepEqual(r.situacoes,e.situacoes);A.deepEqual(r.prazos,e.prazos);
 const empate=ler(lista(),e);A.equal(empate.situacoes,undefined);A.equal(empate.prazos,null);
});
conc('mapas inválidos ou ambíguos não ressuscitam situações anteriores',()=>{
 for(const situacoes of [null,{},[],{901:'PRODUCAO'},{901:'PRODUCAO',902:'PENDENTE',903:'CONCLUIDO'},
   {901:'PRODUCAO',903:'PAUSADO'},{901:'PRODUCAO',902:'INVALIDO'}]){
  const r=ler(lista(undefined,iso(-1)),{...datas(),situacoes});
  A.equal(r.situacoes,undefined);A.deepEqual(r.prazos,datas().prazos);
 }
 const e={...datas(),statusAmbiguo212:true};
 A.equal(ler(lista(),e).situacoes,undefined);
 A.equal(ler(lista(undefined,iso(-1)),e).situacoes,undefined);
 A.deepEqual(ler(lista(),{...e,em:iso(-1)}).situacoes,lista().ordens);
});
conc('o limite de duas horas vale para cada fonte independentemente',()=>{
 const r=ler(lista(undefined,iso(-7200000)),datas(undefined,iso(-7200001)));
 A.equal(r.em,agora-7200000);A.equal(r.prazos,null);
 A.equal(ler(lista(undefined,iso(-7200001)),null),null);
});
conc('uma fonte adiantada mais de um minuto não substitui uma leitura válida',()=>{
 const r=ler(lista(),datas({908:'2028-03-04'},iso(60001)));
 A.deepEqual(r.numeros,['901','902']);A.equal(r.prazos,null);
 A.equal(ler(null,datas(undefined,iso(60000))).em,agora+60000);
});
conc('uma situação desconhecida ou encerrada invalida a carteira comercial',()=>{
 for(const status of ['ENTREGUE','CANCELADO',null,{},'']){
  A.equal(ler(lista({901:'PENDENTE',902:status}),null),null);
 }
});
conc('recusa números impróprios, listas e chaves de objeto nos dois espelhos',()=>{
 for(const n of ['-1','123.4','123 4','<tag>','__proto__','9'.repeat(21)]){
  A.equal(ler(lista({[n]:'PRODUCAO'}),datas({[n]:''})),null);
 }
 A.equal(ler(lista(['PRODUCAO']),datas(['2028-03-01'])),null);
});
conc('um prazo malformado invalida todas as datas e preserva a carteira comercial íntegra',()=>{
 for(const d of [null,{},'1900-01-01','2027-02-29','29/02/2028','2028-02-29T13:00:00Z']){
  const r=ler(lista(),datas({901:'2028-03-01',902:d}));
  A.equal(r.prazos,null);A.deepEqual(r.numeros,['901','902']);
 }
});
conc('data de coleta inválida nunca vira uma carteira vazia',()=>{
 A.equal(ler(lista(undefined,'sem data'),datas(undefined,null)),null);
});

const empresa='impresilk',id='000101',conta='usuario-ficticio';
const tabela='painel_pcp_comercial_carteira',chave='carteira_prazos211';
async function ambiente(op={}){
 const em=new Date().toISOString(),s=vazio(empresa),papel=op.papel||'admin';
 s.piloto=true;s.versao=7;
 s.aprovadores=[{pessoaId:id,setores:['impressao'],funcao:'Coordenação'}];
 s.terminais=[{id:'posto',setores:['impressao'],ate:Date.now()+60000}];
 s.acessos=[{pessoaId:id,setorId:'impressao',executar:true}];
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 const e=await edge('pcp-mubisys',{
  pcp_fluxo:[{id:'linha',empresa,estado:s,revisao:s.versao}],
  acesso_papel:[{sistema:'pcp',papel,ativo:true,conta_id:'A',login:conta}],
  acesso_conta:[{id:'A',usuario:conta,id_pessoa:id,tipo:'pessoa',ativo:true}],
  pcp_fluxo_postos:[{empresa,terminal:'posto',prova:await digest('teste'),sessao:await digest('local'),validade:Date.now()+60000,pessoa:id,revisao:1}],
  [tabela]:[{...lista(undefined,em),privado:'sigilo-teste'}],
  pcp_meta:[{chave:'outra',valor:datas({999:'2028-03-01'},em)},{chave,valor:{...datas(undefined,em),privado:'sigilo-teste'}}],
  painel_cache:[{chave:'ordens',valor:[],atualizado_em:em}]
 });
 const consultas=[],sb=e.cliente,from=sb.from.bind(sb);
 sb.storage={from:()=>({})};
 sb.from=t=>{
  if(t===tabela||t==='pcp_meta'){
   consultas.push(t);
   if(op.falha===t)throw Error('fonte de teste indisponível');
   if(op.erro===t){
    const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({error:{message:'indisponível'},data:e.db[t].at(-1)})};
    return q;
   }
  }
  return from(t);
 };
 sb.rpc=async f=>{
  if(f==='acesso_revogado')return {data:!!op.revogado};
  if(['pcp_fluxo_candidatas209','pcp_fluxo_candidatas'].includes(f))return {data:{em,ordens:[]}};
  if(f==='pcp_fluxo_catalogo209')return {data:[{id:'teste',fonte:'estudo',ativo:true,passos:[]}]};
  throw Error('RPC de teste inesperada: '+f);
 };
 const dep={sb,empresa,piloto:true,produtos209:op.produtos209!==false,fontes:{},cracha:{sis:'pcp',sub:conta,papel},
  rh:async()=>[{idPessoa:id,empresa:'Impresilk',statusId:'ativo',nome:'Pessoa fictícia'}],cfg:async()=>null};
 return {db:e.db,consultas,em,rodar:(req={op:'ler'})=>atenderFluxo(req,dep)};
}
for(const papel of ['admin','pcp']){
 api(papel+' recebe carteira sem depender da seleção de candidatas nem alterar a oficina',async()=>{
  const {rodar,db,consultas}=await ambiente({papel}),antes=structuredClone(db);
  const v=await rodar();
  A.equal(v.s.fontes.ordens,0);A.deepEqual(v.s.fontes.carteira211.numeros,['901','902']);
  A.deepEqual(v.s.fontes.carteira211.prazos,datas().prazos);
  A.equal(JSON.stringify(v).includes('sigilo-teste'),false);
  A.deepEqual(consultas.sort(),[tabela,'pcp_meta'].sort());A.deepEqual(db,antes);
 });
}
api('sem permissão de gestão ou PCP, um aprovador vê apenas seu recorte',async()=>{
 const {rodar,consultas}=await ambiente({papel:'consulta'});
 const resposta=await rodar();A.equal(resposta.ctx.aprova,true);
 A.equal(resposta.s.fontes?.carteira211,undefined);A.deepEqual(consultas,[]);
});
api('o posto autorizado não consulta as duas tabelas do indicador',async()=>{
 const {rodar,consultas}=await ambiente();
 const resposta=await rodar({op:'ler',terminal:'posto',prova:'teste',sessao:'local'});
 A.equal(resposta.ctx.posto,true);A.equal(resposta.s.fontes?.carteira211,undefined);A.deepEqual(consultas,[]);
});
api('a conta pessoal revogada é barrada antes de ler a carteira',async()=>{
 const {rodar,consultas}=await ambiente({revogado:true});
 await A.rejects(rodar(),e=>e.status===403);A.deepEqual(consultas,[]);
});
api('a rota do mapa e a consulta histórica da v210 não disparam o indicador',async()=>{
 const {rodar,consultas,em}=await ambiente();
 const mapa=await rodar({op:'mapa',organizacao210:true});A.ok(mapa.mapa.length);
 const hist=await rodar({op:'carteira210',versao:7,em:Date.parse(em)});
 A.deepEqual(hist.ordens,[]);A.equal(hist.carteira211,undefined);A.deepEqual(consultas,[]);
});
api('o fluxo legado continua sem usar as fontes de prazos',async()=>{
 const {rodar,consultas}=await ambiente({produtos209:false});
 const v=await rodar();A.equal(v.s.fontes.carteira211,undefined);A.deepEqual(consultas,[]);
});
api('erro do banco com uma resposta residual não aproveita os prazos',async()=>{
 const {rodar}=await ambiente({erro:'pcp_meta'});
 const r=(await rodar()).s.fontes.carteira211;
 A.equal(r.prazos,null);A.deepEqual(r.numeros,['901','902']);
});
api('falha no espelho comercial permite usar o lote integral validado',async()=>{
 const {rodar}=await ambiente({falha:tabela});
 const r=(await rodar()).s.fontes.carteira211;
 A.deepEqual(r.prazos,datas().prazos);
});
api('indisponibilidade simultânea das fontes auxiliares mantém a oficina acessível',async()=>{
 const {rodar}=await ambiente({falha:tabela,erro:'pcp_meta'});
 const r=await rodar();
 A.equal(r.s.versao,7);A.equal(r.s.fontes.carteira211,undefined);
});
api('salvar o rascunho de estrutura não grava a projeção de O.S. no estado persistido',async()=>{
 const {rodar,db}=await ambiente();
 const catalogo=base();catalogo.setores.find(s=>s.id==='impressao').nome='Impressão de ensaio';
 const antes=structuredClone(db.pcp_meta);
 const resposta=await rodar({op:'executar',cmd:{tipo:'estrutura.salvar',versao:0,versaoFluxo:7,evento:crypto.randomUUID(),catalogo}});
 A.deepEqual(resposta.s.fontes.carteira211.numeros,['901','902']);
 A.equal(db.pcp_fluxo[0].revisao,8);A.equal(db.pcp_fluxo[0].estado.fontes,undefined);
 A.deepEqual(db.pcp_meta,antes);A.equal(JSON.stringify(db.pcp_fluxo).includes('carteira211'),false);
});

conc('leituras simultâneas divergentes preservam só o total comercial',()=>{
 const r=ler(lista(),datas({980:'2028-03-01'}));
 A.deepEqual(r,{em:agora,numeros:['901','902'],prazos:null,prazosEm:null});
});

// Executa a entrada real da sincronização. O banco da bancada identifica por id,
// enquanto pcp_meta usa a chave. Por isso emulamos aqui o dicionário dessa tabela.
async function importar(opcao){
 const e=await novoERP();
 e.run('globalThis.metas={mubisys:{publicKey:"demo",accessToken:"exemplo"},carteira_prazos211:{em:"anterior",prazos:{980:"2028-02-28"}}};'+
 'getMeta=async k=>metas[k]||null;setMeta=async(k,v)=>{metas[k]=v};'+
 'erpGet=async u=>{const s=new URL(u).searchParams.get("status");'+
 (opcao==='parcial'?'if(s==="PAUSADO")throw Error("falha simulada");':'')+
 'return s==="PRODUCAO"?[{numero:901,data_entrega:"29/02/2028",cliente:"Exemplo privado"}]:[]}');
 if(opcao==='erroAuxiliar')e.run('setMeta=async(k,v)=>{if(k==="carteira_prazos211")throw Error("falha simulada");metas[k]=v}');
 const resposta=await e.call({action:'importar'});
 return {resposta,metas:structuredClone(e.run('metas')),db:e.db};
}
proj('a sincronização completa atualiza a projeção privada sem retorná-la na resposta',async()=>{
 const {resposta,metas}=await importar();
 A.equal(resposta.status,200);A.equal(resposta.carteiraCompleta,true);
 A.deepEqual(metas[chave].prazos,{'901':'2028-02-29'});
 A.deepEqual(metas[chave].situacoes,{'901':'PRODUCAO'});
 A.ok(Number.isFinite(Date.parse(metas[chave].em)));
 A.equal(JSON.stringify(resposta).includes('2028-02-29'),false);
});
proj('a sincronização parcial mantém a última carteira válida intacta',async()=>{
 const {resposta,metas}=await importar('parcial');
 A.equal(resposta.status,200);A.equal(resposta.carteiraCompleta,false);
 A.equal(resposta.novas,1);A.deepEqual(metas[chave],{em:'anterior',prazos:{980:'2028-02-28'}});
});
proj('um erro ao gravar o indicador auxiliar não interrompe a importação de O.S.',async()=>{
 const {resposta,metas,db}=await importar('erroAuxiliar');
 A.equal(resposta.status,200);A.equal(resposta.carteiraCompleta,true);A.equal(resposta.novas,1);
 A.equal(db.pcp_registros.filter(x=>x.colecao==='os').length,1);A.equal(metas[chave].em,'anterior');
});

api('só baixa o recorte atual ao abrir e mantém a consulta histórica explícita',async()=>{
 const {rodar,db,em}=await ambiente(),b={op:'carteira210',versao:7,em:Date.parse(em)};
 db.painel_cache[0].valor=['901','903','904'].map(numero=>({numero,id:'id'+numero,empresaNome:'Impresilk C. V. Ltda',cliente:'Loja fictícia',cancelada:false}));
 A.deepEqual((await rodar({...b,numeros211:['901','901']})).ordens.map(o=>o.numero),['901']);
 A.equal((await rodar(b)).ordens.length,3);
 await A.rejects(rodar({...b,numeros211:['x']}),e=>e.status===409);
});

api('o PCP salva apenas a apresentação sem persistir recálculos, dados externos ou trocar a estrutura',async()=>{
 const {rodar,db}=await ambiente({papel:'pcp'}),antes=structuredClone(db.pcp_fluxo[0].estado);
 const colunas=(await rodar()).s.oficina210.map(k=>({id:k.id,titulo:'',oculta:false})).reverse();
 const {s}=await rodar({op:'executar',cmd:{tipo:'quadro.apresentacao',versaoFluxo:7,evento:crypto.randomUUID(),colunas}});
 A.deepEqual(s.quadro211,colunas);
 const {versao,historico,eventos,quadro211,...resto}=db.pcp_fluxo[0].estado;
 A.equal(versao,8);A.deepEqual(quadro211,colunas);A.equal(historico.length,1);A.equal(eventos.length,1);
 for(const k of ['versao','historico','eventos','pessoas','maquinas','pedidos','equipes','veiculos','evidencias'])delete antes[k];
 A.deepEqual(resto,antes);
});

function antigas212(db){
 const numero='901',cliente='Empresa fictícia',vendedor='Equipe',data='2027-01-01';
 const x={numero,cliente,vendedor,data,valor:30,id:'erp-a',empresaNome:'Impresilk C. V. Ltda',tipo:'Normal',cancelada:false,
  itens:[{produto:'Lona',modelo:'Lisa',quantidade:1,valorTotal:30}]};
 const p={colecao:'os',id:'pcp-a',atualizado_em:'2021-01-01',apagado:false,registro:{numero,cliente,vendedor,dataEntrada:data,
  valorTotal:30,statusERP:'PRODUCAO',origemMubisys:true,itens:[{uid:'linha',descricao:'Lona',qtde:1,pronto:false,subtotal:30}]}};
 db.painel_cache[0].valor.push(x);db.pcp_registros.push(p);
 return {x,p};
}
api('v212 revalida antiga em produção sem gravar na origem e sem expor os totais',async()=>{
 const {db,rodar}=await ambiente();antigas212(db);
 const antes=structuredClone(db),{s}=await rodar();
 A.equal(s.pedidos.length,1);A.equal(s.pedidos[0].itens[0].contexto.produto,'Lona');
 A.deepEqual(s.fontes.bloqueios212.linhas,[]);A.equal(JSON.stringify(s.pedidos).includes('subtotal'),false);
 A.deepEqual(db,antes);
});
api('v212 a ordem bloqueada não é candidata e não expõe o cliente',async()=>{
 const {db,rodar}=await ambiente();const {x}=antigas212(db);x.itens.push({...x.itens[0]});
 const {s}=await rodar(),linhas=s.fontes.bloqueios212.linhas;
 A.equal(s.pedidos.length,0);A.equal(linhas.length,1);A.equal(linhas[0].codigo,'itens');
 A.deepEqual(Object.keys(linhas[0]).sort(),['codigo','motivo','numero','proximo']);
 A.ok(!JSON.stringify(linhas).includes(x.cliente));
});
api('v212 repetições por número ou ID em qualquer data impedem a recuperação',async()=>{
 for(const caso of ['pcp','numero','id']){
  const {db,rodar}=await ambiente(),{x,p}=antigas212(db);
  if(caso==='pcp')db.pcp_registros.push({...p,id:'outra'});
  else db.painel_cache[0].valor.push({...x,...(caso==='numero'?{id:'outro'}:{numero:'998'})});
  const {s}=await rodar();A.equal(s.pedidos.length,0);A.equal(s.fontes.bloqueios212.linhas[0].codigo,'duplicada');
 }
});
api('v212 uma fotografia diferente não publica fila falsa nem ressuscita a antiga',async()=>{
 const {db,rodar}=await ambiente();antigas212(db);db.painel_cache[0].atualizado_em=iso();
 const {s}=await rodar();A.equal(s.pedidos.length,0);A.equal(s.fontes.bloqueios212,undefined);
});
api('v212 não reabre uma antiga se a situação do Mubi mudou',async()=>{
 for(const status of ['CONCLUIDO','PENDENTE','PAUSADO']){
  const {db,rodar}=await ambiente();antigas212(db);db[tabela][0].ordens['901']=status;
  const {s}=await rodar();A.equal(s.pedidos.length,0);A.deepEqual(s.fontes.bloqueios212.linhas,[]);
 }
});

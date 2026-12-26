'use strict';
// O motor gera uma carteira fictícia. Renderização e cliques rodam sem rede ou gravação.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {vazio,visao,perfil,aplicar}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const fonte=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const programa=new vm.Script(fonte.replace(/\}\)\(\);\s*$/,[
 'abrir=r=>{rota=r}; render=()=>{};',
 'Object.assign(globalThis,{ui,acao,controleCampo214,mostrar(id){',
 ' osId=id;rota=id?"quadro":"carteira";',
 ' const ts=id&&!ui.s.setores214?ui.s.tarefas.filter(t=>t.osId===id):ui.s.tarefas;',
 ' return quadro(ts,ui.s.os.find(o=>o.id===id));',
 '}});})();'
].join('\n')));
function carteira(){
 let s=vazio('exemplo');s.piloto=true;
 s.pessoas=['pcp','admin'].map((papel,i)=>({id:'00000'+(i+1),nome:'Pessoa de teste '+i,papel,ativo:true}));
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 s.maquinas=[{id:'m',nome:'Roland SG-540',uso:'impressao',disponivel:false,setores:[]}];
 s.os=['A','B'].map(id=>({id,numero:'TESTE '+id,cliente:'Fictício',itens:[
  {id:'i',nome:'Peça',qtd:2},{id:'j',nome:'Letra',qtd:1}]}));
 for(const [osId,itemId,passos] of [
  ['A','i',['impressao','meio-corte','laminacao','refile']],
  ['A','j',['router','pintura','montagem-letras']],
  ['B','i',['impressao']]
 ])s=aplicar(s,{tipo:'os.caminho',osId,itemId,passos,saida:'pronto',versaoFluxo:s.versao,
  evento:'teste-painel-'+s.versao},perfil(s,s.pessoas[0],6000));
 s.os[0].caminhos[0].ficha209={grupo:'Placa de ACM'};
 return s;
}
const origem=carteira();
function tela(pessoa=0){
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document,setInterval(){}};
 programa.runInNewContext(env);
 const base=structuredClone(origem),data=visao(base,perfil(base,base.pessoas[pessoa],6000));
 Object.assign(env.ui,data);
 const {s,ctx}=data;
 let atual='A';
 const mostrar=(id=atual)=>env.mostrar(atual=id);
 const clicar=async(op,id)=>{await env.acao(op,id);return mostrar()};
 mostrar();
 return {s,ctx,mostrar,clicar,campo:env.controleCampo214};
}
const cards=html=>Array.from(html.matchAll(/data-cartao="([^"]+)"/g),m=>m[1]);
const coluna=(html,id)=>html.match(new RegExp('<section [^>]*data-etapa214="'+id+'"[^>]*>[\\s\\S]*?</section>'))?.[0]||'';
const resumo=(html,id)=>html.match(new RegExp('<button [^>]*data-key="'+id+'" class="s214-resumo"[^>]*>[\\s\\S]*?</button>'))?.[0]||'';
const ids=tt=>tt.map(t=>t.id).sort();
test('Painéis · todos os setores abrem as etapas cadastradas, inclusive filas vazias, sem criar cartões',async()=>{
 const {s,clicar}=tela(),antes=structuredClone(s);
 for(const setor of s.setores214){
  await clicar('setor',setor.id);
  const html=await clicar('modo214','etapas');
  A.deepEqual(Array.from(html.matchAll(/data-etapa214="([^"]+)"/g),m=>m[1]),setor.etapas.map(e=>e.id),setor.nome);
  const esperados=setor.etapas.flatMap(e=>e.ids).filter(id=>s.tarefas.some(t=>t.osId==='A'&&t.id===id));
  A.deepEqual(cards(html).sort(),esperados.sort(),setor.nome);
 }
 A.deepEqual(s,antes);
});
test('Painéis · conta os itens por O.S., sem somar etapas, cópias de um cartão ou ordens encerradas',()=>{
 const {s,mostrar}=tela(),daA=s.tarefas.filter(t=>t.osId==='A');
 s.tarefas.push({...daA[0]},{...daA[0],id:'cancelada',itemId:'outro',estado:'cancelada'});
 const html=mostrar();
 A.match(html,/>2 serviços nesta O\.S\.</);
 A.match(html,/>Letras · 1</);A.match(html,/>Placas e Fachadas · 1</);
 A.match(resumo(html,'acabamento'),/<b>1<\/b>.*0 de 3 etapas concluídas/);
 A.deepEqual(cards(html).sort(),ids(daA));
 A.match(mostrar(''),/>3 serviços nas O\.S\. abertas</);
 s.os[1].encerrada=true;
 A.deepEqual(cards(mostrar()).sort(),ids(daA));
 A.match(mostrar(),/>2 serviços nas O\.S\. abertas</);
});
test('Painéis · uma previsão com pré-requisitos não inicia o relógio de espera',async()=>{
 const {s,mostrar,clicar}=tela(),[a,b]=s.tarefas.filter(t=>t.area210==='acabamento');
 A.equal(a.estado,'prevista');A.equal(a.liberacao213.estado,'pendente');
 A.match(resumo(mostrar(),'acabamento'),/Prevista · Laminação/);
 A.doesNotMatch(resumo(mostrar(),'acabamento'),/Espera · /);
 b.estado='espera';b.tempo.espera=60000;
 A.match(resumo(mostrar(),'acabamento'),/Espera · Refile/);
 const html=await clicar('setor','acabamento');
 A.match(coluna(html,'laminacao'),/data-situacao214="aberta"/);
 A.match(coluna(html,'refile'),/data-situacao214="espera"/);
 A.deepEqual(cards(coluna(html,'laminacao')),[a.id]);A.deepEqual(cards(coluna(html,'refile')),[b.id]);
 A.match(coluna(html,'ilhos'),/Fila vazia/);
 A.deepEqual(cards(await clicar('filtro','espera')),[b.id]);
 A.deepEqual(cards(await clicar('filtro','prevista')).sort(),ids(s.tarefas.filter(t=>t.area210==='acabamento'&&t!==b)));
});
test('Painéis · Letras e Placas apontam para as filas originais e respeitam o item',async()=>{
 const {s,clicar}=tela(),antes=structuredClone(s);
 const html=await clicar('setor','familia-letras');
 A.match(html,/1 serviço · 0 de 4 etapas concluídas/);
 A.match(html,/Abrir Pintura/);A.match(html,/Filas responsáveis/);
 A.deepEqual(cards(html).sort(),ids(s.tarefas.filter(t=>t.itemId==='j')));
 A.deepEqual(cards(await clicar('setor','pintura')),cards(coluna(html,'pintura')));
 const placas=await clicar('setor','familia-placas');
 A.deepEqual(cards(placas).sort(),ids(s.tarefas.filter(t=>t.osId==='A'&&t.itemId==='i')));
 A.deepEqual(cards(coluna(placas,'acabamento')).sort(),ids(s.tarefas.filter(t=>t.area210==='acabamento'&&!t.conferencia)));
 A.deepEqual(s,antes);
});
test('Painéis · máquinas e etapas de Impressão usam as mesmas tarefas com os mesmos filtros',async()=>{
 const {s,clicar}=tela(),tt=s.tarefas.filter(t=>t.osId==='A'&&t.area210==='impressao');
 tt[0].maquinaPlanejadaId='m';
 const maquinas=await clicar('setor','impressao');
 A.match(maquinas,/data-fila-id="m"/);A.deepEqual(cards(maquinas).sort(),ids(tt));
 const html=await clicar('modo214','etapas');
 A.deepEqual(cards(coluna(html,'impressao')),[tt[0].id]);A.deepEqual(cards(coluna(html,'recorte')),[tt[1].id]);
 A.doesNotMatch(html,/data-fila-id=/);
 tt[1].estado='concluida';tt[1].revisar=true;
 A.deepEqual(cards(await clicar('filtro','revisao')),[tt[1].id]);
 A.deepEqual(cards(await clicar('modo214','maquinas')),[tt[1].id]);
 A.deepEqual(cards(await clicar('filtro','concluida')),[]);
 A.match(await clicar('retornar-fila'),/2 serviços nesta O\.S\./);
 A.match(await clicar('setor','impressao'),/data-fila-id="m"/);
});
test('Painéis · o progresso separa revisão de etapa concluída e respeita o nome do quadro',async()=>{
 const {s,mostrar,clicar}=tela(),tt=s.tarefas.filter(t=>t.area210==='acabamento');
 s.quadro211=[{id:'acabamento',titulo:'Finalização',oculta:true}];
 for(const t of tt)t.estado='concluida';
 tt[1].revisar=true;
 const cartao=resumo(mostrar(),'acabamento');
 A.match(cartao,/Finalização/);A.match(cartao,/Revisar · Refile/);A.match(cartao,/2 de 3 etapas concluídas/);
 const html=await clicar('setor','acabamento');
 A.match(html,/<h2>Finalização<\/h2>/);A.match(html,/1 serviço · 2 de 3 etapas concluídas/);
 A.deepEqual(cards(await clicar('filtro','concluida')).sort(),ids(tt.filter(t=>!t.revisar)));
 tt[1].revisar=false;
 A.match(resumo(await clicar('retornar-fila'),'acabamento'),/Concluído.*3 de 3 etapas concluídas/);
});
test('Painéis · projeção desatualizada mantém a fila atual, sem duplicar referências ou perder legados',async()=>{
 const {s,clicar}=tela(),tt=s.tarefas.filter(t=>t.area210==='acabamento');
 const etapas=s.setores214.find(g=>g.id==='acabamento').etapas;
 etapas[0].ids.push(tt[0].id,'inexistente');etapas[1].ids.push(tt[0].id);
 tt[1].area210='pintura';
 s.tarefas.push({...tt[0],id:'historica'});
 const html=await clicar('setor','acabamento');
 A.deepEqual(cards(html).sort(),[tt[0].id,tt[2].id,'historica'].sort());
 A.deepEqual(cards(coluna(html,'outras214')),['historica']);
 A.deepEqual(cards(coluna(await clicar('setor','pintura'),'outras214')),[tt[1].id]);
});
test('Painéis · o PCP e a gestão consultam, só o PCP configura, e posto e aprovação não recebem atalhos',()=>{
 const p=tela(),g=tela(1);
 A.match(p.mostrar(),/Configurar quadro/);A.match(g.mostrar(),/s214-nav/);
 A.doesNotMatch(g.mostrar(),/Configurar quadro/);
 Object.assign(p.ctx,{posto:true});
 A.doesNotMatch(p.mostrar(),/s214-nav|familia-letras|Configurar quadro/);
 Object.assign(p.ctx,{posto:false,pcp:false,aprova:true});
 A.doesNotMatch(p.mostrar(),/s214-nav|familia-letras|Configurar quadro/);
});
test('Painéis · o quadro anterior mantém máquinas e cartões quando o servidor ainda não envia setores214',async()=>{
 const {s,mostrar,clicar}=tela();
 delete s.setores214;
 const html=mostrar();
 A.doesNotMatch(html,/s214-nav|familia-letras/);A.match(html,/v210-jump/);
 const impressao=await clicar('setor','impressao');
 A.match(impressao,/data-fila-id="m"/);A.doesNotMatch(impressao,/modo214/);
 A.deepEqual(cards(impressao).sort(),ids(s.tarefas.filter(t=>t.osId==='A'&&t.area210==='impressao')));
});
const instante=seg=>({em:1800000000000+seg*1000,por:'000001'});
function instalacao(pessoa){
 const {s,ctx,campo}=tela(pessoa),o=s.os[0];
 o.cliente='<cliente>';
 const ref={osId:o.id,itemId:'i'},v={...ref,id:'v',simulacao:true,destino:'instalacao',nome:'<nome>',qtd:1,
  data:'2027-01-02',inicio:'08:00',fim:'10:00',local:'<local>',escala:{equipe:'<equipe>',veiculo:'<veiculo>'}};
 const r={...ref,etapa:'programada',planos:['v'],visitas:[],pendencias:['<alerta>','<detalhe>']};
 const a={...ref,id:v.id,pre:['cliente','local','produto','equipe','kit','seguranca'],notaPre:'</textarea><nota>',antes:instante(0)};
 const l={...ref,nome:v.nome,qtd:2,livre:0,pronta:true};
 s.instalacao214=[r];s.resumoSaidas208.linhas=[l];s.saidas208=[v];s.controles214=[a];
 return {s,ctx,v,a,r,l,painel:()=>campo.painel(s,ctx,o,'Agenda anterior'),ficha:()=>campo.ficha(s,ctx,v)};
}
test('Instalação · duas visitas e uma assistência seguem no mesmo item, sem cruzar O.S. nem plano cancelado',()=>{
 const {s,v,r,painel}=instalacao();
 for(const d of [{id:'outra'},{id:'assist',assistencia:v.id},{id:'cancelada',cancelada:true},{id:'externa',osId:'B'}]){
  s.saidas208.push({...v,...d});r.planos.push(d.id);
 }
 const html=painel();
 A.equal((html.match(/data-item214=/g)||[]).length,1);
 A.equal((html.match(/class="i214-visita"/g)||[]).length,3);
 A.match(html,/Assistência/);A.match(html,/Agenda · 1/);
 A.doesNotMatch(html,/data-key="(externa|cancelada)"/);
 for(const k of ['cliente','nome','local','equipe','veiculo','alerta','detalhe'])A.ok(html.includes('&lt;'+k+'&gt;'));
 A.match(html,/simulação/);A.match(html,/Agenda anterior/);
});
test('Instalação · o PCP confere antes, cronometra, avalia e solicita nova ida sem recontar serviço',()=>{
 const {a,l,ficha,painel}=instalacao();
 A.match(ficha(),/data-fx="pre214"/);A.match(ficha(),/data-fx="iniciar214"/);
 A.doesNotMatch(ficha(),/<nota>/);A.match(ficha(),/&lt;nota&gt;/);
 l.materiaisPendentes=true;A.doesNotMatch(ficha(),/iniciar214/);l.materiaisPendentes=false;
 a.inicio=instante(1);
 A.match(ficha(),/terminar214/);A.doesNotMatch(ficha(),/iniciar214|pos214/);A.match(painel(),/Cronometrando/);
 a.fim=instante(3724);
 A.match(ficha(),/1 h 2 min 3 s/);A.match(ficha(),/pos214/);A.match(painel(),/1 h 2 min 3 s/);
 Object.assign(a,{depois:instante(3725),qualidade:2,retorno:true,notaPos:'<rever>'});
 A.match(painel(),/Nova ida · 1/);A.match(painel(),/Retorno solicitado/);
 A.match(painel(),/&lt;rever&gt;/);A.match(ficha(),/&lt;rever&gt;/);
 A.doesNotMatch(painel(),/Programar nova ida/);l.livre=1;A.match(painel(),/Programar nova ida · 1 un/);
});
test('Instalação · Gestão vê a conferência e a duração, sem edição antes, durante ou após o serviço',()=>{
 const {a,l,painel,ficha}=instalacao(1);
 l.livre=1;
 A.match(painel(),/Ver conferência/);A.doesNotMatch(painel(),/Acompanhar visita|Programar nova ida/);
 for(const dados of [{},{inicio:instante(1)},{fim:instante(62)},{depois:instante(63),qualidade:5,retorno:false}]){
  Object.assign(a,dados);A.doesNotMatch(ficha(),/<(button|input|select|textarea)\b/);
 }
 A.match(ficha(),/1 min 1 s/);A.match(ficha(),/Nota 5\/5/);
});
test('Instalação · revisão impede edição, posto e servidor anterior mantêm a agenda anterior',()=>{
 const {s,r,ctx,l,painel,ficha}=instalacao();
 r.etapa='revisar';l.livre=1;
 A.match(painel(),/Revisar · 1/);A.doesNotMatch(painel(),/Acompanhar visita|Programar nova ida/);
 A.doesNotMatch(ficha(),/<(button|input|select|textarea)\b/);
 ctx.posto=true;A.equal(painel(),'Agenda anterior');
 ctx.posto=false;delete s.instalacao214;A.equal(painel(),'Agenda anterior');
});

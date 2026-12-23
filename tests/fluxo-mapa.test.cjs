'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function preparar(ctx={gestao:true}){
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,mostraMapa,mapaEmpresa,mapaSetores,setoresTela,iniciar,barraTitulo,acessos,detalheEquipe,detalhe(id){rota="setores";filaSetor=id;return filaDaEmpresa()},ver(t,origem){ramo=origem;return tarefa(t)}});})();'),env);
 env.ui.ctx=ctx;
 env.ui.s={piloto:true,os:[],setores:[{id:'impressao'},{id:'acabamento'}],maquinas:[],tarefas:[]};
 return env;
}
test('Mapa após entrada de gestão, PCP, posto ou aprovador, restrito ao piloto',()=>{
 for(const ctx of [{gestao:true},{pcp:true},{posto:true},{aprova:true}])assert.equal(preparar(ctx).mostraMapa(),true);
 for(const ctx of [null,{}])assert.equal(preparar(ctx).mostraMapa(),false);
 const e=preparar();e.ui.s.piloto=false;assert.equal(e.mostraMapa(),false);
});
test('17 setores e 20 filas distintas, com 35 áreas de consulta sem contagem ou ações operacionais',()=>{
 const e=preparar(),antes=JSON.stringify(e.ui.s),html=e.setoresTela();
 assert.equal(e.mapaEmpresa.filter(k=>k.tipo==='Setor').length,17);
 assert.equal(e.mapaEmpresa.filter(k=>k.tipo==='Fila').length,20);
 assert.equal(new Set(e.mapaEmpresa.map(k=>k.id)).size,37);
 assert.equal((html.match(/data-fx="mapa-setor"/g)||[]).length,37);
 assert.equal((html.match(/Só consulta/g)||[]).length,35);
 assert.equal((html.match(/aria-label="0 cartões"/g)||[]).length,2);
 for(const k of e.mapaEmpresa.filter(k=>!e.ui.s.setores.some(s=>s.id===k.id))){
  const d=e.detalhe(k.id);
  assert.match(d,/Só consulta/);
  assert.doesNotMatch(d,/Fila vazia|<form|Etapas abertas|data-fx="(?!nav")/);
 }
 assert.equal(JSON.stringify(e.ui.s),antes);
});
test('Contagem do piloto ignora cancelamentos, etapas finalizadas, setores externos e O.S. encerradas',()=>{
 const e=preparar(),s=e.ui.s;
 s.os=[{id:'aberta'},{id:'fechada',encerrada:true}];
 s.tarefas=['fila','espera','retrabalho','concluida','cancelada'].map(estado=>({osId:'aberta',estado,setorId:'impressao',tempo:{espera:86400000}}));
 s.tarefas.push({osId:'fechada',estado:'fila',setorId:'impressao'},{osId:'aberta',estado:'fila',setorId:'recorte'});
 const html=e.mapaSetores('Impressão');
 assert.match(html,/3 cartões/);assert.match(html,/2 em espera ou retrabalho · 1 dia/);
 assert.match(e.mapaSetores('Acabamento'),/Piloto · Fila vazia/);
 s.setores=[];
 assert.doesNotMatch(e.setoresTela(),/Fila vazia|aria-label="\d+ cartões"/);
});
test('Busca por máquina e área sem acentos e exibição segura do nome da máquina',()=>{
 const e=preparar();
 e.ui.s.maquinas=[{nome:'Máquina <Teste>',setores:['impressao'],uso:'recorte',disponivel:false}];
 assert.match(e.mapaSetores('ACRILICOS'),/Acrílicos/);
 assert.match(e.mapaSetores('maquina <teste>'),/data-key="recorte"/);
 assert.match(e.detalhe('recorte'),/Máquina &lt;Teste&gt; · Sem liberação/);
 assert.match(e.mapaSetores('xyz9876'),/Nenhum setor encontrado/);
});
test('Atalho #setores aguarda a aplicação autenticada e respeita o cancelamento da navegação',()=>{
 for(const mudou of [false,true]){
  const e=preparar();
  let oculto=true,autenticado=false,cliques=0,observador,encerrou=false;
  const els={app:{classList:{contains:()=>oculto}},'fx-gestao':{click:()=>cliques++}};
  e.document.getElementById=id=>els[id];e.location.hash='#setores';
  e.AUTH={cracha:()=>autenticado};
  e.MutationObserver=class{constructor(fn){observador=fn}observe(){}disconnect(){encerrou=true}};
  e.iniciar();assert.equal(cliques,0);
  oculto=false;observador();assert.equal(cliques,0);
  if(mudou)e.location.hash='';
  autenticado=true;observador();assert.equal(cliques,mudou?0:1);assert.equal(encerrou,true);
 }
});
test('Uma etapa do piloto aberta pelo mapa é somente leitura mesmo para PCP',()=>{
 const e=preparar({pcp:true}),s=e.ui.s;
 s.os=[{id:'a',numero:'123',itens:[{id:'i',nome:'Placa'}]}];
 s.pranchas=[];s.pessoas=[];
 const t={id:'t',osId:'a',itemId:'i',grupo:'Produção',nome:'Imprimir',qtd:1,setorId:'impressao',estado:'fila',tempo:{espera:0},destino:[]};
 s.tarefas=[t];
 const html=e.detalhe('impressao');
 assert.match(html,/O.S. 123/);
 assert.doesNotMatch(html,/draggable/);
 const detalhe=e.ver(t,'setores');
 assert.match(detalhe,/Voltar ao setor/);
 assert.doesNotMatch(detalhe,/<form|data-fx="(?!voltar")/);
 assert.match(e.ver(t,'quadro'),/data-form="atribuir"/);
});
test('Posto e aprovador consultam todos os setores, sem contagens parciais, ações ou nomes de outros usuários',()=>{
 for(const ctx of [{posto:true,executar:['t'],conferir:['t']},{aprova:true}]){
  const e=preparar(ctx),s=e.ui.s;
  s.setores=[{id:'impressao'}];s.maquinas=[{id:'m',nome:'Privada'}];
  s.os=[{id:'a',numero:'987',itens:[]}];
  s.tarefas=[{id:'t',osId:'a',nome:'Detalhe protegido',estado:'fila',setorId:'impressao',tempo:{},destino:[]}];
  s.pranchas=[];
  assert.match(e.barraTitulo(),/data-key="setores"/);
  assert.doesNotMatch(e.barraTitulo(),/data-key="acessos"/);
  const html=e.setoresTela();
  assert.equal((html.match(/data-fx="mapa-setor"/g)||[]).length,37);
  assert.doesNotMatch(html,/Fila vazia|Em espera|Etapas do piloto|Privada|987|Detalhe protegido|cartões/);
  for(const k of e.mapaEmpresa)assert.doesNotMatch(e.detalhe(k.id),/Privada|987|Detalhe protegido|data-fx="(?!nav")|<form/);
  assert.doesNotMatch(e.ver(s.tarefas[0],'setores'),/data-fx="(finalizar|retrabalho)"/);
  if(ctx.posto)assert.match(e.ver(s.tarefas[0],'quadro'),/data-fx="finalizar"/);
 }
});
test('A prévia de Acessos mostra o catálogo inteiro sem expor dados de gestão',()=>{
 const e=preparar(),s=e.ui.s;
 Object.assign(s,{visitas:[],aprovadores:[],terminais:[],acessos:[],pessoas:[],qualificacoes:[]});
 const antes=JSON.stringify(s);
 assert.match(e.acessos(),/Ver como a equipe/);
 assert.equal(JSON.stringify(s),antes);
 e.ui.s=null;
 const html=e.setoresTela(true);
 assert.equal((html.match(/Só consulta/g)||[]).length,38);
 assert.match(e.mapaSetores('acrilicos',true),/Acrílicos/);
 assert.match(e.detalheEquipe('compras'),/Compras/);
 assert.doesNotMatch(html,/data-form|Liberar módulo|Fila vazia/);
});

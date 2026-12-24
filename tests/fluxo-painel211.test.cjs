'use strict';
// Cenários de demonstração. Nenhuma chamada ao ERP.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const env={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document,setInterval(){}};
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{posicao211,painelTrabalho211,planejarCaminho,ui,iniciar(){caminho=null;rota="prever-caminho"}});})();'),env);
function ordem(id,extra={}){
 return {id,origemId:id,numero:id,cliente:'Cliente '+id,itens:['a','b'].map(k=>({id:k,nome:'Produto '+k,qtd:1})),...extra};
}
const etapa=(osId,itemId='a',estado='prevista',extra={})=>({osId,itemId,estado,...extra});
function dados(){
 return {piloto:true,oficina210:[],produtos209:[],os:[ordem('sem'),ordem('parcial'),ordem('aguarda'),ordem('faz'),ordem('fim'),ordem('enc',{encerrada:true}),ordem('can',{cancelada:true})],
  tarefas:[etapa('sem','a','cancelada'),etapa('parcial'),etapa('parcial','b','cancelada'),etapa('aguarda','a','fila'),etapa('aguarda','b','espera'),etapa('faz','a','concluida'),etapa('faz','b','fila'),etapa('fim','a','concluida'),etapa('fim','b','concluida')],
  pedidos:[ordem('sem'),ordem('fim'),ordem('enc'),ordem('can'),ordem('nova',{prazo:'2027-03-01'}),ordem('bloq',{bloqueada:true}),ordem('vazia',{itens:[]})]};
}
test('Produção no topo separa cinco O.S. por roteiro e avanço, sem somar itens, baixas ou histórico',()=>{
 const s=dados(),antes=JSON.stringify(s);
 const lista=env.posicao211(s);assert.equal(lista.length,5);
 assert.deepEqual(Object.fromEntries(lista.map(x=>[x.numero,x.grupo])),{nova:'sem',sem:'sem',parcial:'parcial',aguarda:'aguarda',faz:'andamento'});
 assert.equal(lista[0].numero,'nova');assert.equal(lista.find(x=>x.numero==='parcial').nomes.join(),'Produto b');
 assert.equal(lista.filter(x=>x.fora).length,1);assert.equal(JSON.stringify(s),antes);
});
test('Abertura de uma O.S. mantém a pendência até montar o roteiro e só sai quando concluir',()=>{
 const s=dados();s.os.push({...s.pedidos[4],id:'interna'});
 const ler=()=>env.posicao211(s).filter(x=>x.numero==='nova');
 assert.equal(ler().length,1);assert.equal(ler()[0].fora,false);
 s.tarefas.push(etapa('interna'));assert.equal(ler()[0].grupo,'parcial');
 s.tarefas.push(etapa('interna','b'));assert.equal(ler()[0].grupo,'aguarda');
 s.tarefas.at(-2).estado='concluida';assert.equal(ler()[0].grupo,'andamento');
 s.tarefas.at(-1).estado='concluida';assert.equal(ler().length,0);
 s.tarefas.at(-1).revisar=true;assert.equal(ler()[0].grupo,'andamento');
});
test('O mesmo ERP não duplica a O.S. e números iguais de origens distintas não somem',()=>{
 const s=dados();s.os[0].erpId='unica';
 s.pedidos.push(ordem('outro',{erpId:'unica'}),ordem('dois',{numero:'sem'}));
 const lista=env.posicao211(s);assert.equal(lista.length,6);assert.equal(lista.filter(x=>x.numero==='sem').length,2);
});
test('O painel de planejamento é restrito e distingue uma lista vazia de uma fonte ausente',()=>{
 const s=dados();
 for(const ctx of [{posto:true,pcp:true},{aprova:true},{}])assert.equal(env.painelTrabalho211(s,ctx),'');
 for(const ctx of [{pcp:true},{gestao:true}]){
  const html=env.painelTrabalho211(s,ctx);assert.match(html,/Sem planejamento<\/span><strong>2/);
  assert.match(html,/O.S. a fazer<\/span><strong>5/);
  assert.match(env.painelTrabalho211({...s,pedidos:null},ctx),/indisponíveis/);
  assert.match(env.painelTrabalho211({...s,pedidos:[],os:[]},ctx),/fazer<\/span><strong>0/);
 }
});
test('Prévia de planejamento conserva o produto e deixa sequências alternativas recolhidas',()=>{
 const s=dados(),o=ordem('teste',{cliente:'<nome>'});
 s.catalogoCaminhos={operacoes:[{id:'impressao',nome:'Impressão',setorId:'impressao'}],saidas:[{id:'retirada',nome:'Retirada'}]};s.setores=[];
 Object.assign(env.ui,{s,ctx:{gestao:true,pcp:true}});env.iniciar();
 const html=env.planejarCaminho(o,o.itens[0]);
 assert.match(html,/&lt;nome&gt;/);assert.doesNotMatch(html,/<nome>|data-fx="caminho-gravar"/);
 assert.match(html,/Trocar sequência/);assert.match(html,/Buscar setor ou operação/);
 assert.doesNotMatch(html,/details[^>]* open/);assert.match(html,/Prévia da gestão/);
});

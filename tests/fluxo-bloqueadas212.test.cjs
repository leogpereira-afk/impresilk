'use strict';
// Dados fictícios. O ensaio não acessa o Mubi nem grava fichas.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const f={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){}};
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{contar211,farol211,correntes211,painelTrabalho211,bloqueadas212,abrirPendentes211,consultar210,ui});})();'),f);
const agora=Date.parse('2027-02-17T01:30:00Z'),ctx={agora,pcp:true};
const pendencia=numero=>({numero,codigo:'item',motivo:'Itens divergentes',proximo:'Revisar quantidade'});
function estado(){
 const carteira211={em:agora,numeros:['1','2','3','4','5','6','7','1'],prazosEm:agora,
  prazos:{1:'2027-02-15',2:'2027-02-15',3:'2027-02-14',4:'2027-02-13',5:'2027-02-16',6:'2027-02-17',7:''},
  situacoes:{1:'PRODUCAO',2:'CONCLUIDO',3:'PENDENTE',4:'PAUSADO',5:'CONCLUIDO',6:'PRODUCAO',7:'PRODUCAO'}};
 return {piloto:true,oficina210:[],pedidos:[],os:[],tarefas:[],fontes:{carteira211,bloqueios212:{em:agora,linhas:[pendencia('1'),pendencia('6'),pendencia('1')]}}};
}
function abrir(s){
 const campos={},area={querySelector:q=>campos[q]??={value:''},replaceChildren(){},scrollIntoView(){}};
 const bloco={querySelector:()=>area,querySelectorAll:()=>[botao]};
 const botao={closest:()=>bloco,getAttribute:k=>botao[k],setAttribute:(k,v)=>{botao[k]=v}};
 Object.assign(f.ui,{s,ctx});
 f.abrirPendentes211('bloqueadas',botao);
 return {campos,area,botao};
}
test('Atrasadas exclui concluídas vencidas e preserva total, Hoje e número único de cada O.S.',()=>{
 const s=estado(),r=f.contar211(s,agora);
 A.equal(r.total,7);A.equal(r.hoje,1);A.equal(r.sem,1);A.equal(r.atrasadas,3);A.equal(r.concluidas,1);
 const lista=f.correntes211([],r);
 A.equal(lista.filter(x=>x.faixa==='atrasadas').map(x=>x.numero).join(),'1,3,4');
 A.equal(lista.filter(x=>x.faixa==='concluidas').map(x=>x.numero).join(),'2');
 A.equal(lista.find(x=>x.faixa==='hoje').numero,'5');
 const depois=f.contar211(s,agora+90*60000);
 A.equal(depois.hoje,1);A.equal(depois.atrasadas,3);A.equal(depois.concluidas,2);
});
test('Situação incompleta ou fora do domínio nunca vira contagem de atrasos',()=>{
 for(const v of [null,{}, {1:'PRODUCAO'}, {...estado().fontes.carteira211.situacoes,2:'outro'}]){
  const s=estado();s.fontes.carteira211.situacoes=v;
  const r=f.contar211(s,agora);
  A.equal(r.atrasadas,null);A.equal(r.concluidas,null);A.equal(r.hoje,1);A.equal(r.total,7);
  A.ok(!r.linhas.some(x=>x.faixa==='atrasadas'||x.faixa==='concluidas'));
  A.match(f.farol211(s,ctx),/data-key="atrasadas"[^>]*disabled><strong>–/);
 }
});
test('Todas as O.S. filtra as concluídas vencidas separadamente e não oferece totais sem situação',()=>{
 for(const comSituacao of [true,false]){
  const s=estado();if(!comSituacao)delete s.fontes.carteira211.situacoes;
  const campos={};
  const cab={isConnected:false,querySelector:q=>campos[q]??={value:'',options:Array.from({length:15},()=>({}))}};
  f.consultar210({querySelector:()=>cab},s,ctx);
  const txt=campos['[data-est210]'].options.map(o=>o.textContent).join(' ');
  if(comSituacao){
   A.match(txt,/Atrasadas · 3/);A.match(txt,/Concluídas com prazo vencido · 1/);
   const filtro=campos['[data-est210]'];
   filtro.value='concluidas';filtro.onchange();
   A.match(campos['[data-result210]'].innerHTML,/O.S. 2 /);A.doesNotMatch(campos['[data-result210]'].innerHTML,/O.S. 1 /);
  }else A.doesNotMatch(txt,/Atrasadas|Concluídas com prazo/);
 }
});
test('Bloqueadas é uma fila externa à produção, deduplicada e restrita a perfis autorizados',()=>{
 const s=estado(),antes=JSON.stringify(s);
 for(const perfil of [ctx,{agora,gestao:true}]){
  const html=f.painelTrabalho211(s,perfil);
  A.match(html,/Bloqueadas<\/span><strong>2/);A.match(html,/O.S. a fazer<\/span><strong>0/);
 }
 for(const perfil of [{agora,pcp:true,posto:true},{aprova:true,agora},{agora}]){
  A.equal(f.painelTrabalho211(s,perfil),'');A.equal(f.bloqueadas212(s,perfil),null);
 }
 A.equal(JSON.stringify(s),antes);
});
test('Ausência de leitura não é fila vazia e data local não substitui o prazo do ERP',()=>{
 const s=estado();s.fontes.carteira211.prazosEm=agora-7200001;
 s.fontes.bloqueios212.linhas[0].prazo='2027-03-01';
 A.equal(f.bloqueadas212(s,ctx)[0].prazo,'');
 const html=abrir(s).campos['.pt211-list'].innerHTML;
 A.match(html,/Prazo indisponível/);A.doesNotMatch(html,/01\/03\/2027/);
 s.fontes.bloqueios212.linhas=[];
 A.match(f.painelTrabalho211(s,ctx),/Bloqueadas<\/span><strong>0/);
 for(const fonte of [null,{linhas:[],em:agora-7200001},{linhas:[],em:agora+60001},{linhas:[{}],em:agora}]){
  s.fontes.bloqueios212=fonte;
  A.match(f.painelTrabalho211(s,ctx),/Bloqueadas<\/span><strong>–/);
  A.match(abrir(s).area.innerHTML,/Bloqueios indisponíveis/);
 }
});
test('A lista combina busca, motivo, ordenação e paginação sem comandos de gravação',()=>{
 const s=estado();
 const linhas=Array.from({length:11},(_,i)=>pendencia(String(i+1)));
 linhas.push({numero:'12',codigo:'rev',motivo:'Revisão de ficha',proximo:'Conferir <dados>',cliente:'Privado',valor:82});
 s.fontes.bloqueios212.linhas=linhas;
 const {campos:c,area}=abrir(s);
 A.match(area.innerHTML,/Itens divergentes \(11\)/);A.match(area.innerHTML,/Revisão de ficha \(1\)/);
 const ver=()=>c['.pt211-list'].innerHTML;
 A.match(c['[aria-live]'].textContent,/1 a 10 de 12/);
 c['[data-prox211]'].onclick({currentTarget:c['[data-prox211]']});
 A.match(c['[aria-live]'].textContent,/11 a 12/);
 const fil=c['[data-motivo212]'],ord=c['[data-ordenar211]'];
 fil.value='rev';fil.onchange();A.match(ver(),/O.S. 12/);A.match(ver(),/Conferir &lt;dados&gt;/);
 A.match(ver(),/data-fx="bloqueio221" data-key="12"/);
 A.doesNotMatch(ver(),/Privado|82|<dados>|data-form|data-fx="(?!bloqueio221")/);
 c.input.value='revisao 12';c.input.oninput();A.match(ver(),/O.S. 12/);
 fil.value='item';fil.onchange();A.match(ver(),/Nenhuma O.S./);
 c.input.value='';c.input.oninput();ord.value='numero-desc';ord.onchange();
 A.ok(ver().indexOf('O.S. 11')<ver().indexOf('O.S. 10'));
 A.match(ver(),/Prazo 15\/02\/2027/);A.doesNotMatch(ver(),/O.S. 12/);
});

'use strict';
// Somente dados fictícios.
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const f={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){}};
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{contar211,farol211,ordenar211,correntes211,cartaoDisponivel211,seletor211,ui,nova});})();'),f);
const agora=Date.parse('2027-02-17T01:30:00Z'),ctx={agora,pcp:true};
const s={os:[{id:'quadro',numero:'99',itens:[]}],piloto:true,oficina210:[],produtos209:true,fontes:{carteira211:{
 em:agora,situacoes:{21:'PENDENTE',3:'PAUSADO',164:'PRODUCAO',100:'CONCLUIDO'},numeros:['21','3','164','100'],prazosEm:agora,prazos:{21:'2027-02-17',3:'2027-02-16',164:'2027-02-15',100:''}}}};
const c=f.contar211(s,agora);
test('O total já contém hoje, atrasadas, futuras e sem data. A virada é de Brasília',()=>{
 A.equal(c.total,4);A.equal(c.hoje,1);A.equal(c.atrasadas,1);A.equal(c.sem,1);
 const depois=f.contar211(s,agora+90*60000);A.equal(depois.hoje,1);A.equal(depois.atrasadas,2);
});
test('Falha de prazo ou lista vencida não produz zero',()=>{
 const outro=structuredClone(s);outro.fontes.carteira211.prazos=null;
 A.equal(f.contar211(outro,agora).hoje,null);A.equal(f.contar211(outro,agora).total,4);
 A.equal(f.contar211(s,agora+7200001),null);A.equal(f.contar211({},agora),null);
});
test('Contadores e detalhes ficam restritos ao PCP e gestão',()=>{
 A.equal(f.farol211(s,{...ctx,posto:true}),'');A.equal(f.farol211(s,{agora}),'');
 A.match(f.farol211(s,{agora,gestao:true}),/>4<\/strong>/);
});
test('Histórico, entregas encerradas e números ambíguos sem vínculo novo ou dupla contagem',()=>{
 const ordens=Array.from({length:6000},(_,i)=>({numero:String(i+1),origem:'consulta'}));
 const a=f.correntes211([...ordens,{numero:'21',origem:'planejar',id:'duplicada'}],c);
 A.equal(a.length,4);A.equal(a[0].id,undefined);A.equal(a[0].origem,'consulta');A.equal(a[1].prazo,'2027-02-16');
 A.equal(f.correntes211([...ordens,{encerrada:true,origem:'quadro'}],null).length,0);
});
for(const [k,esperada] of [['numero-desc','164 100 21 3'],['numero-asc','3 21 100 164'],['prazo-asc','164 3 21 100'],['prazo-desc','21 3 164 100']]){
 test('Ordenar '+k+' mantém a fonte e deixa ausências de prazo por último',()=>{
  const a=JSON.stringify(c);A.equal(f.ordenar211(c.linhas,k).map(o=>o.numero).join(' '),esperada);A.equal(JSON.stringify(c),a);
 });
}
test('Ordens disponíveis contam uma O.S. com dois itens apenas uma vez, sem repetir as planejadas',()=>{
 const p={id:'p',origemId:'p',numero:'1',cliente:'Loja <x>',itens:[{qtd:2,nome:'Lona'},{qtd:4,nome:'Adesivo'}]};
 Object.assign(f.ui,{s:{...s,pedidos:[p,{...p,origemId:'encerrada'}],os:[{origemId:'encerrada'}]},ctx:{gestao:true}});
 const html=f.nova();A.equal(html.split('data-pedido209').length,2);A.match(html,/Loja &lt;x&gt;/);
 A.match(html,/2 itens/);A.match(html,/Ver caminhos/);A.doesNotMatch(html,/Iniciar planejamento/);
});

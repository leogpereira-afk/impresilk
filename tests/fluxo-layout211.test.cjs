'use strict';
// Exemplos fictícios de acesso por cartão. Nenhum dado externo.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function cena(ctx={}){
 const doc={body:{hasAttribute:()=>false},getElementById:()=>null,querySelector:()=>null,readyState:'loading',addEventListener(){}};
 const f={document:doc,window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},navigator:{onLine:true},setInterval(){}};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,layouts211,referencias211,verLayout211,cartao,modal211:fn=>modal=fn});})();'),f);
 const t={id:'x',osId:'o',itemId:'i',nome:'Imprimir <fictício>',estado:'fila',grupo:'Produção',qtd:1,setorId:'impressao',tempo:{},destino:[]};
 const outro={...t,id:'y',setorId:'acabamento',nome:'Recortar'};
 const p={id:'p',tarefas:['x'],aprovadas:['x'],selos:{x:{referencia:'ok'}},osId:'o',itemId:'i',grupo:'Produção'};
 const s={piloto:true,os:[{id:'o',numero:'A'}],tarefas:[t,outro],setores:[{id:'acabamento',nome:'Acabamento'}],pranchas:[p,{...p,id:'b',aprovadas:[]},{...p,id:'c',itemId:'j'},{...p,id:'d',osId:'b'},{...p,id:'e',grupo:'Instalação'},{...p,id:'f',tarefas:['y'],aprovadas:['y']}]};
 Object.assign(f.ui,{s,ctx:{id:'pessoa',...ctx}});
 f.modal211(html=>f.dialogo=html);
 f.window.PCPPranchas={abrir:(u,pr,id)=>{f.abriu={u,pr,id}}};
 return {s,t,outro,p,f};
}
for(const ctx of [{gestao:true},{pcp:true},{posto:true,executar:['x']}]){
 test('Layout no cartão sem aninhar botões · '+Object.keys(ctx)[0],()=>{
  const {t,f}=cena(ctx);
  const html=f.cartao(t,!!ctx.posto);
  A.match(html,/<\/button><button[^>]*data-fx="layout211"/);
  A.match(html,/Ver layout de Imprimir &lt;fictício&gt;/);
  if(ctx.posto)A.match(html,/data-fx="finalizar"/);
  f.verLayout211(t.id);
  A.equal(f.abriu.id,t.id);A.equal(f.abriu.pr.id,'p');
  A.equal(f.abriu.u.s.pranchas.map(p=>p.id).join(','),ctx.posto?'p':'p,b');
 });
}
test('Sem arquivo aprovado no posto, nenhuma outra etapa é consultada nem oferecida',()=>{
 const {s,t,f}=cena({posto:true,pcp:true,gestao:true});
 s.pranchas[0].selos={};f.verLayout211(t.id);
 A.match(f.dialogo,/Nenhum JPG aprovado/);A.doesNotMatch(f.dialogo,/referencia211/);A.equal(f.abriu,undefined);
});
test('PCP pode consultar mesmo item em outro destino sem atribuir sua aprovação a este cartão',()=>{
 const {s,t,f}=cena({pcp:true});
 s.pranchas=s.pranchas.slice(2);
 const antes=JSON.stringify(s);f.verLayout211(t.id);
 A.match(f.dialogo,/Sem JPG nesta etapa/);A.match(f.dialogo,/referencia211/);A.equal(f.abriu,undefined);
 f.verLayout211('y','x');A.equal(f.abriu.id,'y');A.equal(f.abriu.pr.id,'f');A.equal(JSON.stringify(s),antes);
});
test('Outra ordem, outro item, etapa cancelada e grupo indevido ficam fora da consulta',()=>{
 const {s,t,outro,f}=cena({gestao:true});
 s.pranchas=s.pranchas.slice(2);outro.estado='cancelada';f.verLayout211(t.id);
 A.match(f.dialogo,/Nenhum JPG disponível/);A.doesNotMatch(f.dialogo,/referencia211/);A.equal(f.abriu,undefined);
});

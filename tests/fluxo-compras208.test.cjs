'use strict';
// Filas, fornecedores e valores totalmente fictícios.
const {test}=require('node:test'),a=require('node:assert/strict');
const {vazio,aplicar,visao,resumoCompras208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const pcp={id:'pcp-teste',pcp:true,nome:'Planejamento',agora:1840123400000},gestao={...pcp,pcp:false,gestao:true};
function plano(){
 let s=vazio('teste');
 s.piloto=true;
 for(const id of ['a','b']){
  s.os.push({id,empresa:s.empresa,itens:[{id:'i',nome:'Mostruário',qtd:2}]});
  s.tarefas.push({id,osId:id,itemId:'i',setorId:'impressao',nome:'Imprimir',estado:'prevista',passagens:[],dependencias:[]});
 }
 const agir=(op,d={},ctx=pcp)=>{
  const c={tipo:'compra.'+op,evento:crypto.randomUUID(),versaoFluxo:s.versao,id:s.compras208?.[0].id,...d};
  s=aplicar(s,c,ctx);return c;
 };
 const incluir=(id='a',qtd=2000,d={})=>agir('incluir',{osId:id,tarefaId:id,qtd,limite:id==='a'?'2026-12-28':'2026-12-27',material:'Lona branca',unidade:'m²',...d});
 const cotar=(centavos=1234)=>agir('cotar',{centavos,chegada:'2026-12-27',fornecedor:'Fictício'});
 const comprar=()=>{agir('aprovacao',{referencia:'Externa A'});agir('pedido',{referencia:'P-1'})};
 return {agir,incluir,cotar,comprar,get s(){return s},get g(){return resumoCompras208(s)[0]}};
}
test('um material, duas ordens, saldo alocado primeiro ao menor prazo e sem dupla reserva',()=>{
 const p=plano();p.incluir();p.incluir('b',2000,{material:' lona  BRANCA '});
 p.agir('saldo',{qtd:2500});a.equal(p.g.aComprar,1500);a.deepEqual(p.g.linhas.map(l=>l.reservada),[500,2000]);
 a.throws(()=>p.agir('saldo',{qtd:2200}));a.throws(()=>p.incluir());
 a.throws(()=>p.agir('separar',{linha:p.g.linhas[0].id,qtd:501}));
 p.agir('separar',{linha:p.g.linhas[0].id,qtd:500});a.equal(p.g.separado,500);
 a.throws(()=>p.agir('retirar',{linha:p.g.linhas[0].id}));
});
test('rejeição parcial só reabre o saldo recusado e não permite duplicar pedido ou NF',()=>{
 const p=plano();p.incluir();p.cotar();a.throws(()=>p.agir('pedido',{referencia:'P-1'}));p.comprar();
 const remessa={qtd:500,recusadas:250,referencia:'R1'};
 p.agir('receber',remessa);a.throws(()=>p.agir('receber',remessa));
 a.equal(p.g.aComprar,250);a.equal(p.g.transito,1250);a.throws(()=>p.cotar());
 p.agir('receber',{qtd:1250,recusadas:0,referencia:'R2'});p.cotar();a.throws(()=>p.comprar());
 a.equal(p.g.recebido,1750);a.equal(p.g.recusado,250);
});
test('rateio em milésimos e entregas sucessivas conservam o centavo do total',()=>{
 const p=plano();p.incluir('a',500);p.incluir('b',500);p.cotar(101);p.comprar();
 for(const referencia of ['R1','R2'])p.agir('receber',{qtd:500,recusadas:0,referencia});
 const r=p.g.historico.flatMap(x=>x.rateio||[]);
 a.equal(r.reduce((v,x)=>v+x.centavos,0),101);a.deepEqual(r.map(x=>x.osId),['b','a']);a.equal(p.g.aComprar,0);
});
test('unidades, serviços, revisões, datas, quantidade e etapa de outra ordem',()=>{
 const p=plano();a.throws(()=>p.incluir('a',1,{unidade:'un'}));a.throws(()=>p.incluir('a',1000,{tarefaId:'b'}));
 a.throws(()=>p.incluir('a',1,{limite:'2026-02-29'}));a.throws(()=>p.incluir('a',1.5));
 for(const id of ['a','b'])p.incluir(id,1000,{unidade:'serviço'});
 a.equal(p.s.compras208.length,2);a.throws(()=>p.agir('saldo',{qtd:1000}));
 p.s.os[0].revisao=2;a.equal(p.g.pendente,true);a.throws(()=>p.cotar());
});
test('o planejamento é idempotente, não movimenta tarefas e não dá permissão a gestão, aprovação ou posto',()=>{
 const p=plano(),antes=structuredClone(p.s);const c=p.incluir();
 a.equal(aplicar(p.s,c,pcp),p.s);a.throws(()=>aplicar(p.s,{...c,evento:crypto.randomUUID()},pcp),{status:409});
 for(const perfil of [gestao,{...pcp,posto:true},{...pcp,pcp:false,aprova:true}])
  for(const tipo of ['kit.criar','saida.planejar','compra.incluir','recurso208.criar'])a.throws(()=>aplicar(antes,{...c,tipo},perfil),{status:403});
 for(const k of ['os','tarefas','materiais','visitas','pedidos','acessos'])a.deepEqual(p.s[k],antes[k]);
 a.equal(p.s.historico[0].por,pcp.id);
 p.cotar();
 const posto=visao(p.s,{...pcp,pcp:false,posto:true,tarefas:['a'],escopo:['impressao']}).s;
 for(const k of ['planejamento208','kits','agenda208','saidas208','resumoCompras208','financeiro208'])a.ok(!(k in posto));
 a.ok(!JSON.stringify(posto).includes('Fictício'));
 const v=visao(p.s,gestao).s;
 a.equal(v.tarefas[0].faltasPlano,1);a.equal(v.resumoCompras208.length,1);
});
test('retirada redistribui o saldo não separado e aceita resto sem comprar novamente',()=>{
 const p=plano();p.incluir();p.agir('saldo',{qtd:2400});p.incluir('b',1800);
 a.equal(p.g.linhas[1].reservada,400);
 p.agir('retirar',{linha:p.g.linhas[0].id});a.equal(p.g.livre,600);a.equal(p.g.aComprar,0);
});

'use strict';
// O.S., produtos, equipes e horários fictícios.
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {ficha,mesmaFicha,contextoItem208}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {vazio,aplicar,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const ctx={pcp:true,id:'000005',agora:1823141000000,nome:'PCP fictício'};
const op=(s,c,p=ctx)=>aplicar(s,{osId:'o',itemId:'a',evento:crypto.randomUUID(),versaoFluxo:s.versao,...c},p);
const rota={tipo:'os.caminho',passos:['impressao','acabamento'],saida:'instalacao',equipePlanoId:'e'};
function ordem(tipo='externo'){
 const s=vazio('teste');s.piloto=true;
 const r={numero:'ABC',cliente:'Exemplo',tipo,servico:'Aplicação em frota',temEquipe:false,
  instalacao:{data:'2027-02-11',hora:'00:00',periodo:'Manhã',endereco:'campo indevido'},
  itens:[{uid:'a',descricao:'Adesivo veicular de alto desempenho',qtde:5,medidas:'0.01x0.01',produto:'Vinil brilhante',modelo:'Automotivo impresso',valor:999}]};
 s.pedidos=[ficha({id:'p',erpId:'externo',categoria:'ADESIVOS',registro:r},s.empresa)];
 s.os=[{...structuredClone(s.pedidos[0]),id:'o'}];
 s.equipesPlano208=[{id:'e',nome:'Equipe fictícia',pessoas:['000007']}];s.pessoas=[{id:'000007',nome:'Exemplo',ativo:true}];
 return s;
}
test('Produto e modelo complementam a descrição. Hora ausente, valor, equipe e endereço não são inventados',()=>{
 const s=ordem(),i=s.os[0].itens[0];A.equal(i.qtd,5);A.equal(i.contexto.hora,'');A.equal(i.contexto.periodo,'Manhã');
 A.equal(i.contexto.produto,'Vinil brilhante');A.equal(i.contexto.modelo,'Automotivo impresso');
 A.ok(!JSON.stringify(i).includes('campo indevido'));A.ok(!JSON.stringify(i).includes('999'));
 const d=contextoItem208({instalacao:{data:'2027-02-29',hora:'29:00'}},{produto:{}});
 A.equal(d.data,'');A.equal(d.hora,'');A.equal(d.temEquipe,null);A.equal(d.produto,'');
});
test('Mudar a agenda atualiza a visão. Mudar o produto bloqueia a identidade sem perder a ordem antiga',()=>{
 const s=ordem(),o=s.os[0],p=s.pedidos[0];
 p.itens[0].contexto.data='2027-02-17';A.ok(mesmaFicha(p,o));
 A.equal(visao(s,ctx).s.os[0].itens[0].contexto.data,'2027-02-17');A.equal(o.itens[0].contexto.data,'2027-02-11');
 p.itens[0].contexto.produto='Outro modelo';A.equal(mesmaFicha(p,o),false);
 delete o.itens[0].contexto;A.ok(mesmaFicha(p,o));
});
test('Equipe prevista é exclusiva do planejamento, sem gravação de escala, autorização, produção ou visita',()=>{
 const s=op(ordem(),rota);A.equal(s.os[0].caminhos[0].equipePlanoId,'e');
 A.ok(s.tarefas.every(t=>!t.equipeId&&!t.pessoaId));
 A.deepEqual(s.tarefas.slice(-3).map(t=>t.nome),['Programar instalação','Instalar no local','Conferir instalação']);
 const posto=visao(s,{id:'000007',posto:true,agora:ctx.agora,escopo:['impressao'],tarefas:[s.tarefas[0].id]}).s;
 A.ok(!posto.equipesPlano208&&!posto.os[0].itens[0].contexto&&!posto.os[0].caminhos);
 A.ok(!s.equipes.length&&!s.visitas.length&&!s.acessos.length);
 const d=op(s,{tipo:'os.equipePlano',equipePlanoId:''});A.ok(!d.os[0].caminhos[0].equipePlanoId);
 A.equal(d.historico.at(-1).por,ctx.id);A.equal(d.historico.at(-1).itemId,'a');
});
test('Não aceita equipe inválida, retirada, RH desligado ou alteração do planejamento por um posto',()=>{
 const s=ordem();A.throws(()=>op(s,{...rota,saida:'retirada'}));A.throws(()=>op(s,{...rota,equipePlanoId:'x'}));
 for(const perfil of [{...ctx,pcp:false,gestao:true},{...ctx,pcp:false,posto:true}])A.throws(()=>op(s,rota,perfil));
 s.pessoas[0].ativo=false;A.throws(()=>op(s,rota));A.equal(s.tarefas.length,0);
});
test('Adesivo externo e retirada têm saídas distintas. Data sem tipo não indica instalação',()=>{
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8').replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,planejarCaminho,init(){caminho=null},draft:()=>caminho});})();'),env);
 for(const [tipo,esperada] of [['interno','retirada'],['externo','instalacao'],['','']]){
  const p=visao(ordem(tipo),ctx),o=p.s.os[0];env.init();Object.assign(env.ui,p);
  const tela=env.planejarCaminho(o,o.itens[0]);A.equal(env.draft().saida,esperada);
  A.match(tela,/Vinil brilhante/);A.match(tela,/Medidas · A confirmar/);
  A.equal(tela.includes('data-time208'),tipo==='externo');
 }
});

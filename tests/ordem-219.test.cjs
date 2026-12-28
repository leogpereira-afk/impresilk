'use strict';
// Dados fictícios, sem conexão com o servidor.
const test=require('node:test');
const a=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {aplicar,perfil,vazio,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {atenderFluxo}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {edge}=require('./helpers/edge.cjs');

const agora=Date.parse('2028-03-20T15:00:00Z'),empresa='impresilk';
const p={id:'000001',papel:'pcp',ativo:true,nome:'Planejador fictício'};
const cmd={tipo:'quadro.ordenar',ids:['c','a','b'],setor:'impressao',evento:'teste-ordem-1',versaoFluxo:0};
const falhou=n=>e=>e.status===n;
function quadro(){
 const s=vazio(empresa);
 s.piloto=true;
 s.setores=s.setores.filter(x=>['impressao','acabamento'].includes(x.id));
 s.pessoas=[{...p},{id:'000002',nome:'Operador do ensaio',ativo:true}];
 for(const [i,id] of ['a','b','c','d','e'].entries()){
  const osId='o-'+id,itemId='item-'+id;
  s.os.push({id:osId,origemId:osId,empresa,numero:'Teste '+id,itens:[{id:itemId,nome:'Item',qtd:1}],liberada:true});
  s.tarefas.push({id,osId,itemId,nome:'Teste '+id,estado:'fila',setorId:i<3?'impressao':'acabamento',
   pessoaId:i===0?p.id:'000002',dependencias:[],grupo:'',qtd:1,passagens:[{entrada:1000+i,bloqueios:[]}]});
 }
 return {s,ctx:perfil(s,p,agora)};
}
function posicoes(s,ctx){
 return visao(s,ctx).s.tarefas.map(t=>[t.id,t.posicao219]);
}
test('Fila · alteração atômica e auditada preserva os registros operacionais',()=>{
 const {s,ctx}=quadro();
 s.tarefas[0].prioridade=true;s.tarefas[0].maquinaId='maq';
 const antes=structuredClone(s);
 const r=aplicar(s,{...cmd,autor:'outro',em:123,pessoaId:'outra',destino:'pintura',finalizar:true},ctx);
 a.deepEqual(s,antes);
 for(const k of Object.keys(s))if(!['versao','historico','eventos'].includes(k))a.deepEqual(r[k],s[k]);
 a.equal(r.versao,1);a.equal(r.historico[0].por,p.id);a.equal(r.historico[0].em,agora);
 a.equal(r.historico[0].acao,cmd.tipo);
 a.deepEqual(r.ordens219,[{setor:'impressao',ids:cmd.ids}]);
});
test('Fila · segundo dispositivo vê a preferência e a sequência original de tarefas permanece',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 const gestao=perfil(n,{...p,papel:'admin'},agora);
 a.equal(visao(n,ctx).s.ordemFilas219,true);
 a.deepEqual(posicoes(n,gestao),[['a',2],['b',3],['c',1],['d',undefined],['e',undefined]]);
 a.equal(JSON.stringify(visao(n,gestao).s).includes('"ordens219"'),false);
});
test('Fila · repetir uma solicitação não cria outra ordem ou histórico',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 a.equal(aplicar(n,cmd,ctx),n);a.equal(n.historico.length,1);
});
test('Fila · duas janelas enviando em paralelo não sobrescrevem a primeira',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 a.throws(()=>aplicar(n,{...cmd,evento:'janela-dois'},ctx),falhou(409));
 a.equal(n.versao,1);
});
test('Fila · recorte de máquina não desloca a tarefa da outra máquina',()=>{
 const {s,ctx}=quadro();
 for(const t of s.tarefas)t.maquinaPlanejadaId=t.id==='b'?'m2':'m1';
 const n=aplicar(s,{...cmd,ids:['c','a']},ctx);
 a.deepEqual(n.ordens219[0].ids,['c','b','a']);
 a.deepEqual(n.tarefas,s.tarefas);
});
test('Fila · reordenar uma etapa preserva posições filtradas do setor',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 const r=aplicar(n,{...cmd,versaoFluxo:1,evento:'teste-ordem-2',ids:['b','c']},ctx);
 a.deepEqual(r.ordens219[0].ids,['b','a','c']);
 a.equal(r.ordens219.length,1);
});
test('Fila · setores independentes mantêm a sequência um do outro',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 const r=aplicar(n,{...cmd,setor:'acabamento',versaoFluxo:1,evento:'teste-ordem-2',ids:['e','d']},ctx);
 a.equal(r.ordens219.length,2);
 a.deepEqual(posicoes(r,ctx).map(x=>x[1]),[2,3,1,2,1]);
});
test('Fila · alteração de setor invalida a posição antiga',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 n.tarefas[2].setorId='acabamento';
 a.deepEqual(posicoes(n,ctx).map(x=>x[1]),[1,2,undefined,undefined,undefined]);
});
test('Fila · tarefa nova não herda posição de ordem encerrada',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 n.os[0].encerrada=true;n.tarefas[3].setorId='impressao';
 a.deepEqual(posicoes(n,ctx).map(x=>x[1]),[undefined,2,1,undefined,undefined]);
});
test('Fila · agrupa impressão e recorte sem renomear setores na origem',()=>{
 const {s,ctx}=quadro();s.tarefas[0].setorId='recorte';
 const n=aplicar(s,cmd,ctx);
 a.deepEqual(n.ordens219[0].ids,cmd.ids);
 a.equal(n.tarefas[0].setorId,'recorte');
});
for(const [nome,alterar] of [
 ['conclusão',s=>s.tarefas[0].estado='concluida'],
 ['cancelamento',s=>s.tarefas[0].estado='cancelada'],
 ['revisão de arte ou tarefa',s=>s.tarefas[0].revisar=true],
 ['O.S. encerrada',s=>s.os[0].encerrada=true],
 ['O.S. cancelada',s=>s.os[0].cancelada=true],
 ['troca de setor',s=>s.tarefas[0].setorId='pintura'],
 ['tarefa sem O.S.',s=>s.os.shift()],
 ['O.S. de outra empresa',s=>s.os[0].empresa='outra'],
 ['ID de tarefa ambíguo',s=>s.tarefas.push(structuredClone(s.tarefas[0]))]
])test('Fila · rejeita toda a troca após '+nome,()=>{
 const {s,ctx}=quadro();alterar(s);const antes=structuredClone(s);
 a.throws(()=>aplicar(s,cmd,ctx),falhou(409));a.deepEqual(s,antes);
});
for(const [nome,ids] of [['lista vazia',[]],['uma tarefa',['a']],['ID repetido',['a','a']],['objeto',['a',{}]],['string','a,b']]){
 test('Fila · formato recusado · '+nome,()=>{
  const {s,ctx}=quadro();
  a.throws(()=>aplicar(s,{...cmd,ids},ctx),falhou(400));
 });
}
for(const [nome,alterar] of [
 ['gestão em leitura',(s,c)=>Object.assign(c,perfil(s,{...p,papel:'admin'},agora))],
 ['terminal de operação',(s,c)=>c.posto=true],
 ['aprovador sem PCP',(s,c)=>Object.assign(c,{pcp:false,aprova:true})],
 ['Design',(s,c)=>c.design=true],
 ['piloto indisponível',s=>s.piloto=false],
 ['relógio inválido',(s,c)=>c.agora=null],
 ['sem ID pessoal',(s,c)=>delete c.id],
 ['ID inativo',s=>s.pessoas[0].ativo=false],
 ['ID do RH ambíguo',s=>s.pessoas.push({...p})]
])test('Fila · acesso negado · '+nome,()=>{
 const {s,ctx}=quadro();alterar(s,ctx);
 a.throws(()=>aplicar(s,cmd,ctx),falhou(403));
 a.equal(s.versao,0);
});
test('Fila · gestão designada para planejar pode salvar',()=>{
 const {s}=quadro();
 const contexto=perfil(s,{...p,papel:'admin',planejaTambem:true},agora);
 a.equal(aplicar(s,cmd,contexto).historico[0].por,p.id);
});
test('Fila · o operador vê a ordem apenas entre suas próprias tarefas e sem lacunas',()=>{
 const {s,ctx}=quadro(),n=aplicar(s,cmd,ctx);
 n.acessos=[{pessoaId:'000002',setorId:'impressao',executar:true}];
 const posto=perfil(n,{id:'000002'},agora,{id:'p',setores:['impressao']});
 const v=visao(n,posto).s;
 a.deepEqual(v.tarefas.map(t=>[t.id,t.posicao219]),[['b',2],['c',1]]);
 a.equal(v.ordens219,undefined);a.equal(v.ordemFilas219,undefined);
 a.equal(v.historico,undefined);
 a.throws(()=>aplicar(n,{...cmd,versaoFluxo:1,evento:'tentativa-posto'},posto),falhou(403));
});

async function api(concorrencia=false){
 const {s}=quadro(),sub='teste',em=new Date().toISOString();
 for(const k of ['pessoas','maquinas','veiculos','pedidos','equipes','evidencias'])delete s[k];
 const e=await edge('pcp-mubisys',{
  pcp_fluxo:[{id:'unico',estado:s,revisao:s.versao,empresa}],
  acesso_papel:[{sistema:'pcp',papel:'pcp',ativo:true,conta_id:'A',login:sub}],
  acesso_conta:[{id:'A',usuario:sub,tipo:'pessoa',id_pessoa:p.id,ativo:true}]
 });
 const sb=e.cliente;
 sb.storage={from:()=>({})};
 sb.rpc=async k=>{
  if(k==='acesso_revogado')return {data:false};
  if(k==='pcp_fluxo_candidatas'){if(concorrencia)e.db.pcp_fluxo[0].revisao++;return {data:{em,ordens:[]}}}
  throw Error('RPC inesperado no ensaio');
 };
 const dep={sb,piloto:true,empresa,fontes:{},cracha:{sis:'pcp',papel:'pcp',sub},
  rh:async()=>[{idPessoa:p.id,empresa:'Impresilk',nome:p.nome,statusId:'ativo'}],cfg:async()=>null};
 return {db:e.db,rodar:comando=>atenderFluxo(comando?{op:'executar',cmd:comando}:{op:'ler'},dep)};
}
test('Fila · gravação no adaptador preserva o estado anterior à recarga e ao recálculo',async()=>{
 const {db,rodar}=await api(),antes=structuredClone(db.pcp_fluxo[0].estado);
 const resposta=await rodar(cmd);
 a.equal(resposta.s.os[0].bloqueada,true);
 const salvo=db.pcp_fluxo[0].estado;
 a.deepEqual(salvo.tarefas,antes.tarefas);a.deepEqual(salvo.os,antes.os);
 a.deepEqual(salvo.ordens219[0].ids,cmd.ids);
 const outra=await rodar();
 a.deepEqual(outra.s.tarefas.map(t=>t.posicao219),[2,3,1,undefined,undefined]);
 await rodar(cmd);a.equal(db.pcp_fluxo[0].estado.versao,1);
});
test('Fila · adaptador detecta conflito de atualização concorrente',async()=>{
 const {db,rodar}=await api(true);
 await a.rejects(rodar(cmd),falhou(409));
 a.equal(db.pcp_fluxo[0].estado.ordens219,undefined);
});

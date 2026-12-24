'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {comandoRecursos208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const env={document,window:{},location:{protocol:'https:',hostname:'teste.invalid'},setInterval(){}};
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,'Object.assign(globalThis,{manutencaoTela208,painelRecursos208});})();'),env);
const {manutencaoTela208:m,painelRecursos208:tela}=env;
const agora=Date.parse('2027-01-05T08:00:00-03:00'),min=60000;
const pcp={pcp:true,id:'pcp-teste',agora},adm={gestao:true,id:'gestao-teste',agora};
const c={tipo:'recurso208.planejar',maquinaId:'m',inicio:agora+20*min,fim:agora+80*min,classe:'preventiva',motivo:'Revisar a máquina'};
const agendar=(s,extras={},ctx=pcp)=>comandoRecursos208(s,{...c,...extras},ctx);
function base(){
 const t={osId:'os',id:'a',estado:'fila',nome:'Produzir',maquinaId:'m',setorId:'impressao',dependencias:[],largura:450,material:'vinil',perfil:'x'};
 return {piloto:true,os:[{id:'os',numero:'EXEMPLO'},{id:'outra',numero:'ANTIGA',encerrada:true}],setores:[{id:'impressao',nome:'Impressão'}],
  maquinas:['m','n','r'].map(id=>({id,nome:'Modelo <'+id+'>',uso:id==='r'?'recorte':'impressao',disponivel:true,setores:['impressao']})),
  pessoas:[{id:'operador',nome:'Teste de uso',ativo:true}],
  operadoresQuadro:[{pessoaId:'operador',setorId:'impressao',executar:true,maquinaId:'n'}],
  qualificacoes:[{pessoaId:'operador',recurso:'n',ate:agora+150*min}],
  tarefas:[t,{...t,id:'b',nome:'Segunda etapa',estado:'espera'},
   {...t,id:'z',estado:'cancelada'},{...t,id:'outra',osId:'outra'},
   {...t,id:'c',maquinaId:'',dependencias:['a','b'],estado:'prevista'},
   {...t,id:'d',maquinaId:'',dependencias:['c'],estado:'prevista'},
   {...t,id:'e',nome:'Finalizada',estado:'concluida',fim:agora-5000,qtd:2}],
  previsao:{agenda:[{id:'a',inicio:10,fim:30}]}};
}
test('Manutenção · o plano não altera disponibilidade, permissões, filas nem ordens',()=>{
 const s=base(),antes=structuredClone(s);agendar(s,{disponivel:false,etapas:99,criada:{por:'exemplo'}});
 const {agenda208,...resto}=s;A.deepEqual(resto,antes);
 const [p]=agenda208;A.ok(p.simulacao);A.equal(p.etapas,2);A.equal(p.ordens,1);A.equal(p.criada.por,pcp.id);
 for(const ctx of [adm,{...pcp,posto:true},{}])A.throws(()=>agendar(base(),{},ctx),{status:403});
});
test('Manutenção · recusa dados inconsistentes e janelas sobrepostas na mesma máquina',()=>{
 const s=base();
 for(const d of [{maquinaId:'fora'},{classe:'desativar'},{motivo:' '},{tipo:'recurso208.liberar'},{inicio:agora-min},{fim:c.inicio},{fim:NaN},{fim:c.fim+3}])A.throws(()=>agendar(s,d));
 A.equal(s.agenda208,undefined);agendar(s);
 A.throws(()=>agendar(s),{status:409});agendar(s,{maquinaId:'n'});
 agendar(s,{inicio:c.fim,fim:c.fim+60*min});
 const cancelar={tipo:'recurso208.cancelar',id:s.agenda208[0].id};
 A.throws(()=>agendar(s,{...cancelar,maquinaId:'n'}),{status:409});
 agendar(s,cancelar);A.throws(()=>agendar(s,cancelar),{status:409});
 agendar(s);A.equal(s.agenda208.length,4);
});
test('Manutenção · impactos distintos, fim projetado e etapas sem horário ficam separados',()=>{
 const s=base();agendar(s);const d=m.impactos(s,pcp)[0];
 A.equal(d.afetadas.length,1);A.equal(d.afetadas[0].minutos,70);A.equal(d.semHora.length,1);
 A.equal(d.dependentes,2);A.equal(d.historico[0].id,'e');
 s.maquinas[0].disponivel=false;
 const parado=m.impactos(s,pcp)[0];A.equal(parado.afetadas.length,2);A.equal(parado.dependentes,2);
 A.ok(parado.afetadas.every(a=>a.minutos===null));A.equal(parado.fila.length,2);
 const semTempo=base();agendar(semTempo,{inicio:agora+30*min});
 A.equal(m.impactos(semTempo,pcp)[0].afetadas.length,0);
});
test('Manutenção · só sugere para validação máquinas com uso e autorização compatíveis',()=>{
 const s=base(),opcoes=()=>m.alternativa(s,s.maquinas[0],s.tarefas[0],agora);
 A.equal(opcoes().length,1);A.equal(opcoes()[0].id,'n');
 for(const ajuste of [{uso:'recorte'},{disponivel:false},{largura:120},{materiais:['papel']},{perfis:['y']},{manutencao:true}]){
  const antes=s.maquinas[1];s.maquinas[1]={...antes,...ajuste};A.equal(opcoes().length,0);s.maquinas[1]=antes;
 }
 s.operadoresQuadro[0].tarefaId='b';A.equal(opcoes().length,0);
 s.operadoresQuadro[0].tarefaId='a';A.equal(opcoes().length,1);
 s.qualificacoes[0].ate=agora;A.equal(opcoes().length,0);
 s.qualificacoes[0].ate=agora+min;s.pessoas[0].ativo=false;A.equal(opcoes().length,0);
 s.pessoas[0].ativo=true;agendar(s,{maquinaId:'n',inicio:agora});A.equal(opcoes().length,0);
});
test('Manutenção · dados de planejamento restritos e textos escapados, gestão apenas consulta',()=>{
 const s=base();agendar(s,{motivo:'<script>exemplo</script>'});
 const antes=JSON.stringify(s);
 for(const ctx of [null,{posto:true,pcp:true},{aprova:true}]){
  A.equal(tela(s,ctx),'');A.equal(m.impactos(s,ctx).length,0);
 }
 const html=tela(s,adm);
 A.doesNotMatch(html,/recurso208\.|<script>|Modelo <m>/);A.match(html,/Modelo &lt;m&gt;/);A.match(html,/&lt;script&gt;/);
 A.match(tela(s,pcp),/recurso208.nova/);A.match(tela(s,pcp),/recurso208.cancelar/);
 A.equal(JSON.stringify(s),antes);
});

'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {base,organizacao210}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const {vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function sim(ctx={gestao:true}){
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,metricas,mapaSetores,setoresTela,leitura211,painel211,central208});})();'),env);
 const s=vazio('ensaios'),c={...ctx,agora:Date.parse('2026-03-01T13:00Z')};
 const catalogo=base();
 s.piloto=true;s.planejamento208=true;s.oficina210=organizacao210(catalogo);
 s.pessoas=[{id:'000001',nome:'Pessoa <Exemplo>',ativo:true}];
 catalogo.setores.find(k=>k.id==='impressao').responsavel='000001';
 s.central209={catalogo};
 s.os=[{id:'aberta',prazo:'2026-02-28'},{id:'outra',prazo:'2026-03-02'},{id:'enc',encerrada:true},{id:'can',cancelada:true}];
 s.tarefas=['fila','espera','retrabalho','prevista','concluida','cancelada'].map((estado,i)=>({estado,id:'t'+i,setorId:'impressao',osId:i===1?'outra':'aberta',fim:c.agora,passagens:[],tempo:{espera:100}}));
 env.ui.s=s;env.ui.ctx=c;
 return {...env,s,c,d:()=>env.leitura211(s,c),html:()=>env.painel211(s,c)};
}
test('Organograma publicado com os 18 setores em seis grupos e botão de navegação',()=>{
 const e=sim(),html=e.setoresTela();
 a.equal((html.match(/class="org211-group"/g)||[]).length,6);
 a.equal((html.match(/data-fx="mapa-setor"/g)||[]).length,18);
 a.match(html,/Montagem de portas e outros/);a.match(html,/data-busca-setores/);
});
test('Busca por múltiplas palavras e acentos',()=>a.match(sim().mapaSetores('criacao projetos'),/data-key="projetos"/));
test('Gestão só vê nome ativo e único e escapa HTML',()=>a.match(sim().mapaSetores('pessoa exemplo'),/Pessoa &lt;Exemplo&gt;/));
test('Gestão com vínculo inativo não localiza responsável',()=>{const e=sim();e.s.pessoas[0].ativo=false;a.match(e.mapaSetores('exemplo'),/Nenhum setor/)});
test('Gestão com ID repetido não atribui responsabilidade',()=>{const e=sim();e.s.pessoas.push({...e.s.pessoas[0],ativo:false});a.match(e.mapaSetores('exemplo'),/Nenhum setor/)});
test('Rascunho não afeta organograma',()=>{const e=sim();e.s.central209.rascunho={setores:[{id:'portas',ativo:true,responsavel:'000001'}]};a.doesNotMatch(e.mapaSetores('exemplo'),/data-key="portas"/)});
for(const perfil of [{posto:true,gestao:true},{aprova:true},{pcp:true}]){
 test('Busca não revela nome fora da gestão '+JSON.stringify(perfil),()=>a.match(sim(perfil).mapaSetores('exemplo',false),/Nenhum setor/));
}
test('Mapa da equipe sem detalhes das filas, custeio e gestão',()=>a.doesNotMatch(sim().setoresTela(true),/Exemplo|retrabalho|em aberto|Gerenciar estrutura/));
test('Mapa sem execução de O.S. cancelada',()=>{const e=sim();e.s.tarefas=[{estado:'espera',setorId:'impressao',osId:'can'}];a.doesNotMatch(e.mapaSetores('impressao'),/em espera/)});
test('Indicadores vedados a postos inclusive com dupla atribuição',()=>{const e=sim({posto:true,pcp:true});a.equal(e.html(),'');a.equal(e.metricas(),'')});
test('Indicadores separam risco, atraso e futuro',()=>{const r=sim().d();a.equal(r.g.abertas.length,2);a.equal(r.g.risco.length,1);a.equal(r.g.atrasadas.length,1);a.equal(r.futuras,1);a.equal(r.ativas,3)});
test('Acompanhamento externo não se confunde com bloqueio',()=>{const e=sim();e.s.tarefas[1].saida='retirada';const r=e.d();a.equal(r.partes.reduce((s,x)=>s+x[1],0),r.ativas);a.equal(r.g.saidas.length,1);a.equal(r.carga[0].bloq,1)});
test('Etapa agrupada aparece no setor correspondente',()=>{const e=sim();e.s.tarefas[0].area210='portas';a.match(e.html(),/Montagem de portas e outros/)});
test('Histórico com virada mensal, fuso de Brasília e ordens encerradas',()=>{
 const e=sim();for(const osId of ['enc','can','semVinculo'])e.s.tarefas.push({osId,estado:'concluida',fim:Date.parse('2026-03-01T02:59Z')});
 const r=e.d();a.equal(r.dias.size,7);a.equal(r.dias.get('2026-02-28'),1);a.equal(r.dias.get('2026-03-01'),r.g.finalizadas.length);
});
test('Sem dados não cria barra fictícia nem divide por zero',()=>{const e=sim();e.s.tarefas=[];a.doesNotMatch(e.html(),/NaN|undefined|Infinity/);a.match(e.html(),/Sem etapas atuais/)});
test('Data inválida indica indisponibilidade',()=>{const e=sim();e.c.agora=null;a.match(e.html(),/Data do servidor indisponível/)});
test('Atalhos usam as mesmas listas da Central e preservam a leitura',()=>{
 const e=sim({pcp:true}),antes=JSON.stringify(e.s),html=e.html();
 a.match(html,/data-fx="central.lista"/);a.match(html,/data-fx="mapa-setor"/);
 for(const [,k] of html.matchAll(/data-fx="central.lista" data-key="([^"]+)"/g))a.ok(e.central208.lista(e.s,e.central208.dados(e.s,e.c),k,0));
 a.equal(JSON.stringify(e.s),antes);
});
test('Entrada de Indicadores abre o painel e preserva o relatório detalhado',()=>{const e=sim();e.s.tarefas=[];const x=e.metricas();a.match(x,/Indicadores de produção/);a.match(x,/Permanência por setor/);a.match(x,/Detalhes das filas/)});

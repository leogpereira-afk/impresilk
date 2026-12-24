'use strict';
// Dados fictícios. As funções são carregadas na mesma IIFE da tela, sem rede.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{central208,painelGestao208,acaoGestao208,atualizarTV208,ui,config(s,c,r){ui.s=s;ui.ctx=c;rota="central";raiz=r}});})();'),env);
const {central208:m,painelGestao208:tela}=env;
const agora=Date.parse('2026-11-03T01:00:00Z'),admin={gestao:true,id:'teste',agora},pcp={pcp:true,agora};
function exemplo(){
 const t={osId:'os',itemId:'i',setorId:'impressao',estado:'espera',nome:'Pendente',motivo:'Conferir revisão',tempo:{espera:100}};
 const s={versao:4,piloto:true,setores:[{id:'impressao',nome:'Impressão'},{id:'acabamento',nome:'Acabamento'}],
  os:[{id:'os',numero:'TESTE',prazo:'2026-11-01',liberada:true,itens:[{id:'i',nome:'Adesivo'},{id:'j',nome:'Lona'}]},
   {id:'b',numero:'B',prazo:'2026-11-02',itens:[{id:'i',nome:'Recorte'}]},
   {id:'c',numero:'C',encerrada:true,itens:[{id:'i'}]}],
  tarefas:[{...t,id:'x'},{...t,id:'y',setorId:'acabamento',tempo:{espera:200}},{...t,id:'z',itemId:'j',estado:'fila'},
   {...t,id:'w',osId:'b',estado:'retrabalho'},{...t,id:'v',osId:'c'},{...t,id:'u',estado:'cancelada'},{...t,id:'p',estado:'prevista'}],
  financeiro208:[{osId:'os',itemId:'i',saldoCentavos:10001,custoCentavos:1200,contratadoCentavos:10002,faturadoCentavos:1,recebidoCentavos:0},
   {osId:'os',itemId:'j',saldoCentavos:90000},{osId:'b',itemId:'i',saldoCentavos:1200},{osId:'c',itemId:'i',saldoCentavos:3400}]};
 return s;
}
test('Central • não soma duas vezes o item bloqueado em paralelo. Prevalece a espera mais longa',()=>{
 const s=exemplo(),original=JSON.stringify(s),d=m.dados(s,admin),f=d.f;
 A.equal(f.saldo.valor,11201);A.equal(f.saldo.n,2);A.equal(f.parados.length,2);A.equal(f.investido.valor,1200);
 A.equal(f.contratado.valor,10002);A.equal(f.faturado.valor,1);A.equal(f.recebido.valor,0);A.equal(f.aFaturar.valor,10001);
 A.equal(f.grupos.find(g=>g.setor==='acabamento').saldo.valor,10001);
 A.equal(f.grupos.reduce((n,g)=>n+g.saldo.valor,0),f.saldo.valor);
 A.equal(d.grupos.abertas.length,2);A.equal(d.grupos.retidas.length,3);
 A.match(tela(s,admin),/Dinheiro parado/);A.equal(JSON.stringify(s),original);
});
test('Central • não substitui ausência, vínculo ambíguo, falta de rateio ou valor inválido por zero',()=>{
 for(const dado of [undefined,null,NaN,1.5,Number.MAX_SAFE_INTEGER+1,-1,'1200']){
  const s=exemplo();s.financeiro208=[{osId:'os',itemId:'i',saldoCentavos:dado}];
  A.equal(m.dados(s,admin).f.saldo.valor,null);
 }
 const s=exemplo();s.financeiro208.push(s.financeiro208[0]);s.os[1].bloqueada=true;
 A.equal(m.dados(s,admin).f.saldo.valor,null);A.match(tela(s,admin),/Não apurado/);
 s.financeiro208=[];A.doesNotMatch(tela(s,admin),/R\$/);
 s.financeiro208=[{osId:'os',itemId:'i',saldoCentavos:0}];A.equal(m.dados(s,admin).f.saldo.valor,0);
 s.os[0].itens.push({...s.os[0].itens[0]});A.equal(m.dados(s,admin).f.saldo.valor,null);
});
test('Central • não soma saldo maior que contratado, nem inventa valor a faturar',()=>{
 const s=exemplo();s.financeiro208=[{osId:'os',itemId:'i',saldoCentavos:2000,contratadoCentavos:1000,faturadoCentavos:1500}];
 const f=m.dados(s,admin).f;A.equal(f.saldo.valor,null);A.equal(f.aFaturar.valor,null);
});
test('Central • sem dados financeiros para PCP, posto e perfis de aprovação, inclusive em acessos diretos',()=>{
 const s=exemplo();
 Object.defineProperty(s,'financeiro208',{get(){throw Error('Acesso indevido')}});
 for(const c of [null,{aprova:true},{posto:true,gestao:true},{posto:true,pcp:true}]){
  A.equal(tela(s,c),'');A.equal(m.tv(s,c),'');A.equal(m.dados(s,c),null);
 }
 A.doesNotMatch(tela(s,pcp),/Finanças|Dinheiro parado|Faturamento|R\$/);
 A.equal(m.lista(s,m.dados(s,pcp),'linhas',0),'');A.equal(m.lista(s,m.dados(s,pcp),'parados',0),'');
 A.match(m.tv(s,admin),/Produção/);
});
test('Central • a TV usa só contagens, hora e setores fixos. Oculta identidades, títulos e texto de origem',()=>{
 const s=exemplo(),sigilo='Não exibir';s.os[0].numero=s.os[0].cliente=s.setores[0].nome=s.tarefas[0].nome=s.tarefas[0].motivo=sigilo;
 s.tarefas[0].setorId=sigilo;
 const html=m.tv(s,{...admin,nome:sigilo});
 A.doesNotMatch(html,/Não exibir|R\$|TESTE|Conferir revisão|data-fx=/);
 A.match(html,/Outra fila/);A.match(html,/Posição de/);
 const tv={};env.config(s,admin,{querySelector:()=>tv});
 A.equal(env.atualizarTV208({s,ctx:admin}),true);A.equal(tv.outerHTML,html);
 A.equal(env.atualizarTV208({s,ctx:{...admin,id:'outro'}}),false);A.match(tv.textContent,/interrompida/);
});
test('Central • vencimento em Brasília, risco separado, etapas futuras e limitação do piloto não são bloqueios físicos',()=>{
 const s=exemplo();s.tarefas.push({id:'hoje',osId:'os',estado:'concluida',fim:agora-60000},{...s.tarefas[0],id:'ret',saida:'retirada'},{...s.tarefas[0],id:'acompanhar',motivo:'Execução fora do piloto'});
 s.os.push({id:'ruim',prazo:'2026-02-30'},{id:'ultima',prazo:'2026-11-08'},{id:'prox',prazo:'2026-11-09'});
 const d=m.dados(s,admin),g=d.grupos;
 A.equal(d.hoje,'2026-11-02');A.equal(d.fim,'2026-11-08');A.equal(g.atrasadas.length,1);A.equal(g.risco.length,1);
 A.equal(g.risco[0].id,'b');A.equal(g.semPrazo.length,1);A.equal(g.semana.length,2);A.equal(g.saidas.length,2);
 A.equal(g.finalizadas.length,1);A.equal(g.retidas.length,3);A.equal(g.prioridade[0].id,'y');
});
test('Central • Silk aponta compras por O.S. distinta, expõe evidência escapada e não executa mudanças',()=>{
 const s=exemplo();s.materiais=['x','x','y','w'].map(tarefaId=>({codigo:'<img onerror=1>',tarefaId,falta:1}));
 s.tarefas[1].motivo='<script>';const d=m.dados(s,admin),html=tela(s,admin);
 A.equal(d.grupos.material.length,3);A.match(html,/em 2 O.S./);A.match(html,/&lt;script&gt;/);
 A.doesNotMatch(html,/<script>|<img|data-fx="(finalizar|mover|comprar|liberar)"/);
 A.match(m.lista(s,d,'material',0),/central.etapa/);
});
test('Central • os simuladores comparam o limite seguinte, frota e saldo em centavos',()=>{
 const s=exemplo(),d=m.dados(s,admin);
 A.match(m.simular('prazo',[480,360,180]),/2 turno/);
 A.match(m.simular('maquina',[40,30,55]),/15 min/);A.match(m.simular('contratar',[45,30,40]),/0 min/);
 A.match(m.simular('equipe',[2,1,2,4]),/Ganho de 0/);
 A.match(m.simular('faturar',[50],'',s,d),/50,01/);A.match(m.simular('faturar',[120],'',s,d),/0 a 100/);
 A.match(m.simular('prazo',[0,0,1]),/positiva/);A.match(m.simular('urgente',[NaN,10]),/inteiros/);
});
test('Central • urgência e manutenção listam somente as O.S. que passam da janela teórica',()=>{
 const s=exemplo();s.tarefas[2].maquinaId='m';s.previsao={agenda:[{id:'z',fim:440}]};
 for(const id of ['urgente','parada']){
  A.match(m.simular(id,[60,480],'m',s,m.dados(s,admin)),/TESTE/);
  A.doesNotMatch(m.simular(id,[40,480],'m',s,m.dados(s,admin)),/TESTE/);
  A.match(m.simular(id,[60,480],'outra',s,m.dados(s,admin)),/Sem etapas alocadas/);
 }
});
test('Central • carteira vazia, paginação e composição em volume',()=>{
 const s={os:[],tarefas:[],setores:[]};
 A.doesNotMatch(tela(s,admin),/NaN|undefined|R\$/);
 for(let i=0;i<2500;i++){
  s.os.push({id:'o'+i,numero:'N'+i,itens:[{id:'k'}]});
  s.tarefas.push({id:'t'+i,osId:'o'+i,itemId:'k',estado:'espera',setorId:'x'});
 }
 const d=m.dados(s,admin),lista=m.lista(s,d,'parados',25);
 A.equal(d.f.parados.length,2500);A.equal(d.f.saldo.valor,null);
 A.match(lista,/26 a 50 de 2500/);A.equal((lista.match(/data-fx="central.os"/g)||[]).length,25);
 A.match(lista,/Próximos/);
});

test('Central • separa candidatas, agenda futura, ordens canceladas e carga real de cada máquina',()=>{
 const s=exemplo();
 s.os.push({id:'cancelada',cancelada:true});
 s.tarefas.push({id:'ignorar',osId:'cancelada',estado:'concluida',fim:agora});
 s.pedidos=[{origemId:'candidata',itens:[{id:'i'}]},{origemId:'bloq',itens:[{}],bloqueada:true}];
 s.maquinas=[{id:'equip',nome:'Modelo de exemplo'}];s.tarefas.forEach(t=>t.maquinaId='equip');
 const d=m.dados(s,admin);
 A.equal(d.grupos.finalizadas.length,0);A.equal(d.porMaquina.get('equip').length,4);
 const html=tela(s,admin);
 A.match(html,/A planejar · 1/);A.match(html,/Ver etapas · 4/);A.match(m.lista(s,d,'',0,'equip'),/Modelo de exemplo/);
});
test('Central • os atalhos de simulação exigem perfil autorizado e não alteram as ordens',async()=>{
 const s=exemplo(),inicial=JSON.stringify(s);
 const resultado={textContent:''},caixa={dataset:{cenario:'prazo'},querySelectorAll:()=>['320','100','450'].map(value=>({value})),querySelector:x=>x==='output'?resultado:null};
 const botao={closest:()=>caixa};
 env.config(s,{...admin,posto:true});await env.acaoGestao208('central.simular','prazo',botao);A.equal(resultado.textContent,'');
 env.config(s,pcp);await env.acaoGestao208('central.simular','prazo',botao);A.match(resultado.textContent,/2 turnos/);
 caixa.dataset.cenario='faturar';resultado.textContent='';await env.acaoGestao208('central.simular','faturar',botao);A.equal(resultado.textContent,'');
 A.equal(JSON.stringify(s),inicial);
});

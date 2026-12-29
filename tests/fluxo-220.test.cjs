'use strict';
// Somente projeções e identidades artificiais. Não usa API, banco ou nomes reais.
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),A=require('node:assert/strict');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const casa=fs.readFileSync(require.resolve('../casa.js'),'utf8');
const agora=Date.parse('2027-01-01T02:40:00Z'),dia='2026-12-31';
const f={document:{readyState:'loading',body:{hasAttribute:()=>false},getElementById:()=>null,addEventListener(){}},window:{},location:{protocol:'https:',hostname:'teste.invalid'},setInterval(){}};
vm.runInNewContext(casa.slice(casa.indexOf('const SLA_FAIXAS'),casa.indexOf('\n}',casa.indexOf('function slaEntregas'))+2),f);
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,
 'Object.assign(globalThis,{posicao211,painelTrabalho211,contar211,assinaturaFonte220,revogou220,atalhoPermitido220,operacao220,baixas220,listaEquipes220,ordenarColuna220,corresponde219,avisoSeparacao220,agendaClassica220,escalaVisita220,mesmoTrecho220,aoFecharAtalho220,duplasCorrecao220,reprogramarCorrecao220,comandoDupla220,presenca220,painelEquipes220,painelSla220,quadro,ui});})();'),f);
const o=(id,extra={})=>({id,numero:id,cliente:'Oficina fictícia',origemId:id,liberada:true,itens:[{id:'item',nome:'Placa'}],...extra});
const t=(id,osId,estado,horas=0)=>({id,osId,itemId:'item',nome:'Produzir',setorId:'impressao',estado,tempo:{espera:horas*3600000,setor:horas*3600000}});
const dados=()=>({versao:21,empresa:'amostra',oficina210:[],piloto:true,pedidos:[],pranchas:[],os:[o('a'),o('b',{bloqueada:true}),o('c',{cancelada:true}),o('d',{encerrada:true})],tarefas:[t('1','a','espera',5),t('2','b','prevista'),t('3','c','espera',12),t('4','d','espera',12)],limites:{impressao:4},fontes:{em:agora,carteira211:{em:agora,prazosEm:agora,numeros:['1','2','3'],prazos:{1:dia,2:'2026-12-28',3:'2026-12-28'},situacoes:{1:'PRODUCAO',2:'PRODUCAO',3:'CONCLUIDO'}},bloqueios212:{em:agora,linhas:[]}}});
const ctx={gestao:true,id:'000001',agora};
test('Bloqueio de origem sai do total de trabalho e permanece disponível para revisão',()=>{
 const s=dados(),antes=JSON.stringify(s);
 A.deepEqual([...f.posicao211(s)].map(x=>x.numero),['a']);
 A.match(f.painelTrabalho211(s,ctx),/O.S. a fazer<\/span><strong>1/);
 A.match(f.painelTrabalho211(s,ctx),/Origem em revisão/);
 A.equal(JSON.stringify(s),antes);
});
test('Farol comercial mantém recorte por data de Brasília sem somar concluídas no atraso',()=>{
 const r=f.contar211(dados(),agora);
 A.deepEqual([r.total,r.hoje,r.atrasadas,r.concluidas],[3,1,1,1]);
});
for(const [nome,mudar] of Object.entries({
 'hora dos produtos':s=>s.fontes.em++,
 'prazo':s=>s.fontes.carteira211.prazosEm++,
 'carteira':s=>s.fontes.carteira211.em++,
 'bloqueios':s=>s.fontes.bloqueios212.linhas.push({numero:'1',codigo:'linhas'}),
 'ordem habilitada':s=>s.pedidos.push(o('nova')),
 'revalidação da origem':s=>s.os[0].bloqueada=true,
 'retirada de fonte':s=>delete s.fontes.carteira211
}))test('Nova leitura mesmo sem mudar a versão do fluxo · '+nome,()=>{
 const s=dados(),a=f.assinaturaFonte220(s);A.equal(a,f.assinaturaFonte220(structuredClone(s)));mudar(s);
 A.notEqual(a,f.assinaturaFonte220(s));A.equal(s.versao,21);
});
for(const [nome,mudar] of Object.entries({
 'cartão removido':r=>r.s.tarefas.pop(),
 'prancha removida':r=>r.s.pranchas=[],
 'versão do JPG':r=>r.s.pranchas[0].versao++,
 'selo retirado':r=>r.s.pranchas[0].aprovadas=[],
 'perfil':r=>r.ctx.gestao=false,
 'Design':r=>r.ctx.design=true,
 'destinos de posto':r=>r.ctx.escopo=['x']
}))test('Revalida o recorte do acesso · '+nome,()=>{
 const s=dados();s.pranchas=[{id:'j',versao:1,aprovadas:['1']}];
 const r=structuredClone({s,ctx});A.equal(f.revogou220({s,ctx},r),false);mudar(r);A.equal(f.revogou220({s,ctx},r),true)
});
for(const [nome,papel,c,abas,quais] of [
 ['gestão','admin',ctx,'*','classico equipes sla'],
 ['planejamento','pcp',{pcp:true},['pcp','performance'],'classico equipes'],
 ['sem entregas','admin',ctx,['pcp'],'classico'],
 ['sem equipes','pcp',ctx,['pcp','entregas'],'classico sla'],
 ['sem operação','comercial',ctx,'*',''],
 ['funcionário','admin',{...ctx,posto:true},'*',''],
 ['design','admin',{...ctx,design:true},'*',''],
 ['somente layout','admin',{aprova:true},'*',''],
 ['acesso pendente','admin',ctx,undefined,'']
])test('Atalhos por autorização · '+nome,()=>{
 const liberados=['classico','equipes','sla','desconhecido'].filter(k=>f.atalhoPermitido220(k,c,{papel},abas));
 A.equal(liberados.join(' '),quais);
 for(const k of liberados)A.equal(f.atalhoPermitido220(k,c,{papel,trocarSenha:true},abas),false);
});
test('Fila real considera espera explícita, limite configurado, sem prazo e a origem',()=>{
 const s=dados();s.tarefas.push(t('5','a','retrabalho',4),t('6','a','fila',0),t('7','a','concluida',7),t('8','a','prevista'),{...t('9','a','espera',12),setorId:'outro'});
 const x=f.operacao220(s);
 A.deepEqual([x.vencidas.length,x.dentro.length,x.semMeta.length,x.fila.length],[1,1,1,1]);
 A.equal(x.vencidas[0].t.id,'1'); A.equal(x.setores.reduce((n,l)=>n+l.n,0),3)
});
test('Baixa financeira é medida em dias corridos com denominador explícito',()=>{
 const itens=[{numero:'1',data:dia,previsao:dia},{numero:'2',data:dia,previsao:'2026-12-29'},{numero:'3',data:dia},{numero:'4',data:dia,previsao:'2026-02-29'},{numero:'5',data:'2027-01-01'}];
 const m=f.baixas220(itens,[],dia);
 A.deepEqual([m.sla.total,m.sla.emDia,m.sla.semRegua,m.sla.mediaAtraso,m.sla.pctEmDia],[4,1,2,2,50]);
 A.equal(f.baixas220([],[],dia).sla.pctEmDia,null)
});
test('Repetição idêntica não dobra a baixa e conflito de prazo vai para sem régua',()=>{
 const a={numero:'8',data:dia,previsao:dia};
 A.equal(f.baixas220([a,a],[],dia).sla.total,1);
 const amb=f.baixas220([a,{...a,previsao:'2026-12-29'}],[],dia);
 A.equal(amb.sla.semRegua,1);A.equal(amb.sla.pctEmDia,null);
});
test('A previsão do card só complementa identificação única e compatível',()=>{
 const a={numero:'8',data:dia,empresa:'exemplo'},b={numero:'8',previsaoEntrega:dia,empresa:'exemplo'};
 A.equal(f.baixas220([a],[b],dia).sla.emDia,1);
 A.equal(f.baixas220([a],[b,b],dia).sla.semRegua,1);
 A.equal(f.baixas220([a],[{...b,empresa:'outra'}],dia).sla.semRegua,1);
});
test('Equipe, apoio e programação distinguem serviços de registros cancelados, sem repetir uma visita',()=>{
 const s=dados();
 s.equipesPlano208=[{id:'x',nome:'Equipe Azul',pessoas:['100001']},{id:'y',nome:'Equipe Verde',pessoas:['100002']}];
 const v={id:'a',osId:'a',equipeId:'x',apoioId:'y',destino:'instalacao',data:dia,inicio:'08:30',fim:'10:30'};
 s.saidas208=[v,v,{...v,id:'b',cancelada:true},{...v,id:'c',osId:'b'},{...v,id:'d',osId:'d'}];
 const x=f.listaEquipes220(s,dia);
 A.equal(x[0].servicos.length,1);A.equal(x[1].servicos.length,1);A.equal(x[1].servicos[0].apoio,true)
});
test('A ordenação compartilhada não reinterpreta o histórico nem perde cartões com páginas',()=>{
 const a=Array.from({length:70},(_,i)=>({...t('card'+i,'a',i===0?'concluida':'fila'),posicao219:70-i}));
 const b=f.ordenarColuna220(a,null);
 A.equal(b[0].id,'card0');A.equal(b[1].id,'card69');A.equal(new Set(b.map(t=>t.id)).size,70);A.equal(a[1].id,'card1')
});

test('Separação parcial avisa o PCP em unidades reais sem expor dados do grupo ao posto',()=>{
 const s=dados(),t=s.tarefas[0];t.faltasPlano=1;
 s.resumoCompras208=[{material:'vinil <branco>',unidade:'m²',linhas:[
  {osId:'a',tarefaId:'1',necessaria:2000,separada:500},
  {osId:'b',tarefaId:'1',necessaria:3000,separada:0},
  {osId:'a',tarefaId:'2',necessaria:7000,separada:0}
 ]}];
 const aviso=f.avisoSeparacao220(s,t,ctx);
 A.match(aviso,/1,5 m² de vinil &lt;branco&gt;/);A.doesNotMatch(aviso,/3 m²|7 m²|<branco>/);
 for(const c of [{posto:true},{design:true},{}])A.equal(f.avisoSeparacao220(s,t,c),'');
 A.equal(f.avisoSeparacao220(s,{...t,estado:'concluida'},ctx),'');
});
test('A pesquisa de fila longa encontra a última ordem sem achatar identidade, escopo ou prioridade',()=>{
 const s=dados(),ordens=new Map(),lote={campos:new Map(),ordens};
 const ts=Array.from({length:5000},(_,n)=>{
  const id='x'+Math.floor(n/5);
  ordens.set(id,o(id,{cliente:'Cliente de teste '+id,numero:id}));
  return {...t('c'+n,id,'fila'),prioridade:n===4999};
 });
 s.os=[...ordens.values()];s.tarefas=ts;
 const achar=(busca,chip)=>ts.filter(t=>f.corresponde219(s,t,busca,chip,lote));
 A.equal(achar('x999','').length,5);A.equal(lote.campos.size,5000);
 A.deepEqual(achar('CLIENTE x999','prioridade').map(k=>k.id),['c4999']);
 A.equal(achar('x1000','').length,0);
});

test('Agenda do atalho respeita cancelamento, ID anterior e vínculo explícito sem presumir apelido',()=>{
 const m=require('../operacao.js');
 const id='100123',antigo='990012';
 m.usarPessoas(()=>({pessoas:[{id,nome:'Pessoa de Laboratório',anteriores:[antigo]},
  {id:'222222',nome:'Duplicidade um',idRepetido:true},{id:'222222',nome:'Duplicidade dois'}],
  vinculos:[{apelido:'Operador A',id}]}));
 try{
  const criar=(numero,pessoa=id,extras={})=>({numero,tipo:'externo',instalacao:{data:dia},equipe:[pessoa],...extras});
  const visitas=f.agendaClassica220(m,[
   criar('1',id,{cancelamento:{ativo:true,motivo:'Erro de cadastro da oficina'}}),
   criar('2',id,{finalizadaEm:dia}),criar('3',antigo),criar('4','Operador A'),criar('5'),
   criar('6','Pessoa de Laboratório'),criar('7','222222'),criar('8',id,{arquivada:true}),
   criar('9',id,{tipo:'interno'}),criar('10',id,{equipe:[id,id,antigo]})],dia);
  A.deepEqual([...visitas.get(id)],['3','4','5','10']);
  A.equal(visitas.size,1);
 }finally{m.usarPessoas(null)}
});

test('Baixa sem dia previsto e cópia com data inválida não recebem o prazo da ficha, em qualquer ordem',()=>{
 const a={numero:'1',data:dia},b={...a,previsao:'2026-02-30'};
 for(const lista of [[a,b],[b,a]]){
  const r=f.baixas220(lista,[{numero:'1',previsaoEntrega:dia}],dia);
  A.equal(r.semRegua.length,1); A.equal(r.sla.pctEmDia,null);
 }
});
test('Saída aceita mantém a equipe e o apoio comprometidos até a devolução',()=>{
 const s=dados();s.equipesPlano208=[{id:'a',nome:'Azul'},{id:'b',nome:'Verde'}];
 const v={id:'s',osId:'a',destino:'instalacao',equipeId:'a',apoioId:'b',data:dia,partida:{},aceite:{}};
 s.saidas208=[v];
 for(const e of f.listaEquipes220(s,dia)){
  A.equal(e.hoje.length,1);A.equal(e.hoje[0].retornoPendente,true);
 }
 v.retorno={};
 A.ok(f.listaEquipes220(s,dia).every(e=>e.servicos.length===0));
});
test('Equipes sem fonte não afirma zero e a presença segue o dia da leitura do quadro',()=>{
 const anterior={...f.ui};
 const el={querySelector:()=>null,querySelectorAll:()=>[]};let visto='';
 f.ui.s=dados();f.ui.ctx=ctx;f.STORE={};f.pessoasRH=()=>[];f.presencaRH=d=>{visto=d;return {}};
 try{
  f.painelEquipes220(el,()=>true);
  A.equal(visto,dia);
  A.equal(el.innerHTML.match(/<b>–<\/b>/g)?.length,3);
 }finally{delete f.presencaRH;delete f.pessoasRH;delete f.STORE;f.ui.s=anterior.s;f.ui.ctx=anterior.ctx}
});

test('A composição atual não substitui a escala da viagem nem seu líder',()=>{
 const e={id:'x',pessoas:['1']},a={id:'y',pessoas:['2']};
 const v={equipeId:'x',apoioId:'y',escala:{lider:'Líder <A>',pessoas:[{id:'1',equipeId:'x',nome:'Líder <A>'},{id:'2',equipeId:'y',nome:'Pessoa B'}]}};
 const m=new Map([['x',e],['y',a]]),p=new Map(v.escala.pessoas.map(l=>[l.id,l]));
 const r=f.escalaVisita220(v,m,p);A.equal(r.mudou,false);
 A.match(r.html,/Pessoa B \(apoio\)/);A.doesNotMatch(r.html,/<A>/);
 e.pessoas=['3'];const depois=f.escalaVisita220(v,m,p);
 A.ok(depois.mudou);A.match(depois.html,/Rever composição/);A.match(depois.html,/Líder da saída/);
});
test('SLA usa o lote para abrir e a consulta do mês no clique expresso, inclusive com cópia velha',async()=>{
 const anterior={...f.ui},lista=[],botao={};
 const area={querySelectorAll:()=>[],querySelector:()=>botao};
 const el={querySelectorAll:()=>[],querySelector:()=>area};
 let pacote=null;
 f.ui.s={...dados(),tarefas:[],setores:[]};f.ui.ctx=ctx;f.navigator={onLine:true};
 f.STORE={entreguesFresco:()=>!!pacote,entreguesMes:()=>pacote,pullEntreguesLote:async l=>{lista.push(l.join());},
  pullEntreguesMes:async(mes,forcar)=>{lista.push([mes,forcar].join('/'));return pacote}};
 try{
  f.painelSla220(el,()=>true);await new Promise(r=>setImmediate(r));
  A.equal(lista.join(),'2026-12');A.match(area.innerHTML,/Sem leitura/);
  pacote={velho:true,os:[],mes:'2026-12'};f.painelSla220(el,()=>true);
  await Promise.all([botao.onclick(),botao.onclick()]);
  A.equal(lista.join(),'2026-12,2026-12/true');A.match(area.innerHTML,/confirmar a atualização/);
  f.navigator.onLine=false;await botao.onclick(); A.equal(lista.length,2);A.match(area.innerHTML,/conexão/);
 }finally{delete f.navigator;delete f.STORE;f.ui.s=anterior.s;f.ui.ctx=anterior.ctx}
});

test('A retomada no mesmo posto mantém motivo, O.S. e evento da operação sem trazer campos estranhos',()=>{
 const env={...f,sessionStorage:{getItem:()=>JSON.stringify(cmd)}};
 const base={id:'cartao',evento:'lab-evento-1',versaoFluxo:12};
 let cmd={...base,tipo:'retrabalho',motivo:'Impressão',qtd:'2',estranho:'x'};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,
  "ui.ctx={posto:true,id:'100001'};ui.s={empresa:'lab'};terminal={terminal:'p1'};globalThis.rec=()=>{recuperarEnvio();return JSON.stringify(fila[0])}})();"),env);
 A.deepEqual(JSON.parse(env.rec()),{...base,tipo:'retrabalho',motivo:'Impressão',qtd:'2'});
 cmd={...cmd,motivo:'texto não cadastrado'};
 A.deepEqual(JSON.parse(env.rec()),{...base,tipo:'retrabalho',qtd:'2'});
 cmd={...base,tipo:'finalizar',osId:'ordem-X',qtd:9};
 A.deepEqual(JSON.parse(env.rec()),{...base,tipo:'finalizar',osId:'ordem-X'});
});

test('O close anterior não apaga o atalho que acabou de abrir e o último devolve o foco',()=>{
 let apagou=0,foco=0;const v={isConnected:true},e={isConnected:true,focus:()=>foco++};
 const d=Object.assign(new EventTarget(),{open:true,replaceChildren:()=>apagou++,removeAttribute:()=>{}});
 f.aoFecharAtalho220(d,v,e);d.dispatchEvent(new Event('close'));
 A.equal(apagou,0);A.equal(foco,0);d.open=false;d.dispatchEvent(new Event('close'));
 A.equal(apagou,1);A.equal(foco,1);d.dispatchEvent(new Event('close'));A.equal(apagou,1)
});
test('Reprogramar correção usa um par válido, preserva instruções e exige conferência do PCP',()=>{
 const anterior={...f.ui},s=dados(),t=s.tarefas[0];
 Object.assign(t,{pendente:true,refazer:2,maquinaId:'m1',pessoaId:'p1',prioridade:true,instrucao:'Usar amostra'});
 Object.assign(s,{setores:[{id:'impressao'}],planoMaquinas:true,pessoas:[{id:'p1',nome:'Pessoa',ativo:true}],
  maquinas:['m1','m2'].map(id=>({id,nome:id,setores:['impressao'],uso:'impressao',disponivel:id==='m2'})),
  acessos:[{pessoaId:'p1',setorId:'impressao',executar:true}],
  qualificacoes:[{pessoaId:'p1',recurso:'m1'},{pessoaId:'p1',recurso:'m2'}]});
 f.ui.s=s;f.ui.ctx={pcp:true,agora};
 try{
  A.match(f.reprogramarCorrecao220(t),/Reprogramar correção/);
  const v={dupla:f.duplasCorrecao220(t)[0].id,compatibilidade:true};
  A.throws(()=>f.comandoDupla220(t,{...v,compatibilidade:false}));
  const cmd=f.comandoDupla220(t,v);
  A.equal(cmd.tipo,'atribuir');A.equal(cmd.maquinaId,'m2');A.equal(cmd.instrucao,t.instrucao);A.ok(cmd.prioridade);
  for(const extra of [{corrigido:{}},{revisar:true},{estado:'fila'},{pendente:false},{estado:'concluida'}]){
   A.throws(()=>f.comandoDupla220({...t,...extra},v))
  }
  s.maquinas[0].disponivel=true;A.equal(f.reprogramarCorrecao220(t),'');
  s.maquinas[0].disponivel=false;s.acessos[0].executar=false;A.throws(()=>f.comandoDupla220(t,v));
  s.acessos[0].executar=true;f.ui.ctx=ctx;A.equal(f.reprogramarCorrecao220(t),'');
 }finally{f.ui.s=anterior.s;f.ui.ctx=anterior.ctx}
});

test('Fila extensa preserva só cartões idênticos da mesma leitura na ordem atual',()=>{
 const a=Array.from({length:30},(_,id)=>({id}));
 A.equal(f.mesmoTrecho220(a,a.slice(0,9),4,4),true);
 A.equal(f.mesmoTrecho220(a,a.slice(0,3),4,4),false);
 A.equal(f.mesmoTrecho220(a,a,4,28),false);
 A.equal(f.mesmoTrecho220(a,[a[1],a[0],...a.slice(2)],4,4),false);
 A.equal(f.mesmoTrecho220(a,[{...a[0]},...a.slice(1)],4,4),false);
 A.equal(f.mesmoTrecho220([],[],0,4),false);
});
test('SLA montado antes da abertura só consulta enquanto permanecer autorizado',()=>{
 const anterior={...f.ui},area={querySelectorAll:()=>[],querySelector:()=>({})};
 const el={querySelectorAll:()=>[],querySelector:()=>area};
 f.ui.s={...dados(),tarefas:[],setores:[]};f.ui.ctx=ctx;
 let liberado=false,leituras=0;
 f.STORE={entreguesFresco:()=>true,entreguesMes:()=>{leituras++;return null}};
 try{
  const abrir=f.painelSla220(el,()=>liberado,true);
  A.equal(leituras,0);abrir();A.equal(leituras,0);
  liberado=true;abrir();A.equal(leituras,1);
  liberado=false;abrir();A.equal(leituras,1);
 }finally{delete f.STORE;f.ui.s=anterior.s;f.ui.ctx=anterior.ctx}
});
test('Cabeçalho do quadro não sobrepõe a segunda marca ao título',()=>{
 const css=fs.readFileSync(require.resolve('../fluxo-pcp.css'),'utf8');
 A.ok(css.includes('.fx .fx-view .fx-top.geral219::before{content:none}'));
});

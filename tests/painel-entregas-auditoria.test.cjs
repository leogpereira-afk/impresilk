'use strict';
// Cenários fictícios de apresentação. Nunca consulta a operação.
const test=require('node:test'), assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const fonte=process.env.PCP_PAINEL_TESTE||path.resolve(__dirname,'..');
const p={de:'2026-12-01',ate:'2026-12-15'};
function montar(papel='admin'){
 const store={
  getAllOS:()=>[],getQueue:()=>[],getCFG:()=>({}),valores:()=>({}),getOS:()=>null,
  entreguesMes:()=>({os:[],em:'2026-12-15T15:00:00Z'}),pullEntreguesMes(){},
  api:async()=>{throw Error('consulta não prevista')}
 };
 const ctx=vm.createContext({console,STATE:{user:{papel},_fPerf:{...p}},STORE:store,
  podeVerValores:()=>['admin','pcp'].includes(papel),crachaEhToque:()=>false,
  esc:x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),
  localStorage:{getItem:()=>null},document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null},
  navigator:{onLine:true},setTimeout,clearTimeout});
 for(const f of ['operacao.js','casa.js','performance.js','perdas.js']){
  vm.runInContext(fs.readFileSync(path.join(fonte,f),'utf8'),ctx,{filename:f});
 }
 ctx.run=x=>vm.runInContext(x,ctx);
 return ctx;
}
const baixa=(id,dia='2026-12-02',rev=2)=>({id,rev,numero:'F-'+id,tipo:'externo',finalizadaEm:dia+'T13:00:00Z',finalizadoPor:'Mubisys (auto)',valorTotal:30});
const ficha=(numero,valor)=>({numero,valor,data:'2026-12-02',tipo:'externo'});
const anteriores=()=>['a','b','c'].map(id=>baixa(id,'2026-10-01'));
const feita=o=>({...o,rev:o.rev+1,entregaLancada:{data:'2026-10-01',em:'2026-12-04T10:00:00Z',por:'Teste'}});
const m=(chave,pct=100)=>({chave,nome:'Teste '+chave,percentual:pct});
const reg=(id,valor,extra={})=>({id,valor,confirmado:true,membros:[m('exemplo')],...extra});
const plain=x=>JSON.parse(JSON.stringify(x));
test('ERP. Campo nulo, vazio ou inválido permanece desconhecido e o zero real entra na média',()=>{
 const t=montar();
 const r=t.medidasEntregasERP([0,'0',null,undefined,'','  ',false,'x',12.31,1.30].map((v,i)=>ficha(i,v)));
 assert.deepEqual([r.n,r.validas,r.semValor,r.centavos,r.media],[10,4,6,1361,340]);
 assert.equal(t.medidasEntregasERP([ficha('a',null)]).media,null);
 assert.equal(t.medidasEntregasERP([]).media,null);
 assert.equal(t.valorKpiCasa({n:1,semValor:1,total:0}),'Sem valor informado');
 assert.match(t.valorKpiCasa({n:1,semValor:0,total:0}),/0,00/);
});
test('ERP. A mesma O.S. na divisa do mês só entra uma vez e a fonte fica intacta',()=>{
 const t=montar(),xs=[ficha(' F-A ',14.01),ficha('F-A',14.01),ficha('F-B',0)];
 const antes=JSON.stringify(xs);
 t.STORE.entreguesMes=mes=>({os:mes==='2026-11'?xs.slice(0,1):xs.slice(1)});
 const r=t.entreguesERP('2026-11-01','2026-12-15');
 assert.equal(r.os.length,2);assert.equal(t.medidasEntregasERP(r.os).centavos,1401);
 assert.equal(JSON.stringify(xs),antes);
});
test('ERP. Dois valores incompatíveis para uma O.S. pedem verificação e não escolhem um preço',()=>{
 const t=montar();
 for(const par of [[10,11],[11,10]]){
  t.STORE.entreguesMes=()=>({os:par.map(v=>ficha('F-A',v))});
  const r=t.entreguesERP(p.de,p.ate);
  assert.equal(r.os.length,1);assert.equal(r.os[0].valor,null);assert.ok(r.os[0].valorDivergente);
 }
});
test('ERP. Sem identificador confiável não se unem duas O.S. diferentes',()=>{
 const t=montar();t.STORE.entreguesMes=()=>({os:[ficha('  ',12),ficha('',5)]});
 assert.equal(t.entreguesERP(p.de,p.ate).os.length,2);
});
test('Fila. Os dois calendários têm diferenças nos dois sentidos e o filtro de técnico é uma terceira medida',()=>{
 const t=montar(),os=[baixa('x'),baixa('y'),baixa('z'),baixa('out','2026-11-18')];
 const erp={os:['F-x','F-y','F-out'].map(n=>ficha(n,30)),faltando:[],comErro:[]};
 const c=t.compararFilaEntregas(os,erp,1,p);
 assert.deepEqual([c.pcp,c.erp,c.filtro,c.comuns,c.parcial],[3,3,1,2,false]);
 assert.deepEqual(plain(c.soPCP),['F-z']);assert.deepEqual(plain(c.soERP),['F-out']);
 const incompleto=t.compararFilaEntregas(os,{...erp,comErro:['2026-12']},1,p);
 assert.ok(incompleto.parcial);assert.equal(incompleto.soPCP.length,0);
});
test('Fila. Sem resposta ou com paginação incompleta não se esconde uma pendência',async()=>{
 const t=montar(),locais=anteriores();
 for(const resposta of [null,{}, {os:[feita(locais[0])],nextAfter:'repetida'},'erro']){
  t.STORE.api=async()=>{if(resposta==='erro')throw Error('falhou');return resposta};
  const r=await t.lerHistoricoFilaEntregas(locais);
  assert.ok(r.parcial);assert.equal(r.lancadas.length,0);
 }
});
test('Fila. Só sai do subtotal a revisão posterior com ID exato e lançamento válido, sem gravação',async()=>{
 const t=montar(),locais=anteriores(),antes=JSON.stringify(locais),consultas=[];
 const itens=[feita(locais[0]),{...feita(locais[1]),id:'outra'}, {...feita(locais[2]),rev:1}];
 t.STORE.api=async q=>{consultas.push(q);return q.after?{os:itens.slice(1)}:{os:[itens[0]],nextAfter:'next'}};
 const r=await t.lerHistoricoFilaEntregas(locais);
 assert.deepEqual(plain(r.lancadas),['a']);assert.equal(JSON.stringify(locais),antes);
 assert.equal(consultas.length,2);assert.ok(consultas.every(q=>q.action==='list'&&q.escopo==='finalizadas'&&q.semTotal));
 assert.equal(consultas[1].after,'next');
});
test('Fila. Uma edição em trânsito, um desfazer ou a troca de perfil impedem baixa indevida',async()=>{
 const t=montar(),locais=anteriores();
 t.STORE.getQueue=()=>[{action:'upsert',os:locais[0]}];
 t.STORE.api=async()=>({os:[feita(locais[0]),{...feita(locais[1]),entregaLancada:{desfazer:true}},{...feita(locais[2]),numero:'F-outro'}]});
 assert.equal((await t.lerHistoricoFilaEntregas(locais)).lancadas.length,0);
 t.STORE.api=async()=>{t.STATE.user={papel:'operacao'};return {os:locais.map(feita)}};
 assert.equal((await t.lerHistoricoFilaEntregas(locais)).lancadas.length,0);
});
test('Fila. Sem rede, acesso de operação ou crachá por toque não há varredura adicional',async()=>{
 for(const e of ['offline','montagem','operacao','comercial','toque']){
  const t=montar(['offline','toque'].includes(e)?'pcp':e);let n=0;
  if(e==='toque')t.crachaEhToque=()=>true;
  if(e==='offline')t.navigator.onLine=false;
  t.STORE.api=async()=>{n++;return {os:anteriores().map(feita)}};
  assert.equal((await t.lerHistoricoFilaEntregas(anteriores())).lancadas.length,0);assert.equal(n,0);
 }
});
test('Performance. A cobertura é anterior às perdas. Um alerta de valor não vale como zero',()=>{
 const t=montar(),xs=[reg('a',125.01),reg('b',20.22,{perda:'instalacao'}),reg('c',null),reg('d',4.44,{confirmado:false}),reg('e',8.33,{avisoValor:'origens divergentes'})];
 t.perfFonteAtual=()=>({cobertura:{aLancar:2,aLancarCentavos:2000,aLancarSemValor:1}});
 const k=t.perfCoberturaMes(xs), r=t.perfResumoValor(xs,k);
 assert.deepEqual([k.valorRanking,k.total,r.semPontos,r.pontua,r.semValor,r.aConferir],[14523,17800,2022,12501,3,1277]);
 const html=t.perfContaHTML(xs);
 assert.match(html,/antes das perdas/i);assert.match(html,/125,01/);assert.match(html,/20,22/);assert.match(html,/178,00/);
});
test('Performance. Uma O.S. parcial em duas etapas e duas equipes mantém cada parcela e fecha por pessoa',()=>{
 const t=montar(), xs=['a','b'].map((id,i)=>reg(id,i?7.11:10.01,{osId:'mesma',entregaId:id,membros:[m('A',60),m('B',40)],grupos:[
  {equipeId:'E',membros:['A'],cota:6000},{equipeId:'',membros:['B'],cota:4000}]}));
 const antes=JSON.stringify(xs),r=t.perfRateioConferido(xs);
 assert.deepEqual([r.equipes+r.avulsos,r.pessoas,r.compartilhadas,r.participacoes],[1712,1712,2,4]);
 assert.equal(JSON.stringify(xs),antes);assert.match(t.perfIdentidadeEquipesHTML(xs,false),/17,12/);
});
test('Performance. Uma entrega sem valor dividida entre equipes é uma pendência',()=>{
 const t=montar(), xs=[reg('c',null,{membros:[m('A',55),m('B',45)],grupos:[
  {equipeId:'E',membros:['A'],cota:5500},{equipeId:'F',membros:['B'],cota:4500}]})];
 assert.equal(t.perfRateioConferido(xs).semValor,1);
 assert.match(t.perfIdentidadeEquipesHTML(xs,false),/sem valor válido/);
});
test('Performance. Acesso restrito não recebe os novos valores nem os detalhes de perda',()=>{
 for(const papel of ['comercial','operacao','montagem','toque']){
  const t=montar(papel==='toque'?'admin':papel);
  if(papel==='toque')t.crachaEhToque=()=>true;
  const xs=[reg('a',10.73)];
  t.perfFonteAtual=()=>({cobertura:{aLancar:1,aLancarCentavos:500}});
  assert.equal(t.perfContaHTML(xs),'');
  assert.doesNotMatch(t.perfIdentidadeEquipesHTML(xs,false),/R\$|10,73/);
  assert.equal(t.perdasBaseAvisoHTML({linhas:[{grupo:'perda',perda:{valorCentavos:1073}}]}),'');
 }
});
test('Comissão. Base e origem distintas para estimativa, demonstrativo, cálculo misto e valor ausente',()=>{
 const t=montar(),l=(valorCentavos,doDemonstrativo)=>({grupo:'perda',perda:{automatica:true,valorCentavos,comissaoCentavos:valorCentavos===null?null:100,doDemonstrativo}});
 const x=l(10000,false),y=l(10000,true),z=l(null,false);
 assert.match(t.perdasBaseAvisoHTML({linhas:[x]}),/100,00.*1%/);
 assert.match(t.perdasBaseAvisoHTML({linhas:[y]}),/demonstrativo/i);
 assert.match(t.perdasBaseAvisoHTML({linhas:[x,y]}),/200,00.*mista/i);
 assert.match(t.perdasBaseAvisoHTML({linhas:[x,z]}),/a apurar/i);
});
test('Dashboards. Conflito de origem não infla o valor diário, o relatório ou o ranking de equipes',()=>{
 const P=require(path.join(fonte,'performance.js')), D=require(path.join(fonte,'performance-dashboards.js'));
 const a=reg('a',80.03,{equipeId:'fixa',dia:'2026-12-06'}),b=reg('b',20.01,{equipeId:'fixa',dia:'2026-12-06',avisoValor:'Duas origens no ERP'});
 const rs=[a,b],antes=JSON.stringify(rs),painel=D.montar(rs,{perf:P,verValores:true});
 const rateado=P.valoresConfirmados(rs)[0].valor;
 assert.equal(rateado,80.03);assert.equal(painel.total.valor,rateado);assert.equal(painel.dias[0].valor,rateado);
 assert.equal(painel.equipes[0].valor,rateado);assert.equal(painel.semanas[0].valor,rateado);
 assert.equal(painel.total.semValor,1);assert.equal(painel.total.confirmadas,2);
 assert.ok(painel.proximas.some(x=>x.tipo==='origem'));assert.equal(JSON.stringify(rs),antes);
});
test('Fila. Uma resposta atrasada não prevalece sobre a edição feita durante a leitura',async()=>{
 const t=montar('pcp'),locais=anteriores();
 let fila=[];t.STORE.getQueue=()=>fila;
 t.STORE.api=async()=>{fila=[{action:'upsert',os:locais[0]},{action:'delete',id:locais[1].id}];return {os:locais.map(feita)}};
 assert.deepEqual(plain((await t.lerHistoricoFilaEntregas(locais)).lancadas),['c']);
});
test('Fila. A conexão caiu durante a consulta e nenhuma baixa pode sair do subtotal',async()=>{
 const t=montar('pcp'),locais=anteriores();
 t.STORE.api=async()=>{t.navigator.onLine=false;return {os:locais.map(feita)}};
 const r=await t.lerHistoricoFilaEntregas(locais);
 assert.equal(r.parcial,true);assert.deepEqual(plain(r.lancadas),[]);
});
test('Performance. Um valor numérico escrito como texto mantém o mesmo desconto na memória de cálculo',()=>{
 const t=montar(),xs=[reg('aa','101.20'),reg('bb','11.50',{perda:'instalacao'})];
 t.perfFonteAtual=()=>({cobertura:{aLancar:0,aLancarCentavos:0}});
 const r=t.perfResumoValor(xs,t.perfCoberturaMes(xs));
 assert.deepEqual([r.semPontos,r.pontua,r.semValor],[1150,10120,0]);
});
test('Fila. O atalho comum aguarda a leitura e bloqueia somente o ID já lançado na mesma revisão',()=>{
 const t=montar(),locais=anteriores(),avisos=[];
 t.STORE.getOS=id=>locais.find(o=>o.id===id);t.toast=s=>avisos.push(s);
 t.run("leituraFilaAntiga={usuario:STATE.user,lendo:true,lancadas:[],revisoes:new Map([['a',2],['b',2]])}");
 t.lancarEntregaManual('a');
 assert.match(avisos.at(-1),/Aguarde/);
 t.run("leituraFilaAntiga.lendo=false;leituraFilaAntiga.lancadas=['a']");
 t.lancarEntregaManual('a');
 assert.match(avisos.at(-1),/já consta/);
 assert.equal(t.alertaAntesDeLancar(locais[1]),'');
 assert.equal(t.alertaAntesDeLancar({...locais[0],rev:4}),'');
 t.STATE.user={papel:'pcp'};assert.equal(t.alertaAntesDeLancar(locais[0]),'');
});
test('Fila. Em leitura e em falha, a comparação mostra totais provisórios sem atribuir diferenças por O.S.',()=>{
 const t=montar(),fila=[baixa('teste')]; t.verValorEntregasCasa=()=>true;
 for(const e of [{lendo:true},{parcial:true}]){
   const html=t.comparacaoFilaHTML(fila,{os:[],faltando:[],comErro:[]},0,p,false,e);
   assert.match(html,/provisória/);assert.doesNotMatch(html,/F-teste/);
 }
});
test('Perdas. Demonstrativo que inclui datas fora do filtro não aparece como base integral do recorte',()=>{
 const t=montar(),r={grupo:'perda',perda:{doDemonstrativo:true,valorCentavos:13000,comissaoCentavos:130},
  decisao:{demonstrativo:{de:'2026-12-01',ate:'2026-12-31',exato:false}}};
 const s=t.perdasBaseAvisoHTML({linhas:[r]});
 assert.match(s,/01\/12\/2026 a 31\/12\/2026/);assert.doesNotMatch(s,/Base sem pontos/);
});
test('Cobertura. 100% do valor conhecido não significa mês completo se houver entregas sem valor',()=>{
 const t=montar(),xs=[reg('um',100),reg('dois',null)];
 t.perfFonteAtual=()=>({cobertura:{aLancar:1,aLancarCentavos:0,aLancarSemValor:1}});
 t.perfConferenciaPendentes=()=>0;
 const s=t.perfCoberturaLinhaHTML(xs);
 assert.match(s,/100% do valor conhecido/);assert.match(s,/2 registros com valor a confirmar/);
});

test('modalidades do Mubi não atribuem instalação, nem lançamento, por exclusão',()=>{
 const t=montar();
 const dados=['instalacao','retirada','propria','outra'].map((modalidadeERP,i)=>({
   erp:{...ficha(String(i+1),10),modalidadeERP,tipo:i===1?'interno':'externo'},card:{equipe:[]},pendente:true}));
 const r=t.acompanhamentoEntregas(dados).grupos;
 for(const k of ['externo','interno','propria','outra','semEquipe','aLancar'])assert.equal(r[k].length,1,k);
 assert.equal(r.todas.length,4);
 for(const info of [{modalidadeERP:'propria'},{retrabalhoERP:true},{resolucaoPontus:{semCredito:true}}]){
   const o={...baixa('100'),...info};
   assert.equal(t.classificarEntregas([o]).aLancar.length,0);
   assert.throws(()=>t.aplicarLancamento(o,{data:'2026-12-02'}));
 }
});

'use strict';
// Exemplos de ensaio. Sem cadastro real, consulta externa ou efeitos no ERP.
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {vazio,aplicar,resumoCompras208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const env={window:{},location:{protocol:'https:',hostname:'ficticio.invalid'},document,setInterval(){}};
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{central208,suprir208});})();'),env);
const {central208:central,suprir208:suprir}=env;
const hoje='2026-03-01',agora=Date.parse(hoje+'T13:00:00Z');
const pcp={pcp:true,agora,id:'teste',nome:'Exemplo'},gestao={...pcp,pcp:false,gestao:true};
function plano(){
 let s=vazio('teste');s.piloto=true;
 for(const id of ['a','b']){
  s.os.push({id,empresa:s.empresa,itens:[{id:'item',nome:'Peça fictícia',qtd:1}],numero:'EX-'+id,cliente:'Teste',prazo:hoje});
  s.tarefas.push({id,osId:id,itemId:'item',setorId:'impressao',nome:'Imprimir',estado:'prevista',passagens:[],dependencias:[]});
 }
 const grupo=()=>resumoCompras208(s)[0];
 const agir=(op,p={},ctx=pcp)=>{
  const c={tipo:'compra.'+op,evento:crypto.randomUUID(),versaoFluxo:s.versao,id:grupo()?.id,linha:grupo()?.linhas[0]?.id,...p};
  s=aplicar(s,c,ctx);return c;
 };
 const incluir=(id='a',extra={})=>agir('incluir',{osId:id,tarefaId:id,qtd:2000,limite:hoje,material:'Material fictício',unidade:'m',...extra});
 const encomendar=()=>{
  agir('cotar',{centavos:150,chegada:'2026-03-02',fornecedor:'Exemplo'});
  agir('aprovacao',{referencia:'X'});agir('pedido',{referencia:'Y'});
 };
 const fase=(j=0)=>suprir.situacao210(grupo(),grupo().linhas[j]);
 const tela=(ctx=pcp)=>suprir.tela({...s,resumoCompras208:resumoCompras208(s)},ctx,s.os[0]);
 return {agir,incluir,encomendar,fase,tela,get s(){return s},get g(){return grupo()}};
}
test('Compras · necessidade entra em solicitações e estoque abre uma vez',()=>{
 const p=plano();p.incluir();a.equal(p.fase(),0);
 p.agir('verificar');a.equal(p.fase(),1);a.throws(()=>p.agir('verificar'));
});
test('Compras · saldo disponível pula a compra e mantém as quantidades em milésimos',()=>{
 const p=plano();p.incluir();p.agir('saldo',{qtd:2000});a.equal(p.fase(),4);a.equal(p.g.aComprar,0);
 a.throws(()=>p.agir('verificar'));a.equal(p.g.reservado,2000);
});
test('Compras · estoque zero confirmado vira compra sem emitir pedido',()=>{
 const p=plano();p.incluir();p.agir('verificar');p.agir('saldo',{qtd:0});
 a.equal(p.fase(),2);a.equal(p.g.transito,0);a.equal(p.g.aComprar,2000);
});
test('Compras · serviço vai à contratação sem reserva de estoque',()=>{
 const p=plano();p.incluir('a',{unidade:'serviço'});a.equal(p.fase(),2);
 a.throws(()=>p.agir('verificar'));a.throws(()=>p.agir('saldo',{qtd:1}));
});
test('Compras · retirada do último serviço permite nova inclusão sem reaproveitar o grupo anterior',()=>{
 const p=plano();p.incluir('a',{unidade:'serviço'});p.agir('retirar');
 p.incluir('b',{unidade:'serviço'});a.equal(p.s.compras208.length,2);
});
test('Compras · pedido parcial com recusa só volta a comprar o restante depois da remessa',()=>{
 const p=plano();p.incluir();p.encomendar();a.equal(p.fase(),3);
 p.agir('receber',{qtd:1000,recusadas:250,referencia:'parcial'});a.equal(p.fase(),3);
 p.agir('receber',{qtd:750,recusadas:0,referencia:'restante'});a.equal(p.fase(),2);a.equal(p.g.aComprar,250);
});
test('Compras · separação parcial impede liberação e não consome o saldo de outro item',()=>{
 const p=plano();p.incluir();p.agir('saldo',{qtd:2000});p.agir('separar',{qtd:1200});
 a.equal(p.fase(),4);a.throws(()=>p.agir('liberar'));p.agir('separar',{qtd:800});a.equal(p.fase(),5);
});
test('Compras · confirmar no plano registra autor, preserva estoque e tarefas e resiste a reenvio',()=>{
 const p=plano();p.incluir();p.agir('saldo',{qtd:2000});p.agir('separar',{qtd:2000});
 const anterior=structuredClone(p.s),c=p.agir('liberar');
 a.equal(p.fase(),6);a.deepEqual(p.g.linhas[0].liberado210,{por:'teste',em:agora});
 a.equal(p.g.historico.at(-1).linha,p.g.linhas[0].id);
 for(const k of ['tarefas','materiais','os','acessos'])a.deepEqual(p.s[k],anterior[k]);
 a.equal(aplicar(p.s,c,pcp),p.s);a.throws(()=>p.agir('liberar'));
});
test('Compras · duas O.S. do grupo podem estar em colunas diferentes',()=>{
 const p=plano();p.incluir();p.incluir('b',{limite:'2026-03-02'});p.agir('saldo',{qtd:2000});
 p.agir('separar',{qtd:2000});p.agir('liberar');a.equal(p.fase(),6);a.equal(p.fase(1),2);
 const q=suprir.quadro210({...p.s,resumoCompras208:[p.g]},hoje);a.equal(q.abertas,1);
 a.equal(q.colunas.reduce((n,c)=>n+c.linhas.length,0),2);
});
test('Compras · revisão após separação impede conferência incorreta',()=>{
 const p=plano();p.incluir();p.agir('saldo',{qtd:2000});p.agir('separar',{qtd:2000});
 p.s.os[0].revisao=2;a.throws(()=>p.agir('liberar'));a.equal(p.fase(),5);
});
test('Compras · O.S. cancelada não aceita verificação nem nova necessidade',()=>{
 const p=plano();p.incluir();p.s.os[0].cancelada=true;
 a.throws(()=>p.agir('verificar'));a.throws(()=>p.incluir('a',{material:'Outra referência'}));a.equal(p.g.pendente,true);
});
test('Compras · posto e gestão não modificam a conferência do plano',()=>{
 const p=plano();p.incluir();
 for(const ctx of [gestao,{...pcp,posto:true}]){
  for(const op of ['verificar','liberar'])a.throws(()=>p.agir(op,{},ctx),{status:403});
  a.doesNotMatch(p.tela(ctx),/data-fx="compra\.(verificar|liberar)"/);
 }
 a.equal(p.tela({...pcp,posto:true}),'');a.match(p.tela(gestao),/compra\.abrir/);
});
test('Compras · cartão protege texto, identifica a etapa e destaca o menor prazo faltante',()=>{
 const p=plano();p.incluir('a',{material:'<teste>',limite:'2026-02-28'});p.s.tarefas[0].prioridade=true;
 const html=p.tela();a.match(html,/&lt;teste&gt;/);a.doesNotMatch(html,/<teste>/);
 a.match(html,/1 em atenção/);a.match(html,/Prioridade/);a.match(html,/data-necessidade210=/);
});
function dados(){
 const p=plano();p.incluir();p.incluir('b');const s=p.s;
 s.resumoCompras208=[p.g];s.maquinas=[{id:'m',nome:'Modelo fictício',disponivel:true,setores:['impressao']}];
 for(const t of s.tarefas)Object.assign(t,{estado:'fila',maquinaPlanejadaId:'m',usoRecurso:'impressao',estadoPrancha:'Aprovado'});
 return s;
}
const grupos=s=>central.dados(s,pcp).grupos;
function juntos(){
 const s=dados();for(const l of s.resumoCompras208[0].linhas)Object.assign(l,{reservada:2000,separada:2000,liberado210:{em:agora},falta:0});return s;
}
test('Silk · classifica a urgência de insumo conforme data de chegada e prazo de cada linha',()=>{
 const s=dados();s.resumoCompras208[0].cotacao={chegada:'2026-03-02'};
 s.resumoCompras208[0].linhas[1].limite='2026-03-03';
 a.equal(grupos(s).pendencias210.length,2);a.equal(grupos(s).insumos210.length,1);
});
test('Silk · consolida vários insumos atrasados da mesma etapa sem contar duas vezes',()=>{
 const s=dados();s.resumoCompras208.push(structuredClone(s.resumoCompras208[0]));
 for(const g of s.resumoCompras208)g.linhas.forEach(l=>l.limite='2026-02-28');
 a.equal(grupos(s).insumos210.length,2);a.equal(grupos(s).pendencias210.length,2);
});
test('Silk · prazo de hoje e amanhã respeita Brasília sem incluir atraso nem data inválida',()=>{
 const s=dados();s.os[1].prazo='2026-03-02';s.os.push({id:'c',prazo:'2026-02-29'},{id:'d',prazo:'2026-02-28'});
 const g=central.dados(s,{...pcp,agora:Date.parse('2026-03-02T02:59:00Z')}).grupos;
 a.equal(g.iminentes210.length,2);a.equal(g.atrasadas.length,1);
});
test('Silk · material e máquina idênticos permitem sugestão de agrupamento sem reordenar',()=>{
 const s=juntos(),clone=structuredClone(s);a.equal(grupos(s).agrupar210.length,2);
 a.match(central.exibir(s,pcp),/Avalie agrupar 2 O.S./);a.deepEqual(s,clone);
});
test('Silk · máquina em manutenção ou sem liberação nunca sugere lote',()=>{
 const s=juntos();s.maquinas[0].disponivel=false;a.equal(grupos(s).agrupar210.length,0);
 s.maquinas[0].disponivel=true;s.maquinas[0].indisponivel=true;a.equal(grupos(s).agrupar210.length,0);
});
test('Silk · respeita prioridade, revisão de prancha e máquinas diferentes',()=>{
 for(const bloqueio of [{prioridade:true},{revisar:true},{estadoPrancha:'Falta prancha'},{maquinaId:'nova'},{usoRecurso:'recorte'}]){
  const s=juntos();Object.assign(s.tarefas[1],bloqueio);a.equal(grupos(s).agrupar210.length,0);
 }
});
test('Silk · separação pendente de confirmação não sugere agrupamento',()=>{
 const s=juntos();delete s.resumoCompras208[0].linhas[0].liberado210;
 a.equal(grupos(s).separados210.length,1);a.equal(grupos(s).agrupar210.length,0);
});
test('Silk · respeita permissão e não exibe recomendações operacionais na TV',()=>{
 const s=juntos();a.equal(central.exibir(s,{...pcp,posto:true}),'');a.equal(central.exibir(s,{}),'');
 a.doesNotMatch(central.tv(s,gestao),/Avalie agrupar|Material fictício|EX-a/);
});
function agenda(v={}){
 const s=dados();
 s.saidas208=[{osId:'a',data:hoje,inicio:'14:00',fim:'15:00',veiculoId:'v',equipeId:'e',pessoas:['p']},
  {osId:'b',data:hoje,inicio:'14:45',fim:'16:00',...v}];return s;
}
test('Silk · conflito simultâneo de equipe, pessoa e veículo conta duas O.S. uma vez cada',()=>{
 const s=agenda({veiculoId:'v',equipeId:'e',pessoas:['p']});
 a.equal(grupos(s).choques210.length,2);a.match(central.exibir(s,gestao),/Ver programação/);
});
test('Silk · deslocamento afeta mesmo janelas de trabalho consecutivas',()=>{
 const s=agenda({veiculoId:'v',inicio:'15:00'});a.equal(grupos(s).choques210.length,0);
 s.saidas208[1].deslocamento=5;a.equal(grupos(s).choques210.length,2);
});
test('Silk · uma visita e uma programação podem disputar o mesmo condutor',()=>{
 const s=agenda({motoristaId:'p'});s.visitas=[s.saidas208.pop()];a.equal(grupos(s).choques210.length,2);
});
test('Silk · filtra agenda cancelada, retirada, recurso fictício e horários inválidos',()=>{
 for(const v of [{cancelada:true},{retorno:true},{destino:'retirada'},{inicio:'25:65'}]){
  a.equal(grupos(agenda({veiculoId:'v',...v})).choques210.length,0);
 }
 const s=agenda({veiculoId:'cenario-x'});s.saidas208[0].veiculoId='cenario-x';a.equal(grupos(s).choques210.length,0);
});
test('Silk · duas atividades sem recurso compartilhado ou em dias distintos não produzem alerta',()=>{
 a.equal(grupos(agenda({equipeId:'v'})).choques210.length,0);
 a.equal(grupos(agenda({veiculoId:'v',data:'2026-03-02'})).choques210.length,0);
});

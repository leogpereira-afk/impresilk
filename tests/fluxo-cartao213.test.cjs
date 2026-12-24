'use strict';
// Cartões fictícios. Sem sincronização ou mudança de estado.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function cena(perfil,liberacao213,extra={},rota='quadro'){
 const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const f={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){},rotaTeste:rota};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'rota=globalThis.rotaTeste;Object.assign(globalThis,{cartao,ui,quadro});})();'),f);
 const t={id:'a',osId:'os',itemId:'1',grupo:'Produção',nome:'Montar peça',setorId:'letras',qtd:2,tempo:{},
  estado:'espera',motivo:'Aguarda Imprimir, Cortar',liberacao213,...extra};
 const s={piloto:true,maquinas:[],setores:[],destinosQuadro:[],oficina210:[{id:'letras',nome:'Montagem Interna'}],pranchas:[],
  os:[{id:'os',numero:'1',prazo:'2027-03-10',itens:[{id:'1'}]}],
  tarefas:[t,...['Embalar','Numerar'].map((nome,i)=>({...t,id:'d'+i,nome,dependencias:['a']}))]};
 Object.assign(f.ui,{s,ctx:{id:'exemplo',agora:Date.parse('2027-03-04T12:00:00Z'),...perfil}});
 const antes=JSON.stringify(s),html=extra.telaCompleta?f.quadro([t],s.os[0]):f.cartao(t,!!perfil.posto);
 A.equal(JSON.stringify(s),antes);
 return html;
}
const pendente={estado:'pendente',faltas:['Aguarda Imprimir','Aguarda Cortar'],proximas:['Embalar','Numerar']};
test('Entrar na fila não indica liberação de execução se falta um operador',()=>{
 const html=cena({pcp:true},{...pendente,faltas:['Vincular operador habilitado']},{motivo:'',estado:'fila',telaCompleta:true});
 A.match(html,/Na fila\s+·\s+1/);
 A.match(html,/>Na fila<\/span>/);
 A.match(html,/Vincular operador habilitado/);
 A.doesNotMatch(html,/Liberada/);
});
test('PCP e gestão veem o primeiro motivo e expandem os demais e os destinos paralelos',()=>{
 for(const perfil of [{pcp:true},{gestao:true}])for(const tela of ['quadro','carteira']){
  const html=cena(perfil,pendente,{},tela);
  A.match(html,/<details class="fx-lib213" data-estado="pendente"><summary>.*2 pendências.*2 destinos.*Aguarda Imprimir.*<\/summary>.*Aguarda Cortar.*Próximas etapas/);
  A.match(html,/<li>Embalar<\/li><li>Numerar<\/li>/);
  A.doesNotMatch(html,/Aguarda Imprimir, Cortar|v210-next/);
  for(const texto of [...pendente.faltas,...pendente.proximas])A.equal(html.split(texto).length,2);
  A.match(html,/Prazo 10\/03\/2027/);
  A.match(html,/data-fx="tarefa"[^>]*draggable="true"/);
  A.match(html,/data-fx="mover"/);A.match(html,/data-fx="layout211"/);
  A.match(html,/O que conferir/);A.doesNotMatch(html,/data-fx="finalizar"/);
 }
});
test('Uma pendência sem destino é legível sem controle vazio e mantém os sinais complementares',()=>{
 const html=cena({pcp:true},{estado:'revisao',faltas:['Rever o gabarito'],proximas:[]},
  {estado:'retrabalho',retrabalho:{motivo:'Ajustar peça'},faltasPlano:2});
 A.match(html,/<div class="fx-lib213" data-estado="revisao">.*Em revisão.*Rever o gabarito/);
 A.match(html,/Ajustar peça/);A.match(html,/2 a separar no plano/);
 A.doesNotMatch(html,/<details class="fx-lib213"|data-fx="mover"/);
});
test('Etapas em fila ou concluídas não ganham comandos extras de produção',()=>{
 for(const [estado,situacao] of [['fila','liberada'],['concluida','concluida']]){
  const html=cena({gestao:true},{estado:situacao,faltas:[],proximas:['Próxima peça']},{estado,motivo:''});
  A.match(html,/1 destino.*Próxima etapa.*Próxima peça/);
  A.match(html,estado==='fila'?/Sem pendências/:/Etapa concluída/);
  A.doesNotMatch(html,/data-fx="finalizar"|data-fx="aprovar"/);
 }
});
test('Perfil restrito não usa a projeção, mesmo quando o objeto está presente',()=>{
 const extra={motivo:'',estado:'fila',destino:['Acabamento']};
 for(const perfil of [{aprova:true},{posto:true,gestao:true,pcp:true,executar:['a']}]){
  const html=cena(perfil,{...pendente,faltas:['Dado restrito']},extra);
  A.doesNotMatch(html,/fx-lib213|Dado restrito/);
  if(perfil.posto)A.match(html,/data-fx="finalizar"/);
 }
});
test('Servidor antigo ou resposta inválida preserva motivo e destinos do cartão anterior',()=>{
 for(const lib of [undefined,{},{...pendente,estado:'outro'},{...pendente,faltas:[]},{...pendente,proximas:[null]},
  {...pendente,estado:'liberada'}]){
  const html=cena({pcp:true},lib);
  A.doesNotMatch(html,/fx-lib213/);A.match(html,/Aguarda Imprimir, Cortar/);
  A.match(html,/v210-next.*Embalar \+ Numerar/);
 }
});
test('Motivos e destinos são texto, inclusive quando há marcação ou repetições na origem',()=>{
 const html=cena({gestao:true},{...pendente,faltas:['<img>', ' <img> ', 'A & B'],proximas:['<button>']});
 A.match(html,/2 pendências.*&lt;img&gt;.*A &amp; B.*&lt;button&gt;/);
 A.doesNotMatch(html,/<img>|<li><button>/);
});

'use strict';
// Exercita o motor usado pelo aplicativo com a mesma projeção que a tela recebe.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const a={id:'a',osId:'A',itemId:'1',estado:'espera',tempo:{inicio:300,espera:10},maquinaId:'m1'},
 b={id:'b',osId:'B',itemId:'2',estado:'liberada',tempo:{inicio:200,espera:20},maquinaId:'m2',prioridade:true};
const s={empresa:'exemplo',piloto:true,oficina210:[{id:'impressao'},{id:'router'}],
 maquinas:[{id:'m1',nome:'Primeira',uso:'impressao'},{id:'m2',uso:'corte',nome:'Segunda'}],
 os:[{id:'A',numero:'01',cliente:'Exemplo A',prazo:'2026-04-02',itens:[{id:'1',nome:'Vinil',contexto:{material:'Chapa',cor:'Açafrão'}}]},
 {id:'B',numero:'02',cliente:'Exemplo B',prazo:'2026-04-10',itens:[{id:'2',nome:'Lona',contexto:{material:'Adesivo'}}]}],tarefas:[a,b]};
const ctx={pcp:true,id:'p01'};
function montar(perfil=ctx,storage=new Map()){
 const c={window:{},location:{protocol:'https:',hostname:'test.invalid'},
 document:{body:{hasAttribute:()=>false},readyState:'loading',addEventListener(){},getElementById:()=>null},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setInterval(){},s,perfil,renderizados:0};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,[
  'Object.assign(ui,{s:globalThis.s,ctx:perfil});rota="quadro";render=()=>{globalThis.renderizados++};',
  'globalThis.f={normalizarPreferencias219,comparar219,corresponde219,salvarPreferencias219,iniciar219,geralAtivo219,',
  'ler:()=>[filaSetor,pref219.maquina,ordenacao219(),pref219.tamanho],passos:(pl,i,j)=>{caminho=pl;trocarPasso219(i,j);return caminho},',
  'abrir:()=>{quadro=lista=>lista.map(t=>t.id).join(",");painelTrabalho211=()=>"";const el={};telaInicial219(ui.s,ui.ctx,el);return el.innerHTML}};})();'
 ].join('\n')),c);
 c.f.iniciar219();return c.f;
}
test('PCP e Gestão entram no quadro, Design e posto não herdam o quadro geral',()=>{
 for(const perfil of [ctx,{gestao:true}])assert.equal(montar(perfil).geralAtivo219(),true);
 for(const perfil of [{design:true},{posto:true,pcp:true},{}])assert.equal(montar(perfil).geralAtivo219(),false);
});
test('entrada abre todas as ordens ativas e ignora canceladas, encerradas e cartão órfão',()=>{
 const n=s.os.length,m=s.tarefas.length;
 try{
  s.os.push({id:'C',cancelada:true},{id:'D',encerrada:true});
  s.tarefas.push({id:'c',osId:'C'},{id:'d',osId:'D'},{id:'e',osId:'X'},{id:'f',osId:'A',estado:'cancelada'});
  assert.equal(montar().abrir(),'a,b');
 }finally{s.os.length=n;s.tarefas.length=m}
});
test('setor, máquina e ordem persistem só no aparelho e perfil correspondente',()=>{
 const db=new Map(),f=montar(ctx,db);
 f.salvarPreferencias219({setor:'impressao',maquina:'m1',ordens:{impressao:'espera'},tamanho:'detalhado'});
 assert.deepEqual([...montar(ctx,db).ler()],['impressao','m1','espera','detalhado']);
 for(const outro of [{pcp:true,id:'outro'},{gestao:true,id:'p01'},{posto:true,id:'p01'}])
  assert.deepEqual([...montar(outro,db).ler()],['','','','normal']);
 assert.doesNotMatch(JSON.stringify([...db]),/Exemplo A|Vinil|Açafrão/);
});
test('preferências antigas não fixam máquina fora do setor, campos desconhecidos ou filtro inválido',()=>{
 const p=montar().normalizarPreferencias219({setor:'router',maquina:'m1',tamanho:'antigo',ordens:{router:'desconhecido',x:'prazo'},ocultos:['x','tempo']},s,ctx);
 assert.deepEqual([p.maquina,p.tamanho,...p.ocultos,...Object.keys(p.ordens)],['','normal','tempo']);
});
test('miniatura optativa, autoria visível por padrão',()=>{
 assert.deepEqual([...montar().normalizarPreferencias219(null,s,ctx).ocultos],['mini']);
});
const agora=Date.parse('2026-04-05T10:00:00Z');
for(const [k,esperado] of Object.entries({prioridade:'b',prazo:'a',antiga:'b',nova:'a',espera:'b',atraso:'a',maquina:'a',material:'b',produto:'b'}))
 test('ordem de leitura '+k+' sem modificar a fila original',()=>{
  const cmp=montar().comparar219(s,k,agora);
  assert.equal([a,b].sort(cmp)[0].id,esperado);assert.equal([b,a].sort(cmp)[0].id,esperado);
  assert.equal(s.tarefas[0],a);
 });
test('sem data sempre depois dos cartões datados',()=>{
 for(const k of ['prazo','antiga','nova'])assert.ok(montar().comparar219(s,k,agora)(a,{osId:'X'})<0);
});
test('atraso só para etapa em aberto, preservando conferência pendente',()=>{
 const cmp=montar().comparar219(s,'atraso',agora);
 assert.ok(cmp({...a,estado:'concluida',prazo:'2026-03-01'},a)>0);
 assert.ok(cmp({...a,estado:'concluida',revisar:true,prazo:'2026-03-01'},a)<0);
});
test('pesquisa combina termos de cliente, produto, O.S. e cor sem exigir acento',()=>{
 const f=montar().corresponde219;
 assert.equal(f(s,a,'01 EXEMPLO acafrao vinil','espera'),true);
 assert.equal(f(s,b,'vinil',''),false);assert.equal(f(s,a,'','prioridade'),false);
 assert.equal(f(s,b,'','prioridade'),true);assert.equal(f(s,b,'','espera'),false);
 assert.equal(f(s,{...a,estado:'concluida'},'','abertas'),false);
});
test('arraste no planejamento conserva as especificações de cada operação',()=>{
 const pl={passos:['a','b','c'],detalhes:[{cor:'azul'},null,{maquinaId:'c'}]};
 const r=montar().passos(pl,0,2);
 assert.equal(r.passos.join(''),'bca');assert.equal(r.detalhes[2].cor,'azul');assert.equal(r.detalhes[1].maquinaId,'c');
});
test('não reordena caminhos paralelos ou posições inválidas',()=>{
 for(const [paralelo,i,j] of [[true,0,1],[false,-1,0],[false,0,9],[false,0,1.1]]){
  const r=montar().passos({passos:['a','b'],paralelo},i,j);assert.equal(r.passos.join(''),'ab');
 }
});

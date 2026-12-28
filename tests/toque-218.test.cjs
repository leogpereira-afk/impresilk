'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require.resolve('../fluxo-pcp.js'), 'utf8');

// Trilho com posições conhecidas, sem acesso à rede nem ao armazenamento.
function montar(filas, tarefas, altura=58) {
  const raiz = { scrollTop:0, getBoundingClientRect:()=>({top:0}) };
  const c = {
    window:{}, location:{protocol:'https:',hostname:'teste.invalid'}, raiz, tarefas,
    document:{
      body:{hasAttribute:()=>false}, readyState:'loading', addEventListener(){}, getElementById:()=>null,
      createElement:()=>({children:[{},{focus(){}},{},{}],offsetHeight:altura,setAttribute(){},focus(){}})
    },
    setInterval(){}, requestAnimationFrame:fn=>fn(),
    topo:{append:b=>{c.ir=b}}
  };
  const trilho = c.trilho = {
    isConnected:true, scrollLeft:0,
    getBoundingClientRect:()=>({top:950-raiz.scrollTop,left:0,right:300}),
    before:barra=>{c.barra=barra},
    addEventListener:(evento,fn)=>{trilho[evento]=fn}
  };
  trilho.children=filas.map(([nome,ids],i)=>({
    classList:{contains:cl=>cl==='fx-col',add(){},remove(){}},
    querySelectorAll:()=>ids.map(cartao=>({dataset:{cartao}})),
    querySelector:()=>({textContent:nome}),
    getBoundingClientRect:()=>({left:i*300-trilho.scrollLeft,right:(i+1)*300-trilho.scrollLeft})
  }));
  trilho.firstElementChild=trilho.children[0];
  vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, [
    'raiz=globalThis.raiz;conteudo={querySelector:()=>globalThis.topo};ui.s={tarefas:globalThis.tarefas};',
    'atalhosToque218({querySelector:()=>globalThis.trilho});})();'
  ].join('\n')),c);
  return c;
}

test('Atalhos refletem apenas as colunas renderizadas com cartões e escapam os nomes',()=>{
  const c=montar([['Fila vazia',[]],['Corte & <UV>',['1','2']]],[
    {id:1,estado:'espera'},{id:2,estado:'fila'},{id:3,estado:'prevista'}
  ]);
  assert.match(c.barra.innerHTML,/Corte &amp; &lt;UV&gt; · 2/);
  assert.equal(c.barra.innerHTML.match(/<option /g).length,1);
  assert.equal(c.barra.children[0].disabled,true);
  assert.equal(c.barra.children[2].disabled,true);
  assert.equal(montar([['Sem cartões',[]]],[]).ir,undefined);
});

test('Entrada prioriza trabalho aberto, inclusive revisão, e preserva as filas encerradas',()=>{
  const filas=[['Prontas',['a']],['Canceladas',['b']],['Conferir',['c']]];
  const tarefas=[{id:'a',estado:'concluida'},{id:'b',estado:'cancelada'},{id:'c',estado:'concluida',revisar:true}];
  const c=montar(filas,tarefas);
  assert.equal(c.trilho.scrollLeft,600);
  assert.equal(c.barra.children[1].selectedIndex,2);
  assert.equal(montar(filas.slice(0,2),tarefas).barra.children[1].selectedIndex,0);
  assert.equal(montar(filas,tarefas,0).trilho.scrollLeft,0,'barra oculta não desloca o quadro no computador');
});

test('Setas, seletor, gesto e retorno ao topo só mudam a leitura',()=>{
  const tarefas=Object.freeze(['a','b','c'].map(id=>Object.freeze({id,estado:'fila'})));
  const c=montar([['A',['a']],['Vazia',[]],['B',['b']],['C',['c']]],tarefas);
  const [ant,sel,prox,voltar]=c.barra.children;
  c.ir.onclick({detail:1});
  assert.equal(c.raiz.scrollTop,892);
  prox.onclick();
  assert.equal(c.trilho.scrollLeft,600);
  assert.equal(sel.selectedIndex,1);
  sel.selectedIndex=2;sel.onchange();
  assert.equal(c.trilho.scrollLeft,900);
  assert.equal(prox.disabled,true);
  ant.onclick();
  assert.equal(c.trilho.scrollLeft,600);
  c.trilho.scrollLeft=0;c.trilho.scroll();
  assert.equal(sel.selectedIndex,0);
  assert.equal(ant.disabled,true);
  voltar.onclick();
  assert.equal(c.raiz.scrollTop,0);
});

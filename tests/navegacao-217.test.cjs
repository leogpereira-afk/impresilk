'use strict';
// Perfis e destinos fictícios, sem chamadas ao servidor.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = fs.readFileSync(require.resolve('../fluxo-pcp.js'), 'utf8');

function barra(rota, menu) {
  const contexto = {
    window: {}, location: {protocol:'https:', hostname:'ensaio.invalid'},
    document: {body:{hasAttribute:()=>false}, getElementById:()=>null, readyState:'loading', addEventListener(){}},
    setInterval(){}, destino:rota, menu
  };
  vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,
    'rota=globalThis.destino;globalThis.html=navegacaoFluxo(globalThis.menu);})();'), contexto);
  return contexto.html;
}

const chaves = html => [...html.matchAll(/data-key="([^"]+)"/g)].map(m=>m[1]);
test('O posto só recebe o destino permitido, sem menu adicional', () => {
  const html = barra('quadro', [['quadro','Meu posto']]);
  assert.deepEqual(chaves(html), ['quadro']);
  assert.doesNotMatch(html, /mais-telas|carteira|roteiro/);
  assert.match(html, /aria-current="page"/);
});

test('Mais preserva a ordem e o destino ativo sem duplicar botões visíveis', () => {
  const destinos = ['quadro','carteira','roteiro','pranchas','setores','visitas'];
  const menu = destinos.map(v=>[v,v]);
  const [visivel, lista] = barra('visitas', menu).split('<template data-lista-telas>');
  assert.deepEqual(chaves(visivel), destinos.slice(0,4));
  assert.match(visivel, /data-fx="mais-telas"[^>]*fx-selected/);
  assert.deepEqual(chaves(lista), destinos);
  assert.match(lista, /data-key="visitas"[^>]*aria-current="page"/);
  assert.equal(barra('acessos', menu), '');
  assert.equal(barra('configuracoes', menu), '');
  assert.equal(barra('quadro', []), '');
});

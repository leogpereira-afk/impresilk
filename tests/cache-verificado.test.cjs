'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const fonte = readFileSync(path.join(__dirname, '../sw.js'), 'utf8');

// Recursos e endereços simulados. Nenhuma chamada de rede.
function simular({falhas = 0, assinatura = true, desatualizado = ''} = {}) {
  const escopo = 'https://exemplo.invalid/pcp/';
  const nomes = [...fonte.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  const hashes = Object.fromEntries(nomes.map(n=>[n,'sha256-'+Buffer.from(n).toString('base64')]));
  const eventos = {}, lotes = [], leituras = [];
  let ativou = false;
  class Pedido extends Request {
    constructor(u, opcoes) { super(typeof u === 'string' ? new URL(u, escopo) : u, opcoes); }
  }
  const apagados = [];
  const cache = {
    match: async caminho => {
      const chave = caminho.split('?')[0];
      const arquivo = chave === './' ? 'index.html' : chave;
      const corpo = readFileSync(path.join(__dirname, '..', arquivo), 'utf8');
      return new Response(chave === desatualizado ? corpo.replace(/v[0-9]+/g, 'v000') : corpo);
    },
    addAll: async pedidos => {
      lotes.push(pedidos);
      if (lotes.length <= falhas) throw Error('lote incompleto');
    }
  };
  const worker = assinatura ? fonte.replace('const INTEGRIDADE = null;', 'const INTEGRIDADE = '+JSON.stringify(hashes)+';') : fonte;
  vm.runInNewContext(worker, {
    Request: Pedido,
    self: {
      addEventListener: (tipo, fn) => { eventos[tipo]=fn; },
      skipWaiting: () => { ativou=true; }
    },
    caches: {open:async()=>cache, delete:async k=>apagados.push(k)},
    fetch: async req => {
      leituras.push(req);
      if (req.url.includes('/store.js?')) throw Error('hash divergente');
      return {ok:true};
    }
  });
  const instalar = async () => {
    let trabalho;
    eventos.install({waitUntil: p => { trabalho=p; }});
    await trabalho;
  };
  return {instalar, apagados, lotes, leituras, nomes, hashes, ativou:()=>ativou};
}

test('casca publicada confere o conteúdo e reutiliza só arquivos versionados', async () => {
  const t=simular();
  await t.instalar();
  assert.equal(t.ativou(),true);
  assert.equal(t.lotes.length,1);
  assert.equal(t.lotes[0].length,t.nomes.length);
  t.nomes.forEach((nome,i)=>{
    const req=t.lotes[0][i];
    assert.equal(req.integrity,t.hashes[nome]);
    assert.equal(req.cache,nome.includes('?v=')?'default':'reload');
  });
});

test('um arquivo antigo força nova cópia só dele e a gravação continua atômica', async () => {
  const t=simular({falhas:1});
  await t.instalar();
  assert.equal(t.ativou(),true);
  assert.equal(t.lotes.length,2);
  assert.equal(t.leituras.length,t.nomes.length);
  assert.ok(t.leituras.every(r=>r.cache==='only-if-cached' && r.mode==='same-origin'));
  t.nomes.forEach((nome,i)=>{
    const req=t.lotes[1][i];
    assert.equal(req.integrity,t.hashes[nome]);
    assert.equal(req.cache,nome.startsWith('store.js?')?'reload':'force-cache');
  });
});

test('arquivo ausente após repetir impede ativação e conserva versão funcional', async () => {
  const t=simular({falhas:2});
  await assert.rejects(t.instalar(),/lote incompleto/);
  assert.equal(t.ativou(),false);
});

test('originais sem manifesto mantêm a recarga integral anterior', async () => {
  const t=simular({assinatura:false});
  await t.instalar();
  assert.ok(t.lotes[0].every(req=>req.cache==='reload'&&!req.integrity));
});

test('o empacotador assina os bytes finais e reprova uma casca incompleta', () => {
  const {inserirMapa}=require('../scripts/empacotar.cjs');
  const {createHash}=require('node:crypto');
  const sw="const SHELL = ['./','index.html','teste.js?v=v9'];\nconst INTEGRIDADE = null;";
  const itens=new Map([['index.html',Buffer.from('Início')],['teste.js',Buffer.from('const x=1;')]]);
  const texto=inserirMapa(sw,itens);
  const mapa=vm.runInNewContext(texto+'\nINTEGRIDADE');
  assert.equal(mapa['./'],mapa['index.html']);
  assert.equal(mapa['teste.js?v=v9'],'sha256-'+createHash('sha256').update('const x=1;').digest('base64'));
  itens.set('outra.css',Buffer.from(''));
  assert.throws(()=>inserirMapa(sw,itens),/fora da casca/);
  itens.delete('teste.js');
  assert.throws(()=>inserirMapa(sw,itens),/Faltou publicar/);
});

for (const arquivo of ['config.js','./','index.html','ranking.html','equipe.html']) {
  test('sem manifesto, uma versão anterior em ' + arquivo + ' impede a troca do cache', async () => {
    const t=simular({assinatura:false,desatualizado:arquivo});
    await assert.rejects(t.instalar(), /Versão incompatível/);
    assert.equal(t.ativou(),false);
    assert.deepEqual(t.apagados,[fonte.match(/const CACHE = '([^']+)'/)[1]]);
  });
}

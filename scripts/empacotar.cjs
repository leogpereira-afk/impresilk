#!/usr/bin/env node
'use strict';

// Copia só recursos públicos. O esbuild trabalha arquivo a arquivo, sem
// agrupar módulos ou renomear globais chamadas pelo HTML e por outros scripts.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {Script} = require('node:vm');
const {conferir} = require('./subir-versao.cjs');

const raiz = path.resolve(__dirname, '..');
const marcador = 'const INTEGRIDADE = null;';
const sha = bytes => 'sha256-' + createHash('sha256').update(bytes).digest('base64');

function inserirMapa(sw, arquivos) {
  const lista = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  if (!lista || sw.split(marcador).length !== 2) throw Error('Formato de sw.js inesperado.');
  const assinaturas = Object.create(null);
  for (const [,url] of lista[1].matchAll(/'([^']+)'/g)) {
    if (url.startsWith('http')) continue;
    const nome = url === './' ? 'index.html' : url.split('?')[0];
    const bytes = arquivos.get(nome);
    if (!bytes) throw Error('Faltou publicar ' + nome);
    assinaturas[url] = sha(bytes);
  }
  for (const nome of arquivos.keys()) {
    if (/\.(js|css)$/.test(nome) && !Object.keys(assinaturas).some(u => u.split('?')[0] === nome)) {
      throw Error('Arquivo fora da casca offline: ' + nome);
    }
  }
  return sw.replace(marcador, 'const INTEGRIDADE = ' + JSON.stringify(assinaturas) + ';');
}

function empacotar() {
  const {transformSync} = require('esbuild');
  const versao = conferir();
  if (versao.erros.length) throw Error(versao.erros.join('\n'));
  const arquivos = new Map();
  for (const nome of fs.readdirSync(raiz)) {
    if (!/\.(js|css|html|svg|webp)$/.test(nome) && nome !== 'manifest.json') continue;
    if (nome === 'sw.js' || /\.(test|config)\.js$/.test(nome)) continue;
    let bytes = fs.readFileSync(path.join(raiz, nome));
    if (/\.(js|css)$/.test(nome)) {
      const js = nome.endsWith('.js');
      const resultado = transformSync(bytes, {
        loader: js ? 'js' : 'css', sourcefile: nome, charset: 'utf8',
        legalComments: 'inline', minifyWhitespace: true, minifySyntax: true,
        minifyIdentifiers: false, target: 'es2021',
      });
      if (js) new Script(resultado.code, {filename:nome});
      bytes = Buffer.from(resultado.code);
    }
    arquivos.set(nome, bytes);
  }
  const sw = inserirMapa(fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8'), arquivos);
  new Script(sw, {filename:'sw.js'});
  arquivos.set('sw.js', Buffer.from(sw));
  const destino = path.join(raiz, 'dist');
  fs.mkdirSync(destino, {recursive:true});
  for (const item of fs.readdirSync(destino, {withFileTypes:true})) {
    if (!item.isFile() || !arquivos.has(item.name)) throw Error('Arquivo inesperado em dist: ' + item.name);
  }
  for (const [nome, bytes] of arquivos) fs.writeFileSync(path.join(destino, nome), bytes);
  console.log(versao.atual + ' pronta em dist. ' + arquivos.size + ' arquivos com o mapa de integridade do PCP.');
}

if (require.main === module) empacotar();
module.exports = {inserirMapa};

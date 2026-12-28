'use strict';
// Endereços fictícios. Nenhuma conta, gravação ou requisição de produção.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ler = nome => fs.readFileSync(require.resolve('../' + nome), 'utf8');
const js = ler('pwa219.js');
const html = ler('index.html');
const sw = ler('sw.js');
const app = JSON.parse(ler('manifest.json'));
const origem = 'https://exemplo.invalid';
const base = origem + '/pcp/';
const versao = ler('config.js').match(/APP_VERSAO = '(v\d+)'/)[1];

test('O app mantém sua identidade, aceita girar e abre no quadro', () => {
  assert.equal(new URL(app.id,base).href,base);
  assert.equal(new URL(app.start_url,base).href,base+'#quadro');
  assert.equal(new URL(app.scope,base).href,base);
  assert.equal(app.display,'standalone');
  assert.equal(app.orientation,'any');
  assert.ok(app.shortcuts.some(s=>new URL(s.url,base).href===base+'posto.html'));
});

function dimensoes(data) {
  assert.ok(data.startsWith('data:image/png;base64,'));
  const arquivo = Buffer.from(data.split(',')[1],'base64');
  assert.equal(arquivo.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  return [arquivo.readUInt32BE(16),arquivo.readUInt32BE(20)];
}
test('Ícones autônomos evitam que a instalação dependa de outro domínio', () => {
  for (const lado of [192,512]) {
    const icone = app.icons.find(i=>i.sizes===lado+'x'+lado);
    assert.deepEqual(dimensoes(icone.src),[lado,lado]);
    assert.ok(icone.purpose.includes('maskable'));
  }
  assert.deepEqual(dimensoes(html.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)[1]),[180,180]);
});

function tela(op={}) {
  const eventos = {}, timers = new Map(), botao = {}, aviso = {dataset:{}}, itens=[];
  const modal = {open:false,showModal(){this.open=true;}, close(){this.open=false;}};
  const instrucoes = {replaceChildren(...els){itens.splice(0,itens.length,...els.map(e=>e.textContent));}};
  const ids = {'pwa219-rede':aviso,'pwa219-guia':modal,'pwa219-passos':instrucoes};
  const registrar = (tipo,fn)=>{eventos[tipo]=fn;};
  const documento = {
    addEventListener:registrar, getElementById:k=>ids[k],
    querySelectorAll:()=>[botao], createElement:()=>({})
  };
  const rede = {onLine:true, userAgent:'Chrome', ...op};
  const ctx = {
    window:{addEventListener:registrar, matchMedia:()=>({matches:!!op.app})},
    document:documento,navigator:rede,
    clearTimeout(id){timers.delete(id);},
    setTimeout(fn){timers.set(fn,fn);return fn;}
  };
  vm.runInNewContext(js,ctx);
  return {rede,botao,modal,itens,aviso,eventos,app:ctx.window.PCPApp219,
    tocar:()=>eventos.click({target:{closest:()=>botao}}),
    esperar:()=>{for (const f of timers.values()) f();}};
}

test('Instalação nativa depende de toque e não dispara duas vezes',async()=>{
  const t=tela();
  let pediu=0, impediu=0;
  t.eventos.beforeinstallprompt({preventDefault(){impediu++;},prompt(){pediu++;},userChoice:Promise.resolve({outcome:'accepted'})});
  assert.equal(impediu,1);
  assert.equal(pediu,0);
  t.tocar();t.tocar();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(pediu,1);
  assert.equal(t.modal.open,false);
  t.eventos.appinstalled();
  assert.equal(t.botao.hidden,true);
  assert.equal(t.app.botao(),'');
});
test('Cancelamento não confirma instalação e o próximo convite continua disponível',async()=>{
  const t=tela();
  let pedidos=0;
  for (let i=0;i<2;i++) {
    t.eventos.beforeinstallprompt({preventDefault(){},prompt(){pedidos++;},userChoice:Promise.resolve({outcome:'dismissed'})});
    t.tocar();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(t.botao.hidden,false);
  }
  assert.equal(pedidos,2);
});
test('Falha da instalação automática oferece instruções para o aparelho',async()=>{
  const t=tela({userAgent:'Android'});
  t.eventos.beforeinstallprompt({preventDefault(){},prompt(){throw Error('indisponível');}});
  t.tocar();
  assert.ok(t.modal.open);
  assert.match(t.itens.join(' '),/menu/);
});
test('iPad com navegador de computador mantém o caminho da Tela de Início',()=>{
  const t=tela({platform:'MacIntel',maxTouchPoints:5});
  t.tocar();
  assert.ok(t.modal.open);
  assert.match(t.itens.join(' '),/Safari.*Tela de Início/);
});
test('Em modo instalado no iPhone ou no computador a ação de instalar desaparece',()=>{
  for (const perfil of [{standalone:true},{app:true}]) {
    const t=tela(perfil);
    assert.ok(t.botao.hidden);
    t.tocar();
    assert.ok(!t.modal.open);
  }
});

test('Abertura sem rede comunica os limites da cópia disponível',()=>{
  const t=tela({onLine:false});
  assert.equal(t.aviso.hidden,false);
  assert.match(t.aviso.textContent,/Sem internet.*desatualizados/);
  t.esperar();
  assert.equal(t.aviso.textContent,'Sem internet');
});
test('Voltando a conexão o aviso não afirma que a gravação foi confirmada',()=>{
  const t=tela({onLine:false});
  t.rede.onLine=true;t.eventos.online();
  assert.match(t.aviso.textContent,/Confira a sincronização/);
  t.esperar();
  assert.ok(t.aviso.hidden);
});
test('Oscilação não deixa o timer da reconexão esconder uma queda posterior',()=>{
  const t=tela();
  assert.equal(t.aviso.hidden,true);
  for (const conectado of [false,true,false]) {
    t.rede.onLine=conectado;t.eventos[conectado?'online':'offline']();
  }
  t.esperar();
  assert.equal(t.aviso.hidden,false);
  assert.equal(t.aviso.textContent,'Sem internet');
});
test('Página retomada em segundo plano corrige o estado sem recarregar',()=>{
  const t=tela();
  t.rede.onLine=false;t.eventos.pageshow();
  assert.equal(t.aviso.dataset.rede,'offline');
  t.rede.onLine=true;t.eventos.pageshow();
  assert.equal(t.aviso.dataset.rede,'voltou');
});

async function atualizacao(ativo=true) {
  const eventos={}, elementos={};
  let recargas=0, verificacoes=0;
  const registrar=(tipo,fn)=>{eventos[tipo]=fn;};
  const sc = html.match(/<script>\s*\/\* Service worker[\s\S]*?<\/script>/)[0].replace(/<\/?script>/g,'');
  const ctx={
    document:{hidden:false,addEventListener:registrar,getElementById:id=>elementos[id],
      body:{appendChild(el){elementos[el.id]=el;}},
      createElement:()=>({querySelector(id){return elementos[id]={};}})},
    window:{addEventListener:registrar},setInterval(){},
    navigator:{serviceWorker:{controller:ativo?{}:null,addEventListener:registrar,
      async register(url,op){
        assert.equal(url,'sw.js');
        assert.equal(op.updateViaCache,'none');
        return {async update(){verificacoes++;}};
      }}},
    location:{reload(){recargas++;}}
  };
  vm.runInNewContext(sc,ctx);
  eventos.load();
  await new Promise(resolve=>setImmediate(resolve));
  return {eventos,elementos,doc:ctx.document,recargas:()=>recargas,verificacoes:()=>verificacoes};
}
test('Primeira instalação não interrompe a entrada com recarga ou aviso',async()=>{
  const t=await atualizacao(false);
  t.eventos.controllerchange();
  assert.equal(t.elementos['nova-versao'],undefined);
  assert.equal(t.recargas(),0);
});
test('Atualização preserva a página aberta e recarrega apenas ao aceitar',async()=>{
  const t=await atualizacao();
  t.eventos.controllerchange();
  const aviso=t.elementos['nova-versao'];
  t.eventos.controllerchange();
  assert.ok(aviso);
  assert.equal(aviso,t.elementos['nova-versao']);
  assert.equal(t.recargas(),0);
  t.elementos['#nv-recarregar'].onclick();
  assert.equal(t.recargas(),1);
});
test('Retomar a rede e voltar à aba consultam a atualização sem forçar recarga',async()=>{
  const t=await atualizacao();
  t.doc.hidden=true;t.eventos.visibilitychange();
  assert.equal(t.verificacoes(),0);
  t.doc.hidden=false;t.eventos.visibilitychange();
  t.eventos.online();
  assert.equal(t.verificacoes(),2);
  assert.equal(t.recargas(),0);
});

function simularSW() {
  const eventos={}, consultas=[], salvos=[];
  const self = {registration:{scope:base},addEventListener:(e,fn)=>{eventos[e]=fn;}};
  const cache = {async put(req){salvos.push(req.url);}};
  const caches = {async open(){return cache;},async match(req,op){
    consultas.push(op);
    if(op.cacheName==='impresilk-shell-'+versao && op.ignoreSearch) return 'cópia local';
  }};
  const ctx={self,location:{origin:origem},caches,URL,Response,setTimeout,fetch:async()=>{throw Error('offline');}};
  vm.runInNewContext(sw,ctx);
  function buscar(alvo,extras={}) {
    let resultado;
    const request={method:'GET',url:new URL(alvo,base).href,...extras};
    eventos.fetch({request,respondWith:p=>{resultado=p;}});
    return resultado;
  }
  return {buscar,consultas,salvos,ctx};
}
test('Endereço de abertura e atalhos permanecem na casca offline do PCP',()=>{
  const shell=sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
  for(const caminho of ['manifest.json','silk-compacto.webp','./','index.html','posto.html','pwa219.js?v='+versao,'pwa219.css?v='+versao]) {
    assert.ok(shell.includes("'"+caminho+"'"),caminho);
  }
});
test('O cache do aplicativo não recebe anexos, chamadas externas ou solicitações autenticadas',()=>{
  const t=simularSW();
  assert.equal(t.buscar('anexos/imagem.jpg'),undefined);
  assert.equal(t.buscar('https://exemplo.supabase.co/functions/v1/pcp-sync'),undefined);
  assert.equal(t.buscar('../RH/index.html'),undefined);
  assert.equal(t.buscar('index.html',{headers:new Headers({authorization:'fictícia'})}),undefined);
  assert.equal(t.buscar('index.html',{method:'POST'}),undefined);
  assert.equal(t.consultas.length,0);
});
test('Falha de rede abre a página guardada desta versão do PCP',async()=>{
  const t=simularSW();
  t.ctx.setTimeout=()=>0;
  assert.equal(await t.buscar('posto.html?origem=atalho',{mode:'navigate'}),'cópia local');
  assert.ok(t.consultas.every(c=>c.cacheName==='impresilk-shell-'+versao));
});
test('Descarta parâmetros livres ao guardar conteúdo e não substitui HTML já instalado',async()=>{
  const t=simularSW();
  t.ctx.fetch=async()=>({ok:true,clone(){return this;}});
  await t.buscar('pwa219.js?v='+versao+'&extra=qualquer');
  await t.buscar('index.html');
  assert.deepEqual(t.salvos,[]);
  await t.buscar('pwa219.js?v='+versao);
  assert.deepEqual(t.salvos,[base+'pwa219.js?v='+versao]);
});

test('A lista de arquivos que o GitHub Pages extrai do worker só inclui recursos reais', () => {
  const arquivos = new Set(Array.from(sw.matchAll(/'([a-z0-9.-]*\.(?:js|css|webp|svg|json|html))[?']/g), m=>m[1]));
  for (const item of ['index.html','posto.html','fluxo-pcp.js','pwa219.css']) assert.ok(arquivos.has(item));
  for (const nome of arquivos) {
    assert.ok(!nome.startsWith('.') && fs.existsSync(require('node:path').join(__dirname,'..',nome)),nome);
  }
});

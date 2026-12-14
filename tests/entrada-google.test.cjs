/* Entrada com Google no PCP. O crachá continua o da senha, na mesma chave.
   O trecho não grava token recusado, e Sair desliga a entrada automática. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.join(__dirname, '..');
const ler = nome => fs.readFileSync(path.join(raiz, nome), 'utf8');

function memoria(inicial) {
  const m = new Map(Object.entries(inicial || {}));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}

function carregar(box, fetch, google) {
  const ctx = {
    document: { head: { appendChild() {} }, createElement: () => ({}) },
    localStorage: box,
    fetch,
    setTimeout,
    clearTimeout,
    google: google || undefined,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(ler('entrada-google.js'), ctx, { filename: 'entrada-google.js' });
  return ctx.EntradaGoogle;
}

const CHAVE = 'impresilk_inst_cracha';

test('crachá já guardado não chama a rede', async () => {
  let chamadas = 0;
  const box = memoria({ [CHAVE]: 'ja.tenho.token' });
  const eg = carregar(box, async () => { chamadas++; throw new Error('rede'); });
  const r = await eg.entrarSistema('pcp', CHAVE);
  assert.equal(r.token, 'ja.tenho.token');
  assert.equal(chamadas, 0);
});

test('quem saiu não entra sozinho', async () => {
  let chamadas = 0;
  const box = memoria({ impresilk_google_sem_auto: '1' });
  const eg = carregar(box, async () => { chamadas++; throw new Error('rede'); });
  const r = await eg.entrarSistema('pcp', CHAVE);
  assert.equal(r.motivo, 'sem-auto');
  assert.equal(chamadas, 0);
  assert.equal(box.getItem(CHAVE), null);
});

test('silêncio sem sessão não grava crachá', async () => {
  const box = memoria();
  const fetches = [];
  const google = { accounts: { id: {
    initialize() {},
    prompt(cb) { cb({ isNotDisplayed: () => true, isSkippedMoment: () => false, isDismissedMoment: () => false }); },
    cancel() {},
    disableAutoSelect() {},
  } } };
  const eg = carregar(box, async (_url, opts) => {
    fetches.push(JSON.parse(opts.body).action);
    return { ok: true, json: async () => ({ clientId: '1234567890-abc.apps.googleusercontent.com' }) };
  }, google);
  const r = await eg.entrarSistema('pcp', CHAVE);
  assert.equal(r.motivo, 'silencio');
  assert.deepEqual(fetches, ['configGoogle']);
  assert.equal(box.getItem(CHAVE), null);
});

test('credencial aceita grava só o crachá do pcp', async () => {
  const box = memoria();
  let init;
  const google = { accounts: { id: {
    initialize(o) { init = o; },
    prompt() {},
    cancel() {},
    disableAutoSelect() {},
  } } };
  const eg = carregar(box, async (_url, opts) => {
    const corpo = JSON.parse(opts.body);
    if (corpo.action === 'configGoogle') return { ok: true, json: async () => ({ clientId: 'abc' }) };
    assert.equal(corpo.action, 'entrarGoogle');
    assert.equal(corpo.idToken, 'credencial-ficticia');
    return { ok: true, json: async () => ({ ok: true, crachas: { pcp: { token: 'cracha.pcp.ficticio' }, brief: { token: 'nao-grava' } } }) };
  }, google);
  const pendente = eg.entrarSistema('pcp', CHAVE);
  await new Promise(r => setTimeout(r, 0));
  init.callback({ credential: 'credencial-ficticia' });
  const r = await pendente;
  assert.equal(r.token, 'cracha.pcp.ficticio');
  assert.equal(box.getItem(CHAVE), 'cracha.pcp.ficticio');
  assert.equal(box.getItem('impresilk_google_sem_auto'), null);
  assert.equal(box.getItem(CHAVE).includes('nao-grava'), false);
});

test('vínculo pendente não grava crachá', async () => {
  const box = memoria();
  const eg = carregar(box, async () => ({
    ok: false,
    json: async () => ({ ok: false, motivo: 'pendente', erro: 'A direção ainda não aprovou.' }),
  }));
  const r = await eg.comCredencial('pcp', CHAVE, 'token-google-ficticio');
  assert.equal(r.motivo, 'pendente');
  assert.equal(r.erro, 'A direção ainda não aprovou.');
  assert.equal(box.getItem(CHAVE), null);
});

test('botão aceito apaga a marca de Sair', async () => {
  const box = memoria({ impresilk_google_sem_auto: '1' });
  const eg = carregar(box, async () => ({
    ok: true,
    json: async () => ({ ok: true, crachas: { pcp: { token: 'novo.cracha' } } }),
  }));
  const r = await eg.comCredencial('pcp', CHAVE, 'ok');
  assert.equal(r.token, 'novo.cracha');
  assert.equal(box.getItem(CHAVE), 'novo.cracha');
  assert.equal(box.getItem('impresilk_google_sem_auto'), null);
});

test('Sair grava a marca e desliga o auto-select', () => {
  const box = memoria();
  let desligou = 0;
  const eg = carregar(box, async () => { throw new Error('rede'); }, { accounts: { id: { disableAutoSelect() { desligou++; } } } });
  eg.aoSair();
  assert.equal(box.getItem('impresilk_google_sem_auto'), '1');
  assert.equal(desligou, 1);
});

test('cancelar corta o silêncio antes dos 8 segundos', async () => {
  const box = memoria();
  const google = { accounts: { id: { initialize() {}, prompt() {}, cancel() {}, disableAutoSelect() {} } } };
  const eg = carregar(box, async () => ({ ok: true, json: async () => ({ clientId: 'abc' }) }), google);
  const pendente = eg.entrarSistema('pcp', CHAVE);
  await new Promise(r => setTimeout(r, 0));
  eg.cancelar();
  const r = await pendente;
  assert.equal(r.motivo, 'cancelado');
  assert.equal(box.getItem(CHAVE), null);
});

test('a tela usa o sistema pcp, a chave do crachá e o teto de 8 segundos', () => {
  const app = ler('app.js');
  const html = ler('index.html');
  const sw = ler('sw.js');
  const equipe = ler('equipe.js');
  assert.match(app, /EntradaGoogle\.entrarSistema\('pcp', 'impresilk_inst_cracha'\)/);
  const boot = app.slice(app.indexOf('function iniciarEntrada'), app.indexOf("document.addEventListener('DOMContentLoaded', iniciarEntrada)"));
  assert.doesNotMatch(boot, /AUTH\.esquecer/, 'crachá já gravado não sai em silêncio');
  assert.match(app, /const ESPERA_GOOGLE_MS = 8000/);
  assert.match(ler('entrada-google.js'), /setTimeout\(function \(\) \{ fim\(null\); \}, 8000\)/);
  assert.match(html, /Não tem Google\? Entrar com usuário e senha/);
  assert.match(html, /id="login-abrir-senha"[^>]*aria-expanded="false"/);
  assert.match(html, /aria-controls="login-gestao"/);
  assert.match(html, /id="login-gestao" class="hidden"/);
  assert.match(html, /id="login-entrando"[^>]*aria-busy="true"/);
  const v = /const APP_VERSAO = '(v\d+)'/.exec(ler('config.js'))[1];
  assert.match(html, new RegExp('entrada-google\\.js\\?v=' + v));
  assert.match(sw, new RegExp('entrada-google\\.js\\?v=' + v));
  const sair = app.slice(app.indexOf("$('#btn-logout').onclick"), app.indexOf('let _statusSync'));
  assert.match(sair, /EntradaGoogle\.aoSair\(\)/);
  assert.doesNotMatch(sair, /AUTH\.eu\(\)/);
  const expirada = app.slice(app.indexOf('AUTH.eu().then'), app.indexOf('AUTH.eu().then') + 400);
  assert.match(expirada, /AUTH\.esquecer\(\)/);
  assert.doesNotMatch(expirada, /aoSair/);
  assert.match(app, /await AUTH\.login\(usuario, pass\)|r = await AUTH\.login\(usuario, pass\)/);
  assert.match(equipe, /EntradaGoogle\.aoSair\(\)/);
  assert.match(ler('equipe.html'), new RegExp('entrada-google\\.js\\?v=' + v));
});

test('a senha continua no equipe-auth e o formato do crachá não muda neste ramo', () => {
  const auth = ler('auth.js');
  assert.match(auth, /const URL_AUTH = API_BASE \+ '\/equipe-auth'/);
  assert.match(auth, /const K_TOKEN = 'impresilk_inst_cracha'/);
  assert.match(auth, /async login\(usuario, senha\)/);
  assert.doesNotMatch(auth, /entrarGoogle|acesso-entrar/);
  assert.doesNotMatch(ler('supabase/functions/pcp-sync/index.ts'), /entrarGoogle/);
});

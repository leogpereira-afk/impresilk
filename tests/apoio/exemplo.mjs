// Dados fictícios do exemplo local. Nenhuma rede, persistência ou credencial.
import { aplicar, exigir, perfil, recalcular, vazio, visao } from '../../supabase/functions/pcp-sync/fluxo.mjs';
import { podeLer, validarJpeg } from '../../supabase/functions/pcp-sync/pranchas.mjs';
import { digest } from '../../supabase/functions/pcp-sync/fluxo-api.mjs';

let s = vazio('demo');
const arquivos = new Map();
const agentes = {
  pcp: { id: '000038', nome: 'Planejamento', papel: 'pcp' },
  gestao: { id: '000039', nome: 'Gestão da oficina', papel: 'admin' },
  aprovar: { id: '000040', nome: 'Coordenação de exemplo', papel: 'individual' },
};
let usuario = agentes.pcp, posto = false;
const producao = 'Produção', instalacao = 'Instalação';
const dia = 86400000, hora = 3600000;
const diaBR = ms => new Date(ms - 3 * hora).toISOString().slice(0, 10);
const terminal = () => s.terminais.find(t => t.id === 'terminal-demo');
function contexto() {
  exigir(usuario, 'Identifique-se no posto.', 403);
  return perfil(s, usuario, Date.now(), posto ? exigir(terminal(), 'Posto indisponível.', 403) : null);
}
function trocar(tipo) {
  exigir(Object.hasOwn(agentes, tipo) || ['posto', 'operador'].includes(tipo), 'Perfil de exemplo inválido.');
  posto = !Object.hasOwn(agentes, tipo);
  usuario = posto ? null : agentes[tipo];
}
async function jpg(base64) {
  exigir(typeof base64 === 'string' && base64.length <= 5700000, 'JPG ausente ou grande demais.');
  const dados = Uint8Array.from(atob(base64.replace(/^data:image\/jpeg;base64,/, '')), c => c.charCodeAt(0));
  validarJpeg(dados);
  return { dados, digest: await digest(dados), blobId: crypto.randomUUID() };
}

async function preparar() {
  const hoje = Date.now(), inicio = hoje - 4 * dia, ate = hoje + 30 * dia;
  const setores = s.setores.map(x => x.id);
  s.pessoas = [
    ...Object.values(agentes).map(({ id, nome }) => ({ id, nome, ativo: true })),
    ...['Impressão', 'Router', 'Acabamento', 'Campo • motorista', 'Campo • montagem',
      'Conferência', 'Brindes', 'Montagem interna', 'Portas'].map((nome, i) => ({
        id: String(42 + i).padStart(6, '0'), nome: nome + ' ' + (42 + i), ativo: true,
        habilitado: i === 3 || i === 4,
      })),
  ];
  const equipe = { id: 'falcao', nome: 'Falcão', ativo: true, pessoas: ['000045', '000046'] };
  s.equipes = [equipe];
  s.veiculos = [{ id: 'strada20', nome: 'Strada 20', classe: 'veiculo', lugares: 2, disponivel: true, manutencao: false }];
  s.maquinas = [
    ['sg540', 'Roland SG-540', 'impressao', true],
    ['ampla', 'Ampla Targa', 'impressao', true],
    ['myprinter', 'MyPrinter', 'impressao', false],
    ['router', 'Router CNC', 'router', true],
    ['dtf', 'DTF UV', 'uv', true],
    ['fibra', 'Laser de fibra', 'router', true],
  ].map(([id, nome, setor, disponivel]) => ({ id, nome, setores: [setor], classe: 'maquina', disponivel }));
  s.terminais = [{ id: 'terminal-demo', nome: 'Posto de demonstração', setores, criado: inicio, ate }];
  s.limites = { letras: 24, impressao: 8, uv: 12, router: 8 };
  s.pedidos = [
    { id: 'demo-004', origemId: 'demo-004', empresa: s.empresa, numero: '004', cliente: 'Serra Alta',
      prazo: diaBR(hoje + 3 * dia), itens: [
        { id: '01', nome: 'Fachada em ACM com 9 letras iluminadas', qtd: 1 },
        { id: '02', nome: 'Porta lateral de ACM', qtd: 1 },
        { id: '03', nome: 'Placa de recepção • 80 × 50 cm', qtd: 1 },
        { id: '04', nome: 'Placas de sala • 01 a 10', qtd: 10 },
        { id: '05', nome: 'Squeezes para retirada no balcão', qtd: 50 },
      ] },
    { id: 'demo-005', origemId: 'demo-005', empresa: s.empresa, numero: '005', cliente: 'Estúdio Horizonte',
      prazo: diaBR(hoje + 6 * dia), itens: [{ id: '01', nome: 'Banner para retirada', qtd: 1 }] },
  ];
  s.fontes = { em: hoje, ordens: 2, esperadas: 2, origem: 'Demonstração local • dados fictícios' };
  let agora = inicio;
  function registrar(cmd, tipo = 'pcp') {
    const ctx = perfil(s, agentes[tipo], agora++);
    s = aplicar(s, { ...cmd, evento: crypto.randomUUID(), versaoFluxo: s.versao }, ctx);
  }
  registrar({ tipo: 'acesso.aprovar', pessoaId: '000040', setores, funcao: 'Coordenação' }, 'gestao');
  const acessos = [
    ['000042', 'impressao', ['sg540', 'ampla']],
    ['000043', 'router', ['router', 'fibra']],
    ['000044', 'acabamento', []],
    ['000045', 'externo', ['campo']],
    ['000046', 'externo', ['campo']],
    ['000047', 'suprimentos', []],
    ['000048', 'uv', ['dtf']],
    ['000049', 'letras', []],
    ['000050', 'portas', []],
  ];
  for (const [pessoaId, setorId, recursos] of acessos) {
    registrar({ tipo: 'acesso.definir', pessoaId, setorId, consultar: true, executar: pessoaId !== '000047',
      conferir: pessoaId === '000047', ate }, 'gestao');
    for (const recurso of recursos) registrar({ tipo: 'acesso.habilitar', pessoaId, ativa: true, ate,
      ...(recurso === 'campo' ? { campo: true } : { maquinaId: recurso }) }, 'gestao');
  }
  registrar({ tipo: 'os.abrir', pedidoId: 'demo-004' });
  const osId = s.os[0].id;
  const etapa = (chave, itemId, setorId, nome, dependencias = [], opcoes = {}) => ({
    chave, itemId, setorId, nome, dependencias, grupo: '', qtd: 1, duracao: 45, ...opcoes,
  });
  const conferir = (chave, item, nome, deps, qtd = 1) =>
    etapa(chave, item, 'suprimentos', nome, deps, { conferencia: true, qtd, duracao: 15 });
  const etapas = [
    etapa('fontes', '01', 'letras', 'Preparar alimentação das nove letras', [], { lote: 'Letreiro • 2 fontes' }),
    etapa('corpos', '01', 'letras', 'Soldar os corpos das letras', [], { lote: 'Conjunto de 9 letras' }),
    etapa('fachada', '01', 'letras', 'Montar e testar o letreiro', ['fontes', 'corpos']),
    conferir('conf1', '01', 'Conferir a fachada', ['fachada']),
    etapa('porta', '02', 'portas', 'Montar a porta lateral de ACM'),
    conferir('conf2', '02', 'Conferir funcionamento da porta', ['porta']),
    etapa('adesivo', '03', 'impressao', 'Imprimir adesivo da recepção', [], { grupo: producao, recurso: true, lote: 'Vinil branco • 80 × 50 cm' }),
    etapa('base', '03', 'router', 'Usinar a base da placa', [], { grupo: producao, recurso: true, lote: 'ACM de 3 mm' }),
    etapa('recorte', '03', 'acabamento', 'Secar e recortar o adesivo', ['adesivo'], { grupo: producao }),
    etapa('placa', '03', 'acabamento', 'Aplicar o adesivo na base', ['base', 'recorte'], { grupo: producao }),
    conferir('conf3', '03', 'Conferir a placa de recepção', ['placa']),
    etapa('salas', '04', 'uv', 'Produzir as placas das salas', [], { qtd: 10 }),
    conferir('conf4', '04', 'Conferir as posições e separar os dois kits', ['salas'], 10),
    etapa('hall', '04', 'externo', 'Instalar placas do hall', ['conf4'], { grupo: instalacao, lote: 'Salas 01 a 06', qtd: 6, duracao: 180 }),
    etapa('ala', '04', 'externo', 'Instalar placas da ala interna', ['conf4'], { grupo: instalacao, lote: 'Salas 07 a 10', qtd: 4, duracao: 90 }),
    etapa('brindes', '05', 'uv', 'Personalizar os squeezes', [], { grupo: producao, recurso: true, qtd: 50 }),
    conferir('conf5', '05', 'Conferir personalização e quantidade', ['brindes'], 50),
    etapa('balcao', '05', 'triagem', 'Entregar no balcão', ['conf5'], { qtd: 50, duracao: 10 }),
  ];
  registrar({ tipo: 'os.roteiro', osId, etapas });
  const ids = Object.fromEntries(etapas.map((t, i) => [t.chave, s.tarefas[i].id]));
  const atribuir = (k, pessoaId, maquinaId = '', instrucao = '') => registrar({
    tipo: 'atribuir', id: ids[k], pessoaId, maquinaId, compatibilidade: true, prioridade: k === 'adesivo', instrucao,
  });
  atribuir('adesivo', '000042', 'sg540', 'Conferir a seta à direita e o texto da recepção.');
  atribuir('base', '000043', 'router');
  atribuir('brindes', '000048', 'dtf');
  atribuir('salas', '000048', 'dtf');
  atribuir('porta', '000050');
  for (const k of ['recorte', 'placa']) atribuir(k, '000044');
  for (const k of ['corpos', 'fontes', 'fachada']) atribuir(k, '000049');
  for (const k of ['conf1', 'conf2', 'conf3', 'conf4', 'conf5']) atribuir(k, '000047');
  const tarefaId = ids.fontes;
  registrar({ tipo: 'material.reservar', tarefaId, codigo: 'FONTE-DEMO', nome: 'Fontes do letreiro', demanda: 2, estoque: 0 });
  registrar({ tipo: 'material.pedido', tarefaId, qtd: 2, referencia: 'Pedido de exemplo 01' });
  registrar({ tipo: 'os.liberar', osId, dossie: true, medicao: true, comercial: true, tecnica: true, diretoria: true });
  agora = hoje - 3 * dia;
  registrar({ tipo: 'material.receber', tarefaId, qtd: 1, referencia: 'Remessa 01', conferido: true });
  for (const [k, id] of [['salas', '000048'], ['conf4', '000047']]) {
    const ctx = perfil(s, { id }, agora, terminal());
    s = aplicar(s, { tipo: 'finalizar', id: ids[k], evento: crypto.randomUUID(), versaoFluxo: s.versao }, ctx);
    agora += hora;
  }
  agora = hoje - dia;
  for (const [i, k] of ['hall', 'ala'].entries()) {
    registrar({ tipo: 'visita.programar', visita: {
      osId, nome: i ? 'Ala interna • 07 a 10' : 'Hall • 01 a 06',
      local: i ? 'Serra Alta • ala interna' : 'Serra Alta • hall de entrada',
      acesso: i ? 'Reconfirmar liberação da ala interna' : 'Entrada principal pelo hall',
      volumes: i ? 'Volume 07 • quatro placas' : 'Volume 06 • seis placas',
      ferramentas: 'Kit de instalação e conferência',
      equipeId: equipe.id, pessoas: equipe.pessoas, veiculoId: 'strada20', motoristaId: equipe.pessoas[0],
      data: diaBR(hoje + i * dia), inicio: '08:00', fim: i ? '10:00' : '12:00',
      deslocamento: 30, tarefas: [ids[k]],
    } });
    const v = s.visitas.at(-1);
    for (const tipo of ['antes', 'durante', 'depois', 'relato', 'aceite']) {
      s.evidencias.push({ id: v.id + '-' + tipo, tipo, nome: 'Exemplo • ' + tipo + ' • ' + v.nome, visitaId: v.id, osId });
    }
  }
  const pranchas = [
    ['placa-impressao', 'Adesivo da recepção', ['adesivo', 'recorte', 'placa'], true],
    ['imp-exclusiva', 'Detalhe exclusivo da impressão', ['adesivo']],
    ['base-router', 'Base da placa em ACM', ['base', 'placa'], true],
    ['falcao1', 'Hall • salas 01 a 06', ['hall'], true],
    ['inst-ref', 'Referência de instalação no hall', ['hall']],
    ['falcao2', 'Ala interna • salas 07 a 10', ['ala'], true],
    ['brindes', 'Personalização dos squeezes', ['brindes'], true],
  ];
  for (const [arquivo, nome, chaves, principal = false] of pranchas) {
    const { dados, digest: hash, blobId } = await jpg(window.ARTS[arquivo]);
    const tarefas = chaves.map(k => ids[k]);
    const { grupo, itemId } = s.tarefas.find(t => t.id === tarefas[0]);
    registrar({ tipo: 'jpg.enviar', osId, itemId, grupo, nome, tarefas, principal, blobId, digest: hash });
    arquivos.set(blobId, dados);
    if (arquivo !== 'brindes') {
      const { id, versao } = s.pranchas.at(-1);
      registrar({ tipo: 'jpg.aprovar', id, versao, tarefas }, 'aprovar');
    }
  }
  recalcular(s, Date.now());
}

let inicio;
async function api(b) {
  await (inicio ??= preparar());
  if (b.op === 'identificar') {
    trocar('posto');
    const pessoa = { id: b.pessoaId };
    perfil(s, pessoa, Date.now(), exigir(terminal(), 'Posto indisponível.', 403));
    usuario = pessoa;
    return { sessao: 'demo' };
  }
  if (b.op === 'sair') {
    trocar('posto');
    return { ok: true };
  }
  recalcular(s, Date.now());
  const ctx = contexto();
  const resposta = () => structuredClone(visao(s, contexto()));
  if (b.op === 'ler') return resposta();
  if (b.op === 'imagem') {
    const p = s.pranchas.find(a => a.id === b.id);
    exigir(p && podeLer(s, p, ctx), 'Prancha indisponível para o posto.', 403);
    const bytes = arquivos.get(p.blobId);
    validarJpeg(bytes);
    exigir(await digest(bytes) === p.digest && podeLer(s, p, contexto()), 'Revalide a prancha.', 409);
    return new Blob([bytes], { type: 'image/jpeg' });
  }
  exigir(b.op === 'executar' && b.cmd, 'Operação inválida.');
  const cmd = structuredClone(b.cmd);
  delete cmd.hash;
  delete cmd.blobId;
  delete cmd.digest;
  if (s.eventos.some(e => e.id === cmd.evento && e.por === ctx.id)) return resposta();
  let anexo;
  if (['jpg.enviar', 'jpg.revisar'].includes(cmd.tipo)) {
    exigir(ctx.pcp, 'Somente o PCP pode alterar as pranchas.', 403);
    anexo = await jpg(cmd.jpeg);
    cmd.digest = anexo.digest;
    cmd.blobId = anexo.blobId;
  }
  if (cmd.tipo === 'posto.criar') cmd.hash = await digest(crypto.randomUUID());
  const atual = contexto();
  exigir(atual.id === ctx.id && atual.posto === ctx.posto, 'A sessão mudou.', 403);
  s = aplicar(s, cmd, atual);
  if (anexo && s.pranchas.some(p => p.blobId === anexo.blobId)) arquivos.set(anexo.blobId, anexo.dados);
  if (cmd.tipo === 'posto.criar') return { ...resposta(), pareamento: 'Exemplo local sem pareamento real' };
  return resposta();
}

window.OficinaExemplo = { api, perfil: trocar };

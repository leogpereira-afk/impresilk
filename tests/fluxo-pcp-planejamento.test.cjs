'use strict';

// Dados fictícios. Cada caso exercita a função com os fatos de entrada e
// depois varia uma condição. Estes testes não substituem a prova de campo.
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
let p;
before(async () => { p = await import('../supabase/functions/pcp-sync/pcp-planejamento.mjs'); });

const ids = (n, primeiro = 1) => Array.from({ length: n }, (_, i) => i + primeiro);
const tarefa = (id, duracao = 60, recurso = 'maq', extras = {}) =>
  ({ id, duracao, recursos: [recurso], ...extras });
const lote = (id, quantidade, aceitas, refazer = 0) => ({ id, quantidade, aceitas, refazer });
const pessoa = id => ({ id, presente: true, habilitada: true, disponivel: true, autorizada: true });
const veiculo = { id: 'auto', emManutencao: false, disponivel: true, cargaCompativel: true,
  vistoriado: true, condutorApto: true };
const saida = { pessoas: [pessoa(1), pessoa(2)], minimo: 2, veiculo, confirmacaoDoDia: true,
  janela: true, acesso: true, seguranca: true, material: true, pranchas: true };
const visita = (id, posicoes, detalhes = {}) => ({
  id, equipe: 'e1', executadas: posicoes, conferidas: posicoes, aceitas: posicoes,
  provas: true, retorno: true, ...detalhes,
});
const etapa = { empresa: 'a', ordem: 1, item: 'i', lote: 'l', etapa: 'acabamento', passagem: 1, revisao: 2 };
const acao = (tipo, extras = {}) => ({ ...etapa, confirmado: true, acao: tipo, ...extras });
const prova = (id, extras = {}) => ({ ...etapa, recebida: true, id, ...extras });
const ramo = (id, pai, extras = {}) => ({ id, dependeDe: [pai], ...extras });
const destino = { empresa: 'A', ordem: 1, item: 'i', posicao: 'p1', revisao: 3 };
const peca = (id, tipo, extras = {}) => ({ ...destino, id, tipo, aprovada: true, ...extras });

test('01 • Banner segue as três operações antes da retirada', () => {
  const rota = [ramo('conferir', 'acabar'), ramo('acabar', 'imprimir'), { id: 'imprimir' }];
  for (const id of ['imprimir', 'acabar', 'conferir']) {
    assert.deepEqual(p.avaliarRoteiro(rota).disponiveis, [id]);
    rota.find(e => e.id === id).concluida = true;
  }
  assert.equal(p.avaliarRoteiro(rota).concluidas.length, 3);
  assert.deepEqual(p.avaliarDestino('retirada'), { precisaVisita: false, precisaVeiculo: false });
  assert.ok(p.avaliarDestino('instalacao').precisaVisita);
  assert.equal(p.avaliarDestino('instalacao', true).precisaVeiculo, false);
});

test('02 • Embarques independentes exigem todos os volumes identificados', () => {
  const remessas = [{ itens: [1], volumes: ids(2) }, { itens: ids(4, 2), volumes: ids(9, 3) }];
  const conferir = (r, localizados) => p.conferirVolumes(r.volumes,
    localizados.map(id => ({ id, conferido: true })));
  const aberto = remessas.filter((r, i) => !conferir(r, i ? [] : [1, 2]).liberar);
  assert.equal(aberto.flatMap(r => r.itens).length, 4);
  assert.equal(remessas.flatMap(r => r.volumes).length, 11);
  assert.equal(aberto.flatMap(r => r.volumes).length, 9);
  assert.equal(conferir(remessas[0], [1]).liberar, false);
});

test('03 • Aceite visual sem projeto técnico vigente retém o corte', () => {
  const liberar = documentos => p.avaliarRoteiro([{ id: 'corte',
    impedimentos: ['arte', 'medida', 'projeto'].filter(key => documentos[key] !== 2) }]);
  const dados = { arte: 2, medida: 2 };
  assert.deepEqual(liberar(dados).retidas, ['corte']);
  assert.deepEqual(liberar({ ...dados, projeto: 1 }).disponiveis, []);
  assert.deepEqual(liberar({ ...dados, projeto: 2 }).disponiveis, ['corte']);
});

test('04 • Mudança de revisão atinge as peças dependentes e respeita a base isolada', () => {
  const rota = [{ id: 'face' }, ramo('adesivo', 'face'), { id: 'base' }];
  const r = p.impactoRoteiro(rota, ['face']);
  assert.deepEqual(r.afetadas, ['face', 'adesivo']);
  assert.deepEqual(r.preservadas, ['base']);
  assert.deepEqual(p.impactoRoteiro(rota, ['face', 'base']).preservadas, []);
});

test('05 • Dez etapas previstas mantêm só a próxima executável', () => {
  const rota = ids(10).map(id => id === 1 ? { id } : ramo(id, id - 1));
  assert.deepEqual(p.avaliarRoteiro(rota).disponiveis, [1]);
  rota[0].concluida = true;
  const r = p.avaliarRoteiro(rota);
  assert.deepEqual(r.concluidas, [1]);
  assert.deepEqual(r.disponiveis, [2]);
  assert.deepEqual(r.previstas, ids(8, 3));
  rota[1].impedimentos = ['material'];
  assert.deepEqual(p.avaliarRoteiro(rota).disponiveis, []);
});

test('06 • O prazo do paralelo depende do ramo mais lento e dos recursos', () => {
  const plano = equipamento => p.programarRecursos({ tarefas: [
    tarefa('impresso', 120, 'impressora'), tarefa('estrutura', 300, equipamento),
    tarefa('uniao', 60, 'mesa', { dependeDe: ['impresso', 'estrutura'] }),
  ] });
  const paralelo = plano('bancada');
  assert.equal(paralelo.fim, 360);
  assert.equal(paralelo.agenda[2].inicio - paralelo.agenda[0].fim, 180);
  assert.equal(plano('impressora').fim, 480);
});

test('07 • Prioridade só muda com aprovação e preserva o trabalho iniciado', () => {
  const fila = ids(4).map(id => tarefa(id));
  const fins = aprovada => p.programarRecursos({ tarefas: p.priorizarFila(fila, 4, aprovada) })
    .agenda.sort((a, b) => a.id - b.id).map(t => t.fim);
  assert.deepEqual(fins(false), [60, 120, 180, 240]);
  assert.deepEqual(fins(true), [120, 180, 240, 60]);
  fila[0].emCurso = true;
  assert.deepEqual(fins(true), [60, 180, 240, 120]);
  assert.deepEqual(fila.map(t => t.id), [1, 2, 3, 4]);
});

test('08 • Ciclo isolado ou conectado rejeita toda a versão do roteiro', () => {
  const ciclo = [ramo('corte', 'pintura'), ramo('pintura', 'solda'), ramo('solda', 'corte')];
  assert.throws(() => p.ordenarRoteiro(ciclo), e => new Set(e.ciclo).size === 3);
  assert.throws(() => p.avaliarRoteiro([{ id: 'livre' }, ...ciclo]), /Ciclo/);
  assert.throws(() => p.ordenarRoteiro([ramo('a', 'b')]), /ausente/);
  ciclo[0].dependeDe = [];
  assert.deepEqual(p.avaliarRoteiro(ciclo).disponiveis, ['corte']);
  assert.deepEqual(p.ordenarRoteiro([{ id: 1 }, ramo(2, 1), { id: 3 }]), [1, 2, 3]);
});

test('09 • Parada desloca apenas a fila dependente', () => {
  const tarefas = [...ids(3).map(id => tarefa(id)), tarefa('outra', 60, 'outra')];
  const plano = bloqueios => p.programarRecursos({ inicio: 480, tarefas, bloqueios }).agenda.map(t => t.fim);
  assert.deepEqual(plano([]), [540, 600, 660, 540]);
  assert.deepEqual(plano([{ recurso: 'maq', inicio: 480, fim: 600 }]), [660, 720, 780, 540]);
});

test('10 • Prazo impossível não gera promessa e janela exata não tem folga', () => {
  const tarefas = [tarefa('a', 480)];
  const prazo = disponivel => p.calcularCapacidade({ disponivel, duracao: tarefas[0].duracao });
  assert.equal(prazo(360).excesso, 120);
  assert.equal(prazo(360).cabe, false);
  assert.equal(prazo(480).folga, 0);
  assert.equal(prazo(480).cabe, true);
  const plano = janelas => p.programarRecursos({ tarefas, janelas });
  assert.deepEqual(plano([]).pendentes, ['a']);
  assert.deepEqual(plano([{ inicio: 0, fim: 360 }]).pendentes, ['a']);
  assert.equal(plano([{ inicio: 0, fim: 360 }, { inicio: 1440, fim: 1920 }]).fim, 1560);
});

test('11 • Reconsulta respeita a reserva anterior e não compra de novo', () => {
  const base = { demanda: 8, estoque: 10 };
  const r = p.calcularCompra(base);
  assert.deepEqual([r.reservar, r.livreApos, r.comprar], [8, 2, 0]);
  const nova = p.calcularCompra({ ...base, reservadoProprio: r.reservado });
  assert.deepEqual([nova.reservar, nova.reservado, nova.livreApos], [0, 8, 2]);
});

test('12 • Recebimento parcial libera lote fechado e recusa não vira estoque', () => {
  function chegada(recusadas) {
    const [linha] = p.ratearRecebimento({ recebidas: 2, recusadas, linhas: [{ id: 'a', pendente: 4 }] }).distribuicao;
    return p.calcularCompra({ demanda: 10, estoque: 6 + linha.quantidade, emPedido: linha.pendente, lote: 5 });
  }
  const r = chegada(0);
  assert.deepEqual([r.lotesCompletos, r.saldoReservado, r.falta, r.comprar], [1, 3, 2, 0]);
  const comAvaria = chegada(2);
  assert.deepEqual([comAvaria.reservado, comAvaria.falta, comAvaria.comprar], [6, 4, 0]);
});

test('13 • Uma reserva protegida deixa só três livres e a seguinte encontra saldo esgotado', () => {
  const base = { estoque: 10, reservadoOutros: 7, demanda: 6 };
  const a = p.calcularCompra(base);
  assert.deepEqual([a.livre, a.reservar, a.comprar], [3, 3, 3]);
  const b = p.calcularCompra({ ...base, reservadoOutros: base.reservadoOutros + a.reservar });
  assert.equal(b.reservar, 0);
  assert.throws(() => p.calcularCompra({ ...base, reservadoOutros: 11 }), /Reservas/);
});

test('14 • Compra comum respeita prioridade, saldo e rejeição integral', () => {
  const linhas = [{ id: 'a', pendente: 3 }, { id: 'b', pendente: 5 }];
  const simular = recusadas => p.ratearRecebimento({ linhas, recebidas: 6, recusadas });
  assert.deepEqual(simular(0).distribuicao, [
    { id: 'a', quantidade: 3, pendente: 0 }, { id: 'b', quantidade: 3, pendente: 2 },
  ]);
  assert.deepEqual(simular(6).distribuicao.map(l => l.quantidade), [0, 0]);
  assert.equal(p.ratearRecebimento({ linhas, recebidas: 10 }).excedente, 2);
  assert.throws(() => p.ratearRecebimento({ recebidas: 6, material: 'fonte', unidade: 'un',
    linhas: [{ ...linhas[0], material: 'fonte', unidade: 'cx' }] }), /incompatível/);
});

test('15 • Atraso consome a folga sem deslocar a frente independente', () => {
  const risco = folga => p.avaliarPrazo({ previsto: 10, reprogramado: 13, folga, calendarioValidado: true });
  assert.deepEqual([risco(1).atraso, risco(1).risco], [3, 2]);
  assert.deepEqual([risco(3).risco, risco(3).folgaRestante, risco(3).exigeRevisao], [0, 0, true]);
  assert.equal(risco(4).exigeRevisao, false);
  assert.deepEqual(p.avaliarRoteiro([{ id: 1, impedimentos: ['fonte'] }, { id: 2 }]).disponiveis, [2]);
});

test('16 • Quebra retém a peça duvidosa e reprograma só quatro cortes', () => {
  const base = { previstas: ids(8), aceitas: ids(3), duvidosas: [4], revisao: 1, revisaoAtual: 1 };
  const r = p.separarPecas(base);
  assert.deepEqual([r.aceitas.length, r.segregar.length, r.produzir.length], [3, 1, 4]);
  const liberada = p.separarPecas({ ...base, duvidosas: [], aceitas: ids(4) });
  assert.deepEqual(liberada.produzir, [5, 6, 7, 8]);
});

test('17 • Horário livre não substitui material, perfil, amostra e operador', () => {
  const pedido = { material: 'm1', largura: 100, perfil: 'p1', revisao: 'v2' };
  const base = { largura: 100, materiais: ['m1'], perfis: ['p1'], revisao: 'v2', disponivel: true,
    liberada: true, amostraAprovada: true, operadorHabilitado: true, operadorDisponivel: true, emManutencao: false };
  const candidatas = [{ ...base, materiais: ['m2'] }, { ...base, perfis: [], amostraAprovada: false, operadorHabilitado: false }];
  const aptas = () => candidatas.filter(m => p.avaliarMaquina(pedido, m).apta);
  assert.equal(aptas().length, 0);
  candidatas[1] = { ...base };
  assert.equal(aptas().length, 1);
  candidatas[1].operadorDisponivel = false;
  assert.equal(aptas().length, 0);
  assert.equal(p.avaliarMaquina(pedido, { ...base, emManutencao: true }).apta, false);
  assert.equal(p.avaliarMaquina(pedido, { ...base, materiais: 'm10' }).apta, false);
});

test('18 • Preparação e pausa entram na ocupação comum de máquina e pessoa', () => {
  const tarefas = [tarefa('a', 120), tarefa('b', 180, 'maq', { preparo: 30, recursos: ['maq', 'op'] })];
  const plano = janelas => p.programarRecursos({ inicio: 480, tarefas, janelas }).agenda[1];
  const b = plano(null);
  assert.deepEqual([b.inicio, b.inicioExecucao, b.fim], [600, 630, 810]);
  assert.equal(plano([{ inicio: 480, fim: 720 }, { inicio: 780, fim: 1020 }]).fim, 870);
  const pausa = [{ inicio: 480, fim: 630 }, { inicio: 690, fim: 1020 }];
  assert.equal(plano(pausa).inicioExecucao, 690);
  const continua = p.programarRecursos({ tarefas: [tarefas[0], { ...tarefas[1], continua: true }], janelas: pausa });
  assert.deepEqual([continua.agenda[1].inicio, continua.fim], [690, 900]);
  const op = p.programarRecursos({ inicio: 480, tarefas, bloqueios: [{ recurso: 'op', inicio: 690, fim: 750 }] });
  assert.deepEqual([op.agenda[1].inicio, op.fim], [750, 960]);
  const limite = p.calcularCapacidade({ disponivel: 480, ocupado: 360, preparo: 30, duracao: 150 });
  assert.deepEqual([limite.carga, limite.percentual, limite.excesso], [540, 112.5, 60]);
});

test('19 • Relógio separa permanência, horas úteis, impedimentos e trabalho sem medição', () => {
  const sexta = { inicio: 480, fim: 1020 }, segunda = { inicio: 4800, fim: 5340 };
  const base = { inicio: 960, fim: 4920, esperas: [{ inicio: 960, fim: 1020 }, { inicio: 990, fim: 1080 }] };
  const r = p.medirPermanencia({ ...base, janelas: [sexta, segunda] });
  assert.deepEqual(r, { corrida: 3960, util: 180, espera: 120, execucao: null });
  assert.equal(p.medirPermanencia({ ...base, janelas: [sexta] }).util, 60);
  assert.equal(p.medirPermanencia({ ...base, execucoes: [] }).execucao, null);
});

test('20 • Arquivo substituído mantém as quatro peças feitas em análise e suspende seis', () => {
  const base = { previstas: ids(10), aceitas: ids(4), revisao: 'A', revisaoAtual: 'B' };
  const r = p.separarPecas(base);
  assert.deepEqual([r.segregar.length, r.suspensas.length, r.aceitas.length], [4, 6, 0]);
  const anterior = acao('finalizado', { revisao: 1, nome: 'arquivo.jpg' });
  assert.equal(p.consolidarAcoes({ alvo: { ...etapa, nome: 'arquivo.jpg' }, eventos: [anterior] }).conclusoes, 0);
});

test('21 • Soldagem libera seis à pintura sem encerrar a letra', () => {
  const lotes = [lote('a', 6, 6), lote('b', 3, 0)];
  const r = p.conferirLotes(lotes, true);
  assert.deepEqual([r.liberadas, r.aguardando], [6, 3]);
  const rota = [{ id: 'solda', concluida: r.liberadas > 0 }, ramo('pintura', 'solda'), ramo('teste', 'pintura')];
  assert.deepEqual(p.avaliarRoteiro(rota).previstas, ['teste']);
  assert.equal(p.conferirLotes(lotes, false).liberadas, 0);
  assert.equal(p.conferirLotes([lotes[0], lote('b', 3, 3)]).liberadas, 9);
});

test('22 • Substituição de uma face não cria peça extra e falha comum isola o conjunto', () => {
  const antes = p.conferirLotes([lote('letras', 20, 19, 1)]);
  assert.deepEqual([antes.retidas, antes.refazer, antes.liberadas], [19, 1, 0]);
  const base = { previstas: ids(20), revisao: 1, revisaoAtual: 1 };
  assert.equal(p.separarPecas({ ...base, aceitas: ids(20) }).aceitas.length, 20);
  assert.throws(() => p.separarPecas({ ...base, aceitas: [...ids(20), 20] }), /repetido/);
  const rota = [{ id: 'base' }, ...ids(20).map(i => ramo(i, 'base'))];
  assert.equal(p.impactoRoteiro(rota, ['base']).afetadas.length, 21);
});

test('23 • Fundos aguardam cinco horas e um corpo ausente limita os pares', () => {
  const tarefas = [tarefa('fundos', 60, 'm1'), tarefa('corpos', 360, 'm2'),
    tarefa('montar', 30, 'mesa', { dependeDe: ['fundos', 'corpos'] })];
  const { agenda } = p.programarRecursos({ tarefas, inicio: 540 });
  assert.equal(agenda[2].inicio, 900);
  assert.equal(agenda[2].inicio - agenda[0].fim, 300);
  const pares = n => p.calcularKits({ demanda: 9, componentes: [
    { id: 'fundo', porKit: 1, disponivel: 9 }, { id: 'corpo', porKit: 1, disponivel: n },
  ] }).completos;
  assert.equal(pares(9), 9);
  assert.equal(pares(8), 8);
  assert.equal(p.conferirLotes([lote(1, 9, pares(8))]).liberadas, 0);
});

test('24 • Mil brindes conciliados sem somar sobras de lotes diferentes', () => {
  const lotes = [...ids(7).map(id => lote(id, 100, 100)), lote(8, 100, 92, 8), lote(9, 100, 0), lote(10, 100, 0)];
  const r = p.conferirLotes(lotes, true);
  assert.deepEqual([r.total, r.aceitas, r.liberadas, r.retidas, r.refazer, r.aguardando], [1000, 792, 700, 92, 8, 200]);
  assert.equal(p.conferirLotes(lotes).liberadas, 0);
  assert.equal(p.conferirLotes([lote(1, 100, 50), lote(2, 100, 50)], true).liberadas, 0);
});

test('25 • Código duplicado e texto trocado são divergências diferentes', () => {
  const lista = ids(100).map(id => ({ id, texto: 'Arte ' + (id % 10) }));
  const duplicada = [...lista.slice(0, 99), lista[0]];
  const um = p.conferirEtiquetas(lista, duplicada);
  assert.equal(um.distintos, 99);
  assert.deepEqual(um.repetidos, [1]);
  assert.deepEqual(um.ausentes, [100]);
  const trocada = lista.map(e => e.id === 20 ? { ...e, texto: 'Arte incorreta' } : e);
  const dois = p.conferirEtiquetas(lista, trocada);
  assert.equal(dois.distintos, 100);
  assert.deepEqual(dois.divergentes, [20]);
  assert.equal(dois.confere, false);
  assert.equal(p.conferirEtiquetas(lista, lista.slice().reverse()).confere, true);
});

test('26 • Fixadores limitam kits e preservam os dois saldos', () => {
  const kits = n => p.calcularKits({ demanda: 12, componentes: [
    { id: 'placa', porKit: 1, disponivel: 12 }, { id: 'fixador', porKit: 2, disponivel: n },
  ] });
  assert.deepEqual(kits(23), { completos: 11, saldos: [
    { id: 'placa', sobra: 1, falta: 0 }, { id: 'fixador', sobra: 1, falta: 1 },
  ] });
  assert.equal(kits(24).completos, 12);
  assert.throws(() => p.calcularKits({ demanda: 1, componentes: [{ id: 'x', porKit: 0, disponivel: 1 }] }));
});

test('27 • Dois pares idênticos não se misturam entre pedidos ou empresas', () => {
  const a = [peca(1, 'a'), peca(2, 'b')];
  const b = [peca(3, 'a', { ordem: 2 }), peca(4, 'b', { ordem: 2 })];
  const juntar = (ordem, componentes) => p.conferirJuncao({
    destino: { ...destino, ordem }, obrigatorios: ['a', 'b'], componentes,
  });
  assert.deepEqual(juntar(1, [a[0], b[1]]).recusados, [4]);
  assert.equal(juntar(1, [a[0], { ...a[1], empresa: 'B' }]).liberada, false);
  assert.ok(juntar(1, a).liberada && juntar(2, b).liberada);
  assert.equal(new Set([...a, ...b].map(x => x.id)).size, 4);
});

test('28 • Acabamento pode unir chapa e impresso antes da estrutura', () => {
  const plano = precisaEstrutura => p.programarRecursos({ inicio: 480, tarefas: [
    tarefa('imprimir', 60, 'm1'), tarefa('chapa', 180, 'm2'), tarefa('estrutura', 360, 'm3'),
    tarefa('adesivar', 60, 'mesa', { dependeDe: ['imprimir', 'chapa', ...(precisaEstrutura ? ['estrutura'] : [])] }),
    tarefa('montar', 60, 'm4', { dependeDe: ['estrutura', 'adesivar'] }),
  ] }).agenda;
  const paralelo = plano(false);
  assert.equal(paralelo.find(e => e.id === 'adesivar').fim, 720);
  const inicio = paralelo.find(e => e.id === 'montar').inicio;
  assert.equal(inicio, 840);
  assert.equal(plano(true).find(e => e.id === 'montar').inicio - inicio, 60);
});

test('29 • Hora teórica de cura não autoriza montagem sem confirmação', () => {
  const base = { aplicacao: 600, duracao: 240, agora: 720, fichaVigente: true, condicaoConfirmada: true };
  assert.deepEqual(p.avaliarCura(base), { minimo: 840, restante: 120, liberada: false });
  assert.equal(p.avaliarCura({ ...base, agora: 840 }).liberada, true);
  assert.equal(p.avaliarCura({ ...base, agora: 900, condicaoConfirmada: false }).liberada, false);
  assert.equal(p.avaliarCura({ ...base, agora: 900, fichaVigente: false }).liberada, false);
});

test('30 • Dois módulos montáveis não autorizam embarque parcial por si', () => {
  const rota = [{ id: 1 }, { id: 2 }, { id: 3, impedimentos: ['perfil'] }];
  const r = p.avaliarRoteiro(rota);
  assert.deepEqual(r.disponiveis, [1, 2]);
  assert.deepEqual(r.retidas, [3]);
  const lotes = rota.map(e => lote(e.id, 1, Number(r.disponiveis.includes(e.id))));
  assert.equal(p.conferirLotes(lotes).liberadas, 0);
  assert.equal(p.conferirLotes(lotes, true).liberadas, 2);
});

test('31 • Divergência de revisão só admite equivalência da peça e escopo corretos', () => {
  const juntar = (revisao, equivalencias) => p.conferirJuncao({ destino, obrigatorios: ['face', 'gabarito'],
    componentes: [peca(1, 'face'), peca(2, 'gabarito', { revisao })], equivalencias });
  assert.equal(juntar(2).liberada, false);
  assert.equal(juntar(3).liberada, true);
  const eq = { ...destino, peca: 2, de: 2, para: 3, aprovada: true };
  assert.equal(juntar(2, [eq]).liberada, true);
  assert.equal(juntar(2, [{ ...eq, posicao: 'outra' }]).liberada, false);
  assert.equal(juntar(2, [{ ...eq, aprovada: false }]).liberada, false);
});

test('32 • Localizar o terceiro volume exige identidade e inspeção', () => {
  const dois = [1, 2].map(id => ({ id, conferido: true }));
  const testar = x => p.conferirVolumes(ids(3), x ? [...dois, x] : dois);
  assert.deepEqual(testar().faltam, [3]);
  assert.equal(testar().liberar, false);
  assert.equal(testar({ id: 3, conferido: false }).liberar, false);
  assert.equal(testar({ id: 4, conferido: true }).liberar, false);
  assert.equal(testar({ id: 3, conferido: true }).liberar, true);
});

test('33 • Presença sem habilitação não repõe uma pessoa da equipe', () => {
  const testar = extra => p.avaliarSaida({ ...saida, minimo: 3, pessoas: [...saida.pessoas, extra] });
  const r = testar({ ...pessoa(3), presente: false });
  assert.deepEqual([r.aptas.length, r.faltam, r.liberada], [2, 1, false]);
  assert.equal(testar({ ...pessoa(3), habilitada: false }).liberada, false);
  assert.equal(testar(pessoa(3)).liberada, true);
  assert.throws(() => testar(pessoa(2)), /repetido/);
});

test('34 • Carro livre exige vistoria, compatibilidade, janela e condutor', () => {
  const alterar = mudanca => p.avaliarSaida({ ...saida, veiculo: { ...veiculo, ...mudanca } });
  const opcoes = [{ emManutencao: true }, { cargaCompativel: false }, { vistoriado: false }];
  assert.equal(opcoes.map(alterar).filter(r => r.liberada).length, 0);
  assert.equal(alterar({ vistoriado: true, condutorApto: false }).liberada, false);
  assert.equal(p.avaliarSaida({ ...saida, janela: false }).liberada, false);
  assert.equal(p.avaliarSaida({ ...saida, veiculo: null }).liberada, false);
  assert.equal(p.avaliarSaida({ ...saida, veiculo: null, internaSemVeiculo: true }).liberada, true);
});

test('35 • Confirmação da véspera e acesso negado são impedimentos próprios', () => {
  assert.equal(p.avaliarSaida({ ...saida, confirmacaoDoDia: false }).liberada, false);
  assert.equal(p.avaliarSaida(saida).liberada, true);
  const local = p.avaliarSaida({ ...saida, acesso: false });
  assert.deepEqual(local.motivos, ['acesso']);
  assert.equal(local.liberada, false);
  const r = p.apurarVisitas({ previstas: [1], visitas: [visita(1, [])], pendencias: local.motivos });
  assert.deepEqual(r.saldo, [1]);
  assert.equal(r.encerravel, false);
});

test('36 • Seis placas conferidas preservam quatro pendentes e exigem prova da divisão', () => {
  const previstas = ids(10);
  const primeira = visita(1, ids(6), { aceitas: [] });
  const r = p.apurarVisitas({ previstas, visitas: [primeira] });
  assert.equal(r.conferidas, 6);
  assert.deepEqual(r.saldo, [7, 8, 9, 10]);
  assert.equal(r.aceitas, 0);
  assert.equal(r.encerravel, false);
  const semProva = p.apurarVisitas({ previstas, visitas: [visita(1, previstas, { provas: false })] });
  assert.equal(semProva.saldo.length, 10);
  assert.equal(semProva.encerravel, false);
  assert.equal(p.apurarVisitas({ previstas, visitas: [visita(1, ids(6)), visita(2, r.saldo)] }).encerravel, true);
});

test('37 • Em três dias contar avanços, não os acumulados', () => {
  const visitas = [visita(1, ids(5)), visita(2, ids(4, 6)), visita(3, ids(3, 10))];
  const previstos = ids(12);
  const parciais = visitas.map((_, i) => p.apurarVisitas({ previstas: previstos, visitas: visitas.slice(0, i + 1) }));
  assert.deepEqual(parciais.map(r => r.conferidas), [5, 9, 12]);
  assert.equal(parciais.filter(r => r.encerravel).length, 1);
  const registros = visitas.map(v => ({ viagem: v.id, veiculo: 'auto', equipe: v.equipe, empresa: 'a', ordem: 1, retorno: true }));
  assert.equal(p.resumirViagens(registros).retornos, 3);
  registros[0] = { ...registros[0], retorno: false, pernoite: true };
  assert.equal(p.resumirViagens(registros).pernoites, 1);
  assert.equal(p.resumirViagens(registros).retornos, 2);
});

test('38 • Duas equipes na mesma posição geram uma entrega e rateio em análise', () => {
  const visitas = [visita(1, ids(5)), visita(2, ids(4, 5), { equipe: 'e2' })];
  const r = p.apurarVisitas({ previstas: ids(8), visitas });
  assert.deepEqual([r.referencias, r.conferidas, r.repetidas], [9, 8, 1]);
  assert.deepEqual(r.emAnalise, [5]);
  assert.deepEqual(r.porEquipe.map(e => e.quantidade), [4, 3]);
  assert.equal(r.aceitas, 8);
});

test('39 • Módulo aceito fica preservado e a peça em estoque dispensa compra', () => {
  const r = p.apurarVisitas({ previstas: [1, 2], visitas: [visita(1, [1])] });
  assert.deepEqual(r.saldo, [2]);
  assert.equal(r.aceitas, 1);
  const demanda = r.saldo.length;
  assert.equal(p.calcularCompra({ demanda, estoque: 1 }).comprar, 0);
  assert.equal(p.calcularCompra({ demanda, estoque: 0 }).comprar, 1);
});

test('40 • Troca de equipe mantém autoria por visita e ausência de vínculo retém rateio', () => {
  const apurar = equipe => p.apurarVisitas({ previstas: ids(7),
    visitas: [visita(1, ids(3)), visita(2, ids(4, 4), { equipe })] });
  assert.deepEqual(apurar('e2').porEquipe, [{ equipe: 'e1', quantidade: 3 }, { equipe: 'e2', quantidade: 4 }]);
  const semEquipe = apurar(null);
  assert.deepEqual(semEquipe.emAnalise, [4, 5, 6, 7]);
  assert.equal(semEquipe.conferidas, 7);
  assert.equal(semEquipe.porEquipe.length, 1);
});

test('41 • Após falha no teste integral é preciso reinspecionar as cinco letras', () => {
  const previstas = ids(5);
  const inspecoes = previstas.map(id => ({ id, passagem: 1, aprovada: id !== 5 }));
  const avaliar = passagem => p.avaliarInspecao({ previstas, inspecoes, passagem });
  assert.equal(avaliar(1).aprovadas, 4);
  assert.equal(avaliar(1).aptaParaAceite, false);
  assert.deepEqual(avaliar(1).reprovadas, [5]);
  inspecoes.push({ id: 5, passagem: 2, aprovada: true });
  assert.deepEqual(avaliar(2).semTeste, [1, 2, 3, 4]);
  assert.equal(avaliar(2).aptaParaAceite, false);
  inspecoes.push(...ids(4).map(id => ({ id, passagem: 2, aprovada: true })));
  assert.equal(avaliar(2).aptaParaAceite, true);
  assert.equal(p.apurarVisitas({ previstas, visitas: [visita(1, previstas, { aceitas: [] })] }).encerravel, false);
});

test('42 • Assistência posterior preserva uma volta do carro e os outros dois serviços', () => {
  const registros = ids(3).map(ordem => ({
    empresa: 'a', ordem, equipe: 'e', veiculo: 1, viagem: 1, retorno: true, assistencia: ordem === 2,
  }));
  const r = p.resumirViagens(registros);
  assert.deepEqual([r.retornos, r.ordens, r.ordens - r.assistencias], [1, 3, 2]);
  const outra = mudanca => p.resumirViagens([...registros, { ...registros[0], ...mudanca }]);
  assert.equal(outra({ veiculo: 2 }).inspecoes, 2);
  assert.equal(outra({ equipe: 'outra' }).inspecoes, 2);
  assert.equal(outra({ equipe: 'outra' }).viagens, 1);
  assert.equal(outra({ viagem: 2 }).viagens, 2);
});

test('43 • A mesma ocorrência pede uma chapa uma única vez', () => {
  const aviso = { empresa: 'a', ordem: 1, ocorrencia: 2, peca: 1, material: 'chapa', unidade: 'un', quantidade: 1 };
  const r = p.consolidarFaltas([aviso, { ...aviso }]);
  assert.equal(r.solicitacoes.length, 1);
  assert.equal(p.calcularCompra({ demanda: r.solicitacoes[0].quantidade, estoque: 0 }).comprar, 1);
  assert.equal(p.consolidarFaltas([aviso, { ...aviso, peca: 2, ocorrencia: 3 }]).solicitacoes.length, 2);
  const duvida = p.consolidarFaltas([aviso, { ...aviso, quantidade: 2 }]);
  assert.equal(duvida.conflitos.length, 1);
  assert.equal(duvida.solicitacoes.length, 0);
});

test('44 • Correção física de um item e alcance da apuração da origem são independentes', () => {
  const previstas = ids(4);
  const r = p.impactoRoteiro(previstas.map(id => ({ id, concluida: true })), [2]);
  assert.deepEqual(r.preservadas, [1, 3, 4]);
  assert.deepEqual(r.afetadas, [2]);
  const inspecoes = previstas.map(id => ({ id, passagem: 2, aprovada: true }));
  const avaliar = origem => p.avaliarInspecao({ previstas, inspecoes, passagem: 2, origem });
  assert.equal(avaliar().aprovadas, 4);
  assert.equal(avaliar().alcance, 'pendente');
  assert.equal(avaliar('instalacao').alcance, 'ordem');
  assert.equal(avaliar('medicao').alcance, 'sem-efeito-na-instalacao');
});

test('45 • Finalização acidental exige segregar os derivados após consumo', () => {
  const etapas = [{ id: 'face', concluida: true }, ramo('letra', 'face'), ramo('modulo', 'letra'), { id: 'outra' }];
  const impacto = () => p.impactoRoteiro(etapas, ['face']);
  assert.equal(impacto().reversaoSimples, true);
  etapas[1].consumiu = true;
  assert.equal(impacto().reversaoSimples, false);
  assert.deepEqual(impacto().afetadas, ['face', 'letra', 'modulo']);
  assert.deepEqual(impacto().preservadas, ['outra']);
  assert.ok(etapas[0].concluida);
});

test('46 • Fotos, conferência e retorno não presumem aceite do cliente', () => {
  const apurar = detalhes => p.apurarVisitas({ previstas: [1], visitas: [visita(1, [1], detalhes)] });
  const r = apurar({ aceitas: [] });
  assert.deepEqual([r.executadas, r.conferidas, r.aceitas, r.encerravel], [1, 1, 0, false]);
  assert.deepEqual(r.semAceite, [1]);
  assert.equal(apurar({ retorno: false }).encerravel, false);
  assert.equal(apurar({}).encerravel, true);
});

test('47 • Envios repetidos convergem e ações opostas segregam derivados em qualquer ordem', () => {
  const a = acao('finalizado', { terminal: 'um' });
  const b = acao('finalizado', { terminal: 'dois' });
  const c = acao('retrabalho', { terminal: 'dois' });
  const apurar = eventos => p.consolidarAcoes({ alvo: etapa, eventos });
  assert.equal(apurar([a, b]).conclusoes, 1);
  assert.equal(apurar([b, a]).tipos.length, 1);
  const conflito = apurar([a, c]);
  assert.deepEqual(conflito, apurar([c, a]));
  assert.deepEqual([conflito.tipos.length, conflito.estado, conflito.conclusoes], [2, 'conflito', 0]);
  assert.equal(conflito.bloquearDerivados, true);
  const roteiro = [{ id: 1 }, ramo(2, 1, { emCurso: true }), ramo(3, 2)];
  assert.deepEqual(p.impactoRoteiro(roteiro, [1]).afetadas, [1, 2, 3]);
  assert.equal(apurar([a, { ...c, passagem: 2 }]).estado, 'confirmado');
  assert.equal(apurar([{ ...a, quantidade: 2 }, { ...b, quantidade: 1 }]).estado, 'conflito');
  assert.equal(p.consolidarAcoes({ alvo: { ...etapa, quantidade: 2 }, eventos: [a] }).conclusoes, 0);
});

test('48 • Envio antes das fotos, repetição e revisão antiga não liberam saída', () => {
  const obrigatorias = ['antes', 'durante', 'depois'];
  const fim = acao('finalizado');
  const apurar = (provas, eventos = [fim, fim]) => p.consolidarAcoes({ alvo: etapa, obrigatorias, eventos, provas });
  assert.equal(apurar([], [{ ...fim, confirmado: false }]).estado, 'aguardando-envio');
  const duas = [prova('antes'), prova('durante')];
  const r = apurar([...duas, prova('antes'), prova('depois', { revisao: 1 }), prova('depois', { etapa: 'outra' })]);
  assert.deepEqual(r.faltam, ['depois']);
  assert.equal(r.conclusoes, 0);
  const completa = apurar([...duas, prova('depois')]);
  assert.deepEqual([completa.faltam.length, completa.conclusoes], [0, 1]);
  assert.equal(apurar([], [{ ...fim, revisao: 1 }]).estado, 'fora-do-escopo');
});

test('49 • Reimportação respeita origem e empresa e não une ficha sem identidade', () => {
  const a = { numero: '0001', idOrigem: '003', origem: 'erp', empresa: 'a' };
  const b = { ...a, empresa: 'b' };
  const r = p.identificarOrdens([a, { ...a }, b, { empresa: 'a', origem: 'manual' }]);
  assert.deepEqual([r.ordens.length, r.repetidas.length, r.pendentes.length], [2, 1, 1]);
  assert.equal(new Set(r.ordens.map(o => o.numero)).size, 1);
  assert.equal(p.identificarOrdens([a, { ...a, idOrigem: '3' }, { ...a, origem: 'outra' }]).ordens.length, 3);
  assert.equal(p.identificarOrdens([{ ...a, empresa: '' }]).pendentes.length, 1);
});

test('50 • Sobreposição e margem de viagem impedem a segunda escala incompatível', () => {
  const reservas = [{ recursos: ['p1', 'carro1'], inicio: 480, fim: 720 }];
  const consulta = (inicio, recursos = ['p1', 'carro2']) =>
    p.conflitosAgenda({ inicio, fim: inicio + 240, recursos }, reservas, 30);
  assert.equal(consulta(600)[0].sobreposicao, 120);
  assert.equal(consulta(720)[0].falta, 30);
  assert.equal(consulta(735)[0].falta, 15);
  assert.deepEqual(consulta(750), []);
  assert.deepEqual(consulta(600, ['p2', 'carro2']), []);
  assert.equal(consulta(600, ['p2', 'carro1'])[0].recurso, 'carro1');
  const bloqueios = [{ recurso: 'p1', inicio: 480, fim: 750 }];
  const plano = p.programarRecursos({ tarefas: [tarefa('outra', 240, 'p1')], inicio: 600, bloqueios });
  assert.deepEqual([plano.agenda[0].inicio, plano.fim], [750, 990]);
});

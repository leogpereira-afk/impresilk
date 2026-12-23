/**
 * Cálculos de PCP sem efeitos externos. Cada chamada opera sobre uma fotografia
 * dos dados. IDs são opacos, com zeros à esquerda preservados. Quantidades em
 * unidades inteiras da mesma especificação (ex. mm). Tempos em minutos inteiros
 * numa só escala, intervalos [início, fim). Quem integra fornece o calendário,
 * as confirmações vigentes e os IDs estáveis. Propostas não gravam nem baixam.
 */
function exigir(condicao, mensagem) {
  if (!condicao) throw new RangeError(mensagem);
}
function inteiro(n, minimo = 0) {
  exigir(Number.isSafeInteger(n) && n >= minimo, 'Quantidade ou instante inválido');
  return n;
}
function idValido(id) {
  return (typeof id === 'string' && id.length > 0 && id.trim() === id)
    || (Number.isSafeInteger(id) && id >= 0);
}
function validarId(id) {
  exigir(idValido(id), 'Identificador ausente ou inválido');
  return id;
}
function chave(...ids) {
  return JSON.stringify(ids.map(validarId));
}
function unicos(ids) {
  exigir(Array.isArray(ids), 'Lista de identificadores inválida');
  const conjunto = new Set(ids.map(validarId));
  exigir(conjunto.size === ids.length, 'Identificador repetido');
  return conjunto;
}
function indice(linhas) {
  unicos(linhas.map(l => l.id));
  return new Map(linhas.map(l => [l.id, l]));
}
function somar(valores) {
  return valores.reduce((a, b) => inteiro(a + inteiro(b)), 0);
}

// Ordenação estável. Nenhum ramo é liberado quando a versão da rota é inválida.
function grafo(etapas) {
  const porId = indice(etapas);
  const filhos = new Map(etapas.map(e => [e.id, []]));
  const graus = new Map(), prioridade = new Map();
  const fila = [];
  for (const { id, dependeDe = [] } of etapas) {
    prioridade.set(id, prioridade.size);
    const deps = unicos(dependeDe);
    graus.set(id, deps.size);
    if (!deps.size) fila.push(id);
    for (const pai of deps) {
      exigir(porId.has(pai), 'Dependência ausente na etapa ' + id + ' → ' + pai);
      filhos.get(pai).push(id);
    }
  }
  for (let i = 0; i < fila.length; i++) {
    for (const filho of filhos.get(fila[i])) {
      graus.set(filho, graus.get(filho) - 1);
      if (!graus.get(filho)) {
        // Uma operação recém-elegível respeita a prioridade da lista original.
        let esquerda = i + 1, direita = fila.length;
        while (esquerda < direita) {
          const meio = Math.floor((esquerda + direita) / 2);
          if (prioridade.get(fila[meio]) < prioridade.get(filho)) esquerda = meio + 1;
          else direita = meio;
        }
        fila.splice(esquerda, 0, filho);
      }
    }
  }
  if (fila.length < etapas.length) {
    // Voltar pelos pais pendentes encontra o ciclo, sem acusar todos os derivados.
    let atual = etapas.find(e => graus.get(e.id) > 0).id;
    const caminho = [], pos = new Map();
    while (!pos.has(atual)) {
      pos.set(atual, caminho.length);
      caminho.push(atual);
      atual = porId.get(atual).dependeDe.find(id => graus.get(id) > 0);
    }
    const ciclo = caminho.slice(pos.get(atual)).concat(atual).reverse();
    const erro = new RangeError('Ciclo no roteiro ' + ciclo.join(' → '));
    erro.ciclo = ciclo;
    throw erro;
  }
  return { porId, filhos, fila };
}

export function ordenarRoteiro(etapas) {
  return grafo(etapas).fila;
}

// Cada impedimento corresponde a uma verificação ausente no processo de origem.
export function avaliarRoteiro(etapas) {
  const { porId, fila } = grafo(etapas);
  const concluidas = [], disponiveis = [], previstas = [], retidas = [];
  const satisfeitas = new Set();
  for (const id of fila) {
    const e = porId.get(id);
    const pais = (e.dependeDe ?? []).every(p => satisfeitas.has(p));
    const bloqueada = (e.impedimentos ?? []).length > 0;
    if (bloqueada) retidas.push(id);
    else if (!pais) previstas.push(id);
    else if (e.concluida === true) {
      satisfeitas.add(id);
      concluidas.push(id);
    } else disponiveis.push(id);
  }
  return { concluidas, disponiveis, previstas, retidas };
}

// Para revisão, retrabalho ou estorno. Não altera a história da peça.
export function impactoRoteiro(etapas, afetadas) {
  const { porId, fila, filhos } = grafo(etapas);
  const conjunto = unicos(afetadas);
  exigir(conjunto.size > 0, 'Indique a etapa afetada');
  for (const id of conjunto) exigir(porId.has(id), 'Etapa afetada desconhecida');
  for (const id of fila) if (conjunto.has(id)) {
    for (const filho of filhos.get(id)) conjunto.add(filho);
  }
  const derivados = fila.filter(id => conjunto.has(id) && !afetadas.includes(id));
  return {
    afetadas: fila.filter(id => conjunto.has(id)),
    preservadas: fila.filter(id => !conjunto.has(id)),
    reversaoSimples: !derivados.some(id => {
      const e = porId.get(id);
      return e.consumiu || e.emCurso || e.concluida;
    }),
  };
}

export function priorizarFila(fila, id, aprovada) {
  const alvo = indice(fila).get(id);
  exigir(alvo, 'Tarefa ausente da fila');
  const nova = fila.slice();
  if (aprovada !== true || alvo.emCurso) return nova;
  nova.splice(nova.indexOf(alvo), 1);
  nova.splice(nova.findLastIndex(t => t.emCurso) + 1, 0, alvo);
  return nova;
}

function validarIntervalo({ inicio, fim }) {
  exigir(inteiro(fim) > inteiro(inicio), 'Intervalo vazio ou invertido');
}
function juntar(intervalos) {
  const saida = [];
  for (const i of intervalos.slice().sort((a, b) => a.inicio - b.inicio)) {
    validarIntervalo(i);
    const ultimo = saida.at(-1);
    if (ultimo && i.inicio <= ultimo.fim) ultimo.fim = Math.max(ultimo.fim, i.fim);
    else saida.push({ inicio: i.inicio, fim: i.fim });
  }
  return saida;
}
function intersecao(a, b) {
  return Math.max(0, Math.min(a.fim, b.fim) - Math.max(a.inicio, b.inicio));
}
export function medirPermanencia({ inicio, fim, janelas = null, esperas = [], execucoes = null }) {
  inteiro(inicio);
  inteiro(fim, inicio);
  const medir = intervalos => somar(juntar(intervalos).map(i => intersecao(i, { inicio, fim })));
  return {
    corrida: fim - inicio,
    util: janelas === null ? null : medir(janelas),
    espera: medir(esperas),
    execucao: execucoes?.length ? medir(execucoes) : null,
  };
}

export function calcularCapacidade({ disponivel, ocupado = 0, preparo = 0, duracao = 0 }) {
  inteiro(disponivel);
  const carga = somar([ocupado, preparo, duracao]);
  return {
    carga,
    percentual: disponivel ? carga * 100 / disponivel : null,
    folga: Math.max(0, disponivel - carga),
    excesso: Math.max(0, carga - disponivel),
    cabe: carga <= disponivel,
  };
}

// Usar a mesma unidade em toda a chamada e a folga ainda disponível antes
// da mudança. A decisão final sobre o compromisso fica com PCP e Comercial.
export function avaliarPrazo({ previsto, reprogramado, folga = 0, calendarioValidado = false }) {
  const atraso = Math.max(0, inteiro(reprogramado) - inteiro(previsto));
  const risco = Math.max(0, atraso - inteiro(folga));
  const folgaRestante = Math.max(0, folga - atraso);
  return {
    atraso, risco, folgaRestante,
    exigeRevisao: calendarioValidado !== true || folgaRestante === 0,
  };
}

// "falta" informa a margem de deslocamento ainda necessária, além de
// qualquer sobreposição. "inicio" e "fim" pertencem à reserva já existente.
export function conflitosAgenda(proposta, reservas, deslocamento = 0) {
  validarIntervalo(proposta);
  inteiro(deslocamento);
  const meus = unicos(proposta.recursos);
  exigir(meus.size, 'Recurso ausente');
  const conflitos = [];
  for (const r of reservas) {
    validarIntervalo(r);
    const inicio = Math.max(proposta.inicio, r.inicio);
    const fim = Math.min(proposta.fim, r.fim);
    if (inicio - fim >= deslocamento) continue;
    for (const recurso of unicos(r.recursos)) if (meus.has(recurso)) {
      conflitos.push({
        recurso, inicio: r.inicio, fim: r.fim,
        sobreposicao: Math.max(0, fim - inicio),
        falta: Math.max(0, deslocamento - Math.max(0, inicio - fim)),
      });
    }
  }
  return conflitos;
}

// Exclui pausas de calendário. A operação pode atravessar um intervalo de turno,
// mas não é interrompida por outra reserva. Para lotes indivisíveis, usar
// tarefa.continua = true. Em calendário esgotado não inventa um turno adicional.
function encaixar(maisCedo, preparo, duracao, janelas, impedidos, continua) {
  const carga = somar([preparo, duracao]);
  let restante = carga, inicio, inicioExecucao;
  for (const janela of janelas) {
    const de = Math.max(maisCedo, janela.inicio);
    if (de >= janela.fim) continue;
    if (continua && janela.fim - de < carga) continue;
    const ate = de + Math.min(restante, janela.fim - de);
    const obstrucao = impedidos.find(i => i.inicio < ate && i.fim > de);
    if (obstrucao) return { tentarApos: obstrucao.fim };
    inicio ??= de;
    const preparoPendente = preparo - (carga - restante);
    if (preparoPendente >= 0 && de + preparoPendente < ate) inicioExecucao = de + preparoPendente;
    restante -= ate - de;
    if (!restante) return { inicio, inicioExecucao, fim: ate };
  }
  return null;
}

export function programarRecursos({ tarefas, inicio = 0, bloqueios = [], janelas = null }) {
  inteiro(inicio);
  const turnos = janelas === null ? [{ inicio, fim: Number.MAX_SAFE_INTEGER }] : juntar(janelas);
  const { fila, porId } = grafo(tarefas);
  const agenda = [], pendentes = [], ocupacao = new Map(), fins = new Map();
  function ocupar(recurso, intervalo) {
    const lista = ocupacao.get(validarId(recurso)) ?? [];
    lista.push(intervalo);
    ocupacao.set(recurso, lista);
  }
  for (const b of bloqueios) {
    validarIntervalo(b);
    ocupar(b.recurso, b);
  }
  let fim = inicio;
  for (const id of fila) {
    const t = porId.get(id);
    const { recursos = [], dependeDe = [], duracao, preparo = 0, inicioMinimo = 0 } = t;
    inteiro(duracao, 1);
    inteiro(preparo);
    unicos(recursos);
    let base = Math.max(inicio, inteiro(inicioMinimo));
    if ((t.impedimentos ?? []).length || dependeDe.some(p => !fins.has(p))) {
      pendentes.push(id);
      continue;
    }
    for (const pai of dependeDe) base = Math.max(base, fins.get(pai));
    const bloqueados = juntar(recursos.flatMap(r => ocupacao.get(r) ?? []));
    let alocacao;
    do {
      alocacao = encaixar(base, preparo, duracao, turnos, bloqueados, t.continua === true);
      if (alocacao?.tentarApos !== undefined) base = alocacao.tentarApos;
    } while (alocacao?.tentarApos !== undefined);
    if (!alocacao) {
      pendentes.push(id);
      continue;
    }
    for (const r of recursos) ocupar(r, alocacao);
    fins.set(id, alocacao.fim);
    fim = Math.max(fim, alocacao.fim);
    agenda.push({ id, ...alocacao, recursos: recursos.slice() });
  }
  return { agenda, fim, pendentes };
}

export function avaliarMaquina({ material, largura, perfil, revisao }, maquina) {
  validarId(material);
  validarId(perfil);
  validarId(revisao);
  inteiro(largura, 1);
  const motivos = [];
  if (!Array.isArray(maquina.materiais) || !maquina.materiais.includes(material)) motivos.push('material');
  if (!(Number.isSafeInteger(maquina.largura) && maquina.largura >= largura)) motivos.push('largura');
  if (!Array.isArray(maquina.perfis) || !maquina.perfis.includes(perfil)) motivos.push('perfil');
  if (revisao !== maquina.revisao) motivos.push('revisao');
  for (const campo of ['disponivel', 'liberada', 'amostraAprovada', 'operadorHabilitado', 'operadorDisponivel']) {
    if (maquina[campo] !== true) motivos.push(campo);
  }
  if (maquina.emManutencao !== false) motivos.push('manutencao');
  return { apta: motivos.length === 0, motivos };
}

export function avaliarCura({ aplicacao, duracao, agora, fichaVigente, condicaoConfirmada }) {
  const minimo = somar([aplicacao, duracao]);
  const restante = Math.max(0, minimo - inteiro(agora));
  return { minimo, restante, liberada: !restante && fichaVigente === true && condicaoConfirmada === true };
}

// Uma única empresa, material, especificação e unidade por cálculo. É a
// quantidade física aceita que entra em estoque, não a previsão do fornecedor.
export function calcularCompra({
  demanda, estoque, reservadoOutros = 0, reservadoProprio = 0, emPedido = 0, lote = 1,
}) {
  inteiro(demanda);
  inteiro(estoque);
  inteiro(emPedido);
  inteiro(lote, 1);
  exigir(reservadoProprio <= demanda, 'Reserva própria maior que a demanda');
  const livre = estoque - somar([reservadoOutros, reservadoProprio]);
  exigir(livre >= 0, 'Reservas acima do estoque. Conferir o saldo.');
  const reservar = Math.min(demanda - reservadoProprio, livre);
  const reservado = reservadoProprio + reservar;
  const falta = demanda - reservado;
  return {
    livre, reservar, reservado, livreApos: livre - reservar,
    falta, comprar: Math.max(0, falta - emPedido),
    lotesCompletos: Math.floor(reservado / lote), saldoReservado: reservado % lote,
  };
}

// A ordem recebida já foi priorizada pelo PCP. "pendente" é o saldo da
// solicitação original antes deste recebimento. Nenhum excedente é liberado.
export function ratearRecebimento({ recebidas, recusadas = 0, linhas, material, unidade }) {
  indice(linhas);
  // Se o recorte trouxer referências de material, exigir ambas em todas
  // as linhas. Sem elas, o chamador fornece um único item já identificado.
  if (material !== undefined || unidade !== undefined ||
      linhas.some(l => l.material !== undefined || l.unidade !== undefined)) {
    const referencia = chave(material, unidade);
    for (const l of linhas) {
      exigir(chave(l.material, l.unidade) === referencia, 'Material ou unidade incompatível');
    }
  }
  let saldo = inteiro(recebidas) - inteiro(recusadas);
  exigir(saldo >= 0, 'Recusa acima da quantidade recebida');
  const distribuicao = linhas.map(({ id, pendente }) => {
    const quantidade = Math.min(inteiro(pendente), saldo);
    saldo -= quantidade;
    return { id, quantidade, pendente: pendente - quantidade };
  });
  return { distribuicao, excedente: saldo };
}

export function calcularKits({ demanda, componentes }) {
  inteiro(demanda);
  exigir(indice(componentes).size > 0, 'Composição incompleta');
  let completos = demanda;
  for (const c of componentes) {
    completos = Math.min(completos, Math.floor(inteiro(c.disponivel) / inteiro(c.porKit, 1)));
  }
  const saldos = componentes.map(({ id, disponivel, porKit }) => ({
    id, sobra: disponivel - completos * porKit,
    falta: Math.max(0, inteiro(demanda * porKit) - disponivel),
  }));
  return { completos, saldos };
}

// Avanço parcial por sublote identificado e completo, nunca por soma de
// sobras de lotes diferentes. A autorização é específica desta passagem.
export function conferirLotes(lotes, parcialAutorizada = false) {
  exigir(indice(lotes).size > 0, 'Nenhum lote informado');
  for (const l of lotes) {
    exigir(somar([l.aceitas, l.refazer ?? 0]) <= inteiro(l.quantidade, 1), 'Excesso no lote');
  }
  const total = somar(lotes.map(l => l.quantidade));
  const aceitas = somar(lotes.map(l => l.aceitas));
  const refazer = somar(lotes.map(l => l.refazer ?? 0));
  const completos = lotes.filter(l => l.aceitas === l.quantidade);
  const liberados = parcialAutorizada === true || total === aceitas ? completos : [];
  const liberadas = somar(liberados.map(l => l.quantidade));
  return {
    total, aceitas, refazer, liberadas, retidas: aceitas - liberadas,
    aguardando: total - aceitas - refazer, lotesLiberados: liberados.map(l => l.id),
  };
}

export function separarPecas({ previstas, aceitas, duvidosas = [], revisao, revisaoAtual }) {
  const ids = unicos(previstas);
  exigir(ids.size, 'Lote vazio');
  const feitas = unicos([...aceitas, ...duvidosas]);
  for (const id of feitas) exigir(ids.has(id), 'Peça fora do lote');
  const pendentes = previstas.filter(id => !feitas.has(id));
  const vigente = validarId(revisao) === validarId(revisaoAtual);
  return {
    aceitas: vigente ? aceitas.slice() : [],
    segregar: vigente ? duvidosas.slice() : [...feitas],
    produzir: vigente ? pendentes : [],
    suspensas: vigente ? [] : pendentes,
  };
}

// Cada código identifica uma posição, não um nome de pessoa.
export function conferirEtiquetas(aprovadas, impressas) {
  const esperado = indice(aprovadas);
  exigir(esperado.size > 0, 'Lista de personalização vazia');
  const vistos = new Set(), repetidos = new Set(), divergentes = new Set();
  for (const { id, texto } of impressas) {
    validarId(id);
    if (vistos.has(id)) repetidos.add(id);
    vistos.add(id);
    if (!esperado.has(id) || typeof texto !== 'string' || !texto.trim()
      || esperado.get(id).texto !== texto) divergentes.add(id);
  }
  const ausentes = [...esperado.keys()].filter(id => !vistos.has(id));
  return {
    distintos: vistos.size, repetidos: [...repetidos], divergentes: [...divergentes], ausentes,
    confere: !repetidos.size && !divergentes.size && !ausentes.length,
  };
}

// Uma equivalência é vinculada à peça desta junção. Não vale para a O.S. inteira.
export function conferirJuncao({ destino, componentes, obrigatorios, equivalencias = [] }) {
  const origem = p => chave(p.empresa, p.ordem, p.item, p.posicao);
  const alvo = origem(destino);
  validarId(destino.revisao);
  const exigidos = unicos(obrigatorios);
  exigir(exigidos.size > 0, 'Junção sem componentes previstos');
  indice(componentes);
  const recusados = [], confirmados = new Set();
  for (const c of componentes) {
    const revisao = validarId(c.revisao);
    const mesmaVersao = revisao === destino.revisao || equivalencias.some(e =>
      e.aprovada === true && e.peca === c.id && e.de === revisao && e.para === destino.revisao
      && origem(e) === alvo);
    if (origem(c) !== alvo || !mesmaVersao || !exigidos.has(c.tipo)
      || confirmados.has(c.tipo) || c.aprovada !== true) recusados.push(c.id);
    else confirmados.add(c.tipo);
  }
  const faltam = [...exigidos].filter(tipo => !confirmados.has(tipo));
  return { recusados, faltam, liberada: !recusados.length && !faltam.length };
}

export function conferirVolumes(previstos, localizados) {
  const alvo = unicos(previstos);
  exigir(alvo.size > 0, 'Remessa sem volumes');
  indice(localizados);
  const conferidos = new Set(localizados.filter(v => alvo.has(v.id) && v.conferido === true).map(v => v.id));
  const faltam = previstos.filter(id => !conferidos.has(id));
  const estranhos = localizados.filter(v => !alvo.has(v.id)).map(v => v.id);
  return { faltam, estranhos, liberar: !faltam.length && !estranhos.length };
}

export function avaliarDestino(destino, internaSemVeiculo = false) {
  exigir(['retirada', 'entrega', 'instalacao'].includes(destino), 'Destino não definido');
  exigir(!internaSemVeiculo || destino === 'instalacao', 'Dispensa de carro inválida');
  return {
    precisaVisita: destino === 'instalacao',
    precisaVeiculo: destino !== 'retirada' && internaSemVeiculo !== true,
  };
}

export function avaliarSaida({
  pessoas, minimo, veiculo, internaSemVeiculo = false, confirmacaoDoDia,
  janela, acesso, seguranca, material, pranchas,
}) {
  inteiro(minimo, 1);
  indice(pessoas);
  const aptas = pessoas.filter(p => p.presente === true && p.habilitada === true
    && p.disponivel === true && p.autorizada === true);
  const faltam = Math.max(0, minimo - aptas.length);
  const motivos = [];
  if (faltam) motivos.push('equipe');
  if (internaSemVeiculo !== true) {
    if (!veiculo || !idValido(veiculo.id) || veiculo.emManutencao !== false
      || !['disponivel', 'cargaCompativel', 'vistoriado', 'condutorApto'].every(k => veiculo[k] === true)) {
      motivos.push('veiculo');
    }
  }
  for (const [campo, valor] of Object.entries({
    confirmacaoDoDia, janela, acesso, seguranca, material, pranchas,
  })) if (valor !== true) motivos.push(campo);
  return { aptas: aptas.map(p => p.id), faltam, motivos, liberada: motivos.length === 0 };
}

// Mesmo carro em duas saídas gera duas viagens. Várias O.S. na mesma saída
// não duplicam o retorno. Os registros são do mesmo recorte de empresa.
export function resumirViagens(registros) {
  const viagens = new Set(), inspecoes = new Map(), ordens = new Set(), assistencias = new Set();
  for (const r of registros) {
    const id = chave(r.viagem, r.veiculo, r.equipe);
    const ordem = chave(r.empresa, r.ordem);
    ordens.add(ordem);
    if (r.assistencia === true) assistencias.add(ordem);
    viagens.add(r.viagem);
    const anterior = inspecoes.get(id);
    const estado = r.retorno === true ? 'conferido' : r.pernoite === true ? 'pernoite' : 'pendente';
    inspecoes.set(id, anterior && anterior !== estado ? 'conflito' : estado);
  }
  const estados = [...inspecoes.values()];
  return {
    viagens: viagens.size, inspecoes: inspecoes.size,
    ordens: ordens.size, assistencias: assistencias.size,
    retornos: estados.filter(e => e === 'conferido').length,
    pernoites: estados.filter(e => e === 'pernoite').length,
    pendentes: estados.filter(e => e === 'pendente' || e === 'conflito').length,
  };
}

// Consolidar uma frente identificada por chamada. Cada relato já vinculado à
// visita discrimina posições executadas, conferidas e aceitas no canal válido.
// Execução sem vínculo de equipe preserva a produção e impede o rateio.
export function apurarVisitas({ previstas, visitas, pendencias = [] }) {
  const alvo = unicos(previstas);
  exigir(alvo.size > 0, 'Nenhuma posição prevista');
  indice(visitas);
  const equipes = new Map(), conferidas = new Set(), aceitas = new Set();
  const semVinculo = new Set(), semProva = [], semRetorno = [];
  let referencias = 0;
  for (const v of visitas) {
    const exec = unicos(v.executadas ?? []);
    const conf = unicos(v.conferidas ?? []);
    const ace = unicos(v.aceitas ?? []);
    for (const pos of exec) {
      exigir(alvo.has(pos), 'Posição fora do escopo da visita');
      const nomes = equipes.get(pos) ?? new Set();
      if (idValido(v.equipe)) nomes.add(v.equipe);
      else semVinculo.add(pos);
      equipes.set(pos, nomes);
    }
    referencias += exec.size;
    for (const pos of conf) exigir(exec.has(pos), 'Conferência sem execução identificada');
    for (const pos of ace) exigir(conf.has(pos), 'Aceite sem conferência');
    if (v.provas !== true) semProva.push(v.id);
    else {
      for (const pos of conf) conferidas.add(pos);
      for (const pos of ace) aceitas.add(pos);
    }
    if (v.retorno !== true && v.dispensaRetorno !== true) semRetorno.push(v.id);
  }
  const atribuicao = new Map(), emAnalise = [];
  for (const [pos, nomes] of equipes) {
    if (nomes.size !== 1 || semVinculo.has(pos) || !conferidas.has(pos)) emAnalise.push(pos);
    else {
      const [equipe] = nomes;
      atribuicao.set(equipe, (atribuicao.get(equipe) ?? 0) + 1);
    }
  }
  return {
    referencias, executadas: equipes.size, repetidas: referencias - equipes.size,
    conferidas: conferidas.size, aceitas: aceitas.size,
    saldo: previstas.filter(p => !conferidas.has(p)),
    semAceite: previstas.filter(p => !aceitas.has(p)),
    porEquipe: Array.from(atribuicao, ([equipe, quantidade]) => ({ equipe, quantidade })),
    emAnalise, semProva, semRetorno,
    encerravel: aceitas.size === alvo.size && !pendencias.length && !semRetorno.length && !semProva.length,
  };
}

// Nova passagem preserva o histórico anterior. Exigir teste de todo o
// conjunto evita reaproveitar a conferência antiga de uma peça refeita.
export function avaliarInspecao({ previstas, inspecoes, passagem, origem }) {
  const ids = unicos(previstas);
  exigir(ids.size > 0, 'Conjunto vazio');
  validarId(passagem);
  const atuais = indice(inspecoes.filter(i => i.passagem === passagem));
  for (const id of atuais.keys()) exigir(ids.has(id), 'Inspeção de peça alheia ao conjunto');
  const reprovadas = previstas.filter(id => atuais.get(id)?.aprovada === false);
  const semTeste = previstas.filter(id => typeof atuais.get(id)?.aprovada !== 'boolean');
  const aprovadas = ids.size - reprovadas.length - semTeste.length;
  // Apenas indica a regra de apuração. Classificação autorizada vem de fora.
  const alcance = origem === 'instalacao' ? 'ordem'
    : ['arte', 'medicao', 'producao'].includes(origem) ? 'sem-efeito-na-instalacao' : 'pendente';
  return { reprovadas, semTeste, aprovadas, aptaParaAceite: aprovadas === ids.size, alcance };
}

// Número visível e nome nunca são chaves para vincular fichas avulsas.
export function identificarOrdens(registros) {
  const unicas = new Map(), repetidas = [], pendentes = [];
  for (const registro of registros) {
    const { empresa, origem, idOrigem } = registro;
    if (![empresa, origem, idOrigem].every(idValido)) {
      pendentes.push(registro);
      continue;
    }
    const id = chave(empresa, origem, idOrigem);
    if (!unicas.has(id)) unicas.set(id, registro);
    else repetidas.push(registro);
  }
  return { ordens: [...unicas.values()], repetidas, pendentes };
}

export function consolidarFaltas(avisos) {
  const faltas = new Map(), conflitos = new Set();
  for (const a of avisos) {
    const id = chave(a.empresa, a.ordem, a.ocorrencia, a.peca, a.material, a.unidade);
    inteiro(a.quantidade, 1);
    if (!faltas.has(id)) faltas.set(id, a);
    else if (faltas.get(id).quantidade !== a.quantidade) conflitos.add(id);
  }
  return {
    solicitacoes: [...faltas].filter(([id]) => !conflitos.has(id)).map(([, aviso]) => aviso),
    conflitos: [...conflitos].map(id => faltas.get(id)),
  };
}

// Um único lote, etapa e passagem. O servidor deve revalidar sessão e saldo
// e aplicar esta decisão em operação atômica. Sem isso, concorrência entre
// terminais não está resolvida. Provas são IDs de evidências já recebidas.
function identidadeEtapa(e) {
  return chave(e.empresa, e.ordem, e.item, e.lote, e.etapa, e.passagem);
}
export function consolidarAcoes({ alvo, eventos, obrigatorias = [], provas = [] }) {
  const id = identidadeEtapa(alvo);
  validarId(alvo.revisao);
  const acoes = new Set(), recebidas = new Set(), descartados = [];
  const quantidades = new Set();
  if (alvo.quantidade !== undefined) quantidades.add(inteiro(alvo.quantidade, 1));
  for (const e of eventos) {
    if (identidadeEtapa(e) !== id || e.revisao !== alvo.revisao) {
      descartados.push(e);
      continue;
    }
    exigir(['finalizado', 'retrabalho'].includes(e.acao), 'Ação inválida');
    if (e.confirmado === true) {
      acoes.add(e.acao);
      if (e.quantidade !== undefined) quantidades.add(inteiro(e.quantidade, 1));
      else if (alvo.quantidade !== undefined) quantidades.add(null);
    }
  }
  for (const p of provas) {
    if (identidadeEtapa(p) === id && p.revisao === alvo.revisao && p.recebida === true) {
      recebidas.add(validarId(p.id));
    }
  }
  const faltam = [...unicos(obrigatorias)].filter(p => !recebidas.has(p));
  let estado = 'aguardando-envio';
  if (acoes.size > 1 || quantidades.size > 1) estado = 'conflito';
  else if (acoes.has('retrabalho')) estado = 'retrabalho';
  else if (acoes.has('finalizado')) estado = faltam.length ? 'faltam-provas' : 'confirmado';
  else if (descartados.length === eventos.length && eventos.length) estado = 'fora-do-escopo';
  return {
    estado, tipos: [...acoes].sort(), faltam, descartados,
    conclusoes: estado === 'confirmado' ? 1 : 0,
    bloquearDerivados: estado === 'conflito' || estado === 'retrabalho',
  };
}

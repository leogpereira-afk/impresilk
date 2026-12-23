# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T21:42:51.727Z
ramo: codex/pcp-master-planejamento-v208
tarefa: Auditar escolha da máquina no cartão e separar planejamento de execução
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T22:00:41.304Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v207 cdc84f9, pcp-sync 181 e pcp-mubisys 154. Reserva 6654202 com Deploy 51445085773 verde. Sem publicação da v208.
ramos: Local codex/pcp-auditoria-maquina-cartao 5224b8f, dois commits à frente de 6654202 e nenhum atrás na conferência. Inclui a revisão local anterior 9b1f246 como 5dcf5df. Não aplicar duas vezes.
feito: v208 local testada. Planejamento por etapa e fila da máquina no cartão, recorte, tipo de letra, cor e tipo de tinta, produtos, saída e equipe prevista. Ver docs/planos/2026-12-23-planejamento-produtos.md no ramo local.
pela_metade: Aguardando autorização para as projeções de leitura 20261223221500 e 20261223223000, pcp-sync e tela. Revalidar versão e servidor antes da tela. A consulta de candidatas segue limitada a um item.
decisoes: D-032 registrada no ramo local. Planejar equipamento e tinta não autoriza execução. D-027, D-028, D-030 e D-031 mantidas.
perguntas_ao_dono: Pode publicar a revisão v208 de consulta, servidor e tela preservando o piloto de execução atual?
nao_fazer: Não ampliar acessos, habilitar equipamentos ou operadores, incluir O.S. automaticamente, tocar no Mubi nem gravar dados de ensaio no ambiente real.
testes: Verificar 2528, build, dist 30, Kaizen 341, git diff --check e vez conferir verdes. Chromium 390 e 1366 px e PostgreSQL local com dados sintéticos.
dados: Somente consultas de leitura no ambiente real. Nenhuma mudança em ordens, equipamentos ou pessoas. Capturas e testes sintéticos fora da produção.
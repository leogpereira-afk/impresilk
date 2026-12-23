# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T18:33:45.061Z
ramo: codex/cadastro-impressao-recorte-v205
tarefa: Abrir o quadro de gestão e organizar todos os setores da empresa
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T18:53:11.366Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v206 em 6df5dccd com Pages verde. Sem alteração nas funções do servidor.
ramos: codex/quadro-setores-v206 em main, sem ramo pendente desta publicação.
feito: Mapa de consulta para gestão e PCP com 17 setores do organograma e 20 filas de apoio. Ver docs/2026-12-23-setores-empresa.md.
pela_metade: Nenhuma pendência do mapa. A escolha da primeira ordem e as liberações do piloto continuam separadas.
decisoes: D-029 autoriza somente a visualização de todos os setores. D-027 e D-028 mantêm o escopo operacional de Impressão e Acabamento.
perguntas_ao_dono: Nenhuma para a consulta. A primeira ordem do piloto depende da escolha do dono.
nao_fazer: Não expandir o piloto, iniciar O.S., liberar pessoas ou máquinas, nem alterar alçadas ou postos com base nesta decisão.
testes: Verificar com 2402 testes, pacote com 30 e Kaizen com 341, cenários sintéticos em 320, 375, 1280 e 1366 px, conferência de integridade dos arquivos publicados.
dados: Somente consulta. Nenhuma alteração de dados, migração, edição de ordem ou publicação de servidor.
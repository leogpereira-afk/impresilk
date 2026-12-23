# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2026-12-23T17:55:41.448Z
ramo: codex/piloto-impressao-acabamento-v204
tarefa: Vincular ao piloto os quatro equipamentos adicionais do Patrimônio
sessao: codex:82706411 (pcp-dev)
versao_reservada: v205
arquivos_em_uso: supabase/functions/pcp-sync/fluxo-api.mjs supabase/functions/pcp-sync/fluxo.mjs fluxo-pcp.js tests/fluxo-piloto.test.cjs docs config.js sw.js *.html
passou_por: codex
passou_em: 2026-12-23T16:54:57.957Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: -
ramos: -
feito: -
pela_metade: -
decisoes: -
perguntas_ao_dono: -
nao_fazer: -
testes: -
dados: -
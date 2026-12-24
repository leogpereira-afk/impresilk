# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: codex
desde: 2026-12-24T01:49:39.004Z
ramo: codex/pcp-silk-entrega
tarefa: Implementar localmente Configurações de setores, processos, máquinas e cards
sessao: codex:82706411 (pcp-dev)
versao_reservada: v209
arquivos_em_uso: fluxo-pcp.js fluxo-pcp.css fluxo-visitas.js supabase/functions/pcp-sync/fluxo.mjs supabase/functions/pcp-sync/fluxo-api.mjs supabase/functions/pcp-sync/estrutura.mjs tests/fluxo-*.test.cjs docs/planos/2026-12-24-configuracoes.md docs/DECISOES.md config.js index.html equipe.html posto.html ranking.html sw.js
passou_por: codex
passou_em: 2026-12-23T22:23:50.362Z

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
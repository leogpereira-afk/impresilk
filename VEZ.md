# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T13:50:34.152Z
ramo: codex/pontus-216
tarefa: PCP v216, conferência das baixas e proteção dos créditos de instalação no Pontus
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T14:01:05.014Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v216 em 274053cc9. Deploy do Pages 51957737286 verde. pcp-sync 189 e pcp-mubisys 157 ativos. Código de ambas as funções e recursos públicos conferidos com o commit publicado.
ramos: codex/pontus-216 integrado à main, sem diferença de código. A cópia de trabalho anterior do Pontus foi preservada. A publicação já contém a correção cumulativa.
feito: D-045 em 274053cc9. Consulta individual da baixa automática, tratamento de modalidade, divergências e origem de retorno, proteção no lote e na conferência. Registro em docs/planos/2026-12-26-pontus-216.md.
pela_metade: Nenhuma etapa técnica pendente da publicação. A revisão das ordens históricas permanece com a gestão.
decisoes: D-045. O dono autorizou a publicação da correção, sem crédito automático por agenda.
perguntas_ao_dono: Nenhuma para esta publicação.
nao_fazer: Não inferir execução a partir da agenda, baixa ou equipe de outra ordem. Não reabrir fechamento, dar crédito ou penalizar por indício de retorno. Não publicar os anexos de auditoria no repositório.
testes: npm run verificar com 3039 aprovados, npm run build e npm run test:dist com 30 aprovados. Sem falhas ou pulados. Conferência da vez, da árvore, dos arquivos em produção e do Pages.
dados: Nenhuma migração. Nenhuma gravação operacional pelo agente. A publicação não executou acerto de baixas nem alterou cadastros ou pontuação.
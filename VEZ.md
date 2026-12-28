# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-28T18:45:59.040Z
ramo: codex/pcp-toque-v218
tarefa: Melhorar atalhos dos cartoes e uso em celular e tablet, testes em ramo sem publicar codigo
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-28T18:57:04.427Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main c457a2b94b com v217. Deploy verde e arquivos de produção conferidos com o código. Funções ativas conferidas no Supabase, pcp-sync 196 e pcp-mubisys 164.
ramos: codex/pcp-toque-v218 em 880066b2a2, 1 à frente e 0 atrás de c457a2b94b antes da devolução da vez. Dono decide publicação. Outros ramos sem mudança, ver docs/RAMOS.md e passagens anteriores.
feito: v218 em ramo. Atalhos para cartões e filas, alvos de toque, mapa e ranking. Ver docs/2026-12-28-toque-v218.md.
pela_metade: Publicação da tela aguarda autorização. Falta conferir em aparelhos físicos. Não houve teste de gravação em produção pelo posto.
decisoes: Nenhuma nova decisão de processo ou permissão nesta vez.
perguntas_ao_dono: Autoriza publicar a v218 de tela? Sem mudança de servidor ou dados.
nao_fazer: Preservar permissões de cada perfil e pré-requisitos de liberação dos postos. Não incluir dados de demonstração no site. Atualizar o ramo sobre a main e verificar a numeração antes de publicar.
testes: npm run verificar 3044 de 3044, npm run build 68 arquivos, npm run test:dist 30 de 30. Simulações locais do quadro com Chromium em 12 larguras e WebKit em 6. Posto em 8 larguras no Chromium. Sem aparelhos físicos.
dados: Nenhuma migração ou escrita de dados reais. Consultas de saúde em leitura e testes com massa fictícia.
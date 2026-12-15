# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-15T16:22:07.118Z
ramo: codex/pcp-publicacao-1512
tarefa: Publicar PCP v202 com retenção de edições e anexos por perfil, e proteger atualização das filas antigas
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-15T16:35:15.901Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 5dd906b1a8d865028c3dcf596bbff201858df5ac, v202, Deploy 49590583178 verde. Pages conferido por conteúdo em 64 URLs. pcp-sync 176 e pcp-mubisys 153 ACTIVE via list_edge_functions. Sem alteração do servidor nesta revisão.
ramos: codex/pcp-retomada-1512 0 à frente, 0 atrás (integrado). codex/pcp-empacotamento-1512 1 à frente, 3 atrás (PR #11 separada para o dono no GitHub). Demais ramos sem alteração, ver docs/RAMOS.md.
feito: 5dd906b preserva a fila de edição, foto e autoria do perfil na retomada. Impede substituir a edição da fila antiga e impede ativar o cache com configuração ou página de outra versão. Ver docs/2026-12-15-pcp-retomada-v202.md.
pela_metade: A PR #11 de empacotamento continua fora desta mudança. Até a integração no GitHub o Pages copia os originais. Testes com dados fictícios, sem simular autenticação real.
decisoes: nenhum
perguntas_ao_dono: A PR #11 só pode ser integrada pelo dono no GitHub. Rever o Deploy e a integridade dos recursos caso seja integrada.
nao_fazer: Não atribuir a outro perfil a edição da v201. Sincronizar no perfil original e atualizar a lista antes de editar. Não apagar dados do site nem trocar a conta durante a espera.
testes: PCP_TEST_CONCURRENCY=2 npm run verificar, 2272 passaram, 0 falhas. Build, 30 testes do pacote, versão em 103 locais. Chrome isolado com arquivos originais, atualização interrompida, fila e foto, edição no mesmo instante da troca e segunda aba.
dados: nenhum. Sem migrações, alterações de permissões ou operações em registros reais.
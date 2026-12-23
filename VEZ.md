# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T19:10:47.761Z
ramo: codex/consulta-equipe-v207
tarefa: Preparar consulta dos setores para toda a equipe sem ampliar operação
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T21:25:58.862Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v207 cdc84f9, Deploy 51437632343 verde. Conferidas a tela publicada, pcp-sync 181 (18 arquivos idênticos ao commit) e pcp-mubisys 154 ativa.
ramos: codex/consulta-equipe-v207 no GitHub incorporado, 0 à frente e 0 atrás antes desta passagem. codex/pcp-master-planejamento-v208 permanece local com 1 commit sobre cdc84f9. Não publicar sem nova autorização.
feito: v207 publicada com caminhos por item, frentes paralelas, Serralheria, máquinas e arraste. Revisão local 9b1f246 reúne planejamento, auditoria de produto, sugestão de saída e equipe prevista.
pela_metade: Na revisão local, consulta pcp_fluxo_candidatas, fluxo-api.mjs, fluxo.mjs e tela precisam subir em conjunto após aprovação. Execução fora dos dois postos, carteira ampliada e integração de custos seguem pendentes.
decisoes: Mantidas D-027 a D-030. Nenhuma autorização nova para dar baixa ou vincular pessoas em O.S. real.
perguntas_ao_dono: Autorizar separadamente migração de leitura, servidor e tela da revisão de planejamento após verificar os testes e a próxima versão disponível.
nao_fazer: Não assumir instalação para todo adesivo. Data sozinha não comprova saída, equipe prevista não habilita execução e agenda não é baixa. Preservar ID exato do RH. Verificar a próxima reserva.
testes: v207 com 2452 verificações e v208 local com 2514, ambas aprovadas. Distribuição 30 e Kaizen 341 aprovados. Verificação de tela a 360 e 1366 px.
dados: Nenhuma migração aplicada e nenhum dado operacional alterado. Auditoria apenas de leitura. Implantação da v207 e registro de sessão.
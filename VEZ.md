# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T18:20:10.181Z
ramo: HEAD
tarefa: v221 Desbloqueio individual com revalidação da origem, grupos e sincronização, sem movimentar ordens reais
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T18:38:13.129Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main ad602a9, v221. GitHub Pages 52587267139 verde. Servidor pcp-sync v199 ACTIVE conferido com os 30 arquivos do commit e verificado sem sessão. pcp-mubisys v164 inalterado.
ramos: Em relação a ad602a9, prefixo codex/, à frente/atrás. pcp-desbloqueio-v221 0/0 integrado. Não juntar novamente pcp-extremo-v220 1/6. Dono decide sobre pcp-empacotamento-1512 1/71, pcp-pontus-resolver-situacao 1/21, pcp-toque-v218 1/12, pontualidade-abc-20261014 1/203 e reserva-pontus-20261208 2/81.
feito: Bloqueadas com detalhe individual, consulta ao Mubi sem gravação, grupos pelo item principal, correção de vínculos compatíveis e desbloqueio para planejamento com justificativa, autoria e revalidação. Ver docs/2026-12-29-desbloqueio-v221.md.
pela_metade: Nenhum desbloqueio operacional executado. A primeira confirmação de uma O.S. real cabe ao responsável. As fichas com conflito, excluídas ou encerradas continuam protegidas.
decisoes: D-047, ampliação da D-041.
perguntas_ao_dono: nenhuma
nao_fazer: Não importar em massa para conferir. Não inferir que um agrupamento é uma duplicação nem que uma O.S. destravada esteja liberada para execução. Não repetir a publicação do ramo.
testes: npm run verificar 3292, npm run test:dist 30, todos passaram. Build v221 de 70 arquivos. Chrome isolado 320 a 1366 px, comparação, teclado e confirmação com dados fictícios. Conferência em leitura da carteira, função e artefatos publicados.
dados: Nenhuma migração, gravação ou intervenção em ordens, equipes, pontuação, comissão ou carteira. Publicação de código limitada a pcp-sync e à aplicação. O importador normal seguiu operando.
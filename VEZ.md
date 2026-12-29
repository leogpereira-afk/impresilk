# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T17:03:42.259Z
ramo: codex/pcp-extremo-v220
tarefa: Publicação autorizada da v220 com cabeçalho, atalhos, validação de desempenho e do servidor sem movimentar ordens
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T17:20:26.331Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main b5fe6f05, v220. Pages 52572775241 verde, 70 arquivos e raiz idênticos à origem. Supabase pcp-sync v198 ativo e comparado nos 28 arquivos com a main. pcp-mubisys v164 ativo, sem alteração. Verificados get_edge_function, list_edge_functions e resposta HTTP.
ramos: Em relação a b5fe6f05, todos codex/ e contagens à frente/atrás. pcp-v220-publicacao 0/0 já integrado, pcp-extremo-v220 1/3 incorporado com ajustes em b5fe6f05, não juntar de novo. Dono decide sobre os anteriores sem mudança nesta vez, pcp-empacotamento-1512 1/68, pcp-pontus-resolver-situacao 1/18, pcp-toque-v218 1/9, pontualidade-abc-20261014 1/200 e reserva-pontus-20261208 2/78.
feito: v220 autorizada e publicada em ordem servidor e tela. Cabeçalho sem marca dupla, atalhos por permissão, filtros e filas longas, operação offline, JPG e reinspeção. Ver docs/2026-12-29-extremo-v220.md.
pela_metade: Publicador compartilhado do Painel recusou a credencial de gestão com 401. Esta publicação usou diretamente o Supabase. Confirmar renovação com simulação de functions-sistemas.yml. Medir em equipamento real, percentil 95 WebKit 156 ms no laboratório. O Pages continua servindo os arquivos originais.
decisoes: nenhuma nova
perguntas_ao_dono: se persistir o 401, renovar a credencial do publicador do Painel por canal seguro. Nenhum segredo no chat.
nao_fazer: Não rodar a importação para corrigir erro de credencial do publicador. O fluxo do Mubi tem outra autenticação. Não repetir ordens reais nem juntar novamente a prévia 602a3d7.
testes: npm run verificar 3265, npm run test:dist 30, todos passaram sem pulos. Build v220, 119 referências. Chromium e WebKit com 80 telas, 216 verificações de acesso e limites, 60 trocas rápidas. Migração em laboratório e 40 verificações no formato do Pages. Sem falha funcional observada.
dados: nenhuma migração e nenhuma gravação em O.S., carteira, equipes, pontuação ou comissão. Leitura de totais, versões e logs. Somente publicação do código.
# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-16T01:46:23.202Z
ramo: main
tarefa: Publicar PCP v203 com conferência da fila de Entregas, cobertura e rateio de Performance e ajustes de exibição
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-16T01:56:01.527Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main ab32a3f74cdaf7085f95052d7862dea687e226d8, v203, Deploy 49696598869 verde. GitHub Pages conferido por conteúdo em 64 URLs, incluindo sw.js e as três páginas de entrada. Sem mudança no servidor.
ramos: codex/pcp-entregas-performance-v203 local com árvore idêntica à publicada. A PR #11 de empacotamento permanece separada para o dono. Demais ramos sem alteração, ver docs/RAMOS.md.
feito: ab32a3f detalha fila antiga, datas e valores em Entregas, cobertura, rateio e perdas em Performance e ajusta as telas estreitas. Ver docs/2026-12-16-pcp-entregas-performance-v203.md.
pela_metade: Nenhuma alteração de código em aberto nesta entrega. Simulação em Chromium com dados fictícios. Não houve teste no aparelho real do usuário.
decisoes: Nenhuma regra de comissão, ranking ou fechamento mudou.
perguntas_ao_dono: A PR #11 continua reservada ao dono no GitHub. Revalidar o Pages se houver integração posterior.
nao_fazer: Preservar as edições locais. Não apagar dados do site. Não recalcular fechamentos nem escolher preço automaticamente em caso de origens divergentes.
testes: PCP_TEST_CONCURRENCY=2 npm run verificar, 2294 passaram sem falhas nem pulos. Build, 30 testes da distribuição e 341 do Kaizen passaram. Versão em 103 locais. Simulações com dados fictícios em 1404 combinações de período e filtro e 1390 de tela e largura.
dados: Nenhum dado real alterado. Sem migrações, publicação de funções ou mudança de permissões do sistema.
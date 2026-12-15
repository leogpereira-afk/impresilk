# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-15T10:19:30.170Z
ramo: codex/pcp-publicacao-1512
tarefa: Publicar a melhoria de velocidade do PCP v201 e preparar integração do empacotamento para aprovação do dono
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-15T12:18:59.714Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main ab840b75cd40c50058ba78d96b60c9110e7481b0, v201, Deploy 49537285815 verde. Pages conferido por conteúdo em 64 URLs. pcp-sync 176 e pcp-mubisys 153 ACTIVE via list_edge_functions. No envio de pcp-sync v176, 13 arquivos conferidos com ab840b7 via get_edge_function.
ramos: codex/pcp-publicacao-1512 0 à frente, 0 atrás (integrado). codex/pcp-empacotamento-1512 1 à frente, 0 atrás (PR #11 para o dono no GitHub). Demais ramos sem alteração, ver docs/RAMOS.md.
feito: ab840b7, histórico com índice por página e sincronização sem contagem exata quando dispensável. A v201 tem o empacotador e a PR #11 propõe a ativação no Pages. Ver docs/2026-12-15-pcp-carregamento.md e PR #11.
pela_metade: Aguardar integração da PR #11 em .github/workflows/deploy.yml. Até lá o Pages ainda copia originais e a instalação offline baixa o conjunto inteiro.
decisoes: nenhum
perguntas_ao_dono: Integrar PR #11 pelo GitHub com Create a merge commit. Conferir o Deploy, a integridade no sw.js e os arquivos compactados no Pages.
nao_fazer: Não publicar o workflow por push de agente na main. Não remover a validação dos recursos nem dispensar contagem no botão Verificar e em clientes antigos.
testes: npm run verificar 2240 passaram, 0 falharam, 0 pulados. npm run build e test:dist passaram, 30 testes no pacote. Conferência de versão, 103 locais. Chrome, 20 cenários locais com fila, integridade, atualização interrompida e modo offline, sem falhas.
dados: nenhum. Sem migração, alteração de permissões ou operação em registros reais.
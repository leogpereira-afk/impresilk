# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T16:55:56.972Z
ramo: codex/liberacao-213
tarefa: v213 roteiro por produto e liberação dos cartões
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T17:13:41.907Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v213, tela publicada e funções pcp-sync e pcp-mubisys conferidas com a árvore de cb2d6e0ca.
ramos: codex/liberacao-213 integrado na main. Sem pendência de integração.
feito: Prévia do roteiro por produto, alternativas, pendências por cartão e próximos destinos. Validações na tela e em pcp-sync. Ver docs/planos/2026-12-24-liberacao-213.md.
pela_metade: nenhuma
decisoes: D-042, autorização da v213 pelo dono. Sem mudança de alçadas.
perguntas_ao_dono: nenhuma
nao_fazer: Não criar O.S. nem liberar etapas ao consultar. Não inferir entrega pela baixa. Não parear produtos pela posição.
testes: Verificação com 2927 testes, distribuição com 30 testes e ensaio em navegador de 320 a 1366 px. GitHub Pages verde.
dados: Nenhuma migração e nenhuma escrita pelo agente nas ordens, no Mubi ou nos cadastros. Leitura do catálogo e simulação de pedidos fictícios em memória.
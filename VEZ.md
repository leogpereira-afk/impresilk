# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T16:29:39.239Z
ramo: codex/planejamento-212
tarefa: v212 atrasos, ordens bloqueadas e planejamento
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T16:49:43.315Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v212, tela publicada e funções pcp-sync e pcp-mubisys conferidas com a árvore de edeb943d6.
ramos: codex/planejamento-212 integrado na main. Sem pendência de integração.
feito: Carteira com prazos e situações, validação de fichas antigas, motivos de bloqueio e orientação O que conferir por etapa. Ver docs/planos/2026-12-24-planejamento-212.md.
pela_metade: nenhuma
decisoes: D-041, autorização da v212 pelo dono. Sem mudança de alçadas.
perguntas_ao_dono: nenhuma
nao_fazer: Não criar O.S. nem liberar etapas ao consultar. Não inferir entrega pela baixa. Não parear produtos pela posição.
testes: Verificação com 2899 testes, distribuição com 30 testes e ensaio em navegador de 320 a 1366 px. GitHub Pages verde.
dados: Nenhuma migração e nenhuma escrita pelo agente nas ordens, no Mubi ou nos cadastros. Consulta agregada das origens.
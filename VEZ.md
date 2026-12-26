# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-26T00:50:01.604Z
ramo: codex/trilha-215
tarefa: v215 trilha do PCP por etapa e JPGs do Design por setor
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T01:07:10.108Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v215, tela publicada e funções pcp-sync e pcp-mubisys conferidas com a árvore de 65507eff6.
ramos: codex/trilha-215 integrado na main. Sem pendência de integração.
feito: Histórico por O.S. e item nos cartões, autoria na abertura e liberação, execução, conferência, retrabalho e reinspeção, indicadores, Design por O.S. e JPGs por setor com controle de revisão e retomada de lote. Ver docs/planos/2026-12-25-trilha-215.md.
pela_metade: nenhuma
decisoes: D-044, autorização da v215 pelo dono. Mantido o piloto de execução em Impressão e Acabamento.
perguntas_ao_dono: nenhuma
nao_fazer: Não inferir autoria no legado, trocar atribuição por conclusão, abrir escopo de postos ou usar referência de planejamento para liberar produção. Sem atribuição automática do Design.
testes: npm run verificar com 2986 aprovados, npm run build e npm run test:dist com 30 aprovados. Sem falhas ou pulados. Ensaio de navegador de 320 a 1440 px. GitHub Pages verde.
dados: Nenhuma migração e nenhuma escrita pelo agente nas ordens, no Mubi ou nos cadastros. Testes fictícios em memória.
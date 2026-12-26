# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-25T23:52:16.764Z
ramo: codex/setores-214
tarefa: v214 quadros internos por setor e serviço único
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-26T00:15:34.666Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: v214, tela publicada e funções pcp-sync e pcp-mubisys conferidas com a árvore de 8ecdc4a0a.
ramos: codex/setores-214 integrado na main. Sem pendência de integração.
feito: Quadros de etapas nos setores, vistas de Letras e Placas e Fachadas, duas programações de instalação, conferências antes e depois, cronometragem, qualidade e nova ida por visita planejada. Ver docs/planos/2026-12-25-setores-214.md.
pela_metade: nenhuma
decisoes: D-043, autorização da v214 pelo dono. Mantido o piloto de execução em Impressão e Acabamento.
perguntas_ao_dono: nenhuma
nao_fazer: Não duplicar tarefas em filas compartilhadas. Não inferir entrega, pontuação, contato com cliente ou autorização de saída pela simulação.
testes: npm run verificar com 2961 aprovados, npm run build e npm run test:dist com 30 aprovados. Sem falhas ou pulados. Ensaio de navegador de 320 a 1440 px. GitHub Pages verde.
dados: Nenhuma migração e nenhuma escrita pelo agente nas ordens, no Mubi ou nos cadastros. Testes fictícios em memória.
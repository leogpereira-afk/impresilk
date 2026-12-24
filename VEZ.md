# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T12:42:39.548Z
ramo: codex/verificacao-catalogo-209
tarefa: V210 local. Fluxo em 18 setores, máquinas, programação e conferência
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T13:19:23.449Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v210 em 6485a78. Deploy 51592922130 concluído, cinco arquivos públicos conferidos. pcp-sync 183 conferido, pcp-mubisys 154 sem mudança nesta versão.
ramos: codex/pcp-210-app integrado, 0 à frente e 0 atrás antes da passagem. codex/fluxo-210 local com árvore idêntica, 2 à frente e 1 atrás, não juntar de novo.
feito: Quadro por setor, programação e consulta das ordens. Ver docs/planos/2026-12-24-fluxo-210.md.
pela_metade: Validação pessoal em sessão autenticada não incluída nos ensaios locais.
decisoes: D-036 e D-037.
perguntas_ao_dono: Nenhuma decisão de regras pendente nesta revisão.
nao_fazer: Preservar o escopo de operação e a distinção entre consulta e planejamento.
testes: npm run verificar com 2738 aprovados, 0 falhas e 0 pulados. npm run build e test:dist com 30 aprovados. Cinco larguras de tela.
dados: Sem migração ou alteração de registros de produção.
# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-28T19:15:37.718Z
ramo: codex/pcp-app-v219
tarefa: Aplicativo instalado abre nos cartões, ordem e filas internas de todos os setores com base na v218
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-28T19:40:46.010Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v219 em 133635e724. Deploy verde. pcp-sync 197 validada nos 28 arquivos. pcp-mubisys 164 sem alteração. Conferidos 71 arquivos e URLs do aplicativo após a publicação.
ramos: codex/pcp-app-v219 e codex/pcp-app-v219-pages integrados à main. O trabalho de codex/pcp-toque-v218 está incluído na v219. Demais ramos sem mudanças, ver docs/RAMOS.md.
feito: Aplicativo com abertura nos cartões, navegação e filtros, postos e etapas internas, ajustes de fila, ritmo e capacidade. Ver docs/2026-12-28-aplicativo-v219.md.
pela_metade: Falta validação em aparelhos físicos e no turno de fábrica com terminal autorizado. Cobertura de planejamento não concede autorização operacional.
decisoes: D-047 aplicada à v219, abertura nos cartões e filas por setor com acesso preservado. Ver docs/planos/2026-12-28-aplicativo-v219.md. Registro detalhado somente local.
perguntas_ao_dono: Nenhuma para esta publicação.
nao_fazer: Não conceder acessos ou liberar máquinas por configuração visual. Preservar as etapas, os registros de produção e a validação por posto e pessoa.
testes: Verificação 3198 de 3198, build 70 arquivos, distribuição 30 de 30. Chromium com dados sintéticos, entrada por perfil, 8 dimensões do quadro, 40 combinações de setores e famílias, ordenação em 5 tamanhos, cache e reconexão.
dados: Sem migração e sem alteração de dados de produção, de permissões ou de equipamentos. Publicação da função de sincronização e dos arquivos da interface.
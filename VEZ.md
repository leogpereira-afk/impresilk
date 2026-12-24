# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T13:38:44.938Z
ramo: codex/visual-211
tarefa: v211 local, apresentação e contagem das ordens
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T14:30:16.187Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v211 no Pages, b199401. pcp-mubisys v155 e pcp-sync v184 ativos, arquivos conferidos com o ramo. Publicação autorizada em D-040.
ramos: codex/visual-211 integrado em b199401. A árvore do ramo publicado coincide com a da revisão local. Sem código desta rodada pendente de integração.
feito: Carteira do ERP, quadro com filas por andamento, planejamento por item, frota, equipes, indicadores, estrutura, organização visual e visor de layouts. Plano em docs/planos/2026-12-24-visual-211.md.
pela_metade: Tela e serviços publicados. A primeira sincronização integral após a publicação preenche os prazos auxiliares. Sem rodada válida, o painel sinaliza a falta de dados.
decisoes: D-038, D-039 e D-040. Preservar distinção entre carteira corrente, histórico e ordens aptas para o fluxo.
perguntas_ao_dono: nenhuma
nao_fazer: Não ampliar o piloto, alterar dados de produção para igualar contagens, forçar importações ou liberar recursos e permissões por exibição.
testes: npm run verificar com 2862 testes, npm run build e npm run test:dist com 30 testes. Verificação em cinco larguras, Deploy verde, código do servidor e arquivos da tela conferidos.
dados: Testes com dados fictícios. Conferência privada agregada da carteira e do fluxo, sem gravação manual de fichas, mudança de acesso ou migração.
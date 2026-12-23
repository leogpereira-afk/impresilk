# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T16:29:18.475Z
ramo: codex/pcp-fluxo-setores-v204
tarefa: Publicar PCP e iniciar piloto de Impressão e Acabamento
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T16:54:57.957Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v204, produto c9149e9, Deploy 51386800151 verde. pcp-sync v178 conferido nos 18 arquivos, pcp-mubisys v154 intacto.
ramos: codex/piloto-impressao-acabamento-v204 incorporado à main. Não reaplicar a prévia local.
feito: Fluxo por setor e posto.html publicados. Piloto de Impressão e Acabamento ativo até 22/01/2027 às 13h50 BRT. Guia em docs/2026-12-23-piloto-impressao.md.
pela_metade: Uso físico depende de pareamento no aparelho da fábrica, escopos, habilitação, aprovação de arte e escolha da primeira O.S. pela equipe. Sem validação de sessão pessoal real.
decisoes: D-023 a D-027. Restante da demonstração isolado. Adesão técnica de 30 dias, sem renovação automática.
perguntas_ao_dono: Nenhuma para esta publicação. Reavaliar o piloto antes do vencimento.
nao_fazer: Não atribuir habilitações, aprovar arte ou avançar trabalho por suposição. Preservar legado, estoque, comissões e ERP.
testes: 2394 testes verdes, 30 de dist e 341 de kaizen. PGlite e Chromium sintético de 320 a 1536 px. Em produção, entradas, oito arquivos públicos, bloqueios de acesso e leitura de origem verificados.
dados: Migrações pcp_fluxo_piloto e pcp_adesao_impressao_acabamento aplicadas. Tabelas e bucket privados. Nenhuma ordem, posto ou permissão operacional gerada pela publicação.
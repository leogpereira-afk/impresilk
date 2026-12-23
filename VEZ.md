# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T17:55:41.448Z
ramo: codex/piloto-impressao-acabamento-v204
tarefa: Vincular ao piloto os quatro equipamentos adicionais do Patrimônio
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T18:12:03.082Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v205 em fc4f7c48 com Pages verde e pcp-sync v179 verificado nos 18 arquivos. pcp-mubisys v154 sem mudança.
ramos: codex/cadastro-impressao-recorte-v205 em main, sem ramo pendente desta publicação.
feito: Catálogo de Impressão e Recorte por vínculo com o Patrimônio, com restrição da etapa de impressão e sinalização em Acessos. Ver docs/2026-12-23-piloto-impressao.md.
pela_metade: Configuração de pessoas pela tela em andamento. Postos, habilitações, alçadas, disponibilidade e escolha da primeira ordem continuam separados.
decisoes: D-028 amplia o catálogo do piloto D-027 sem mudar etapas ou prazo.
perguntas_ao_dono: Escolha da primeira ordem depois da conferência física.
nao_fazer: Não habilitar operador ou atestar condições pelo cadastro. Não iniciar ordem sem escolha nem ampliar o escopo da adesão.
testes: verificar 2396 verdes, pacote 30, Kaizen 341, cenário sintético em quatro tamanhos de tela, checagem do servidor e da publicação.
dados: Vínculos de setor e de pessoas no piloto pela tela autorizada. Sem migração, sem abertura de ordem e sem gravação no ERP.
# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-23T14:00:51.336Z
ramo: main
tarefa: Desenvolver piloto isolado do PCP por setor com pranchas e programacao de instalacao, sem publicar a funcionalidade
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-23T14:35:58.894Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main e985702, v203, Deploy 51350585113 verde. pcp-sync 177 e pcp-mubisys 154 conferidos por list_edge_functions no início. Versão de desenvolvimento não publicada.
ramos: codex/pcp-fluxo-setores-v204 local 32dea9e, 1 à frente e 0 atrás de e985702. Aguardar homologação e decisão do dono. PR #11 separada. Demais ramos sem alteração, ver docs/RAMOS.md.
feito: Piloto local de quadros por setor, acessos de posto, pranchas, reservas simuladas e visitas. Registro em docs/2026-12-23-fluxo-setores.md no pacote de revisão do dono. A main recebe apenas esta passagem.
pela_metade: Homologar carregar e atenderFluxo em fluxo-api.mjs, IDs e escopo por empresa, manutenção, turnos, vínculos com as fontes de serviço e evidências. Validar no chão de fábrica antes de ativar. Sem sincronização de compras reais.
decisoes: D-023 a D-026 no pacote local. Escopo do piloto, ID do posto, pranchas e programação. Sem mudança de regra financeira.
perguntas_ao_dono: Aprovação da homologação e depois da publicação. Não há decisão nova de comissão, mês ou ranking.
nao_fazer: Não integrar o piloto a partir de um ramo antigo sem nova vez, rebase e revisão da versão. Não subir a simulação ou ativar o piloto na produção. Não associar pelo nome ou número da O.S. isolado.
testes: PCP_TEST_CONCURRENCY=2 npm run verificar passou 2389, zero falhas ou pulos. Build, test:dist 30 e test:kaizen 341 passaram. Ensaios locais em Chromium e PostgreSQL isolado, com dados fictícios.
dados: Nenhuma escrita em dados reais, nenhuma migração aplicada ao servidor, nenhuma autorização de posto real ou envio. Migração validada apenas em banco de teste local.
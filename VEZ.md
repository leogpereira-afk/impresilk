# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-28T16:56:35.469Z
ramo: main
tarefa: Navegacao de aplicativo no celular e no computador, preservando conteudo e acessos
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-28T17:15:59.787Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 2f0752312b. Deploy 52342002864 verde, v216 confirmada em config.js. Conforme passagem anterior, pcp-sync 189 e pcp-mubisys 157. Nenhuma função alterada nesta vez.
ramos: codex/navegacao-painel-v217 local 35a18a6a28, 1 à frente e 0 atrás de 2f0752312b antes deste passar. Guardado em patch e bundle locais. Só integrar após autorização, nova vez, rebase e verificação de versão. Outros ramos sem mudança nesta tarefa, ver docs/RAMOS.md e docs/passagens/2026-12-28-codex.md.
feito: Prévia local v217 em 35a18a6a28, navegação para celular e computador. Registro no ramo em docs/2026-12-28-navegacao-aplicativo.md.
pela_metade: Implementação testada, integração e publicação pendentes de autorização específica. Nenhum código da prévia entrou na main.
decisoes: D-046 registrada no ramo local. Preservar conteúdo, acessos e operações.
perguntas_ao_dono: Aguardando autorização de publicação desta tarefa. Nenhuma questão funcional nova.
nao_fazer: Não confundir a reserva da vez com publicação da interface. Não enviar demonstrações locais ao site. Conferir se a versão continua disponível ao retomar.
testes: npm run verificar e npm run build passaram. 3041 testes e 30 de dist, 15 destinos do PCP e 8 de Fluxo por setor, cinco perfis mais instalação e ranking. Chrome com dados fictícios em sete larguras.
dados: Nenhuma migração ou alteração de dados reais.
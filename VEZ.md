# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-14T00:50:22.078Z
ramo: cursor/entrada-google-pcp-d008
tarefa: Publicar a entrada do PCP com Google
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-14T00:55:10.226Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 2c7b7e0f3ea79ab04ced9c8e765dfa1411927d1c, v200; pcp-sync 174 e pcp-mubisys 152 ACTIVE, acesso-entrar 173 ACTIVE; Deploy 49187954590 verde em 14/12/2026 (gh run view e list_edge_functions). Servidor do PCP nao foi republicado nesta vez.
ramos: cursor/entrada-google-pcp-d008 0 a frente e 1 atras, juntado pela PR 10; codex/pontus-situacoes-entrega 0 a frente e 6 atras; codex/reserva-pontus-20261208 2 a frente e 7 atras. Os outros ramos remotos nao foram reclassificados: vale docs/RAMOS.md.
feito: PR 10 juntada em 2c7b7e0: entrada com Google no PCP, tela v200. Registro no proprio PR.
pela_metade: Login real com conta Google de uma pessoa nao foi feito aqui (Chrome local simulou o Google; configGoogle no ar respondeu client id). Ranking aberto direto, sem cracha, continua na senha.
decisoes: nenhum
perguntas_ao_dono: nenhum. Se o pacote local do Pontus ainda mirar v200, ele precisa de numero novo: a v200 da main e a entrada com Google.
nao_fazer: Nao trocar em silencio um cracha que ja esta na chave. Sair grava impresilk_google_sem_auto para a origem inteira. Nao juntar o VEZ.md a mao.
testes: npm run verificar: 2232 passaram, 0 falhas, 0 pulados. Deploy 49187954590 verde, inclusive o passo Commits dentro da vez. Chrome local com Google simulado.
dados: nenhum; nenhuma migration e nenhuma escrita em producao.
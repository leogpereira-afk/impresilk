# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-08T20:25:01.503Z
ramo: main
tarefa: Revisar situacoes de entrega e pontuacao do Pontus
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-09T02:38:16.117Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: main 1a4e7a2111a246e8ab84e9e05c51ae655beae49e, v199; pcp-sync 172 e pcp-mubisys 150 ACTIVE; Deploy 48156374351 verde e functions.yml painel 46489606482 verde, conferidos em 08/12/2026 por API e Supabase.
ramos: codex/pontus-situacoes-entrega remoto continua na main (0 a frente, 0 atras); commit LOCAL 26ba1a1 (1 a frente, 0 atras), preparar envio com acesso de escrita; codex/reserva-pontus-20261208 ja incorporado pela PR 9.
feito: Preparada localmente v200 com Resolver situacao, consulta individual Mubi, correcoes sem novo credito, auditoria e protecao de fechamentos; registro local docs/entrega-pontus-situacoes-2026-12-08.md; nenhum codigo funcional enviado.
pela_metade: Envio bloqueado por GitHub API HTTP 403 Resource not accessible by integration; upload pelo navegador nao concluiu. Commit local e pacote de revisao preservados no atendimento. Publicacao e teste visual pendentes.
decisoes: D-023 registrada apenas no commit local: revisao explicita da natureza da entrega e correcao vinculada; pendente de envio.
perguntas_ao_dono: Restabelecer acesso de escrita da integracao ao repositorio e autorizar publicacao desta tarefa; nenhum ajuste real aplicado.
nao_fazer: Nao inferir cancelamento pela ausencia na carteira; nao reescrever mes fechado; nao alterar dados reais por SQL. Ao retomar, pegar a vez, recuperar commit local/pacote e revalidar main, versao reservada e testes antes de publicar servidor e tela.
testes: npm run verificar Node v24.22.3: 2261 passaram, 0 falhas, 0 pulados; git diff --check limpo; node scripts/vez.cjs conferir origin/main..HEAD: 1 commit dentro da vez. Navegador nao alcancou previa local.
dados: nenhum; nenhuma migration, nenhuma escrita em producao e nenhum codigo funcional publicado.

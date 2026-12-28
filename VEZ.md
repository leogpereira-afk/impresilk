# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-28T17:38:48.017Z
ramo: codex/navegacao-painel-v217
tarefa: Integrar e publicar a navegacao aprovada em celular e computador sem mudar conteudo
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-28T17:48:24.274Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: Main 9bec0dd828. Deploy 52349795278 verde, v217. Conferidos HTML, cache, CSS, casa.js, fluxo, equipe e ranking servidos contra o commit. A publicação copia os fontes. Últimas versões registradas, pcp-sync 189 e pcp-mubisys 157. Sem alteração nas funções.
ramos: codex/navegacao-painel-v217 integrado, 0 à frente e 0 atrás de 9bec0dd828. Outros ramos sem mudança, ver docs/RAMOS.md e passagens anteriores.
feito: Publicada a navegação do aplicativo com autorização do dono em 9bec0dd828. Registro em docs/2026-12-28-navegacao-aplicativo.md. Mesma alteração da prévia após rebase.
pela_metade: Nenhuma etapa pendente na navegação desta entrega.
decisoes: D-046. Preservar conteúdo e acessos. Autorização de publicação do PCP e do RH confirmada em 28/12/2026.
perguntas_ao_dono: Nenhuma desta entrega.
nao_fazer: Manter o menu original como fonte de destinos permitidos. Não publicar demonstrações nem dados de teste no site.
testes: npm run verificar e npm run build passaram. 3041 testes, 30 de dist, 15 destinos e 8 do fluxo por setor. Conferência por perfil. Sete larguras simuladas no Chrome. Nenhum acesso a conta real nos testes.
dados: Nenhuma migração ou alteração de dados reais.
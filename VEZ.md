# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-24T02:45:51.889Z
ramo: codex/pcp-configuracoes-v209
tarefa: Catálogo editável e roteiros por item do Mubi no planejamento
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-24T03:14:55.525Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: ebd2b91 v209. Deploy 51498213583 verde. HTML, versão, cache, JS e CSS do fluxo idênticos à raiz publicada. pcp-sync 182 ativo com 20 arquivos conferidos contra ebd2b91, pcp-mubisys 154 inalterado. Verificado no Supabase.
ramos: origin/codex/pcp-209-app 0 à frente e 0 atrás, integrado. Locais codex/pcp-209-app 1 à frente e 1 atrás (árvore idêntica), codex/pcp-configuracoes-v209 1 à frente e 3 atrás (incluído), codex/catalogo-roteiros-209 1 à frente e 1 atrás (SQL de consulta local, não publicar). codex/verificacao-catalogo-209 0 e 0, só verificação. origin/codex/consulta-equipe-v207 0 e 10, já incluído. Preservar os ramos.
feito: D-034 e D-035 na v209. Configuração e catálogo com rascunho, simulação, ativação e histórico. Roteiro por item de O.S. Acesso por #catalogo e #ordens-mubi. Ver docs/planos/2026-12-24-catalogo.md e 2026-12-24-configuracoes.md.
pela_metade: Sem alterações pendentes no ramo. Validação de uso pessoal em produção não realizada. Em fluxo-api.mjs, identificar preserva a necessidade de papel de planejamento ou designação pessoal de gestão no ambiente. Nenhuma mudança de privilégios.
decisoes: D-034 e D-035 em docs/DECISOES.md. Proprietário autorizou catálogo, integração de leitura e configurações.
perguntas_ao_dono: Nenhuma nova. Manter os limites do piloto para execução e a confirmação pelo PCP para escolhas sem correspondência única.
nao_fazer: Não publicar as migrações privadas ou a carga no Git, não usar a posição do item como chave, não sobrescrever o planejamento anterior, não ampliar acesso nem liberar produção pela prévia.
testes: npm run verificar 2556 passaram, 0 falhas e 0 pulados. Build 68 arquivos, test:dist 30 passaram, 0 falhas. Validação de consulta em PostgreSQL isolado e telas em cinco larguras com exemplos. Deploy e arquivos ativos conferidos.
dados: Migração privada pcp_fluxo_catalogo_e_candidatas209 instalada no Supabase, somente funções de consulta com execução restrita. Integridade da referência e vínculo por item conferidos em leitura. Publicação direta de pcp-sync pelo Supabase. Nenhuma alteração em O.S., acessos, RH ou ERP.
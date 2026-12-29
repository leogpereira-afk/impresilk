# De quem é a vez neste repositório

Só o agente desta linha, na sessão desta linha, faz commit ou push aqui, em
qualquer ramo. Vale o que está na origin/main (`git show origin/main:VEZ.md`),
não a cópia do disco. Este arquivo só muda pelo `node scripts/vez.cjs` (pegar,
passar, liberar, aceitar), que monta o commit em cima da origin/main; nunca à
mão num ramo de trabalho. Regra completa no AGENTS.md (igual ao CLAUDE.md),
seções 0, 5 e 6.

agente: ninguem
desde: 2026-12-29T13:41:05.722Z
ramo: main
tarefa: V220 auditoria isolada da operação, atalhos e navegação por posto
sessao: -
versao_reservada: -
arquivos_em_uso: -
passou_por: codex
passou_em: 2026-12-29T15:26:24.051Z

## Passagem (o que o último agente deixou para o próximo)

Preencha TODOS os campos (no VEZ.md do disco) antes de
`node scripts/vez.cjs passar`. Uma linha cada; detalhe vai em docs/ e o campo
aponta para lá. "nenhum" é resposta válida; vazio ou "-" não é. Com a vez de
alguém, os campos podem estar em "-" enquanto ele trabalha; com a vez livre
(ninguem), têm de estar todos cheios. "sessao: -" quer dizer que nenhuma
sessão se registrou ainda: o primeiro `pegar` do mesmo agente a adota.

no_ar: PCP v219. Esta passagem só registra a entrega e devolve a vez. A v220 não entrou no site nem no servidor.
ramos: codex/pcp-extremo-v220, commit 602a3d7. Pacote testado, sem juntar à main. Registro em docs/2026-12-29-extremo-v220.md nesse ramo.
feito: Atalhos PCP clássico, Equipes e SLA conforme permissões. Filas extensas, retorno à posição, revisão do JPG e retomada de correções, reconexão e aviso de material parcial.
pela_metade: Aguarda autorização para publicação. Antes, validar a autenticação do publicador de funções, a sessão no ERP e o uso em aparelhos físicos. Há tempos de resposta acima da meta no WebKit.
decisoes: Preservar operação real, alçadas, pontos e vínculos. A aprovação da v219 não publica a v220. Não há migração de esquema. Acompanhar a separação parcial de material.
perguntas_ao_dono: Autorizar ou não a publicação da v220 após confirmar o publicador e a validação operacional.
nao_fazer: Não importar, finalizar, lançar pontos ou mudar permissões como parte dos testes. Não divulgar a carteira. Não fazer carga em produção.
testes: 3.262 testes do projeto e 30 do pacote aprovados. Rodadas finais locais com 120 sessões, 600 ciclos de operação e 720 ciclos por toque. 239 cenários do motor e 187 ensaios de imagens e app. Sem homologação em dispositivo físico.
dados: Leitura do espelho e conferência local em separado, sem alteração de produção. Somente dados artificiais nos testes publicados. Sem acesso direto ao ERP nesta rodada.
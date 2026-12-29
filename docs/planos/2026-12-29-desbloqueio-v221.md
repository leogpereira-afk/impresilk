# PCP v221 • Conferência de ordens bloqueadas

## Operação

Abra Bloqueadas no quadro ou na Central e escolha a ordem. A primeira leitura é do painel. Sincronizar com Mubi consulta exclusivamente a ordem selecionada. Compare produtos, quantidades e componentes. Selecione os vínculos indicados, quando houver. O responsável pelo PCP deve justificar e confirmar Destravar O.S. O resultado fica em Sem planejamento. A fila de aprovações, os JPGs setoriais e a habilitação de máquinas e postos continuam valendo. O histórico identifica a conta pessoal do RH.

## Limites

- Sem importação pelo botão, sem gravação em fichas antigas e sem baixa. Gestão consulta. Só o perfil PCP, incluindo a administração com delegação de planejamento, confirma.
- Validar empresa, tipo normal, carteira em produção, origem única, atividade, itens e totais. Um conjunto entra como item principal. Para conferir o painel comercial, comparar o multiconjunto dos componentes com as linhas rateadas. Não somar o pai aos filhos. Distinguir quantidade de linhas e quantidade de unidades.
- Se quantidade, descrição, medida ou valor não fecharem, corrigir a fonte e atualizar o quadro. Não há liberação forçada de ficha encerrada, excluída, duplicada ou de outra empresa.
- Revalidar a consulta individual, o espelho, as fichas e a versão na confirmação. Decisão no JSON de pcp_fluxo, com chave de repetição, resumo do conteúdo, vínculos, autoria, data e motivo. Sem migração. Na ausência de ficha ou em situação pendente, somente planejar enquanto o importador não confirmar a origem. Uma mudança relevante invalida o vínculo. O PCP mantém a decisão operacional.
- Os dados do cartão em espera por JPG, material ou aprovação continuam no roteiro da etapa. Não usar o desbloqueio de origem para resolver essas pendências.

## Validação e reversão

Exercitar a API e o aplicativo com origens fictícias. Em produção usar somente leitura, sem submeter a confirmação. Conferir o servidor antes da tela. Em caso de incidente, interromper novas confirmações e publicar a revisão anterior em nova versão conforme o protocolo, preservando histórico e registros para revisão. Não repetir a importação nem descartar decisões salvas.

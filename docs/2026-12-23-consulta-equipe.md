# Quadro, máquinas e consulta pela equipe

Abertura do fluxo pelo endereço principal, #setores ou #quadro na conta da gestão ou PCP, com uma etapa por cartão. Sem ordem planejada, o quadro agrupa as candidatas do ERP em A planejar, com acesso à fila de cada equipamento. Nenhuma ação automática para iniciar uma ordem. O seletor de setor abre a fila da oficina inteira. Os filtros de estado do roteiro ficam na visão por etapas.

O mapa fica na aba Setores. Mostra 17 setores e 20 filas para a equipe autenticada. O posto continua restrito ao trabalho autorizado. Configurações concentra pessoas, acessos, máquinas e aparelhos. O botão de prévia do mapa não troca perfis.

## Regras de movimentação

- O servidor verifica versão, evento, identidade, origem, destino e impedimentos. Preservar a identidade do cartão, a O.S., as dependências, as quantidades, os arquivos e os horários anteriores. Apenas as etapas que já entraram na fila têm relógio aberto. Um novo setor exige revalidar o destino da arte no PCP e obter aprovação. Consultar as transferências em Histórico.
- Impressão mostra separadamente cinco impressoras e duas plotters. Para recortar, encaminhar o cartão de acabamento para Impressão e confirmar recorte. Uma impressão não é enviada à plotter. Validar máquina, operador, material e arquivo. A distribuir mantém o cartão sem máquina.
- Corte agrupa quatro equipamentos do cadastro vinculado para fins de programação. A execução fora do piloto permanece bloqueada, inclusive em Corte. Nenhum equipamento ou operador é liberado automaticamente. As etapas de campo continuam na programação específica.
- Nenhuma migração. Antes de um retorno de versão, verificar cartões transferidos e preservar o suporte a seus destinos e revisões no servidor.

## Validação

Usar npm run verificar, npm run build, npm run test:dist e npm run test:kaizen. Cobrir entrada sem O.S., ordem com tarefas paralelas, arraste e toque, cancelamento, reenvio, troca de fila, configuração, recusa de acesso e vínculo do equipamento. Dados fictícios nos ensaios de interface e de servidor.

## Caminhos por item e postos

No quadro de uma ordem aberta, o PCP escolhe **Roteiro**. Com a versão de servidor compatível, a descrição e a categoria do item orientam uma sugestão. O PCP pode escolher um modelo, acrescentar setores, remover etapas ou mudar sua ordem antes de gravar. Na carteira sem ordem planejada, a gestão pode consultar os caminhos de uma candidata sem criar a O.S.

- Impressão pode concluir a produção ali mesmo ou passar por Acabamento, Serralheria ou ambos. Corte pode encaminhar a peça a Montagem Interna, Serralheria ou outra etapa escolhida. O caminho de cada item tem uma conferência de produção. O conferente precisa ser outra pessoa.
- Pronto no setor termina na conferência de produção. Retirada pelo cliente cria uma espera em Recepção e triagem. Instalação prevê programação, trabalho no local e conferência de instalação. Nenhum desses cartões dá baixa na entrega.
- Gravar gera etapas previstas. A liberação pelo PCP continua separada. A etapa seguinte só inicia a contagem após a conclusão da anterior. A aprovação do JPG, as condições de execução e a habilitação do posto continuam obrigatórias quando aplicáveis. Os destinos fora da adesão ficam em espera para acompanhamento.
- No posto, o botão de aprovação e o arraste até o destino indicado disparam o mesmo comando de conclusão, com identidade, versão e evento. Correção volta para reinspeção. Reprogramar no quadro do PCP é uma mudança de responsabilidade. Redistribuir na máquina só muda a fila.
- O planejamento separa Impressão e Recorte (cinco impressoras, incluindo NovaJet UV plana, e duas plotters), Corte (quatro máquinas, incluindo NovaCut Magic como laser CO₂) e Brindes (Metalique Fibra e impressora DTF UV). Cada ativo exige um vínculo único em situação de uso no respectivo setor do Patrimônio. Os nomes de tela preservam os IDs.

A origem do piloto permanece restrita às candidatas de um item de lona ou adesivo. O servidor valida o planejamento por item, inclusive em testes com dois itens, sem mudar a origem. Não há ativação de postos, máquinas, permissões, entrega, visita ou envio externo. Um caminho com operação fora de Impressão e Acabamento não pode ser executado de ponta a ponta na adesão atual.

Para retorno, manter no servidor a leitura de caminhos já gravados. Antes de reverter qualquer versão, verificar dependências, arquivos e cartões movidos. Não recriar ordens nem sobrescrever o histórico.

## Revisão local do planejamento por componentes

O Quadro preserva os cartões, filtros e configurações. Inclui a Serralheria mesmo sem ordem. Setores e filas de programação não criam permissões. Filas auxiliares do roteiro não recebem arraste livre. Entrega sem instalação tem programação de expedição e entrega, sem confirmação automática.

O servidor oferece seis modelos por item em paralelo. O PCP escolhe o modelo e a saída. Cada frente só abre após as dependências, a montagem aguarda as peças do próprio item e a produção tem uma conferência. A revisão de uma peça impede o avanço do conjunto. Os modelos têm dependências predefinidas. Limpar permite voltar ao caminho sequencial. Nenhuma compra, baixa, instalação ou liberação de máquina é executada pela programação.

Validar origens de um item, revisão de projeto, reenvio, material pendente, entrega e tempo na montagem pelos testes de caminhos. Não confundir contagem de etapas com esforço ou permanência com produção. As integrações de estoque, posição de peças, capacidade real, encerramento e assistência ficam fora deste incremento. Antes de reverter, conferir ordens que usam as novas filas e manter o servidor capaz de ler as suas dependências.

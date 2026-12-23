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

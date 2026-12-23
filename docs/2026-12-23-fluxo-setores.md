# Oficina por setor • exemplo local da v204

Entrega local de 23/12/2026. Os exemplos são fictícios. A tela antiga, o financeiro, a produção real, as permissões existentes e as baixas permanecem como estavam. Esta versão está desligada por padrão. O trabalho exige homologação antes da ativação.

## Percurso para experimentar

Abra o HTML local no navegador. Os dados vivem na memória da página, que volta ao exemplo inicial ao recarregar. O botão Perfis só existe na demonstração. Os números indicados abaixo são inventados.

1. No quadro da Serra Alta, selecione Impressão. Arraste o adesivo entre filas ou toque no cartão, confira a compatibilidade e salve. Uma nova máquina mantém a hora de entrada no setor. A aba Todas as O.S. reúne as ordens abertas.
2. Em Perfis, escolha Funcionário e use 000042. Abra os dois JPGs, confira o carimbo e volte ao cartão. Finalize. Entre com 000044 para ver o recorte liberado. A aplicação na base ainda depende da usinagem de 000043.
3. Escolha Trocar ID e Voltar à demonstração. Em Suprimentos, registre o segundo recebimento de uma fonte com a referência fictícia Remessa 02, quantidade 1 e confirmação. Tente repetir. O saldo e a referência impedem o recebimento em duplicidade.
4. Em Aprovação de layouts, selecione o destino da arte dos brindes e aprove. Acesse com 000048 para ver a etapa liberada. A conferência de quantidade fica com 000047.
5. Em Instalação, alterne as duas visitas. Confirme que as seis placas da primeira não aparecem na segunda. Salve o PDF e confira a prévia das imagens. O envio é manual. Em teste, cancele antes do compartilhamento.
6. Na primeira visita de hoje, confirme as quatro condições fictícias de saída. Entre com 000045, confira o local e finalize a instalação. Retorne ao perfil PCP, selecione as evidências de exemplo, confira o trabalho, vincule o aceite e registre a devolução. Baixe o relatório. O saldo zero vale somente para o sublote desta visita.
7. Em Gestão e acessos, reduza a permissão de uma pessoa ou retire a autorização de um posto para testar a revogação. O pareamento real só existe no servidor.

## Quem faz o quê

| Perfil | Acesso | Bloqueios |
| --- | --- | --- |
| PCP pessoal | O.S. autorizadas, roteiro, alocações, arquivos, registro de material, instruções, visita e exportação | Não executa como outra pessoa. Não aprova por ser PCP. |
| Gestão pessoal | Consulta ampla do piloto, recursos, dispositivos, configuração de escopo, exportação e controles estruturados da visita | Não edita roteiro ou observações de produção. |
| Aprovador vinculado | Pranchas dos destinos da alçada individual, devolução e revogação | Um nome ou ID de posto não aprova. |
| Posto pareado | Escopo do terminal em interseção com vínculo ativo, setor, tarefa, equipe e máquina. Consulta e ações por atribuição. | Sem digitar observação, cadastrar pessoa, autorizar JPG ou gerar relatório. |
| TV | Contagens de cartões, esperas e retrabalhos por setor | Exibição agregada aberta por sessão autorizada. Fechar a tela devolve o painel ao responsável. |

A lista efetiva de responsáveis por aprovação requer conferência dos IDs individuais antes da configuração. O vínculo do RH tem seis dígitos. Um posto identificado por ID continua sendo um aparelho compartilhado. Aprovação usa a sessão pessoal autenticada. Vigência do posto configurável, sessão de 15 minutos no servidor e saída por inatividade de 5 minutos na tela. A tentativa de operação sem resposta fica em memória nesta aba. Revalide antes de repetir após fechar ou trocar de aparelho.

## O que os relógios medem

- A etapa futura fica sem entrada. Uma passagem começa ao entrar na fila. A alocação de recurso não inicia cobrança de tempo de máquina.
- Permanência cobre a espera. Bloqueios sobrepostos contam uma vez. Um retorno após impedimento ou retrabalho abre outra passagem. O histórico preserva as anteriores.
- Uso de horas úteis depende de janelas validadas. O planejamento adota duração estimada pelo PCP. A projeção em fila contínua não é prazo prometido. Sem início confiável, não há medição de tempo trabalhado.
- Ações confirmadas recebem horário do servidor e autor. O identificador do evento e a revisão impedem repetir uma baixa ou aceitar uma versão anterior. A gravação do posto compara também a sessão dentro da transação.
- A falta de material trava só a operação dependente. Uma conferência por item precisa cobrir a quantidade. Em lotes de instalação divididos, use faixas como 01 a 06 e 07 a 10. Para retrabalho parcial, informe as posições separadas por vírgula. Em lotes sem faixa, a referência é a ordem de 1 até a quantidade do lote.

## Limites de integração

O adaptador lê os espelhos do PCP validados por empresa e ID de origem, RH, equipes e Patrimônio. Registros sem vínculo, divergentes ou cancelados não devem ser liberados. Os recursos começam indisponíveis até conferência. A habilitação de campo e o perfil da máquina exigem validação humana. Nenhum dado financeiro é retornado pelo piloto. Valor bloqueado não é estimado sem fonte, rateio e permissão validados.

As conferências de dossiê, medição e autorizações representam a declaração do PCP. Ainda é necessário conferir os identificadores, as regras e as evidências das fontes externas. O piloto não cria no ERP compras, pagamentos, movimentação de estoque, alterações de cronograma legado ou baixas de entrega. Escola, Brief e Compras não têm sincronização bidirecional nesta versão. O apontamento de início por máquina não foi integrado. Validar turnos, equipamentos, compatibilidade, manutenção, formação e veículo em campo. Não confiar somente no ID do posto para decisões sensíveis.

O serviço do piloto guarda um estado versionado por empresa. Importar em grande volume exige medir tamanho, paginação das fontes, frequência de conflitos e custo de leitura com carga realista. Duas mudanças simultâneas em ordens diferentes também podem pedir atualização. Para as imagens, o servidor valida estrutura JPEG e limites e o navegador faz decodificação e miniaturas sob demanda. Uma cópia autorizada já baixada não pode ser recolhida. Resolver arquivos órfãos em conflito de gravação com plano de retenção antes de escalar.

## Verificação e homologação

Os testes do novo fluxo estão em `tests/fluxo-*.test.cjs`. A suíte de planejamento cobre 50 cenários. Os demais testam motor, papéis, retorno parcial, autorizações de posto, arquivos e visitas. Use Node 24, `npm ci`, `npm run verificar`, `npm run build`, `npm run test:dist` e `npm run test:kaizen`. O pacote de entrega inclui o resumo e os registros de testes com dados sintéticos.

Para reproduzir a prévia, rode `node scripts/demonstrar-fluxo.cjs DIRETORIO-JPG DESTINO.html` com as sete artes de exemplo do pacote, fora da raiz do site. O empacotamento da aplicação publicada não usa a simulação.

A versão de fábrica segue a decisão D-027. Consulte [Piloto de Impressão e Acabamento](2026-12-23-piloto-impressao.md). Os demais setores e os perfis de exemplo pertencem à demonstração local.

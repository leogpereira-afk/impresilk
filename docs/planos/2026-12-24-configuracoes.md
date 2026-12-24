# PCP · Guia de configuração e aceite

**Escopo da revisão local.** A gestão prepara a estrutura. O PCP escolhe o caminho de cada item. Quem opera vê a tarefa permitida e usa Finalizar ou Retrabalho. O mapa pode mostrar um setor sem liberar sua execução.

## Como usar sem afetar uma ordem em andamento

1. Abra **Configurações do sistema** no cabeçalho ou **Setores → Gerenciar estrutura** com o perfil de gestão. Use a busca e confira a origem e o ID antes de editar.
2. Faça a alteração. Em Processos, use **Simular fluxo** e marque uma falta para verificar quais etapas aguardam. Em Modelos de card, compare a prévia compacta e a ficha.
3. **Salvar rascunho** compartilha a revisão com a gestão. A equipe continua vendo a versão ativa. Cancelar uma ficha e descartar o rascunho compartilhado têm alcances diferentes.
4. Use **Simular e conferir**. Leia as diferenças, os vínculos e a lista de exclusões. Resolva os bloqueios. Só **Ativar configuração**, seguido de confirmação e resposta do servidor, troca a configuração interna.
5. Releia em uma segunda sessão. Confira o mapa, uma ordem anterior e uma ordem nova fictícia. Se houver conflito, preserve a alteração pretendida, atualize e compare as revisões antes de reaplicar.

| Modo | Quem usa | Efeito |
|---|---|---|
| Consulta | Equipe autenticada, conforme o perfil | Exibe mapa ou dados autorizados. Acesso ao mapa não libera ordens, arquivos ou comandos. |
| Rascunho | Gestão pessoal ativa | Guarda alterações por empresa e versão. O posto não administra a estrutura. |
| Planejamento | PCP edita, gestão consulta quando não acumula o papel de PCP | Prevê operações, recursos, insumos e saídas. Planejar não efetua compras, baixas ou reservas externas. |
| Execução | Posto autorizado, dentro da vigência e das habilitações | O servidor valida cada ação. O piloto continua restrito a Impressão e Acabamento. |
| Aprovação e conferência | Pessoas com a alçada ou permissão específica | Decisões operacionais seguem as regras do serviço e do documento. A ativação do cadastro não aprova uma arte. |

## Matriz da Central

**Como ler.** A coluna final traz uma prova de aceite a obter e a ação de retorno. “Revisão” significa restaurar uma versão pelo Histórico e ativá-la como nova revisão após conferir o impacto. Os testes sugeridos usam somente dados fictícios.

| Origem e local de edição | Campos e validação | Quem consulta e qual é o efeito | Verificação e retorno |
|---|---|---|---|
| **Setores e filas** · gestão · cadastro local e estrutura de origem | Nome, grupo, apelido, descrição, ícone, cor, posição, ativo, mapa e planejamento. O ID é estável. Setor e fila têm papéis distintos. | Equipe vê o mapa permitido. O PCP vê as colunas habilitadas. A ordem de exibição pode mudar sem mover tarefas. | Renomear e reordenar por arraste e setas. Comparar os IDs. Repor a posição ou usar revisão. |
| **Setores e filas** · gestão · referências ao RH | Responsável e substituto ativos, distintos. Horário e prazo em minutos são referências de organização. | A gestão identifica quem procurar. Escolher um responsável não concede acesso, não altera o RH e não inicia o relógio. | Tentar repetir o responsável e testar um vínculo inativo. Corrigir a seleção ou usar revisão. |
| **Onde é usado** · cálculo do servidor | O.S., etapas, dependências, máquinas, pessoas, aparelhos, permissões, modelos, histórico e relatórios disponíveis na base consultada. | Gestão verifica o alcance. Cadastro local sem vínculos admite exclusão confirmada. Origem, histórico e vínculo patrimonial são preservados. Trabalho aberto pode impedir inativação ou retirada do planejamento. | Comparar antes e depois de uma mudança simulada. Cancelar a exclusão ou reativar. Nenhum vínculo é transferido sozinho. |
| **Máquinas** · gestão · Patrimônio ou cadastro previsto | Nome da fila, modelo, setor, operação, ativo de origem e alternativa do mesmo setor e operação. Dois ativos iguais exigem IDs distintos. Duplicidade e ambiguidade bloqueiam o vínculo. | PCP distribui o serviço por passagem. Uma fila prevista pode organizar o trabalho sem autorizar o uso de uma máquina real. | Comparar uma prevista, duas de mesmo modelo e um ID duplicado. Inativar a previsão sem uso. Outro ativo requer vínculo próprio. |
| **Máquinas** · gestão · dados técnicos | Material, largura útil e espessura em mm, perfil do arquivo, capacidade, turnos e manutenção. O servidor confere limites quando há medidas e bloqueia execução sem os requisitos técnicos do cadastro vinculado. | Uma restrição em vigor pode afetar a próxima ação de uma O.S. aberta. O cartão continua identificado. Capacidade e turno não são uma reserva automática. | Simular manutenção, medida acima do limite e cadastro incompleto. Reverter um erro cadastral por revisão. Retirar manutenção somente após liberação técnica. |
| **Processos** · gestão · modelos da biblioteca ou cópias locais | Família, produto, material, acabamento, serviço, tipo de letra e saída. A sugestão compara os dados disponíveis do item. O PCP confirma o modelo. | PCP e gestão consultam. O roteiro aplicado guarda uma cópia por item. Alterar a biblioteca não reescreve o caminho anterior. | Comparar um adesivo para retirada e outro para instalação. Desativar a cópia ou recuperar o modelo por revisão. |
| **Processos → Etapa** · gestão | Operação, setor, componente, máquina, dependências, conferência, prazo e retorno. A origem do retrabalho precisa ser a própria etapa ou uma antecessora. Tipo e cor de tinta formam um par por pintura. | O PCP usa o plano. Frentes independentes podem avançar separadas até a união. Há limite de 16 operações por sequência e 100 etapas por O.S., incluindo as geradas. | Simular ausência de uma peça, ciclo, duplicação e componente solto. Corrigir o rascunho ou usar revisão. |
| **Processos → Condições** · gestão | Responsável, documento, condição de liberação e marca de opcional ficam como referências do roteiro. Texto livre não executa regras. | A conferência final é acrescentada pelo motor. A indicação de opcional não deve ser tomada como autorização de pular a etapa. A alçada documental permanece separada. | Conferir a etapa gerada e a autorização efetiva. Corrigir o modelo e revisar a O.S. individualmente se necessário. |
| **Modelos de card** · gestão | Setor, operação, máquina, produto e perfil delimitam o alcance. Modelo geral obrigatório. Rejeitar dois modelos ativos com critérios idênticos. | O servidor escolhe o modelo aplicável à tarefa visível. A versão visual é associada à abertura da O.S. Compare a mesma tarefa em perfis distintos. | Abrir duas ordens fictícias, uma antes e outra depois da ativação. Verificar outro setor. Restaurar a aparência ou usar revisão. |
| **Modelos de card → Campos** · gestão | Item, quantidade, máquina, destino, motivo, tempo, imagens e componente. Ordem, destaque, obrigatoriedade visual, etiqueta, cor e checklist. | Prévia em computador, celular, posto e TV. Ocultar não exclui dados. Identidade, alertas críticos e ações protegidas permanecem. Etiqueta e destaque não mudam a prioridade operacional. | Comparar prévia e cartão efetivo por perfil. Verificar avisos de campos ausentes. Restaurar o padrão sem apagar o serviço. |
| **Estados e alertas** · gestão | Seis códigos fixos. Rótulo, cor, posição, visibilidade, motivos de referência e limiar em horas. Manter ao menos um estado visível. | A alteração é visual. Um filtro com tarefas pode continuar acessível. O alerta usa espera ou permanência conforme o estado e não representa horas trabalhadas. | Comparar filtro, relógio e código antes e depois. Repor rótulo e ordem ou usar revisão. |
| **Histórico** · servidor da empresa | Autor autenticado, horário, ação, motivo quando informado e versão. O servidor controla concorrência e confirma a ativação. | Gestão consulta. Restaurar prepara um rascunho. O histórico continua disponível. Uma restauração pode encontrar vínculos criados depois. | Abrir duas sessões e tentar salvar revisão antiga. Resolver o rascunho em aberto antes de restaurar. |

### Identificações que merecem atenção

- O mapa inicial reúne **17 setores e 20 filas de apoio**. Há **24 colunas de planejamento** na configuração inicial. Não some essas contagens. Uma mesma área pode aparecer nas duas visões.
- A biblioteca inicial contém **26 operações, 15 modelos, quatro saídas e seis estados**. Os destinos de roteiro, inclusive os de saída, são uma lista técnica distinta das colunas. As operações disponíveis continuam definidas no motor.
- Soldagem e corpo da letra mantêm IDs próprios. As entradas de montagem do mapa e de montagem por posição do roteiro também são distintas. Recorte pode usar a fila de Impressão. Brindes usa a operação correspondente em UV.
- O reconhecimento de um modelo de equipamento não comprova presença no patrimônio, compatibilidade técnica, disponibilidade ou habilitação do operador. Cada requisito precisa de evidência própria.

## Controles já existentes e módulos ligados à Central

Os atalhos respeitam as permissões de cada tela. A revisão da Central não desfaz mudanças feitas nos demais módulos. Para corrigir um dado herdado, volte à origem e valide uma nova consulta.

| Módulo e origem | Onde e quem altera | Dependência e efeito | Aceite e retorno |
|---|---|---|---|
| **Pessoas, acessos e aparelhos** · RH e permissões do fluxo | Gestão em Pessoas e acessos, Liberação de máquinas e Aparelhos | ID ativo, validade, módulos, setor, máquina, execução, conferência, alçada e pareamento. A prévia Ver como funcionário auxilia a revisão. | Testar perfil expirado e posto sem alçada. Corrigir ou revogar na tela de acesso. Preservar eventos anteriores. |
| **JPGs e aprovação** · arquivos da O.S. | PCP prepara e aprovador autorizado decide | Item, tarefa, revisão, setor e grupo de produção ou instalação. O acesso ao arquivo exige vínculo e revisão válida. | Substituir uma revisão fictícia e tentar abrir a anterior. Corrigir por nova revisão e nova aprovação. |
| **Suprimentos, lotes e kits** · planejamento | PCP registra e gestão acompanha | Especificação, necessidade, previsão, recebimento, separação e componentes. Distinguir previsão de estoque real e rateio financeiro. | Registrar falta parcial em ensaio. Conferir saldo e posições. Retificar no plano sem gerar compra ou baixa. |
| **Recursos e saídas** · planejamento e equipe de origem | PCP define agenda, equipe prevista, veículo, ferramentas e visita, conforme acesso | Pronto no setor, retirada, entrega sem instalação ou instalação com programação, execução e conferência. PDF e texto de WhatsApp são prévias. | Conferir conflitos, serviço, roteiro e composição do PDF. Replanejar na origem. Nenhum envio faz parte do aceite. |
| **Indicadores** · eventos e passagens | PCP e gestão consultam conforme perfil | Entrada, permanência, espera e tempo útil quando houver janela. Prazo de referência não substitui duração medida. | Comparar uma passagem com espera e outra sem entrada. Restaurar filtros. Tratar divergências nos eventos de origem. |
| **PCP principal → Conexões e sincronização** · já existente | Administração configura a integração. Administração e PCP consultam Saúde da conexão | Importação do ERP, sincronização do aparelho e revisão da Central têm confirmações distintas. | Conferir horário de sucesso e simular falha. Reconsultar antes de repetir uma gravação. Corrigir integração na origem. |
| **PCP principal → Equipe e acesso** · já existente | Administração gerencia usuários, níveis por papel e contatos | Papéis, abas e permissões gerais continuam separados da habilitação de uma máquina. | Comparar duas contas fictícias. Repor as permissões na tela original. |
| **PCP principal → Regras e recursos da operação** · já existente | Administração mantém listas e custos | Instaladores, veículos, responsáveis, gerentes, ferramentas, suprimentos, causas de retrabalho e custo por hora e km. RH e ativos continuam como fontes quando vinculados. | Comparar cadastro e vínculo antes de editar. Repor lista ou parâmetro na origem e revisar o efeito nos relatórios. |
| **PCP principal → Mensagens da programação** · já existente | Administração ou PCP com edição | Modelo da mensagem e referências do dia. A prévia da visita é outra ação. | Verificar a composição sem transmitir e restaurar o texto anterior. |
| **PCP principal → Performance, Entregas e Aprovação da comissão** · já existente | Gestão e PCP conforme alçada, aprovação pelo responsável autorizado | Equipes, vínculos, retrabalho, regras e fechamento próprios. Um produto em várias etapas ou equipes não é várias entregas. | Conciliar uma O.S. compartilhada, conferir a soma das parcelas e preservar os períodos fechados. Corrigir na rotina competente. |

## Evidência, limites e aceite manual

**Primeira etapa de verificação.** O comando `node --test tests/fluxo-estrutura.test.cjs` apresentou 11 testes aprovados e zero falhas em base fictícia. Nos editores isolados, o Chromium permitiu criar as frentes de impressão e compra, reunir em serralheria, simular uma falta, testar ordem e ligação por arraste, ocultar quantidade e preservar a ação de finalização. Esses resultados são parciais. Não comprovam publicação, importação real ou persistência entre aparelhos.

**Conferência no código.** A interface está em `fluxo-pcp.js` e `fluxo-pcp.css`. As validações e a projeção por perfil ficam em `estrutura.mjs`, `fluxo.mjs` e `fluxo-api.mjs` na função de sincronização. Consulte `fluxo-pranchas.js` e `fluxo-visitas.js` para documentos. As configurações anteriores e seus dados continuam em `app.js`, `store.js`, `casa.js` e `performance.js`.

**O que permanece fora da configuração livre**

- A consulta de candidatas ainda exige uma O.S. de produção com um item de adesivo ou lona, fonte atual e identificação, quantidade e demais campos consistentes entre ERP e PCP. Outras categorias e vários itens exigem evolução específica da consulta e validação do servidor.
- Cadastro de setor, previsão de máquina e roteiro de instalação não ampliam o piloto. Execução fora do escopo, reserva física, compras externas, baixa de estoque e envio de mensagens exigem autorização e fluxo próprios.
- O editor não cria novos códigos de estado nem altera permissões por arraste. Não há aceite aqui para editar qualquer campo de qualquer card, executar condições escritas, dispensar conferências, reatribuir trabalho em massa ou automatizar os calendários, escalonamentos e comissões.
- Confirmar no fluxo integrado a aplicação de todos os elementos da prévia, inclusive TV, texto de checklist, etiqueta, campos obrigatórios, filtros de estado e nomes em relatórios. A contagem de uso cobre os registros conhecidos do servidor e não certifica dependências externas.

### Roteiro de aceite em ambiente isolado

O roteiro a seguir descreve a sequência de verificação. Os resultados individuais estão na seção seguinte. Registre resultado, evidência, versão e perfil sem incluir dados pessoais.

| Casos | Ação e critério de aceite |
|---|---|
| 01–04 | Em dois aparelhos, criar setor, fila e máquina prevista. Ativar, recarregar e comparar IDs. Renomear e ordenar. Cancelar uma exclusão e confirmar outra sem uso. Tentar remover com O.S. aberta. Inativar e restaurar quando permitido. |
| 05–09 | Distinguir ativos iguais e rejeitar vínculos ambíguos. Exercitar largura, manutenção, dado ausente e habilitação vencida. Filtrar um card em espera, mudar de O.S. e comprovar que nenhum card oculto foi movimentado. Levar o recorte ao acabamento e retornar à plotter. |
| 10–13 | Simular as quatro saídas, lona com compra paralela, adesivo com e sem instalação e decisão pendente. Na letra, separar máquinas e tintas e retirar uma peça. Confirmar bloqueio apenas nas dependências. Recusar ciclo, destino inválido e saída sem conferência. |
| 14–17 | Comparar o card de duas áreas e uma ordem antiga. Substituir JPG. Usar arraste e botão, toque duplo, cancelamento e retrabalho. Conferir eventos únicos e comparar passagem, equipe, acesso e valores antes e depois da edição cadastral. |
| 18–20 | Forçar conflito, conexão perdida, reenvio e restauração. Testar perfis também no servidor. Exercitar compra parcial, entrega compartilhada e instalação com conferência. Tratar pedido de vários itens como ensaio separado, fora do piloto. |
| 21–22 | Conferir 320, 390, 768, 1280 e 1366 px com nomes longos, fila vazia, muitos cards e vários JPGs. Medir alvos de toque de 44 px, teclado e rolagem. Abrir no quadro, entrar na ficha pelo atalho e voltar mantendo contexto. |

**Antes de publicar.** Registrar o resultado da suíte completa, build, distribuição e Kaizen na revisão final. Confirmar compatibilidade entre servidor, tela e cache. Fazer a implantação somente com autorização e verificar a leitura antes de ativar alterações internas. Se houver falha, interromper novas ativações. Para erro de configuração, comparar a revisão anterior e restaurá-la como rascunho. Para erro de software, retornar ao conjunto compatível de tela e servidor sob controle de versão, preservando os dados e a auditoria.

## Validação local da v209

Base de trabalho na v208 visual. A revisão anterior de planejamento contribuiu com a escolha por passagem, equipes, tintas, materiais, kits e saídas. A folha de estilos do Silk foi preservada. Não foram incorporadas as migrações de ampliação de carteira. O ambiente de teste usou dados fictícios, com o relógio e o transporte do servidor simulados.

### Perfis e implantação

O acesso pessoal da gestão pode reunir planejamento e administração na mesma sessão. A função do servidor usa `PCP_PLANEJADOR_ID` para indicar uma única pessoa. Confere o papel administrativo ativo, a conta pessoal e o vínculo atual e inequívoco com o RH. Sem indicação válida, a gestão permanece separada do planejamento. Contas anteriores de PCP continuam com seus acessos. O posto não recebe esse privilégio nem os dados completos do catálogo. O ambiente real ainda depende de publicação e indicação do responsável.

1. Depois da autorização, sincronizar a revisão com a base vigente e renovar a versão de cache se já estiver ocupada. Conferir a reserva, o último Deploy e a função do Painel antes de prosseguir.
2. Executar a verificação completa na base a publicar. Em ambiente isolado, confirmar por leitura que a consulta de candidatas continua restrita e o estado por empresa suporta as revisões. Não há alteração de esquema nesta entrega.
3. Implantar a função do servidor com o módulo de estrutura. Confirmar a versão implantada, configurar a indicação pessoal autorizada no servidor e verificar o perfil em leitura. Confirmar que o posto continua restrito. Só então publicar tela e cache. Não ativar um rascunho em nome do usuário.
4. Para reverter configuração, abrir Histórico, restaurar uma versão, revisar dependências e ativar como nova versão. Para reverter o software, interromper novas ativações e conferir se já existem ordens usando setores locais. Se houver, manter o leitor compatível, desativar a edição e tratar as ordens individualmente. Não voltar a um servidor incapaz de ler seus destinos. Com compatibilidade verificada, retornar à tela estável com novo cache e então à função anterior, preservando o estado e as evidências.

### Resultado individual dos 22 cenários

As evidências citam arquivos de teste na pasta `tests`, sem o prefixo `fluxo-` e o sufixo `.test.cjs`. A coluna de resultado descreve o ensaio feito, sem atestar operação em produção.

| Nº | Resultado | Evidência e limite |
|---|---|---|
| 01 | Passou em simulação | Inclusão de setor, fila e máquina. Releitura em segundo contexto de navegador contra o mesmo servidor simulado. |
| 02 | Passou para a identidade do cadastro | Renomeação e vínculo por ID em navegador. Ordem persistida no servidor e O.S. anterior preservada em estrutura e estrutura-integrada. O histórico textual de cada relatório antigo ainda exige amostragem. |
| 03 | Passou | Cancelar e confirmar exclusão de fila sem uso. A retirada acontece só ao ativar. |
| 04 | Passou no motor | estrutura bloqueia exclusão, mantém histórico e recupera versão como rascunho. |
| 05 | Passou no motor | estrutura aceita ativos do mesmo modelo por ID e rejeita vínculos repetidos, ambíguos ou incompatíveis. |
| 06 | Parcial | maquina-card e estrutura-integrada verificam largura, habilitação, fila prevista e manutenção. Revisar os limites técnicos de cada ativo com a produção antes da liberação. |
| 07 | Passou | Filtro Liberadas seguido de Impressão manteve o cartão visível correto. Evidência na validação de interface. |
| 08 | Passou | Troca de O.S. e seleção oculta verificadas no navegador e em maquina-card. |
| 09 | Passou | maquina-card testou retorno da etapa de recorte via Acabamento à plotter. |
| 10 | Passou | estrutura-integrada percorreu quatro saídas da lona, duas frentes com compras e conferência obrigatória. |
| 11 | Passou com dados simulados | produto208 separou retirada e serviço externo e evitou inferir instalação pela data. Campos dependem da consulta disponível. |
| 12 | Passou por partes | estrutura, maquina-card e kits208 verificaram pinturas distintas, seleção por passagem e falta de componente. O simulador bloqueou os ramos dependentes. Nenhuma letra real foi importada. |
| 13 | Passou | estrutura e estrutura-integrada rejeitaram ciclos, IDs inválidos, última etapa incompleta e tentativa de suprimir a conferência. |
| 14 | Passou | Modelo específico ocultou quantidade em uma etapa nova e preservou outra área e a ordem anterior. |
| 15 | Passou no motor | A suíte de pranchas verifica substituição, aprovação anterior e revisão pendente. |
| 16 | Passou por partes | Botão e arraste dependem da mesma permissão no posto. Reenvio, retrabalho e cancelamento foram exercitados com eventos fictícios. Falta ensaio de campo no tablet. |
| 17 | Passou | estrutura-api comparou o estado persistido antes e depois da gravação. Apenas catálogo, versão e trilhas foram alterados. |
| 18 | Passou em simulação | estrutura-api tratou versão concorrente, resposta perdida simulada por reenvio e idempotência. estrutura verificou restauração. |
| 19 | Passou | Chamadas diretas com gestão, PCP, aprovação, posto, vínculo inválido, sessão revogada e mapa reduzido. |
| 20 | Parcial | Dois itens com saídas e quantidades próprias em estrutura-integrada. Compras parciais, equipes, kits e retorno em ensaios separados. Entrega compartilhada de ponta a ponta e carteira multi-item real permanecem fora do piloto. |
| 21 | Passou no recorte medido | Navegador em 320, 390, 768, 1280 e 1366 px. Busca, teclado, toque, 100 cartões, seis JPGs e filas vazias. Medição dos controles amostrados, sem certificação universal de acessibilidade. |
| 22 | Passou | O quadro continua como entrada. Atalho direto de setores abre mapa autenticado e a edição administrativa fica separada. |

### Limites de uso

- Ao usar um processo, o servidor cria as tarefas e as dependências da versão conferida. A orientação escrita, o rótulo de etapa opcional e a sugestão de destino de retrabalho continuam sendo referências para o PCP. O procedimento de retorno já autorizado permanece em vigor.
- O cartão conserva identidade, alertas e ações protegidas. Obrigatoriedade visual sinaliza falta de dado. O checklist do modelo orienta o trabalho. A tela de TV usa o resumo existente e a prévia de aparência.
- O cadastro permite ordenar, duplicar, editar, inativar e recuperar as partes previstas. A definição de uma operação industrial nova, um calendário automático com feriados, regras adicionais de escala, filtros persistentes por usuário e o redesenho completo de todos os relatórios ainda precisam de desenvolvimento.
- A prévia local abre no navegador, usa memória temporária e impede conexões externas. Recarregar limpa o exemplo. A sessão real, dados operacionais e a integração efetiva com a infraestrutura do piloto ainda não foram validados nessa versão.

### Validação local da v209

- A verificação completa com `TZ=America/Sao_Paulo PCP_TEST_CONCURRENCY=4 npm run verificar` passou em 2.550 testes, sem falhas ou testes ignorados.
- `npm run build` gerou 68 arquivos. A distribuição passou em 30 testes. O recorte Kaizen passou em 341 e o de fluxo em 256. As contagens se sobrepõem.
- No Chromium, o ensaio com duas sessões isoladas cobriu 320, 390, 768, 1280 e 1366 px, incluindo 100 cartões e seis JPGs. Foram 35 salvamentos de rascunho e 25 ativações em memória, sem alterações operacionais reais.
- A prévia em HTML foi conferida separadamente em 390 e 1366 px. Recarregar reinicia a simulação.

# Piloto de Impressão e Acabamento · v204

## Objetivo do primeiro serviço

Acompanhar uma O.S. de adesivo ou lona com um item, desde a escolha da impressora até a conferência do acabamento. Manter o controle habitual em paralelo. O piloto tem histórico próprio, sem alterar a O.S. original, o estoque, o Mubi, a instalação ou a comissão.

## Preparar antes da primeira peça

1. A gestão entra com a conta pessoal do PCP e abre **Fluxo por setor → Acessos**. Confere no RH a pessoa que executará cada operação e quem vai conferir o acabamento.
2. Em **Máquinas**, confirmar a impressora disponível. Em **Habilitação de recurso**, indicar apenas o operador habilitado e a validade. Em **Liberar módulo**, conceder consulta e execução no setor de cada pessoa. Habilitar conferência para uma pessoa diferente da que fez o acabamento.
3. Em **Alçada de layout**, validar a pessoa e os destinos que ela pode aprovar. Usar conta pessoal com permissão no PCP. O crachá de posto permite só consultar e executar o trabalho atribuído.
4. Em **Aparelhos autorizados**, gerar um código por posto e selecionar o setor. Parear no próprio aparelho em **Entrar no posto com ID do RH** ou em `posto.html`. O código é de uso único. Revogar o aparelho se sair da fábrica ou mudar de responsável.

## Rodar a primeira O.S.

1. **PCP** abre **Fluxo por setor → Planejar O.S.** e confere item, medida, quantidade e prazo. Escolhe somente uma O.S. que precise dos dois setores. Em **Roteiro**, usar **Preparar roteiro** e **Gravar etapas**. O planejamento continua reversível pelo controle habitual até decidir a liberação. Evitar abrir uma segunda vez o mesmo serviço.
2. Em cada cartão, o PCP indica a pessoa e, para imprimir, a máquina compatível. Em **JPGs e aprovação**, envia as pranchas de produção e marca as operações destinatárias. O responsável revisa a versão e aprova cada destino autorizado. Só confirmar a liberação do roteiro depois das verificações da ficha.
3. **Impressão** entra no posto com o ID do RH, abre o cartão e vê o JPG aprovado. Usa **Finalizado** para passar à próxima fila ou **Retrabalho** para sinalizar um problema ao PCP. Havendo falha de rede, manter a aba aberta até o servidor confirmar o envio.
4. **Acabamento** repete o fluxo. A pessoa que confere verifica a peça pronta e registra o resultado no posto. A conferência encerra o percurso do piloto. A baixa comercial permanece no fluxo habitual.
5. **PCP** compara as três passagens no histórico, o tempo em espera, as quantidades e os motivos de retenção. Se a origem mudar, parar e verificar o espelho. Não repetir uma ordem para contornar um bloqueio.

## Limites técnicos

- As candidatas vêm de espelhos com identidade única em cada fonte, número, cliente, data, vendedor, valor e quantidade compatíveis. Só aparecem itens de quantidade inteira em produção, de origem Mubi, com ficha atualizada nos últimos 31 dias. Alterações ou perda da confirmação bloqueiam o avanço. Uma carteira com mais de duas horas sem atualização suspende a leitura operacional.
- A instalação cria estrutura vazia e privada. A adesão temporária é uma segunda migração, restrita à empresa e ao par de setores. Prazo técnico de 30 dias a partir da ativação. Repetir a migração não prorroga o prazo. Ausência, falha ou expiração da adesão impedem operar. A configuração de servidor PCP_FLUXO_ATIVO=0 também suspende o piloto. Preservar o histórico ao interromper.
- O ID individual é aceito apenas em aparelho autorizado, com troca de pessoa, prazo de sessão e restrição por tarefa. O operador encerra a sessão ao sair do posto. Não compartilhar o código de pareamento. As fotos são privadas.
- Validações isoladas com dados fictícios cobrem a migração repetida, permissões, concorrência, alteração de origem, troca de operador, JPGs, bloqueios, retrabalho e telas de 320 a 1536 px. A produção física só pode ser confirmada pela equipe que executar a peça.

## Cadastro na v205

Em **Acessos → Máquinas** consulte o vínculo de cada recurso com o setor. A gestão pode salvar o vínculo deixando a disponibilidade desmarcada. Só marque a disponibilidade após validar as condições. A habilitação vigente de cada operador é independente.

O catálogo exige uma referência única ao ativo no Patrimônio, setor IMP, situação de uso e modelo previsto. Se faltar uma referência ou houver divergência, conferir a origem. Os dois modelos de recorte aparecem no cadastro. A fila de impressão oferece apenas impressoras compatíveis com a operação. A rota do piloto continua com impressão, acabamento e conferência.

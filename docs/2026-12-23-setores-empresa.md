# Mapa de setores do PCP · v206

A decisão D-029 permite consultar todos os setores pela tela da gestão e do PCP. No endereço do PCP, o atalho `#setores` aguarda a entrada normal. Também se chega ao mapa por **Fluxo por setor → Setores**.

## Como ler

- Os 17 setores reproduzem os nomes ativos do Organograma Vivo em 23/12/2026. A lista desconsidera a entrada inativa de Montagem Externa e a categoria provisória “A classificar”.
- As 20 filas de apoio organizam processos e frentes do Patrimônio. Por exemplo, Compras é uma fila ligada ao trabalho de suprimentos. O catálogo é uma referência dessa data. Uma mudança posterior no organograma pede uma revisão da lista.
- Seis grupos organizam os cartões. A busca encontra áreas por nome, termos de trabalho e máquinas já vinculadas no piloto, mesmo sem acentos.
- Apenas Impressão e Acabamento recebem contagens de etapas abertas das O.S. visíveis no piloto. A contagem exclui etapas concluídas, canceladas e ordens encerradas. O tempo de espera vem da consulta existente. Um cartão representa uma etapa e uma O.S. pode ter várias etapas.
- As demais 35 entradas mostram “Só consulta” e uma descrição. Sem dados do piloto, o mapa omite o número de etapas e o tempo de espera. A eventual indicação de máquinas de recorte apenas informa o vínculo com Impressão.

## Limites e verificação

Na consulta de uma etapa pelo mapa, o PCP pode ler o detalhe e voltar ao setor. A edição continua no quadro de trabalho com as permissões existentes. O mapa não cria postos, não altera pessoas, máquinas ou roteiros e não abre O.S. Os seletores de produção mantêm os setores do piloto. Nenhuma função de servidor ou migração integra a mudança.

Os seis testes de `tests/fluxo-mapa.test.cjs` cobrem os perfis, a distinção entre setores e filas, as contagens, a busca, o atalho e o detalhe sem edição. Em Chromium com dados fictícios, foram verificados os perfis de gestão, PCP e posto em 320 e 1366 px. Em 375 e 1280 px, o atalho aguardou o acesso, exibiu uma etapa em espera, filtrou por máquina e voltou ao mapa sem enviar comandos de alteração.

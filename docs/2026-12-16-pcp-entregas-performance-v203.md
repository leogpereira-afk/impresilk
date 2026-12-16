# PCP v203 · Entregas e Performance

Registro de 16/12/2026. Mudanças na interface, sem migração, alteração de permissões ou publicação de funções do servidor.

## Entregas

A fila geral separa as baixas antigas com lançamento comprovado no servidor. A leitura exige número e identificador iguais, uma revisão posterior e uma marca de lançamento válida. Preserva pendências e edições locais quando a confirmação não é segura. O atalho de lançamento aguarda a leitura de um registro antigo. O histórico consultado fica em memória por até cinco minutos e pode ser atualizado na tela.

O detalhe do período distingue a data registrada no ERP da finalização no PCP. A média usa somente registros com valor conhecido, inclusive zero explícito. Duplicações do mesmo número com preços divergentes ficam sem valor confirmado. As parcelas de entregas parciais continuam separadas.

## Performance

O detalhamento da cobertura mostra o valor conferido antes das perdas e o que pontua depois delas. O rateio compara a soma das parcelas de equipes e de participantes avulsos com a soma individual. A origem da comissão e as diferenças de período do demonstrativo ficam identificadas. Valores com alerta de origem recebem tratamento consistente no relatório e nos cartões.

As correções de layout alcançam filtros, tabelas, ações de teclado e avisos ao ampliar a janela. Foram mantidas as regras de pontuação, o motor de comissão e os fechamentos.

## Verificação

- A suíte em `tests/painel-entregas-auditoria.test.cjs` usa 22 cenários fictícios, inclusive leitura interrompida, troca de perfil, edição local e entregas compartilhadas.
- Na simulação local da v203, passaram 2.294 testes em `npm run verificar`, 30 em `npm run test:dist` após `npm run build` e 341 em `npm run test:kaizen`.
- A prévia em Chromium usou dados fictícios, 1.404 combinações de filtros e períodos e 1.390 combinações de tela e largura. O ensaio de rateio preservou o total em centavos.
- A disponibilização pelo Pages segue o fluxo atual dos arquivos originais. Não integra a proposta separada de mudança no empacotamento.

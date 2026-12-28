# Navegação do PCP · 28/12/2026

Os botões do PCP acionam as abas já permitidas. A pesquisa de telas ignora acentos. O Fluxo por setor reaproveita a lista de cada posto. Mais abre a lista completa quando há mais de cinco destinos. Instalação e Ranking têm atalhos para as suas próprias seções. A versão de cache acompanha o pacote.

## Conferência local com dados fictícios

15 destinos da visão geral e 8 do exemplo de Fluxo por setor. Comparação de acessos em cinco perfis. Conferência das telas de instalação e ranking. Testes de regressão em tests/navegacao-217.test.cjs. O novo hash de equipe.js registra os atalhos de rolagem.

Chrome com janelas de 390 e 1366 px para o percurso completo e verificações
adicionais com 320, 430, 768, 844 e 1024 px. Conferir o destaque do botão,
rolar a área interna até o fim e voltar ao topo. Abrir Mais, fechar com Escape
e verificar o foco. No computador, fixar e recolher a lateral. Rodar
`npm run verificar` e `npm run build` antes da integração.

A validação local usa perfis simulados. A publicação exige autorização própria.

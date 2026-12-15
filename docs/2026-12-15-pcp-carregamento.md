# Abertura do PCP e sincronização

Revisão local v201 a partir da v200. Sem publicação e sem acesso a dados reais.

## Como conferir a entrega

Use Node 22.13 ou mais recente e um clone com o histórico completo para os testes de compatibilidade.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run verificar
node scripts/subir-versao.cjs
npm run build
npm run test:dist
```

O empacotador copia os recursos públicos para `dist/`, compacta cada arquivo de código e de estilo separadamente e escreve no service worker os resumos SHA-256 dos arquivos finais. Os nomes das funções globais são preservados. Os testes de sincronização rodam também contra a saída compactada.

A página e o instalador offline usam os mesmos endereços versionados. Quando o navegador oferece verificação de integridade, o instalador pode reutilizar o que a página acabou de baixar. Os recursos sem versão continuam pedindo renovação ao servidor. Se o lote falhar, o instalador verifica o cache HTTP local e força nova transferência dos recursos divergentes ou ausentes. A gravação é atômica. Se faltar um recurso obrigatório após repetir, a versão funcional anterior continua ativa. A versão sem empacotamento mantém a renovação integral.

O histórico passa a montar um índice de O.S. locais a cada resposta, preservando edições durante a paginação. A sincronização e o histórico pedem `semTotal: true` porque não exibem o total global. O servidor continua retornando a contagem exata para o botão Verificar e para versões antigas.

## Resultados locais

A comparação usa os corpos das respostas do servidor local com gzip 6 e WebP original. Os totais incluem a primeira abertura e a carga posterior do modo offline. O teste do Chrome usa 390 × 844, perfil novo e dados fictícios.

| Entrada | v200 | v201 | Redução |
|---|---:|---:|---:|
| Gestão | 2.638.578 B | 1.340.246 B | 49,2% |
| Equipe | 1.941.831 B | 1.337.613 B | 31,1% |

As duas entradas abriram sem rede. O ensaio verificou o conteúdo dos 63 itens, a preservação da fila e da O.S. local, o cache de outro aplicativo, uma resposta divergente, a atualização entre versões e uma atualização interrompida. A falha de atualização deixou a versão anterior disponível.

Em 31 pares com 700 ordens locais sintéticas e 740 resultados de histórico em cinco páginas, as leituras do perfil caíram de 740 para 5 com listas idênticas. O tempo de CPU local não estima a latência do servidor ou da conexão de campo.

## Antes de publicar

O fluxo de publicação é protegido pelo protocolo do projeto. A integração dos comandos de empacotamento e validação ao GitHub Pages está em `docs/patches/pcp-empacotar-pages.patch` para aprovação pelo dono. O trecho foi aplicado e executado em uma cópia descartável e gerou o mesmo pacote local. Sem essa integração o fluxo atual copia os originais e mantém a carga integral do cache offline.

Conferir a vez e a versão na origem antes de publicar. A mudança do servidor está em `pcp-sync`, sem migração. Publicar o servidor antes da interface seguindo o procedimento do repositório. Confirmar no site publicado a versão, a saída compactada e o mapa de integridade. O ensaio local não usou contas reais nem publicou o pacote.

# PCP v202 | Retomada de ordens no aparelho

Em 15/12/2026 a direção autorizou a publicação da revisão de desempenho e salvamentos. Os ensaios desta revisão usaram dados fictícios. O servidor do PCP, as regras de comissões, os registros da empresa e os fluxos de publicação continuam inalterados.

## Quando atualizar

Sincronize as edições e fotos no aparelho e perfil de origem. Confira a lista antes de trocar de conta ou aparelho. Preserve os dados locais até confirmar no destino. Em caso de erro, mantenha a aba aberta e a conexão ativa para conferir a fila.

- As edições da v202 que já entraram na fila podem ser retomadas no perfil que as registrou. A montagem continua sem acesso aos dados da gestão. A gestão pode concluir o envio da montagem na reautorização do aparelho.
- As filas antigas não identificam o autor. Se a troca de versão ocorrer durante uma edição da v201, a cópia da lista pode estar anterior ao conteúdo da fila. A ficha editável espera a sincronização e a atualização da lista sem atribuir a anotação a outro perfil. A consulta pode exibir a cópia anterior até essa confirmação.
- A fila também é conferida durante o salvamento. Uma edição sem autoria confirmada impede a substituição pela versão do lote. Se houver recusa ao fechar, o rascunho continua na ficha para conferência. Antes de recarregar copie qualquer texto que ainda esteja apenas no editor.

## Testar em ambiente isolado

Use Node 24 e execute `PCP_TEST_CONCURRENCY=2 npm run verificar` para limitar o uso de CPU. O parâmetro é opcional. O ensaio do ERP usa servidor local. Execute também `npm run build`, `npm run test:dist` e `node scripts/subir-versao.cjs`.

No navegador com serviços simulados e sem acesso a contas reais, instale a v201 e deixe uma alteração e uma foto na fila. Simule a entrega da configuração antiga junto às páginas novas. A instalação da v202 deve falhar sem remover a v201. Corrija a resposta e atualize novamente. Desligue a rede, confira a fila, o arquivo e o funcionamento de outras fichas. Ao reabrir a conexão simulada, confira uma transmissão por operação, inclusive após nova tentativa. Repita a troca no mesmo instante de uma edição e confira os avisos do celular e da gestão, a gravação pelo lote e a leitura após sincronizar. Confira as alterações da v202 ao fechar e reabrir a aba em seguida.

O site original confere a versão da configuração e das páginas antes de ativar o cache novo. O empacotamento com verificação de cada arquivo por SHA-256 continua em proposta separada. Para desfazer a mudança de interface, conserve as filas de edição e fotos, reconcilie os recibos no perfil original e teste a compatibilidade com a identificação das pendências antes de preparar uma versão superior de cache.

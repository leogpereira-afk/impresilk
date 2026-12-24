'use strict';
// Cartões fictícios e sem conexão. A orientação não autoriza nenhuma operação.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
const f={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){}};
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{cartao,ficha212,ui});})();'),f);
const guia=(setorId,sinais={})=>f.ficha212({setorId,...sinais});

test('Orientação nativa fechada, fora dos botões e sem comandos ou dados de pessoas',()=>{
 const t={id:'x',osId:'o',itemId:'i',nome:'Imprimir',estado:'fila',grupo:'Produção',qtd:1,setorId:'impressao',tempo:{},destino:[]};
 const s={piloto:true,os:[{id:'o',numero:'A'}],tarefas:[t],setores:[],pranchas:[]};
 for(const ctx of [{pcp:true},{gestao:true},{posto:true,executar:['x']}]){
  Object.assign(f.ui,{s,ctx:{id:'pessoa',...ctx}});
  const antes=JSON.stringify(s),html=f.cartao(t,!!ctx.posto);
  A.match(html,/<\/button><details class="fx-ficha212"><summary>O que conferir<\/summary>/);
  A.match(html,/data-fx="layout211"/);
  if(ctx.posto)A.match(html,/data-fx="finalizar"/);
  A.equal(JSON.stringify(s),antes);
 }
 const oculta=guia('cfg-1',{nome:'<script>privado',motivo:'segredo',lote:'interno',estado:'espera'});
 A.doesNotMatch(oculta,/privado|segredo|interno|script|data-fx|<button|<input|<a /);
});
test('Mesmo setor de impressão distingue impressão, recorte e conferência do produto',()=>{
 A.match(guia('impressao'),/layout de produção/);
 A.match(guia('impressao',{usoRecurso:'recorte'}),/tipo de corte/);
 A.match(guia('impressao',{nome:'Recortar o contorno'}),/tipo de corte/);
 A.match(guia('impressao',{conferencia:true}),/volumes e destino/);
 A.match(guia('acabamento'),/bordas/);
 A.match(guia('projetos'),/revisão do layout/);
});
test('Letras não pressupõem eletricidade, inclusive na área agrupada de montagem',()=>{
 A.doesNotMatch(guia('letras',{nome:'Montagem de placa sem luz'}),/iluminação|testes/);
 A.match(guia('letras',{area210:'corpo'}),/profundidade/);
 A.match(guia('letras',{area210:'montagem-letras'}),/gabarito/);
 A.match(guia('eletrica',{area210:'letras'}),/placa e das letras separadamente.*antes e depois/);
 A.match(guia('eletrica',{area210:'letras',conferencia:true}),/volumes e destino/);
});
test('Compras, almoxarifado, expedição e retirada preservam finalidades distintas',()=>{
 A.match(guia('compras',{area210:'suprimentos'}),/fornecedor/);
 A.match(guia('recebimento',{area210:'suprimentos'}),/material recebido/);
 A.match(guia('suprimentos'),/reservas/);
 A.match(guia('expedicao'),/volumes numerados/);
 A.match(guia('triagem',{area210:'expedicao',saida:'retirada'}),/comprovante da retirada/);
});
test('A mesma saída de instalação tem lembretes diferentes por etapa',()=>{
 const c=extras=>guia('instalacao',{saida:'instalacao',...extras});
 A.match(c({nome:'Programar instalação'}),/horário.*acesso.*veículo.*carga/);
 A.match(c({nome:'Instalar no local'}),/layout de instalação.*fixação/);
 A.match(c({nome:'Conferir instalação',conferencia:true}),/fotos.*aceite.*retorno/);
 A.doesNotMatch(c({nome:'Instalar no local'}),/fotos|aceite/);
});
test('Espera e retrabalho acrescentam orientações fixas sem expor o texto do motivo',()=>{
 const espera=sinais=>guia('impressao',{estado:'espera',...sinais});
 A.match(espera({estadoPrancha:'Falta prancha'}),/revisão do JPG/);
 A.match(espera({motivo:'Falta material de amostra'}),/almoxarifado/);
 A.doesNotMatch(espera({motivo:'Falta material de amostra'}),/amostra/);
 A.match(espera({motivo:'Máquina indisponível'}),/habilitação/);
 A.match(guia('acabamento',{estado:'retrabalho'}),/reinspeção.*bordas/);
 A.match(guia('acabamento',{refazer:1}),/reinspeção/);
});

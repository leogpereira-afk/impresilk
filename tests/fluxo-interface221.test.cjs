'use strict';
// Dados fictícios. A rede e o envio são substituídos em memória.
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const fonte=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const numero='18',versao=2,agora=Date.parse('2028-01-04T12:00:00Z');
function resposta(mais={}){
 return {numero,versao,consultado:true,assinatura:'apenas-teste',podeDestravar:true,
  motivo:'Itens diferentes',proximo:'Verifique a origem.',cliente:'<cliente>',prazo:'2028-09-08',
  pcp:[{nome:'Placa',qtd:1},{nome:'Placa',qtd:1}],mubi:[{nome:'<produto>',qtd:1,agrupado:true},{nome:'Placa',qtd:1}],
  pares:[{linha:1,opcoes:[1,2]},{linha:2,opcoes:[1,2]}],aviso:'<mensagem>',
  historico:[{autor:'<nome>',justificativa:'<motivo>',em:agora}],...mais};
}
function ensaio(){
 const f={window:{},document:{body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}},
  location:{protocol:'https:',hostname:'teste.invalid'},navigator:{onLine:true},setInterval(){},confirm:()=>true};
 vm.runInNewContext(fonte.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,linhaBloqueada212,detalhe221,topoItem211,roteiro,cartaoDisponivel211,associacoes221,abrirBloqueio221,historico,simular(d,ler,gravar){raiz={querySelector:()=>d};conteudo={querySelector:()=>null};request=ler;executar=gravar;aviso=()=>{}}});})();'),f);
 const ctx={agora,pcp:true},linha={numero,codigo:'item',motivo:'Itens diferentes',proximo:'Verifique a origem.'};
 const s={piloto:true,oficina210:[],versao,os:[],tarefas:[],pedidos:[],fontes:{bloqueios212:{em:agora,linhas:[linha]}}};
 Object.assign(f.ui,{s,ctx});
 const salvar={},acoes={},sync={},status={classList:{toggle(){}},scrollIntoView(){}};
 const form={isConnected:true,elements:{justificativa:{value:'Itens revisados'}},querySelector:q=>q==="[type=submit]"?salvar:null,querySelectorAll:()=>[{value:'2'},{value:'1'}]};
 const caixa={isConnected:true,setAttribute(){},removeAttribute(){},replaceChildren(){this.innerHTML=''},firstElementChild:{},querySelector:q=>q==='[data-sinc221]'?sync:form};
 sync.focus=()=>{};
 const d={open:false,setAttribute(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},
  querySelector:q=>q==='.b221-corpo'?caixa:q==='.b221-status'?status:acoes};
 const consultas=[],envios=[];
 f.simular(d,async b=>{consultas.push(b);return f.resolver?f.resolver(b):resposta({consultado:b.consultar})},async cmd=>{envios.push(cmd)});
 return {f,s,ctx,linha,d,caixa,sync,form,consultas,envios,status,enviar:()=>form.onsubmit({preventDefault(){}})};
}
const proximo=()=>new Promise(r=>setImmediate(r));
test('A fila oferece somente o botão nativo de consulta da O.S. e escapa dados no detalhe e no histórico',()=>{
 const {f,linha,ctx,s}=ensaio();
 const card=f.linhaBloqueada212({...linha,cliente:'Privado',valor:981});
 A.match(card,/<button type="button"[^>]+aria-haspopup="dialog"[^>]+data-fx="bloqueio221" data-key="18"/);
 A.doesNotMatch(card,/Privado|981|data-destravar221/);
 const html=f.detalhe221(resposta(),ctx);
 A.match(html,/Agrupado/);A.match(html,/&lt;produto&gt;/);A.match(html,/&lt;motivo&gt;/);
 A.doesNotMatch(html,/<cliente>|<mensagem>|<nome>|<produto>|<motivo>/);
 s.historico=[{acao:'os.destravar221',alvo:'O.S. 18',por:'exemplo',autor:'<nome>',em:agora,versao,justificativa:'<motivo>'}];
 A.match(f.historico(),/Desbloqueio para planejamento · O.S. 18.*Quem · &lt;nome&gt; · ID do RH exemplo.*&lt;motivo&gt;/);
 ctx.posto=true;A.doesNotMatch(f.historico(),/motivo|exemplo|nome/);
});
test('Posto, leitura sem alçada ou sem assinatura atual não oferecem formulário de desbloqueio',()=>{
 const {f,ctx,consultas}=ensaio();
 for(const perfil of [{posto:true,pcp:true},{gestao:true},{}])A.doesNotMatch(f.detalhe221(resposta(),perfil),/data-destravar221/);
 for(const r of [{consultado:false},{assinatura:''},{podeDestravar:false}])A.doesNotMatch(f.detalhe221(resposta(r),ctx),/data-destravar221/);
 f.abrirBloqueio221('999',{});ctx.posto=true;f.abrirBloqueio221(numero,{});
 A.equal(consultas.length,0);
});
test('O PCP escolhe os vínculos, sem pré-seleção por ordem nem cópias da mesma linha',()=>{
 const {f,ctx}=ensaio(),r=resposta(),html=f.detalhe221(r,ctx);
 A.equal((html.match(/<select required data-vinculo221>/g)||[]).length,2);
 A.doesNotMatch(html,/selected/);
 A.throws(()=>f.associacoes221(r,['1','1']),/duas vezes/);
 A.throws(()=>f.associacoes221(r,['','1']),/Escolha/);
 A.throws(()=>f.associacoes221(r,['3','1']),/Escolha/);
 A.equal(f.associacoes221(resposta({pares:[]}),[]).length,0);
});
test('Abertura, sincronização, justificativa, cancelamento e confirmação única são independentes',async()=>{
 const {f,d,caixa,sync,form,consultas,envios,enviar}=ensaio();
 f.abrirBloqueio221(numero,{});await proximo();
 A.ok(d.open);A.doesNotMatch(caixa.innerHTML,/data-destravar221/);
 await sync.onclick();
 A.match(caixa.innerHTML,/data-destravar221/);
 A.deepEqual(consultas.map(x=>[x.op,x.numero,x.versao,x.consultar]),[['conferir221',numero,versao,false],['conferir221',numero,versao,true]]);
 form.elements.justificativa.value='   ok      ';await enviar();
 form.elements.justificativa.value='  Conferência do item  ';f.confirm=()=>false;await enviar();A.equal(envios.length,0);
 f.confirm=()=>true;await Promise.all([enviar(),enviar()]);
 A.equal(d.open,false);
 A.deepEqual(JSON.parse(JSON.stringify(envios)),[{tipo:'os.destravar221',numero,assinatura:'apenas-teste',justificativa:'Conferência do item',vinculos:[{linha:1,mubi:2},{linha:2,mubi:1}]}]);
});
test('Não exibe resposta tardia, de outra ordem ou de versão substituída e não grava após perder o acesso',async()=>{
 for(const efeito of ['fechar','trocar','revisao','permissao']){
  const {f,d,s,ctx,caixa,envios,enviar,sync}=ensaio();
  if(efeito==='trocar')f.resolver=()=>resposta({numero:'99'});
  f.abrirBloqueio221(numero,{});
  if(efeito==='fechar')d.close();
  if(efeito==='revisao')s.versao++;
  await proximo();
  if(efeito==='permissao'){await sync.onclick();ctx.pcp=false;await enviar()}
  else A.doesNotMatch(caixa.innerHTML,/&lt;cliente&gt;|data-destravar221/);
  A.equal(envios.length,0);
 }
});


test('Componentes de um conjunto permanecem dentro do item pai e o detalhe permite inspecionar a composição',()=>{
 const {f,ctx}=ensaio(),componentes=[{nome:'Peça clara',qtd:3},{nome:'<peça escura>',qtd:5}];
 const r=resposta({mubi:[{nome:'Kit',qtd:1,agrupado:true,componentes}],pares:[]});
 const html=f.detalhe221(r,ctx);
 A.match(html,/Mubi <span[^>]*>1<\/span>/);
 for(const trecho of [html,f.topoItem211({numero},{nome:'Kit',qtd:1,contexto:{componentes221:componentes}}, {})]){
  A.match(trecho,/Componentes do conjunto · 2/);
  A.match(trecho,/3 un. · Peça clara/);A.match(trecho,/5 un. · &lt;peça escura&gt;/);
 }
});
test('Fechar a conferência depois de sincronizar não grava uma decisão',async()=>{
 const {f,d,sync,envios}=ensaio();
 f.abrirBloqueio221(numero,{});await proximo();await sync.onclick();d.close();
 A.equal(envios.length,0);
});

test('Um bloqueio de origem protegida não faz consulta individual nem permite gravar',()=>{
 const {f,ctx}=ensaio();
 const html=f.detalhe221(resposta({podeSincronizar:false,podeDestravar:false,consultado:false}),ctx);
 A.match(html,/data-sinc221 hidden/);A.match(html,/Bloqueio protegido/);
 A.doesNotMatch(html,/data-destravar221/);
});

test('Candidata sem ficha aparece para o planejamento e não oferece liberação de produção',()=>{
 const {f,ctx,s}=ensaio();
 const candidato={numero,id:'fila',origemId:'ficha',itens:[{id:'a',nome:'Peça',qtd:1}],somentePlano221:true};
 s.pedidos=[candidato];
 A.match(f.cartaoDisponivel211(candidato,ctx,true,true),/Só planejamento · aguarda ficha/);
 const ordem={id:'ordem',numero,itens:candidato.itens,origemId:candidato.origemId};
 const etapas=[{itemId:'a',id:'etapa',estado:'prevista',nome:'Imprimir'}];
 const html=f.roteiro(etapas,ordem);
 A.match(html,/Aguarde a confirmação da ficha/);
 A.doesNotMatch(html,/os.liberar/);
 candidato.somentePlano221=false;
 A.match(f.roteiro(etapas,ordem),/os.liberar/);
});

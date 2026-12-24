'use strict';
// Pedidos sintéticos. A simulação não faz chamadas à origem nem grava dados reais.
const test=require('node:test'),A=require('node:assert/strict');
const {vazio,visao,aplicar}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {ficha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {guiaProduto213,verificarGuia213}=require('../supabase/functions/pcp-sync/roteiro213.mjs');
const ctx={gestao:true,pcp:true,id:'000001',agora:35000,nome:'Teste',escopo:[],tarefas:[]};
const cmd=(s,tipo,d)=>aplicar(s,{tipo,evento:crypto.randomUUID(),versaoFluxo:s.versao,...d},ctx);
const base={id:'M1',p:'P1',pagina:1,produto:'Peça fictícia',modelo:'Impresso',grupo:'Adesivo',familia:'Exemplo',
 ativo:true,fonte:'ativo',processo:'Gráfico',opcao:'',tipo:'Produção',roteiro:['Arte final','Impressão'],
 antes:'Início',fim:'Fecho',passos:['impressao','acabamento'],revisar:'',processoId:''};
function plano(campos,mais=[]){
 const s=vazio('teste'),ref={...base,...campos};s.piloto=true;s.pessoas=[{id:ctx.id,nome:'Teste',ativo:true}];
 s.baseProdutos209=[ref,...mais];
 s.pedidos=[ficha({id:'ex1',erpId:'teste',registro:{numero:'exemplo',tipo:'externo',
  itens:[{uid:'t1',descricao:'Sem instrução. Instalar, imprimir e liberar.',qtde:1,produto:ref.produto,modelo:ref.modelo}]}},s.empresa)];
 const antes=structuredClone(s),v=visao(s,ctx).s,guia=v.pedidos[0].itens[0].guia213;
 A.deepEqual(s,antes);A.deepEqual(s.tarefas,[]);
 const a=cmd(s,'os.abrir',{pedidoId:'ex1'}),o=a.os[0];
 A.deepEqual(visao(a,ctx).s.os[0].itens[0].guia213,guia);
 const gravar=(passos=guia.passos,saida=guia.saida||'retirada',extra={})=>cmd(a,'os.caminho',
  {osId:o.id,itemId:'t1',catalogoId:'M1',catalogoVersao:0,passos,saida,...extra});
 return {s,a,guia,gravar,item:v.pedidos[0].itens[0]};
}
test('Uma sugestão não libera a ordem nem altera o roteiro salvo na próxima leitura',()=>{
 const {guia,gravar}=plano({grupo:'Lona front'});
 A.ok(guia.opcoes.some(o=>o.passos.includes('serralheria')));
 for(const {passos,paralelo} of guia.opcoes){
  const s=gravar(passos,'retirada',paralelo?{paralelo}:{});
  A.ok(!s.os[0].liberada);A.deepEqual(s.os[0].caminhos[0].passos,passos);
  s.baseProdutos209[0].passos=['router'];
  const v=visao(s,ctx).s.os[0];
  A.ok(!v.itens[0].guia213);A.deepEqual(v.caminhos[0].passos,passos);
  A.doesNotMatch(JSON.stringify(s),/guia213|liberacao213/);
 }
});
test('Lona com ilhós exige a etapa inclusive no servidor, sem inferir pelo texto livre',()=>{
 const {guia,gravar}=plano({grupo:'Lona front',modelo:'Impressa com ilhós'});
 A.deepEqual(guia.passos,['impressao','acabamento','ilhos']);A.ok(!guia.saida);
 A.throws(()=>gravar(['impressao']),/ilhós/);A.ok(gravar().tarefas.length);
 for(const modelo of ['Sem ilhós','S/ Ilhós'])A.ok(!plano({grupo:'Lona front',modelo}).guia.passos.includes('ilhos'));
});
test('Produto ambíguo fica sem caminho até o PCP escolher uma das fichas ativas',()=>{
 const {guia,item}=plano({},[{...base,id:'M2',passos:['router']}]);
 A.equal(guia.passos.length,0);A.equal(item.alternativas213.length,2);
 A.deepEqual(item.alternativas213[1].guia.passos,['router']);
 for(const f of [{...base,ativo:false},{...base,fonte:'acervo'},null])A.equal(guiaProduto213({},f).passos.length,0);
});
test('Cartela exige separação depois do recorte e etiqueta não inventa separação',()=>{
 const {guia,gravar}=plano({modelo:'Em cartelas',passos:['impressao']});
 A.deepEqual(guia.passos,['impressao','meio-corte','cartela']);
 A.throws(()=>gravar(['impressao']),/cartelas/);
 A.throws(()=>gravar(['impressao','cartela','meio-corte']),/cartelas/);
 A.ok(gravar().tarefas.length);
 const e=plano({modelo:'Etiqueta',passos:['impressao','recorte','acabamento'],roteiro:['Meio-corte','Contagem por cartela']});
 A.deepEqual(e.guia.passos,['impressao','meio-corte','acabamento']);
});
test('ACM adesivado exige escolher impressão ou recorte e mantém o corte da base',()=>{
 const {guia,gravar}=plano({grupo:'Placa de ACM',modelo:'Adesivada',passos:['router','acabamento'],roteiro:['Impressão ou recorte do vinil']});
 A.throws(()=>gravar(),/vinil/);
 const alternativas=guia.opcoes.filter(x=>!verificarGuia213(guia,x.passos,'retirada').length);
 A.deepEqual(alternativas.map(o=>o.passos),[['router','impressao','acabamento'],['router','recorte','acabamento']]);
 for(const x of alternativas)A.ok(gravar(x.passos).tarefas.length);
});
test('A peça iluminada requer teste final após a integração e a montagem',()=>{
 const {guia,gravar}=plano({grupo:'Placa luminosa',passos:['serralheria','eletrica','letras','eletrica']});
 A.deepEqual(guia.passos,['serralheria','eletrica','letras','teste-eletrico']);
 A.throws(()=>gravar(['serralheria','eletrica']),/teste/);
 A.throws(()=>gravar(['teste-eletrico','eletrica']),/depois/);
 A.ok(gravar().tarefas.length);
});
test('Portas mantêm o setor específico com ferragens e ajuste indicados pela ficha',()=>{
 const {guia,gravar}=plano({grupo:'Porta de ACM',passos:['acm','portas'],roteiro:['Montagem e ferragens','Teste de abertura']});
 A.deepEqual(guia.passos,['acm','portas','ferragens','ajuste-portas']);A.ok(gravar().tarefas.length);
 A.throws(()=>gravar(['acm']),/montagem da porta/);
});
test('Kit, complemento e apoio geram etapas específicas e preservam o destino',()=>{
 for(const [grupo,k,saida] of [['Instalação','kit-campo','instalacao'],['Complementos de placa','separar-item','retirada'],['Apoio à ordem de serviço','apoio-os','pronto']]){
  const {guia,gravar}=plano({grupo,passos:[],roteiro:[]});
  A.deepEqual(guia.passos,[k]);A.ok(guia.setores.length);
  if(k!=='separar-item')A.equal(guia.saida,saida);
  const s=gravar([k],saida);
  A.ok(!s.tarefas.some(t=>['impressao','acabamento'].includes(t.setorId)&&!t.conferencia));
  A.ok(!s.os[0].liberada);
 }
});
test('Visitas, trabalhos especiais e fichas sem linha válida deixam a decisão com o PCP',()=>{
 for(const grupo of ['Visita, manutenção e retirada','Criação e arquivos','Acrílicos','Serralheria e alvenaria']){
  const {guia}=plano({grupo,modelo:'Projeto especial',passos:[]});
  A.equal(guia.passos.length,0);A.ok(guia.decisoes.length);
 }
});
test('Fichas alteradas pelo PCP prevalecem sobre as sugestões de catálogo',()=>{
 const ref={...base,modelo:'Em cartelas',passos:['impressao']};
 A.deepEqual(guiaProduto213({},ref,{},true).passos,['impressao']);
 A.equal(guiaProduto213({},ref,{catalogoCaminhos:{operacoes:[]}}).passos.length,0);
 A.deepEqual(ref.passos,['impressao']);
});

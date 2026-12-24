'use strict';
// Fichas, setores, O.S. e perfis inteiramente fictícios.
const test=require('node:test'),A=require('node:assert/strict');
const {aplicar,vazio,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {base,impacto}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const ctx={id:'000001',nome:'Teste',gestao:true,pcp:true,agora:25000,escopo:[],tarefas:[]};
const produto={id:'F1',fonte:'ativo',ativo:true,grupo:'Peças de teste',familia:'Exemplo',produto:'Peça',modelo:'Tipo A',
 processo:'',opcao:'',tipo:'',antes:'',fim:'',revisar:'',roteiro:['Verificar'],passos:['router'],processoId:''};
const modeloId='modelo-corte-direto';
const cmd=(s,tipo,args)=>aplicar(s,{tipo,versaoFluxo:s.versao,evento:'comando-'+s.versao,...args},ctx);
function origem(ficha=produto){
 const s=vazio('teste');s.piloto=true;
 s.pessoas=[{id:ctx.id,ativo:true}];s.baseProdutos209=[ficha];
 s.pedidos=[{id:'origem',origemId:'origem',numero:'Exemplo',empresa:s.empresa,itens:[{id:'item',qtd:1,nome:'Exemplo',contexto:{produto:ficha.produto,modelo:ficha.modelo}}]}];
 return cmd(s,'os.abrir',{pedidoId:'origem'});
}
function configurar(passos,saida){
 const cat=base(),p=cat.processos.find(x=>x.id===modeloId);
 p.saida=saida;
 p.etapas=passos.map((operacao,i)=>({...p.etapas[0],id:'e'+i,nome:'Operação '+i,operacao,
  setor:cat.operacoes.find(k=>k.id===operacao).setorId,depende:i?['e'+(i-1)]:[]}));
 return cat;
}
const ativar=(s,catalogo)=>cmd(cmd(s,'estrutura.salvar',{catalogo,versao:0}),'estrutura.ativar',{versao:1,confirmar:true});
const planejar=(s,passos,saida)=>cmd(s,passos?'os.caminho':'os.modelo',{osId:s.os[0].id,itemId:'item',...(passos?{passos,saida}:{modeloId,revisao:s.estrutura.ativa.versao})});
test('A prévia identifica o setor personalizado do processo efetivo, inclusive fora do mapa',()=>{
 for(const mapa of [true,false]){
  const cat=configurar(['router'],'pronto');
  cat.setores.push({id:'cfg-especial',nome:'Oficina especial',tipo:'setor',grupo:'Produção',mapa,planejamento:true});
  cat.processos.find(p=>p.id===modeloId).etapas[0].setor='cfg-especial';
  cat.fichas=[{...produto,processoId:modeloId}];
  const s=ativar(origem(),cat),v=visao(s,ctx).s;
  for(const o of [v.pedidos[0],v.os[0]])A.equal(o.itens[0].guia213.setores[0],'Oficina especial');
  A.equal(planejar(s).tarefas[0].setorId,'cfg-especial');
 }
});
test('Configurações apontam kits e apoios misturados e saídas incompatíveis antes da ativação',()=>{
 const s=origem();
 for(const [passos,saida] of [[['kit-campo'],'retirada'],[['apoio-os'],'entrega'],[['kit-campo','router'],'instalacao'],[['router','apoio-os'],'pronto']]){
  const cat=configurar(passos,saida);
  A.match(impacto(s,cat).problemas.join(' '),/única operação/);
  if(passos.length>1){
   const ficha=base();ficha.fichas=[{...produto,passos}];
   A.match(impacto(s,ficha).problemas.join(' '),/única operação/);
  }
 }
});
test('Operação avulsa exige ficha compatível mesmo por modelo e sem catálogo disponível',()=>{
 for(const [op,saida] of [['kit-campo','instalacao'],['apoio-os','pronto'],['separar-item','retirada']]){
  const cat=configurar([op],saida),s=ativar(origem(),cat);
  for(const comBase of [true,false]){
   if(!comBase)delete s.baseProdutos209;
   A.throws(()=>planejar(s),/avulsa/);
   A.throws(()=>planejar(s,[op],saida),/avulsa/);
   A.equal(s.tarefas.length,0);
  }
 }
});
test('O roteiro manual e o modelo vinculado usam a mesma operação avulsa e a mesma saída',()=>{
 for(const [op,grupo,saida] of [['kit-campo','Instalação','instalacao'],['apoio-os','Apoio à ordem de serviço','pronto']]){
  const f={...produto,grupo,passos:[]},cat=configurar([op],saida);
  cat.fichas=[{...f,processoId:modeloId}];
  const s=ativar(origem(f),cat),guia=visao(s,ctx).s.os[0].itens[0].guia213;
  A.equal(guia.saida,saida);
  A.deepEqual(guia.passos,[op]);
  A.deepEqual(planejar(s).tarefas.map(t=>t.nome).slice(1),planejar(s,[op],saida).tarefas.map(t=>t.nome).slice(1));
  A.throws(()=>planejar(s,['router'],saida),/kit|conferência administrativa/);
 }
});
test('Separação com produção mantém a conferência de produção e não permite omitir toda a fabricação',()=>{
 const cat=configurar(['separar-item','router'],'pronto');
 cat.fichas=[{...produto,processoId:modeloId}];
 const s=ativar(origem(),cat);
 A.equal(planejar(s).tarefas.at(-1).nome,'Conferir produção');
 A.throws(()=>planejar(s,['separar-item'],'pronto'),/avulsa/);
});
test('Um modelo de apoio não dispensa a exigência de impressão ou recorte do vinil',()=>{
 const cat=configurar(['apoio-os'],'pronto');
 cat.fichas=[{...produto,processoId:modeloId,roteiro:['Impressão ou recorte']}];
 const s=ativar(origem(),cat);
 A.throws(()=>planejar(s),/vinil/);
});

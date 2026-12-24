import {avulsas213,erroAvulsa213,guiaProduto213,verificarGuia213} from './roteiro213.mjs';
// Cadastro interno. A base privada nunca integra o pacote do site.
function exigir(ok,msg,status=400){if(!ok)throw Object.assign(new Error(msg),{status})}
const fontes=['ativo','guia','acervo','estudo'];
const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
function par(r){
 const x=normal(r.produto),y=normal(r.modelo);
 return x&&y?JSON.stringify([x,y]):'';
}
export function juntar(base,edicoes=[]){
 const mapa=new Map(base.map(x=>[x.id,x]));
 for(const x of edicoes)mapa.set(x.id,x);
 return [...mapa.values()];
}
function palavra(s,max=120,obrig=false){
 exigir(typeof s==='string'&&s.length<=max&&!/[\x00-\x1f<>{}]/.test(s)&&(!obrig||s.trim()),'Confira os campos de texto do produto.');
 return s.trim();
}
export function normalizarFichas(base,edicoes=[],ops){
 exigir(Array.isArray(edicoes)&&edicoes.length<=800,'Limite de alterações no catálogo excedido.');
 if(!edicoes.length)return [];
 exigir(base?.length,'Base de produtos indisponível. Atualize a página.',503);
 const originais=new Map(base.map(r=>[r.id,r])),ids=new Set();
 return edicoes.map(f=>{
  const x=originais.get(f?.id);
  exigir(f&&typeof f.id==='string'&&(x||/^cfg-prod-[a-zA-Z0-9-]{1,55}$/.test(f.id))&&!ids.has(f.id),'Código de produto inválido ou repetido.');
  ids.add(f.id);
  exigir(fontes.includes(f.fonte)&&(!x||f.fonte===x.fonte)&&typeof f.ativo==='boolean','Mantenha a origem do produto.');
  exigir(Array.isArray(f.roteiro)&&f.roteiro.length>0&&f.roteiro.length<=24,'Use de uma a 24 instruções por ficha.');
  exigir(Array.isArray(f.passos)&&f.passos.length<=16&&f.passos.every((id,i)=>ops.some(o=>o.id===id)&&id!==f.passos[i-1]),'Confira os setores e evite operações repetidas em sequência.');
  const avulsa=erroAvulsa213(f.passos);
  exigir(!avulsa,avulsa);
  const fim=ops.find(o=>o.id===f.passos.at(-1));
  exigir(!fim?.preparacao,'Termine a sequência com uma operação produtiva.');
  const ativo=f.fonte==='ativo';
  exigir(ativo||(!f.passos.length&&!f.processoId),'Referências comerciais e estudos não geram operações.');
  return {id:f.id,fonte:f.fonte,p:x?.p||'',pagina:x?.pagina||0,ativo:f.ativo,
   familia:palavra(f.familia,120,true),grupo:palavra(f.grupo,120,true),produto:palavra(f.produto,120,true),
   modelo:palavra(f.modelo,120,ativo),processo:palavra(f.processo),opcao:palavra(f.opcao),tipo:palavra(f.tipo),
   antes:palavra(f.antes,1000),fim:palavra(f.fim,1000),revisar:palavra(f.revisar,500),
   roteiro:f.roteiro.map(t=>palavra(t,180,true)),passos:[...f.passos],processoId:palavra(f.processoId)};
 });
}
function indice(lista){
 const m=new Map();
 for(const r of lista){
  if(r.fonte!=='ativo'||!par(r))continue;
  const k=par(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);
 }
 return m;
}
export function validarProdutos(s,antes,depois,aviso){
 const orig=s.baseProdutos209||[],a=antes.fichas||[],d=depois.fichas||[];
 if(!orig.length&&!a.length&&!d.length)return 0;
 exigir(orig.length,'Base de produtos indisponível.',503);
 const m=indice(orig);
 const novos=juntar(orig,d);
 for(const [chave,lista] of indice(novos)){
  const ativos=lista.filter(r=>r.ativo);
  if(ativos.length>1&&!ativos.every(x=>m.get(chave)?.some(y=>x.id===y.id)))aviso('Vínculo do Mubi duplicado em '+ativos[0].produto+' · '+ativos[0].modelo+'.');
 }
 for(const f of novos){
  if(!f.ativo)continue;
  if(f.processoId&&!depois.processos.some(p=>p.id===f.processoId&&p.ativo))aviso('Confira o processo vinculado a '+f.produto+'.');
  if(!f.processoId&&f.passos.some(k=>!depois.setores.some(t=>t.ativo&&t.planejamento&&t.id===depois.operacoes.find(op=>op.id===k)?.setorId)))aviso('Confira o setor do roteiro de '+f.produto+'.');
 }
 const campos=x=>JSON.stringify(x,Object.keys(x).sort());
 const diff=d.filter(f=>!a.some(w=>w.id===f.id&&campos(f)===campos(w))).length;
 return diff+a.filter(f=>!d.some(w=>w.id===f.id)).length;
}
export function resolverProdutos(s){
 const lista=juntar(s.baseProdutos209||[],s.estrutura?.ativa?.fichas);
 const indiceMubi=indice(lista);
 function resolver(i,o){
  const ctx=i.contexto||{};
  if(ctx.motivoVinculo){
   const usadas=new Set((o?.caminhos||[]).map(c=>c.ficha209?.linha));
   const opcoes=(ctx.alternativas||[]).filter(x=>!usadas.has(x.linha));
   const candidatos=[...new Set(opcoes.flatMap(k=>indiceMubi.get(par(k))||[]).filter(x=>x.ativo).map(x=>x.id))];
   return {motivo:ctx.motivoVinculo,candidatos};
  }
  if(!par(ctx))return {motivo:'Produto ou modelo ausente no Mubi'};
  const encontrados=(indiceMubi.get(par(ctx))||[]).filter(x=>x.ativo);
  if(encontrados.length!==1)return {motivo:encontrados.length?'Mais de um cadastro para este produto e modelo':'Sem vínculo ativo com este produto e modelo',candidatos:encontrados.map(x=>x.id)};
  const f=encontrados[0];
  return {id:f.id,versao:s.estrutura?.ativa?.versao||0};
 }
 return {lista,resolver};
}
// Só o planejamento pessoal recebe as fichas. O espelho da origem permanece intacto.
export function projetarProdutos(s,vista,gestao){
 if(!s.baseProdutos209?.length)return;
 const {lista,resolver}=resolverProdutos(s);
 vista.produtos209=lista;
 if(gestao&&vista.central209)vista.central209.originais209=s.baseProdutos209.filter(o=>lista.find(x=>x.id===o.id)!==o);
 const fichas=new Map(lista.map(f=>[f.id,f])),editadas=new Set((s.estrutura?.ativa?.fichas||[]).map(f=>f.id));
 const ficha=o=>({...o,itens:o.itens.map(i=>{
  const vinculo209=o.bloqueada?{motivo:'Origem em revisão'}:resolver(i,o);
  const item={...i,vinculo209};
  // Uma ficha já gravada segue a sequência e as dependências da própria ordem.
  if(!o.caminhos?.some(c=>c.itemId===i.id)&&!o.encerrada){
   item.guia213=guiaProduto213(item,fichas.get(vinculo209.id),vista,editadas.has(vinculo209.id));
   if(!vinculo209.id&&vinculo209.candidatos?.length)item.alternativas213=vinculo209.candidatos.map(id=>({
    id,guia:guiaProduto213(item,fichas.get(id),vista,editadas.has(id))
   }));
  }
  return item;
 })});
 vista.pedidos=vista.pedidos.map(ficha);vista.os=vista.os.map(ficha);
}
export function registrarReferencia(s,o,c){
 // Use a sequência construída pelo servidor, inclusive para o modelo que o
 // cliente escolheu só pelo ID. Nunca aceitar uma avulsa sem ficha comprovada.
 const linha=o.caminhos?.find(t=>t.itemId===c.itemId);
 const passos=linha?.passos||c.passos||[];
 const avulsas=avulsas213.filter(k=>passos.includes(k));
 if(!s.baseProdutos209?.length){
  exigir(!avulsas.length,'Atualize o catálogo antes de usar uma operação avulsa.',409);
  return;
 }
 const item=s.pedidos.find(p=>p.id===o.origemId)?.itens.find(i=>i.id===c.itemId);
 exigir(item&&!o.bloqueada,'Atualize a origem antes de planejar.',409);
 const {lista,resolver}=resolverProdutos(s),v=resolver(item,o);
 const manual=!!(!v.id&&c.confirmarCatalogo===true&&v.candidatos?.includes(c.catalogoId));
 const ficha=lista.find(f=>f.id===(manual?c.catalogoId:v.id));
 if(c.catalogoId!==undefined)exigir(ficha&&ficha.id===c.catalogoId&&c.catalogoVersao===(s.estrutura?.ativa?.versao||0),'O produto ou o roteiro mudou. Abra o item novamente.',409);
 // Validar outra vez a ficha, mesmo se o navegador for de versão anterior.
 if(c.tipo==='os.caminho'||c.tipo==='os.modelo'){
  const editada=!!s.estrutura?.ativa?.fichas?.some(f=>f.id===ficha?.id);
  const modelos209=s.estrutura?.ativa?.processos||(linha?.modelo209?[linha.modelo209]:[]);
  const guia=guiaProduto213(item,ficha,{modelos209},editada);
  const vinculado=!!linha?.modelo209?.id&&linha.modelo209.id===ficha?.processoId;
  for(const k of avulsas){
   exigir(guia.passos.includes(k)&&!(passos.length===1&&guia.passos.length>1),
    'O produto não corresponde a esta operação avulsa. Confira a ficha do item.');
  }
  if(ficha&&(!vinculado||avulsas.length)){
   const pendencias=verificarGuia213(guia,passos,linha?.saida||c.saida);
   exigir(!pendencias.length,pendencias.join(' '));
  }
  if(ficha&&c.tipo==='os.caminho'&&ficha.roteiro.some(t=>normal(t).includes('impressao ou recorte')))
   exigir(passos.some(k=>['impressao','recorte','cartela','contorno','meio-corte','corte-total'].includes(k)),'Escolha a produção do vinil antes de gravar.');
 }
 if(!ficha)return;
 const usadas=new Set(o.caminhos.map(x=>x.ficha209?.linha));
 const origem=manual?item.contexto?.alternativas?.find(x=>par(x)===par(ficha)&&!usadas.has(x.linha)):null;
 linha.ficha209={id:ficha.id,manual,...(origem?{linha:origem.linha}:{}),versao:s.estrutura?.ativa?.versao||0,produto:ficha.produto,modelo:ficha.modelo,roteiro:ficha.roteiro,
  antes:ficha.antes,fim:ficha.fim,grupo:ficha.grupo,revisar:ficha.revisar};
}

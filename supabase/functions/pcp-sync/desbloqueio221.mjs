// A decisão pertence ao planejamento. Não altera o ERP, a ficha legada ou as baixas.
import {buscarMubi221} from './mubi221.mjs';
import {espelho,rotulo,medidas} from './fila212.mjs';

function exigir(ok,mensagem,status=409){
 if(!ok)throw Object.assign(new Error(mensagem),{status});
}
const lista=x=>Array.isArray(x)?x:[];
const nome=(s,n=120)=>rotulo(s,n)||'';
const qtd=v=>/^[1-9]\d*(?:\.0+)?$/.test(String(v))&&Number.isSafeInteger(+v)?+v:0;
const texto=x=>typeof x==='string'?x.trim():'';
const mesmo=(a,b)=>!!texto(a)&&texto(a)===texto(b);
const normal=x=>texto(x).toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
const dia=x=>texto(x).slice(0,10);
const valor=v=>{
 if(!['string','number'].includes(typeof v)||!/^\d+(?:[.,]\d+)?$/.test(String(v)))return null;
 const partes=String(v).replace(',','.').split('.');
 const centavos=BigInt(partes[0])*100n+(BigInt((partes[1]||'').padEnd(3,'0').slice(0,3))+5n)/10n;
 return centavos<=BigInt(Number.MAX_SAFE_INTEGER)?Number(centavos):null;
};
const dinheiro=(a,b)=>valor(a)!==null&&valor(a)===valor(b);
const chave=(i,grupo)=>JSON.stringify([!!grupo,texto(i.produto),texto(i.modelo),Number(i.quantidade)]);
const proximos=(x,y)=>x.length===y.length&&x.sort().every((a,i)=>a===y[i]);
const ordem=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;
async function resumo(dados){
 const bytes=new TextEncoder().encode(JSON.stringify(dados,ordem));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
// Mudanças relevantes invalidam o vínculo. Datas do lote e mudanças de ordem de
// propriedades JSONB não são alterações do pedido.
async function marca({x,p}){
 const r=p?.registro;
 return resumo([x.id,x.numero,x.empresaNome,x.cliente,x.vendedor,x.data,x.tipo,x.cancelada,x.valor,x.itens,
  p?.id,r?.numero,r?.statusERP,r?.origemMubisys,r?.cliente,r?.vendedor,r?.dataEntrada,r?.valorTotal,r?.itens,
  r?.cancelamento?.ativo,r?.arquivadaEm,r?.finalizadaEm,r?.erpCarteira?.aberta,r?.previsaoEntrega,r?.prazoCombinado,
  r?.instalacao,r?.tipo,r?.servico,r?.equipe]);
}
const projeto='Impresilk C. V. Ltda';
const elegivel=x=>x?.empresaNome===projeto&&x.tipo==='Normal'&&x.cancelada===false;
const choca=(o,n,id,erp)=>o.numero===n||o.origemId===id||o.erpId===erp;

async function fontes(sb,s,ns,renovar=false){
 const erp=await espelho(sb,s.empresa,s.fontes.em,ns,renovar);
 exigir(erp,'Atualize o quadro. Não foi possível validar a origem dos produtos.',503);
 const mapa=new Map();
 for(let i=0;i<ns.length;i+=50){
  const numeros=ns.slice(i,i+50);
  // Incluir apagadas, inclusive o ID reservado pelo importador. Nunca recriar
  // uma ficha que alguém removeu ou que teve o número trocado.
  const query=()=>sb.from('pcp_registros').select('id,apagado,registro').eq('colecao','os');
  const [porNumero,porId]=await Promise.all([query().in('registro->>numero',numeros),query().in('id',numeros.map(n=>'mub-'+n))]);
  for(const r of [porNumero,porId])exigir(!r.error&&Array.isArray(r.data)&&r.data.length<1000,'Não foi possível conferir as fichas do PCP.',503);
  for(const n of numeros){
   const x=erp.mapa.get(n),rows=porNumero.data.filter(a=>String(a.registro?.numero)===n);
   const p=rows[0],reservada=porId.data.find(a=>a.id==='mub-'+n);
   const id=p?.id||'mub-'+n,erpId=String(x?.id??'');
   const conflito=!x||!erpId||erp.repetidos.has(n)||rows.length>1||p&&(p.apagado!==false||!p.id)||
    reservada&&(!p||p.id!==reservada.id||reservada.apagado!==false||String(reservada.registro?.numero)!==n)||
    s.pedidos.some(o=>choca(o,n,id,erpId))||
    s.os.some(o=>choca(o,n,id,erpId)&&(o.numero!==n||o.origemId!==id||o.erpId!==erpId));
   mapa.set(n,{n,x,p,id,erpId,conflito:!!conflito});
  }
 }
 return mapa;
}
const itemResumo=(i,k)=>({
 nome:i.agrupado?'Conjunto '+(k+1):[nome(i.produto),nome(i.modelo)].filter(Boolean).join(' · ')||nome(i.descricao,250)||'Item '+(k+1),
 qtd:Number(i.quantidade??i.qtde)||0,
 ...(i.agrupado?{agrupado:true,componentes:lista(i.componentes).map((a,j)=>itemResumo(a,j))}:{})
});
const etiqueta=(e,k)=>{
 const partes=lista(e.componentes);
 if(!e.agrupado)return nome(e.descricao,350)||nome(e.produto)||'Item da O.S.';
 return 'Conjunto '+(k+1)+' · '+partes.length+' componentes · '+partes.slice(0,3).map(i=>nome(i.produto)).join(' / ').slice(0,155);
};
function produtoSeguro(e){
 return !!nome(e.produto)&&(!e.modelo||!!nome(e.modelo))&&Number.isFinite(+e.quantidade)&&+e.quantidade>0;
}
function confirmarComposicao(x,m){
 // O painel rateia os componentes. Comparar como multiconjunto, preservando
 // repetições legítimas e sem somar o preço dos filhos ao do pai.
 const filhos=[];
 for(const e of m.itens){
  if(!qtd(e.quantidade))return false;
  if(e.agrupado){
   if(!lista(e.componentes).length||e.componentes.some(i=>!produtoSeguro(i)))return false;
   for(const i of e.componentes)filhos.push(chave(i,true));
  }else{
   if(!produtoSeguro(e))return false;
   filhos.push(chave(e,false));
  }
 }
 const itens=lista(x.itens);
 return itens.length>0&&itens.every(i=>i&&produtoSeguro(i)&&(!i.produtoId||texto(i.produtoId)===texto(i.produto)))&&
  proximos(filhos,itens.map(i=>chave(i,i.emUniao===true)).sort());
}
function corresponde(a,e){
 if(qtd(a.qtde)!==qtd(e.quantidade))return false;
 if(a.subtotal!=null&&a.subtotal!==''&&!dinheiro(a.subtotal,e.valorTotal))return false;
 if(a.valorUnit!=null&&a.valorUnit!==''&&!dinheiro(a.valorUnit,e.valorUnit))return false;
 if(texto(a.medidas)&&normal(a.medidas)!==normal(e.medidas))return false;
 const desc=normal(a.descricao);
 if(e.agrupado)return desc===normal(e.descricao)&&dinheiro(a.subtotal,e.valorTotal);
 return !!desc&&desc!=='item'&&[e.descricao,e.produto,e.produto+' - '+e.modelo,e.produto+' · '+e.modelo].map(normal).includes(desc);
}
// Os IDs das fichas antigas usam posição. Só são usados para gravar o vínculo
// DEPOIS de verificar conteúdo, quantidades, medidas e identidade do pedido.
export function analisar221(f,m){
 const {n,x,p,erpId}=f,r=p?.registro;
 const parar=aviso=>({aviso,pares:[],ok:false});
 if(f.conflito||!elegivel(x)||!elegivel(m)||m.statusERP!=='PRODUCAO'||m.numero!==n||m.id!==erpId)
  return parar('Origem, empresa, tipo ou situação sem confirmação. Não é possível destravar.');
 if(!mesmo(x.cliente,m.cliente)||!mesmo(x.vendedor,m.vendedor)||!m.data||dia(x.data)!==m.data||
   !dinheiro(x.valor,m.valor)||!valor(m.valor))
  return parar('O cabeçalho do Mubi mudou. Aguarde a atualização integral da carteira.');
 if(!lista(m.itens).length||m.itens.length>250||!confirmarComposicao(x,m))
  return parar('Produtos ou componentes divergentes. Atualize a origem e confira a composição.');
 const validos=ids=>ids.every(id=>typeof id==='string'&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(id))&&new Set(ids).size===ids.length;
 if(!validos(m.itens.map(i=>i.uid)))return parar('Identificação de itens inválida na origem.');
 if(!r)return {ok:true,pares:[],indices:m.itens.map((_,i)=>i),aviso:'A ficha ainda não chegou. A O.S. ficará disponível só para planejar até a importação confirmar o vínculo.'};
 if(r.origemMubisys!==true||!['PRODUCAO','PENDENTE'].includes(r.statusERP)||r.cancelamento?.ativo||r.finalizadaEm||r.arquivadaEm||r.erpCarteira?.aberta===false||
    !mesmo(r.cliente,m.cliente)||!mesmo(r.vendedor,m.vendedor)||r.dataEntrada!==m.data||!dinheiro(r.valorTotal,m.valor))
  return parar('Revise a ficha original, a situação e os totais. Não é permitido reabrir uma O.S. encerrada.');
 const a=lista(r.itens);
 if(a.length!==m.itens.length)return parar('A quantidade de itens principais é diferente. Corrija a ficha na origem antes de prosseguir.');
 if(!validos(a.map(i=>i?.uid))||a.some(i=>i.pronto!==false||i.manual||i.reprovado||!qtd(i.qtde)))
  return parar('Há item alterado, pronto ou sem identificação segura. Confira a ficha do PCP.');
 const opcoes=a.map(i=>m.itens.flatMap((e,k)=>corresponde(i,e)?[k]:[]));
 if(opcoes.some(l=>!l.length))return parar('Não foi possível confirmar produto, quantidade, medida ou valor de cada linha. Confira a ficha.');
 const indices=opcoes.map(v=>v.length===1?v[0]:null);
 const unicos=indices.filter(i=>i!==null);
 if(new Set(unicos).size!==unicos.length)return parar('Duas linhas apontam para o mesmo item. Confira a origem.');
 const pares=[];
 for(const [k,lista] of opcoes.entries())if(indices[k]===null){
  const possiveis=lista.filter(i=>!unicos.includes(i));
  if(!possiveis.length)return parar('Item sem vínculo disponível.');
  pares.push({linha:k+1,opcoes:possiveis.map(i=>i+1)});
 }
 return {ok:true,pares,indices,aviso:[pares.length?'Confirme a correspondência de cada linha.':'',
  m.itens.some(i=>i.agrupado)?'Cada conjunto entra uma vez. Os componentes são apenas referência.':'',
  r.statusERP==='PENDENTE'?'Produção confirmada no Mubi. A execução aguarda a atualização da ficha do PCP.':'',
  'O desbloqueio disponibiliza a O.S. para planejamento.'].filter(Boolean).join(' ')};
}
function pedido221(s,f,m,analise,vinculos){
 exigir(Array.isArray(vinculos)&&vinculos.length===analise.pares.length,'Confira os vínculos de todas as linhas.');
 const indices=analise.indices.slice();
 for(const {linha,opcoes} of analise.pares){
  const escolha=vinculos.find(v=>v?.linha===linha);
  exigir(escolha&&opcoes.includes(escolha.mubi),'Escolha uma correspondência válida para cada item.');
  indices[linha-1]=escolha.mubi-1;
 }
 exigir(new Set(indices).size===indices.length,'Um item do Mubi não pode ser usado duas vezes.');
 const r=f.p?.registro,v=r?.instalacao||{};
 const itens=indices.map((j,k)=>{
  const e=m.itens[j],i=r?.itens[k];
  const componentes=lista(e.componentes).map((a,l)=>itemResumo(a,l));
  return {id:i?.uid||e.uid,nome:etiqueta(e,j),qtd:qtd(e.quantidade),
   contexto:{produto:e.agrupado?'Conjunto':nome(e.produto),modelo:e.agrupado?'':nome(e.modelo),
    ...(componentes.length?{componentes221:componentes}:{}),
    medidas:medidas(i?.medidas||e.medidas),servico:nome(r?.servico,160),
    tipo:r?.tipo||m.tipoEntrega,temEquipe:lista(r?.equipe).length>0,data:dia(v.data),hora:texto(v.hora).slice(0,5),periodo:texto(v.periodo)}};
 });
 return {id:f.id,origemId:f.id,erpId:f.erpId,numero:f.n,empresa:s.empresa,cliente:m.cliente,
  prazo:dia(r?.prazoCombinado||r?.previsaoEntrega||m.previsaoEntrega),itens,bloqueada:false,
  ...(r?.statusERP==='PRODUCAO'?{}:{somentePlano221:true})};
}
// Uma ficha pendente pode chegar depois do planejamento. Só adotar a ficha
// definitiva se os dados de produção conferirem, inclusive IDs e saldos de item.
async function provaFicha(x,r){
 if(!r||!elegivel(x)||r.origemMubisys!==true||r.finalizadaEm||r.arquivadaEm||r.cancelamento?.ativo||
  r.erpCarteira?.aberta===false||!lista(r.itens).length||
  r.itens.some(i=>!i?.uid||i.pronto!==false||i.manual||i.reprovado||!qtd(i.qtde)))return '';
 return resumo([x.id,x.numero,x.empresaNome,x.cliente,x.vendedor,x.data,x.valor,x.itens,
  r.numero,r.cliente,r.vendedor,r.dataEntrada,valor(r.valorTotal),r.tipo,dia(r.previsaoEntrega),
  r.itens.map(i=>[i.uid,normal(i.descricao),qtd(i.qtde),normal(i.medidas),valor(i.subtotal),valor(i.valorUnit)])]);
}
async function chegada(f,m){
 return provaFicha(f.x,f.p?.registro||{origemMubisys:true,numero:m.numero,cliente:m.cliente,vendedor:m.vendedor,
  dataEntrada:m.data,valorTotal:m.valor,tipo:m.tipoEntrega,previsaoEntrega:m.previsaoEntrega,
  itens:m.itens.map(i=>({uid:i.uid,descricao:i.descricao,qtde:i.quantidade,medidas:i.medidas,
   subtotal:i.valorTotal,valorUnit:i.valorUnit,pronto:false}))});
}
export async function vincularChegada221(s,sb,o,p){
 if(!o.somentePlano221||!p||p.bloqueada||p.somentePlano221||o.numero!==p.numero||o.origemId!==p.origemId||
    o.erpId!==p.erpId||o.empresa!==p.empresa||o.cliente!==p.cliente||o.prazo!==p.prazo||
    !p.itens.length||p.itens.length!==o.itens.length||p.itens.some((i,k)=>{
     const a=o.itens[k];
     return i.id!==a.id||i.qtd!==a.qtd||i.nome!==a.nome||!a.contexto||!i.contexto||i.contexto.motivoVinculo||
      ['produto','modelo','tipo','medidas'].some(ch=>i.contexto[ch]!==a.contexto[ch]);
    }))return false;
 const d=lista(s.desbloqueios221).find(d=>d.numero===p.numero);
 if(!d?.chegada)return false;
 const f=(await fontes(sb,{...s,pedidos:s.pedidos.filter(a=>a!==p)},[o.numero])).get(o.numero);
 return !f.conflito&&f.p?.registro?.statusERP==='PRODUCAO'&&f.id===p.origemId&&d.chegada===await provaFicha(f.x,f.p.registro);
}
function incluir(s,pedido){
 s.pedidos.push(pedido);
 s.fontes.ordens=s.pedidos.length;
 const fila=s.fontes.bloqueios212;
 if(fila)fila.linhas=fila.linhas.filter(l=>l.numero!==pedido.numero);
}
// Reconstituir só enquanto a mesma origem e a mesma ficha continuarem íntegras.
// As candidatas oficiais sempre prevalecem quando o importador as reconhecer.
export async function restaurar221(sb,s,carteira,ampla){
 const decisoes=lista(s.desbloqueios221).filter(d=>carteira.situacoes?.[d.numero]==='PRODUCAO'&&
   !s.pedidos.some(p=>p.numero===d.numero)&&(ampla||s.os.some(o=>o.numero===d.numero)));
 if(!decisoes.length)return;
 const mapa=await fontes(sb,s,decisoes.map(d=>d.numero));
 for(const d of decisoes){
  const f=mapa.get(d.numero);
  if(!f||f.conflito||f.id!==d.pedido.origemId||f.erpId!==d.pedido.erpId||s.pedidos.some(o=>choca(o,d.numero,f.id,f.erpId)))continue;
  if(d.marca===await marca(f))incluir(s,d.pedido);
  else if(d.pedido.somentePlano221&&d.chegada&&f.p?.registro?.statusERP==='PRODUCAO'&&d.chegada===await provaFicha(f.x,f.p.registro)){
   const oficial={...d.pedido};delete oficial.somentePlano221;
   incluir(s,oficial);
  }
 }
}
const dataValida=(d,agora)=>Number.isFinite(d)&&agora-d>=-60000&&agora-d<=7200000;
export async function conferir221(s,ctx,b,dep,gravar=false){
 exigir(dep.piloto&&dep.produtos209&&s.piloto&&s.empresa==='impresilk'&&!ctx.posto&&!ctx.design&&
  (ctx.pcp||!gravar&&ctx.gestao)&&/^\d{6}$/.test(ctx.id),'Entre com sua conta pessoal do PCP.',403);
 const n=b.numero;
 exigir(typeof n==='string'&&/^[1-9]\d{0,19}$/.test(n),'Número de O.S. inválido.',400);
 exigir((gravar?b.versaoFluxo:b.versao)===s.versao,'O quadro mudou. Atualize antes de continuar.');
 const fila=s.fontes?.bloqueios212,carteira=s.fontes?.carteira211;
 const l=fila?.linhas?.find(l=>l.numero===n);
 exigir(l&&carteira?.situacoes?.[n]==='PRODUCAO'&&[fila.em,s.fontes.em,carteira.em].every(t=>dataValida(t,ctx.agora))&&
  !s.os.some(o=>o.numero===n)&&!s.pedidos.some(p=>p.numero===n),'A fila mudou ou não está disponível. Atualize o quadro.');
 const justificativa=texto(b.justificativa);
 if(gravar){
  exigir(b.tipo==='os.destravar221'&&typeof b.evento==='string'&&/^[\w:-]{8,90}$/.test(b.evento)&&
    typeof b.assinatura==='string'&&/^[0-9a-f]{64}$/.test(b.assinatura),'Faça a conferência antes de destravar.',400);
  exigir(justificativa.length>=8&&justificativa.length<=240&&!/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(justificativa),
   'Informe uma justificativa de 8 a 240 caracteres.',400);
 }
 const consultar=gravar||b.consultar===true;
 const bloqueioFixo=['duplicada','empresa','tipo','encerrada','cancelamento','ausente'].includes(l.codigo);
 const m=consultar&&!bloqueioFixo?await (dep.buscarMubi221||buscarMubi221)(dep.sb,n):null;
 const f=(await fontes(dep.sb,s,[n],gravar)).get(n);
 const x=f.x,r=f.p?.registro;
 const avaliacao=m?analisar221(f,m):{ok:false,pares:[],aviso:bloqueioFixo?'A proteção desta ordem exige correção na origem. '+l.proximo:''};
 const imprimir=avaliacao.ok&&ctx.pcp;
 const carimbo=imprimir?await marca(f):'';
 const assinatura=imprimir?await resumo([n,s.versao,ctx.id,carimbo,m]):'';
 if(!gravar){
  const historico=s.historico.filter(a=>a.acao==='os.destravar221'&&a.numero===n).slice().reverse()
   .map(({em,autor,por,justificativa})=>({em,autor,por,justificativa}));
  return {numero:n,versao:s.versao,cliente:f.conflito||l.codigo==='empresa'?'':texto(x?.cliente).slice(0,200),
   prazo:dia(m?.previsaoEntrega||r?.prazoCombinado||r?.previsaoEntrega||carteira.prazos?.[n]),
   motivo:l.motivo,proximo:l.proximo,historico,consultado:!!m,podeSincronizar:!bloqueioFixo&&!f.conflito,podeDestravar:!!imprimir,assinatura,pares:avaliacao.pares,
   pcp:f.conflito||l.codigo==='empresa'?[]:lista(r?.itens).map(itemResumo),mubi:f.conflito||l.codigo==='empresa'?[]:lista(m?.itens||x?.itens).map(itemResumo),
   aviso:f.conflito?'Há conflito de origem ou ficha removida. Confira o cadastro antes de planejar.':avaliacao.aviso};
 }
 exigir(imprimir&&assinatura===b.assinatura,'A ficha mudou ou permanece bloqueada. Sincronize e confirme novamente.');
 const pedido=pedido221(s,f,m,avaliacao,b.vinculos);
 const em=Date.now();
 exigir([fila.em,s.fontes.em,carteira.em].every(t=>dataValida(t,em)),'A consulta venceu. Atualize o quadro.');
 s.desbloqueios221=[...lista(s.desbloqueios221).filter(d=>d.numero!==n),{numero:n,marca:carimbo,pedido,...(pedido.somentePlano221?{chegada:await chegada(f,m)}:{})}];
 s.versao++;
 s.eventos=[...s.eventos,{id:b.evento,por:ctx.id}].slice(-2048);
 s.historico.push({em,autor:ctx.nome,por:ctx.id,terminal:'',acao:b.tipo,alvo:'O.S. '+n,numero:n,osId:'',
  versao:s.versao,justificativa,motivo:l.motivo,vinculos:b.vinculos.map(({linha,mubi})=>({linha,mubi}))});
 incluir(s,pedido);
 return s;
}

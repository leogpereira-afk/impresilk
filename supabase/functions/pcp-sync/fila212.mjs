// Complemento de leitura da seleção 209. Só a carteira atual pode trazer uma
// ficha antiga de volta ao planejamento. A idade sozinha não libera uma ordem.
const privado=/[\x00-\x1f\x7f<>@$={}]|https?:|www\.|(?:[0-9][ +./()-]*){7}|\b(?:cpf|cnpj|rg|cep|contato|telefone|tel|whats(?:app)?|celular|email|e-mail|cliente|vendedor|endere[cç]o|bairro|rua|avenida|alameda|pra[cç]a|rodovia|travessa|pix|senha|token|banco|boleto|valor|pre[cç]o|desconto|custo|total|subtotal|reais|pagamento|comiss[aã]o|sal[aá]rio|faturamento)\b|\b(?:av|rod|r)\./i;
const seguro=(s,tamanho=120)=>typeof s==='string'&&s.length<=tamanho&&!privado.test(s);
const rotulo=(s,n)=>seguro(s,n)&&/^[A-Za-zÀ-ÖØ-öø-ÿ0-9 ,.:_+%&/ºª²³×°()#'"-]+$/.test(s)?s.trim():'';
const medidas=s=>seguro(s,80)&&/^\d{1,5}([.,]\d{1,4})? *(mm|cm|m|m²)?( *[x×] *\d{1,5}([.,]\d{1,4})? *(mm|cm|m)?){0,2}$/i.test(s.trim())?s.trim():'';
const data=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):'';
const inteiro=q=>['number','string'].includes(typeof q)&&/^[1-9]\d{0,15}(\.0{1,10})?$/.test(q)&&Number.isSafeInteger(+q);
const ausente=v=>v==null||v==='';
function decimal(v,centavos=false){
 if(ausente(v))return null;
 // A subtração de desconto pode deixar ruído binário após o décimo
 // decimal. Arredondar somente totais em centavos, nunca quantidades.
 if(centavos&&typeof v==='number'&&/^\d{1,16}\.\d{11,20}$/.test(String(v)))
  v=String(v).split('.')[0]+'.'+String(v).split('.')[1].slice(0,10);
 if(!['number','string'].includes(typeof v)||!/^\d{1,16}([.,]\d{1,10})?$/.test(v))return false;
 const [a,b='']=String(v).split(/[.,]/);
 const n=BigInt(a+b.padEnd(10,'0'));
 return centavos?(n+50000000n)/100000000n:n;
}
function par(p,e){
 const nome=String(p.descricao).trim().toLowerCase();
 const produto=rotulo(e.produto).toLowerCase(),modelo=rotulo(e.modelo).toLowerCase();
 const partes=nome.split(/\s+modelo\s*:\s*/);
 const modeloFicha=partes[1]?.split(/\s+varia[cç][aã]o\s*:\s*/)[0]?.trim();
 const igual=!!produto&&([produto,produto+' - '+modelo,produto+' · '+modelo].includes(nome)||
  partes.length===2&&partes[0].trim()===produto&&modeloFicha===modelo);
 let divergente=false;
 for(const [a,b] of [[decimal(p.subtotal,true),decimal(e.valorTotal,true)],[decimal(p.valorUnit),decimal(e.valorUnit)]]){
  if(a===false||b===false||a!=null&&b!=null&&a!==b)divergente=true;
 }
 return {e,igual,possivel:!divergente&&+p.qtde===+e.quantidade};
}
export function classificar212(numero,x,p,agora){
 const veto=(codigo,motivo,proximo)=>({numero,codigo,motivo,proximo});
 if(!x)return veto('ausente','O.S. ausente na consulta de produtos','Atualizar a carteira e verificar a origem no Mubi.');
 if(x.empresaNome!=='Impresilk C. V. Ltda')return veto('empresa','Empresa fora do planejamento','Conferir a empresa responsável no Mubi.');
 if(x.tipo!=='Normal')return veto('tipo','Tipo de O.S. fora do fluxo normal','Validar o tipo de serviço com o Comercial.');
 if(x.cancelada!==false||p?.registro?.cancelamento?.ativo===true)return veto('cancelamento','Situação de cancelamento a confirmar','Verificar no Mubi se a ordem continua ativa.');
 const r=p?.registro;
 if(!r)return veto('sem-ficha','Ficha ausente no PCP','Conferir a importação da O.S. no PCP.');
 if(r.finalizadaEm||r.arquivadaEm||r.erpCarteira?.aberta===false)return veto('encerrada','Ficha encerrada no PCP','Conferir a conclusão e a situação no Mubi antes de reabrir.');
 if(!p.id||!['string','number'].includes(typeof x.id)||!String(x.id??'').trim()||String(x.numero)!==numero||String(r.numero)!==numero||
    r.statusERP!=='PRODUCAO'||r.origemMubisys!==true||(r.erpCarteira?.aberta??true)!==true)
  return veto('origem','Vínculo de origem a confirmar','Revisar o identificador e a situação da ficha de produção.');
 if(typeof r.cliente!=='string'||!r.cliente.trim()||x.cliente!==r.cliente||x.vendedor==null||x.vendedor!==r.vendedor||!data(x.data)||r.dataEntrada!==data(x.data))
  return veto('cabecalho','Identificação diferente entre PCP e Mubi','Comparar cliente, vendedor e data de entrada na origem.');
 const total=decimal(x.valor,true);
 if(!total||total!==decimal(r.valorTotal,true)||[x.valor,r.valorTotal].some(v=>String(v).includes(',')))
  return veto('total','Total da ficha a confirmar','Conferir a composição da O.S. com o Comercial.');
 const a=r.itens,b=x.itens;
 if(!Array.isArray(a)||!Array.isArray(b)||!a.length||!b.length)return veto('vazia','Itens ausentes','Verificar os produtos nas duas fichas.');
 if(a.length!==b.length&&b.some(i=>i?.emUniao===true))return veto('agrupamento','Conjunto a conferir','Sincronize com o Mubi para comparar os itens principais e seus componentes.');
 if(a.length!==b.length)return veto('itens','Número de itens diferente','Comparar as linhas da O.S. no Mubi ('+b.length+') e no PCP ('+a.length+').');
 if(a.some(i=>!i||typeof i.uid!=='string'||!/^[A-Za-z0-9_:.-]{1,80}$/.test(i.uid)||typeof i.descricao!=='string'||!i.descricao.trim())||new Set(a.map(i=>i.uid)).size!==a.length)
  return veto('identificacao','Itens sem identificação única','Revisar os identificadores e descrições no PCP.');
 if(a.some(i=>i.pronto!==false))return veto('pronto','Andamento dos itens a conferir','Verificar os itens já prontos e o saldo pendente.');
 if(a.some(i=>!inteiro(i.qtde))||b.some(i=>!inteiro(i?.quantidade))||
    a.map(i=>+i.qtde).sort().join()!==b.map(i=>+i.quantidade).sort().join())
  return veto('quantidade','Quantidades diferentes ou inválidas','Conferir unidades e quantidades de cada item nas duas fichas.');
 if(a.some(i=>(i.manual??false)!==false||(i.reprovado??false)!==false)||b.some(i=>(i.emUniao??false)!==false))
  return veto('composicao','Composição a confirmar','Verificar itens manuais, em revisão ou agrupados antes de planejar.');
 if(b.some(i=>!rotulo(i.produto)||!rotulo(i.modelo)||i.produtoId!=null&&String(i.produtoId).trim()!==rotulo(i.produto)))
  return veto('produto','Produto ou modelo a confirmar','Revisar produto e modelo no cadastro de origem.');
 // A mesma quantidade em duas linhas não identifica a peça. Não parear por posição.
 const usados=new Set(),itens=[];
 for(const i of a){
  const opcoes=b.map(e=>par(i,e));
  const pares=opcoes.filter(o=>o.possivel&&o.igual);
  if(pares.length!==1||usados.has(pares[0].e))
   return veto('par','Correspondência de itens incerta','Comparar produto, modelo, quantidade e composição de cada linha.');
  const {e}=pares[0];usados.add(e);
  itens.push({uid:i.uid,qtde:String(i.qtde),descricao:seguro(i.descricao,400)?i.descricao:'Item da O.S.',
   produto:rotulo(e.produto),modelo:rotulo(e.modelo),categoria:rotulo(e.categoria),medidas:medidas(i.medidas)});
 }
 if(!(Date.parse(p.atualizado_em)<=agora-31*86400000))
  return veto('revisao','Ficha recente fora da seleção validada','Atualizar o quadro e conferir o vínculo no PCP.');
 const v=r.instalacao||{};
 return {origem:{id:p.id,erpId:String(x.id),categoria:itens[0].categoria&&itens.every(i=>i.categoria===itens[0].categoria)?itens[0].categoria:null,
  registro:{numero,cliente:r.cliente,previsaoEntrega:data(r.previsaoEntrega),prazoCombinado:data(r.prazoCombinado),
   tipo:['interno','externo'].includes(r.tipo)?r.tipo:'',servico:rotulo(r.servico,160),temEquipe:Array.isArray(r.equipe)&&r.equipe.length>0,
   instalacao:{data:data(v.data),hora:typeof v.hora==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.hora)?v.hora:'',
    periodo:['Manhã','Tarde','Dia inteiro','Horário'].includes(v.periodo)?v.periodo:''},itens}}};
}

// Índice efêmero por atualização. Contar repetições em todo o histórico, mas
// reter em memória somente as linhas necessárias à consulta desta empresa.
let indice;
export async function espelho(sb,empresa,em,numeros,renovar=false){
 if(!renovar&&indice?.sb===sb&&indice.empresa===empresa&&indice.em===em&&numeros.every(n=>indice.alvo.has(n)))return indice;
 const res=await sb.from('painel_cache').select('valor,atualizado_em').eq('chave','ordens').maybeSingle();
 if(res.error||Date.parse(res.data?.atualizado_em)!==em||!Array.isArray(res.data?.valor)||!res.data.valor.length)return null;
 const alvo=new Set(numeros),mapa=new Map(),ids=new Map();
 for(const x of res.data.valor){
  const numero=String(x?.numero??''),id=String(x?.id??'');
  if(id)ids.set(id,(ids.get(id)||0)+1);
  if(alvo.has(numero))mapa.set(numero,mapa.has(numero)?null:x);
 }
 const repetidos=new Set([...mapa].filter(([,x])=>!x||ids.get(String(x.id))>1).map(([n])=>n));
 return indice={sb,empresa,em,alvo,mapa,repetidos};
}
async function fichas(sb,numeros){
 const locais=new Map();
 for(let i=0;i<numeros.length;i+=60){
  const r=await sb.from('pcp_registros').select('id,registro,atualizado_em')
    .eq('colecao','os').eq('apagado',false).in('registro->>numero',numeros.slice(i,i+60));
  if(r.error||!Array.isArray(r.data)||r.data.length>=1000)return null;
  for(const p of r.data){
   const n=String(p.registro?.numero);
   locais.set(n,locais.has(n)?null:p);
  }
 }
 return locais;
}
export async function fila212(sb,s,carteira,agora,ampla){
 const em=Math.min(s.fontes.em,carteira?.em);
 if(!carteira?.situacoes||![s.fontes.em,carteira.em].every(t=>Number.isFinite(t)&&agora-t<=7200000&&t-agora<=60000))return null;
 const existentes=new Set(s.pedidos.filter(p=>!p.bloqueada).map(p=>p.numero));
 const numeros=carteira.numeros.filter(n=>carteira.situacoes[n]==='PRODUCAO'&&!existentes.has(n)&&
   (ampla||s.os.some(o=>o.numero===n)));
 const linhas=[],recuperadas=[];
 if(numeros.length){
  const [erp,pcp]=await Promise.all([espelho(sb,s.empresa, s.fontes.em,numeros),fichas(sb,numeros)]);
  if(!erp||!pcp)return null;
  for(const numero of numeros){
   const x=erp.mapa.get(numero),p=pcp.get(numero);
   const noQuadro=s.os.find(o=>o.numero===numero||p&&o.origemId===p.id||x&&o.erpId===String(x.id));
   const conflito=noQuadro&&(noQuadro.numero!==numero||noQuadro.origemId!==p?.id||noQuadro.erpId!==String(x?.id));
   const repetida=conflito||erp.repetidos.has(numero)||p===null||s.pedidos.some(o=>p&&o.origemId===p.id||x&&o.erpId===String(x.id));
   const resultado=repetida?{numero,codigo:'duplicada',motivo:'Origem sem identificação única',proximo:'Comparar as fichas pelo identificador antes de planejar.'}:
    classificar212(numero,x,p,agora);
   if(resultado.origem)recuperadas.push(resultado.origem);
   else if(!noQuadro)linhas.push(resultado);
  }
 }
 return {em,linhas,recuperadas};
}

export {rotulo,medidas};

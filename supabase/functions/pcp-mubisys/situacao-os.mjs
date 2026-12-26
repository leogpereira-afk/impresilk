// Uma consulta por número. A saída da carteira não prova cancelamento nem entrega.
const objeto=x=>!!x && typeof x==='object' && !Array.isArray(x);
const preenchido=x=>x!=null && x!=='';
const normal=x=>typeof x==='string'?x.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase():'';
function digitos(x){
  if(typeof x!=='string' && !Number.isSafeInteger(x)) return '';
  const s=String(x).trim();
  return /^\d{1,20}$/.test(s) && !/^0+$/.test(s)?s:'';
}
function id(x){
  return digitos(x)||(typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x)?x.toLowerCase():'');
}
const falha=d=>!objeto(d)||d.error||d.erro||d.ok===false||d.success===false||d.parcial||d.partial;
function unico(d){
  if(Array.isArray(d)) return d.length===1 && objeto(d[0])?d[0]:null;
  if(falha(d)) return null;
  const envelope=['data','results','items'].filter(k=>Object.hasOwn(d,k));
  // No objeto da própria O.S., items pode conter os produtos e data, a emissão.
  if(['sequencial_ordem','numero','numeroOS'].some(k=>preenchido(d[k])))
    return d.results || objeto(d.data) || Array.isArray(d.data)?null:d;
  if(envelope.length!==1) return null;
  for(const m of [d,d.meta,d.pagination].filter(objeto)){
    if(['total','total_pages','current_page','last_page'].some(k=>preenchido(m[k])&&String(m[k])!=='1'))return null;
    if(m.next_page_url||m.has_more)return null;
  }
  const v=d[envelope[0]];
  return Array.isArray(v)?unico(v):objeto(v)?v:null;
}
const mapa=new Map([
  ['CANCELADO','cancelada'],['CANCELADA','cancelada'],['RETIRADO','retirada'],['RETIRADA','retirada'],
  ['ENTREGUE','entregue'],['PRODUCAO','aberta'],['PENDENTE','aberta'],['PAUSADO','aberta']
]);
export async function consultarSituacaoIndividual(p,obter){
  const numero=digitos(p?.numero),esperado=id(p?.erpId),empresa=id(p?.empresaId);
  if(!numero||numero.length>12||(preenchido(p?.erpId)&&!esperado)||(preenchido(p?.empresaId)&&!empresa))
    return {numero:'',erpId:'',situacao:'inconclusiva',detalhe:'Identificação inválida.'};
  const inc=detalhe=>({numero,erpId:'',situacao:'inconclusiva',detalhe});
  try{
    const resposta=await obter(numero);
    if(resposta?.status!==200||resposta.redirected)return inc('O Mubi não confirmou a consulta.');
    const o=unico(await resposta.json());
    if(falha(o))return inc('Resposta vazia, ambígua ou incompleta.');
    const ns=[o.sequencial_ordem,o.numero,o.numeroOS].filter(preenchido);
    const erpId=id(o.id),idsEmpresa=[o.empresa_id,o.empresaId,o.empresa?.id].filter(preenchido);
    const nomes=[typeof o.empresa==='string'?o.empresa:o.empresa?.nome,o.empresaNome,o.empresa_nome].filter(preenchido);
    if(!ns.length||ns.some(n=>digitos(n)!==numero)||!erpId||esperado&&esperado!==erpId||
       idsEmpresa.some(v=>!id(v)||id(v)!==id(idsEmpresa[0]))||empresa&&id(idsEmpresa[0])!==empresa||
       nomes.some(n=>normal(n)!=='IMPRESILK C. V. LTDA')||!esperado&&!empresa&&!nomes.length)
      return inc('Confira a identidade da ordem e da empresa.');
    const status=[o.status,o.situacao,o.status_os].filter(preenchido).map(normal);
    const situacao=mapa.get(status[0]);
    if(!situacao||status.some(s=>mapa.get(s)!==situacao))return inc('Situação ausente, conflitante ou sem confirmação explícita.');
    const flags=[o.cancelado,o.cancelada].filter(preenchido);
    if(flags.some(v=>typeof v!=='boolean'||v!==(situacao==='cancelada'))||situacao!=='cancelada'&&preenchido(o.data_cancelamento))
      return inc('Divergência na indicação de cancelamento.');
    return {numero,erpId,situacao};
  }catch{return inc('Não foi possível confirmar a situação no Mubi.');}
}

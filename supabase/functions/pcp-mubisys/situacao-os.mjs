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
const empresas=new Map([['IMPRESILK C. V. LTDA','Impresilk'],['UNIVERSO C. V. LTDA','Universo']]);
function dataReal(v){
  if(!preenchido(v))return '';
  if(typeof v!=='string' || !/^\d{4}-\d{2}-\d{2}(?:[ T](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)?$/.test(v))return null;
  const dia=v.slice(0,10);
  return Number.isFinite(Date.parse(dia))&&new Date(dia).toISOString().slice(0,10)===dia?v.replace('T',' '):null;
}
// Nunca enviar o cadastro ou as observações do cliente. Previsão (data_entrega)
// e modalidade logística não comprovam a data real de uma entrega.
export function contextoLogistico(o) {
  const l=normal(o.logistica), e={};
  if(l)e.modalidadeERP=l==='CLIENTE RETIRA'?'retirada':l==='INSTALADO'?'instalacao':
    l==='ENTREGA PROPRIA'?'propria':'outra';
  const origem=digitos(o.sequencial_ordem_origem);
  if(normal(o.tipo)==='RETRABALHO'||origem||normal(o.motivo_retrabalho)){
    e.retrabalhoERP=true;
    if(origem)e.origemERP=origem;
  }
  return e;
}
// A ficha vem do servidor autenticado. A comparação mantém as associações entre
// descrição, quantidade e centavos, mesmo com itens repetidos ou reordenados.
function compararFicha(o,ref,e){
  const chave=x=>normal(x).replace(/\s+/g,' ');
  if(!objeto(ref))return;
  const cliente=chave(typeof o.cliente==='string'?o.cliente:o.cliente?.nome??o.cliente?.razaoSocial);
  e.divergeCliente=!cliente||cliente!==chave(ref.cliente);
  const itens=(lista,erp)=>{
    if(!Array.isArray(lista)||!lista.length||lista.length>1000)return null;
    const linhas=[];
    for(const i of lista){
      const nome=chave(i?.descricao||(erp?i?.item||i?.produto||i?.nome:''))||'ITEM';
      const qtd=Number(erp?i?.quantidade:i?.qtde), bruto=erp?i?.sub_total:i?.subtotal;
      if(!Number.isFinite(qtd)||qtd<=0||!['number','string'].includes(typeof bruto)||
         !/^\d+(?:[.,]\d+)?$/.test(String(bruto)))return null;
      const centavos=Math.round(Number(String(bruto).replace(',','.'))*100);
      if(!Number.isSafeInteger(centavos))return null;
      linhas.push(JSON.stringify([nome,qtd,centavos]));
    }
    return JSON.stringify(linhas.sort());
  };
  const a=itens(o.itens,true),b=itens(ref.itens,false);
  e.divergeItens=!a||!b||a!==b;
}
function evidencias(o,situacao,empresa,ref) {
  const e={};
  if(empresa)e.empresa=empresa;
  const fim=dataReal(o.data_entregue),cancelamento=dataReal(o.data_cancelamento);
  if(fim===null||cancelamento===null||fim&&!['entregue','retirada'].includes(situacao))return null;
  if(fim)e.diaEntrega=fim.slice(0,10);
  if(cancelamento)e.canceladaEm=cancelamento;
  if(cancelamento && situacao!=='cancelada' && (!fim||cancelamento.slice(0,10)>=fim.slice(0,10)))return null;
  if((situacao==='cancelada'||cancelamento) && typeof o.motivo_cancelamento==='string'){
    const motivo=o.motivo_cancelamento.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
    if(motivo)e.motivoERP=motivo.slice(0,300);
  }
  const ctx=contextoLogistico(o);
  if(ctx.modalidadeERP)e.logistica=ctx.modalidadeERP;
  if(ctx.retrabalhoERP)e.retrabalhoERP=true;
  if(ctx.origemERP){
    if(ctx.origemERP===digitos(o.sequencial_ordem??o.numero??o.numeroOS))return null;
    e.origemERP=ctx.origemERP;
  }
  if(preenchido(o.sequencial_ordem_origem)&&String(o.sequencial_ordem_origem)!=='0'&&!ctx.origemERP)return null;
  if(e.logistica==='instalacao'){
    const processos=Array.isArray(o.processos_realizados)?o.processos_realizados:[];
    const tempos=processos.filter(x=>normal(x?.processo)==='INSTALACAO').map(x=>x.tempo).filter(preenchido);
    e.tempoInstalacao=tempos.some(x=>Number(x)>0)?'positivo':tempos.length?'zerado':'ausente';
  }
  compararFicha(o,ref,e);
  if(o.tempo_total_realizado!=null || o.processos_realizados!=null) {
    if(o.processos_realizados!=null&&!Array.isArray(o.processos_realizados))return null;
    const tempos=[o.tempo_total_realizado,...(o.processos_realizados||[]).map(x=>x?.tempo)].filter(preenchido);
    if(tempos.some(t=>!['number','string'].includes(typeof t)||!/^\d+(?:\.\d+)?$/.test(String(t))))return null;
    e.haTrabalho=tempos.some(t=>Number(t)>0);
  }
  if(o.itens!=null){
    if(!Array.isArray(o.itens)||!o.itens.length||o.itens.length>1000)return null;
    const valores=o.itens.map(i=>i?.quantidade);
    if(valores.some(v=>!['number','string'].includes(typeof v)||!Number.isFinite(+v)||+v<=0))return null;
    e.quantidades=valores.map(Number).sort((a,b)=>a-b);
  }
  return e;
}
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
    const empresaNome=empresas.get(normal(nomes[0]));
    if(!ns.length||ns.some(n=>digitos(n)!==numero)||!erpId||esperado&&esperado!==erpId||
       idsEmpresa.some(v=>!id(v)||id(v)!==id(idsEmpresa[0]))||empresa&&id(idsEmpresa[0])!==empresa||
       nomes.some(n=>!empresaNome || empresas.get(normal(n))!==empresaNome)||!esperado&&!empresa&&!nomes.length)
      return inc('Confira a identidade da ordem e da empresa.');
    const status=[o.status,o.situacao,o.status_os].filter(preenchido).map(normal);
    const situacao=mapa.get(status[0]);
    if(!situacao||status.some(s=>mapa.get(s)!==situacao))return inc('Situação ausente, conflitante ou sem confirmação explícita.');
    const flags=[o.cancelado,o.cancelada].filter(preenchido);
    if(flags.some(v=>typeof v!=='boolean'||v!==(situacao==='cancelada')))
      return inc('Divergência na indicação de cancelamento.');
    const dados=evidencias(o,situacao,empresaNome,p.referencia);
    if(!dados)return inc('O Mubi devolveu datas, quantidades ou apontamentos inconsistentes.');
    if(p.referencia && ['entregue','retirada'].includes(situacao) &&
       (!dados.diaEntrega || (situacao==='entregue' && !dados.logistica)))
      return inc('Confira a data efetiva e a modalidade de entrega no Mubi.');
    return {numero,erpId,situacao,...dados};
  }catch{return inc('Não foi possível confirmar a situação no Mubi.');}
}

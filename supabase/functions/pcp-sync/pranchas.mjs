// Pranchas do PCP. O chamador autentica a sessão e lê/grava blobs em armazenamento privado.
// Não usar campos de aprovação, digest ou destino vindos de uma visão filtrada como autoridade.
import {acessoDesign215,grupoJPG215,referencia215,setorDoRoteiro215} from './design215.mjs'

const falha = m => { throw new Error(m) }
const exigir = (v,m) => { if (!v) falha(m) }
const texto = v => typeof v === 'string' ? v.trim() : ''
const idOk = x => !!texto(x) && x === x.trim() && x.length <= 180 && !/[\x00-\x1f\x7f]/.test(x)
const digestOk = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
const grupos = ['Produção','Instalação']
const pertence = (s,r) => r && (!r.empresa || r.empresa === s.empresa)
const sessao = (s,c) => !!(idOk(s?.empresa) && idOk(c?.id) && pertence(s,c))
const escopo = (c,t) => Array.isArray(c?.escopo) && c.escopo.includes(t.setorId)
const poder = c => c?.pcp === true && !c.posto && !c.design
const gestao = c => c?.gestao === true && !c.posto && !c.design
const alçada = (c,t) => !c.posto && !c.design && c.aprova === true && escopo(c,t)
const unico = (lista,id) => {
  if (!Array.isArray(lista)) return
  const a = lista.filter(x => x?.id === id)
  return a.length === 1 ? a[0] : undefined
}
const metadados = (s,osId,itemId) => {
  const os=unico(s.os,osId), item=unico(os?.itens,itemId)
  return pertence(s,os) && pertence(s,item) ? {os,item} : null
}
const ativa = p => p && !p.substituidaPor && p.ativa === true
const situacao = t => texto(t?.estado).toLowerCase()
const cancelada = t => /^cancelad[oa]$/.test(situacao(t))
const chave = (p,id) => p.destinos?.find(d=>d.id===id)
const selo = (p,id) => p.selos?.[id]
const loteOk = (s,p) => {
  if (!p.envio) return true
  const {id,total} = p.envio
  const recebidas = s.pranchas.filter(b=>b.empresa===p.empresa && b.osId===p.osId && b.envio?.id===id && ativa(b))
  return recebidas.length === total && new Set(recebidas.map(b=>b.envio.posicao)).size === total
}
// Identidade imutável de cada destino. Um remanejamento de equipe ou visita invalida o selo anterior.
function destino(s,p,t) {
  if (!pertence(s,t) || !idOk(t.id) || !idOk(t.setorId) || cancelada(t) ||
      p.osId!==t.osId || p.itemId!==t.itemId) return null
  if (referencia215(p.grupo)) {
    // Uma referência na fila de planejamento não ganha selo nem cria uma visita.
    if (t.grupo!=='' || p.grupo!==grupoJPG215(t) || t.visitaId || t.equipeId || !setorDoRoteiro215(s,t)) return null
  } else {
    if (p.grupo!==t.grupo || !grupos.includes(p.grupo)) return null
    // Só o endereçamento do JPG usa os demais setores do roteiro. A alçada e
    // a leitura no posto continuam vinculadas ao setor físico e à tarefa.
    if (Array.isArray(s.setores) && !pertence(s,unico(s.setores,t.setorId)) &&
        !(t.grupo==='Produção' && setorDoRoteiro215(s,t))) return null
  }
  if (t.grupo==='Instalação') {
    const v = unico(s.visitas,t.visitaId)
    if (!idOk(t.visitaId) || !idOk(t.equipeId) || !pertence(s,v) || v.osId!==t.osId || v.equipeId!==t.equipeId ||
        !Array.isArray(v.tarefas) || !v.tarefas.includes(t.id) || !pertence(s,unico(s.equipes,t.equipeId))) return null
  }
  return {id:t.id,setorId:t.setorId,...(t.revisaoSetor?{revisaoSetor:t.revisaoSetor}:{}),lote:String(t.lote??''),visitaId:t.visitaId||'',equipeId:t.equipeId||'',
    componente:String(t.componenteId??t.componente??''),posicao:String(t.posicao??''),qtd:String(t.qtd??'')}
}
function conferir(s,p,t) {
  const d=destino(s,p,t), anterior=chave(p,t?.id)
  return !!(d && anterior && p.tarefas.includes(t.id) && Object.keys(d).every(k=>d[k]===anterior[k]))
}
function assinaturaValida(p,d) {
  const a=selo(p,d.id)
  return !!(a && a.decisao==='Aprovado' && idOk(a.referencia) && a.digest===p.digest && digestOk(a.digest) &&
    a.empresa===p.empresa && a.pranchaId===p.id && a.revisao===p.revisao && a.blobId===p.blobId &&
    a.osId===p.osId && a.itemId===p.itemId && a.grupo===p.grupo && a.tarefaId===d.id &&
    Object.keys(d).every(k=>a.destino?.[k]===d[k]) && idOk(a.autor) && texto(a.nome) && texto(a.funcao) && Number.isFinite(a.em))
}
function aprovada(s,p,t) {
  return !!(!referencia215(p.grupo) && ativa(p) && p.empresa===s.empresa && idOk(p.blobId) && conferir(s,p,t) &&
    assinaturaValida(p,chave(p,t.id)) && loteOk(s,p))
}
export function liberada(s,tarefa) {
  const t=unico(s?.tarefas,tarefa?.id)
  if (!t || !pertence(s,t) || cancelada(t) || t.itemId!==tarefa.itemId || t.osId!==tarefa.osId ||
      t.grupo!==tarefa.grupo || !metadados(s,t.osId,t.itemId)) return false
  if (t.grupo==='') return true
  if (!grupos.includes(t.grupo)) return false
  const ps=(s.pranchas||[]).filter(p=>ativa(p) && p.empresa===s.empresa && p.tarefas.includes(t.id))
  return !!ps.length && ps.every(p=>aprovada(s,p,t))
}
function podeNoPosto(s,c,t) {
  if (!escopo(c,t) || !Array.isArray(c.tarefas) || !c.tarefas.includes(t.id)) return false
  if (t.grupo==='Instalação' && !unico(s.visitas,t.visitaId)?.liberada) return false
  if (t.equipeId) {
    const equipe=unico(s.equipes,t.equipeId)
    if (!Array.isArray(equipe?.pessoas) || !equipe.pessoas.includes(c.id)) return false
  }
  return true
}
function permitidos(s,p,c) {
  if (!sessao(s,c) || !ativa(p) || p.empresa!==s.empresa || !digestOk(p.digest) || !idOk(p.blobId) ||
      !metadados(s,p.osId,p.itemId)) return []
  if (c.design && (!acessoDesign215(s,c,p.osId) || p.grupo==='Instalação')) return []
  return p.tarefas.filter(id=>{
    const t=unico(s.tarefas,id)
    if (poder(c)||gestao(c)) return true
    if (c.design) return !!(t && pertence(s,t) && !cancelada(t) && t.osId===p.osId &&
      t.itemId===p.itemId && grupoJPG215(t)===p.grupo && setorDoRoteiro215(s,t) &&
      (!referencia215(p.grupo)||!t.visitaId&&!t.equipeId))
    if (referencia215(p.grupo)) return false
    if (!t || !conferir(s,p,t)) return false
    if (alçada(c,t)) return true
    return podeNoPosto(s,c,t) && aprovada(s,p,t)
  })
}
export function podeLer(s,prancha,ctx) {
  const p=unico(s?.pranchas,prancha?.id)
  return !!(p && p.empresa===s.empresa && (!prancha.empresa || prancha.empresa===s.empresa) &&
    (!prancha.digest || prancha.digest===p.digest) && (!prancha.blobId || prancha.blobId===p.blobId) &&
    (!prancha.versao || prancha.versao===p.versao) && (!prancha.revisao || prancha.revisao===p.revisao) && permitidos(s,p,ctx).length)
}
function estadoDestino(s,p,t) {
  if (!conferir(s,p,t)) return 'Revalidar destino'
  if (referencia215(p.grupo)) return 'Referência de planejamento'
  const a=selo(p,t.id)
  if (a?.decisao==='Aprovado' && assinaturaValida(p,chave(p,t.id))) return loteOk(s,p)?'Aprovado':'Envio incompleto'
  return a?.decisao==='Devolvido' || a?.decisao==='Revogado' ? a.decisao : 'Aguardando aprovação'
}
export function visiveis(s,ctx) {
  if (!sessao(s,ctx)) return []
  const out=[]
  for (const p of s.pranchas||[]) {
    const tarefas=permitidos(s,p,ctx)
    if (!tarefas.length) continue
    const selos=Object.create(null), estados=Object.create(null), motivos=Object.create(null), aprovadas=[]
    for (const id of tarefas) {
      const t=unico(s.tarefas,id)
      const a=selo(p,id)
      estados[id]=!t?'Revalidar destino':estadoDestino(s,p,t)
      if (a?.motivo) motivos[id]=a.motivo
      if (estados[id]==='Aprovado') {
        aprovadas.push(id)
        selos[id]={nome:a.nome,funcao:a.funcao,em:a.em,referencia:a.referencia}
      }
    }
    const {id,osId,itemId,grupo,versao,revisao,nome,ordem,principal}=p
    const v={id,osId,itemId,grupo,tarefas,versao,revisao,nome,ordem,principal,aprovadas,selos,estados,motivos,
      aprovada:aprovadas.length===tarefas.length,
      estado:new Set(Object.values(estados)).size===1?estados[tarefas[0]]:'Aprovação parcial'}
    if (ctx.design&&p.tarefas.length!==tarefas.length) v.reverDestinos215=true
    if (poder(ctx)||ctx.design) {
      v.digest=p.digest
      if (p.envio && !loteOk(s,p)) v.envio={...p.envio}
    }
    if (poder(ctx)) {
      v.historico=(p.historico||[]).map(e=>({acao:e.acao,nome:e.nome,em:e.em,revisao:e.revisao}))
      v.impactos=[...(p.impactos||[])]
    }
    out.push(v)
  }
  return out.sort((a,b)=>Number(b.principal)-Number(a.principal)||a.ordem-b.ordem||a.nome.localeCompare(b.nome,'pt-BR')||a.id.localeCompare(b.id))
}


const erros={acesso:'Sem autorização para essa prancha.',atual:'A prancha mudou. Atualize os dados e confira a revisão.',destino:'Confira item, grupo, setor, lote, equipe e visita dos destinos.'}
const motivosValidos=['Arquivo incorreto','Medidas divergentes','Versão incorreta','Falta de informação','Destino incorreto','Qualidade insuficiente','Revisão técnica']
function lista(ids) {
  exigir(Array.isArray(ids) && ids.length && ids.length<=250 && ids.every(idOk) && new Set(ids).size===ids.length,erros.destino)
  return [...ids]
}
function destinos(s,p,ids) {
  return lista(ids).map(id=>{
    const d=destino(s,p,unico(s.tarefas,id))
    exigir(d,erros.destino)
    return d
  })
}
function validarOrdem(valor) {
  exigir(Number.isInteger(valor) && valor>0 && valor<1000000,'Ordem inválida.')
  return valor
}
function validarEnvio(s,p,cmd,c) {
  if (!cmd.loteId && cmd.total==null && cmd.posicao==null) return
  const {loteId:id,total,posicao}=cmd
  exigir(idOk(id) && Number.isInteger(total) && total>=1 && total<=60 && Number.isInteger(posicao) &&
    posicao>=1 && posicao<=total,'Confira a identificação do lote de envio.')
  const anteriores=s.pranchas.filter(b=>ativa(b)&&b.envio?.id===id&&b.empresa===p.empresa)
  exigir(anteriores.every(b=>b.envio.total===total&&b.envio.autor===c.id&&b.osId===p.osId&&b.envio.posicao!==posicao),
    'Esse envio já foi processado ou pertence a outro lote. Atualize os dados.')
  p.envio={id,total,posicao,autor:c.id}
}
function validarBlob(s,p,cmd,c) {
  exigir(idOk(cmd.blobId)&&digestOk(cmd.digest),'JPG sem conteúdo validado no servidor.')
  exigir(!s.pranchas.some(b=>b.blobId===cmd.blobId&&(b.empresa!==s.empresa||b.digest!==cmd.digest)),'Conteúdo incompatível com o arquivo registrado.')
  const iguais=s.pranchas.filter(b=>ativa(b)&&b.empresa===s.empresa&&b.digest===cmd.digest&&b.osId===p.osId)
  const repetido=unico(iguais,cmd.reaproveitarId)
  if (iguais.length) {
    exigir(!iguais.some(b=>b.id===p.id),'O conteúdo é o mesmo da revisão vigente.')
    exigir(!s.pranchas.some(b=>ativa(b)&&b.empresa===s.empresa&&b.digest===cmd.digest&&b.osId===p.osId&&
      b.itemId===p.itemId&&b.grupo===p.grupo),'Esse JPG já existe para o item. Reaproveite a prancha ajustando os destinos.')
    exigir(repetido&&(!c.design||permitidos(s,repetido,c).length),'JPG já utilizado na O.S. Confirme o reaproveitamento do arquivo.')
  } else exigir(!cmd.reaproveitarId,erros.atual)
  p.blobId=repetido?.blobId||cmd.blobId
  p.digest=cmd.digest
}
function dadosDecisao(s,p,cmd,c) {
  const ids=lista(cmd.tarefas)
  const acao={'jpg.aprovar':'Aprovado','jpg.devolver':'Devolvido','jpg.revogar':'Revogado'}[cmd.tipo]
  exigir(!referencia215(p.grupo)&&!c.design&&texto(c.nome)&&texto(c.funcao)&&acao,erros.acesso)
  exigir(loteOk(s,p),'Conclua o envio do lote antes de decidir.')
  if (acao!=='Aprovado') exigir(motivosValidos.includes(cmd.motivo),'Selecione um motivo da lista.')
  for (const id of ids) {
    const t=unico(s.tarefas,id)
    exigir(t&&conferir(s,p,t)&&alçada(c,t),erros.acesso)
    const aprovadaAntes=assinaturaValida(p,chave(p,id))
    exigir(acao==='Revogado'?aprovadaAntes:!aprovadaAntes,erros.atual)
    exigir(selo(p,id)?.decisao!=='Devolvido','A prancha devolvida exige uma revisão.')
  }
  return {ids,acao}
}
function mapearImpacto(s,p,ids) {
  const tocadas=ids.filter(id=> {
    const t=unico(s.tarefas,id)
    return t && (t.inicioEm||t.fimEm||t.finalizadaEm||/execu|andamento|finaliz|conclu|retrabalho|pront|entreg|conferid/i.test(t.estado))
  })
  p.impactos=[...new Set([...(p.impactos||[]),...tocadas])]
}
function destinoDoEvento(p) {return p.destinos.map(d=>({...d}))}
function validarDesign(s,c,cmd) {
  const enviar=cmd.tipo==='jpg.enviar'
  const p=enviar?cmd:unico(s.pranchas,cmd.id)
  const negar=m=>{throw Object.assign(Error(m),{status:403})}
  if (!p||!acessoDesign215(s,c,p.osId)||(!enviar&&(!ativa(p)||p.empresa!==s.empresa))||
      p.grupo==='Instalação'||(cmd.osId!=null&&cmd.osId!==p.osId)||(cmd.itemId!=null&&cmd.itemId!==p.itemId))
    negar(erros.acesso)
  const atuais=enviar?[]:lista(p.tarefas)
  const novos=enviar||cmd.tipo==='jpg.destinos'?lista(cmd.tarefas):atuais
  // O arquivo continua no lote ao mudar de destino. Removê-lo na simulação
  // ocultaria a liberação de outros arquivos do mesmo lote já aprovados.
  const simulado=cmd.tipo==='jpg.destinos'?{...s,pranchas:s.pranchas.map(b=>b===p?{...b,tarefas:novos}:b)}:null
  for (const id of new Set([...atuais,...novos])) {
    const t=unico(s.tarefas,id)
    if (!destino(s,p,t)||!setorDoRoteiro215(s,t)||t.estado==='concluida'||t.fim!=null)
      negar('Este destino está encerrado ou indisponível para o Design. Consulte o PCP.')
    // Retirar o único arquivo pendente de uma fila com outro já aprovado
    // equivaleria a liberar a tarefa. Essa decisão continua com o PCP.
    if (!novos.includes(id)&&!liberada(s,t)&&liberada(simulado,t))
      negar('Retirar este destino liberaria a tarefa. Solicite a revisão do PCP.')
  }
}
export function alterarPranchas(s,cmd,ctx) {
  const c=ctx,tipo=cmd?.tipo
  exigir(sessao(s,c)&&Number.isFinite(c.agora)&&!c.posto&&Array.isArray(s.pranchas),erros.acesso)
  const gerencia=['jpg.enviar','jpg.revisar','jpg.destinos','jpg.ordenar'].includes(tipo)
  if (c.design && gerencia) validarDesign(s,c,cmd)
  else exigir(gerencia?poder(c):(!c.design&&['jpg.aprovar','jpg.devolver','jpg.revogar'].includes(tipo)&&c.aprova===true),erros.acesso)
  let p,anterior,acao,ids=[],motivo='',referencia=''
  const autor={autor:c.id,nome:texto(c.nome),funcao:texto(c.funcao),em:c.agora}
  if (tipo==='jpg.enviar') {
    exigir(idOk(cmd.osId)&&idOk(cmd.itemId)&&(grupos.includes(cmd.grupo)||s.piloto===true&&referencia215(cmd.grupo))&&metadados(s,cmd.osId,cmd.itemId),erros.destino)
    const nome=texto(cmd.nome)
    exigir(nome&&nome.length<=100&&!/[\x00-\x1f\x7f]/.test(nome),'Nome de prancha inválido.')
    p={id:crypto.randomUUID(),empresa:s.empresa,osId:cmd.osId,itemId:cmd.itemId,grupo:cmd.grupo,nome,
      ativa:true,revisao:1,versao:1,ordem:validarOrdem(cmd.ordem??s.pranchas.length+1),principal:cmd.principal===true,
      selos:Object.create(null),historico:[],impactos:[]}
    p.destinos=destinos(s,p,cmd.tarefas)
    p.tarefas=p.destinos.map(d=>d.id)
    validarBlob(s,p,cmd,c)
    validarEnvio(s,p,cmd,c)
    acao='Enviado'
  } else {
    anterior=unico(s.pranchas,cmd.id)
    exigir(ativa(anterior)&&anterior.empresa===s.empresa&&metadados(s,anterior.osId,anterior.itemId),erros.atual)
    exigir(anterior.versao===cmd.versao,erros.atual)
    p={...anterior,versao:anterior.versao+1,selos:Object.assign(Object.create(null),anterior.selos)}
    if (tipo==='jpg.revisar') {
      validarBlob(s,p,cmd,c)
      p.destinos=destinos(s,p,p.tarefas)
      p.id=crypto.randomUUID()
      p.anteriorId=anterior.id
      p.revisao++
      p.selos=Object.create(null)
      mapearImpacto(s,p,p.tarefas)
      acao='Nova revisão'
    } else if (tipo==='jpg.destinos') {
      const novos=destinos(s,p,cmd.tarefas)
      const afetados=p.tarefas.filter(id=>!novos.some(d=>d.id===id)||!conferir(s,p,unico(s.tarefas,id)))
      mapearImpacto(s,p,afetados)
      for(const id of afetados) delete p.selos[id]
      p.destinos=novos
      p.tarefas=novos.map(d=>d.id)
      acao='Destinos atualizados'
    } else if (tipo==='jpg.ordenar') {
      p.ordem=validarOrdem(cmd.ordem)
      p.principal=cmd.principal===true
      acao='Exibição atualizada'
    } else {
      ;({ids,acao}=dadosDecisao(s,p,cmd,c))
      referencia='IMP-'+crypto.randomUUID().toUpperCase()
      motivo=acao==='Aprovado'?'':cmd.motivo
      for(const id of ids) {
        p.selos[id]={...autor,decisao:acao,referencia,motivo,pranchaId:p.id,empresa:s.empresa,osId:p.osId,itemId:p.itemId,
          tarefaId:id,grupo:p.grupo,digest:p.digest,blobId:p.blobId,revisao:p.revisao,destino:{...chave(p,id)}}
      }
      if (acao!=='Aprovado') mapearImpacto(s,p,ids)
    }
  }
  // Histórico não integra a visão de postos. Toda decisão conserva a referência aos bytes originais.
  const evento={...autor,acao,pranchaId:p.id,empresa:s.empresa,digest:p.digest,blobId:p.blobId,revisao:p.revisao,
    versao:p.versao,osId:p.osId,itemId:p.itemId,grupo:p.grupo,destinos:destinoDoEvento(p),tarefas:ids,motivo,referencia}
  p.historico=[...p.historico,evento]
  if (tipo==='jpg.revisar') {
    anterior.ativa=false
    anterior.substituidaPor=p.id
    anterior.versao++
    anterior.historico=[...anterior.historico,{...evento,acao:'Substituído'}]
  }
  if (!anterior||tipo==='jpg.revisar') s.pranchas.push(p)
  else Object.assign(anterior,p)
  return {id:p.id,versao:p.versao}
}


// Analisa registros JPEG DCT sequenciais ou progressivos de 8 bits.
// O servidor confere marcadores, dimensões, tabelas, componentes, varreduras e fim do arquivo.
// Não substitui uma decodificação dos pixels para validar a arte.
export function validarJpeg(b) {
  const ok=v=>exigir(v,'JPG inválido, incompleto ou incompatível.')
  ok(b instanceof Uint8Array&&b.length>=64&&b.length<=4*1024*1024&&b[0]===255&&b[1]===216)
  const word=i=>b[i]*256+b[i+1]
  let i=2,h,w,sof=0,scans=0,segments=0,interval=0
  const quant=new Set(),ht=new Set(),componentes=new Map(),lidos=new Set()
  while (i<b.length) {
    ok(++segments<=4096&&b[i]===255)
    while(b[i]===255)i++
    const m=b[i++]
    if(m===217) {
      ok(sof&&scans&&i===b.length&&componentes.size===lidos.size)
      return {largura:w,altura:h}
    }
    const len=word(i),fim=i+len
    ok(len>=2&&fim<=b.length)
    i+=2
    if(m===192||m===193||m===194) {
      ok(!sof&&len>=11&&b[i]===8)
      sof=m; h=word(i+1); w=word(i+3)
      exigir(w&&h&&w<=12000&&h<=12000&&w*h<=24000000,'Dimensões do JPG incompatíveis. Limite de 24 megapixels e 12 mil pixels por lado.')
      const n=b[i+5]
      ok([1,3,4].includes(n)&&len===8+n*3)
      for(let j=i+6;j<fim;j+=3) {
        const x=b[j+1]>>4,y=b[j+1]&15
        ok(!componentes.has(b[j])&&x>0&&x<=4&&y>0&&y<=4&&b[j+2]<4)
        componentes.set(b[j],b[j+2])
      }
    } else if (m===219) {
      while (i<fim) {
        const q=b[i++],size=(q>>4)+1
        ok(size<=2&&(q&15)<=3&&i+64*size<=fim)
        quant.add(q&15)
        for(let j=0;j<64;j++,i+=size) ok((size===1?b[i]:word(i))>0)
      }
    } else if (m===196) {
      while(i<fim) {
        const tabla=b[i++]
        ok((tabla&15)<=3&&tabla<=19&&i+16<=fim)
        let n=0,room=1
        for(let j=0;j<16;j++){const x=b[i++];n+=x;room=room*2-x;ok(room>=0)}
        ok(n&&n<=256&&i+n<=fim)
        i+=n;ht.add(tabla)
      }
    } else if(m===221) {
      ok(len===4);interval=word(i)
    } else if(m===218) {
      ok(sof&&++scans<=300)
      const n=b[i++],from=b[fim-3],to=b[fim-2]
      ok(n&&n<=componentes.size&&len===6+2*n&&from<=to&&to<=63)
      if(sof!==194)ok(!from&&to===63&&!b[fim-1])
      else ok((!from&&!to)||(from>0&&n===1))
      const vistos=new Set()
      for(let j=0;j<n;j++) {
        const key=b[i++],tab=b[i++]
        ok(!vistos.has(key)&&componentes.has(key)&&quant.has(componentes.get(key)))
        if(!from) ok(ht.has(tab>>4))
        if(to) ok(ht.has(16+(tab&15)))
        vistos.add(key);lidos.add(key)
      }
      i=fim
      let datos=0
      while(i<b.length) {
        if(b[i]!==255) {i++;datos++;continue}
        if(b[i+1]===0){i+=2;datos++;continue}
        if(b[i+1]>=208&&b[i+1]<=215) {ok(interval&&datos);i+=2;continue}
        break
      }
      ok(datos&&i<b.length)
      continue
    } else ok((m>=224&&m<=239)||m===254)
    i=fim
  }
  falha('O JPG não tem marcador final.')
}

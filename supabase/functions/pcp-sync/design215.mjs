// Autorização pessoal por O.S. O vínculo é verificado novamente em cada leitura
// e escrita. O quadro visual pode agrupar filas sem habilitar postos de produção.
import {area210} from './oficina210.mjs'
import {base,organizacao210} from './estrutura.mjs'

const padrao=base().setores
const lista=a=>Array.isArray(a)?a:[]
const rh=id=>typeof id==='string'&&/^\d{6}$/.test(id)
function unico(xs,id){
 const achados=lista(xs).filter(x=>x?.id===id)
 if(achados.length===1)return achados[0]
}
function exigir(ok,mensagem,status=403){
 if(!ok)throw Object.assign(Error(mensagem),{status})
}
function ativa(s,id){
 const p=unico(s.pessoas,id)
 return rh(id)&&p?.ativo===true&&!p.desligado&&!p.idBloqueado&&!p.idRepetido
}
function aberta(s,id){
 const o=unico(s.os,id)
 return !!(id&&o&&o.empresa===s.empresa&&!o.cancelada&&!o.encerrada&&!o.finalizadaEm&&!o.bloqueada)
}

export function design215(s,id){
 if(s.piloto!==true||!ativa(s,id))return []
 const porOrdem=new Map()
 for(const a of lista(s.design215))if(a.pessoaId===id)
  porOrdem.set(a.osId,porOrdem.has(a.osId)?null:a)
 return [...porOrdem.values()].filter(a=>a&&a.por!==id&&rh(a.por)&&Number.isSafeInteger(a.em)&&
  aberta(s,a.osId)).map(a=>a.osId)
}
export function acessoDesign215(s,ctx,osId){
 return ctx?.design===true&&!ctx.posto&&!ctx.gestao&&!ctx.pcp&&!ctx.aprova&&
  lista(ctx.osDesign215).includes(osId)&&design215(s,ctx.id).includes(osId)
}

export function concederDesign215(s,c,ctx){
 exigir(s.piloto===true&&ctx?.gestao===true&&!ctx.posto&&!ctx.design&&ativa(s,ctx.id)&&
  Number.isSafeInteger(ctx.agora)&&c?.tipo==='acesso.design215','Somente a Gestão atribui o Design de uma O.S.')
 const {pessoaId,osId,ativo}=c
 exigir(rh(pessoaId)&&typeof osId==='string'&&osId.trim()&&typeof ativo==='boolean','Confira o ID do RH e a O.S.',400)
 exigir(pessoaId!==ctx.id,'A atribuição deve ser feita por outra pessoa da Gestão.')
 const registros=s.design215??[]
 exigir(Array.isArray(registros),'Revise os vínculos do Design.',409)
 const mesmo=a=>a.pessoaId===pessoaId&&a.osId===osId
 if(ativo){
  exigir(ativa(s,pessoaId)&&aberta(s,osId),'Confira se a pessoa está ativa no RH e a O.S. está disponível.',409)
  exigir(!lista(s.aprovadores).some(a=>a.pessoaId===pessoaId&&(!a.ate||a.ate>ctx.agora)),
   'Quem aprova pranchas não pode receber a atribuição de Design.')
  exigir(!registros.some(mesmo),'A pessoa já está vinculada a esta O.S.',409)
  s.design215=[...registros,{pessoaId,osId,por:ctx.id,em:ctx.agora}]
 }else{
  // A gestão pode revogar mesmo depois de desligamento, bloqueio ou encerramento.
  exigir(registros.some(mesmo),'Vínculo do Design não encontrado.',409)
  s.design215=registros.filter(a=>!mesmo(a))
 }
 return {alvo:(ativo?'Atribuir Design · ':'Revogar Design · ')+pessoaId,osId}
}

export const referencia215=grupo=>grupo==='Referência de instalação'||grupo==='Referência de produção'
export function grupoJPG215(t){
 if(t.grupo!=='')return t.grupo
 return t.saida==='instalacao'?'Referência de instalação':'Referência de produção'
}
export function setorDoRoteiro215(s,t){
 if(s.piloto!==true||!t)return false
 const setor=unico(s.estrutura?.ativa?.setores||padrao,t.setorId)
 return setor?.ativo===true&&setor.planejamento===true
}

// Projeção mínima. Inclusive antes do primeiro arquivo, o Design consegue
// escolher a etapa da peça sem consultar a lista de pessoas ou a programação.
export function visaoDesign215(s,ctx,pranchas){
 const ids=new Set(design215(s,ctx.id).filter(id=>acessoDesign215(s,ctx,id)))
 const os=s.os.filter(o=>ids.has(o.id)).map(o=>({
  id:o.id,numero:o.numero,cliente:o.cliente,prazo:o.prazo,
  itens:o.itens.map(({id,nome,qtd})=>({id,nome,qtd}))
 }))
 const tarefas=s.tarefas.filter(t=>ids.has(t.osId)&&t.estado!=='cancelada'&&
  (t.grupo==='Produção'||t.grupo===''&&!t.visitaId&&!t.equipeId)&&setorDoRoteiro215(s,t)).map(t=>({
   id:t.id,osId:t.osId,itemId:t.itemId,setorId:t.setorId,area210:area210(t),
   nome:t.nome,estado:t.estado,grupo:t.grupo,saida:t.saida,lote:t.lote,qtd:t.qtd,
   posicao:t.posicao,componente:t.componente,conferencia:t.conferencia,...(t.fim!=null?{encerrada215:true}:{})
  }))
 const cat={setores:s.estrutura?.ativa?.setores||padrao}
 const mapa=organizacao210(cat)
 const nome=id=>unico(s.quadro211,id)?.titulo||unico(mapa,id)?.nome||unico(cat.setores,id)?.nome||id
 const setores=campo=>Array.from(new Set(tarefas.map(t=>t[campo])),id=>({id,nome:nome(id)}))
 return {empresa:s.empresa,versao:s.versao,piloto:true,os,tarefas,
  setores:setores('setorId'),destinosJPG215:setores('area210'),maquinas:[],
  pranchas:lista(pranchas).filter(p=>ids.has(p.osId))}
}

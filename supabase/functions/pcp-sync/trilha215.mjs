// Identidade da sessão já vinculada ao RH. Nunca usar autor, hora ou nome do pedido.
export function assinatura215(s,ctx){
 const pessoas=s.pessoas.filter(p=>p.id===ctx.id)
 return {por:ctx.id,em:ctx.agora,nome:pessoas.length===1?pessoas[0].nome:''}
}
export function passagem215(s,t,ctx){
 const maquina=s.maquinas.find(m=>m.id===t.maquinaId)
 const jpgs=s.pranchas.filter(p=>p.ativa&&p.osId===t.osId&&p.itemId===t.itemId&&p.tarefas.includes(t.id))
  .map(p=>({id:p.id,nome:p.nome,revisao:p.revisao,referencia:p.selos?.[t.id]?.referencia||''}))
 const proximas=s.tarefas.filter(k=>k.osId===t.osId&&k.estado!=='cancelada'&&k.dependencias.includes(t.id))
  .map(k=>({id:k.id,nome:k.nome,setorId:k.setorId}))
 return {...assinatura215(s,ctx),terminal:ctx.terminalId||'',setorId:t.setorId,
  maquinaId:t.maquinaId||'',nomeMaquina:maquina?.nome||'',proximas,jpgs}
}
// O alvo de um evento vem do registro validado, inclusive para criação com ID novo.
export function vinculo215(s,c,t){
 if(c.tipo==='os.abrir'){
  const o=s.os.at(-1)
  return {osId:o.id,alvo:'O.S. '+o.numero}
 }
 if(c.tipo.startsWith('jpg.')){
  const p=['jpg.enviar','jpg.revisar'].includes(c.tipo)?s.pranchas.at(-1):s.pranchas.find(k=>k.id===c.id)
  return {osId:p.osId,itemId:p.itemId,alvo:p.nome,pranchaId:p.id,grupo:p.grupo,revisaoJPG:p.revisao,
   tarefas:[...(['jpg.aprovar','jpg.devolver','jpg.revogar'].includes(c.tipo)?p.historico.at(-1).tarefas:p.tarefas)]}
 }
 if(t&&['finalizar','retrabalho','reconferir','corrigir','reaproveitar','mover','distribuir','atribuir','reter','liberar'].includes(c.tipo))
  return {osId:t.osId,tarefaId:t.id,itemId:t.itemId,setorId:t.setorId}
 return {}
}

const {test}=require('node:test')
const A=require('node:assert/strict')
const {validarJpeg,alterarPranchas:alterar,podeLer,visiveis,liberada}=require('../supabase/functions/pcp-sync/pranchas.mjs')
const jpgs=["/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAEAAYDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABQb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCnAUQF/9k=","/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAEAAYDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAVAQEBAAAAAAAAAAAAAAAAAAAEBf/aAAwDAQACEAMQAAABpiiD/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABDz/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k="].map(x=>Buffer.from(x,'base64'))
const t0=Date.UTC(2026,11,23,14,12)
const c={id:'pcp',nome:'Planejamento',funcao:'PCP',pcp:true,agora:t0}
const a={id:'coord',nome:'Pessoa exemplo',funcao:'Coordenação',aprova:true,escopo:['impressao','acabamento','rua'],agora:t0}
const posto={id:'pessoa',escopo:['impressao'],posto:true,tarefas:['imp'],agora:t0}
function estado() {
  const t=(id,setorId,eq,vi)=>({id,osId:'o',itemId:'i',setorId,grupo:eq?'Instalação':'Produção',equipeId:eq,visitaId:vi,lote:id})
  return {empresa:'x',os:[{id:'o',itens:[{id:'i'},{id:'i2'}]},{id:'outra',itens:[{id:'i'}]}],
    setores:['impressao','acabamento','rua'].map(id=>({id})),equipes:[{id:'eq',pessoas:['pessoa']},{id:'eq2',pessoas:['outro']}],
    visitas:[{id:'v',equipeId:'eq',osId:'o',tarefas:['col1'],liberada:true},{id:'v2',equipeId:'eq2',osId:'o',tarefas:['col2'],liberada:true}],
    tarefas:[t('imp','impressao'),t('acab','acabamento'),t('col1','rua','eq','v'),t('col2','rua','eq2','v2'),
      {...t('ret','acabamento'),grupo:''},{...t('i2','impressao'),itemId:'i2'}],pranchas:[]}
}
function enviar(s,d=1,o={}) {
  alterar(s,{tipo:'jpg.enviar',osId:'o',itemId:'i',tarefas:['imp'],nome:'Arte',grupo:'Produção',digest:String(d).repeat(64),blobId:'b'+d,...o},c)
  return s.pranchas.at(-1)
}
function cmd(s,p,tipo='aprovar',ctx=a,data={}) {
  return alterar(s,{id:p.id,versao:p.versao,tarefas:p.tarefas,tipo:'jpg.'+tipo,...data},ctx)
}
test('JPG sequencial e progressivo, conteúdo e marcadores reais',()=>{
  for(const j of jpgs) A.deepEqual(validarJpeg(j),{largura:6,altura:4})
})
test('Rejeita renomeado, falso JPEG, truncado, conteúdo após EOI, tabelas inválidas e excesso de bytes/pixels',()=>{
  const j=jpgs[0],ruim=Buffer.from(j),grande=Buffer.from(j)
  ruim[ruim.indexOf(Buffer.from([255,219]))+2]=255
  grande[grande.indexOf(Buffer.from([255,192]))+5]=254
  for (const b of [new Uint8Array(4194305),Buffer.from('%PDF-1.2'),Buffer.from([255,216,...Array(100).fill(1),255,217]),
    j.subarray(0,-4),Buffer.concat([j,Buffer.from('!')]),ruim,grande,undefined]) A.throws(()=>validarJpeg(b))
})
test('Nega outro grupo, outra O.S., item, destino vazio, posto PCP e nome como credencial',()=>{
  const s=estado()
  for(const v of [{grupo:'Outros'},{itemId:'i2'},{osId:'outra'},{tarefas:[]},{tarefas:['imp','imp']},{tarefas:['ret']},{grupo:'Instalação'},{digest:'a'}]) A.throws(()=>enviar(s,1,v))
  const p=enviar(s)
  for(const v of [c,{...a,aprova:false},{...a,empresa:'outra'},{...a,posto:true},{...a,escopo:['rua']},{...a,id:''},{...a,escopo:['*']}]) A.throws(()=>cmd(s,p,'aprovar',v))
  A.throws(()=>cmd(s,p,'destinos',{...c,posto:true}))
  A.equal(p.versao,1);A.equal(visiveis(s,posto).length,0)
})
test('Qualquer pessoa autorizada por vínculo individual pode decidir sozinha no seu escopo',()=>{
  for(const funcao of ['Coordenação','Direção','Coordenação comercial']) {
    const s=estado(), p=enviar(s)
    cmd(s,p,'aprovar',{...a,funcao})
    A.equal(liberada(s,s.tarefas[0]),true)
    const v=visiveis(s,posto)[0]
    A.equal(v.selos.imp.funcao,funcao);A.equal(v.selos.imp.em,t0);A.equal(v.aprovada,true)
    A.ok(!v.blobId&&!v.digest&&!v.historico)
    A.throws(()=>cmd(s,p))
  }
})
test('Compartilhada e exclusiva, revisão pendente bloqueia somente o destino',()=>{
  const s=estado(),p=enviar(s,1,{tarefas:['imp','acab']}),q=enviar(s,2)
  A.equal(liberada(s,s.tarefas[4]),true)
  cmd(s,p)
  A.equal(liberada(s,s.tarefas[1]),true);A.equal(liberada(s,s.tarefas[0]),false)
  cmd(s,q)
  const [v,w]=visiveis(s,posto)
  A.notEqual(v.selos.imp.referencia,w.selos.imp.referencia)
  A.deepEqual(v.tarefas,['imp']);A.equal(v.selos.acab,undefined)
  A.equal(podeLer(s,q,{...posto,tarefas:[]}),false)
  A.equal(podeLer(s,q,{...posto,escopo:['acabamento']}),false)
  A.equal(podeLer(s,q,{...posto,empresa:'y'}),false)
  A.equal(liberada(s,s.tarefas[0]),true)
})
test('Recusa motivada, escopo fora de alçada e duplo toque sem efeito parcial',()=>{
  const s=estado(),p=enviar(s,1,{tarefas:['imp','acab']})
  const restrito={...a,escopo:['impressao']}
  A.throws(()=>cmd(s,p,'aprovar',restrito))
  A.throws(()=>cmd(s,p,'devolver',a,{motivo:'livre'}))
  cmd(s,p,'aprovar',restrito,{tarefas:['imp']})
  A.throws(()=>cmd(s,p,'aprovar',a,{versao:1,tarefas:['acab']}))
  cmd(s,p,'devolver',a,{motivo:'Medidas divergentes',tarefas:['acab']})
  A.equal(liberada(s,s.tarefas[0]),true); A.equal(liberada(s,s.tarefas[1]),false)
  A.throws(()=>cmd(s,p,'aprovar',a,{tarefas:['acab']}))
  A.equal(p.historico.length,3)
})
test('Versão, referência, revisão e histórico. Desautoriza acesso antigo ao trocar conteúdo',()=>{
  const s=estado(),p=enviar(s)
  cmd(s,p);s.tarefas[0].estado='Em execução'
  const copia=structuredClone(p)
  cmd(s,p,'revisar',c,{blobId:'b2',digest:'2'.repeat(64)})
  const v=s.pranchas.at(-1)
  A.equal(v.revisao,2);A.deepEqual(v.impactos,['imp'])
  A.equal(podeLer(s,copia,posto),false);A.equal(podeLer(s,p,c),false)
  A.equal(liberada(s,s.tarefas[0]),false);A.equal(visiveis(s,posto).length,0)
  A.throws(()=>cmd(s,p));cmd(s,v)
  A.notEqual(v.selos.imp.referencia,copia.selos.imp.referencia)
  v.digest='a'.repeat(64);A.equal(podeLer(s,v,posto),false)
  A.equal(liberada(s,s.tarefas[0]),false)
})
test('Acrescentar e remover destino conserva apenas aprovação compatível. Revogação corta o acesso',()=>{
  const s=estado(),p=enviar(s);cmd(s,p)
  const ref=p.selos.imp.referencia
  cmd(s,p,'destinos',c,{tarefas:['imp','acab']})
  A.equal(p.selos.imp.referencia,ref);A.equal(liberada(s,s.tarefas[1]),false)
  cmd(s,p,'aprovar',a,{tarefas:['acab']})
  cmd(s,p,'destinos',c,{tarefas:['acab']})
  A.equal(liberada(s,s.tarefas[1]),true);A.equal(podeLer(s,p,posto),false)
  cmd(s,p,'revogar',a,{motivo:'Revisão técnica'})
  A.equal(liberada(s,s.tarefas[1]),false)
})
test('Imagens de instalação isoladas por equipe e visita, inclusive acesso direto e troca da escala',()=>{
  const s=estado(),p=enviar(s,1,{grupo:'Instalação',tarefas:['col1']}),q=enviar(s,2,{grupo:'Instalação',tarefas:['col2']})
  const v={...posto,escopo:['rua'],tarefas:['col1','col2']}
  cmd(s,p);cmd(s,q);A.equal(podeLer(s,p,v),true);A.equal(podeLer(s,q,v),false)
  A.equal(visiveis(s,v).length,1)
  s.visitas[0].liberada=false;A.equal(podeLer(s,p,v),false)
  s.visitas[0].liberada=true;s.tarefas[2].visitaId='v2'
  A.equal(liberada(s,s.tarefas[2]),false)
  A.equal(podeLer(s,p,v),false)
})
test('Lote só aprova após último arquivo, sem repetir posição nem conteúdo',()=>{
  const s=estado(),envio={loteId:'lote',total:2,posicao:1}
  const p=enviar(s,1,envio)
  A.throws(()=>cmd(s,p)); A.throws(()=>enviar(s,2,envio))
  A.throws(()=>enviar(s,1,{...envio,posicao:2}))
  const q=enviar(s,2,{...envio,posicao:2,principal:true})
  cmd(s,p);cmd(s,q)
  A.equal(visiveis(s,posto)[0].id,q.id)
  A.equal(liberada(s,s.tarefas[0]),true)
  A.throws(()=>enviar(s,1,{itemId:'i2',tarefas:['i2']}))
  const r=enviar(s,1,{itemId:'i2',tarefas:['i2'],reaproveitarId:p.id})
  A.equal(r.blobId,p.blobId);A.equal(liberada(s,s.tarefas[5]),false)
})

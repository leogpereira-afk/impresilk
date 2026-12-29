/* PCP | galeria privada de consulta. Nenhum conteúdo é persistido no dispositivo. */
;(function (W,D) {
'use strict'
const GRUPOS=['Produção','Instalação']
const REF_PROD='Referência de produção',REF_INST='Referência de instalação'
const referencia=g=>g===REF_PROD||g===REF_INST
const grupoAlvo=(s,t)=>s.piloto&&t.grupo===''?(t.saida==='instalacao'?REF_INST:REF_PROD):t.grupo
function grupos(x) {
  const {s,ctx}=x.ui
  if(!s.piloto)return GRUPOS
  if(ctx.posto||!(ctx.pcp||ctx.gestao||ctx.design)||!Array.isArray(s.destinosJPG215))return ['Produção']
  return ['Produção',REF_PROD,REF_INST]
}
const MOTIVOS=['Arquivo incorreto','Medidas divergentes','Versão incorreta','Falta de informação','Destino incorreto','Qualidade insuficiente','Revisão técnica']
const css='.fx-jpg{--jp:#143a50;--ja:#007560;--jb:#d5e2e8;line-height:1.45;min-width:0;overflow-wrap:anywhere;color:inherit}.fx-jpg *{box-sizing:border-box}.fx-jpg .jp-r{display:flex;flex-wrap:wrap;gap:.55rem;align-items:center;margin:.55rem 0}.fx-jpg .jp-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:.8rem}.fx-jpg .jp-p{border:1px solid var(--jb);border-radius:14px;padding:.85rem;margin:.5rem 0;min-width:0}.fx-jpg .jp-mini{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#eaf2f4;border-radius:9px}.fx-jpg button{cursor:pointer;white-space:normal;max-width:100%}.fx-jpg button:disabled{opacity:.6;cursor:not-allowed}.fx-jpg .jp-tab[aria-pressed=true]{background:var(--jp);color:white}.fx-jpg .jp-st{font-size:.82em;display:inline-flex;padding:.25em .6em;background:#fff5db;color:#784718;border-radius:8px}.fx-jpg .jp-ok{background:#dcf6ee;color:#005f4c}.fx-jpg .jp-err{color:#952b26;background:#fff1ee;border-radius:.55rem;padding:.55rem}.fx-jpg .jp-check{padding:.3rem .4rem;display:flex;align-items:center;gap:.4rem}.fx-jpg input[type=checkbox]{width:1.1rem;height:1.1rem;flex:none}.fx-jpg input,.fx-jpg select{max-width:100%;min-width:0}.fx-jpg .jp-list{max-height:13rem;overflow:auto;border:1px solid var(--jb);border-radius:8px}.fx-jpg summary{cursor:pointer;font-weight:650}.fx-jpg .jp-ref{color:var(--ja);border:0;background:#f0faf7;display:block;overflow-wrap:anywhere;font-size:.88em;padding:.45rem;width:100%;text-align:left}.fx-jpg .jp-tag{width:100%;height:auto;display:block}.fx-jpg .jp-file{padding:.45rem 0}.fx-jpg.jp-view{background:#fff;color:#12354a;max-width:100vw;max-height:100dvh;width:100vw;height:100dvh;margin:auto;border:0;padding:1rem;z-index:99999}.fx-jpg.jp-view[open]{display:flex;flex-direction:column}.fx-jpg.jp-view::backdrop{background:#0e2536bd}.fx-jpg.jp-view .jp-fit{overflow:auto;flex:1;background:#ebf0f3;touch-action:pan-x pan-y pinch-zoom;border-radius:10px}.fx-jpg.jp-view .jp-fit img{display:block;margin:auto;max-width:none;object-fit:contain}.fx-jpg.jp-view .jp-foot{max-height:31vh;overflow:auto}.fx-jpg.jp-view .jp-tag{max-width:660px;margin:auto}.fx-jpg.jp-view .jp-ref{text-align:center}.fx-jpg .jp-cmd{flex:1;min-width:min(11rem,100%)}'
const node=(tag,cl,txt)=>{const e=D.createElement(tag);if(cl)e.className=cl;if(txt!=null)e.textContent=String(txt);return e}
function box(cl,...children){const e=node('div',cl);e.append(...children.filter(Boolean));return e}
const row=(...els)=>box('jp-r',...els)
const panel=(...els)=>box('jp-p',...els)
const small=t=>node('div','fx-muted',t)
const strong=t=>node('strong','',t)
const badge=t=>node('span','jp-st'+(t==='Aprovado'?' jp-ok':''),t)
const msg=e=>String(e?.message||e||'Não foi possível concluir.').slice(0,400)
const props=(tag,o)=>Object.assign(node(tag),o)
const by=(arr,id)=>(arr||[]).find(v=>v.id===id)
const rev=p=>'Rev. '+String(p.revisao).padStart(2,'0')
const css215='.fx-jpg .jp-setores{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(215px,100%),1fr));gap:.5rem;margin:.55rem 0}.fx-jpg .jp-setor{border:1px solid var(--jb);border-radius:10px;padding:.5rem}.fx-jpg .jp-setor:has(input:checked){border-color:#15967b;background:#149e860c}.fx-jpg .jp-setor>label{font-weight:700}.fx-jpg .jp-setor summary{font-size:.9em;padding:.2rem .5rem}.fx-jpg .jp-setor input{accent-color:var(--ja)}.fx-jpg .jp-resumo{font-weight:650;color:var(--ja);margin:.4rem 0}.fx-jpg .jp-setor .jp-check{cursor:pointer;min-height:2.5rem}'
const concedida=(ui,id)=>{
  const o=by(ui.s.os,id),c=ui.ctx
  return !!(ui.s.piloto&&c.design===true&&!c.posto&&!c.pcp&&!c.aprova&&!c.gestao&&Array.isArray(c.osDesign215)&&c.osDesign215.includes(id)&&
    o&&!o.bloqueada&&!o.cancelada&&!o.encerrada&&!o.finalizadaEm)
}
const ok=x=>x.ui.ctx.design?concedida(x.ui,x.osId):!!(x.ui.ctx.pcp&&!x.ui.ctx.posto)
const podeExportar=c=>!!((c?.pcp||c?.gestao)&&!c.posto&&!c.design)
const idSessao=ui=>JSON.stringify([ui.s.empresa,ui.ctx.id,ui.ctx.posto,ui.ctx.pcp,ui.ctx.gestao,ui.ctx.aprova,ui.ctx.design,ui.ctx.osDesign215])
const duracao=ms=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms).replace(',','   •')+' BRT'
let ativo=null,janela=null,observador=null
function avisar(ui,t){if(typeof ui.aviso==='function')ui.aviso(t)}
function botao(t,f,prim=false) {
  const b=node('button','fx-btn'+(prim?' fx-primary':''),t)
  b.type='button'
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await f()}catch(e){const n=node('div','jp-err',msg(e));n.setAttribute('role','alert');b.after(n)}finally{b.disabled=false}}
  return b
}
function lista(pares,valor,mudou) {
  const e=node('select','fx-field')
  for(const [v,t] of pares)e.append(props('option',{value:v,textContent:t}))
  e.value=valor;e.onchange=()=>mudou(e.value);return e
}
function campo(rotulo,ctrl) {
  const l=node('label','jp-cmd')
  l.append(small(rotulo),ctrl);return l
}
function check(rotulo,marcado,mudou) {
  const c=props('input',{type:'checkbox',checked:!!marcado})
  c.onchange=()=>mudou(c.checked)
  const l=node('label','jp-check'); l.append(c,D.createTextNode(rotulo));return l
}
function expander(t,...filhos){const d=node('details','jp-p');d.append(node('summary','',t),...filhos);return d}
const visao=(p,id)=>p.estados?.[id]||p.estado
const alvo=(p,tarefaId)=>tarefaId||p.aprovadas?.[0]||p.tarefas[0]
const setorId=t=>t.area210||t.setorId
const setorNome=(s,id)=>by(s.destinosJPG215,id)?.nome||by(s.oficina210,id)?.nome||by(s.setores,id)?.nome||id
function descricao(s,t) {
  const v=by(s.visitas,t.visitaId),e=by(s.equipes,t.equipeId)
  return [setorNome(s,setorId(t)),t.nome,t.componente,t.lote,t.posicao,v?.nome,e?.nome].filter(Boolean).join(' · ')
}
function selo(ui,p,id) {
  const a=p.selos?.[id],os=by(ui.s.os,p.osId),item=by(os?.itens,p.itemId)
  if (!a?.referencia||!p.aprovadas.includes(id))throw new Error('A aprovação desta prancha está pendente.')
  const cv=props('canvas',{width:1350,height:427,className:'jp-tag'})
  const g=cv.getContext('2d'),cor='#007560',claro='#f1faf7'
  const ret=(x,y,w,h,r,bg,linha,borda)=>{
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=bg;g.fill()
    if(linha){g.strokeStyle=linha;g.lineWidth=borda;g.stroke()}
  }
  const mostra=(txt,x,y,tam,w,fill=cor,alin='left')=>{
    g.fillStyle=fill;g.font='bold '+tam+'px Arial,sans-serif';g.textAlign=alin;g.fillText(txt,x,y,w)
  }
  g.fillStyle='#fff';g.fillRect(0,0,1350,427)
  ret(16,16,1318,393,33,'white',cor,4.5)
  ret(32,32,1286,361,24,claro,'#72cdb9',1.5)
  ret(75,67,108,108,54,cor);ret(1027,75,245,81,17,cor)
  g.beginPath();g.moveTo(105,121);g.lineTo(123,139);g.lineTo(156,102)
  g.lineWidth=8;g.lineCap='round';g.lineJoin='round';g.strokeStyle='white';g.stroke()
  mostra('LAYOUT APROVADO',220,137,58,790)
  mostra(rev(p).toUpperCase(),1150,128,40,224,'white','center')
  g.fillStyle='#72cdb9';g.fillRect(80,193,1190,1)
  mostra(a.nome+'   •   '+a.funcao,80,255,37,780,'#0c273c')
  mostra(duracao(a.em),1264,255,35,390,cor,'right')
  mostra('O.S. '+(os?.numero||p.osId)+'   /   '+(item?.nome||p.itemId)+'   /   '+p.nome,80,317,34,1000)
  mostra('IMPRESILK',1268,317,30,170,cor,'right')
  mostra(a.referencia+((!ativo?.ui.s.piloto&&W.OficinaExemplo)?'    •    SIMULAÇÃO LOCAL':'    •    CONSULTA INTERNA'),80,365,26,1188,'#52667d')
  cv.setAttribute('role','img')
  cv.setAttribute('aria-label',['Impresilk. Layout aprovado',rev(p),a.nome,a.funcao,duracao(a.em),a.referencia].join(' · '))
  return cv
}
async function conferir(ui,p,t) {
  if(!navigator.onLine)throw new Error('Sem conexão para confirmar a revisão.')
  const a=p.selos?.[t]
  if(!a?.referencia||!p.aprovadas?.includes(t)||typeof ui.verificar!=='function')throw new Error('É preciso confirmar a aprovação no servidor.')
  const atual=await ui.verificar(p.id,t,a.referencia)
  if(!atual||atual.osId!==p.osId||atual.id!==p.id||atual.itemId!==p.itemId||atual.revisao!==p.revisao||
     atual.versao!==p.versao||atual.grupo!==p.grupo||!atual.aprovadas?.includes(t)||atual.selos?.[t]?.referencia!==a.referencia)
    throw new Error('Prancha substituída ou acesso alterado. Atualize o cartão.')
  return atual
}
async function decodificar(b) {
  if(!(b instanceof Blob)||!b.size||b.size>4194304) throw new Error('Escolha um JPG de até 4 MiB.')
  const dados=new Uint8Array(await b.slice(0,3).arrayBuffer())
  if(dados[0]!==255||dados[1]!==216||dados[2]!==255)throw new Error('O conteúdo não é JPEG.')
  const img=await createImageBitmap(b)
  if(img.width>12000||img.height>12000||img.width*img.height>24000000){img.close();throw new Error('A imagem ultrapassa 24 megapixels ou 12 mil pixels por lado.')}
  return img
}
// Antes de mostrar o selo, conferir o início e o fim do JPEG e decodificar a imagem.
async function jpgCompleto220(b){
  const erro=()=>new Error('JPG incompleto ou inválido. Atualize o cartão e tente de novo.')
  if(!(b instanceof Blob)||b.size<64||b.size>4194304)throw erro()
  const [ini,fim]=await Promise.all([b.slice(0,3).arrayBuffer(),b.slice(-2).arrayBuffer()])
  const a=new Uint8Array(ini),z=new Uint8Array(fim)
  if(a[0]!==255||a[1]!==216||a[2]!==255||z[0]!==255||z[1]!==217)throw erro()
  return b
}
async function carimbado(ui,prancha,tarefaId) {
  if(referencia(prancha.grupo))throw new Error('Referências de planejamento não recebem selo.')
  if(!podeExportar(ui.ctx))throw new Error('Exportação restrita à gestão e ao PCP.')
  const sid=idSessao(ui),id=alvo(prancha,tarefaId)
  const p=await conferir(ui,prancha,id)
  const im=await decodificar(await jpgCompleto220(await ui.imagem(p.id)))
  try {
    const marca=selo(ui,p,id)
    const escala=Math.min(1,Math.sqrt(11900000/(im.width*im.height)),7600/im.width,7600/im.height)
    const w=Math.round(im.width*escala),h=Math.round(im.height*escala),largura=Math.max(1350,w)
    const sw=Math.min(2700,largura),sh=Math.round(sw*427/1350)
    const cv=props('canvas',{width:largura,height:h+sh})
    const g=cv.getContext('2d')
    g.fillStyle='white';g.fillRect(0,0,cv.width,cv.height)
    g.drawImage(im,Math.floor((largura-w)/2),0,w,h)
    g.drawImage(marca,Math.floor((largura-sw)/2),h,sw,sh)
    const blob=await new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(new Error('Falha ao gerar JPG de consulta.')),'image/jpeg',0.94))
    await conferir(ui,p,id)
    if(sid!==idSessao(ui)||!podeExportar(ui.ctx))throw new Error('Sessão alterada. Reabra a prancha.')
    return new File([blob],('PCP-'+p.nome+'-R'+p.revisao+'-'+p.selos[id].referencia).replace(/[^\w.-]/g,'_')+'.jpg',{type:'image/jpeg'})
  } finally {im.close()}
}
function rodape(ui,p,id) {
  const a=p.selos?.[id],ret=box('jp-foot')
  if(referencia(p.grupo)){ret.append(badge('Referência de planejamento · sem selo'));return ret}
  if(!a||!p.aprovadas.includes(id)){ret.append(badge(visao(p,id)));return ret}
  const info=small((!ativo?.ui.s.piloto&&W.OficinaExemplo)?'Conferência local, válida só nesta simulação.':'Toque na referência para confirmar a vigência no servidor.')
  const link=botao(a.referencia,async()=>{
    const origem=janela
    info.textContent='Conferindo autorização…'
    try {const atual=await conferir(ui,p,id)
      if(!info.isConnected)return
      info.textContent=((!ativo?.ui.s.piloto&&W.OficinaExemplo)?'Vigente nesta simulação · ':'Vigente no servidor · ')+atual.nome+' · '+rev(atual)+' · '+a.nome+' · '+a.funcao+' · '+duracao(a.em)
    } catch(e){
      if(!info.isConnected)return
      info.textContent='Sem confirmação. '+msg(e)
      if(origem!==janela)return
      if(origem?.el.contains(info))fechar()
      avisar(ui,info.textContent)
    }
  })
  link.className='jp-ref'
  ret.append(selo(ui,p,id),link,info)
  return ret
}
function fechar() {
  if(!janela)return
  const j=janela; janela=null
  if(j.url)URL.revokeObjectURL(j.url)
  if(j.el.open)j.el.close()
  j.el.remove()
  if(j.anterior?.isConnected)j.anterior.focus({preventScroll:true})
}
function abrir(ui,p,tarefaId) {
  fechar()
  if(ui.ctx.design&&!concedida(ui,p.osId))throw new Error('Acesso de Design indisponível nesta O.S.')
  const el=node('dialog','fx fx-jpg jp-view')
  const j=janela={el,anterior:D.activeElement,ui,sid:idSessao(ui),vez:0}
  el.setAttribute('aria-label','Consulta de pranchas');el.oncancel=e=>{e.preventDefault();fechar()}
  el.append(node('style','',css))
  const titulo=strong(p.nome),imagem=box('jp-fit'),fim=box('jp-foot')
  const pags=ui.s.pranchas.filter(x=>x.osId===p.osId&&x.grupo===p.grupo&&(!tarefaId||x.tarefas.includes(tarefaId)))
  let i=pags.findIndex(x=>x.id===p.id)
  if(i===-1){fechar();throw new Error('Imagem indisponível para este destino.')}
  let zoom=1,img
  function ampliar(k){zoom=Math.max(1,Math.min(5,k));if(img){img.style.width=zoom*100+'%';img.style.height=zoom*100+'%'}}
  async function mudar(n){
    const vez=++j.vez
    if(j.url){URL.revokeObjectURL(j.url);j.url=null}
    const vigente=()=>j===janela&&vez===j.vez&&ui.ctx&&ui.s&&j.sid===idSessao(ui)
    i=(n+pags.length)%pags.length
    const x=pags[i],id=alvo(x,tarefaId)
    titulo.textContent=(i+1)+' / '+pags.length+' · '+x.nome+' · '+rev(x)
    imagem.replaceChildren(small('Carregando JPG…'));fim.replaceChildren()
    try{
      const carimbo=!referencia(x.grupo)&&(x.selos?.[id]||x.aprovadas?.includes(id))
      if(carimbo)await conferir(ui,x,id)
      if(!vigente())return
      const b=await jpgCompleto220(await ui.imagem(x.id))
      if(!vigente())return
      j.url=URL.createObjectURL(b)
      const previa=props('img',{alt:x.nome,src:j.url})
      try{await previa.decode()}catch{throw new Error('Não foi possível abrir o JPG. Verifique o arquivo e tente novamente.')}
      if(!vigente())return
      const w=previa.naturalWidth,h=previa.naturalHeight
      if(!w||!h||w>12000||h>12000||w*h>24000000)throw new Error('Confira as dimensões do JPG antes de usar.')
      const atual=carimbo?await conferir(ui,x,id):x
      if(!vigente())return
      img=previa
      imagem.replaceChildren(img);ampliar(1);imagem.scrollTo(0,0)
      fim.replaceChildren(rodape(ui,atual,id))
      if(!referencia(atual.grupo)&&podeExportar(ui.ctx)&&atual.aprovadas.includes(id))fim.append(botao('Salvar JPG com selo',async()=>{
        let arquivo
        try{arquivo=await carimbado(ui,atual,id)}
        catch(e){
          if(j===janela&&vez===j.vez){
            fechar()
            avisar(ui,'Não foi possível confirmar o JPG. '+msg(e))
          }
          return
        }
        if(!vigente())return
        const href=URL.createObjectURL(arquivo)
        props('a',{href,download:arquivo.name}).click()
        setTimeout(()=>URL.revokeObjectURL(href),2000)
      }))
    }catch(e){
      if(j===janela&&vez===j.vez){
        if(j.url){URL.revokeObjectURL(j.url);j.url=null}
        fim.replaceChildren()
        imagem.replaceChildren(node('p','jp-err',msg(e)))
      }
    }finally{
      if(j===janela&&vez===j.vez&&!vigente())fechar()
    }
  }
  el.append(titulo,row(botao('Anterior',()=>mudar(i-1)),botao('Próxima',()=>mudar(i+1)),botao('− Zoom',()=>ampliar(zoom-.5)),botao('+ Zoom',()=>ampliar(zoom+.5)),botao('Ajustar',()=>ampliar(1)),botao('Voltar ao cartão',fechar,true)),imagem,fim)
  el.onkeydown=e=>{if(e.key==='ArrowRight')mudar(i+1);if(e.key==='ArrowLeft')mudar(i-1)}
  D.body.append(el);el.showModal();mudar(i)
}


function base64(file) {
  return new Promise((r,j)=>{
    const f=new FileReader()
    f.onerror=()=>j(new Error('Não foi possível ler o JPG.'))
    f.onload=()=>r(String(f.result).split(',')[1])
    f.readAsDataURL(file)
  })
}
async function resumo(f) {
  const im=await decodificar(f)
  im.close()
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
}
function mudanca(x,tipo,p,dados={}) {
  return executarComAviso(x,async()=>{
    seguro(x)
    if(!editavel(x,p))throw new Error('Destinos indisponíveis para edição. Atualize a galeria.')
    await x.ui.executar({tipo:'jpg.'+tipo,id:p.id,versao:p.versao,...dados})
  })
}
function mostrarAviso(x,t,erro=false) {
  x.mensagem=t;x.erro=erro
  if(x.status){x.status.className=erro?'jp-err':'fx-muted';x.status.textContent=t}
}
async function executarComAviso(x,f) {
  if(x.ocupado||ativo!==x)return
  if(!navigator.onLine){mostrarAviso(x,'Sem conexão. Aguarde e tente novamente.',true);return}
  x.ocupado=true
  x.el.querySelectorAll('button,input,select').forEach(el=>el.disabled=true)
  mostrarAviso(x,'Aguardando confirmação do servidor…')
  try{const t=await f();if(ativo===x)mostrarAviso(x,t||'Alteração confirmada.')}
  catch(e){if(ativo===x){mostrarAviso(x,msg(e),true);avisar(x.ui,msg(e))}}
  finally {x.ocupado=false;if(ativo===x)desenhar(x)}
}
function seguro(x) {
  if(ativo!==x||!x.ui.ctx||x.sid!==idSessao(x.ui)||!x.el.isConnected||
    x.ui.ctx.design&&!concedida(x.ui,x.osId))throw new Error('Sessão ou tela alterada. Confira o que foi salvo.')
}
function miniatura(ui,p) {
  const cv=props('canvas',{width:400,height:225,className:'jp-mini'})
  cv.setAttribute('role','img');cv.setAttribute('aria-label','Prévia de '+p.nome)
  let ocupado=false
  const carregar=async()=>{
    if(ocupado||!cv.isConnected)return
    ocupado=true
    try{
      const b=await ui.imagem(p.id)
      if(!cv.isConnected)return
      const im=await decodificar(b)
      try{
        const k=Math.min(400/im.width,225/im.height)
        cv.getContext('2d').drawImage(im,(400-im.width*k)/2,(225-im.height*k)/2,im.width*k,im.height*k)
      }finally{im.close()}
    }catch(e){if(cv.isConnected)cv.replaceWith(small('Miniatura indisponível. Verifique a conexão.'))}
  }
  if('IntersectionObserver' in W){
    if(!observador)observador=new IntersectionObserver(eventos=>{
      for(const e of eventos)if(e.isIntersecting){observador.unobserve(e.target);e.target.carregar()}
    })
    cv.carregar=carregar;observador.observe(cv)
  }else setTimeout(carregar,0)
  return cv
}
function alvos(x,item,grupo) {
  const {s,ctx}=x.ui
  if(!grupos(x).includes(grupo))return []
  return (s.tarefas||[]).filter(t=>t.osId===x.osId&&t.itemId===item&&grupoAlvo(s,t)===grupo&&
    (!referencia(grupo)||!t.visitaId&&!t.equipeId)&&!/^cancelad[ao]$/i.test(t.estado)&&
    (!ctx.design||t.estado!=='concluida'&&t.fim==null&&!t.encerrada215))
}
function conferirDestinos(x,r) {
  seguro(x)
  if(!ok(x)||!by(by(x.ui.s.os,x.osId)?.itens,r.itemId))throw new Error('Item ou autorização de envio indisponível.')
  if(!r.tarefas.length)throw new Error('Escolha pelo menos um destino para cada JPG.')
  const permitidos=alvos(x,r.itemId,r.grupo)
  if(new Set(r.tarefas).size!==r.tarefas.length||r.tarefas.some(id=>!by(permitidos,id)))
    throw new Error('O roteiro mudou. Confira os setores e as etapas selecionadas.')
}
function setores(x,r) {
  const agrupados=new Map()
  for(const t of alvos(x,r.itemId,r.grupo)){
    const id=setorId(t)
    if(!agrupados.has(id))agrupados.set(id,{nome:setorNome(x.ui.s,id),etapas:[]})
    agrupados.get(id).etapas.push(t)
  }
  return [...agrupados.values()]
}
function resumoDestinos(x,r) {
  const nomes=[]
  for(const {nome,etapas} of setores(x,r)){
    const n=etapas.filter(t=>r.tarefas.includes(t.id)).length
    if(n)nomes.push(nome+' ('+n+'/'+etapas.length+')')
  }
  return nomes.join(' · ')||'Sem destino selecionado'
}
function escolherDestinos(x,reg,aoMudar) {
  // O setor é um atalho visual. Somente IDs das etapas escolhidas seguem no envio.
  const grid=box('jp-setores'),resumo=node('div','jp-resumo')
  resumo.setAttribute('aria-live','polite')
  const atualizar=[]
  const marcar=(ids,sim)=>{
    const selecao=new Set(reg.tarefas)
    for(const id of ids)if(sim)selecao.add(id);else selecao.delete(id)
    reg.tarefas=[...selecao]
    for(const f of atualizar)f()
    resumo.textContent=resumoDestinos(x,reg)
    aoMudar?.()
  }
  const permitidos=new Set()
  for(const {nome,etapas} of setores(x,reg)){
    const ids=etapas.map(t=>t.id)
    const principal=check(nome,false,sim=>marcar(ids,sim))
    const bloco=box('jp-setor',principal)
    const detalhe=node('details'),legenda=node('summary')
    detalhe.append(legenda)
    for(const t of etapas){
      permitidos.add(t.id)
      const rotulo=descricao(x.ui.s,t)
      if(ids.length===1){bloco.append(small(rotulo));continue}
      const linha=check(rotulo,false,sim=>marcar([t.id],sim))
      atualizar.push(()=>{linha.firstChild.checked=reg.tarefas.includes(t.id)})
      detalhe.append(linha)
    }
    if(ids.length>1)bloco.append(detalhe)
    atualizar.push(()=>{
      const n=ids.filter(id=>reg.tarefas.includes(id)).length
      principal.firstChild.indeterminate=n>0&&n<ids.length
      principal.firstChild.checked=n===ids.length
      legenda.textContent='Etapas · '+n+' de '+ids.length
    })
    grid.append(bloco)
  }
  for(const [i,id] of reg.tarefas.filter(id=>!permitidos.has(id)).entries()){
    grid.append(check('Destino indisponível '+(i+1)+' · desmarque para retirar o vínculo',true,sim=>marcar([id],sim)))
  }
  if(!permitidos.size)grid.append(small('Sem etapas disponíveis para este grupo e item. Confira o roteiro.'))
  for(const f of atualizar)f()
  resumo.textContent=resumoDestinos(x,reg)
  return box('',grid,resumo)
}
function editor(x,r,aoMudar) {
  const itens=by(x.ui.s.os,x.osId)?.itens||[]
  const destinos=box('')
  const atualizar=()=>destinos.replaceChildren(
    small(referencia(r.grupo)?'Somente planejamento. A referência não recebe selo nem libera a execução.':
      'Marque os setores que precisam deste JPG. Abra as etapas para escolher só algumas.'),
    escolherDestinos(x,r,aoMudar))
  const alterar=(key,v)=>{r[key]=v;r.tarefas=[];atualizar();aoMudar?.()}
  atualizar()
  return box('',row(campo('Grupo',lista(grupos(x).map(v=>[v,v]),r.grupo,v=>alterar('grupo',v))),
    campo('Item',lista(itens.map((t,i)=>[t.id,(i+1)+' · '+(t.nome||t.id)]),r.itemId,v=>alterar('itemId',v)))),destinos)
}
function upload(x,ps){
  const itens=by(x.ui.s.os,x.osId)?.itens||[]
  const area=panel(strong('Distribuir pranchas'),small('Até 60 JPGs de 4 MiB cada. Confira a ordem e os destinos antes de enviar.'))
  if(!itens.length){area.append(small('Inclua os itens da O.S. antes de enviar.'));return area}
  const add=props('input',{type:'file',accept:'image/jpeg,.jpg,.jpeg',multiple:true,className:'jp-file'})
  add.onchange=()=>{
    if(!add.files.length)return
    let f=Array.from(add.files)
    if(f.length>60){mostrarAviso(x,'Escolha até 60 imagens por vez.',true);return}
    x.loteId=crypto.randomUUID()
    const ordem=1+ps.reduce((n,p)=>Math.max(n,p.ordem||0),0)
    x.padrao={grupo:x.grupo,itemId:itens[0].id,tarefas:[]}
    x.fila=f.map((file,i)=>({...x.padrao,tarefas:[],file,nome:file.name.replace(/\.jpe?g$/i,'').slice(0,100),ordem:ordem+i,situacao:'A enviar'}))
    desenhar(x)
  }
  const pendentes=ps.filter(p=>p.envio)
  if(!x.fila.length){
    area.append(campo('Selecionar JPGs',add))
    const lotes=new Set()
    for(const p of pendentes) {
      const e=p.envio
      if(lotes.has(e.id)||e.autor!==x.ui.ctx.id)continue
      lotes.add(e.id)
      const faltam=Array.from({length:e.total},(_,i)=>i+1).filter(i=>!ps.some(a=>a.envio?.id===e.id&&a.envio.posicao===i))
      const arquivos=props('input',{type:'file',accept:'image/jpeg,.jpg,.jpeg',multiple:true})
      arquivos.onchange=()=>{
        if(arquivos.files.length!==faltam.length){mostrarAviso(x,'Selecione os '+faltam.length+' JPGs que faltam, na ordem indicada.',true);return}
        x.loteId=e.id
        x.padrao={grupo:p.grupo,itemId:p.itemId,tarefas:[]}
        x.fila=Array.from(arquivos.files,(file,i)=>({...x.padrao,tarefas:[],file,nome:file.name.slice(0,100),ordem:faltam[i],posicao:faltam[i],total:e.total,situacao:'A enviar'}))
        desenhar(x)
      }
      area.append(campo('Retomar envio de '+p.nome+' · posições '+faltam.join(', '),arquivos))
    }
    return area
  }
  const editar=x.fila.filter(r=>!r.pronto)
  if(editar.length>1)area.append(expander('Aplicar os mesmos destinos a vários JPGs',
    small('Marque apenas as imagens que devem receber a mesma seleção de etapas.'),
    box('jp-list',...editar.map(r=>check(r.nome,r.marcado,v=>{r.marcado=v}))),
    editor(x,x.padrao),botao('Aplicar aos selecionados',()=>{
      conferirDestinos(x,x.padrao)
      if(!editar.some(r=>r.marcado))throw new Error('Marque as imagens para este ajuste.')
      for(const r of editar)if(r.marcado)Object.assign(r,x.padrao,{tarefas:[...x.padrao.tarefas],marcado:false})
      desenhar(x)
    })))
  for(const [i,r] of x.fila.entries()) {
    const progresso=small(r.situacao)
    r.barra=progresso
    const linha=box('jp-p',row(strong((i+1)+' · '+r.nome),progresso))
    if(!r.pronto){
      const ordem=props('input',{type:'number',min:'1',max:'999999',value:r.ordem})
      ordem.onchange=()=>{r.ordem=Number(ordem.value)}
      const trocar=props('input',{type:'file',accept:'image/jpeg,.jpg,.jpeg'})
      trocar.onchange=()=>{const f=trocar.files[0];if(f){r.file=f;r.nome=f.name.replace(/\.jpe?g$/i,'').slice(0,100);delete r.digest;delete r.reaproveitarId;r.situacao='A enviar';desenhar(x)}}
      const titulo=()=>{
        const n=itens.findIndex(item=>item.id===r.itemId)
        const item=n<0?'Item indisponível':'Item '+(n+1)+' · '+(itens[n].nome||r.itemId)
        return r.grupo+' · '+item+' · '+resumoDestinos(x,r)
      }
      const ajustes=expander(titulo(),editor(x,r,()=>{ajustes.firstChild.textContent=titulo()}),
        row(campo('Ordem',ordem),check('Principal',r.principal,v=>{r.principal=v})),campo('Trocar o arquivo',trocar))
      ajustes.classList.add('jp-arquivo')
      if(r.erro||x.fila.length===1)ajustes.open=true
      linha.append(ajustes)
      if(r.digest){
        const repetido=ps.find(p=>p.digest===r.digest)
        if(repetido)linha.append(check('Reaproveitar o arquivo de '+repetido.nome+' para outro item ou grupo',r.reaproveitarId===repetido.id,
          v=>{r.reaproveitarId=v?repetido.id:null}))
      }
    }
    area.append(linha)
  }
  const enviar=botao(x.fila.some(f=>f.erro||f.pronto)?'Repetir somente pendentes':'Confirmar envio',()=>executarComAviso(x,async()=>{
    const lote=x.fila
    const progresso=(r,t)=>{r.situacao=t;r.barra.textContent=t}
    for(const r of editar) {
      seguro(x)
      r.erro=false
      try{
        conferirDestinos(x,r)
        if(!Number.isInteger(r.ordem)||r.ordem<1||r.ordem>999999)throw new Error('Ordem inválida.')
        progresso(r,'Conferindo…')
        if(!r.digest)r.digest=await resumo(r.file)
        const repetido=ps.find(p=>p.digest===r.digest)
        if(repetido){
          if(ps.some(p=>p.digest===r.digest&&p.grupo===r.grupo&&p.itemId===r.itemId))throw new Error('Arquivo já cadastrado. Ajuste os destinos da prancha existente.')
          if(r.reaproveitarId!==repetido.id)throw new Error('Arquivo presente na O.S. Confirme o reaproveitamento abaixo.')
        }
        if(lote.some(a=>a!==r&&a.digest===r.digest))throw new Error('Selecione este JPG uma vez e use vários destinos.')
        progresso(r,'Pronto para enviar')
      }catch(e){r.erro=true;progresso(r,msg(e))}
    }
    if(editar.some(r=>r.erro))throw new Error('Corrija os itens sinalizados antes de enviar o lote.')
    for (const r of editar) {
      seguro(x)
      try{
        progresso(r,'Enviando…')
        const jpeg=await base64(r.file)
        conferirDestinos(x,r)
        await x.ui.executar({tipo:'jpg.enviar',osId:x.osId,itemId:r.itemId,tarefas:[...r.tarefas],grupo:r.grupo,nome:r.nome,
          jpeg,loteId:x.loteId,total:r.total||lote.length,posicao:r.posicao||lote.indexOf(r)+1,ordem:r.ordem,principal:!!r.principal,reaproveitarId:r.reaproveitarId})
        r.pronto=true;r.file=null;progresso(r,'Confirmado')
      }catch(e){r.erro=true;progresso(r,'Sem confirmação · '+msg(e))}
    }
    if(lote.some(r=>!r.pronto))throw new Error('Envio incompleto. Confira as falhas. O lote permanece pendente.')
    x.grupo=lote[0].grupo;x.filtro='';x.fila=[]
    const referencias=lote.filter(r=>referencia(r.grupo)).length
    return lote.length+' JPG(s) enviados.'+(referencias?' '+referencias+' de referência, sem liberação de execução.':'')+
      (lote.length>referencias?' As pranchas operacionais aguardam aprovação.':'')
  }),true)
  area.append(row(enviar,botao('Cancelar seleção',()=>{if(!x.ocupado){x.fila=[];desenhar(x)}})))
  if(x.ocupado)area.querySelectorAll('button,input,select').forEach(a=>a.disabled=true)
  return area
}
function editavel(x,p){
  if(!ok(x)||p.osId!==x.osId)return false
  if(!x.ui.ctx.design)return true
  const destinos=alvos(x,p.itemId,p.grupo)
  return !p.reverDestinos215&&p.tarefas.length>0&&p.tarefas.every(id=>by(destinos,id))
}
function gerenciar(x,p){
  const ordem=props('input',{type:'number',min:1,max:999999,value:p.ordem})
  const reg={itemId:p.itemId,grupo:p.grupo,tarefas:[...p.tarefas],principal:p.principal}
  const file=props('input',{type:'file',accept:'image/jpeg,.jpg,.jpeg'})
  const d=expander('Gerenciar',campo('Ordem',ordem),check('Principal',reg.principal,v=>{reg.principal=v}),
    botao('Salvar exibição',()=>mudanca(x,'ordenar',p,{ordem:Number(ordem.value),principal:reg.principal})),
    small('Destinos desta revisão'),escolherDestinos(x,reg),
    botao('Atualizar destinos',()=>{conferirDestinos(x,reg);return mudanca(x,'destinos',p,{tarefas:reg.tarefas})}),
    campo('Substituir conteúdo',file),
    botao('Criar revisão e retirar a anterior',()=>executarComAviso(x,async()=>{
      if(!file.files.length)throw new Error('Escolha o JPG da nova revisão.')
      await resumo(file.files[0])
      const jpeg=await base64(file.files[0]);seguro(x)
      if(!editavel(x,p))throw new Error('Prancha indisponível para revisão.')
      await x.ui.executar({tipo:'jpg.revisar',id:p.id,versao:p.versao,jpeg})
      return referencia(p.grupo)?'Referência substituída para planejamento.':'Revisão anterior substituída. Aguarde nova aprovação.'
    })))
  if(p.impactos?.length)d.append(node('p','jp-err','PCP e responsável técnico devem avaliar reaproveitamento em '+p.impactos.length+' tarefa(s).'))
  for(const e of [...(p.historico||[])].reverse())d.append(small(e.acao+' · '+rev(e)+' · '+e.nome+' · '+duracao(e.em)))
  return d
}

function decidir(x,ps) {
  const motivos=lista([['','Motivo para devolver ou revogar'],...MOTIVOS.map(t=>[t,t])],x.motivo||'',v=>{x.motivo=v})
  function aplicar(acao) {
    return async()=>{
      const pares=ps.map(p=>({p,ids:p.tarefas.filter(id=>x.selecao.get(p.id)?.versao===p.versao&&
          x.selecao.get(p.id)?.ids.has(id)&&(!x.filtro||x.filtro===id)&&
          (acao==='revogar' ? p.aprovadas.includes(id) : visao(p,id)==='Aguardando aprovação'||visao(p,id)==='Revogado'))})).filter(v=>v.ids.length)
      if(!pares.length){mostrarAviso(x,'Selecione as pranchas e os destinos aplicáveis à decisão.',true);return}
      if(acao!=='aprovar'&&!motivos.value){mostrarAviso(x,'Selecione o motivo.',true);return}
      const rotulo=acao==='aprovar'?'Aprovar':acao==='revogar'?'Revogar':'Devolver'
      if(!W.confirm(rotulo+' '+pares.length+' JPG(s) nos destinos selecionados?\n'+pares.map(({p,ids})=>p.nome+' · '+rev(p)+' · '+ids.length+' destino(s)').join('\n')))return
      await executarComAviso(x,async()=>{
        let falhas=0
        for(const {p,ids} of pares){
          seguro(x)
          try{
            await x.ui.executar({tipo:'jpg.'+acao,id:p.id,versao:p.versao,tarefas:ids,motivo:motivos.value})
            x.resultados.set(p.id,rotulo+' · confirmado para '+ids.length+' destino(s).')
            x.selecao.delete(p.id)
          }catch(e){x.resultados.set(p.id,'Sem confirmação · '+msg(e));falhas++}
        }
        if(falhas)throw new Error('Confira os resultados de cada imagem. Falhas em '+falhas+' de '+pares.length+'.')
        return pares.length+' decisão(ões) confirmada(s).'
      })
    }
  }
  return panel(strong('Decisão por prancha e destino'),small('Confira o JPG e marque os destinos sob sua responsabilidade. A decisão vale apenas nesta revisão.'),
    row(botao('Aprovar seleção',aplicar('aprovar'),true),motivos,botao('Devolver seleção',aplicar('devolver')),botao('Revogar seleção',aplicar('revogar'))))
}
function conteudo(x,p) {
  const {ui}=x,id=x.tarefaId||x.filtro||undefined
  const destinos=p.tarefas.filter(t=>!id||t===id)
  const b=botao('Ver prancha',()=>abrir(ui,p,id))
  b.style.width='100%'
  b.style.display='block'
  b.prepend(miniatura(ui,p))
  const card=panel(row(strong(p.nome),badge(rev(p)),p.principal?badge('Principal'):null),b)
  const a=alvo(p,id)
  if(!id&&p.tarefas.length>1)card.append(badge(p.estado))
  if(!x.tarefaId)card.append(small(by(by(ui.s.os,p.osId)?.itens,p.itemId)?.nome||'Item da O.S.'))
  if(referencia(p.grupo))card.append(small('Somente planejamento · sem aprovação operacional'))
  else if(p.selos?.[a])card.append(rodape(ui,p,a))
  else card.append(badge(visao(p,a)))
  for(const tarefa of destinos){
    const t=by(ui.s.tarefas,tarefa)
    if(!t){if(ok(x))card.append(small('Etapa alterada. Confira os destinos.'));continue}
    const label=descricao(ui.s,t)+' · '+visao(p,tarefa)
    if(ui.ctx.aprova&&!ui.ctx.design&&!ui.ctx.posto&&!referencia(p.grupo)&&ui.ctx.escopo?.includes(t.setorId)&&
       !['Revalidar destino','Devolvido','Envio incompleto'].includes(visao(p,tarefa))){
      let sel=x.selecao.get(p.id)
      if(!sel||sel.versao!==p.versao){sel={versao:p.versao,ids:new Set()};x.selecao.set(p.id,sel)}
      card.append(check(label,sel.ids.has(tarefa),adi=>{if(adi)sel.ids.add(tarefa);else sel.ids.delete(tarefa)}))
    }else if(!x.tarefaId)card.append(small(label))
    if(p.motivos?.[tarefa])card.append(small('Motivo · '+p.motivos[tarefa]))
    if(!id&&!referencia(p.grupo)&&p.aprovadas.includes(tarefa)&&p.selos[tarefa]?.referencia!==p.selos?.[a]?.referencia)
      card.append(botao('Conferir selo deste destino',()=>abrir(ui,p,tarefa)))
  }
  if(editavel(x,p))card.append(gerenciar(x,p))
  else if(ui.ctx.design)card.append(small('Somente consulta. Há uma etapa encerrada ou indisponível.'))
  if(x.resultados.has(p.id))card.append(small(x.resultados.get(p.id)))
  return card
}
function desenhar(x) {
  if(x!==ativo)return
  const {ui,el,osId,tarefaId}=x,s=ui.s
  observador?.disconnect()
  const area=box('fx-jpg',node('style','',css+css215))
  if(!navigator.onLine||x.precisaAtualizar){
    area.append(node('p','jp-err',navigator.onLine?'Conexão restabelecida. Atualize o cartão para consultar a revisão vigente.':'Sem conexão para confirmar os JPGs. As ações aguardam nova consulta.'))
    el.replaceChildren(area);return
  }
  const tarefa=tarefaId&&by(s.tarefas,tarefaId)
  if(!ui.ctx?.id||!osId||!by(s.os,osId)||ui.ctx.design&&!concedida(ui,osId)||(tarefaId&&(!tarefa||tarefa.osId!==osId))){
    el.replaceChildren(small('Acesso indisponível para esta tarefa.'));return
  }
  const ger=ok(x),aprova=ui.ctx.aprova&&!ui.ctx.posto&&!ui.ctx.design&&!referencia(x.grupo)
  if(!tarefaId&&ui.ctx.gestao&&s.piloto&&!ui.ctx.posto&&!ui.ctx.design&&typeof ui.acessoDesign215==='function')
    area.append(ui.acessoDesign215(osId))
  const ts=(s.tarefas||[]).filter(t=>t.osId===osId&&(!tarefaId||t.id===tarefaId)&&!/^cancelad[ao]$/i.test(t.estado))
  const ps=(s.pranchas||[]).filter(p=>p.osId===osId&&(!tarefaId||p.tarefas.includes(tarefaId))&&
    (!ui.ctx.posto||p.aprovadas.some(i=>ts.some(t=>t.id===i)&&(!tarefaId||i===tarefaId))))
  const abas=row()
  for(const g of grupos(x)) {
    const conta=ps.filter(p=>p.grupo===g&&(!x.filtro||p.tarefas.includes(x.filtro))).length
    const b=botao(g+' ('+conta+')',()=>{x.grupo=g;x.filtro='';desenhar(x)})
    b.classList.add('jp-tab')
    b.setAttribute('aria-pressed',String(g===x.grupo));abas.append(b)
  }
  x.status=node('div',x.erro?'jp-err':'fx-muted',x.mensagem||'')
  x.status.setAttribute('role','status');x.status.setAttribute('aria-live','polite')
  area.append(abas,x.status)
  const locais=ts.filter(t=>grupoAlvo(s,t)===x.grupo)
  if(!tarefaId&&(ger||aprova||ui.ctx.gestao)) {
    if(!locais.some(t=>t.id===x.filtro))x.filtro=''
    area.append(campo('Prévia por posto e visita',lista([['','Todos os destinos'],...locais.map(t=>[t.id,descricao(s,t)])],x.filtro,v=>{x.filtro=v;desenhar(x)})))
  }
  const aplicavel=locais.length>0
  const filtradas=ps.filter(p=>p.grupo===x.grupo&&(!x.filtro||p.tarefas.includes(x.filtro)))
  if(!aplicavel&&!filtradas.length)area.append(small('Não se aplica'))
  if(referencia(x.grupo))area.append(small('A referência orienta o planejamento. Não aprova a execução nem confirma a entrega.'))
  else if(aplicavel&&!filtradas.length) {
    const f=tarefa||by(locais,x.filtro)
    area.append(badge(f?.estadoPrancha||f?.situacaoPrancha||'Falta prancha'),
      small('A execução depende de todos os JPGs vigentes e aprovados deste destino.'))
  }
  if(ger&&!tarefaId)area.append(upload(x,ps))
  if(filtradas.length){
    if(aprova)area.append(decidir(x,filtradas))
    area.append(box('jp-g',...filtradas.map(p=>conteudo(x,p))))
  }
  el.replaceChildren(area)
}
function limpar() {
  fechar();observador?.disconnect()
  if(ativo){ativo.el.replaceChildren();ativo.fila=[];ativo.selecao.clear();ativo.resultados.clear()}
  ativo=null
}
function render(el,ui,osId,tarefaId) {
  fechar()
  const sid=idSessao(ui)
  if(!ativo||ativo.osId!==osId||ativo.sid!==sid||ativo.tarefaId!==tarefaId) {
    limpar()
    const tarefa=by(ui.s.tarefas,tarefaId)
    ativo={el,ui,osId,tarefaId,sid,grupo:'Produção',filtro:'',fila:[],selecao:new Map(),resultados:new Map()}
    if(tarefa&&grupos(ativo).includes(grupoAlvo(ui.s,tarefa)))ativo.grupo=grupoAlvo(ui.s,tarefa)
  }else{
    if(ativo.el!==el)ativo.el.replaceChildren()
    ativo.ui=ui;ativo.el=el
  }
  ativo.precisaAtualizar=false
  desenhar(ativo)
}
W.addEventListener('pagehide',limpar)
function reconectar() {
  fechar()
  if(ativo){ativo.precisaAtualizar=true;desenhar(ativo)}
}
W.addEventListener('offline',reconectar)
W.addEventListener('online',reconectar)
W.PCPPranchas=Object.freeze({render,abrir,carimbado,limpar})
})(window,document)

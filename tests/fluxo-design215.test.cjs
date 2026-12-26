'use strict'
// Dados fictícios. Os testes de acesso não leem o armazenamento de produção.
const {test}=require('node:test')
const A=require('node:assert/strict')
const {design215,concederDesign215,visaoDesign215}=require('../supabase/functions/pcp-sync/design215.mjs')
const {alterarPranchas,podeLer,visiveis,liberada}=require('../supabase/functions/pcp-sync/pranchas.mjs')
const {vazio,aplicar,visao,perfil}=require('../supabase/functions/pcp-sync/fluxo.mjs')
const {base}=require('../supabase/functions/pcp-sync/estrutura.mjs')
const agora=1800000000000
const gestao={id:'000001',nome:'Gestão de teste',gestao:true,agora}
const pcp={id:'000002',nome:'PCP de teste',pcp:true,agora}
const design={id:'000003',nome:'Design de teste',design:true,osDesign215:['os1'],agora}
const coord={id:'000004',nome:'Coordenação de teste',funcao:'Coordenação',aprova:true,escopo:['impressao','acabamento'],agora}
const vinculo={tipo:'acesso.design215',pessoaId:design.id,osId:'os1',ativo:true}
const posto={id:'000005',posto:true,escopo:['impressao'],tarefas:['imp'],agora}
const pasta='Referência de instalação',apoio='Referência de produção'
function oficina(vincular=true){
 const s=vazio('impresilk')
 s.piloto=true
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id))
 s.pessoas=[gestao,pcp,design,coord,posto].map(p=>({id:p.id,nome:'Ensaio '+p.id,ativo:true}))
 s.aprovadores=[{pessoaId:coord.id,funcao:coord.funcao,setores:coord.escopo}]
 s.os=['os1','os2'].map(id=>({id,empresa:s.empresa,numero:'N-'+id,cliente:'Ensaio '+id,contato:'não exibir',
  itens:[{id:'a',nome:'Painel',qtd:2,interno:'reservado'},{id:'b',nome:'Lona',qtd:2}]}))
 const tarefa=(id,setorId,dados={})=>({id,nome:id,osId:'os1',itemId:'a',qtd:2,grupo:'Produção',
  setorId,estado:'prevista',passagens:[],dependencias:[],...dados})
 s.tarefas=[tarefa('imp','impressao'),tarefa('acab','acabamento'),tarefa('metal','serralheria'),
  tarefa('luz','eletrica'),tarefa('base','router'),tarefa('outra','impressao',{osId:'os2'}),
  tarefa('outro-item','impressao',{itemId:'b'}),tarefa('saida','instalacao',{saida:'instalacao',grupo:''}),
  tarefa('chegada','instalacao',{saida:'instalacao',grupo:'',conferencia:true}),
  tarefa('balcao','triagem',{saida:'retirada',grupo:''}),tarefa('cancelada','impressao',{estado:'cancelada'})]
 if(vincular)concederDesign215(s,vinculo,gestao)
 return s
}
const tarefa=(s,id)=>s.tarefas.find(t=>t.id===id)
const jpg=(d='a',dados={})=>({tipo:'jpg.enviar',osId:'os1',itemId:'a',tarefas:['imp'],nome:'Arte.jpg',
 grupo:'Produção',digest:d.repeat(64),blobId:'arquivo-'+d,...dados})
const enviar=(s,d,dados,autor=design)=>{
 alterarPranchas(s,jpg(d,dados),autor)
 return s.pranchas.at(-1)
}
function editar(s,p,acao,ctx,dados={}){
 return alterarPranchas(s,{tipo:'jpg.'+acao,id:p.id,versao:p.versao,tarefas:p.tarefas,...dados},ctx)
}

test('Design 215 · atribuição pessoal por ordem, sem conceder novos poderes ou impedir revogação',()=>{
 const s=oficina(false)
 const antes=structuredClone(s)
 for(const ctx of [pcp,design,{...gestao,posto:true},{...gestao,id:design.id}]){
  A.throws(()=>concederDesign215(s,vinculo,ctx),{status:403})
 }
 for(const dados of [{osId:'x'},{ativo:'sim'},{pessoaId:coord.id},{pessoaId:'Nome'},{pessoaId:'999999'}])
  A.throws(()=>concederDesign215(s,{...vinculo,...dados},gestao))
 A.deepEqual(s,antes)
 A.equal(concederDesign215(s,vinculo,gestao).osId,'os1')
 A.deepEqual(s.design215,[{osId:'os1',pessoaId:design.id,por:gestao.id,em:agora}])
 A.deepEqual(design215(s,design.id),['os1'])
 A.throws(()=>concederDesign215(s,vinculo,gestao),{status:409})
 A.deepEqual({...s,design215:undefined},{...antes,design215:undefined})
 s.pessoas.find(p=>p.id===design.id).ativo=false;s.os[0].encerrada=true
 A.deepEqual(design215(s,design.id),[])
 concederDesign215(s,{...vinculo,ativo:false},gestao)
 A.deepEqual(s.design215,[])
})
test('Design 215 · vê as peças antes do primeiro envio, por área do quadro, inclusive setores personalizados',()=>{
 const s=oficina()
 s.estrutura={ativa:base()}
 s.estrutura.ativa.setores.push({...s.estrutura.ativa.setores.find(k=>k.id==='impressao'),id:'cfg-especial',nome:'Especial'})
 s.tarefas.push({...s.tarefas[0],id:'gravacao',setorId:'cfg-especial'})
 const vista=visaoDesign215(s,design,visiveis(s,design))
 A.deepEqual(vista.os.map(x=>x.id),['os1'])
 A.deepEqual(vista.pranchas,[])
 A.equal(tarefa(vista,'luz').area210,'letras')
 A.equal(tarefa(vista,'chegada').area210,'conferencia')
 A.equal(tarefa(vista,'balcao').area210,'expedicao')
 A.ok(vista.destinosJPG215.some(k=>k.id==='cfg-especial'&&k.nome==='Especial'))
 A.ok(!tarefa(vista,'outra')&&!tarefa(vista,'cancelada'))
 A.doesNotMatch(JSON.stringify(vista),/não exibir|reservado|Ensaio os2|design215|pessoas|aprovadores|equipes|saidas208/)
 const p=enviar(s,'a',{tarefas:['luz','metal','base','gravacao']})
 A.deepEqual(p.tarefas,['luz','metal','base','gravacao'])
 A.equal(s.pranchas.length,1)
 A.deepEqual(s.setores.map(k=>k.id),['impressao','acabamento'])
 A.throws(()=>editar(s,p,'aprovar',{...coord,escopo:['letras']},{tarefas:['luz']}))
 A.ok(!podeLer(s,p,{...posto,tarefas:['luz'],escopo:['letras']}))
})
test('Design 215 · não revela outro cliente, item ou arquivo por seleção, revisão, pedido direto ou troca de sessão',()=>{
 const s=oficina()
 const outro=enviar(s,'b',{osId:'os2',tarefas:['outra']},pcp)
 const arte=enviar(s,'a',{},pcp)
 for(const dados of [{osId:'os2',tarefas:['outra']},{tarefas:['imp','outra']},{tarefas:['outro-item']},
  {tarefas:['cancelada']},{tarefas:['imp','imp']},{tarefas:['metal'],itemId:'b'}])
  A.throws(()=>enviar(s,'c',dados))
 const forjado={...design,osDesign215:['os2'],tarefas:['outra'],escopo:['impressao']}
 A.ok(!podeLer(s,outro,forjado));A.ok(podeLer(s,arte,design))
 A.deepEqual(visiveis(s,design).map(p=>p.id),[arte.id])
 for(const acao of ['revisar','ordenar','destinos']){
  A.throws(()=>editar(s,outro,acao,forjado,{osId:'os1',digest:'d'.repeat(64),blobId:'x',ordem:2}),{status:403})
 }
 A.throws(()=>editar(s,arte,'destinos',design,{tarefas:['imp','outra']}))
 A.equal(arte.versao,1);A.equal(outro.versao,1)
 for(const alterar of [x=>x.os[0].bloqueada=true,x=>x.os[0].cancelada=true,x=>x.os[0].empresa='outra',
  x=>x.pessoas[2].ativo=false,x=>x.pessoas.push(x.pessoas[2]),x=>x.piloto=false,
  x=>concederDesign215(x,{...vinculo,ativo:false},gestao)]){
  const x=structuredClone(s);alterar(x)
  A.ok(!podeLer(x,arte,design))
  A.deepEqual(visiveis(x,design),[])
  A.throws(()=>editar(x,arte,'ordenar',design,{ordem:2}))
 }
})
test('Design 215 · distribui por tarefa, revisão exige novo selo e retirada de pendência não libera a execução',()=>{
 const s=oficina(),p=enviar(s,'a',{},pcp)
 editar(s,p,'destinos',design,{tarefas:['imp','acab']})
 editar(s,p,'ordenar',design,{ordem:5,principal:true})
 A.equal(p.ordem,5)
 for(const acao of ['aprovar','devolver','revogar'])
  A.throws(()=>editar(s,p,acao,{...design,aprova:true,escopo:coord.escopo,funcao:'Coordenação'}))
 A.ok(!podeLer(s,p,posto))
 editar(s,p,'aprovar',coord)
 A.ok(podeLer(s,p,posto))
 const q=enviar(s,'b')
 A.ok(!liberada(s,tarefa(s,'imp')))
 A.throws(()=>editar(s,q,'destinos',design,{tarefas:['metal']}),/liberaria/)
 editar(s,q,'aprovar',coord)
 A.ok(liberada(s,tarefa(s,'imp')))
 editar(s,p,'revisar',design,{digest:'c'.repeat(64),blobId:'arquivo-c'})
 const nova=s.pranchas.at(-1)
 A.ok(!podeLer(s,p,posto)&&!podeLer(s,nova,posto))
 A.ok(!liberada(s,tarefa(s,'imp')))
 A.equal(nova.historico.at(-1).autor,design.id);A.equal(nova.revisao,2)
 const dados=visiveis(s,design).find(p=>p.id===nova.id)
 A.equal(dados.digest,nova.digest);A.ok(!dados.blobId&&!dados.historico&&!dados.impactos)
 tarefa(s,'acab').estado='concluida'
 A.throws(()=>editar(s,nova,'destinos',design,{tarefas:['metal']}))
 A.throws(()=>editar(s,nova,'revisar',design,{digest:'d'.repeat(64),blobId:'arquivo-d'}))
})
test('Design 215 · trocar destino preserva o lote e não permite liberação sem aprovação',()=>{
 const s=oficina(),lote={loteId:'lote-duplo',total:2}
 const a=enviar(s,'a',{...lote,posicao:1}),b=enviar(s,'b',{...lote,posicao:2})
 editar(s,a,'aprovar',coord)
 A.ok(!liberada(s,tarefa(s,'imp')))
 A.throws(()=>editar(s,b,'destinos',design,{tarefas:['metal']}),/liberaria/)
 A.deepEqual(b.tarefas,['imp'])
 A.ok(!liberada(s,tarefa(s,'imp')))
 editar(s,b,'destinos',pcp,{tarefas:['metal']})
 A.ok(liberada(s,tarefa(s,'imp')))
})
test('Design 215 · referência de instalação e produção é privada e não gera selo ou visita',()=>{
 const s=oficina(),antes=structuredClone(s.tarefas)
 const p=enviar(s,'a',{grupo:pasta,tarefas:['saida','chegada']})
 const q=enviar(s,'b',{grupo:apoio,tarefas:['balcao']})
 const aprovador={...coord,escopo:['instalacao','triagem']}
 for(const arq of [p,q]){
  A.throws(()=>editar(s,arq,'aprovar',aprovador))
  A.ok(!podeLer(s,arq,{...posto,escopo:aprovador.escopo,tarefas:arq.tarefas}))
  A.ok(podeLer(s,arq,gestao));A.ok(podeLer(s,arq,design))
 }
 A.ok(visiveis(s,design).every(k=>k.estado==='Referência de planejamento'&&!k.aprovada))
 A.throws(()=>enviar(s,'c',{grupo:'Instalação',tarefas:['saida']}))
 A.throws(()=>enviar(s,'c',{grupo:pasta,tarefas:['imp']}))
 A.throws(()=>enviar(s,'c',{grupo:apoio,tarefas:['saida']}))
 A.deepEqual(s.tarefas,antes);A.deepEqual(s.visitas,[])
})

test('Design 215 · reaproveitamento da mesma arte não depende da posição visual das pranchas',()=>{
 const s=oficina()
 const primeira=enviar(s,'a')
 const segunda=enviar(s,'a',{grupo:pasta,tarefas:['saida'],reaproveitarId:primeira.id,principal:true})
 const terceira=enviar(s,'a',{grupo:apoio,tarefas:['balcao'],reaproveitarId:segunda.id})
 A.equal(terceira.blobId,primeira.blobId)
 A.throws(()=>enviar(s,'a',{itemId:'b',tarefas:['outro-item'],reaproveitarId:'outra-os'}))
 A.throws(()=>enviar(s,'a',{tarefas:['metal'],reaproveitarId:terceira.id}))
})

const cmd=(s,dados)=>({...dados,versaoFluxo:s.versao,evento:'design-teste-'+s.versao})
test('Design 215 integrado · Gestão concede e revoga e a conta comum continua fora da execução e da aprovação',()=>{
 let s=oficina(false)
 const conta={id:design.id,papel:'operacao'}
 A.throws(()=>perfil(s,conta,agora),{status:403})
 const comando=cmd(s,vinculo)
 A.throws(()=>aplicar(s,comando,pcp),{status:403})
 s=aplicar(s,comando,gestao)
 A.strictEqual(aplicar(s,comando,gestao),s)
 A.equal(s.historico.at(-1).pessoaId,design.id)
 A.equal(s.historico.at(-1).osId,'os1')
 const ctx=perfil(s,conta,agora)
 A.ok(ctx.design&&!ctx.aprova&&!ctx.pcp&&!ctx.posto&&!ctx.gestao)
 A.deepEqual(ctx.osDesign215,['os1'])
 A.deepEqual(visao(s,ctx).s.os.map(o=>o.id),['os1'])
 A.deepEqual(visao(s,gestao).s.design215,s.design215)
 A.equal(visao(s,pcp).s.design215,undefined)
 for(const tipo of ['acesso.design215','quadro.apresentacao','os.liberar','finalizar','mover','jpg.aprovar','jpg.revogar','jpg.devolver'])
  A.throws(()=>aplicar(s,cmd(s,{...vinculo,tipo}),ctx),{status:403})
 s=aplicar(s,cmd(s,jpg('a',{tarefas:['imp','metal']})),ctx)
 s=aplicar(s,cmd(s,jpg('b',{grupo:pasta,tarefas:['saida']})),ctx)
 A.equal(visao(s,ctx).s.pranchas.length,2)
 const anterior=s.pranchas[0]
 s=aplicar(s,cmd(s,{...vinculo,ativo:false}),gestao)
 A.throws(()=>perfil(s,conta,agora),{status:403})
 A.equal(podeLer(s,anterior,ctx),false)
 A.throws(()=>aplicar(s,cmd(s,jpg('c')),ctx),{status:403})
 A.equal(s.pranchas.length,2)
})

const {atenderFluxo,ficha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs')
test('Design 215 API · conta pessoal envia o JPG privado, lê só a própria O.S. e perde acesso após revogação',async()=>{
 let estado=oficina(),uploads=0,downloads=0
 const empresa=estado.empresa,arquivos=new Map()
 const origens=estado.os.map(o=>({id:'origem-'+o.id,erpId:'erp-'+o.id,registro:{
  numero:o.numero,cliente:o.cliente,itens:o.itens.map(i=>({uid:i.id,qtde:i.qtd,descricao:i.nome}))}}))
 estado.os=origens.map((origem,i)=>({...ficha(origem,empresa),id:estado.os[i].id}))
 const rh=estado.pessoas.map(p=>({idPessoa:p.id,empresa:'Impresilk',statusId:'ativo',nome:p.nome}))
 for(const k of ['pessoas','maquinas','veiculos','pedidos','equipes','evidencias'])delete estado[k]
 const conta={id:'conta',usuario:'teste',tipo:'pessoa',id_pessoa:design.id,ativo:true}
 const sb={
  rpc:async k=>{
   if(k==='acesso_revogado')return {data:false}
   A.equal(k,'pcp_fluxo_candidatas')
   return {data:{em:new Date().toISOString(),ordens:origens}}
  },
  storage:{from:nome=>{
   A.equal(nome,'pcp-fluxo-privado')
   return {
    async upload(path,bytes,opcoes){
     A.ok(path.startsWith(empresa+'/'));A.equal(opcoes.upsert,false);A.equal(opcoes.contentType,'image/jpeg')
     arquivos.set(path,new Blob([bytes]));uploads++;return {data:{}}
    },
    async download(path){downloads++;return {data:arquivos.get(path)}}
   }
  }},
  from(tab){
   const filtros={};let escrita
   const q={select:()=>q,in:()=>q,eq:(k,v)=>{filtros[k]=v;return q},
    update:v=>{A.equal(tab,'pcp_fluxo');escrita=v;return q},
    then:(ok,erro)=>q.maybeSingle().then(ok,erro),
    async maybeSingle(){
     if(tab==='acesso_papel')return {data:[{conta_id:conta.id,login:conta.usuario}]}
     if(tab==='acesso_conta')return {data:[{...conta}]}
     if(tab==='painel_registros')return {data:[]}
     A.equal(tab,'pcp_fluxo');A.equal(filtros.empresa,empresa)
     if(!escrita)return {data:structuredClone(filtros.revisao==null?{estado,revisao:estado.versao}:{revisao:estado.versao})}
     A.equal(filtros.revisao,estado.versao);A.equal(escrita.revisao,estado.versao+1)
     estado=structuredClone(escrita.estado);return {data:{revisao:escrita.revisao}}
    }}
   return q
  }
 }
 const dep={empresa,sb,piloto:true,fontes:{},cracha:{sis:'pcp',sub:conta.usuario,papel:'operacao'},rh:async()=>rh,cfg:async()=>null}
 const chamar=b=>atenderFluxo(b,dep)
 const ler=()=>chamar({op:'ler'})
 conta.tipo='compartilhada'
 await A.rejects(ler,{status:403});conta.tipo='pessoa'
 const inicio=await ler()
 A.deepEqual(inicio.ctx.osDesign215,['os1'])
 const jpeg='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAEAAYDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABQb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCnAUQF/9k='
 const pedido={op:'executar',cmd:cmd(estado,jpg('a',{jpeg,tarefas:['metal']}))}
 const r=await chamar(pedido)
 const p=r.s.pranchas[0]
 A.ok(p.id&&!p.blobId);A.notEqual(p.digest,pedido.cmd.digest)
 A.notEqual(estado.pranchas[0].blobId,pedido.cmd.blobId)
 await chamar(pedido);A.equal(uploads,1)
 const imagem=()=>chamar({op:'imagem',id:p.id})
 A.equal(Buffer.from(await (await imagem()).arrayBuffer()).toString('base64'),jpeg)
 const negado=cmd(estado,jpg('b',{osId:'os2',tarefas:['outra'],jpeg}))
 await A.rejects(()=>chamar({op:'executar',cmd:negado}),{status:403})
 A.equal(uploads,1)
 conta.id_pessoa=gestao.id;dep.cracha.papel='admin'
 await chamar({op:'executar',cmd:cmd(estado,{...vinculo,ativo:false})})
 conta.id_pessoa=design.id;dep.cracha.papel='operacao'
 await A.rejects(ler,{status:403});await A.rejects(imagem,{status:403})
 A.equal(downloads,1);A.equal(estado.pranchas.length,1)
})

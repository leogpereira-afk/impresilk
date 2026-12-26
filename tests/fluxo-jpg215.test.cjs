'use strict'
// Dados e destinos fictícios. A leitura de imagens é simulada, sem rede ou dados locais.
const {test}=require('node:test')
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const app=new vm.Script(fs.readFileSync(require.resolve('../fluxo-pranchas.js'),'utf8'))
const refInst='Referência de instalação',refProd='Referência de produção'
class Elemento{
 constructor(tag,texto=''){
  this.tag=tag;this.children=[];this.texto=texto;this.className='';this.style={};this.isConnected=true
  this.classList={add:k=>{this.className+=' '+k}}
 }
 get firstChild(){return this.children[0]}
 get textContent(){return this.texto+this.children.map(c=>c.textContent).join('')}
 set textContent(v){this.texto=v;this.children=[]}
 append(...c){this.children.push(...c)}
 prepend(...c){this.children.unshift(...c)}
 replaceChildren(...c){this.children=c}
 setAttribute(k,v){this[k]=v}
 querySelectorAll(tags){return busca(this,e=>tags.split(',').includes(e.tag))}
}
const busca=(el,teste)=>el.children.flatMap(e=>[...(teste(e)?[e]:[]),...busca(e,teste)])
const classe=(el,c)=>busca(el,e=>e.className.split(' ').includes(c))
const botao=(el,t)=>busca(el,e=>e.tag==='button'&&e.textContent.startsWith(t))[0]
const rotulo=(el,t)=>busca(el,e=>e.tag==='label'&&e.textContent===t)[0]?.firstChild
const marcar=(input,v=true)=>{A.ok(input);input.checked=v;input.onchange()}
const trocar=(select,v)=>{select.value=v;select.onchange()}
const porArquivo=(el,n=0)=>classe(el,'jp-arquivo')[n]
const arquivo=(i=0)=>new File([Uint8Array.of(255,216,255,i)],'Imagem '+i+'.jpg',{type:'image/jpeg'})
function galeria(){
 const doc={createElement:k=>new Elemento(k),createTextNode:t=>new Elemento('texto',t)}
 const window={addEventListener(){}}
 class FileReader{readAsDataURL(){this.result='data:image/jpeg;base64,exemplo';this.onload()}}
 app.runInNewContext({document:doc,window,navigator:{onLine:true},crypto,Blob,FileReader,setTimeout(){},
  createImageBitmap:async()=>({width:12,height:12,close(){}})})
 const el=new Elemento('main'),comandos=[],acessos=[]
 const t=(id,setorId,d={})=>({id,setorId,nome:'Operação '+id,osId:'o',itemId:'i',estado:'prevista',grupo:'Produção',...d})
 const o={id:'o',itens:[{id:'i',nome:'Item de teste'},{id:'j',nome:'Outro item'}]}
 const s={piloto:true,empresa:'exemplo',os:[o,{...o,id:'outra'}],pranchas:[],
  destinosJPG215:[['a','Impressão'],['b','Acabamento'],['c','Corte'],['d','Instalação']].map(([id,nome])=>({id,nome})),
  tarefas:[t('a1','a'),t('a2','a'),t('b1','b'),t('fim','b',{estado:'concluida'}),t('x','a',{estado:'cancelada'}),
   t('outro','a',{itemId:'j'}),t('outra','b',{osId:'outra'}),t('ref','a',{grupo:'',area210:'c'}),
   t('rua','d',{grupo:'',saida:'instalacao'}),t('oficial','d',{grupo:'Instalação'})]}
 const ctx={id:'000001',design:true,osDesign215:['o']}
 const ui={s,ctx,executar:async c=>comandos.push(structuredClone(c)),acessoDesign215:id=>{acessos.push(id);return new Elemento('aside')}}
 const render=(id='o',tid)=>window.PCPPranchas.render(el,ui,id,tid)
 const selecionar=(n=1)=>{const add=classe(el,'jp-file')[0];add.files=Array.from({length:n},(_,i)=>arquivo(i));add.onchange()}
 const enviar=()=>botao(el,'Confirmar envio').onclick()
 render()
 return {ui,s,ctx,o,el,render,selecionar,comandos,acessos,enviar}
}
function anterior(d={}){
 return {id:'p',osId:'o',itemId:'i',grupo:'Produção',nome:'Arte de teste',tarefas:['a1','b1'],aprovadas:[],
  estado:'Aguardando aprovação',selos:{},versao:7,revisao:3,ordem:1,...d}
}
test('JPGs · Design não herda clientes, destinos, aprovações ou acesso de Gestão',()=>{
 const {ctx,el,render,s,acessos,o}=galeria()
 ctx.escopo=['a','b']
 s.pranchas.push(anterior());render()
 A.ok(classe(el,'jp-file').length);A.ok(!botao(el,'Aprovar seleção'))
 render('outra');A.match(el.textContent,/Acesso indisponível/);A.equal(classe(el,'jp-file').length,0)
 render('o','a1');A.equal(classe(el,'jp-file').length,0)
 for(const papel of ['aprova','posto','pcp','gestao']){
  ctx[papel]=true;render();A.match(el.textContent,/Acesso indisponível/);ctx[papel]=false
 }
 o.encerrada=true;render();A.equal(classe(el,'jp-file').length,0);o.encerrada=false
 ctx.osDesign215=[];render();A.match(el.textContent,/Acesso indisponível/)
 A.deepEqual(acessos,[])
})
test('JPGs · concessão só na galeria geral de Gestão, sem envio para gestora, posto ou aprovador',()=>{
 const {ctx,el,render,acessos}=galeria()
 Object.assign(ctx,{design:false,gestao:true})
 render();A.equal(classe(el,'jp-file').length,0)
 render('o','a1');ctx.posto=true;ctx.pcp=true;render();A.equal(classe(el,'jp-file').length,0)
 Object.assign(ctx,{gestao:false,posto:false,pcp:false,aprova:true})
 render();A.equal(classe(el,'jp-file').length,0);A.deepEqual(acessos,['o'])
})
test('JPGs · seleção por setor, refinamento por etapa e lote sem partilhar destinos entre imagens',async()=>{
 const {el,selecionar,comandos,enviar}=galeria()
 selecionar(2)
 const f=porArquivo(el),g=porArquivo(el,1)
 A.ok([f,g].every(item=>item.querySelectorAll('input').every(input=>!input.checked)))
 marcar(rotulo(f,'Impressão'));marcar(rotulo(f,'Acabamento'))
 marcar(rotulo(f,'Impressão · Operação a2'),false)
 A.equal(rotulo(f,'Impressão').indeterminate,true)
 A.match(f.firstChild.textContent,/Impressão \(1\/2\).*Acabamento \(1\/1\)/)
 A.match(g.firstChild.textContent,/Sem destino/)
 marcar(rotulo(g,'Impressão'));await enviar()
 A.deepEqual(comandos.map(c=>c.tarefas),[['a1','b1'],['a1','a2']])
 A.ok(comandos.every(c=>c.tipo==='jpg.enviar'&&c.osId==='o'&&c.itemId==='i'&&c.total===2&&c.loteId===comandos[0].loteId))
})
test('JPGs · troca de item limpa a seleção e um único arquivo sem destino bloqueia o lote inteiro',async()=>{
 const {el,selecionar,comandos,enviar}=galeria()
 selecionar(2);const f=porArquivo(el)
 marcar(rotulo(f,'Impressão'));trocar(f.querySelectorAll('select')[1],'j')
 A.match(f.firstChild.textContent,/Sem destino/);marcar(rotulo(f,'Impressão'))
 await enviar();A.equal(comandos.length,0)
 A.match(el.textContent,/Escolha pelo menos um destino/)
 marcar(rotulo(porArquivo(el,1),'Acabamento'))
 await botao(el,'Repetir somente pendentes').onclick()
 A.deepEqual(comandos.map(c=>[c.itemId,...c.tarefas]),[['j','outro'],['i','b1']])
})
for(const [grupo,nome,id] of [[refProd,'Corte','ref'],[refInst,'Instalação','rua']]){
 test('JPGs · '+grupo+' só usa etapas de planejamento e nunca recebe selo operacional',async()=>{
  const {s,ctx,el,render,selecionar,comandos,enviar}=galeria()
  selecionar();const f=porArquivo(el)
  marcar(rotulo(f,'Impressão'));trocar(f.querySelectorAll('select')[0],grupo)
  A.ok(!rotulo(f,'Impressão'));A.match(f.textContent,/sem destino/i)
  marcar(rotulo(f,nome));await enviar()
  A.deepEqual(comandos.map(c=>[c.grupo,...c.tarefas]),[[grupo,id]])
  Object.assign(ctx,{design:false,pcp:true,aprova:true,escopo:['a','d']})
  s.pranchas.push(anterior({grupo,tarefas:[id],estado:'Referência'}));render()
  await botao(el,grupo).onclick()
  A.match(el.textContent,/sem aprovação operacional/);A.ok(!botao(el,'Aprovar seleção'));A.ok(!botao(el,'Salvar JPG'))
 })
}
test('JPGs · revisão mantém os vínculos da versão exibida. Design não altera pranchas de etapas concluídas',async()=>{
 const {s,el,render,comandos}=galeria()
 s.pranchas.push(anterior());render();A.match(el.textContent,/Rev\. 03/)
 A.ok(rotulo(el,'Impressão').indeterminate);A.ok(rotulo(el,'Acabamento').checked)
 await botao(el,'Atualizar destinos').onclick()
 A.deepEqual(comandos[0],{tipo:'jpg.destinos',id:'p',versao:7,tarefas:['a1','b1']})
 el.querySelectorAll('input').find(f=>f.type==='file'&&!f.multiple).files=[arquivo()]
 await botao(el,'Criar revisão').onclick()
 A.deepEqual(comandos[1],{tipo:'jpg.revisar',id:'p',versao:7,jpeg:'exemplo'})
 s.pranchas[0].tarefas.push('fim');render()
 A.ok(!botao(el,'Atualizar destinos'));A.ok(!botao(el,'Criar revisão'))
 s.pranchas[0].tarefas.pop();s.pranchas[0].reverDestinos215=true;render()
 A.ok(!botao(el,'Salvar exibição'))
 s.pranchas[0].reverDestinos215=false;s.tarefas[0].encerrada215=true;render()
 A.ok(!botao(el,'Salvar exibição'))
})
test('JPGs · seleção em lote só altera imagens marcadas e não vincula edições posteriores',async()=>{
 const {el,selecionar,enviar,comandos}=galeria()
 selecionar(3)
 const lote=classe(el,'jp-list')[0]
 marcar(rotulo(lote,'Imagem 0'));marcar(rotulo(lote,'Imagem 2'))
 marcar(rotulo(el,'Impressão'));await botao(el,'Aplicar aos selecionados').onclick()
 A.match(porArquivo(el,1).firstChild.textContent,/Sem destino/)
 marcar(rotulo(porArquivo(el,0),'Impressão · Operação a2'),false)
 marcar(rotulo(porArquivo(el,1),'Acabamento'))
 await enviar();A.deepEqual(comandos.map(c=>c.tarefas),[['a1'],['b1'],['a1','a2']])
})
test('JPGs · PCP conserva instalação operacional fora do piloto, sem os grupos de referência',async()=>{
 const {s,ctx,render,el,selecionar,enviar,comandos}=galeria()
 s.piloto=false;Object.assign(ctx,{pcp:true,design:false})
 render();A.doesNotMatch(el.textContent,/Referência de instalação/)
 await botao(el,'Instalação (').onclick();selecionar()
 marcar(rotulo(porArquivo(el),'Instalação'))
 await enviar();A.deepEqual(comandos.map(c=>[c.grupo,...c.tarefas]),[['Instalação','oficial']])
})
test('JPGs · retomar lote não herda destinos da imagem anterior. Revogação impede segundo envio',async()=>{
 const {ui,s,ctx,el,render,comandos,enviar}=galeria()
 s.pranchas.push(anterior({envio:{id:'e',posicao:1,total:3,autor:ctx.id}}));render()
 const retomar=el.querySelectorAll('input').find(f=>f.type==='file'&&f.multiple&&!f.className)
 retomar.files=[arquivo(2),arquivo(3)];retomar.onchange()
 for(const f of classe(el,'jp-arquivo')){A.match(f.firstChild.textContent,/Sem destino/);marcar(rotulo(f,'Acabamento'))}
 ui.executar=async c=>{comandos.push(structuredClone(c));ctx.osDesign215=[]}
 await enviar();A.equal(comandos.length,1);A.equal(comandos[0].posicao,2)
 A.match(el.textContent,/Acesso indisponível/)
})

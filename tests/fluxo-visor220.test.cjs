'use strict'
// Amostras artificiais e decodificador simulado. A galeria real também é
// exercitada no ensaio local com navegadores, sem buscar arquivos privados.
const {test}=require('node:test')
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const app=new vm.Script(fs.readFileSync(require.resolve('../fluxo-pranchas.js'),'utf8'))
const amostra=()=>new Blob([Uint8Array.of(255,216,255,...Array(68).fill(1),255,217)])
function visor(op){
 let quadro,leituras=0,urls=0
 const janela={addEventListener(){}}
 const doc={body:{append(n){quadro=n}},createElement(tag){
  return {tag,children:[],style:{},naturalWidth:20,naturalHeight:10,
   setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false},remove(){},
   append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},scrollTo(){},
   async decode(){if(op==='não decodifica')throw Error('Arquivo ilegível')}
  }
 }}
 app.runInNewContext({document:doc,window:janela,navigator:{onLine:true},Blob,
  URL:{createObjectURL(){urls++;return 'blob:teste'},revokeObjectURL(){urls--}}})
 const p={id:'p',osId:'o',itemId:'i',tarefas:['a'],nome:'Simulação',grupo:'Produção',
  aprovadas:['a'],selos:{a:{referencia:'s1'}},versao:1,revisao:1}
 const ctx={id:'000001',pcp:true},s={piloto:true,pranchas:[p],empresa:'lab'}
 const ui={ctx,s,verificar:async()=>{
  leituras++
  return leituras===2&&op==='selo alterado'?{...p,selos:{a:{referencia:'s2'}}}:p
 },imagem:async()=>{
  if(op==='troca de usuário')ctx.id='000002'
  if(op==='vazio')return new Blob([])
  if(op==='truncado')return amostra().slice(0,-2)
  return amostra()
 }}
 janela.PCPPranchas.abrir(ui,p,'a')
 return ()=>({quadro,urls,leituras})
}
for(const caso of ['vazio','truncado','não decodifica','selo alterado','troca de usuário']){
 test('Visor sem carimbo nem exportação · '+caso,async()=>{
  const rel=visor(caso)
  for(let i=0;i<30;i++){
   const {quadro}=rel()
   if(!quadro.open||quadro.children.some(c=>c.children.some(k=>k.className==='jp-err')))break
   await new Promise(ok=>setTimeout(ok,4))
  }
  const {quadro,urls,leituras}=rel()
  A.equal(urls,0)
  A.equal(leituras,caso==='selo alterado'?2:1)
  A.equal(quadro.children.at(-1).children.length,0)
  if(caso==='troca de usuário')A.equal(quadro.open,false)
  else A.equal(quadro.children.at(-2).children[0].className,'jp-err')
 })
}

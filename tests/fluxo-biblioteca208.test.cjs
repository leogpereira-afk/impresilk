'use strict';
const test=require('node:test');
const A=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {vazio,perfil,visao,aplicar}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function oficina(){
 const s=vazio('ficticia'),p={id:'000002',papel:'pcp',ativo:true,nome:'Planejamento'};
 s.piloto=true;s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));s.pessoas=[p];
 s.os=[{id:'os',numero:'EXEMPLO',empresa:s.empresa,categoria:'LONAS',itens:[{id:'i',nome:'Lona 1 x 2 m',qtd:2}]}];
 const ctx=perfil(s,p,1000000);
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const e={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){},confirm:()=>false};
 const exp='Object.assign(globalThis,{ui,biblioteca208,acaoBiblioteca208,familiasBiblioteca208,familiaBiblioteca208,esforcoBiblioteca208,semelhantesBiblioteca208,modeloBiblioteca208,rascunho:()=>caminho});osId="os";abrir=()=>{};aviso=()=>{};executar=()=>{throw Error("A biblioteca não grava")};';
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,exp+'})();'),e);
 Object.assign(e.ui,visao(s,ctx));e.estado=s;
 e.html=()=>e.biblioteca208(e.ui.s,e.ui.ctx,e.ui.s.os[0]);
 e.acao=(tipo,id='lona',ordem='os')=>e.acaoBiblioteca208(tipo,id,{isConnected:true,closest:()=>({dataset:{biblioOs:ordem,biblioItem:'i'}})});
 return e;
}
test('Biblioteca · reconhece as 16 famílias e diferencia trabalho externo, material e iluminação',()=>{
 const e=oficina(),fs=e.familiasBiblioteca208;A.equal(new Set(fs.map(x=>x.id)).size,16);
 for(const f of fs)A.equal(e.familiaBiblioteca208({nome:f.nome})?.id,f.id,f.nome);
 A.equal(e.familiaBiblioteca208({nome:'Letra caixa sem iluminação'}).id,'caixa');
 A.equal(e.familiaBiblioteca208({nome:'Manutenção de fachada ACM'}).id,'assistencia');
 A.equal(e.familiaBiblioteca208({nome:'Descrição genérica'}),undefined);
 const html=e.biblioteca208(e.ui.s,e.ui.ctx,null);A.match(html,/antes da venda/);A.doesNotMatch(html,/biblio.usar/);
});
test('Biblioteca · rascunho compatível com o motor, sem saída automática, sem alteração da origem e sem executar',()=>{
 for(const [nome,categoria,id,passos] of [['Lona','LONAS','lona',['impressao','acabamento']],['Banner','LONAS','banner',['impressao','acabamento']],['Adesivo','ADESIVOS','adesivo',['impressao','recorte','acabamento']],['Adesivo sem recorte','ADESIVOS','adesivo',['impressao','acabamento']]]){
  const e=oficina(),o=e.ui.s.os[0];o.categoria=categoria;o.itens[0].nome=nome;const antes=JSON.stringify(e.ui.s);
  A.match(e.html(),/biblio.usar/);e.acao('biblio.usar',id);
  const draft=JSON.parse(JSON.stringify(e.rascunho()));A.deepEqual(draft,{osId:'os',itemId:'i',passos,saida:''});
  A.equal(JSON.stringify(e.ui.s),antes);
  const r=aplicar(e.estado,{...draft,tipo:'os.caminho',evento:crypto.randomUUID(),versaoFluxo:0,saida:'pronto'},e.ui.ctx);
  A.equal(r.tarefas.length,passos.length+1);A.equal(r.tarefas.at(-1).conferencia,true);
 }
});
test('Biblioteca · não libera setor, ordem, papel nem caminho incompatível',()=>{
 const e=oficina(),s=e.ui.s,o=s.os[0];const modificar=n=>o.itens[0].nome=n;
 modificar('Lona com estrutura');A.match(e.html(),/Frentes em paralelo/);A.doesNotMatch(e.html(),/biblio.usar/);e.acao('biblio.usar');
 modificar('Fachada ACM com letras iluminadas');A.equal(e.modeloBiblioteca208(s,e.familiasBiblioteca208[0],o.itens[0]).paralelo.id,'fachada-led');
 modificar('Lona');e.acao('biblio.usar','lona','outra');
 e.ui.ctx={gestao:true};A.doesNotMatch(e.html(),/biblio.usar/);e.acao('biblio.usar');
 e.ui.ctx={pcp:true,posto:true};A.equal(e.html(),'');e.acao('biblio.usar');
 e.ui.ctx={pcp:true};o.bloqueada=true;e.acao('biblio.usar');delete o.bloqueada;
 o.liberada=true;e.acao('biblio.usar');delete o.liberada;
 o.categoria='ADESIVOS';e.acao('biblio.usar');o.categoria='LONAS';
 modificar('Lona <img src=x>');A.doesNotMatch(e.html(),/<img/);
 s.catalogoCaminhos.operacoes=[];e.acao('biblio.usar');A.equal(e.rascunho(),null);
});
test('Biblioteca · mede só ciclo confirmado, com esperas, sem misturar empresas ou ignorar rota divergente',()=>{
 const e=oficina(),s=e.ui.s,o=s.os[0],i=o.itens[0],f=e.familiaBiblioteca208(i);
 function anterior(id,passos,extra={}){
  s.os.push({...o,id,liberada:true,caminhos:[{itemId:'i',passos,saida:'pronto'}],...extra});
  for(const passo of passos)s.tarefas.push({id:id+passo,osId:id,itemId:'i',estado:'concluida',passagens:[{entrada:1}],fim:40000});
  s.tarefas.push({id,osId:id,itemId:'i',estado:'concluida',conferencia:true,passagens:[{entrada:40000}],fim:60001});
 }
 const resumo=()=>e.semelhantesBiblioteca208(s,o,i,f);
 anterior('origem',['impressao']);anterior('ignorada',['impressao'],{empresa:'outra'});anterior('pendente',['impressao'],{liberada:false});
 A.equal(resumo().media,60000);A.equal(resumo().n,1);A.equal(resumo().iguais,1);A.match(e.html(),/biblio.anterior/);
 e.acao('biblio.anterior');A.equal(e.rascunho().passos.join(),'impressao');A.equal(e.rascunho().saida,'');
 anterior('variante',['impressao','acabamento']);A.equal(resumo().distintas,2);A.doesNotMatch(e.html(),/biblio.anterior/);
 e.acao('biblio.usar');A.equal(e.rascunho().passos.join(),'impressao');
});
test('Biblioteca · soma o esforço, une frentes e não converte os 60 min padrão em previsão',()=>{
 const e=oficina(),calc=e.esforcoBiblioteca208;
 const x=calc([120,300,60],[[],[],[0,1]],[false,false,false]);A.equal(x.total,480);A.equal(x.critico,360);
 const y=calc([120,300,60],[[],[],[0,1]],[true,false,false]);A.equal(y.progresso,25);A.equal(y.pendente,360);
 A.equal(calc([0],[[]],[false]),null);A.equal(calc([10],[[0]],[false]),null);
 A.doesNotMatch(e.html(),/value="60"/);
});

'use strict';
// Dados fictícios. Exercita o mesmo motor usado pelo servidor e a renderização local.
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {aplicar,vazio,visao,perfil}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const agora=Date.parse('2026-12-01T12:00:00Z');
const pcp={id:'000001',papel:'pcp',nome:'Planejamento'},admin={id:'000002',papel:'admin',nome:'Administração'};
function oficina(){
 const s=vazio('oficina');
 s.piloto=true;s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 s.pessoas=[pcp,admin,{id:'000003',nome:'Operação'}].map(x=>({...x,ativo:true}));
 s.maquinas=['Ampla Targa XT 3216','Roland SG-540','MyPrinter Z4 1801','Baysoon BN-1602Li UV','Novajet GTW2513','Ninacut','NovaCut AKCN-59 CCD-CS','Corte de ensaio','Metalique Laser Fiber'].map((nome,i)=>({id:'m'+i,nome,uso:i===8?'brindes':i===7?'corte':i>=5?'recorte':'impressao',disponivel:false,setores:[]}));
 s.os=['A','B'].map(id=>({id,numero:'TESTE '+id,cliente:'Fictício',itens:[{id:'i',nome:'Peça',qtd:2}]}));
 return s;
}
const fazer=(s,c,u=pcp)=>aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:s.versao,osId:'A',itemId:'i',...c},perfil(s,u,agora+s.versao));
const caminho=(passos,detalhes,extra={})=>({tipo:'os.caminho',passos,detalhes,saida:'pronto',...extra});
function vitrine(s){
 const data=visao(s,perfil(s,{...admin,planejaTambem:true},agora));
 const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={confirm:()=>true,window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){}};
 const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,String.raw`
 Object.assign(globalThis,{ui,reunir210,areas210,mapaSetores,maquinasDoSetor,filaCompativel,comporPlano,
  kit:(id,inicio=[])=>{rota='roteiro';caminho={osId:'A',itemId:'i',passos:inicio.slice(),saida:'pronto'};
   render=()=>{};aplicarKit210(id);return comporPlano(caminho)},
  cfg:(mover=false)=>{render=()=>{};cfg209={cat:JSON.parse(JSON.stringify(ui.s.central209.catalogo)),grupo:'setores',busca:'',status:''};
   if(mover)ordenar209('portas',-1);
   return {html:itens209(),cat:cfg209.cat}},
  mostrar:(setor)=>{rota='quadro';osId='A';marcado='';filtro='';filaSetor=setor;
   return quadro(ui.s.tarefas,ui.s.os[0])}});})();`),env);
 Object.assign(env.ui,data);return env;
}
const ler=v=>JSON.parse(JSON.stringify(v));
const exemplo=(nome,run)=>test('V210 · Cartões · '+nome,run);
for(const [id,passos] of [
 ['so-print',['impressao']],['plot',['impressao','recorte']],['cartela',['impressao','cartela']],
 ['duplo',['impressao','meio-corte','cartela']],['lamina',['impressao','laminacao','contorno']],
 ['sem-print',['recorte']],['lona',['impressao','ilhos']],['portas',['acm','portas','ferragens','ajuste-portas']],
 ['outros',['outros-conjuntos']]]){
 exemplo('o servidor preserva a sequência do atalho '+id,()=>{
  const s=oficina(),ui=vitrine(s),c=ler(ui.kit(id));
  A.deepEqual(c.passos,passos);
  const gravado=fazer(s,{...c,tipo:'os.caminho'});
  A.deepEqual(gravado.os[0].caminhos[0].passos,passos);A.ok(gravado.tarefas.every(t=>t.estado==='prevista'));
  A.equal(s.tarefas.length,0);
 });
}
exemplo('a cartela dupla planeja duas máquinas e não atribui um operador',()=>{
 const s=oficina(),plano=ler(vitrine(s).kit('duplo'));
 A.deepEqual(plano.detalhes.map(d=>d?.maquina),[undefined,'m6','m5']);
 const v=fazer(s,{...plano,tipo:'os.caminho'});
 A.deepEqual(v.tarefas.slice(0,3).map(t=>t.maquinaPlanejadaId),[undefined,'m6','m5']);
 A.ok(v.tarefas.every(t=>!t.pessoaId&&!t.maquinaId));
});
exemplo('um atalho não escolhe a primeira entre duas filas Nina Cut',()=>{
 const s=oficina();s.maquinas.push({...s.maquinas[5],id:'m-extra'});
 A.equal(vitrine(s).kit('cartela').detalhes,undefined);
});
exemplo('a falta de Nina Cut não envia a cartela à plotter',()=>{
 const s=oficina();s.maquinas=s.maquinas.filter(m=>m.id!=='m5');
 A.equal(vitrine(s).kit('cartela').detalhes,undefined);
});
exemplo('as duas máquinas de acabamento digital fecham a sequência da impressão',()=>{
 const s=oficina();s.maquinas.reverse();const e=vitrine(s);
 A.deepEqual(ler(e.maquinasDoSetor(e.ui.s,'impressao').map(m=>m.id)),['m0','m1','m2','m3','m4','m5','m6']);
});
exemplo('a vista de impressão exibe nove colunas com o acabamento digital na mesma tela',()=>{
 const s=fazer(oficina(),caminho(['impressao'])),html=vitrine(s).mostrar('impressao');
 A.equal((html.match(/data-fila-id=/g)||[]).length,9);
 A.match(html,/Acabamento digital/);A.match(html,/Nina Cut/);A.match(html,/Plotter de Recorte/);
});
for(const [nome,id] of [['Elétrica','letras'],['Compras','suprimentos'],['Portas','portas'],['Recorte','impressao'],['Brindes','uv']]){
 exemplo('a busca por '+nome+' encontra o setor integrado',()=>{
  const e=vitrine(oficina());A.match(e.mapaSetores(nome,false),new RegExp('data-key="'+id+'"'));
 });
}
exemplo('as ferragens preservam serralheria, ACM e operações posteriores',()=>{
 const e=vitrine(oficina()),base=['serralheria','acm','portas','embalagem'];
 const c=ler(e.kit('portas',base));A.deepEqual(c.passos,['serralheria','acm','portas','ferragens','ajuste-portas','embalagem']);
 A.deepEqual(ler(e.kit('portas',c.passos)).passos,c.passos);
});
exemplo('as configurações distinguem o setor de portas das filas de apoio',()=>{
 const e=vitrine(oficina()),{html}=e.cfg();A.match(html,/Montagem de portas e outros/);
 A.equal((html.split('<details')[0].match(/data-cfg-ordem=/g)||[]).length,18);
});
exemplo('a ordem do rascunho é a ordem lida no mapa, sem renumerar setores',()=>{
 const {organizacao210}=require('../supabase/functions/pcp-sync/estrutura.mjs');
 const e=vitrine(oficina()),ordem=e.ui.s.oficina210.map(s=>s.id),i=ordem.indexOf('portas');
 const {cat}=e.cfg(true);ordem.splice(i-1,0,ordem.splice(i,1)[0]);
 A.deepEqual(organizacao210(cat).map(s=>s.id),ordem);
});
exemplo('o índice mantém uma vez cada O.S. da origem e preserva os números repetidos',()=>{
 const s={produtos209:[],pedidos:[{id:'a',origemId:'a',erpId:'1',numero:'X',cliente:'A',itens:[{}]},
 {id:'b',origemId:'b',erpId:'2',numero:'X',cliente:'B',itens:[{}]}],os:[{id:'q',origemId:'a',erpId:'1',numero:'X',cliente:'A'}]};
 const e=vitrine(oficina()),lista=e.reunir210(s,['A','B','C'].map((cliente,i)=>({erpId:String(i+1),numero:'X',cliente,produtos:[]})));
 A.deepEqual(ler(lista.map(x=>x.origem)),['quadro','planejar','consulta']);A.equal(s.os.length,1);
});
exemplo('a pesquisa contempla cards sem tarefas, encerrados e nomes sem acento',()=>{
 const s={pedidos:[],os:[{id:'q',numero:'X',cliente:'Fábrica de teste',encerrada:true}]};
 const [o]=vitrine(oficina()).reunir210(s,[]);A.match(o.busca,/fabrica/);A.equal(o.encerrada,true);
});
exemplo('uma origem divergente não ganha botão de planejar pelo número',()=>{
 const s={produtos209:[],pedidos:[{id:'a',origemId:'a',erpId:'1',numero:'X',cliente:'A',itens:[{}]}],os:[]};
 const [o]=vitrine(oficina()).reunir210(s,[{erpId:'1',numero:'Y',cliente:'B',produtos:[]}]);
 A.equal(o.origem,'consulta');A.equal(o.bloqueada,true);
});

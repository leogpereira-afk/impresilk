'use strict';
// Cenários de oficina fictícios. Nenhuma chamada ao ERP, posto ou banco.
const test=require('node:test'),A=require('node:assert/strict');
const {aplicar,vazio,visao,perfil,recalcular}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const agora=Date.parse('2026-12-12T12:00:00Z');
const pcp={id:'000001',papel:'pcp',nome:'Planejamento'},adm={id:'000002',papel:'admin',nome:'Gestão'};
function abrir(muitos=false){
 const s=vazio('oficina');s.piloto=true;s.setores=s.setores.filter(a=>['impressao','acabamento'].includes(a.id));
 s.pessoas=[pcp,adm,{id:'000003',nome:'Impressão'},{id:'000004',nome:'Revisão'}].map(a=>({...a,ativo:true}));
 s.os=[{id:'os',numero:'EXEMPLO',itens:[{id:'a',nome:'Lona',qtd:2},...(muitos?[{id:'b',nome:'Peça',qtd:1}]:[])]}];
 s.terminais=[{id:'teste',setores:['impressao','acabamento'],ate:agora+3600000}];
 s.aprovadores=[{pessoaId:adm.id,funcao:'Diretoria',setores:['impressao','acabamento']}];
 s.acessos=[{pessoaId:'000003',setorId:'impressao',executar:true,conferir:true},{pessoaId:'000004',setorId:'impressao',conferir:true}];
 s.maquinas=[{id:'imp',setores:['impressao'],uso:'impressao',disponivel:true},{id:'plot',setores:['impressao'],uso:'recorte',disponivel:true}];
 s.qualificacoes=[{pessoaId:'000003',recurso:'imp'},{pessoaId:'000003',recurso:'plot'}];
 return s;
}
const fazer=(s,c,u=pcp)=>aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:s.versao,osId:'os',...c},typeof u==='string'?perfil(s,{id:u},agora+s.versao,s.terminais[0]):perfil(s,u,agora+s.versao));
const caminho=(passos,saida='pronto',itemId='a')=>({tipo:'os.caminho',passos,saida,itemId});
const liberar={tipo:'os.liberar',comercial:true,diretoria:true,dossie:true,medicao:true,tecnica:true};
for(const passos of [['impressao'],['impressao','serralheria'],['impressao','acabamento','serralheria'],['router','letras'],['router','pintura','acabamento'],['uv','acabamento'],['impressao','recorte','acabamento']]){
 for(const saida of ['retirada','instalacao','pronto']){
  test('Roteiro do item · '+passos.join(' → ')+' · '+saida,()=>{
   const plano=fazer(abrir(),caminho(passos,saida)),tt=plano.tarefas;
   A.ok(tt.every(t=>t.estado==='prevista'&&!t.passagens.length&&t.qtd===2&&!t.pessoaId&&!t.maquinaId));
   A.equal(tt.length,passos.length+1+({retirada:1,instalacao:3,pronto:0})[saida]);
   A.equal(tt[passos.length].conferencia,true);
   A.equal(tt[passos.length].setorId,tt[passos.length-1].setorId);
   A.deepEqual(tt.slice(0,passos.length).map(t=>t.setorId),passos.map(k=>k==='recorte'?'impressao':k));
   tt.forEach((t,i)=>A.deepEqual(t.dependencias,i?[tt[i-1].id]:[]));
   A.equal(new Set(tt.map(t=>t.id)).size,tt.length);
   A.equal(tt.at(-1).saida,saida==='pronto'?undefined:saida);
   if(saida==='instalacao')A.equal(tt.at(-1).conferencia,true);
   const r=fazer(plano,liberar);A.equal(r.tarefas[0].estado,'espera');
   A.ok(r.tarefas.slice(1).every(t=>t.estado==='prevista'&&!t.passagens.length));
   A.ok(!r.os[0].encerrada&&!r.visitas.length);
   if(saida!=='pronto')A.throws(()=>fazer(r,{tipo:'mover',id:tt.at(-1).id,origem:tt.at(-1).setorId,destino:'acabamento'}),/saída/);
  });
 }
}
test('Só o PCP planeja. A origem, as etapas e o destino são validados pelo servidor',()=>{
 const s=abrir(),c=caminho(['impressao']);
 for(const d of [{passos:[]},{passos:['impressao','impressao']},{passos:['financeiro']},{passos:['instalacao']},{passos:Array(18).fill('router')},{saida:'entregue'},{itemId:'outro'}])A.throws(()=>fazer(s,{...c,...d}));
 for(const pessoa of [adm,'000003'])A.throws(()=>fazer(s,c,pessoa));
 const r=fazer(s,{...c,qtd:19,maquinaId:'imp',conferencia:false,liberada:true});
 A.equal(r.tarefas[0].qtd,2);A.ok(!r.tarefas[0].maquinaId&&!r.os[0].liberada&&r.tarefas[1].conferencia);
 A.throws(()=>fazer(r,c));A.throws(()=>fazer(r,{tipo:'os.roteiro',etapas:[]}));
 r.tarefas[1].dependencias=[];A.throws(()=>fazer(r,liberar));
 s.os[0].bloqueada=true;A.throws(()=>fazer(s,c));
});
test('Dois itens têm caminhos separados e precisam estar completos para liberar a ordem',()=>{
 const a=fazer(abrir(true),caminho(['router'],'retirada'));
 A.throws(()=>fazer(a,liberar));
 const b=fazer(a,caminho(['impressao'],'instalacao','b'));
 const s=fazer(b,liberar);
 const passos=s.tarefas.filter(t=>!t.dependencias.length);
 A.deepEqual(passos.map(t=>t.qtd),[2,1]);A.ok(passos.every(t=>t.estado==='espera'));
 A.throws(()=>fazer(s,caminho(['router'])));
});
test('Recorte planejado recebe apenas plotter e fica em espera até liberação da prancha',()=>{
 const s=fazer(abrir(),caminho(['recorte','acabamento'])),id=s.tarefas[0].id;
 const c={tipo:'distribuir',id,origem:'impressao',anterior:'',compatibilidade:true,pessoaId:'000003'};
 A.throws(()=>fazer(s,{...c,destino:'imp'}));
 const r=fazer(fazer(s,{...c,destino:'plot'}),liberar);
 A.equal(r.tarefas[0].estado,'espera');A.equal(r.tarefas[0].maquinaId,'plot');
 A.match(visao(r,perfil(r,pcp,agora)).s.tarefas[0].motivo,/JPG/);
});
test('Lona pronta em Impressão só chega à fila de retirada após aprovação da arte, impressão e conferência independente',()=>{
 let s=fazer(abrir(),caminho(['impressao'],'retirada'));
 const [imprimir,conferir]=s.tarefas.map(t=>t.id);
 const executar=(c,u)=>{s=fazer(s,c,u)};
 executar({tipo:'atribuir',id:imprimir,maquinaId:'imp',compatibilidade:true,pessoaId:'000003'});
 executar({tipo:'atribuir',id:conferir,pessoaId:'000003'});
 executar(liberar);
 A.throws(()=>fazer(s,{tipo:'finalizar',id:imprimir},'000003'));
 executar({tipo:'jpg.enviar',itemId:'a',tarefas:[imprimir],nome:'Produção',grupo:'Produção',digest:'b'.repeat(64),blobId:'arquivo-ficticio'});
 executar({tipo:'jpg.aprovar',tarefas:[imprimir],id:s.pranchas[0].id,versao:s.pranchas[0].versao},adm);
 executar({tipo:'finalizar',id:imprimir},'000003');
 A.equal(s.tarefas[1].estado,'fila');
 A.throws(()=>fazer(s,{tipo:'finalizar',id:conferir},'000003'),/outra pessoa/);
 executar({tipo:'atribuir',id:conferir,pessoaId:'000004'});
 executar({tipo:'finalizar',id:conferir},'000004');
 A.equal(s.tarefas[2].estado,'espera');A.ok(!s.os[0].encerrada);
 A.equal(s.tarefas[0].passagens[0].saida,s.tarefas[1].passagens[0].entrada);
 A.equal(s.tarefas[1].passagens[0].saida,s.tarefas[2].passagens[0].entrada);
 A.equal(s.tarefas[2].passagens.length,1);
 A.deepEqual(visao(s,perfil(s,{id:'000003'},agora,s.terminais[0])).s.tarefas,[]);
});

const modelosParalelos=[
 {id:'fachada',passos:['serralheria','pintura','router','acm','impressao','acabamento','letras'],depende:[[],[0],[],[2],[],[4],[1,3,5]]},
 {id:'lona-armada',passos:['serralheria','impressao','acabamento','letras'],depende:[[],[],[1],[0,2]]}
];

test('O catálogo de caminhos paralelos fica no planejamento, sem exposição no posto',()=>{
 const s=abrir();
 const {paralelos}=visao(s,perfil(s,pcp,agora)).s.catalogoCaminhos;
 for(const {id,passos,depende} of modelosParalelos){
  const m=paralelos.find(p=>p.id===id);
  A.ok(m?.nome&&m.componentes);
  A.deepEqual(m.passos,passos);A.deepEqual(m.depende,depende);
 }
 A.equal(visao(s,perfil(s,{id:'000003'},agora,s.terminais[0])).s.catalogoCaminhos,undefined);
});

for(const {id,passos,depende} of modelosParalelos){
 const c={...caminho(passos,'instalacao'),paralelo:id},encontro=passos.length-1;
 test(id+' · raízes simultâneas, encontro, conferência e saída sem duplicar etapas',()=>{
  const pedido={...c,evento:crypto.randomUUID(),versaoFluxo:0};
  const plano=fazer(abrir(),pedido),tt=plano.tarefas;
  A.deepEqual(fazer(plano,pedido),plano);
  A.throws(()=>fazer(plano,c));
  A.equal(plano.os[0].caminhos.length,1);
  const resumo=plano.os[0].caminhos[0];
  A.equal(resumo.paralelo,id);A.equal(resumo.itemId,'a');
  A.deepEqual(resumo.passos,passos);A.equal(resumo.saida,'instalacao');
  A.equal(tt.length,passos.length+4);A.equal(new Set(tt.map(t=>t.id)).size,tt.length);
  A.ok(tt.every(t=>t.itemId==='a'&&t.qtd===2&&t.estado==='prevista'&&!t.passagens.length));
  for(const [i,t] of tt.entries()){
   const deps=depende[i]||[i-1];
   A.deepEqual(t.dependencias,deps.map(k=>tt[k].id));
  }
  A.equal(tt[encontro].setorId,'letras');A.equal(tt[encontro+1].conferencia,true);
  A.ok(tt.slice(encontro+2).every(t=>t.saida==='instalacao'&&t.setorId==='instalacao'));
  A.equal(tt.at(-1).conferencia,true);
  const s=fazer(plano,liberar);
  for(const [i,t] of s.tarefas.entries()){
   const raiz=depende[i]?.length===0;
   A.equal(t.estado,raiz?'espera':'prevista');
   A.deepEqual(t.passagens.map(p=>p.entrada),raiz?[s.os[0].liberadaEm]:[]);
  }
  A.deepEqual(s.setores.map(k=>k.id),['impressao','acabamento']);
  A.ok(!s.visitas.length&&!s.os[0].encerrada);
  A.throws(()=>fazer(s,{tipo:'finalizar',id:tt[0].id},'000003'),{status:403});
  A.throws(()=>fazer(s,{tipo:'atribuir',id:tt[0].id,pessoaId:'000003'}));
 });
 test(id+' · cada componente é indispensável para iniciar a permanência na montagem',()=>{
  const liberado=fazer(fazer(abrir(),c),liberar);
  for(const falta of depende[encontro]){
   const s=structuredClone(liberado),tt=s.tarefas;
   // Simular o término em setores externos sem conceder permissão a um posto.
   for(let i=0;i<encontro;i++)if(i!==falta)tt[i].estado='concluida';
   recalcular(s,agora+100);
   const montagem=tt[encontro];
   A.equal(montagem.estado,'prevista');A.deepEqual(montagem.passagens,[]);
   tt[falta].estado='concluida';recalcular(s,agora+200);recalcular(s,agora+300);
   A.equal(montagem.estado,'espera'); // A montagem continua fora do piloto.
   A.deepEqual(montagem.passagens.map(p=>p.entrada),[agora+200]);
   A.ok(tt.slice(encontro+1).every(t=>t.estado==='prevista'&&!t.passagens.length));
  }
 });
 test(id+' · o servidor rejeita modelo ou sequência incompatível e grafo adulterado',()=>{
  const s=abrir();
  for(const d of [{paralelo:'inexistente'},{passos:passos.slice(1)},{passos:[...passos].reverse()},{saida:'direto'}])
   A.throws(()=>fazer(s,{...c,...d}));
  for(const u of [adm,'000003'])A.throws(()=>fazer(s,c,u));
  const plano=fazer(s,c);
  for(const adulterar of [
   tt=>tt[encontro].dependencias.pop(),
   tt=>{tt[encontro].dependencias[0]=tt[encontro-1].id},
   tt=>{tt[encontro+1].dependencias=[]},
   tt=>{tt[passos.indexOf('impressao')].dependencias=[tt[0].id]}
  ]){
   const x=structuredClone(plano);adulterar(x.tarefas);A.throws(()=>fazer(x,liberar));
  }
 });
}

test('A compra segura apenas a estrutura e não representa reserva real nem entrega',()=>{
 const s=abrir(),modelo=visao(s,perfil(s,pcp,agora)).s.catalogoCaminhos.paralelos.find(m=>m.id==='lona-perfis');
 const r=fazer(fazer(s,{...caminho(modelo.passos,'entrega'),paralelo:modelo.id}),liberar);
 A.deepEqual(r.tarefas.filter(t=>t.estado==='espera').map(t=>t.setorId),['compras','impressao']);
 A.equal(r.tarefas.find(t=>t.setorId==='serralheria').estado,'prevista');
 A.deepEqual(r.tarefas.slice(-2).map(t=>t.setorId),['expedicao','entrega']);
 A.deepEqual(r.materiais,[]);A.deepEqual(r.visitas,[]);A.ok(!r.os[0].encerrada);
 A.throws(()=>fazer(r,{tipo:'mover',id:r.tarefas[0].id,origem:'compras',destino:'acabamento'}),/planejamento/);
 for(const id of ['estoque','compras','medicao','recebimento','terceiro','arte','amostra'])A.throws(()=>fazer(s,caminho([id])),/produção/);
});
test('Modelo com duas montagens · uma peça revisada segura as etapas dependentes',()=>{
 const base=abrir(),m=visao(base,perfil(base,pcp,agora)).s.catalogoCaminhos.paralelos.find(k=>k.id==='fachada-led');
 const s=fazer(fazer(base,{...caminho(m.passos),paralelo:m.id}),liberar);
 const tt=s.tarefas;
 for(const t of tt.slice(0,11))t.estado='concluida';
 tt[7].revisar=true;recalcular(s,agora+50);
 A.equal(tt[11].estado,'prevista');A.deepEqual(tt[11].passagens,[]);
 A.match(visao(s,perfil(s,pcp,agora)).s.tarefas[11].motivo,/revisão/);
 tt[7].revisar=false;recalcular(s,agora+80);
 A.equal(tt[11].passagens.length,1);
});
test('Todos os modelos paralelos e saídas mantêm uma ordem, um item e uma conferência de produção',()=>{
 const base=abrir(),{paralelos,saidas}=visao(base,perfil(base,pcp,agora)).s.catalogoCaminhos;
 for(const m of paralelos)for(const saida of saidas){
  const s=fazer(fazer(base,{...caminho(m.passos,saida.id),paralelo:m.id}),liberar);
  A.equal(s.os.length,1);A.equal(s.os[0].itens.length,1);
  A.equal(s.tarefas.filter(t=>t.conferencia&&!t.saida).length,1);
  A.equal(s.tarefas.length,m.passos.length+1+saida.fim.length);
  A.equal(m.componentes.length,m.passos.length);
  const envolvidos=new Set(m.depende.flat());
  A.equal(envolvidos.size,m.passos.length-1);
  for(const [i,dep] of m.depende.entries()){
   A.ok(dep.every(n=>n<i));A.deepEqual(s.tarefas[i].dependencias,dep.map(n=>s.tarefas[n].id));
  }
 }
});

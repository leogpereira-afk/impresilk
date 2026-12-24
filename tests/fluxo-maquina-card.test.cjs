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
 s.maquinas=['corte','corte','impressao','recorte','brindes','impressao'].map((uso,i)=>({id:'m'+i,nome:'Modelo '+i,uso,disponivel:false,setores:[]}));
 s.os=['A','B'].map(id=>({id,numero:'TESTE '+id,cliente:'Fictício',itens:[{id:'i',nome:'Peça',qtd:2}]}));
 return s;
}
const fazer=(s,c,u=pcp)=>aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:s.versao,osId:'A',itemId:'i',...c},perfil(s,u,agora+s.versao));
const caminho=(passos,detalhes,extra={})=>({tipo:'os.caminho',passos,detalhes,saida:'pronto',...extra});
const nivel=(passo,maquina)=>({passo,maquina});
const tinta=(cor='Verde',tipo='PU')=>({passo:'pintura',pintura:{cor,tipo}});
const liberar={tipo:'os.liberar',comercial:true,diretoria:true,dossie:true,medicao:true,tecnica:true};
const mover=(t,destino)=>({tipo:'mover',id:t.id,origem:t.setorId,destino});
const fila=(t,destino)=>({tipo:'distribuir',id:t.id,origem:t.setorId,destino,anterior:t.maquinaPlanejadaId||t.maquinaId||'',planejar:true,compatibilidade:true});
function vitrine(s){
 const data=visao(s,perfil(s,pcp,agora));
 const doc={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:doc,setInterval(){}};
 const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,String.raw`
  Object.assign(globalThis,{ui,rotuloProduzir,filaCompativel,detalhe:t=>{rota='tarefa';ramo='quadro';tid=t.id;return tarefa(t)},
   mostrar:(setor,sel='',status='',todas=false)=>{rota=todas?'carteira':'quadro';osId='A';marcado=sel;filtro=status;filaSetor=setor;
    return quadro(todas?ui.s.tarefas:ui.s.tarefas.filter(t=>t.osId==='A'),todas?null:ui.s.os[0])}});})();`),env);
 Object.assign(env.ui,data);return env;
}
for(const [passo,id] of [['router','m0'],['acrilico','m1'],['impressao','m2'],['recorte','m3'],['uv','m4']]){
 test('A etapa '+passo+' já entra na coluna escolhida sem iniciar operação ou liberar cadastros',()=>{
  const s=fazer(oficina(),caminho([passo],[nivel(passo,id)])),t=s.tarefas[0];
  A.equal(t.maquinaPlanejadaId,id);A.equal(t.maquinaId,undefined);A.equal(t.pessoaId,undefined);
  A.equal(t.estado,'prevista');A.deepEqual(t.passagens,[]);A.equal(s.tarefas[1].maquinaPlanejadaId,undefined);
  A.equal(s.maquinas.some(m=>m.disponivel),false);A.equal(s.qualificacoes.length,0);A.equal(s.acessos.length,0);
  const v=vitrine(s),html=v.mostrar(t.setorId);A.match(v.mostrar(''),/data-fx="fila-maquina"/);
  A.match(v.detalhe(v.ui.s.tarefas[0]),/data-fx="fila-maquina"/);
  A.ok(html.split('data-fila-id="'+id+'"')[1].split('</section>')[0].includes(t.id));
  A.equal(html.split('data-cartao="'+t.id+'"').length,2);
  A.equal(fazer(s,liberar).tarefas[0].estado,'espera');
 });
}
test('Fachada com duas tintas e três máquinas de corte preserva o componente de cada uma',()=>{
 const s=oficina(),modelo=visao(s,perfil(s,pcp,agora)).s.catalogoCaminhos.paralelos.find(x=>x.id==='fachada-led');
 const d=modelo.passos.map(()=>null);
 d[1]=tinta('Branco','Esmalte');d[2]=nivel('router','m1');d[4]=nivel('router','m0');d[6]=tinta('Azul','PU');d[8]=nivel('router','m1');
 const r=fazer(s,caminho(modelo.passos,d,{paralelo:modelo.id,tipoLetra:'Caixa'})),tt=r.tarefas;
 A.deepEqual(tt.filter(t=>t.maquinaPlanejadaId).map(t=>t.maquinaPlanejadaId),['m1','m0','m1']);
 A.equal(tt[1].tipoLetra,undefined);A.equal(tt[6].tipoLetra,'Caixa');
 A.equal(tt[6].pintura.cor,'Azul');A.equal(tt[1].pintura.cor,'Branco');
 const v=vitrine(r);A.match(v.rotuloProduzir(v.ui.s,tt[5]),/Caixa.*Azul/);A.doesNotMatch(v.rotuloProduzir(v.ui.s,tt[5]),/Branco/);
 A.equal(fazer(r,liberar).os[0].liberada,true);
});
test('O servidor recusa mistura de máquinas, conferência, ordem alterada e tinta pela metade',()=>{
 const s=oficina();
 for(const [k,d] of [['impressao',nivel('impressao','m3')],['recorte',nivel('recorte','m2')],['router',nivel('router','m4')],
  ['router',nivel('router','ausente')],['router',nivel('uv','m0')],['uv',tinta()],['pintura',tinta('', 'PU')],['pintura',tinta('Preto','')],
  ['pintura',tinta('x'.repeat(81))],['pintura',nivel('pintura','m0')],['kit',nivel('kit','m4')]]){
  A.throws(()=>fazer(s,caminho([k],[d])));
 }
 A.throws(()=>fazer(s,caminho(['router'],[null,nivel('router','m0')])));
 A.throws(()=>fazer(s,caminho(['router'],[nivel('router','m0')]),admin));
 A.equal(s.tarefas.length,0);A.equal(s.versao,0);
});
test('Pintura por etapa editável pelo PCP no plano, protegida após liberar ou trocar de O.S.',()=>{
 const s=fazer(oficina(),caminho(['corpo','pintura'],[null,tinta()],{tipoLetra:'Caixa'}));
 const c={tipo:'os.tinta',id:s.tarefas[1].id,pintura:tinta('Azul').pintura};
 A.throws(()=>fazer(s,c,admin));A.throws(()=>fazer(s,{...c,osId:'B'}));A.throws(()=>fazer(s,{...c,id:s.tarefas[0].id}));
 const r=fazer(s,c);A.equal(r.tarefas[1].pintura.cor,'Azul');A.throws(()=>fazer(fazer(r,liberar),c));
});
test('Trocar a fila planejada não duplica nem adianta a passagem e rejeita a versão antiga',()=>{
 const s=fazer(oficina(),caminho(['router'],[nivel('router','m0')]));
 const c={...fila(s.tarefas[0],'m1'),evento:crypto.randomUUID()};
 const r=fazer(s,c);A.deepEqual(fazer(r,c),r);A.throws(()=>fazer(r,{...c,evento:'outroEvento'}));
 A.equal(r.tarefas.length,2);A.equal(r.tarefas[0].maquinaPlanejadaId,'m1');A.equal(r.tarefas[0].passagens.length,0);
 A.throws(()=>fazer(r,fila(r.tarefas[1],'m0')));A.throws(()=>fazer(r,fila(r.tarefas[0],'m2')));
 const q=fazer(r,fila(r.tarefas[0],''));A.equal(q.tarefas[0].maquinaPlanejadaId,undefined);
});
test('Ao passar por Acabamento, um recorte volta à fila correta e não vira impressão',()=>{
 let s=fazer(oficina(),caminho(['recorte'],[nivel('recorte','m3')]));
 for(const destino of ['acabamento','impressao'])s=fazer(s,mover(s.tarefas[0],destino));
 const t=s.tarefas[0];A.equal(t.maquinaPlanejadaId,undefined);A.equal(t.usoRecurso,'recorte');
 A.throws(()=>fazer(s,fila(t,'m2')));A.equal(fazer(s,fila(t,'m3')).tarefas[0].maquinaPlanejadaId,'m3');
});
test('Ocultar o cartão nunca aponta a ação para outra ordem ou cartão invisível',()=>{
 let s=fazer(oficina(),caminho(['router']));s=fazer(s,caminho(['router'],undefined,{osId:'B'}));
 const v=vitrine(s),a=s.tarefas[0].id,b=s.tarefas[2].id;
 A.ok(!v.mostrar('router',b).includes(b));A.doesNotMatch(v.mostrar('router',b),/atribuir-fila/);
 A.doesNotMatch(v.mostrar('router',a,'espera',true),/atribuir-fila/);A.match(v.mostrar('router',b,'',true),/atribuir-fila/);
 A.doesNotMatch(v.mostrar('router','','',true),/atribuir-fila/);
});
test('A alocação operacional precisa de equipamento, operador e permissão mesmo na própria máquina',()=>{
 const s=fazer(oficina(),caminho(['impressao'],[nivel('impressao','m2')])),t=s.tarefas[0];
 const comando={...fila(t,'m2'),planejar:false,pessoaId:'000003'};
 A.throws(()=>fazer(s,comando));s.maquinas[2].disponivel=true;s.maquinas[2].setores=['impressao'];
 s.qualificacoes.push({pessoaId:'000003',recurso:'m2'});
 A.throws(()=>fazer(s,comando));A.throws(()=>fazer(s,{tipo:'atribuir',id:t.id,maquinaId:'m2',pessoaId:'000003',compatibilidade:true}));
 s.acessos.push({pessoaId:'000003',setorId:'impressao',executar:true});
 const r=fazer(s,comando);A.equal(r.tarefas[0].maquinaId,'m2');A.equal(r.tarefas[0].maquinaPlanejadaId,undefined);
 A.throws(()=>fazer(r,fila(r.tarefas[0],'m5')));
 r.maquinas[2].disponivel=false;
 const salvo=fazer(r,{tipo:'atribuir',id:t.id,soInstrucoes:true,instrucao:'Rever'});
 A.equal(salvo.tarefas[0].maquinaId,'m2');A.equal(salvo.tarefas[0].pessoaId,'000003');
});
test('A largura incompatível é recusada pela tela e pelo servidor, inclusive por arraste',()=>{
 const s=fazer(oficina(),caminho(['router'])),t=s.tarefas[0];t.largura=100;s.maquinas[0].largura=90;
 A.equal(vitrine(s).filaCompativel(t,s.maquinas[0]),false);A.throws(()=>fazer(s,fila(t,'m0')));
});

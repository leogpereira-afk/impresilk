'use strict';
// Identidades, prazos, produtos e origens fictícios.
const test=require('node:test');
const A=require('node:assert/strict');
const {perfil,tempos,aplicar,vazio,visao,recalcular}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {atenderFluxo,pessoasRH,ficha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const inicio=Date.parse('2026-12-10T12:00:00Z'),hora=3600000;
const gerente={id:'000001',nome:'Administração',papel:'admin'},pcp={id:'000002',nome:'Planejamento',papel:'pcp'};
function oficina(){
 const s=vazio('teste');s.pessoas=[gerente,pcp,{id:'000003',nome:'Impressão'},{id:'000004',nome:'Conferência'}].map(p=>({...p,ativo:true}));
 s.terminais=[{id:'estacao',setores:['impressao','acabamento'],ate:inicio+90*hora}];
 s.acessos=[{pessoaId:'000003',setorId:'impressao',executar:true},{pessoaId:'000004',setorId:'acabamento',conferir:true}];
 s.pedidos=[{origemId:'unico',id:'unico',empresa:'teste',cliente:'Exemplo',numero:'A',itens:[{id:'1',nome:'Cartaz',qtd:4}]}];
 s.os=[{...s.pedidos[0],id:'os',liberada:true}];
 const t={id:'a',itemId:'1',osId:'os',nome:'Imprimir',qtd:4,grupo:'',setorId:'impressao',pessoaId:'000003',passagens:[],estado:'prevista',dependencias:[]};
 s.tarefas=[t,{...t,id:'b',nome:'Inspecionar',setorId:'acabamento',conferencia:true,pessoaId:'000004',dependencias:['a'],passagens:[]}];
 recalcular(s,inicio);return s;
}
const ctx=(s,id,agora=inicio)=>typeof id==='string'?perfil(s,{id},agora,s.terminais[0]):perfil(s,id,agora);
function fazer(s,c,u=pcp,ms=0){return aplicar(s,{versaoFluxo:s.versao,evento:crypto.randomUUID(),...c},ctx(s,u,inicio+ms))}

function producao(){
 const s=oficina();s.piloto=true;s.setores=s.setores.filter(x=>['impressao','acabamento'].includes(x.id));
 s.maquinas=['m1','m2','m3','m4','m5'].map((id,i)=>({id,nome:'Máquina '+id,uso:i===4?'corte':i===3?'recorte':'impressao',disponivel:i!==2,setores:[i===4?'router':'impressao']}));
 s.qualificacoes=s.maquinas.map(m=>({pessoaId:'000003',recurso:m.id,ate:inicio+10*hora}));
 Object.assign(s.tarefas[0],{maquinaId:'m1',prioridade:true,instrucao:'Manter'});
 return s;
}
const mov={tipo:'mover',osId:'os',id:'a',origem:'impressao',destino:'acabamento'};
const fila={...mov,tipo:'distribuir',destino:'m2',anterior:'m1',pessoaId:'000003',compatibilidade:true};
test('A transferência entre máquinas preserva o cartão, o tempo de setor e a programação após reenvio',()=>{
 for(const u of [gerente,pcp]){
  const s=producao(),c={...fila,evento:crypto.randomUUID()},r=fazer(s,c,u,hora);
  A.deepEqual(fazer(r,{...c,versaoFluxo:0},u,hora),r);
  A.equal(r.tarefas.length,2);const t=r.tarefas[0];A.equal(t.maquinaId,'m2');A.equal(t.instrucao,'Manter');A.equal(t.prioridade,true);
  A.equal(t.passagens.length,1);A.equal(t.passagens[0].entrada,inicio);A.equal(r.tarefas[1].estado,'prevista');A.equal(r.historico.at(-1).para,'Máquina m2');
  const x=fazer(r,{...fila,anterior:'m2',destino:''},u,hora).tarefas[0];A.equal(x.maquinaId,'');A.equal(x.pessoaId,'');
 }
});
test('Fila bloqueada, operador sem vínculo, posto, máquina diferente e ficha atrasada não distribuem',()=>{
 const s=producao();for(const delta of [{destino:'m3'},{pessoaId:'000004'},{anterior:'m2'},{compatibilidade:false},{destino:'m1'},{versaoFluxo:4},{destino:'m4',recorte:true},{destino:'m5'}])A.throws(()=>fazer(s,{...fila,...delta}));
 A.throws(()=>fazer(s,fila,'000003'));s.acessos=[];A.throws(()=>fazer(s,fila));A.equal(s.versao,0);
});
test('Transferência preserva o intervalo anterior, impede avanço indevido e reinicia só o tempo do destino',()=>{
 const s=producao();s.tarefas[0].bloqueio='Material';recalcular(s,inicio+hora);
 const r=fazer(s,mov,pcp,4*hora),t=r.tarefas[0];A.equal(t.setorId,'acabamento');A.equal(t.revisaoSetor,1);A.equal(t.maquinaId,'');A.equal(t.pessoaId,'');
 A.deepEqual(t.passagens.map(p=>p.setorId),['impressao','acabamento']);A.equal(t.passagens[0].bloqueios[0].ate,inicio+4*hora);
 A.equal(tempos(t,inicio+5*hora).espera,hora);A.equal(t.estado,'espera');A.equal(r.tarefas[1].estado,'prevista');A.equal(r.tarefas[1].passagens.length,0);
 A.equal(r.historico.at(-1).origem,'impressao');A.equal(r.historico.at(-1).destino,'acabamento');
});
test('Corte recebe programação por máquina e permanece fora da execução do piloto',()=>{
 const r=fazer(producao(),{...mov,destino:'router'},gerente);
 const a=visao(r,ctx(r,gerente)).s;A.equal(a.destinosQuadro.length,17);A.equal(a.setores.length,2);A.match(a.tarefas[0].motivo,/acompanhamento/);
 const p=visao(r,ctx(r,'000003')).s;A.equal(p.tarefas.length,0);A.equal(p.destinosQuadro,undefined);A.equal(p.operadoresQuadro,undefined);
 const c={...fila,origem:'router',destino:'m5',anterior:''};
 A.throws(()=>fazer(r,{...c,destino:'m2'}));const m=fazer(r,c,gerente);A.equal(m.tarefas[0].maquinaId,'m5');A.equal(m.tarefas[0].estado,'espera');A.equal(m.tarefas[0].pessoaId,'');
});
test('Impressão distingue recorte e impressão. Somente o cartão de acabamento encaminhado e confirmado vai para a plotter',()=>{
 const s=producao();Object.assign(s.tarefas[1],{conferencia:false,pessoaId:''});
 const r=fazer(s,{...mov,id:'b',origem:'acabamento',destino:'impressao'});
 const c={...fila,id:'b',anterior:'',destino:'m4'};A.throws(()=>fazer(r,c));const t=fazer(r,{...c,recorte:true}).tarefas[1];A.equal(t.usoRecurso,'recorte');A.equal(t.estado,'prevista');A.equal(t.passagens.length,0);
});
test('Recusa setor inválido, ordem divergente, ação de posto, retrabalho ou etapa finalizada',()=>{
 for(const c of [{osId:'outra'},{destino:'inexistente'},{origem:'acabamento'},{destino:'impressao'}])A.throws(()=>fazer(producao(),{...mov,...c}));
 A.throws(()=>fazer(producao(),mov,'000003'));
 for(const props of [{estado:'concluida'},{estado:'cancelada'},{pendente:true},{retrabalho:{}},{visitaId:'v'},{grupo:'Instalação'}]){
  const s=producao();Object.assign(s.tarefas[0],props);A.throws(()=>fazer(s,mov));
 }
});
test('Patrimônio separa as quatro máquinas de corte e as duas plotters sem duplicar nem incluir o compressor',()=>{
 const {maquinasPiloto}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
 const ativos=['Ninacut','NovaCut AKCN-59 CCD-CS','Seccionadora Vertical ACM','M1530LCW 150W corte laser fibra','NovaCut Magic CCD 1325 MF 300 W','Router CNC Jaragua Solid 50192','Compressor'].map((nome,i)=>({id:'exemplo-'+i,nome,tipo:'maquina'}));
 const vinculos=ativos.map((m,i)=>({origem:m.id,setor:i<2?'IMP':'COR',situacao:'uso'}));
 A.deepEqual(maquinasPiloto(ativos,vinculos).map(m=>m.uso),['recorte','recorte','corte','corte','corte','corte']);
 A.equal(maquinasPiloto(ativos,vinculos.concat(vinculos)).length,0);
});

const {maquinasPiloto}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const brindes=['Metalique Laser Fiber','Baysoon BN-300 UV DTF'].map((nome,i)=>({id:'brinde-'+i,nome,tipo:'maquina'}));
const patrimonios=brindes.map(m=>({origem:m.id,setor:'DTF',situacao:'uso'}));

test('Brindes exige ativo e patrimônio únicos em uso no DTF para cada modelo',()=>{
 const cadastro=maquinasPiloto(brindes,patrimonios);
 A.deepEqual(cadastro,brindes.map(m=>({...m,uso:'brindes'})));
 for(const setor of ['COR','IMP'])A.deepEqual(maquinasPiloto(brindes,patrimonios.map(p=>({...p,setor}))),[]);
 for(const delta of [{situacao:'manutencao'},{origem:'outro'}])
  A.deepEqual(maquinasPiloto(brindes,patrimonios.map(p=>({...p,...delta}))),[]);
 A.deepEqual(maquinasPiloto([...brindes,brindes[0]],patrimonios),[cadastro[1]]);
 A.deepEqual(maquinasPiloto(brindes,[...patrimonios,patrimonios[1]]),[cadastro[0]]);
});

test('Somente a gestão vincula as máquinas de Brindes e só no respectivo setor',()=>{
 let s=producao();
 s.maquinas.push(...maquinasPiloto(brindes,patrimonios).map(m=>({...m,setores:[],disponivel:false})));
 for(const {id} of brindes){
  const c={tipo:'recurso',classe:'maquina',id,setores:['uv'],disponivel:true};
  for(const setores of [['impressao'],['router'],['uv','router']])A.throws(()=>fazer(s,{...c,setores},gerente),/Patrimônio/);
  for(const outro of ['m1','m5'])A.throws(()=>fazer(s,{...c,id:outro},gerente),/Patrimônio/);
  A.throws(()=>fazer(s,c,pcp),{status:403});
  s=fazer(s,c,gerente);
  A.deepEqual(s.recursos.find(m=>m.id===id).setores,['uv']);
 }
 A.equal(s.recursos.length,2);A.equal(s.setores.length,2);
});

test('As filas de DTF UV e Metalique Fibra preservam o cartão sem abrir execução ao posto',()=>{
 const s=producao();
 s.maquinas.push(...maquinasPiloto(brindes,patrimonios).map(m=>({...m,setores:['uv'],disponivel:true})));
 A.throws(()=>fazer(s,{...fila,destino:brindes[0].id}));
 const corte=fazer(s,{...mov,destino:'router'});
 A.throws(()=>fazer(corte,{...fila,origem:'router',anterior:'',destino:brindes[1].id}));
 const r=fazer(s,{...mov,destino:'uv'});
 const c={...fila,origem:'uv',anterior:'',destino:brindes[0].id};
 for(const delta of [{destino:'m1'},{destino:'m5'},{compatibilidade:false}])A.throws(()=>fazer(r,{...c,...delta}));
 A.throws(()=>fazer(r,c,'000003'),{status:403});
 const a=fazer(r,c,pcp,hora);
 const b=fazer(a,{...c,anterior:c.destino,destino:brindes[1].id},gerente,2*hora);
 for(const [i,estado] of [a,b].entries()){
  const t=estado.tarefas[0];
  A.equal(t.maquinaId,brindes[i].id);A.equal(t.pessoaId,'');A.equal(t.estado,'espera');
  A.equal(estado.tarefas.filter(x=>x.id===t.id).length,1);
  A.equal(estado.historico.at(-1).para,brindes[i].nome);
  A.equal(visao(estado,ctx(estado,'000003')).s.tarefas.length,0);
  A.throws(()=>fazer(estado,{tipo:'finalizar',id:t.id,osId:t.osId},'000003'),{status:403});
 }
 A.equal(b.tarefas[0].passagens.length,a.tarefas[0].passagens.length);
 A.equal(b.historico.at(-1).de,brindes[0].nome);
});

test('O posto enxerga apenas o nome dos setores de destino fora do piloto',()=>{
 const s=producao();
 s.tarefas[1].setorId='router';
 s.tarefas.push({...s.tarefas[1],id:'c',setorId:'uv',nome:'Personalizar internamente',instrucao:'Nota privada',maquinaId:'m5'});
 const v=visao(s,ctx(s,'000003')).s;
 A.deepEqual(v.tarefas.map(t=>t.id),['a']);
 A.deepEqual(v.tarefas[0].destino,['Corte','Brindes']);
 A.deepEqual(v.maquinas.map(m=>m.id),['m1']);
 A.doesNotMatch(JSON.stringify(v),/Inspecionar|Personalizar internamente|Nota privada|Máquina m5/);
 A.deepEqual(visao(s,ctx(s,gerente)).s.tarefas[0].destino,['Inspecionar','Personalizar internamente']);
});

test('Conclusão exige a O.S. correta e só libera a sucessora uma vez, mesmo com reenvio',()=>{
 const s=producao(),c={tipo:'finalizar',id:'a',osId:'os',evento:crypto.randomUUID(),versaoFluxo:s.versao};
 A.throws(()=>fazer(s,{...c,osId:'outra'},'000003'),{status:409});
 A.equal(s.tarefas[1].estado,'prevista');A.equal(s.historico.length,0);
 const r=fazer(s,c,'000003',hora);
 A.deepEqual(fazer(r,c,'000003',2*hora),r);
 A.throws(()=>fazer(r,{...c,evento:crypto.randomUUID(),versaoFluxo:r.versao},'000003'));
 A.equal(r.tarefas[0].estado,'concluida');A.equal(r.tarefas[0].por,'000003');
 A.equal(r.tarefas[1].estado,'fila');A.equal(r.tarefas[1].passagens.length,1);
 A.equal(r.tarefas[1].passagens[0].entrada,inicio+hora);A.equal(r.historico.length,1);
});

test('Quadro do posto oferece botão e arraste só para o destino e a permissão da etapa',()=>{
 const src=require('node:fs').readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
 require('node:vm').runInNewContext(src.replace(/\}\)\(\);\s*$/, `
  globalThis.quadro=(vista)=>{Object.assign(ui,vista);return quadroPosto(ui.s)};
  globalThis.soltar=(id,avanco)=>{
   arrastando=id;versaoArraste=ui.s.versao;
   return !!alvoArraste({target:{closest:()=>({dataset:{avanco}})}});
  };
 })();`),env);
 const s=producao(),vista=visao(s,ctx(s,'000003')),t=vista.s.tarefas[0];
 const html=env.quadro(vista);
 A.match(html,/draggable="true"/);A.match(html,/data-fx="finalizar" data-key="a"/);
 A.match(html,/data-avanco="Conferência · Acabamento"/);
 A.equal(env.soltar('a','Conferência · Acabamento'),true);
 A.equal(env.soltar('a','Finalizado'),false);
 t.refazer=1;
 A.match(env.quadro(vista),/data-avanco="Reinspeção"/);
 t.refazer=0;t.destino=[];
 A.match(env.quadro(vista),/data-avanco="Finalizado"/);
 for(const estado of ['espera','retrabalho','fila']){
  t.estado=estado;
  if(estado==='fila')vista.ctx.executar=[];
  A.doesNotMatch(env.quadro(vista),/draggable="true"|data-fx="finalizar"|data-avanco=/);
  A.equal(env.soltar('a','Finalizado'),false);
 }
});

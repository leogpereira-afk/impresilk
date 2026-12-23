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

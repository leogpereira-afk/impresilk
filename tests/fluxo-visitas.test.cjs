// Dados exclusivamente fictícios de teste. Os serviços representam dois sublotes da mesma linha.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {alterarVisitas,visitaFechada}=require('../supabase/functions/pcp-sync/visitas.mjs');
const ms=Date.parse('2026-12-09T11:00:00Z');
function ambiente(){
  const ctx={id:'gestor-teste',agora:ms,pcp:true};
  const s={os:[{id:'os',numero:'EXEMPLO',liberada:true,itens:[{id:'salas',qtd:10}]}],
    equipes:[{id:'eq1',nome:'Equipe teste 1',pessoas:['000001','000002']},{id:'eq2',nome:'Equipe teste 2',pessoas:['000003','000002']}],
    pessoas:['000001','000002','000003'].map(id=>({id,nome:'Participante de teste',ativo:true,habilitado:true})),
    veiculos:['car1','car2'].map(id=>({id,nome:'Carro fictício',disponivel:true,lugares:2})),
    visitas:[],evidencias:[],tarefas:[{id:'primeiro',qtd:6,lote:'01 a 06'},{id:'segundo',qtd:4,lote:'07 a 10'}]
      .map(t=>({...t,estado:'prevista',osId:'os',itemId:'salas',grupo:'Instalação',nome:'Placas',dependencias:[]}))};
  const plano={nome:'Atendimento',osId:'os',equipeId:'eq1',pessoas:['000001','000002'],motoristaId:'000001',veiculoId:'car1',
    local:'Local de teste',inicio:'08:00',fim:'12:00',data:'2026-12-09',acesso:'Portaria',ferramentas:'Kit',volumes:'01',tarefas:['primeiro']};
  const provas=Object.fromEntries(['antes','durante','depois','relato','aceite'].map(tipo=>[tipo,'prova-'+tipo]));
  s.evidencias=Object.entries(provas).map(([tipo,id])=>({id,osId:'os',tipo}));
  const estado=(tipo,v,extra={})=>alterarVisitas(s,{tipo:'visita.'+tipo,...(v?{id:v.id,revisao:v.revisao}:{}),...extra},ctx,(_,t)=>t.ok===true);
  const programar=(campos={},v=null)=>estado('programar',v,{visita:{...plano,...campos}});
  const sair=(v,campos={})=>estado('saida',v,{cliente:true,seguranca:true,carga:true,presenca:true,...campos});
  const concluir=t=>{t.estado='concluida';t.por='executor-teste';};
  return {s,ctx,plano,provas,estado,programar,sair,concluir};
}
test('A programação não executa nem aceita. Seis e quatro preservam o saldo.',()=>{
  const {s,programar,sair,estado,provas,concluir}=ambiente();
  const v=programar();
  const r=programar({tarefas:['segundo'],data:'2026-12-10'});
  assert.equal(v.liberada,false);assert.notEqual(v.id,r.id);
  s.tarefas[0].ok=true;sair(v);assert.equal(s.tarefas[0].estado,'prevista');
  assert.throws(()=>estado('aceite',v,{provas}));
  concluir(s.tarefas[0]);estado('conferir',v,{provas,verificada:true});
  assert.equal(visitaFechada(v),false);
  estado('aceite',v,{provas});assert.equal(visitaFechada(v),false);
  estado('retorno',v,{devolucao:true});
  assert.equal(visitaFechada(v),true);
  assert.equal(v.conferencia.itens[0].qtd,6);
  assert.equal(s.tarefas[1].qtd,4);assert.equal(r.liberada,false);
  assert.equal(s.os[0].finalizadaEm,undefined);
  assert.throws(()=>estado('retorno',v,{devolucao:true}));
  assert.throws(()=>programar({},v));
});
test('Apenas gestão identificada atua. Dados externos não liberam saída.',()=>{
  const {ctx,s,programar}=ambiente();
  ctx.posto=true;assert.throws(()=>programar());ctx.posto=false;
  ctx.pcp=false;assert.throws(()=>programar());ctx.gestao=true;
  const v=programar({id:'forcado',liberada:true,saida:{em:1},provas:{},revisao:100});
  assert.notEqual(v.id,'forcado');assert.equal(v.revisao,1);assert.equal(v.liberada,false);assert.equal(v.saida,undefined);
  assert.equal(s.tarefas[0].visitaId,v.id);
});
for(const [nome,alteracao] of [
  ['prancha pendente',a=>a.s.tarefas[0].ok=false],
  ['roteiro sem liberação',a=>a.s.os[0].liberada=false],
  ['O.S. com vínculo incerto',a=>a.s.os[0].bloqueada=true],
  ['material sem reserva',a=>a.s.tarefas[0].materialId='faltou'],
  ['falta autorização técnica',a=>a.confirmacao.seguranca=false],
  ['cliente não confirmado',a=>a.confirmacao.cliente=false],
  ['pendência no cartão',a=>a.s.tarefas[0].bloqueio='Falta de acesso'],
  ['pré-requisito pendente',a=>a.s.tarefas[0].dependencias=['segundo']],
  ['pré-requisito ausente',a=>a.s.tarefas[0].dependencias=['outro']],
  ['pessoa deixou a empresa',a=>a.s.pessoas[0].ativo=false],
  ['pessoa duplicada',a=>a.s.pessoas.push({...a.s.pessoas[0]})],
  ['sem capacidade',a=>a.s.veiculos[0].lugares=1],
  ['manutenção',a=>a.s.veiculos[0].disponivel=false],
  ['dia anterior em Brasília',a=>a.ctx.agora=Date.parse('2026-12-09T01:00:00Z')]
])test('Revalida na saída • '+nome,()=>{
  const a=ambiente(),v=a.programar();a.confirmacao={};a.s.tarefas[0].ok=true;
  alteracao(a);const antes=structuredClone(a.s);
  assert.throws(()=>a.sair(v,a.confirmacao));assert.deepEqual(a.s,antes);
});
test('Evita colisões de agenda por pessoa, veículo e deslocamento',()=>{
  const {programar}=ambiente();programar();
  const b={equipeId:'eq2',tarefas:['segundo'],veiculoId:'car2',pessoas:['000002'],motoristaId:'000002'};
  assert.throws(()=>programar(b),/pessoa/);
  b.pessoas=['000003'];b.motoristaId='000003';b.veiculoId='car1';
  assert.throws(()=>programar(b),/veículo/);
  b.inicio='12:00';b.fim='14:00';b.deslocamento=30;
  assert.throws(()=>programar(b),/Conflito/);
  programar({...b,inicio:'12:30'});
});
test('Reprogramação conserva ID e histórico, revoga destino apenas após retirar selo',()=>{
  const {s,estado,programar}=ambiente();const v=programar();s.tarefas[0].ok=true;
  const n=programar({inicio:'09:30'},v);assert.equal(n.id,v.id);assert.equal(n.historico[0].inicio,'08:00');
  assert.throws(()=>estado('cancelar',v),/mudou/);
  assert.throws(()=>programar({equipeId:'eq2',pessoas:['000003'],motoristaId:'000003'},n),/Revogue/);
  assert.throws(()=>estado('cancelar',n),/Revogue/);
  s.tarefas[0].ok=false;estado('cancelar',n);assert.equal(s.tarefas[0].visitaId,'');
});
test('Relato e imagens precisam pertencer à visita e conferente é independente',()=>{
  const {s,ctx,programar,sair,estado,provas,concluir}=ambiente();const v=programar();s.tarefas[0].ok=true;sair(v);
  concluir(s.tarefas[0]);
  const conferir=()=>estado('conferir',v,{provas,verificada:true});
  s.evidencias[1].visitaId='outra';assert.throws(conferir,/fora do escopo/);
  s.evidencias[1].visitaId=v.id;ctx.id='executor-teste';assert.throws(conferir,/outra pessoa/);
  ctx.id='conferente';conferir();assert.equal(v.provas.durante,provas.durante);
  assert.equal(v.provas.aceite,undefined);
});
test('Saldo impedido volta à programação sem desfazer as seis conferidas',()=>{
  const {s,programar,sair,estado,provas,concluir}=ambiente();
  const v=programar({tarefas:['primeiro','segundo']});
  for(const t of s.tarefas)t.ok=true;sair(v);
  concluir(s.tarefas[0]);estado('impedimento',v,{tarefaId:'segundo',motivo:'Acesso'});
  assert.deepEqual(v.tarefas,['primeiro']);assert.equal(v.impedidas[0].qtd,4);
  estado('conferir',v,{provas,verificada:true});estado('aceite',v,{provas});
  assert.throws(()=>estado('retorno',v,{devolucao:true}),/Revogue/);
  s.tarefas[1].ok=false;estado('retorno',v,{devolucao:true});
  const prox=programar({tarefas:['segundo'],data:'2026-12-10'});
  assert.equal(s.tarefas[1].visitaId,prox.id);assert.equal(v.conferencia.itens.length,1);
});
test('Não excede o total, aceita instalação interna apenas sinalizada',()=>{
  const {s,programar}=ambiente();
  s.tarefas[1].qtd=5;
  assert.throws(()=>programar({tarefas:['primeiro','segundo']}),/saldo/);
  assert.throws(()=>programar({veiculoId:''}));
  const v=programar({interna:true});assert.equal(v.veiculoId,'');assert.equal(v.motoristaId,'');
});

'use strict';
// Sem rede ou dados operacionais. A simulação não grava visitas, tarefas nem aceites.
const test=require('node:test'),A=require('node:assert/strict');
const {resumoSaidas208,comandoSaidas208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const ctx208={pcp:true,id:'pcp-ficticio',agora:1800000000000};
function oficina208(destino='instalacao'){
 const s={empresa:'teste',piloto:true,
  os:[{id:'a',numero:'A',empresa:'teste',itens:[{id:'1',nome:'Placa',qtd:12}],caminhos:[{itemId:'1',saida:destino}]}],
  tarefas:[{id:'t',osId:'a',itemId:'1',nome:'Estrutura',componente:'Perfil',estado:'prevista'}],visitas:[],
  pessoas:['001','002','003'].map(id=>({id,nome:'Pessoa '+id,ativo:true})),
  equipes:['e1','e2'].map(id=>({id,nome:id,pessoas:['001','002','003']})),
  veiculos:['v1','v2'].map(id=>({id,nome:id,disponivel:true,lugares:2})),
  ferramentas:['f1','f2'].map(id=>({id,nome:'Kit '+id,disponivel:true}))};
 const agenda={data:'2027-01-05',inicio:'09:00',fim:'11:00',qtd:4,local:'Exemplo',itemId:'1',
  ...(destino==='retirada'?{}:{equipeId:'e1',veiculoId:'v1',pessoas:['001'],liderId:'001',motoristaId:'001',ferramentaIds:['f1'],deslocamento:20})};
 const obter=()=>s.saidas208?.[0];
 const fazer=(op,extras={},p=ctx208)=>{
  const v=obter();
  comandoSaidas208(s,{tipo:'saida.'+op,osId:'a',...(op==='planejar'?agenda:{id:v.id,revisao:v.revisao}),...extras},p);
  return obter();
 };
 const expedir=()=>fazer('expedir',{separados:obter().kit});
 const saldo=()=>resumoSaidas208(s).linhas[0];
 return {s,fazer,expedir,saldo,obter};
}
test('Saídas · reserva sem separação não libera o plano e outro item não bloqueia',()=>{
 const {s,saldo,fazer,expedir}=oficina208();
 const linha={osId:'a',itemId:'1',necessaria:2000,separada:1000};
 s.compras208=[{material:'Base',unidade:'un',linhas:[linha,{...linha,itemId:'outro'}]}];
 A.equal(saldo().materiaisPendentes,1);fazer('planejar');A.throws(expedir,/materiais/);
 linha.separada=2000;A.equal(saldo().materiaisPendentes,0);
 A.ok(expedir().partida);A.equal(s.visitas.length,0);
});
const outro208={equipeId:'e2',veiculoId:'v2',pessoas:['002'],motoristaId:'002',liderId:'002',ferramentaIds:['f2']};
test('Saídas · apenas o PCP simula, com quantidade, vínculo, cargo na equipe e janela válidos',()=>{
 const {s,fazer}=oficina208(),antes=structuredClone(s);
 for(const p of [{...ctx208,posto:true},{...ctx208,pcp:false,gestao:true}])A.throws(()=>fazer('planejar',{},p),{status:403});
 for(const d of [{osId:'b'},{itemId:'2'},{qtd:0},{qtd:2.4},{qtd:13},{data:'2027-02-29'},{inicio:'13:00'},{fim:'24:00'},{deslocamento:-1},
  {equipeId:'x'},{veiculoId:'x'},{liderId:'002'},{motoristaId:'002'},{pessoas:['001','001']},{pessoas:['001','002','003']},{ferramentaIds:[]},{ferramentaIds:['f1','f1']}]){
  A.throws(()=>fazer('planejar',d));
 }
 A.deepEqual(s,antes);
});
test('Saídas · sobreposição de equipe, participante, carro, kit e margem de retorno em todas as O.S.',()=>{
 const {s,fazer}=oficina208();
 s.os.push({...s.os[0],id:'b'});fazer('planejar');
 for(const d of [{equipeId:'e1'},{veiculoId:'v1'},{pessoas:['002','001']},{ferramentaIds:['f1']}]){
  A.throws(()=>fazer('planejar',{...outro208,...d,osId:'b'}),/Conflito/);
 }
 A.throws(()=>fazer('planejar',{inicio:'11:39',fim:'13:00'}),/Conflito/);
 fazer('planejar',{inicio:'11:40',fim:'13:00'});fazer('planejar',outro208);
 A.equal(s.saidas208.length,3);
});
test('Saídas · cadastros de visitas já comprometem o recurso e o saldo sem duplicar tarefa',()=>{
 const {s,fazer,saldo}=oficina208();
 Object.assign(s.tarefas[0],{grupo:'Instalação',qtd:7});
 s.visitas=[{id:'original',osId:'a',tarefas:['t'],data:'2027-01-05',inicio:'08:00',fim:'12:00',equipeId:'e1',veiculoId:'v1',pessoas:['001'],ferramentas:'Kit f1'}];
 A.equal(saldo().livre,5);
 A.throws(()=>fazer('planejar',{...outro208,qtd:6}));
 for(const d of [{equipeId:'e1'},{veiculoId:'v1'},{pessoas:['002','001']},{ferramentaIds:['f1']}]){
  A.throws(()=>fazer('planejar',{...outro208,...d}),/Conflito/);
 }
 fazer('planejar',{...outro208,qtd:5});A.equal(saldo().livre,0);
});
test('Saídas · separar, revisar a disponibilidade, preservar o histórico e cancelar sem baixa',()=>{
 const {s,fazer,obter,expedir,saldo}=oficina208();
 const v=fazer('planejar',{partida:{},aceite:{},id:'fraude'});
 A.ok(!v.partida&&!v.aceite&&v.id!=='fraude'&&v.simulacao);
 A.ok(v.kit.includes('Componente · Perfil'));
 fazer('kit',{separados:v.kit.slice(0,1)});
 A.throws(()=>fazer('expedir',{separados:obter().separados}));
 A.throws(()=>fazer('kit',{separados:['Outro item']}));
 A.throws(()=>fazer('cancelar',{revisao:1}),{status:409});
 s.veiculos[0].manutencao=true;A.throws(expedir);
 s.veiculos[0].manutencao=false;s.pessoas[0].ativo=false;A.throws(expedir);
 fazer('cancelar');A.equal(saldo().livre,12);A.throws(expedir);
});
test('Saídas · retorno independe da aprovação e da aceitação, assistência não soma produção',()=>{
 const {s,fazer,expedir,saldo}=oficina208(),original=structuredClone(s);
 const v=fazer('planejar',{qtd:10});expedir();
 A.throws(()=>fazer('cancelar'));A.throws(()=>fazer('atender',{qtd:7}));
 fazer('atender',{qtd:7,motivo:'Acesso'});A.equal(saldo().livre,2);
 fazer('voltar',{devolucao:true});A.equal(saldo().livre,5);
 A.throws(()=>fazer('aceite',{cliente:true}));A.throws(()=>fazer('conferir',{qtd:6,qualidade:true}));
 fazer('conferir',{qtd:6,qualidade:true,motivo:'Reaplicar uma peça'});A.equal(saldo().livre,6);
 A.equal(saldo().aceito,0);fazer('aceite',{cliente:true});A.equal(saldo().aceito,6);
 A.throws(()=>fazer('aceite',{cliente:true}));
 fazer('planejar',{data:'2027-01-06',assistencia:v.id,qtd:1});
 A.throws(()=>fazer('planejar',{data:'2027-01-07',assistencia:v.id,qtd:1}));
 A.equal(saldo().livre,6);A.equal(saldo().conferido,6);
 const {saidas208,...resto}=s;A.deepEqual(resto,original);
});
test('Saídas · entrega com retorno posterior à conferência mantém o veículo reservado',()=>{
 const {fazer,expedir}=oficina208('entrega');fazer('planejar');expedir();
 fazer('atender',{qtd:4});fazer('conferir',{qtd:4,qualidade:true});fazer('aceite',{cliente:true});
 A.throws(()=>fazer('planejar',{data:'2027-01-06'}),/Conflito/);
 fazer('voltar',{devolucao:true});fazer('planejar',{data:'2027-01-06'});
});
test('Saídas · retirada não movimenta veículo e recursos hipotéticos não alteram o cadastro',()=>{
 const a=oficina208('retirada');a.fazer('planejar');a.expedir();a.fazer('atender',{qtd:4});
 A.throws(()=>a.fazer('voltar',{devolucao:true}));
 const {s,fazer,obter}=oficina208();s.equipes=[];s.veiculos=[];s.ferramentas=[];
 const cat=resumoSaidas208(s);
 fazer('planejar',{equipeId:cat.equipes[0].id,veiculoId:cat.veiculos[0].id,ferramentaIds:[cat.ferramentas[0].id]});
 A.match(obter().escala.equipe,/simulação/);A.deepEqual(s.equipes,[]);A.deepEqual(s.veiculos,[]);
});

test('Saídas · saldo impedido fica preso à viagem original até a devolução',()=>{
 const {s,fazer,saldo}=oficina208();
 Object.assign(s.tarefas[0],{grupo:'Instalação',qtd:8});
 s.visitas=[{id:'anterior',osId:'a',tarefas:[],impedidas:[{id:'t'}],data:'2027-01-04',inicio:'08:00',fim:'12:00'}];
 A.equal(saldo().livre,4);
 s.visitas[0].retorno={em:ctx208.agora};A.equal(saldo().livre,12);
 s.visitas[0].tarefas=['desconhecida'];A.equal(saldo().livre,0);
 A.throws(()=>fazer('planejar'),{status:409});
});
test('Saídas · mudança de composição não sobrescreve o plano nem simula expedição',()=>{
 const {s,fazer,expedir,obter}=oficina208();
 fazer('planejar');s.equipes[0].nome='Novo nome';
 A.throws(expedir,{status:409});A.equal(obter().escala.equipe,'e1');A.equal(obter().partida,undefined);
});

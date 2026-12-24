'use strict';
// Dados 100% fictícios, sem rede ou gravação em nenhum sistema.
const test=require('node:test'),assert=require('node:assert/strict');
const {resumoSaidas208,comandoSaidas208,aplicar,vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {vinculoInstalacao210,frotaPrevista210}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {CONFERENCIA_ENTREGA}=require('../supabase/functions/_shared/pcp-conferencia-entrega.mjs');
const pcp={pcp:true,id:'planejamento',agora:Date.parse('2026-10-21T08:00:00-03:00')};
const grupo=(equipeId,id,cota)=>({equipeId,liderId:id,cota,membros:[{pessoaId:id,papel:'lider',cota:10000}]});
const registro=(p)=>({id:'evento-A',dia:'2026-10-21',itens:[{chave:'uid:i',identidade:CONFERENCIA_ENTREGA.catalogo(p)[0].identidade,qtde:3}],
 alocacao:{grupos:[grupo('a','000001',6000),grupo('b','000002',4000)]}});
function exemplo(){
 const o={id:'op',origemId:'ref',numero:'Exemplo',cliente:'Cliente fictício',itens:[{id:'i',qtd:5,nome:'Peça de ensaio'}],caminhos:[{itemId:'i',saida:'instalacao'}]};
 const row={id:'ref',numero:'Exemplo',cliente:o.cliente,itens:[{uid:'i',descricao:'Peça de ensaio',qtde:5}]};
 row.conferenciasEntrega=[registro(row)];
 const pessoas=['000001','000002','000003'].map(id=>({id,nome:'Pessoa '+id,ativo:true}));
 const s={...vazio('teste'),piloto:true,os:[o],pessoas,
  equipesPlano208:[{id:'a',nome:'Um',pessoas:['000001','000003']},{id:'b',nome:'Dois',pessoas:['000002','000003']},{id:'c',nome:'Três',pessoas:['000003']}],
  frotaPlano210:[{id:'x',nome:'Veículo X',lugares:3},{id:'y',nome:'Veículo Y',lugares:4}],
  ferramentas:['kit1','kit2'].map(id=>({id,nome:id}))};
 const plano={tipo:'saida.planejar',osId:o.id,itemId:'i',qtd:3,local:'Destino fictício',inicio:'08:00',fim:'09:00',data:'2026-10-21',deslocamento:15,
   equipeId:'a',apoioId:'b',veiculoId:'x',pessoas:['000001','000002'],liderId:'000001',motoristaId:'000002',ferramentaIds:['kit1']};
 const planejar=(d={},quem=pcp)=>comandoSaidas208(s,{...plano,...d},quem);
 const ver=()=>vinculoInstalacao210(s,o,row,pcp.agora);
 return {o,row,s,planejar,ver,plano,entrega:row.conferenciasEntrega[0]};
}
const T=(k,fn)=>test('Instalação 210 · '+k,fn);
T('o mesmo item reservado por duas equipes conta uma única vez',()=>{
 const {planejar,s}=exemplo();planejar();
 assert.equal(resumoSaidas208(s).linhas[0].livre,2);
 assert.equal(s.saidas208[0].escala.apoio,'Dois');
 assert.deepEqual(s.saidas208[0].escala.pessoas.map(p=>p.equipeId),['a','b']);
 assert.deepEqual(s.visitas,[]);
});
T('membro compartilhado fica na principal e ocupa apenas um lugar',()=>{
 const {planejar,s}=exemplo();
 planejar({pessoas:['000001','000002','000003']});
 assert.equal(s.saidas208[0].escala.pessoas[2].equipeId,'a');
});
for(const [nome,d] of [
 ['apoio duplicado',{apoioId:'a'}],['apoio ausente do cadastro',{apoioId:'d'}],
 ['líder fora da principal',{liderId:'000002'}],['apoio sem participante exclusivo',{pessoas:['000001','000003'],motoristaId:'000001'}],
 ['membro duplicado',{pessoas:['000001','000002','000002']}],
 ['pessoa de outra equipe',{apoioId:'c'}],['sem veículo',{veiculoId:''}],
 ['motorista sem presença',{motoristaId:'000003'}],['vínculo falso',{equipeId:'nova'}],
 ['acionamento sem equipamento',{ferramentaIds:[]}],['tentativa de registrar quantidade fora do saldo',{qtd:6}],
])T('recusa '+nome,()=>{const {s,planejar}=exemplo();assert.throws(()=>planejar(d));assert.ok(!s.saidas208)});
T('o apoio reservado impede outra visita mesmo com ocupantes diferentes',()=>{
 const {planejar}=exemplo();planejar();
 const d={qtd:1,equipeId:'b',apoioId:'',pessoas:['000003'],liderId:'000003',motoristaId:'000003',veiculoId:'y',ferramentaIds:['kit2']};
 assert.throws(()=>planejar({...d,inicio:'09:29',fim:'10:00'}),/Conflito de equipe/);
 planejar({...d,inicio:'09:30',fim:'10:00'});
});
T('cancelar o plano devolve o saldo e libera o apoio',()=>{
 const {planejar,s}=exemplo();planejar();
 comandoSaidas208(s,{tipo:'saida.cancelar',id:s.saidas208[0].id,osId:'op',revisao:1},pcp);
 assert.equal(resumoSaidas208(s).linhas[0].livre,5);planejar();
});
T('composição prevista preservada se a equipe mudar',()=>{
 const {planejar,s}=exemplo();planejar();
 s.equipesPlano208[1].nome='Alterado';const v=s.saidas208[0];
 assert.throws(()=>comandoSaidas208(s,{tipo:'saida.expedir',id:v.id,revisao:1,separados:v.kit,osId:'op'},pcp),/composição/);
 assert.equal(v.escala.apoio,'Dois');
});
T('duplo toque com o mesmo evento não reserva dois saldos',()=>{
 const {s,plano}=exemplo();const cmd={...plano,evento:crypto.randomUUID(),versaoFluxo:s.versao};
 const t=aplicar(s,cmd,pcp);
 assert.equal(aplicar(t,cmd,pcp).saidas208.length,1);
});
T('sem carro válido o piloto não inventa uma placa',()=>{
 const {s,planejar}=exemplo();s.frotaPlano210=[];assert.deepEqual(resumoSaidas208(s).veiculos,[]);
 assert.throws(()=>planejar({veiculoId:'cenario-Veículo-1'}));
});
T('veículos só com ID único, lotação e status válidos, sem placa ou preço',()=>{
 const a={id:'x1',nome:'Veículo fictício',tipo:'veiculo',status:'Ativo',lugares:'3',placa:'restrita',valor:'privado'};
 const ativos=[a,{...a,id:'x2',status:'vendido'},{...a,id:'x3',lugares:''},{...a,id:'x4'},{...a,id:'x4'},{...a,id:'x5'},{...a,id:'x6',manutencao:true}];
 assert.deepEqual(frotaPrevista210(ativos,[{origem:'x5',situacao:'manutencao'}]),[{id:'x1',nome:'Veículo fictício',lugares:3,previsto:true}]);
});
T('uma entrega conferida com duas equipes conserva quantidade e nomes sem trazer cotas',()=>{
 const {s,planejar,ver,row}=exemplo();planejar();const copia=structuredClone({s,row});
 const r=ver();assert.equal(r.entregas.length,1);
 assert.equal(r.entregas[0].grupos.length,2);assert.equal(r.entregas[0].itens[0].qtd,3);
 assert.equal(r.entregas[0].comparacao,'Participação igual ao previsto');
 assert.doesNotMatch(JSON.stringify(r),/cota|percentual|comissao|valorTotal|liderId|pessoaId/);
 assert.deepEqual({s,row},copia);
});
T('o conferido por item vale mesmo com substituição de instalador',()=>{
 const {planejar,ver,entrega}=exemplo();planejar();
 entrega.alocacao.grupos[0]=grupo('a','000003',6000);
 const r=ver().entregas[0];
 assert.equal(r.comparacao,'Participação diferente do previsto');
 assert.deepEqual(r.grupos[0].membros,['Pessoa 000003']);
});
T('equipe histórica sem cadastro preserva o registro e não inventa substitutos',()=>{
 const {s,ver}=exemplo();s.equipesPlano208=[];s.pessoas=[];
 assert.deepEqual(ver().entregas[0].grupos[0],{equipe:'Equipe histórica',membros:['Participante histórico']});
});
T('duas parciais independentes respeitam o total do item',()=>{
 const {row,entrega,ver}=exemplo();const e=structuredClone(entrega);e.id='evento-B';e.itens[0].qtde=2;
 row.conferenciasEntrega.push(e);
 assert.equal(ver().entregas.reduce((q,x)=>q+x.itens[0].qtd,0),5);
});
for(const [nome,editar] of [
 ['programação sem conferência',x=>x.row.conferenciasEntrega=[]],
 ['baixa ERP sem prova de entrega',x=>{x.row.baixaAutoERP={em:'teste'};x.row.conferenciasEntrega=[]}],
 ['ordem de outra origem',x=>x.row.id='outra'],['cliente divergente',x=>x.row.cliente='outro'],
 ['vínculo de item desconhecido',x=>x.row.itens[0].uid='mudou'],['quantidade alterada',x=>x.row.itens[0].qtde=4],
 ['entrega repetida',x=>x.row.conferenciasEntrega.push(x.entrega)],
 ['item repetido',x=>x.entrega.itens.push(x.entrega.itens[0])],['quantidade excessiva',x=>x.entrega.itens[0].qtde=7],
 ['saldo estourado em outra entrega',x=>x.row.conferenciasEntrega.push({...x.entrega,id:'evento-B'})],
 ['participante repetido no rateio',x=>x.entrega.alocacao.grupos[1]=grupo('b','000001',4000)],
 ['cotas incompletas',x=>x.entrega.alocacao.grupos[0].cota=2000],['sem divisão',x=>x.entrega.alocacao=null],
 ['identidade do produto mudou',x=>x.row.itens[0].descricao='Outro'],
 ['data futura',x=>x.entrega.dia='2027-01-01'],['revisão de vínculo pendente',x=>x.entrega.alocacao.conferirRH=true],
 ['ordem cancelada',x=>x.row.statusERP='CANCELADA']
])T('não projeta '+nome,()=>{const x=exemplo();x.planejar();editar(x);assert.deepEqual(x.ver().entregas,[])});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {elencoFrota211,marcas211}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {visao,vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {rankingEquipeSeguro}=require('../supabase/functions/_shared/pcp-ranking-publico.mjs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const helper=src.slice(src.indexOf('const vistas211='),src.indexOf('// fim das projeções 211'));
const h=x=>String(x).replaceAll('<','&lt;');
const {periodo,marca,ranking,agenda,conflitos,simular211}=new Function('h','dataCurta','tag','avisoVazio',helper+';return vistas211;')(h,h,h,h);
const T=(msg,f)=>test('Instalação 211 · '+msg,f);
const car={tipo:'veiculo',id:'z',nome:'Teste',status:'Ativo',lugares:'4',placa:'DEMO',modelo:'Ensaio',privado:'ignorar'};
const escala={data:'2026-10-01',inicio:'08:00',fim:'10:00',deslocamento:15,veiculoId:'z'};
const base=()=>({elencoPCP211:elencoFrota211([car],[]),resumoSaidas208:{veiculos:[car]},saidas208:[escala],visitas:[]});
const p={de:'2026-10-01',ate:'2026-10-22'};
T('mês parcial usa apenas os dias decorridos',()=>assert.deepEqual(periodo('2026-10',p.ate),p));
T('mês encerrado inclui dia bissexto',()=>assert.equal(periodo('2024-02',p.ate).ate,'2024-02-29'));
for(const m of ['2026-11','2026-00','2026-13','agora'])T('recusa o mês '+m,()=>assert.equal(periodo(m,p.ate),null));
const entrada={periodo:p,registros:['A','B'].map(id=>({id,confirmado:true,equipeId:id,equipeNome:id,valor:100,membros:[{nome:'Pessoa',chave:id,percentual:100}]}))};
const ranks=()=>rankingEquipeSeguro(entrada,[],null,true);
T('motor oficial mantém ambas as equipes em primeiro lugar',()=>assert.equal((ranking(ranks(),p).match(/1º/g)||[]).length,2));
T('conserva aviso do servidor e revisão do fechamento',()=>assert.match(ranking({...ranks(),avisoDecisoes:'Aviso visível',fechado:true,revisao:3},p),/revisão 3.*Aviso visível/s));
T('período errado é rejeitado',()=>assert.throws(()=>ranking(ranks(),{...p,ate:'2026-10-31'})));
T('ordenação por produção é rejeitada',()=>assert.throws(()=>ranking(rankingEquipeSeguro(entrada),p)));
T('logo por ID usa marca ativa e descarta campos privados',()=>assert.deepEqual(marcas211([{id:'b'}],[{id:'a',ativo:true,animal:'leao'},{id:'b',ativo:true,animal:'lobo',saldo:500}]),[{id:'b',animal:'lobo',logo:''}]));
T('logo externa fica fora do servidor e da tela',()=>assert.equal(marca({logo:'https://invalid/logo',animal:'../x'}),''));
T('imagem do animal vem do PCP',()=>assert.match(marca({animal:'lobo-guara'}),/equipe-lobo-guara.webp/));
T('logo de cadastro tem prioridade',()=>assert.match(marca({animal:'leao',logo:'data:image/webp;base64,AAAA'}),/data:image/));
T('elenco coincide com os veículos identificados',()=>{
 const {frota,prevista}=elencoFrota211([car,{tipo:'maquina',id:'m',nome:'Maquina'}],[]);
 assert.equal(frota.length,1);assert.equal(frota[0].placa,'DEMO');assert.ok(!('privado' in frota[0]));assert.equal(prevista.length,1);
});
T('lotação antiga só quando ausente a atual',()=>assert.equal(elencoFrota211([{...car,lugares:null,lugaresAntigos:3}],[]).prevista[0].lugares,3));
for(const d of [{lugares:null},{lugares:'0',lugaresAntigos:3},{lugares:true},{status:'baixado'},{manutencao:true},{disponivel:false}]){
 T('veículo visível sem liberar '+JSON.stringify(d),()=>{
 const ret=elencoFrota211([{...car,...d}],[]);assert.ok(ret.frota[0].motivo);assert.equal(ret.prevista.length,0);
 });
}
T('dupla chave conserva um alerta sem liberar',()=>{const r=elencoFrota211([car,car],[]);assert.equal(r.frota.length,1);assert.ok(r.frota[0].motivo);assert.equal(r.prevista.length,0)});
T('posto não recebe elenco',()=>{
 const s={...vazio('demo'),piloto:true,elencoPCP211:{frota:[car]}};
 assert.equal(visao(s,{posto:true,id:'1',escopo:[],tarefas:[],agora:Date.now()}).s.elencoPCP211,undefined);
});
T('frota considera ida do dia anterior',()=>{const s=base();s.saidas208=[{...escala,inicio:'00:05'}];assert.equal(agenda(s,'2026-09-30')[0].viagens.length,1)});
T('planos cancelados não ocupam veículos',()=>{const s=base();s.saidas208=[{...escala,cancelada:true}];assert.equal(agenda(s,escala.data)[0].viagens.length,0)});
T('conflito no limite do deslocamento',()=>assert.match(conflitos(base(),{...escala,inicio:'10:29',fim:'12:00'},2)[0].aviso,/ocupado/));
T('janelas consecutivas não conflitam',()=>assert.equal(conflitos(base(),{...escala,inicio:'10:30',fim:'12:00'},4)[0].aviso,''));
T('lotação impede excedentes',()=>assert.match(conflitos(base(),escala,5)[0].aviso,/Lotação/));
T('retorno pendente afeta o dia seguinte',()=>{const s=base();s.visitas=[{...escala,saida:{}}];assert.match(conflitos(s,{...escala,data:'2026-10-02'},1)[0].aviso,/pendente/)});
T('histórico sem vínculo segue visível sem aparecer na escolha',()=>{const s=base();s.visitas=[{...escala,veiculoId:'antigo'}];assert.equal(agenda(s,escala.data)[1].historico,true);assert.equal(conflitos(s,escala,2).length,1)});
T('prévia sem reserva confere deslocamento, retorno, lotação e preserva a agenda',()=>{
 const s=base(),antes=JSON.stringify(s),horas={dia:'2026-10-01',de:'10:00',ate:'11:00',pessoas:2};
 assert.equal(simular211(s,car,horas),'Conflito na agenda');
 assert.equal(simular211(s,car,{...horas,de:'10:15'}),'Horário e lotação compatíveis');
 assert.equal(simular211(s,car,{...horas,pessoas:5}),'Lotação insuficiente');
 assert.equal(simular211(s,car,{...horas,de:'12:00'}),'Revise saída e retorno');
 assert.equal(simular211(s,car,{...horas,pessoas:1.5}),'Revise a quantidade de pessoas');
 assert.equal(simular211(s,{...car,lugares:null},horas),'Lotação não informada');
 assert.equal(JSON.stringify(s),antes);
});
T('patrimônio em uso sem status do ativo aparece na consulta, sem liberar',()=>{
 const r=elencoFrota211([{...car,status:''}],[{origem:car.id,situacao:'uso'}]);
 assert.equal(r.frota[0].motivo,'Situação a confirmar');assert.equal(r.prevista.length,0);
});

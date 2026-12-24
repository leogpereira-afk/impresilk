'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {equipesAtivas208,pessoasRH}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const cadastro=(...equipes)=>({performancePCP:{equipes},vinculosRH:[{apelido:'Pessoa teste',id:'000001'}]});
const membro=chave=>({chave,nome:'Pessoa teste'});
const equipe=(extra={})=>({id:'eq-A',nome:'Equipe A',ativo:true,liderPadraoId:'000001',membros:['000001','000002'].map(membro),...extra});
const rh=(id,extra={})=>({id,nome:'Pessoa teste',ativo:true,...extra});
const pessoas=[rh('000001'),rh('000002'),rh('000003')];
test('Equipes do piloto usam IDs exatos, preservam zeros e não copiam dados pessoais ou acesso',()=>{
 const cfg=cadastro(equipe({logo:'privado',membros:[membro('000001'),{pessoaId:'000002'},{chave:'000003',pessoaId:'000003'}]}));
 const original=structuredClone({cfg,pessoas});
 const resultado=equipesAtivas208(cfg,pessoas);
 A.deepEqual(resultado,[{id:'eq-A',nome:'Equipe A',pessoas:['000001','000002','000003'],liderPadraoId:'000001'}]);
 resultado[0].pessoas.pop();
 A.deepEqual({cfg,pessoas},original);
});
test('Só oferece equipes ativas com nome e pelo menos um vínculo seguro, sem deduzir nomes ou apelidos',()=>{
 for(const cfg of [undefined,null,{},cadastro(null),cadastro(equipe({membros:null})),cadastro(equipe({nome:' '})),cadastro(equipe({id:''})),
   cadastro(equipe({ativo:false})),cadastro(equipe({ativo:'true'})),cadastro(equipe({ativo:undefined})),cadastro(equipe({id:'cenario-Equipe-1'})),
   cadastro(equipe({membros:[null,'000001',membro('Pessoa teste'),membro('pessoa-teste'),membro('00001'),membro(' 000001'),membro(100001),
   membro(['000001']),membro('999999'),{...membro('000001'),ativo:false},{...membro('000001'),pessoaId:'000002'}]}))]){
   A.deepEqual(equipesAtivas208(cfg,[...pessoas,rh('100001')]),[]);
 }
 A.deepEqual(equipesAtivas208(cadastro(equipe()),undefined),[]);
});
test('IDs repetidos de equipe, integrante ou RH não permitem escolher uma ocorrência arbitrária',()=>{
 A.deepEqual(equipesAtivas208(cadastro(equipe(),equipe({nome:'Duplicada',ativo:false})),pessoas),[]);
 const uma=[{id:'eq-A',nome:'Equipe A',pessoas:['000002']}];
 A.deepEqual(equipesAtivas208(cadastro(equipe()),[...pessoas,rh('000001',{ativo:false})]),uma);
 A.deepEqual(equipesAtivas208(cadastro(equipe({membros:[membro('000001'),{pessoaId:'000001'},membro('000002')]})),pessoas),uma);
 A.deepEqual(equipesAtivas208(cadastro(equipe()),[rh('000001',{ativo:1}),rh('000002',{ativo:false})]),[]);
});
test('Projeção real do RH rejeita empresa diferente, desligamento, bloqueio, ID anterior e colisões',()=>{
 const ficha=(idPessoa,extra={})=>({idPessoa,empresa:'Impresilk',statusId:'ativo',nome:'Teste',...extra});
 const lista=pessoasRH([ficha('000001',{empresa:'Outra'}),ficha('000002',{dataDesligamento:'2026-12-01'}),ficha('000003',{idPessoaBloqueado:true}),
  ficha('000004'),ficha('000004'),ficha('000005'),ficha('000006',{idPessoaAnteriores:['000005']})],true);
 const cfg=cadastro(equipe({membros:lista.map(p=>membro(p.id))}));
 A.deepEqual(equipesAtivas208(cfg,lista),[{id:'eq-A',nome:'Equipe A',pessoas:['000006']}]);
});
test('Uma pessoa pode integrar duas equipes distintas sem eleger líder automaticamente',()=>{
 const cfg=cadastro(equipe({liderPadraoId:'000003'}),equipe({id:'eq-B',nome:'Equipe B',membros:[membro('000001')]}));
 A.deepEqual(equipesAtivas208(cfg,pessoas),[{id:'eq-A',nome:'Equipe A',pessoas:['000001','000002']},
  {id:'eq-B',nome:'Equipe B',pessoas:['000001'],liderPadraoId:'000001'}]);
});

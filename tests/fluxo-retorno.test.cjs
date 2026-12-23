'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const base = process.cwd()+'/supabase/functions/pcp-sync/';
const {aplicar,perfil,tempos,vazio} = require(base+'fluxo.mjs');
const {visitaFechada} = require(base+'visitas.mjs');

for (const corrigir of [false,true]) test('Retorno de instalação parcial • '+(corrigir?'vínculo revogado, restabelecido e reinspeção':'equipe habilitada sem retrabalho'),()=>{
  let s=vazio('teste'), agora=Date.parse('2026-12-09T11:00:00Z'),seq=0;
  const pcp={id:'000001',nome:'Planejamento fictício',papel:'pcp'};
  const aprov={id:'000002',nome:'Coordenação fictícia'};
  const campo={id:'000003'}, terminal={id:'posto-ficticio',setores:['instalacao']};
  s.terminais=[terminal];
  s.pessoas=[pcp,aprov,campo].map(({id})=>({id,nome:'Pessoa fictícia '+id,ativo:true,habilitado:true}));
  s.aprovadores=[{pessoaId:aprov.id,funcao:'Coordenação',setores:['instalacao']}];
  s.acessos=[{pessoaId:campo.id,setorId:'instalacao',executar:true}];
  s.equipes=[{id:'e1',nome:'Equipe fictícia',pessoas:[campo.id]}];
  s.veiculos=[{id:'v1',disponivel:true,lugares:2,nome:'Veículo fictício'}];
  s.os=[{id:'o',numero:'EXEMPLO',itens:[{id:'i',nome:'Placas',qtd:10}],liberada:true}];
  s.tarefas=[{id:'hall',lote:'01 a 06',qtd:6},{id:'ala',lote:'07 a 10',qtd:4}].map(t=>({...t,osId:'o',itemId:'i',nome:'Placas',setorId:'instalacao',grupo:'Instalação',estado:'prevista',passagens:[],dependencias:[]}));
  const acesso=()=>perfil(s,campo,agora,terminal);
  const visita=()=>s.visitas.at(-1);
  const saldo=()=>s.tarefas[1];
  function rodar(c,p=pcp){
    s=aplicar(s,{...c,versaoFluxo:s.versao,evento:'teste-id-'+(++seq)},p===campo?acesso():perfil(s,p,agora));
  }
  function op(tipo,extra={}){
    rodar({tipo:'visita.'+tipo,...extra,id:visita().id,revisao:visita().revisao,osId:'o'});
  }
  function programar(data,tarefas){
    rodar({tipo:'visita.programar',visita:{osId:'o',equipeId:'e1',pessoas:[campo.id],veiculoId:'v1',motoristaId:campo.id,
      nome:'Visita de teste',data,inicio:'08:00',fim:'12:00',tarefas,acesso:'Portaria',volumes:'01',local:'Local fictício',ferramentas:'Kit fictício'}});
  }
  function planta(id,acao='aprovar'){
    const p=s.pranchas.find(p=>p.tarefas.includes(id));
    rodar({tipo:'jpg.'+acao,id:p.id,versao:p.versao,tarefas:[id]},acao==='aprovar'?aprov:pcp);
  }
  function espelho(){
    const provas={};
    for(const tipo of ['antes','durante','depois','relato','aceite']){
      const id=tipo+visita().id;
      s.evidencias.push({tipo,id,osId:'o',visitaId:visita().id});
      provas[tipo]=id;
    }
    return provas;
  }
  function fechar(provas){
    assert.throws(()=>op('aceite',{provas}),/Confira a instalação/);
    op('conferir',{verificada:true,provas});
    op('aceite',{provas});
    assert.equal(visitaFechada(visita()),false);
    op('retorno',{provas,devolucao:true});
    assert.equal(visitaFechada(visita()),true);
  }
  const checks={cliente:true,carga:true,presenca:true,seguranca:true};
  programar('2026-12-09',['hall','ala']);
  for(const id of ['hall','ala']){
    rodar({tipo:'jpg.enviar',osId:'o',itemId:'i',tarefas:[id],nome:'Planta '+id,grupo:'Instalação',digest:(id==='hall'?'a':'b').repeat(64),blobId:'exemplo-'+id});
    planta(id);
  }
  op('saida',checks);
  agora+=900000;
  rodar({tipo:'finalizar',id:'hall',posicao:'01 a 06'},campo);
  op('impedimento',{tarefaId:'ala',motivo:'Acesso'});
  assert.deepEqual(acesso().executar,[]);
  assert.equal(saldo().estado,'prevista');
  assert.throws(()=>programar('2026-12-10',['ala']),/outra visita/);
  const iniciais=espelho();
  fechar(iniciais);
  const primeira=structuredClone(visita());
  assert.deepEqual(primeira.tarefas,['hall']);
  assert.equal(primeira.impedidas[0].qtd,4);
  assert.equal(saldo().visitaId,'');
  programar('2026-12-10',['ala']);
  agora=Date.parse('2026-12-10T11:00:00Z');
  assert.throws(()=>op('saida',checks),/aprovações/);
  planta('ala','destinos');
  planta('ala');
  assert.equal(saldo().passagens.length,1);
  assert.equal(tempos(saldo(),agora).setor,900000);
  if(corrigir){
    s.equipes[0].pessoas=[];
    assert.throws(()=>op('saida',checks),/vinculados/);
    s.equipes[0].pessoas=[campo.id];
  }
  op('saida',checks);
  assert.deepEqual(acesso().executar,['ala']);
  assert.equal(saldo().passagens.length,2);
  assert.equal(saldo().passagens[1].entrada,agora);
  assert.equal(saldo().passagens[0].impedimento,'Acesso');
  agora+=60000;
  assert.equal(tempos(saldo(),agora).setor,60000);
  const provas=espelho(),finalizar=()=>rodar({tipo:'finalizar',id:'ala',posicao:'07 a 10'},campo);
  assert.throws(()=>rodar({tipo:'finalizar',id:'ala',posicao:'01 a 06'},campo),/posição/);
  if(corrigir){
    s.equipes[0].pessoas=[];
    assert.throws(finalizar,/fora do seu posto/);
    s.equipes[0].pessoas=[campo.id];
    rodar({tipo:'retrabalho',id:'ala',qtd:1,posicao:'07 a 10'},campo);
    const ajuste={tipo:'corrigir',id:'ala',causa:'Ajuste de teste'};
    assert.throws(()=>rodar(ajuste),/posições/);
    assert.throws(()=>rodar({...ajuste,unidades:'99',restanteConferido:true}),/posição/);
    rodar({...ajuste,unidades:'08',restanteConferido:true});
    assert.equal(saldo().refazer,1);
    assert.equal(saldo().passagens[1].ocorrencia.posicao,'08');
    assert.equal(saldo().passagens[1].ocorrencia.restanteConferido,3);
    finalizar();
    assert.equal(saldo().pendente,true);
    assert.throws(()=>op('conferir',{verificada:true,provas}),/Conclua/);
    rodar({tipo:'reconferir',id:'ala'});
    assert.equal(saldo().reinspecao.por,pcp.id);
    assert.equal(saldo().por,campo.id);
  }else finalizar();
  assert.throws(()=>op('conferir',{verificada:true,provas:iniciais}),/escopo/);
  fechar(provas);
  assert.deepEqual(s.visitas[0],primeira);
  assert.deepEqual(s.visitas.flatMap(v=>v.tarefas),['hall','ala']);
  assert.equal(s.tarefas.filter(t=>t.estado==='concluida').reduce((n,t)=>n+t.qtd,0),10);
  assert.deepEqual(acesso().executar,[]);
});

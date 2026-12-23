// Um roteiro por equipe e visita, com uma única saída para seus serviços.
// O chamador carrega o estado completo e grava sob revisão em uma transação.
const arr=a=>Array.isArray(a)?a:[];
function exige(ok,msg){if(!ok)throw new Error(msg);}
function um(xs,id,msg){
  const achou=arr(xs).filter(x=>x.id===id);
  exige(id && achou.length===1,msg);
  return achou[0];
}
const texto=x=>typeof x==='string'?x.trim().replace(/[\x00-\x1f\x7f]/g,' ').slice(0,180):'';
const diaBR=ms=>new Date(ms-10800000).toISOString().slice(0,10);
const dataOK=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const horaOK=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);
const min=h=>Number(h.slice(0,2))*60+Number(h.slice(3,5));
const fotoItem=t=>({id:t.id,itemId:t.itemId,nome:texto(t.nome),qtd:t.qtd,lote:texto(t.lote)});
function ids(a){
  exige(Array.isArray(a)&&a.length&&a.length<=100&&a.every(x=>typeof x==='string'&&x&&x===texto(x))&&new Set(a).size===a.length,
    'Selecione pessoas e serviços sem repetições.');
  return [...a];
}
function janela(v){
  exige(dataOK(v.data)&&horaOK(v.inicio)&&horaOK(v.fim)&&v.inicio<v.fim,'Confira a data e os horários da visita.');
  const d=v.deslocamento??0;
  exige(Number.isInteger(d)&&d>=0&&d<=1440,'Confira os minutos de deslocamento.');
  const base=Date.parse(v.data)/60000;
  return [base+min(v.inicio)-d,base+min(v.fim)];
}
function escala(s,v,sair=false){
  const [i,f]=janela(v);
  const equipe=um(s.equipes,v.equipeId,'Escolha a equipe pelo cadastro.');
  exige(equipe.ativo!==false,'Equipe inativa.');
  const pessoas=ids(v.pessoas).map(id=>{
    const p=um(s.pessoas,id,'Participante ausente ou repetido no RH.');
    exige(/^\d{6}$/.test(id)&&p.ativo===true&&p.habilitado===true&&!p.idBloqueado&&!p.idRepetido&&!p.desligado,
      'Confira a identidade, a disponibilidade e a habilitação no RH.');
    exige(arr(equipe.pessoas).includes(id),'Somente participantes vinculados à equipe.');
    return {id,nome:texto(p.nome)};
  });
  let veiculo='Instalação interna';
  if(!v.interna){
    const carro=um(s.veiculos,v.veiculoId,'Escolha o veículo pelo cadastro.');
    exige(carro.disponivel===true&&!carro.manutencao,'Veículo indisponível.');
    exige(v.pessoas.includes(v.motoristaId),'O condutor precisa participar da escala.');
    exige(Number.isInteger(+carro.lugares)&&+carro.lugares>=pessoas.length,'Confira a capacidade de passageiros do veículo.');
    veiculo=texto(carro.nome);
  }
  for(const o of arr(s.visitas)){
    if(o.id===v.id||o.cancelada||o.retorno)continue;
    const pessoa=arr(o.pessoas).some(id=>v.pessoas.includes(id)), carro=v.veiculoId&&o.veiculoId===v.veiculoId;
    if(!pessoa&&!carro&&o.equipeId!==v.equipeId)continue;
    const [a,b]=janela(o);
    exige(!(sair&&o.saida)&&(f<=a||b<=i),'Conflito de '+(pessoa?'pessoa':carro?'veículo':'equipe')+'. Verifique horários, deslocamento e retorno.');
  }
  return {pessoas,equipe:texto(equipe.nome),veiculo};
}
function tarefa(s,os,id){
  const t=um(s.tarefas,id,'Tarefa inexistente ou repetida.');
  exige(t.osId===os.id&&t.grupo==='Instalação','Selecione somente a instalação desta O.S.');
  const item=um(os.itens,t.itemId,'Confira o item de origem.');
  exige(Number.isSafeInteger(t.qtd)&&t.qtd>0&&t.qtd<=Number(item.qtd),'Quantidade de serviço inválida.');
  return t;
}
function ativas(s,v,os){
  return v.tarefas.map(id=>{
    const t=tarefa(s,os,id);
    exige(t.visitaId===v.id&&t.equipeId===v.equipeId&&t.estado!=='cancelada','A equipe, tarefa ou visita mudou.');
    return t;
  });
}
function programar(s,os,old,b,autor,ok){
  exige(!old?.saida&&!old?.liberada,'Não altere uma saída registrada. Programe o saldo.');
  const vs=arr(s.visitas);
  let seq=vs.length+1;
  while(vs.some(v=>v.id==='visita-'+seq))seq++;
  const id=old?.id||'visita-'+seq;
  const v={id,osId:os.id,equipeId:b.equipeId,pessoas:ids(b.pessoas),data:b.data,inicio:b.inicio,fim:b.fim,
    deslocamento:b.deslocamento??0,interna:b.interna===true,tarefas:ids(b.tarefas),liberada:false,revisao:(old?.revisao||0)+1,programada:autor};
  v.veiculoId=v.interna?'':b.veiculoId;
  v.motoristaId=v.interna?'':b.motoristaId;
  for(const k of ['nome','local','acesso','volumes','ferramentas'])v[k]=texto(b[k]);
  exige(v.nome&&v.local,'Indique a visita e o local autorizado.');
  escala(s,v);
  const escolhidas=v.tarefas.map(tid=>{
    const t=tarefa(s,os,tid);
    exige(['fila','espera','prevista'].includes(t.estado),'Selecione apenas serviços ainda pendentes.');
    exige(!t.visitaId||t.visitaId===id,'Serviço atribuído a outra visita.');
    exige(!vs.some(o=>o.id!==id&&!o.cancelada&&o.tarefas.includes(tid)),'Serviço repetido em outra visita.');
    exige((t.visitaId===id&&t.equipeId===v.equipeId)||!ok(t),'Revogue a aprovação antes de mudar a visita ou a equipe.');
    return t;
  });
  // Saldo é contado por tarefa identificada. Um item pode ter sublotes distintos.
  const reservadas=vs.filter(a=>!a.cancelada&&a.id!==id&&a.osId===os.id).flatMap(a=>a.tarefas).map(k=>tarefa(s,os,k));
  for(const itemId of new Set(escolhidas.map(t=>t.itemId))){
    const item=um(os.itens,itemId,'Confira o item.');
    const todas=reservadas.concat(escolhidas).filter(t=>t.itemId===itemId);
    exige(todas.reduce((n,t)=>n+t.qtd,0)<=Number(item.qtd),'Programação excede o saldo do item.');
    const lotes=todas.map(t=>texto(t.lote).toLowerCase());
    exige(lotes.length===1||(lotes.every(Boolean)&&new Set(lotes).size===lotes.length),'Identifique os lotes sem repetir posições.');
  }
  if(old){
    const removidas=ativas(s,old,os).filter(t=>!v.tarefas.includes(t.id));
    exige(!removidas.some(ok),'Revogue as aprovações das tarefas retiradas.');
    const {historico,...plano}=old;
    v.historico=arr(historico).concat(plano);
    for(const t of removidas){t.visitaId='';t.equipeId='';}
    s.visitas[vs.indexOf(old)]=v;
  }else s.visitas=vs.concat(v);
  for(const t of escolhidas){t.visitaId=v.id;t.equipeId=v.equipeId;}
  return v;
}
function provas(s,v,dados,tipos){
  const refs={};
  for(const tipo of tipos){
    const e=um(s.evidencias,dados?.[tipo],'Selecione o registro de '+tipo+' no espelho.');
    exige(e.osId===v.osId&&e.tipo===tipo&&(!e.visitaId||e.visitaId===v.id)&&!e.cancelada&&!e.excluida,'Evidência fora do escopo desta visita.');
    exige(!s.visitas.some(o=>o.id!==v.id&&o.provas?.[tipo]===e.id),'Evidência usada em outra visita.');
    exige(!v.provas?.[tipo]||e.id===v.provas[tipo],'Use a evidência já vinculada a esta visita.');
    refs[tipo]=e.id;
  }
  return refs;
}
export function visitaFechada(v){
  return Boolean(v&&!v.cancelada&&v.saida&&v.retorno&&v.provas?.relato&&
    (v.tarefas.length?v.conferencia&&v.aceite&&v.provas.antes&&v.provas.durante&&v.provas.depois&&v.provas.aceite:v.impedidas?.length));
}
export function alterarVisitas(s,cmd,ctx,liberada){
  exige((ctx?.pcp||ctx?.gestao)&&!ctx.posto&&ctx.id&&Number.isFinite(ctx.agora),'Acesso reservado à gestão do PCP.');
  const autor={por:ctx.id,em:ctx.agora};
  const v=cmd.id?um(s.visitas,cmd.id,'Visita não encontrada.'):null;
  if(v)exige(!v.cancelada&&v.revisao===cmd.revisao,'A programação mudou. Atualize a prévia.');
  const os=um(s.os,v?v.osId:cmd.visita?.osId,'O.S. indisponível.');
  exige(!cmd.osId||cmd.osId===os.id,'O.S. divergente.');
  const ok=t=>liberada(s,t)===true;
  const aberta=!os.cancelada&&!os.finalizadaEm&&!os.encerrada;
  if(cmd.tipo==='visita.programar'){
    exige(aberta&&cmd.visita?.osId===os.id,'Confira a O.S. antes de programar.');
    return programar(s,os,v,cmd.visita,autor,ok);
  }
  exige(v&&!visitaFechada(v),'Visita ausente ou encerrada.');
  const ts=ativas(s,v,os);
  if(cmd.tipo==='visita.cancelar'){
    exige(!v.saida&&!v.liberada,'Saída já registrada.');
    exige(!ts.some(ok),'Revogue os selos antes de cancelar a programação.');
    v.cancelada=autor;
    for(const t of ts){t.visitaId='';t.equipeId='';}
  }else if(cmd.tipo==='visita.saida'){
    exige(aberta&&os.liberada===true&&!os.bloqueada&&!v.saida&&!v.liberada,'Saída já registrada ou O.S. sem liberação.');
    exige(v.data===diaBR(ctx.agora),'Reconfirme a saída no dia da visita, em horário de Brasília.');
    exige(v.acesso&&v.volumes&&v.ferramentas,'Complete o acesso, os volumes e as ferramentas.');
    exige(['cliente','presenca','carga','seguranca'].every(k=>cmd[k]===true),'Confirme cliente, presença, recursos e segurança.');
    const equipe=escala(s,v,true);
    exige(ts.length&&ts.every(t=>!t.bloqueio&&!t.pendente&&['prevista','fila'].includes(t.estado)&&arr(t.dependencias).every(id=>{
      const origem=um(s.tarefas,id,'Dependência ausente.');
      return origem.osId===os.id&&origem.estado==='concluida'&&!origem.pendente;
    })),
      'Resolva os bloqueios e as etapas anteriores à instalação.');
    for(const t of ts)if(t.materialId){
      const mat=um(s.materiais,t.materialId,'Material não localizado.');
      exige(mat.reservado>=mat.demanda,'Falta reservar o material da instalação.');
    }
    exige(ts.every(ok),'Verifique as aprovações das pranchas de instalação.');
    v.saida={...autor,escala:equipe,itens:ts.map(fotoItem)};
    v.liberada=true;
  }else{
    exige(v.liberada&&v.saida,'Falta registrar a saída.');
    if(cmd.tipo==='visita.impedimento'){
      const t=ts.find(a=>a.id===cmd.tarefaId);
      exige(!v.retorno&&!v.conferencia&&t&&['prevista','fila','espera'].includes(t.estado),'Selecione uma frente ainda não executada.');
      exige(['Acesso','Cliente','Clima','Segurança','Material','Equipamento'].includes(cmd.motivo),'Selecione um impedimento.');
      v.impedidas=arr(v.impedidas).concat({...fotoItem(t),...autor,motivo:cmd.motivo});
      v.tarefas=v.tarefas.filter(id=>id!==t.id);
      // Fica preso à visita original até a devolução. Excluir do quadro ativo pelo escopo da visita.
    }else if(cmd.tipo==='visita.retorno'){
      exige(!v.retorno&&cmd.devolucao===true,'Confirme o retorno e a devolução dos materiais.');
      exige(ts.every(t=>t.estado==='concluida'),'Separe os serviços concluídos das frentes impedidas.');
      const refs=provas(s,v,cmd.provas||v.provas,['relato']);
      const pendentes=arr(v.impedidas).map(a=>tarefa(s,os,a.id));
      exige(!pendentes.some(ok),'Revogue o selo das frentes impedidas antes de transferir o saldo.');
      v.provas={...v.provas,...refs};
      v.retorno=autor;
      for(const t of pendentes)if(t.visitaId===v.id){t.visitaId='';t.equipeId='';}
    }else if(cmd.tipo==='visita.conferir'){
      exige(!v.conferencia&&ts.length&&ts.every(t=>t.estado==='concluida'&&ok(t)),'Conclua as frentes e valide as pranchas antes da inspeção.');
      exige(cmd.verificada===true&&ts.every(t=>t.por && t.por!==ctx.id),'A conferência precisa de outra pessoa.');
      const refs=provas(s,v,cmd.provas,['antes','durante','depois','relato']);
      v.provas=refs;v.conferencia={...autor,itens:ts.map(fotoItem)};
    }else if(cmd.tipo==='visita.aceite'){
      exige(v.conferencia&&!v.aceite&&ts.every(t=>t.estado==='concluida'&&ok(t)),'Confira a instalação antes do aceite.');
      v.provas={...v.provas,...provas(s,v,cmd.provas,['aceite'])};
      v.aceite=autor;
    }else throw new Error('Ação de visita desconhecida.');
  }
  v.revisao++;
  return v;
}

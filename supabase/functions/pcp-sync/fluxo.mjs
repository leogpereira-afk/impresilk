// Motor transacional da oficina. Datas em milissegundos vindas do servidor.
import {alterarPranchas,visiveis,liberada} from './pranchas.mjs';
import {alterarVisitas,visitaFechada} from './visitas.mjs';
import {ordenarRoteiro,calcularCompra,programarRecursos,medirPermanencia} from './pcp-planejamento.mjs';

export const setores = Object.entries({direcao:'Diretoria',comercial:'Comercial',financeiro:'Financeiro e RH',pcp:'Coordenação de Produção',triagem:'Recepção e triagem',projetos:'Setor Projetos',impressao:'Impressão',uv:'Laser e UV',acabamento:'Acabamento',router:'Router & Laser Fibra',serralheria:'Serralheria',letras:'Montagem Interna e Letras',pintura:'Pintura',externo:'Acabamento externo',portas:'Montagem de Portas',suprimentos:'Almoxarifado & Suprimentos',instalacao:'Montagem externa'}).map(([id,nome])=>({id,nome}));
export function vazio(empresa){
 return {empresa,versao:0,setores,os:[],tarefas:[],pranchas:[],pessoas:[],maquinas:[],equipes:[],veiculos:[],visitas:[],evidencias:[],materiais:[],acessos:[],terminais:[],aprovadores:[],historico:[],eventos:[],limites:{},pedidos:[],qualificacoes:[]};
}
export function exigir(value,message='Ação não autorizada.',status=400){
 if(!value)throw Object.assign(new Error(message),{status});
 return value;
}
const obter=(lista,id)=>exigir(lista.find(x=>x.id===id),'Registro indisponível.',404);
const texto=(v,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
const n=(x,min=1,max=1e6)=>{exigir(Number.isSafeInteger(x)&&x>=min&&x<=max,'Quantidade ou prazo inválido.');return x};
const originais=(a)=>{exigir(Array.isArray(a)&&a.every(k=>typeof k==='string'&&k.length>0&&k.length<=150),'Seleção inválida.');return [...new Set(a)]};
const pessoa=(s,id)=>{const p=s.pessoas.filter(a=>a.id===id);exigir(/^\d{6}$/.test(id)&&typeof id==='string'&&p.length===1&&p[0].ativo,'Vínculo do RH indisponível.',403);return p[0]};
const trocar=(a,x,chave)=>[...a.filter(o=>o[chave]!==x[chave]),x];
const final=t=>['concluida','cancelada'].includes(t.estado);
const vigente=(a,agora)=>!a.ate||a.ate>agora;
export function perfil(s,user,agora,terminal=null){
 const id=user.id;
 if(terminal){
  const p=pessoa(s,id),perms=s.acessos.filter(a=>a.pessoaId===id&&vigente(a,agora)&&terminal.setores.includes(a.setorId));
  exigir(perms.length&&!terminal.revogado&&vigente(terminal,agora),'Acesso ao posto indisponível.',403);
  const tarefas=[],executar=[],conferir=[];
  for(const t of s.tarefas){
   if(t.estado==='prevista'||final(t)||(s.piloto&&!s.setores.some(k=>k.id===t.setorId)))continue;
   const equipe=t.equipeId&&s.equipes.some(e=>e.id===t.equipeId&&e.pessoas.includes(id));
   const atribuida=t.grupo==='Instalação'?equipe&&p.habilitado&&s.visitas.some(v=>v.id===t.visitaId&&v.equipeId===t.equipeId&&v.osId===t.osId&&v.tarefas.includes(t.id)&&v.pessoas.includes(id)&&v.liberada&&!v.cancelada&&!v.retorno):t.pessoaId===id||(!t.pessoaId&&equipe);
   if(!atribuida)continue;
   const ativas=perms.filter(a=>a.setorId===t.setorId&&(!a.maquinaId||a.maquinaId===t.maquinaId)&&(!a.equipeId||a.equipeId===t.equipeId)&&(!a.tarefaId||a.tarefaId===t.id));
   if(!ativas.length)continue;
   tarefas.push(t.id);
   if(ativas.some(a=>a.executar)&&!t.conferencia)executar.push(t.id);
   if(ativas.some(a=>a.conferir)&&t.conferencia)conferir.push(t.id);
  }
  return {id,nome:p.nome,funcao:'Posto',posto:true,pcp:false,gestao:false,aprova:false,agora,terminalId:terminal.id,escopo:perms.map(a=>a.setorId),tarefas,executar,conferir};
 }
 const gestao=user.papel==='admin',pcp=user.papel==='pcp';
 const aprov=s.aprovadores.find(a=>a.pessoaId===id&&vigente(a,agora));
 if(aprov||gestao||pcp)pessoa(s,id);
 exigir(gestao||pcp||aprov,'Acesso ao fluxo não autorizado.',403);
 return {id:id||user.sub,nome:user.nome||user.sub,funcao:aprov?.funcao||(gestao?'Gestão':'PCP'),posto:false,pcp,gestao,aprova:!!aprov,escopo:aprov?.setores||[],tarefas:[],agora};
}
export function tempos(t,agora,janelas=null){
 const passagem=t.passagens.at(-1),ini=passagem?.entrada;
 if(ini==null)return {setor:0,espera:0,acumulada:0};
 const fim=passagem.saida??agora;
 let ate=ini,acumulada=0,desde=fim;
 for(const b of [...(passagem.bloqueios||[])].sort((a,b)=>a.de-b.de)){
  const end=Math.min(b.ate??fim,fim);
  acumulada+=Math.max(0,end-Math.max(b.de,ate));ate=Math.max(ate,end);
  if(b.ate==null)desde=Math.min(desde,b.de);
 }
 return {util:janelas===null?null:medirPermanencia({inicio:ini,fim:Math.max(ini,fim),janelas}).util,setor:Math.max(0,fim-ini),espera:Math.max(0,fim-desde),acumulada,inicio:ini,semInicio:!passagem.inicio,naFila:Math.max(0,(passagem.inicio||fim)-ini)};
}
// Uma nova prancha pode afetar peças já concluídas. Não propagar para
// o conjunto até revisar o componente, mesmo com operações intermediárias.
function revisaoAnterior(s,t){
 if(!t.componente&&!s.os.find(o=>o.id===t.osId)?.caminhos?.some(c=>c.itemId===t.itemId&&c.paralelo))
  return t.dependencias.some(id=>obter(s.tarefas,id).revisar);
 const pilha=[...t.dependencias],vistos=new Set();
 while(pilha.length){
  const id=pilha.pop();
  if(vistos.has(id))continue;
  vistos.add(id);
  const p=obter(s.tarefas,id);
  if(p.revisar)return true;
  pilha.push(...p.dependencias);
 }
 return false;
}
export function motivo(s,t,agora=Date.now()){
 const os=obter(s.os,t.osId);
 if(os.bloqueada)return 'Origem ou identidade em revisão';
 if(!os.liberada)return 'PCP deve liberar o roteiro';
 const faltam=t.dependencias.map(id=>obter(s.tarefas,id)).filter(d=>d.estado!=='concluida');
 if(faltam.length)return 'Aguarda '+faltam.map(f=>f.componente?f.componente+' / '+f.nome:f.nome).join(', ');
 if(revisaoAnterior(s,t))return 'Aguarda revisão de uma etapa anterior';
 if(t.saida==='entrega')return 'Saída planejada. Sem confirmação de entrega.';
 if(t.saida)return t.saida==='retirada'?'Aguardando retirada. Sem confirmação de entrega.':'Encaminhado à programação. Sem confirmação de instalação.';
 if(s.piloto&&!s.setores.some(k=>k.id===t.setorId))return 'Encaminhado para acompanhamento. Execução fora do piloto';
 if(t.revisar)return 'PCP deve decidir sobre a peça anterior';
 if(t.bloqueio)return t.bloqueio;
 if(t.pessoaId&&!s.pessoas.some(p=>p.id===t.pessoaId&&p.ativo))return 'Verificar vínculo no RH';
 if(t.grupo&&!liberada(s,t))return 'Aguarda JPG aprovado para este posto';
 for(const id of t.materiais||[t.materialId].filter(Boolean)){
  const m=obter(s.materiais,id);
  if(m.reservado<m.demanda)return 'Falta material de '+m.nome;
 }
 if(t.grupo==='Instalação'){
  const v=s.visitas.find(v=>v.id===t.visitaId&&v.tarefas.includes(t.id)&&v.equipeId===t.equipeId);
  if(!v||!v.liberada||v.cancelada||v.retorno)return 'Programar e liberar a saída';
 }
 if((t.recurso||t.usoRecurso==='recorte')&&!t.maquinaId)return 'Escolher uma máquina compatível';
 if(t.maquinaId&&!t.pessoaId)return 'Vincular operador habilitado';
 if(t.maquinaId&&!s.qualificacoes.some(a=>a.pessoaId===t.pessoaId&&a.recurso===t.maquinaId&&vigente(a,agora)))return 'Habilitação a confirmar';
 if(t.maquinaId&&!s.maquinas.some(m=>m.id===t.maquinaId&&(!s.piloto||m.uso===(t.usoRecurso||'impressao'))&&m.disponivel&&m.setores.includes(t.setorId)))return 'Máquina indisponível';
 return '';
}
export function recalcular(s,agora){
 for(const t of s.tarefas){
  if(final(t))continue;
  const prev=(t.grupo!=='Instalação'||s.visitas.some(v=>v.liberada&&!v.retorno&&v.id===t.visitaId&&v.tarefas.includes(t.id)))&&obter(s.os,t.osId).liberada&&t.dependencias.every(k=>obter(s.tarefas,k).estado==='concluida')&&(!t.componente||!revisaoAnterior(s,t));
  const abrir=!t.passagens.length||t.passagens.at(-1).saida!=null;
  if(abrir&&!prev){t.estado='prevista';continue}
  if(abrir)t.passagens.push({entrada:agora,bloqueios:[],setorId:t.setorId});
  const p=t.passagens.at(-1);
  const bloqueio=motivo(s,t,agora);
  const antigo=p.bloqueios.find(b=>b.ate==null);
  if(antigo&&antigo.motivo!==bloqueio)antigo.ate=agora;
  if(bloqueio&&antigo?.motivo!==bloqueio)p.bloqueios.push({de:agora,motivo:bloqueio});
  t.estado=t.retrabalho?'retrabalho':bloqueio?'espera':'fila';
 }
}
function tarefaVisivel(t,agora){
 const {id,nome,itemId,osId,setorId,lote,qtd,estado,grupo,maquinaId,prioridade,prazo,conferencia,instrucao,componente}=t;
 const tempo=tempos(t,agora);
 return {refazer:t.refazer,...(componente?{componente}:{}),id,nome,itemId,osId,setorId,lote,qtd,estado,grupo,maquinaId,prioridade,prazo,conferencia,instrucao,tempo};
}
export function visao(s,ctx){
 const ampla=(ctx.pcp||ctx.gestao)&&!ctx.posto;
 const pranchas=visiveis(s,ctx);
 const tarefas=s.tarefas.filter(t=>ampla||(ctx.posto?ctx.tarefas.includes(t.id):pranchas.some(p=>p.tarefas.includes(t.id))));
 const ordens=s.os.filter(o=>ampla||tarefas.some(t=>t.osId===o.id));
 const mapa=new Map();
 const idsVisiveis=new Set(tarefas.map(t=>t.id)),conferencias=new Set();
 for(const t of s.tarefas){
  if(t.estado==='cancelada')continue;
  for(const id of t.dependencias){
   if(!idsVisiveis.has(id))continue;
   if(!mapa.has(id))mapa.set(id,[]);
   const local=s.piloto&&t.setorId==='router'?'Corte':s.piloto&&t.setorId==='uv'?'Brindes':obter(destinosDoRoteiro(s),t.setorId).nome;
   mapa.get(id).push(ampla?t.nome:t.saida==='retirada'?'Aguardando retirada':t.saida==='instalacao'?'Programação de instalação':t.saida==='entrega'?'Entrega ao cliente':local);
   if(t.conferencia)conferencias.add(id);
  }
 }
 const vista={piloto:!!s.piloto,versao:s.versao,empresa:s.empresa,setores:s.setores.filter(k=>ampla||ctx.escopo.includes(k.id)),pranchas,
  os:ordens.map(o=>ampla?o:{id:o.id,numero:o.numero,itens:o.itens.filter(i=>tarefas.some(t=>t.osId===o.id&&t.itemId===i.id)).map(({id,nome,qtd})=>({id,nome,qtd}))}),
  tarefas:tarefas.map(t=>({...ampla?t:tarefaVisivel(t,ctx.agora),tempo:tempos(t,ctx.agora,ampla?s.janelas||null:null),estadoPrancha:!t.grupo?'Não se aplica':liberada(s,t)?'Aprovado':s.pranchas.some(p=>p.ativa&&p.tarefas.includes(t.id))?'Aguardando aprovação':'Falta prancha',motivo:final(t)?'':ampla?motivo(s,t,ctx.agora):(t.estado==='espera'?'Aguardando liberação pelo PCP':''),destino:mapa.get(t.id)||[],...(ctx.posto&&conferencias.has(t.id)&&mapa.get(t.id).length===1?{proximaConferencia:true}:{})})),
  maquinas:s.maquinas.filter(m=>ampla||tarefas.some(t=>t.maquinaId===m.id)).map(m=>ampla?m:{id:m.id,nome:m.nome})};
 if(ctx.posto){
  vista.programacao=s.visitas.filter(v=>!v.retorno&&!v.cancelada&&v.pessoas.includes(ctx.id)&&v.tarefas.some(id=>ctx.tarefas.includes(id))).map(v=>({
   id:v.id,data:v.data,inicio:v.inicio,fim:v.fim,local:v.local,acesso:v.acesso,volumes:v.volumes,ferramentas:v.ferramentas,
   equipe:s.equipes.find(e=>e.id===v.equipeId)?.nome,tarefas:v.tarefas.filter(id=>ctx.tarefas.includes(id))
  })).sort((a,b)=>(a.data+a.inicio).localeCompare(b.data+b.inicio));
 }
 if(ampla){
  vista.operadoresQuadro=s.acessos.filter(a=>a.executar&&vigente(a,ctx.agora)&&!a.equipeId).map(({pessoaId,setorId,maquinaId,tarefaId,ate})=>({pessoaId,setorId,maquinaId,tarefaId,ate,executar:true}));
  if(s.piloto)vista.catalogoCaminhos={operacoes:passosOficina,saidas:saidasOficina,paralelos:paralelosOficina,filas:filasDoRoteiro};
  vista.destinosQuadro=destinosDoQuadro(s).map(({id,nome})=>({id,nome}));
  for(const k of ['pessoas','equipes','veiculos','visitas','evidencias','materiais','historico','limites','pedidos','fontes','qualificacoes'])vista[k]=s[k];
  try{vista.previsao=estimar(s,0)}catch{vista.previsao=null}
  if(ctx.gestao){vista.acessos=s.acessos;vista.aprovadores=s.aprovadores;vista.terminais=s.terminais.map(({id,nome,setores,ate,revogado})=>({id,nome,setores,ate,revogado}))}
 }
 return {s:vista,ctx};
}
function etapa(s,o,c){
 const id=c.id||crypto.randomUUID(),item=obter(o.itens,c.itemId);
 obter(s.setores,c.setorId);
 const nome=texto(c.nome);exigir(nome&&['Produção','Instalação',''].includes(c.grupo),'Preencha a operação e o grupo.');
 const qtd=n(c.qtd,1,item.qtd);
 return {id,osId:o.id,itemId:item.id,nome,setorId:c.setorId,qtd,lote:texto(c.lote,80),grupo:c.grupo,estado:'prevista',passagens:[],
  dependencias:originais(c.dependencias||[]),conferencia:!!c.conferencia,recurso:!!c.recurso,prioridade:!!c.prioridade,prazo:o.prazo,duracao:n(c.duracao||60,1,144000)};
}
function validarGrafo(s,o){
 const tasks=s.tarefas.filter(t=>t.osId===o.id&&t.estado!=='cancelada');
 const ids=new Set(tasks.map(t=>t.id));
 for(const item of o.itens){
  const partes=tasks.filter(t=>t.itemId===item.id&&t.grupo==='Instalação');
  exigir(partes.reduce((a,t)=>a+t.qtd,0)<=item.qtd,'A quantidade instalada excede as unidades da O.S.');
  const intervalos=partes.map(faixa).filter(Boolean).sort((a,b)=>a[0]-b[0]);
  exigir(intervalos.every(([a,b],i)=>b<=item.qtd&&(!i||a>intervalos[i-1][1])),'Há posições de instalação repetidas ou fora do item.');
  if(partes.length>1)exigir(intervalos.length===partes.length,'Em lotes divididos, informe as posições no formato 01 a 06.');
 }
 for(const t of tasks)exigir(t.dependencias.every(d=>ids.has(d)&&d!==t.id),'Dependência inválida ou de outra O.S.');
 ordenarRoteiro(tasks.map(t=>({id:t.id,dependeDe:t.dependencias})));
 const pend=new Set(ids);
 while(pend.size){
  const livres=tasks.filter(t=>pend.has(t.id)&&!t.dependencias.some(d=>pend.has(d)));
  exigir(livres.length,'Roteiro circular. Reveja os destinos.');
  for(const t of livres)pend.delete(t.id);
 }
}
export function estimar(s,inicio,janelas=null){
 const tarefas=s.tarefas.filter(t=>!final(t)&&obter(s.os,t.osId).liberada);
 const ids=new Set(tarefas.map(t=>t.id));
 return programarRecursos({inicio,janelas,tarefas:tarefas.map(t=>({id:t.id,duracao:t.duracao||60,impedimentos:t.estado==='espera'||t.estado==='retrabalho'||!t.pessoaId&&!t.equipeId||t.grupo==='Instalação'&&!t.visitaId?['Aguardando condições']:[],recursos:[t.maquinaId,t.pessoaId,t.equipeId].filter(Boolean).map(x=>'recurso:'+x),dependeDe:t.dependencias.filter(x=>ids.has(x))}))});
}
function faixa(t){
 const f=/(\d+)\s*(?:a|até|-)\s*(\d+)\s*$/i.exec(t.lote||'');
 if(!f)return null;
 const a=Number(f[1]),b=Number(f[2]);
 exigir(Number.isSafeInteger(a)&&a>0&&b-a+1===t.qtd,'A faixa de posições deve corresponder à quantidade.');
 return [a,b];
}
function validarPosicoes(t,c){
 const [de,ate]=faixa(t)||[1,t.qtd];
 const entradas=texto(c.unidades,160).split(/[, ]+/).filter(Boolean);
 const ids=entradas.map(Number);
 exigir(entradas.every(x=>/^\d+$/.test(x))&&ids.length===t.retrabalho.qtd&&seq(ids)&&ids.every(x=>x>=de&&x<=ate),'Informe uma posição distinta por peça dentro do lote, de '+de+' a '+ate+'.');
}
function reprovar(s,t,c,ctx){
 exigir(!t.retrabalho&&t.estado==='fila','A tarefa não está disponível.');
 t.retrabalho={em:ctx.agora,por:ctx.id,causa:'A apurar',qtd:n(c.qtd??t.qtd,1,t.qtd),posicao:texto(c.posicao,50)};
 t.bloqueio='PCP deve avaliar a ocorrência';
}

const seq=(v)=>v.every((t,i)=>v.indexOf(t)===i);
function acesso(s,c,ctx){
 exigir(ctx.gestao&&!ctx.posto,'Somente a gestão pode configurar acessos.',403);
 if(c.tipo==='posto.revogar'){obter(s.terminais,c.id).revogado=true;return}
 if(c.tipo==='posto.criar'){
  exigir(/^[0-9a-f]{64}$/.test(c.hash)&&texto(c.nome,60),'Terminal inválido.');
  const escopo=originais(c.setores);exigir(escopo.length,'Selecione o setor.');escopo.forEach(k=>obter(s.setores,k));
  s.terminais.push({id:crypto.randomUUID(),nome:texto(c.nome,60),hash:c.hash,setores:escopo,criado:ctx.agora,ate:ctx.agora+86400000*n(c.dias,1,180)});return;
 }
 const p=pessoa(s,c.pessoaId);
 if(c.tipo==='acesso.aprovar'){
  const setores=originais(c.setores);setores.forEach(k=>obter(s.setores,k));
  s.aprovadores=s.aprovadores.filter(a=>a.pessoaId!==p.id);
  if(setores.length){
   exigir(['Coordenação','Diretoria','Gestão comercial'].includes(c.funcao),'Selecione a alçada.');
   s.aprovadores.push({pessoaId:p.id,setores,funcao:c.funcao,por:ctx.id,em:ctx.agora});
  }
  return;
 }
 if(c.tipo==='acesso.habilitar'){
  const m=c.maquinaId&&obter(s.maquinas,c.maquinaId);
  exigir(m||c.campo===true,'Escolha a máquina ou a equipe externa.');
  const chave=m?.id||'campo';
  s.qualificacoes=s.qualificacoes.filter(a=>a.pessoaId!==p.id||a.recurso!==chave);
  if(c.ativa)s.qualificacoes.push({pessoaId:p.id,recurso:chave,ate:n(c.ate,ctx.agora+1,ctx.agora+365*86400000),por:ctx.id});
  p.habilitado=s.qualificacoes.some(a=>a.pessoaId===p.id&&a.recurso==='campo'&&vigente(a,ctx.agora));return;
 }
 exigir(c.tipo==='acesso.definir','Permissão desconhecida.');
 const setorId=obter(s.setores,c.setorId).id;
 const {maquinaId='',equipeId='',tarefaId=''}=c;
 if(maquinaId)exigir(obter(s.maquinas,maquinaId).setores.includes(setorId),'Máquina fora do setor.');
 if(equipeId)exigir(obter(s.equipes,equipeId).pessoas.includes(p.id),'Pessoa fora da equipe.');
 if(tarefaId)exigir(obter(s.tarefas,tarefaId).setorId===setorId,'Tarefa fora do setor.');
 const item={pessoaId:p.id,setorId,maquinaId,equipeId,tarefaId,executar:c.executar===true,conferir:c.conferir===true,
  ate:c.ate?n(c.ate,ctx.agora+1,ctx.agora+366*86400000):null,por:ctx.id,em:ctx.agora};
 s.acessos=s.acessos.filter(a=>a.pessoaId!==p.id||a.setorId!==setorId);
 if(c.consultar===true)s.acessos.push(item);
}
// Programar um destino não habilita seu posto de trabalho.
// A tela escolhe as operações. O servidor monta as tarefas e liga o item pelo ID.
// Filas de planejamento não criam setores no RH nem dão acesso ao posto.
// Não são destinos livres de arraste. Recebem apenas passos do roteiro.
const filasDoRoteiro=[
 ['medicao','Medição técnica'],['compras','Compras'],['recebimento','Recebimento'],
 ['acm','Fabricação de ACM'],['acrilicos','Acrílicos'],['corpo','Soldagem de letras'],
 ['montagem-letras','Montagem de letras'],['eletrica','Elétrica e testes'],
 ['expedicao','Expedição'],['entrega','Entrega'],['terceiro','Terceirização']
].map(([id,nome])=>({id,nome,planejamento:true}));
const destinosDoRoteiro=s=>s.piloto?[...setores,...filasDoRoteiro]:s.setores;
// Índices locais no modelo. Cada aresta é convertida em ID da mesma O.S. e item.
// As frentes se encontram antes da conferência única de produção.
const paralelosOficina=[
 {id:'lona-armada',nome:'Lona e estrutura',
  passos:['serralheria','impressao','acabamento','letras'],
  depende:[[],[],[1],[0,2]],
  componentes:['Estrutura','Lona','Lona','Conjunto']},
 {id:'lona-perfis',nome:'Lona com compra de perfis',
  passos:['compras','recebimento','estoque','serralheria','impressao','acabamento','letras'],
  depende:[[],[0],[1],[2],[],[4],[3,5]],
  componentes:['Perfis','Perfis','Perfis','Estrutura','Lona','Lona','Conjunto']},
 {id:'fachada',nome:'Fachada com impressão',
  passos:['serralheria','pintura','router','acm','impressao','acabamento','letras'],
  depende:[[],[0],[],[2],[],[4],[1,3,5]],
  componentes:['Estrutura','Estrutura','Revestimento','Revestimento','Impressão','Impressão','Conjunto']},
 {id:'luminoso',nome:'Letras iluminadas',
  passos:['router','corpo','pintura','acrilicos','router','montagem-letras','eletrica','letras'],
  depende:[[],[0],[1],[],[],[2,3,4],[5],[6]],
  componentes:['Corpo','Corpo','Corpo','Face','Fundo','Letra','Letra','Conjunto']},
 {id:'display',nome:'Display com adesivo',
  passos:['acrilicos','impressao','recorte','letras'],
  depende:[[],[],[1],[0,2]],componentes:['Base','Adesivo','Adesivo','Conjunto']},
 {id:'fachada-led',nome:'Fachada ACM com letras iluminadas',
  passos:['serralheria','pintura','router','acm','router','corpo','pintura','acrilicos','router','montagem-letras','eletrica','letras'],
  depende:[[],[0],[],[2],[],[4],[5],[],[],[6,7,8],[9],[1,3,10]],
  componentes:['Estrutura','Estrutura','Revestimento','Revestimento','Corpo','Corpo','Corpo','Face','Fundo','Letra','Letra','Conjunto']}
];
const passosOficina=[
 ['impressao','Impressão','Imprimir','impressao','impressao'],
 ['recorte','Recorte digital','Recortar na plotter','impressao','recorte'],
 ['router','Corte','Cortar ou usinar','router','corte'],
 ['uv','Brindes','Personalizar brindes','uv','brindes'],
 ['acabamento','Acabamento','Dar acabamento'],
 ['serralheria','Serralheria','Preparar estrutura'],
 ['pintura','Pintura','Pintar e secar'],
 ['letras','Montagem interna','Montar internamente'],
 ['soldagem','Soldagem de letras','Soldar letras','letras'],
 ['montar-letras','Montagem de letras','Montar letras','letras'],
 ['acrilico','Acrílicos','Preparar acrílicos','router','corte'],
 ['portas','Portas','Montar portas'],
 ['externo','Acabamento externo','Executar acabamento externo'],
 ['acm','Fabricação de ACM','Dobrar e preparar ACM'],
 ['acrilicos','Peças de acrílico','Fabricar peças de acrílico'],
 ['corpo','Corpo de letra','Dobrar e soldar corpo'],
 ['montagem-letras','Unir corpo, face e fundo','Montar letras por posição'],
 ['eletrica','Elétrica e testes','Integrar iluminação e testar'],
 ['medicao','Medição','Validar medidas em campo'],
 ['arte','Projeto e arte','Preparar projeto e arquivos','projetos'],
 ['estoque','Almoxarifado','Conferir e separar material','suprimentos'],
 ['compras','Compras','Providenciar material faltante'],
 ['terceiro','Terceirização','Acompanhar serviço externo'],
 ['recebimento','Recebimento','Conferir o recebimento'],
 ['amostra','Amostra do brinde','Validar amostra','uv'],
 ['kit','Montar kits','Montar e identificar kits','uv']
].map(([id,nome,operacao,setorId=id,uso=''])=>({id,nome,operacao,setorId,uso}));
for(const op of passosOficina){
 if(['compras','recebimento','estoque','medicao','arte','amostra','terceiro'].includes(op.id))op.preparacao=true;
}
const saidasOficina=[
 {id:'pronto',nome:'Pronto no setor',fim:[]},
 {id:'entrega',nome:'Entrega sem instalação',fim:[['expedicao','Embalar e conferir expedição'],['entrega','Confirmar entrega ao cliente']]},
 {id:'retirada',nome:'Retirada pelo cliente',fim:[['triagem','Aguardar retirada pelo cliente']]},
 {id:'instalacao',nome:'Instalação',fim:[['instalacao','Programar instalação'],['instalacao','Instalar no local'],['instalacao','Conferir instalação',true]]}
];
function sequenciaDoItem(c){
 const {passos}=c;
 exigir(Array.isArray(passos)&&passos.length>=1&&passos.length<=16,'Escolha entre uma e dezesseis operações.');
 const paralelo=c.paralelo===undefined?null:obter(paralelosOficina,c.paralelo);
 if(paralelo)exigir(passos.length===paralelo.passos.length&&passos.every((x,i)=>x===paralelo.passos[i]),'Confira as frentes e os componentes do roteiro.');
 const lista=passos.map((id,i)=>{
  const op=obter(passosOficina,id);
  exigir(!i||id!==passos[i-1],'A mesma operação aparece duas vezes seguidas.');
  return {setorId:op.setorId,nome:op.operacao,grupo:'Produção',recurso:!!op.uso,usoRecurso:op.uso,conferencia:false,
   ...(paralelo?{componente:paralelo.componentes[i],depende:paralelo.depende[i]}:{})};
 });
 exigir(!obter(passosOficina,passos.at(-1)).preparacao,'Inclua uma operação de produção antes da conferência.');
 const saida=obter(saidasOficina,c.saida),local=lista.at(-1).setorId;
 lista.push({setorId:local,nome:'Conferir produção',grupo:'',recurso:false,conferencia:true});
 for(const [setorId,nome,conferencia=false] of saida.fim){
  lista.push({setorId,nome,grupo:'',recurso:false,conferencia,saida:saida.id});
 }
 return lista.map((op,i)=>({...op,depende:op.depende??(i?[i-1]:[])}));
}
function programarCaminho(s,o,c){
 exigir(s.piloto&&!o.liberada&&!o.bloqueada,'Confira o piloto, a origem e a liberação da O.S.');
 const i=obter(o.itens,c.itemId),lista=sequenciaDoItem(c);
 const existentes=s.tarefas.filter(t=>t.osId===o.id&&t.estado!=='cancelada');
 exigir(!existentes.length||o.caminhos?.length,'Esta ordem já possui um roteiro.');
 exigir(!existentes.some(t=>t.itemId===i.id),'Este item já tem um caminho. Confira o roteiro.');
 exigir(existentes.length+lista.length<=100,'Limite de etapas da ordem atingido.');
 const criadas=[];
 for(const {depende,...op} of lista){
  obter(destinosDoRoteiro(s),op.setorId);
  const t={...op,id:crypto.randomUUID(),osId:o.id,itemId:i.id,qtd:i.qtd,lote:'',estado:'prevista',passagens:[],
   dependencias:depende.map(k=>criadas[k]),prioridade:false,prazo:o.prazo,duracao:60};
  s.tarefas.push(t);criadas.push(t.id);
 }
 (o.caminhos??=[]).push({itemId:i.id,passos:[...c.passos],saida:c.saida,...(c.paralelo?{paralelo:c.paralelo}:{})});
}
function conferirCaminhos(o,tarefas){
 exigir(o.caminhos.length===o.itens.length&&tarefas.every(t=>o.itens.some(i=>i.id===t.itemId)),'Defina o caminho de cada item antes de liberar.');
 for(const i of o.itens){
  const c=o.caminhos.find(x=>x.itemId===i.id);
  exigir(c,'Há um item sem caminho.');
  const previsto=sequenciaDoItem(c),tt=tarefas.filter(t=>t.itemId===i.id);
  exigir(tt.length===previsto.length&&tt.every((t,k)=>{
   const p=previsto[k];
   return t.qtd===i.qtd&&(t.movimentos?.[0]?.origem||t.setorId)===p.setorId&&t.grupo===p.grupo&&
    t.conferencia===p.conferencia&&t.recurso===p.recurso&&t.saida===p.saida&&t.nome===p.nome&&
    t.componente===p.componente&&t.dependencias.length===p.depende.length&&p.depende.every((v,n)=>t.dependencias[n]===tt[v].id);
  }),'O caminho do item mudou. Confira as etapas e a conferência.');
 }
}
function conferirPiloto(s,o){
 const tarefas=s.tarefas.filter(t=>t.osId===o.id&&t.estado!=='cancelada');
 if(o.caminhos?.length)return conferirCaminhos(o,tarefas);
 const etapas=[['impressao','Produção',true,false],['acabamento','Produção',false,false],['acabamento','',false,true]];
 exigir(o.itens.length===1&&tarefas.length===3&&tarefas.every((t,i)=>{
  const [setor,grupo,recurso,confere]=etapas[i];
  return (t.movimentos?.[0]?.origem||t.setorId)===setor&&t.grupo===grupo&&t.recurso===recurso&&t.conferencia===confere&&t.itemId===o.itens[0].id&&
    t.qtd===o.itens[0].qtd&&t.dependencias.length===(i?1:0)&&(!i||t.dependencias[0]===tarefas[i-1].id);
 }),'Use o roteiro do piloto com impressão, acabamento e conferência.');
}
function rota(s,c,ctx){
 if(c.tipo==='os.abrir'){
  const p=obter(s.pedidos,c.pedidoId);
  exigir(p.empresa===s.empresa&&p.origemId&&p.itens.length&&p.itens.every(i=>i.id&&i.qtd>0)&&seq(p.itens.map(i=>i.id))&&!p.bloqueada,'A origem da O.S. exige conferência.');
  exigir(!s.os.some(o=>o.origemId===p.origemId),'Esta ordem já está no quadro.');
  s.os.push({...p,id:crypto.randomUUID(),liberada:false,criada:ctx.agora});return;
 }
 const o=obter(s.os,c.osId);exigir(!o.encerrada,'Ordem já encerrada.');
 if(c.tipo==='os.liberar'){
  if(s.piloto)conferirPiloto(s,o);
  exigir(!o.bloqueada&&c.dossie===true&&c.medicao===true&&c.comercial===true&&c.tecnica===true&&c.diretoria===true,'Faltam conferências de liberação.');
  exigir(!o.liberada&&o.itens.every(i=>s.tarefas.some(t=>t.osId===o.id&&t.itemId===i.id&&!final(t))),'Defina o roteiro de cada item.');
  validarGrafo(s,o);o.liberada=true;o.liberadaEm=ctx.agora;o.liberadaPor=ctx.id;
  o.validacoes={por:ctx.id,em:ctx.agora,revisao:o.revisao,dossie:c.dossie,medicao:c.medicao,comercial:c.comercial,tecnica:c.tecnica,diretoria:c.diretoria};
  return;
 }
 if(c.tipo==='os.fechar'){
  const todos=s.tarefas.filter(t=>t.osId===o.id&&t.estado!=='cancelada');
  exigir(o.liberada&&!o.bloqueada&&todos.length&&todos.every(t=>final(t)&&!t.pendente&&!t.revisar),'Há tarefas em aberto.');
  for(const item of o.itens){
   const lote=todos.filter(t=>t.itemId===item.id);
   const verificadas=lote.filter(t=>t.conferencia&&!lote.some(u=>u.conferencia&&u.dependencias.includes(t.id)));
   const externas=lote.filter(t=>t.grupo==='Instalação');
   for(const partes of [verificadas,...(externas.length?[externas]:[])]){
    exigir(partes.reduce((n,t)=>n+t.qtd,0)===item.qtd,'A quantidade conferida ou instalada deve corresponder ao item.');
    exigir(partes.length===1||partes.every(t=>t.lote)&&seq(partes.map(t=>t.lote)),'Identifique os lotes sem repetir a posição.');
   }
   exigir(verificadas.every(t=>t.dependencias.some(id=>lote.some(a=>a.id===id))),'Vincule a conferência à produção do item.');
  }
  const vv=s.visitas.filter(v=>v.osId===o.id&&!v.cancelada);
  exigir(vv.every(visitaFechada)&&todos.filter(t=>t.grupo==='Instalação').every(t=>vv.some(v=>v.id===t.visitaId&&v.tarefas.includes(t.id))),'Há visitas sem conferência, aceite ou retorno.');
  exigir(c.aceite===true&&c.devolucoes===true,'Confira aceite e devoluções.');
  o.aceiteFinal={por:ctx.id,em:ctx.agora,aceite:c.aceite,devolucoes:c.devolucoes};o.encerrada=ctx.agora;return;
 }
 if(c.tipo==='os.caminho'){
  programarCaminho(s,o,c);
 }else if(c.tipo==='os.roteiro'){
  exigir(!o.caminhos?.length,'Use o caminho por item desta O.S.');
  if(o.liberada)exigir(c.confirmarRevisao===true,'Confirme a revisão do roteiro em andamento.');
  exigir(Array.isArray(c.etapas)&&c.etapas.length&&c.etapas.length<=100,'Selecione de uma a cem etapas.');
  const nomes=new Map(c.etapas.map(e=>[e.chave,crypto.randomUUID()]));
  exigir(nomes.size===c.etapas.length,'Etapa repetida.');
  for(const e of c.etapas){
   const t=etapa(s,o,{...e,id:nomes.get(e.chave),dependencias:originais(e.dependencias||[]).map(k=>nomes.get(k)||k)});
   s.tarefas.push(t);
  }
  if(s.piloto)conferirPiloto(s,o);
 }else{
  const t=obter(s.tarefas,c.id);
  exigir(t.osId===o.id&&t.estado==='prevista'&&!t.visitaId&&!t.materialId&&!s.pranchas.some(p=>p.tarefas?.includes(t.id)),'A etapa já recebeu serviço ou prancha.');
  if(o.liberada)exigir(c.confirmarRevisao===true,'Confirme a revisão do roteiro em andamento.');
  if(c.tipo==='os.retirar'){exigir(!s.tarefas.some(a=>a.dependencias.includes(t.id)&&!final(a)),'Ajuste primeiro as dependências.');t.estado='cancelada'}
  else if(c.tipo==='os.dependencias')t.dependencias=originais(c.dependencias);
  else exigir(false,'Comando desconhecido.');
 }
 validarGrafo(s,o);o.revisao=(o.revisao||0)+1;
}
function materiais(s,c,ctx){
 const t=obter(s.tarefas,c.tarefaId);exigir(!final(t),'Operação encerrada.');
 if(c.tipo==='material.reservar'){
  exigir(texto(c.nome)&&texto(c.codigo),'Material sem identificação.');
  const demanda=n(c.demanda),estoque=n(c.estoque,0),codigo=texto(c.codigo,60);
  exigir(!s.materiais.some(m=>m.tarefaId===t.id&&m.codigo===codigo),'Material já vinculado ao cartão.');
  const reservadoOutros=s.materiais.filter(a=>a.codigo===codigo&&!s.tarefas.some(t=>t.id===a.tarefaId&&final(t))).reduce((acc,m)=>acc+m.reservado,0);
  const compra=calcularCompra({demanda,estoque,reservadoOutros});
  const id=crypto.randomUUID();
  t.materiais=[...(t.materiais||[t.materialId].filter(Boolean)),id];t.materialId=t.materiais[0];
  s.materiais.push({id,codigo,nome:texto(c.nome),demanda,reservado:compra.reservado,emPedido:0,falta:compra.falta,movimentos:[],tarefaId:t.id,osId:t.osId});
  return;
 }
 const m=obter(s.materiais,c.materialId||t.materialId),qtd=n(c.qtd);exigir(m.tarefaId===t.id,'Material fora da operação.');
 const ref=texto(c.referencia,80);
 exigir(ref&&!s.materiais.some(a=>a.movimentos.some(b=>b.ref===ref&&b.tipo===c.tipo)),'Referência da linha ausente ou já utilizada.');
 if(c.tipo==='material.pedido'){
  exigir(qtd<=m.falta-m.emPedido,'Pedido excede a falta líquida.');
  m.emPedido+=qtd;m.fornecedor=texto(c.fornecedor);m.previsao=texto(c.previsao,10);
 }else{
  exigir(c.tipo==='material.receber'&&c.conferido===true&&qtd<=m.emPedido,'Confira a remessa e o saldo.');
  m.emPedido-=qtd;m.reservado+=qtd;m.falta-=qtd;
 }
 m.movimentos.push({em:ctx.agora,por:ctx.id,tipo:c.tipo,qtd,ref,fornecedor:m.fornecedor,previsao:m.previsao});
}
// A transferência de responsabilidade é diferente da conclusão de uma etapa.
// O piloto só permite trabalhar nos postos habilitados. Os demais setores recebem
// encaminhamentos para acompanhamento do PCP, sem criar permissões de execução.
function destinosDoQuadro(s){
 return s.piloto?setores:s.setores;
}
function moverCartao(s,c,ctx){
 exigir(!ctx.posto&&(ctx.pcp||ctx.gestao),'Somente PCP ou gestão podem mover cartões.',403);
 const t=obter(s.tarefas,c.id),o=obter(s.os,t.osId);
 exigir(t.osId===c.osId&&t.setorId===c.origem,'O cartão mudou de setor. Atualize o quadro.',409);
 exigir(!o.encerrada&&!o.bloqueada&&!final(t)&&!t.revisar,'A ordem ou etapa não permite mudança de setor.');
 exigir(!t.retrabalho&&!t.pendente&&!t.corrigido&&!t.refazer,'Conclua a tratativa do retrabalho antes de mover.');
 exigir(!t.saida,'O destino de saída pertence ao caminho do item.');
 exigir(!s.piloto||!filasDoRoteiro.some(k=>k.id===t.setorId),'Fila exclusiva de planejamento.');
 exigir(!t.visitaId&&!t.equipeId&&t.grupo!=='Instalação','Ajuste a equipe na programação da instalação.');
 const destino=obter(destinosDoQuadro(s),c.destino);
 exigir(destino.id!==t.setorId,'Escolha outro setor.');
 const anterior=t.passagens.at(-1);
 if(anterior&&anterior.saida==null){
  anterior.saida=ctx.agora;
  for(const b of anterior.bloqueios)if(b.ate==null)b.ate=ctx.agora;
 }
 // Versões anteriores não registravam o setor em cada passagem.
 for(const p of t.passagens)p.setorId??=t.setorId;
 t.movimentos??=[];
 t.movimentos.push({origem:t.setorId,destino:destino.id,em:ctx.agora,por:ctx.id,
  maquinaId:t.maquinaId||'',pessoaId:t.pessoaId||'',evento:c.evento});
 t.setorId=destino.id;delete t.usoRecurso;
 t.maquinaId='';t.pessoaId='';delete t.filaMaquina;
 // Não transportar alocação, habilitação ou aceite de arte de outro setor.
 t.revisaoSetor=(t.revisaoSetor||0)+1;
 o.revisao=(o.revisao||0)+1;
}
function distribuir(s,c,ctx){
 exigir(!ctx.posto&&(ctx.gestao||ctx.pcp),'Somente o PCP e a gestão podem distribuir.',403);
 const t=obter(s.tarefas,c.id),o=obter(s.os,t.osId);
 exigir(t.osId===c.osId&&t.setorId===c.origem&&(t.maquinaId||'')===c.anterior,'A fila mudou. Atualize o quadro.',409);
 exigir(!o.encerrada&&!o.bloqueada&&!final(t)&&!t.visitaId&&!t.equipeId&&t.grupo!=='Instalação'&&!t.retrabalho&&!t.revisar&&!t.pendente&&!t.corrigido&&!t.refazer&&!t.conferencia,'Etapa indisponível para a fila.');
 exigir(!s.piloto||['impressao','router','uv'].includes(t.setorId),'Escolha uma etapa de Impressão, Corte ou Brindes.');
 exigir(typeof c.destino==='string'&&c.destino!==(t.maquinaId||''),'Escolha outra fila.');
 const de=s.maquinas.find(k=>k.id===t.maquinaId)?.nome||'A distribuir';
 const maquina=c.destino?obter(s.maquinas,c.destino):null;
 const para=maquina?maquina.nome:'A distribuir';
 if(s.piloto&&['router','uv'].includes(t.setorId)){
  // Corte e Brindes só recebem programação. Não concede execução no posto.
  const uso=t.setorId==='uv'?'brindes':'corte';
  exigir(!maquina||(maquina.uso===uso&&maquina.disponivel&&maquina.setores.includes(t.setorId)&&c.compatibilidade===true),'Confira o equipamento do setor e a compatibilidade com o material.');
  t.maquinaId=c.destino;t.filaMaquina=ctx.agora;t.pessoaId='';
  return {de,para};
 }
 if(s.piloto&&maquina){
  exigir(['recorte','impressao'].includes(maquina.uso),'Equipamento fora de Impressão.');
  if(maquina.uso==='recorte'&&t.usoRecurso!=='recorte'){
   exigir(c.recorte===true&&(t.movimentos?.[0]?.origem||t.setorId)==='acabamento','Use um cartão de acabamento destinado ao recorte. A impressão exige uma impressora.');
  }
  if(t.usoRecurso==='recorte')exigir(maquina.uso==='recorte','Use uma plotter nesta etapa de recorte.');
  if((t.usoRecurso||'impressao')!==maquina.uso)t.revisaoSetor=(t.revisaoSetor||0)+1;
  t.usoRecurso=maquina.uso;
 }
 if(c.destino){
  exigir(!!c.pessoaId,'Escolha um operador habilitado.');
  exigir(s.acessos.some(a=>a.executar&&a.pessoaId===c.pessoaId&&a.setorId===t.setorId&&vigente(a,ctx.agora)&&(!a.maquinaId||a.maquinaId===c.destino)&&(!a.tarefaId||a.tarefaId===t.id)&&!a.equipeId),'Confira a permissão do operador para esta máquina.');
 }
 // Reutiliza a validação do posto, sem permitir mudanças de prioridade ou instrução.
 operacao(s,{tipo:'atribuir',id:t.id,maquinaId:c.destino,pessoaId:c.destino?c.pessoaId:'',compatibilidade:c.compatibilidade,prioridade:t.prioridade,instrucao:t.instrucao},ctx,true);
 return {de,para};
}
function operacao(s,c,ctx,distribuicao=false){
 const t=obter(s.tarefas,c.id),o=obter(s.os,t.osId);
 if(c.tipo==='reaproveitar'){
  exigir(!ctx.posto&&ctx.pcp&&t.revisar&&!o.encerrada&&liberada(s,t)&&texto(c.parecer),'Exige prancha aprovada e referência do parecer técnico.');
  t.parecer={parecer:texto(c.parecer),por:ctx.id,em:ctx.agora};t.revisar=false;return;
 }
 exigir(!final(t)&&!o.encerrada,'Operação encerrada.');
 if(ctx.posto){
  const pessoaAtual=perfil(s,{id:ctx.id},ctx.agora,obter(s.terminais,ctx.terminalId));
  exigir(pessoaAtual.tarefas.includes(t.id),'Ação fora do seu posto.',403);
  exigir(['finalizar','retrabalho'].includes(c.tipo)&&(t.conferencia?pessoaAtual.conferir:pessoaAtual.executar).includes(t.id),'Ação fora do seu posto.',403);
  exigir(!c.posicao||t.lote===c.posicao,'Use a posição atribuída ao posto.');
 }else exigir((ctx.pcp||distribuicao&&ctx.gestao&&c.tipo==='atribuir')&&!['finalizar','retrabalho'].includes(c.tipo),'Use o posto designado para executar o serviço.',403);
 switch(c.tipo){
 case 'atribuir':{
  exigir(!s.piloto||s.setores.some(k=>k.id===t.setorId),'Setor de acompanhamento. Sem posto de execução no piloto.');
  const p=c.pessoaId&&pessoa(s,c.pessoaId);
  const m=c.maquinaId&&obter(s.maquinas,c.maquinaId);
  if(m&&s.piloto)exigir(!t.conferencia,'A conferência precisa de uma pessoa, sem máquina.');
  if(m&&s.piloto)exigir(m.uso===(t.usoRecurso||'impressao'),'Confira a operação. Impressão e recorte exigem máquinas diferentes.');
  if(m)exigir(m.disponivel&&m.setores.includes(t.setorId)&&(!m.largura||!t.largura||m.largura>=t.largura)&&c.compatibilidade===true,'Confirme máquina, material e perfil.');
  if(p&&m)exigir(s.qualificacoes.some(a=>a.pessoaId===p.id&&a.recurso===m.id&&vigente(a,ctx.agora)),'Operador sem habilitação para a máquina.');
  if(t.visitaId||t.grupo==='Instalação')exigir(!p&&!m,'A equipe está na programação da visita.');
  if(t.maquinaId!==(m?.id||''))t.filaMaquina=ctx.agora;
  t.pessoaId=p?.id||'';t.maquinaId=m?.id||'';t.prioridade=c.prioridade===true;t.instrucao=texto(c.instrucao,600);break;
 }
 case 'reter':exigir(!t.retrabalho&&!t.corrigido&&!t.bloqueio&&texto(c.motivo),'Informe o impedimento.');t.bloqueio=texto(c.motivo);t.responsavel=texto(c.responsavel,90);break;
 case 'liberar':exigir(t.bloqueio&&!t.retrabalho&&!t.corrigido,'Verifique a ocorrência.');t.bloqueio='';t.responsavel='';break;
 case 'retrabalho':reprovar(s,t,c,ctx);break;
 case 'corrigir':{
  exigir(t.retrabalho&&texto(c.causa),'Registre a tratativa.');
  const p=t.passagens.at(-1);p.saida=ctx.agora;
  for(const b of p.bloqueios)if(!b.ate)b.ate=ctx.agora;
  p.ocorrencia={...t.retrabalho,causa:texto(c.causa),analista:ctx.id};
  if(t.retrabalho.qtd<t.qtd){
   exigir(texto(c.unidades)&&c.restanteConferido===true,'Identifique as posições e confira o restante do lote.');
   validarPosicoes(t,c);p.ocorrencia.posicao=texto(c.unidades);
   p.ocorrencia.restanteConferido=t.qtd-t.retrabalho.qtd;
  }
  if(c.origem){exigir(obter(s.tarefas,c.origem).osId===t.osId,'Origem fora desta ordem.');p.ocorrencia.origem=c.origem}
  t.refazer=t.retrabalho.qtd;t.pendente=true;t.retrabalho=null;t.bloqueio='';
  t.passagens.push({entrada:ctx.agora,bloqueios:[]});break;
 }
 case 'reconferir':exigir(t.pendente&&t.corrigido&&ctx.id!==t.corrigido.por,'É necessária outra pessoa para reconferir a correção.');t.pendente=false;t.por=t.corrigido.por;t.reinspecao={por:ctx.id,em:ctx.agora};t.corrigido=null;t.bloqueio='';t.refazer=0;
  t.estado='concluida';t.fim=ctx.agora;t.passagens.at(-1).saida=ctx.agora;
  for(const b of t.passagens.at(-1).bloqueios)if(!b.ate)b.ate=ctx.agora;
  break;
 case 'finalizar':{
  exigir(!c.osId||t.osId===c.osId,'A O.S. do cartão mudou. Atualize o quadro.',409);
  exigir(t.estado==='fila'&&!motivo(s,t,ctx.agora)&&!t.retrabalho,'Tarefa bloqueada. Consulte o PCP.');
  if(t.maquinaId)exigir(t.pessoaId&&s.qualificacoes.some(a=>a.pessoaId===t.pessoaId&&a.recurso===t.maquinaId&&vigente(a,ctx.agora)),'Falta operador habilitado.');
  if(t.conferencia)exigir(!t.dependencias.some(k=>obter(s.tarefas,k).por===ctx.id),'A conferência requer outra pessoa.');
  if(t.pendente){t.corrigido={em:ctx.agora,por:ctx.id};t.bloqueio='Reinspeção independente';break}
  t.estado='concluida';t.por=ctx.id;t.fim=ctx.agora;t.passagens.at(-1).saida=ctx.agora;break;
 }
 default:exigir(false,'Operação desconhecida.');
 }
}
export function aplicar(antes,c,ctx){
 exigir(c&&typeof c.tipo==='string'&&typeof c.evento==='string'&&/^[\w:-]{8,90}$/.test(c.evento),'Comando sem identificador.');
 if(antes.eventos.some(e=>e.id===c.evento&&e.por===ctx.id))return antes;
 exigir(c.versaoFluxo===antes.versao,'O quadro mudou. Atualize antes de continuar.',409);
 const s=structuredClone(antes);recalcular(s,ctx.agora);
 if(s.piloto){
  exigir(!/^(visita\.|material\.|os\.(retirar|dependencias|fechar)$)/.test(c.tipo)&&!c.campo&&
   (!c.tipo.startsWith('jpg.')||!c.grupo||c.grupo==='Produção')&&
   (c.tipo!=='recurso'||(c.classe==='maquina'&&Array.isArray(c.setores)&&c.setores.every(k=>['impressao','router','uv'].includes(k)))),
   'Piloto restrito a Impressão e Acabamento.',403);
 }
 let trocaFila;
 if(c.tipo.startsWith('jpg.')){
  exigir(!ctx.posto,'Acesso restrito.',403);
  const ok=s.tarefas.filter(t=>t.grupo&&liberada(s,t));
  alterarPranchas(s,c,ctx);
  for(const t of ok)if(t.estado==='concluida'&&!liberada(s,t)&&!obter(s.os,t.osId).encerrada&&!s.visitas.some(v=>v.id===t.visitaId&&v.aceite))t.revisar=true;
 }else if(c.tipo.startsWith('visita.')){
  exigir(!ctx.posto&&(ctx.pcp||ctx.gestao),'Acesso restrito.',403);
  if(c.tipo==='visita.programar')exigir(ctx.pcp,'Só o PCP programa a visita.',403);
  if(c.tipo==='visita.saida'){
   const v=obter(s.visitas,c.id);
   for(const id of v.tarefas){const t=obter(s.tarefas,id);exigir(!s.materiais.some(m=>m.tarefaId===id&&m.falta)&&!t.revisar&&!t.dependencias.some(d=>obter(s.tarefas,d).revisar),'Confira revisão e materiais antes da saída.')}
  }
  const vinculos=s.tarefas.filter(t=>t.grupo==='Instalação'&&liberada(s,t)).map(t=>[t.id,t.visitaId,t.equipeId]);
  alterarVisitas(s,c,ctx,liberada);
  if(c.tipo==='visita.impedimento'){
   const t=obter(s.tarefas,c.tarefaId),p=t.passagens.at(-1);
   if(p){p.saida=ctx.agora;p.impedimento=c.motivo;for(const b of p.bloqueios)if(!b.ate)b.ate=ctx.agora}
  }
  for(const [id,v,e] of vinculos){const t=obter(s.tarefas,id);exigir(t.visitaId===v&&t.equipeId===e,'Revogue a liberação da prancha antes de trocar de destino.')}
 }else if(/^(posto|acesso)\./.test(c.tipo))acesso(s,c,ctx);
 else if(c.tipo.startsWith('os.')){exigir(ctx.pcp,'Somente o PCP edita roteiros.',403);rota(s,c,ctx)}
 else if(c.tipo.startsWith('material.')){exigir(ctx.pcp,'Somente o PCP altera reservas do piloto.',403);materiais(s,c,ctx)}
 else if(c.tipo==='recurso'){
  exigir(ctx.gestao,'Somente a gestão.',403);
  const m=obter(c.classe==='maquina'?s.maquinas:s.veiculos,c.id);
  const setores=c.classe==='maquina'?originais(c.setores):[];
  if(s.piloto)exigir(setores.every(k=>k===(m.uso==='corte'?'router':m.uso==='brindes'?'uv':'impressao')),'Escolha o setor do Patrimônio.');
  setores.forEach(k=>obter(destinosDoQuadro(s),k));
  m.setores=setores;m.disponivel=!!c.disponivel;
  s.recursos=trocar(s.recursos||[],{id:m.id,setores,disponivel:m.disponivel,em:ctx.agora,por:ctx.id},'id');
 }
 else if(c.tipo==='limite'){exigir(ctx.pcp,'Somente o PCP.',403);s.limites[obter(s.setores,c.setorId).id]=n(c.horas,1,8760)}
 else if(c.tipo==='mover')moverCartao(s,c,ctx);
 else if(c.tipo==='distribuir')trocaFila=distribuir(s,c,ctx);
 else operacao(s,c,ctx);
 recalcular(s,ctx.agora);
 s.versao++;
 s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
 const a=s.tarefas.find(t=>t.id===(c.id||c.tarefaId));
 s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:ctx.terminalId||'',acao:c.tipo,...(trocaFila||{}),...(c.tipo==='mover'?{origem:c.origem,destino:c.destino,tarefaId:a.id}:{}),alvo:c.tipo==='os.caminho'?texto('Item '+c.itemId+' · '+(c.paralelo?'Em paralelo · '+obter(paralelosOficina,c.paralelo).nome+' → '+obter(saidasOficina,c.saida).nome:c.passos.map(id=>obter(passosOficina,id).nome).concat(obter(saidasOficina,c.saida).nome).join(' → ')),550):texto(a?.nome||c.id||c.osId||c.pessoaId||c.setorId||c.nome||c.visita?.nome,100),osId:a?.osId||texto(c.osId),versao:s.versao});
 return s;
}

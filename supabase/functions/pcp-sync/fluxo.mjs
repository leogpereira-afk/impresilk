import {projetarProdutos,registrarReferencia} from './produtos209.mjs';
import {controle214} from './controle214.mjs';
import {design215,concederDesign215,visaoDesign215,referencia215} from './design215.mjs';
import {assinatura215,passagem215,vinculo215} from './trilha215.mjs';
import {setores214,instalacao214} from './setores214.mjs';
import {area210,compativel210,grupoMaquina210} from './oficina210.mjs';
import {passosOficina,organizacao210,catalogo,rascunho,alterarEstrutura,impacto} from './estrutura.mjs';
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
 const gestao=user.papel==='admin',pcp=user.papel==='pcp'||(gestao&&s.piloto===true&&user.planejaTambem===true);
 const aprov=s.aprovadores.find(a=>a.pessoaId===id&&vigente(a,agora));
 if(s.piloto&&!gestao&&!pcp&&!aprov){
  const osDesign215=design215(s,id);
  if(osDesign215.length){
   const p=pessoa(s,id);
   return {id,nome:p.nome,funcao:'Design',posto:false,pcp:false,gestao:false,aprova:false,design:true,osDesign215,escopo:[],tarefas:[],agora};
  }
 }
 if(aprov||gestao||pcp)pessoa(s,id);
 exigir(gestao||pcp||aprov,'Acesso ao fluxo não autorizado.',403);
 return {id:id||user.sub,nome:user.nome||user.sub,funcao:aprov?.funcao||(gestao?(pcp?'Gestão e PCP':'Gestão'):'PCP'),posto:false,pcp,gestao,aprova:!!aprov,escopo:aprov?.setores||[],tarefas:[],agora};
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
// Uma revisão atravessa inclusive cartões intermediários já concluídos.
// Índice transitivo local a cada leitura ou recálculo, sem estado persistente.
function revisoesPendentes220(s){
 const seguintes=new Map(),fila=s.tarefas.filter(t=>t.revisar).map(t=>t.id),retidas=new Set();
 if(!fila.length)return retidas;
 for(const t of s.tarefas)for(const id of t.dependencias){
  if(!seguintes.has(id))seguintes.set(id,[]);
  seguintes.get(id).push(t.id);
 }
 for(let i=0;i<fila.length;i++)for(const id of seguintes.get(fila[i])||[]){
  if(retidas.has(id))continue;
  retidas.add(id);fila.push(id);
 }
 return retidas;
}
// Uma correção só vale para os arquivos e os selos usados pelo operador.
// Reabre a passagem, sem duplicar item ou perder o registro anterior.
function destinosCorrecao220(s,t){
 return JSON.stringify(s.pranchas.filter(p=>p.ativa&&p.osId===t.osId&&p.itemId===t.itemId&&p.tarefas.includes(t.id))
  .map(p=>JSON.stringify([p.id,p.revisao,p.selos?.[t.id]?.referencia])).sort());
}
function correcaoValida220(s,t){
 if(!t.grupo)return true;
 if(!liberada(s,t))return false;
 if(!s.piloto)return true;
 const assinatura=t.conclusao215?.jpgs;
 const atuais=s.pranchas.filter(p=>p.ativa&&p.osId===t.osId&&p.itemId===t.itemId&&p.tarefas.includes(t.id));
 return Array.isArray(assinatura)&&assinatura.length===atuais.length&&atuais.every(p=>assinatura.some(a=>
  a.id===p.id&&a.revisao===p.revisao&&a.referencia===p.selos?.[t.id]?.referencia));
}
// Somente ao alterar o JPG aprovado desse cartão, nunca ao consultar,
// recalcular um prazo ou gravar um pedido vizinho.
function reverCorrecao220(s,t,agora){
 if(!s.piloto||!t.pendente||!t.corrigido||!t.grupo||final(t))return;
 const ultima=t.passagens.at(-1);
 if(ultima){
  ultima.saida=agora;
  for(const b of ultima.bloqueios)if(!b.ate)b.ate=agora;
  ultima.revisaoJpg220={em:agora,correcao:t.corrigido};
 }
 t.corrigido=null;delete t.conclusao215;
 if(t.bloqueio==='Reinspeção independente')t.bloqueio='';
}
const nomeEtapa213=t=>t.componente?t.componente+' / '+t.nome:t.nome;
// O motor usa apenas o primeiro bloqueio, como antes. A gestão percorre a
// mesma sequência para explicar as pendências simultâneas sem mover a fila.
export function motivo(s,t,agora=Date.now(),retidas=revisoesPendentes220(s)){
 return impedimentos213(s,t,agora,false,retidas).next().value||'';
}
function* impedimentos213(s,t,agora,detalhar,retidas,indice){
 const os=indice?indice.os(t.osId):obter(s.os,t.osId);
 if(os.bloqueada){yield 'Origem ou identidade em revisão';return}
 if(!os.liberada)yield 'PCP deve liberar o roteiro';
 const faltam=t.dependencias.map(id=>indice?indice.tarefa(id):obter(s.tarefas,id)).filter(d=>d.estado!=='concluida');
 if(faltam.length){
  if(detalhar)for(const d of faltam)yield 'Aguarda '+nomeEtapa213(d);
  else yield 'Aguarda '+faltam.map(nomeEtapa213).join(', ');
 }
 if(retidas.has(t.id))yield 'Aguarda revisão de uma etapa anterior';
 if(t.saida){
  yield t.saida==='entrega'?'Saída planejada. Sem confirmação de entrega.':t.saida==='retirada'?'Aguardando retirada. Sem confirmação de entrega.':'Encaminhado à programação. Sem confirmação de instalação.';
  return;
 }
 if(s.piloto&&!s.setores.some(k=>k.id===t.setorId)){yield 'Encaminhado para acompanhamento. Execução fora do piloto';return}
 if(t.revisar)yield 'PCP deve decidir sobre a peça anterior';
 if(t.bloqueio)yield t.bloqueio;
 if(t.pessoaId&&!s.pessoas.some(p=>p.id===t.pessoaId&&p.ativo))yield 'Verificar vínculo no RH';
 if(t.grupo&&!(indice?indice.aprovada(t):liberada(s,t)))yield 'Aguarda JPG aprovado para este posto';
 for(const id of t.materiais||[t.materialId].filter(Boolean)){
  const m=obter(s.materiais,id);
  if(m.reservado<m.demanda)yield 'Falta material de '+m.nome;
 }
 if(t.grupo==='Instalação'){
  const v=s.visitas.find(v=>v.id===t.visitaId&&v.tarefas.includes(t.id)&&v.equipeId===t.equipeId);
  if(!v||!v.liberada||v.cancelada||v.retorno)yield detalhar&&v&&!v.cancelada&&!v.retorno?'Liberar a saída da equipe':'Programar e liberar a saída';
 }
 if(t.maquinaPlanejadaId){yield 'Máquina planejada. Aguardando confirmação para execução';return}
 if((t.recurso||t.usoRecurso==='recorte')&&!t.maquinaId)yield 'Escolher uma máquina compatível';
 if(t.maquinaId&&!t.pessoaId)yield 'Vincular operador habilitado';
 if(t.maquinaId&&t.pessoaId&&!s.qualificacoes.some(a=>a.pessoaId===t.pessoaId&&a.recurso===t.maquinaId&&vigente(a,agora)))yield 'Habilitação a confirmar';
 if(s.piloto&&t.maquinaId&&t.pessoaId&&!podeOperar(s,t,t.maquinaId,t.pessoaId,agora))yield 'Conferir acesso do operador';
 if(t.maquinaId&&!s.maquinas.some(m=>m.id===t.maquinaId&&(!s.piloto||m.uso===(t.usoRecurso||'impressao'))&&m.disponivel&&m.setores.includes(t.setorId)))yield 'Máquina indisponível';
}
// Só na resposta ampla. Cada par posto/pessoa é avaliado no máximo uma vez
// por leitura, com as permissões reais do posto e sem divulgar identidades.
function leitura213(s,agora,retidas,indice){
 const seguintes=new Map(),perfis=new Map();
 for(const t of s.tarefas){
  if(final(t))continue;
  for(const id of t.dependencias){
   if(!seguintes.has(id))seguintes.set(id,[]);
   seguintes.get(id).push(t);
  }
 }
 function pendenciaPosto(t){
  if(!t.pessoaId&&!t.equipeId)return t.conferencia?'Vincular responsável pela conferência':'Vincular responsável pela execução';
  const equipe=t.equipeId&&s.equipes.find(e=>e.id===t.equipeId);
  const ids=t.pessoaId?[t.pessoaId]:equipe?.pessoas||[];
  const disponiveis=ids.filter(id=>!t.conferencia||!t.dependencias.some(k=>indice.tarefa(k).por===id));
  if(ids.length&&!disponiveis.length)return 'A conferência requer outra pessoa';
  const postos=s.terminais.filter(p=>!p.revogado&&vigente(p,agora)&&p.setores.includes(t.setorId));
  if(!postos.length)return 'Habilitar um posto para este setor';
  for(const terminal of postos){
   if(!perfis.has(terminal))perfis.set(terminal,new Map());
   const cache=perfis.get(terminal);
   for(const id of disponiveis){
    if(!cache.has(id)){
     try{
      const p=perfil(s,{id},agora,terminal);
      cache.set(id,new Set([...p.executar,...p.conferir]));
     }catch(e){if(e.status!==403)throw e;cache.set(id,new Set())}
    }
    if(cache.get(id).has(t.id))return '';
   }
  }
  return t.conferencia?'Conferir permissão de conferência no posto':'Conferir vínculo e permissão de execução no posto';
 }
 return t=>{
  const proximas=(seguintes.get(t.id)||[]).filter(d=>d.osId===t.osId).map(nomeEtapa213);
  if(t.estado==='cancelada')return {estado:'revisao',faltas:['Etapa cancelada'],proximas:[]};
  if(t.revisar){
   const faltas=['PCP deve decidir sobre a peça anterior'];
   if(t.grupo&&!(indice?indice.aprovada(t):liberada(s,t)))faltas.push('Aguarda JPG aprovado para este posto');
   return {estado:'revisao',faltas,proximas};
  }
  if(final(t))return {estado:'concluida',faltas:[],proximas};
  const faltas=[...impedimentos213(s,t,agora,true,retidas,indice)];
  const os=indice?indice.os(t.osId):obter(s.os,t.osId);
  const revisao=!!(os.bloqueada||t.retrabalho||t.corrigido||retidas.has(t.id));
  if(!os.bloqueada&&(t.maquinaId||t.maquinaPlanejadaId)){
   const cfg=bloqueioCfg(s,t,t.maquinaPlanejadaId||t.maquinaId,true);
   if(cfg)faltas.push(cfg);
  }
  if(!faltas.length){
   const falta=t.estado!=='fila'?'Aguarda liberação da etapa no quadro':pendenciaPosto(t);
   if(falta)faltas.push(falta);
  }
  return {estado:revisao?'revisao':faltas.length?'pendente':'liberada',faltas,proximas};
 };
}
export function recalcular(s,agora){
 const retidas=revisoesPendentes220(s);
 for(const t of s.tarefas){
  if(final(t))continue;
  const prev=(t.grupo!=='Instalação'||s.visitas.some(v=>v.liberada&&!v.retorno&&v.id===t.visitaId&&v.tarefas.includes(t.id)))&&obter(s.os,t.osId).liberada&&t.dependencias.every(k=>obter(s.tarefas,k).estado==='concluida')&&(!t.componente||!retidas.has(t.id));
  const abrir=!t.passagens.length||t.passagens.at(-1).saida!=null;
  if(abrir&&!prev){t.estado='prevista';continue}
  if(abrir)t.passagens.push({entrada:agora,bloqueios:[],setorId:t.setorId});
  const p=t.passagens.at(-1);
  const bloqueio=motivo(s,t,agora,retidas);
  const antigo=p.bloqueios.find(b=>b.ate==null);
  if(antigo&&antigo.motivo!==bloqueio)antigo.ate=agora;
  if(bloqueio&&antigo?.motivo!==bloqueio)p.bloqueios.push({de:agora,motivo:bloqueio});
  t.estado=t.retrabalho?'retrabalho':bloqueio?'espera':'fila';
 }
}
function tarefaVisivel(t,agora){
 const {id,nome,itemId,osId,setorId,lote,qtd,estado,grupo,maquinaId,prioridade,prazo,conferencia,instrucao,componente}=t;
 const tempo=tempos(t,agora);
 return {refazer:t.refazer,...(t.pintura?{pintura:t.pintura}:{}),...(t.tipoLetra?{tipoLetra:t.tipoLetra}:{}),...(componente?{componente}:{}),id,nome,itemId,osId,setorId,lote,qtd,estado,grupo,maquinaId,prioridade,prazo,conferencia,instrucao,tempo};
}
// Índices exclusivos desta projeção. Não autorizam acesso nem sobrevivem a uma leitura.
function indiceVisao220(s){
 const primeiro=lista=>{
  const mapa=new Map();
  for(const v of lista)if(typeof v?.id==='string'&&!mapa.has(v.id))mapa.set(v.id,v);
  return id=>mapa.get(id)??obter(lista,id);
 };
 const destinos=new Set(),avaliadas=new Map();
 const indexavel=Array.isArray(s.pranchas)&&s.pranchas.every(p=>p&&(!p.ativa||Array.isArray(p.tarefas)));
 if(indexavel)for(const p of s.pranchas)if(p.ativa)for(const id of p.tarefas)destinos.add(id);
 const temArquivo=t=>indexavel?destinos.has(t.id):s.pranchas.some(p=>p.ativa&&p.tarefas.includes(t.id));
 return {tarefa:primeiro(s.tarefas),os:primeiro(s.os),temArquivo,aprovada(t){
  // A ausência de JPG só pode negar liberação. Para aprovar, manter todas as validações.
  if(!avaliadas.has(t))avaliadas.set(t,(!t.grupo||!indexavel||temArquivo(t))&&liberada(s,t));
  return avaliadas.get(t);
 }};
}

export function visao(s,ctx){
 const ampla=(ctx.pcp||ctx.gestao)&&!ctx.posto;
 const pranchas=visiveis(s,ctx);
 if(ctx.design)return {s:visaoDesign215(s,ctx,pranchas),ctx};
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
 const retidas=ampla?revisoesPendentes220(s):null;
 const indice=ampla?indiceVisao220(s):null;
 const projetar213=ampla?leitura213(s,ctx.agora,retidas,indice):null;
 const motivoVista=t=>impedimentos213(s,t,ctx.agora,false,retidas,indice).next().value||'';
 const arte=t=>ampla?indice.aprovada(t):liberada(s,t);
 const existe=t=>ampla?indice.temArquivo(t):s.pranchas.some(p=>p.ativa&&p.tarefas.includes(t.id));
 const vista={piloto:!!s.piloto,versao:s.versao,empresa:s.empresa,setores:s.setores.filter(k=>ampla||ctx.escopo.includes(k.id)),pranchas,
  os:ordens.map(o=>ampla?o:{id:o.id,numero:o.numero,itens:o.itens.filter(i=>tarefas.some(t=>t.osId===o.id&&t.itemId===i.id)).map(({id,nome,qtd})=>({id,nome,qtd}))}),
  tarefas:tarefas.map(t=>({...ampla?t:tarefaVisivel(t,ctx.agora),tempo:tempos(t,ctx.agora,ampla?s.janelas||null:null),estadoPrancha:!t.grupo?'Não se aplica':arte(t)?'Aprovado':existe(t)?'Aguardando aprovação':'Falta prancha',motivo:final(t)?'':ampla?motivoVista(t):(t.estado==='espera'?'Aguardando liberação pelo PCP':''),destino:mapa.get(t.id)||[],...(ampla?{liberacao213:projetar213(t)}:{}),...(ctx.posto&&conferencias.has(t.id)&&mapa.get(t.id).length===1?{proximaConferencia:true}:{})})),
  maquinas:s.maquinas.filter(m=>ampla||tarefas.some(t=>t.maquinaId===m.id)).map(m=>ampla?m:{id:m.id,nome:m.nome})};
 if(ctx.posto){
  vista.programacao=s.visitas.filter(v=>!v.retorno&&!v.cancelada&&v.pessoas.includes(ctx.id)&&v.tarefas.some(id=>ctx.tarefas.includes(id))).map(v=>({
   id:v.id,data:v.data,inicio:v.inicio,fim:v.fim,local:v.local,acesso:v.acesso,volumes:v.volumes,ferramentas:v.ferramentas,
   equipe:s.equipes.find(e=>e.id===v.equipeId)?.nome,tarefas:v.tarefas.filter(id=>ctx.tarefas.includes(id))
  })).sort((a,b)=>(a.data+a.inicio).localeCompare(b.data+b.inicio));
 }
 if(ampla){
  if(s.piloto){
   vista.planejamento208=true;vista.planoMaquinas=true;
   vista.equipesPlano208=s.equipesPlano208||[];
   if(s.elencoPCP211)vista.elencoPCP211=s.elencoPCP211;
   // A agenda vem da leitura mais recente, sem regravar a ficha ou alterar o roteiro.
   const atuais=new Map(s.pedidos.map(p=>[p.origemId,p]));
   vista.os=vista.os.map(o=>({...o,...(o.somentePlano221&&!o.bloqueada&&!atuais.get(o.origemId)?.somentePlano221?{somentePlano221:false}:{}),itens:o.itens.map(i=>{
    const item=atuais.get(o.origemId)?.itens?.find(x=>x.id===i.id);
    return item?.contexto&&!o.bloqueada?{...i,contexto:item.contexto}:i;
   })}));
   vista.kits=s.kits||[];vista.resumoKits=resumoKits(s);
   vista.saidas208=s.saidas208||[];vista.resumoSaidas208=resumoSaidas208(s,vista.resumoKits);
   vista.resumoCompras208=resumoCompras208(s);
   vista.agenda208=s.agenda208||[];
   const indice=new Map(vista.tarefas.map(t=>[t.id,t]));
   for(const g of vista.resumoCompras208)for(const l of g.linhas){
    const t=indice.get(l.tarefaId);
    if(t&&l.separada<l.necessaria&&!final(t))t.faltasPlano=(t.faltasPlano||0)+1;
   }
  }
  vista.operadoresQuadro=s.acessos.filter(a=>a.executar&&vigente(a,ctx.agora)&&!a.equipeId).map(({pessoaId,setorId,maquinaId,tarefaId,ate})=>({pessoaId,setorId,maquinaId,tarefaId,ate,executar:true}));
  if(s.piloto)vista.catalogoCaminhos={operacoes:passosOficina,saidas:saidasOficina,paralelos:paralelosOficina,filas:filasDoRoteiro};
  vista.destinosQuadro=destinosDoQuadro(s).map(({id,nome})=>({id,nome}));
  for(const k of ['pessoas','equipes','veiculos','visitas','evidencias','materiais','historico','limites','pedidos','fontes','qualificacoes'])vista[k]=s[k];
  try{vista.previsao=estimar(s,0)}catch{vista.previsao=null}
  if(ctx.gestao){vista.acessos=s.acessos;vista.aprovadores=s.aprovadores;vista.terminais=s.terminais.map(({id,nome,setores,ate,revogado})=>({id,nome,setores,ate,revogado}))}
 }
 exibirEstrutura(s,ctx,vista,ampla);
 if(s.piloto&&(ampla||ctx.posto))apresentarFila219(s,vista,ampla);
 if(ampla&&s.piloto){
  projetarProdutos(s,vista,ctx.gestao);
  vista.setores214=setores214(vista);
  if(ctx.gestao)vista.design215=s.design215||[];
  vista.destinosJPG215=vista.setores214.filter(k=>!k.id.startsWith('familia-')).map(({id,nome})=>({id,nome}));
  vista.controles214=s.controles214||[];
  vista.instalacao214=instalacao214(vista,v=>agenda208.rever(s,v));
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
 if(c.motivo!==undefined)exigir(["Medida","Impressão","Corte","Criação","Material","Montagem","Instalação","Qualidade","Alteração do cliente","Dano","Outro"].includes(c.motivo),'Escolha um dos motivos de retrabalho.');
 t.retrabalho={em:ctx.agora,por:ctx.id,registro215:passagem215(s,t,ctx),...(c.motivo?{motivo:c.motivo}:{}),causa:'A apurar',qtd:n(c.qtd??t.qtd,1,t.qtd),posicao:texto(c.posicao,50)};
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
const destinosDoRoteiro=s=>s.piloto?[...setores,...filasDoRoteiro,...(s.estrutura?.ativa?.setores||[]).filter(k=>k.id.startsWith('cfg-'))]:s.setores;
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
const saidasOficina=[
 {id:'pronto',nome:'Pronto no setor',fim:[]},
 {id:'entrega',nome:'Entrega sem instalação',fim:[['expedicao','Embalar e conferir expedição'],['entrega','Confirmar entrega ao cliente']]},
 {id:'retirada',nome:'Retirada pelo cliente',fim:[['triagem','Aguardar retirada pelo cliente']]},
 {id:'instalacao',nome:'Instalação',fim:[['instalacao','Programar instalação'],['instalacao','Instalar no local'],['instalacao','Conferir instalação',true]]}
];
function conferenciaAvulsa213(passos,saida){
 const unica=passos.length===1;
 if(passos.includes('kit-campo')){
  exigir(unica&&saida==='instalacao','O kit de instalação avulsa exige uma única operação e saída para instalação.');
  return 'Conferir kit de instalação';
 }
 if(passos.includes('apoio-os')){
  exigir(unica&&saida==='pronto','O apoio da O.S. exige uma única operação com saída pronta no setor.');
  return 'Conferir apoio da O.S.';
 }
 return unica&&passos[0]==='separar-item'?'Conferir material separado':'';
}
function sequenciaDoItem(c){
 const {passos}=c;
 exigir(Array.isArray(passos)&&passos.length>=1&&passos.length<=16,'Escolha entre uma e dezesseis operações.');
 const avulsa=conferenciaAvulsa213(passos,c.saida);
 const paralelo=c.paralelo===undefined?null:obter(paralelosOficina,c.paralelo);
 if(paralelo)exigir(passos.length===paralelo.passos.length&&passos.every((x,i)=>x===paralelo.passos[i]),'Confira as frentes e os componentes do roteiro.');
 const lista=passos.map((id,i)=>{
  const op=obter(passosOficina,id);
  exigir(!i||id!==passos[i-1],'A mesma operação aparece duas vezes seguidas.');
  return {setorId:op.setorId,nome:op.operacao,grupo:avulsa?'':'Produção',recurso:!!op.uso,usoRecurso:op.uso,conferencia:false,
   ...(paralelo?{componente:paralelo.componentes[i],depende:paralelo.depende[i]}:{})};
 });
 exigir(avulsa||!obter(passosOficina,passos.at(-1)).preparacao,'Inclua uma operação de produção antes da conferência.');
 const saida=obter(saidasOficina,c.saida),local=lista.at(-1).setorId;
 lista.push({setorId:local,nome:avulsa||'Conferir produção',grupo:'',recurso:false,conferencia:true});
 for(const [setorId,nome,conferencia=false] of saida.fim){
  lista.push({setorId,nome,grupo:'',recurso:false,conferencia,saida:saida.id});
 }
 return lista.map((op,i)=>({...op,depende:op.depende??(i?[i-1]:[])}));
}
function validarEquipePlano208(s,id,saida){
 exigir(s.piloto&&['instalacao','entrega'].includes(saida),'Vincule a equipe somente à instalação ou à entrega.');
 const e=obter(s.equipesPlano208||[],id);
 exigir(e.pessoas?.length&&e.pessoas.every(k=>s.pessoas.some(p=>p.id===k&&p.ativo)),'Confira a equipe e o RH.');
 return e;
}
// Um plano posiciona o cartão na fila sem criar uma autorização de operação.
function podeOperar(s,t,id,pessoaId,agora){
 return s.acessos.some(a=>a.executar&&a.pessoaId===pessoaId&&a.setorId===t.setorId&&vigente(a,agora)&&
  (!a.maquinaId||a.maquinaId===id)&&(!a.tarefaId||a.tarefaId===t.id)&&!a.equipeId);
}
function usoDaEtapa(t){
 if(t.setorId.startsWith('cfg-'))return t.usoRecurso||'';
 if(t.setorId==='router')return 'corte';
 if(t.setorId==='uv')return 'brindes';
 if(t.setorId!=='impressao')return '';
 if(t.usoRecurso==='recorte'||t.usoImpressao==='recorte'||t.movimentos?.[0]?.origem==='acabamento')return 'recorte';
 return 'impressao';
}
function maquinaDoPlano(s,t,id){
 const problema=bloqueioCfg(s,t,id);
 exigir(!problema,problema);
 const candidatas=maquinasPlanejaveis(s).filter(m=>m.id===id&&(!m.prevista||m.setorPrevisto===t.setorId));
 const m=candidatas[0];
 if(m)exigir(compativel210(t.operacao209,m),'A operação de cartela pede Nina Cut. Para outra máquina escolha o tipo de recorte adequado.');
 exigir(candidatas.length===1&&m.uso&&m.uso===usoDaEtapa(t)&&(!m.largura||!t.largura||m.largura>=t.largura),'Confira a máquina, o setor, o tipo de operação e a largura.');
 return m;
}
function dadoLetra(x){
 exigir(typeof x==='string'&&x.trim()&&x.length<=80&&!/[\u0000-\u001f]/.test(x),'Informe a especificação em até 80 caracteres.');
 return x.trim();
}
const tintaDoPlano=x=>({tipo:dadoLetra(x?.tipo),cor:dadoLetra(x?.cor)});
const passosLetra=['corpo','montagem-letras','soldagem','montar-letras'];
function detalhesDoPlano(s,c,lista){
 if(c.tipoLetra!==undefined){
  exigir(c.passos.some(k=>passosLetra.includes(k)||k==='pintura'),'Confira as etapas das letras.');
  const tipo=dadoLetra(c.tipoLetra);
  c.passos.forEach((k,i)=>{
   if(passosLetra.includes(k)||k==='pintura'&&(!lista[i].componente||lista[i].componente==='Corpo'))lista[i].tipoLetra=tipo;
  });
 }
 if(c.detalhes===undefined)return;
 exigir(Array.isArray(c.detalhes)&&c.detalhes.length===c.passos.length,'Confira a ordem das etapas.');
 c.detalhes.forEach((d,i)=>{
  if(d===null)return;
  const t=lista[i];
  exigir(d&&d.passo===c.passos[i]&&typeof d==='object'&&!Array.isArray(d),'A sequência mudou. Confira os dados da etapa.');
  if(d.maquina!==undefined){
   exigir(t.recurso&&t.usoRecurso,'Esta etapa não utiliza máquina.');
   t.maquinaPlanejadaId=maquinaDoPlano(s,{...t,operacao209:d.passo},d.maquina).id;
  }
  if(d.pintura!==undefined){
   exigir(d.passo==='pintura','Informe a tinta somente na etapa de pintura.');
   t.pintura=tintaDoPlano(d.pintura);
  }
 });
}
function programarCaminho(s,o,c,modelo=null){
 exigir(s.piloto&&!o.liberada&&!o.bloqueada,'Confira o piloto, a origem e a liberação da O.S.');
 const i=obter(o.itens,c.itemId),lista=modelo?etapasDoModelo(modelo,c.saida):sequenciaDoItem(c);
 detalhesDoPlano(s,c,lista);
 const existentes=s.tarefas.filter(t=>t.osId===o.id&&t.estado!=='cancelada');
 exigir(!existentes.length||o.caminhos?.length,'Esta ordem já possui um roteiro.');
 exigir(!existentes.some(t=>t.itemId===i.id),'Este item já tem um caminho. Confira o roteiro.');
 exigir(existentes.length+lista.length<=100,'Limite de etapas da ordem atingido.');
 const criadas=[];
 for(const {depende,...op} of lista){
  obter(destinosDoRoteiro(s),op.setorId);
  if(s.estrutura?.ativa?.versao){
   const local=s.estrutura.ativa.setores.find(k=>k.id===op.setorId);
   exigir(local?.ativo&&local.planejamento,'Setor fora do planejamento. Reveja o processo em Configurações.');
  }
  const ref=s.estrutura?.ativa?.versao&&s.estrutura.ativa.setores.find(k=>k.id===op.setorId);
  if(ref&&(ref.responsavel||ref.prazo)){
   const dados=op.referencia209||{};
   op.referencia209={...dados,responsavel:dados.responsavel||ref.responsavel,prazo:dados.prazo||ref.prazo};
  }
  const t={...op,...(c.passos[criadas.length]?{operacao209:c.passos[criadas.length]}:{}),id:crypto.randomUUID(),osId:o.id,itemId:i.id,qtd:i.qtd,lote:'',estado:'prevista',passagens:[],
   dependencias:depende.map(k=>criadas[k]),prioridade:false,prazo:o.prazo,duracao:op.referencia209?.prazo||60};
  s.tarefas.push(t);criadas.push(t.id);
 }
 if(c.equipePlanoId)validarEquipePlano208(s,c.equipePlanoId,c.saida);
 (o.caminhos??=[]).push({...(modelo?{modelo209:structuredClone(modelo)}:{}),itemId:i.id,passos:[...c.passos],saida:c.saida,...(c.equipePlanoId?{equipePlanoId:c.equipePlanoId}:{}),...(c.paralelo?{paralelo:c.paralelo}:{})});
}
function conferirCaminhos(o,tarefas){
 exigir(o.caminhos.length===o.itens.length&&tarefas.every(t=>o.itens.some(i=>i.id===t.itemId)),'Defina o caminho de cada item antes de liberar.');
 for(const i of o.itens){
  const c=o.caminhos.find(x=>x.itemId===i.id);
  exigir(c,'Há um item sem caminho.');
  const previsto=c.modelo209?etapasDoModelo(c.modelo209,c.saida):sequenciaDoItem(c),tt=tarefas.filter(t=>t.itemId===i.id);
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
  exigir(!s.os.some(o=>o.origemId===p.origemId||p.erpId&&o.erpId===p.erpId||p.numero&&o.numero===p.numero),'Esta ordem já está no quadro.');
  s.os.push({...p,...fixarVisual209(s),id:crypto.randomUUID(),liberada:false,criada:ctx.agora,planejamento215:assinatura215(s,ctx)});return;
 }
 const o=obter(s.os,c.osId);exigir(!o.encerrada,'Ordem já encerrada.');
 if(c.tipo==='os.liberar'){
  exigir(!s.pedidos.some(p=>p.origemId===o.origemId&&p.somentePlano221),'Aguarde a confirmação da ficha do PCP antes de liberar a produção.');
  if(s.piloto)conferirPiloto(s,o);
  exigir(!o.bloqueada&&c.dossie===true&&c.medicao===true&&c.comercial===true&&c.tecnica===true&&c.diretoria===true,'Faltam conferências de liberação.');
  exigir(!o.liberada&&o.itens.every(i=>s.tarefas.some(t=>t.osId===o.id&&t.itemId===i.id&&!final(t))),'Defina o roteiro de cada item.');
  validarGrafo(s,o);o.liberada=true;o.liberadaEm=ctx.agora;o.liberadaPor=ctx.id;o.liberacao215=assinatura215(s,ctx);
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
 if(c.tipo==='os.tinta'){
  const t=obter(s.tarefas,c.id);
  exigir(s.piloto&&!ctx.posto&&t.osId===o.id&&t.itemId===c.itemId&&t.setorId==='pintura'&&!t.conferencia&&!t.saida&&!t.retrabalho&&!t.revisar&&!t.corrigido&&!t.pendente&&!t.refazer&&!final(t)&&!o.bloqueada,'Confira o cartão de pintura.');
  exigir(!o.liberada&&!t.passagens.length&&!s.pranchas.some(p=>p.ativa&&p.tarefas.includes(t.id)&&p.aprovadas?.includes(t.id)),'Roteiro liberado. Revise a especificação com o PCP antes de mudar a tinta.');
  t.pintura=tintaDoPlano(c.pintura);
 }else if(c.tipo==='os.equipePlano'){
  exigir(!ctx.posto&&s.piloto&&!o.bloqueada,'Confira o acesso e a origem da ordem.',403);
  const linha=o.caminhos?.find(x=>x.itemId===c.itemId);
  exigir(linha&&['entrega','instalacao'].includes(linha.saida),'Escolha uma saída externa para o item.');
  exigir(!s.saidas208?.some(v=>v.osId===o.id&&v.itemId===c.itemId&&!v.cancelada&&!v.partida),'Confira o agendamento antes de alterar a equipe do item.');
  if(c.equipePlanoId==='')delete linha.equipePlanoId;
  else linha.equipePlanoId=validarEquipePlano208(s,c.equipePlanoId,linha.saida).id;
 }else if(c.tipo==='os.modelo'){
  criarComModelo(s,o,c);registrarReferencia(s,o,c);
 }else if(c.tipo==='os.caminho'){
  programarCaminho(s,o,c);registrarReferencia(s,o,c);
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
 if(s.estrutura?.ativa?.versao){
  const k=s.estrutura.ativa.setores.find(x=>x.id===destino.id);
  exigir(k?.ativo&&k.planejamento,'O setor de destino saiu do planejamento.');
 }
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
  maquinaId:t.maquinaId||'',maquinaPlanejadaId:t.maquinaPlanejadaId||'',pessoaId:t.pessoaId||'',evento:c.evento});
 if(s.piloto&&t.setorId==='impressao')t.usoImpressao=usoDaEtapa(t);
 t.setorId=destino.id;delete t.usoRecurso;delete t.maquinaPlanejadaId;
 if(s.piloto&&t.setorId==='impressao'&&t.usoImpressao)t.usoRecurso=t.usoImpressao;
 t.maquinaId='';t.pessoaId='';delete t.filaMaquina;
 // Não transportar alocação, habilitação ou aceite de arte de outro setor.
 t.revisaoSetor=(t.revisaoSetor||0)+1;
 o.revisao=(o.revisao||0)+1;
}
function distribuir(s,c,ctx){
 exigir(!ctx.posto&&(ctx.gestao||ctx.pcp),'Somente o PCP e a gestão podem distribuir.',403);
 const t=obter(s.tarefas,c.id),o=obter(s.os,t.osId);
 exigir(t.osId===c.osId&&t.setorId===c.origem&&(t.maquinaPlanejadaId||t.maquinaId||'')===c.anterior,'A fila mudou. Atualize o quadro.',409);
 exigir(!o.encerrada&&!o.bloqueada&&!final(t)&&!t.visitaId&&!t.equipeId&&t.grupo!=='Instalação'&&!t.retrabalho&&!t.revisar&&!t.pendente&&!t.corrigido&&!t.refazer&&!t.saida&&!t.conferencia,'Etapa indisponível para a fila.');
 exigir(!s.piloto||['impressao','router','uv'].includes(t.setorId)||t.setorId.startsWith('cfg-')&&c.planejar===true,'Escolha uma etapa de Impressão, Corte ou Brindes.');
 exigir(typeof c.destino==='string'&&(c.destino!==c.anterior||s.piloto&&c.destino&&!t.pessoaId&&c.planejar!==true&&c.pessoaId),'Escolha outra fila.');
 const de=maquinasPlanejaveis(s).find(k=>k.id===c.anterior)?.nome||(c.anterior?'Fora do cadastro':'A distribuir');
 const maquina=c.destino?obter(c.planejar===true?maquinasPlanejaveis(s):s.maquinas,c.destino):null;
 const para=maquina?maquina.nome:'A distribuir';
 if(s.piloto&&maquina)maquinaDoPlano(s,t,c.destino);
 if(c.planejar===true){
  exigir(s.piloto&&!c.pessoaId&&(!(t.maquinaId||t.pessoaId)||c.desalocar===true),'Confirme a retirada da alocação atual antes de replanejar.');
  if(maquina)exigir(c.compatibilidade===true,'Confirme o destino planejado.');
  if(maquina?.uso==='recorte'&&t.usoRecurso!=='recorte'){
   exigir(c.recorte===true,'Confirme o recorte antes de reprogramar.');
   t.usoRecurso='recorte';t.revisaoSetor=(t.revisaoSetor||0)+1;
  }
  if(maquina)t.maquinaPlanejadaId=maquina.id;
  else delete t.maquinaPlanejadaId;
  t.maquinaId='';t.pessoaId='';t.filaMaquina=ctx.agora;
  return {de,para,planejamento:true,tarefaId:t.id};
 }
 delete t.maquinaPlanejadaId;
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
  exigir(podeOperar(s,t,c.destino,c.pessoaId,ctx.agora),'Confira a permissão do operador para esta máquina.');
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
  if(s.piloto&&c.soInstrucoes===true){
   exigir(!o.bloqueada&&!c.maquinaId&&!c.pessoaId,'Salve as instruções separadamente.');
   t.prioridade=c.prioridade===true;t.instrucao=texto(c.instrucao,600);break;
  }
  const p=c.pessoaId&&pessoa(s,c.pessoaId);
  const m=c.maquinaId&&obter(s.maquinas,c.maquinaId);
  if(m&&s.piloto)exigir(!t.conferencia,'A conferência precisa de uma pessoa, sem máquina.');
  if(m&&s.piloto)exigir(compativel210(t.operacao209,m)&&m.uso===usoDaEtapa(t)&&m.uso===(t.usoRecurso||'impressao'),'Confira a operação. Impressão e recorte exigem máquinas diferentes.');
  if(m){const erro=bloqueioCfg(s,t,m.id,true);exigir(!erro,erro)}
  if(m)exigir(m.disponivel&&m.setores.includes(t.setorId)&&(!m.largura||!t.largura||m.largura>=t.largura)&&c.compatibilidade===true,'Confirme máquina, material e perfil.');
  if(s.piloto&&p&&m)exigir(podeOperar(s,t,m.id,p.id,ctx.agora),'Confira a permissão do operador para esta máquina.');
  if(s.piloto&&t.maquinaPlanejadaId){
   exigir(!m||t.maquinaPlanejadaId===m.id,'Atualize a máquina planejada no cartão.');
   if(m)delete t.maquinaPlanejadaId;
  }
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
 case 'reconferir':
  exigir(!revisoesPendentes220(s).has(t.id)&&correcaoValida220(s,t),'Confira os JPGs e as etapas em revisão antes da reinspeção.',409);
  exigir(!o.bloqueada,'Origem ou identidade em revisão.',409);exigir(t.pendente&&t.corrigido&&ctx.id!==t.corrigido.por,'É necessária outra pessoa para reconferir a correção.');t.pendente=false;t.por=t.corrigido.por;t.reinspecao={por:ctx.id,em:ctx.agora};t.reinspecao215=assinatura215(s,ctx);t.corrigido=null;t.bloqueio='';t.refazer=0;
  t.estado='concluida';t.fim=ctx.agora;t.passagens.at(-1).saida=ctx.agora;
  for(const b of t.passagens.at(-1).bloqueios)if(!b.ate)b.ate=ctx.agora;
  break;
 case 'finalizar':{
  const erroCfg=bloqueioCfg(s,t,t.maquinaId,true);exigir(!erroCfg,erroCfg);
  exigir(!c.osId||t.osId===c.osId,'A O.S. do cartão mudou. Atualize o quadro.',409);
  exigir(t.estado==='fila'&&!motivo(s,t,ctx.agora)&&!t.retrabalho,'Tarefa bloqueada. Consulte o PCP.');
  if(t.maquinaId)exigir(t.pessoaId&&s.qualificacoes.some(a=>a.pessoaId===t.pessoaId&&a.recurso===t.maquinaId&&vigente(a,ctx.agora)),'Falta operador habilitado.');
  if(t.conferencia)exigir(!t.dependencias.some(k=>obter(s.tarefas,k).por===ctx.id),'A conferência requer outra pessoa.');
  t.conclusao215=passagem215(s,t,ctx);
  t.passagens.at(-1).conclusao215=t.conclusao215;
  if(t.pendente){t.corrigido={em:ctx.agora,por:ctx.id};t.bloqueio='Reinspeção independente';break}
  t.estado='concluida';t.por=ctx.id;t.fim=ctx.agora;t.passagens.at(-1).saida=ctx.agora;break;
 }
 default:exigir(false,'Operação desconhecida.');
 }
}
// A sequência é uma preferência compartilhada de leitura do PCP. Não altera
// os registros operacionais, o grafo, a prioridade nem a entrada em máquina.
function abertas219(s) {
 const areas=new Set(organizacao210(catalogo(s)).map(k=>k.id));
 const ordens=new Set(s.os.filter(o=>o.empresa===s.empresa&&!o.encerrada&&!o.cancelada).map(o=>o.id));
 const setores=new Map();
 for(const t of s.tarefas){
  if(final(t)||t.revisar||!ordens.has(t.osId))continue;
  const area=area210(t),setor=areas.has(area)?area:t.setorId;
  if(!setores.has(setor))setores.set(setor,[]);
  setores.get(setor).push(t);
 }
 return setores;
}
function ordenarFila219(s,c,ctx){
 exigir(s.piloto===true&&ctx.pcp===true&&!ctx.posto&&!ctx.design&&Number.isSafeInteger(ctx.agora),'Somente o PCP pode ordenar a fila.',403);
 pessoa(s,ctx.id);
 const ids=originais(c.ids);
 exigir(ids.length>=2&&ids.length===c.ids.length&&ids.length<=s.tarefas.length,'Selecione cartões diferentes.');
 const tarefas=abertas219(s).get(c.setor);
 exigir(tarefas,'Revise a fila selecionada.',409);
 const todos=new Set(tarefas.map(t=>t.id));
 exigir(todos.size===tarefas.length&&ids.every(id=>todos.has(id)),'Um cartão mudou de fila ou precisa de revisão. Atualize o quadro.',409);
 const gravadas=s.ordens219||[];
 const ranks=new Map((gravadas.find(f=>f.setor===c.setor)?.ids||[]).map((id,i)=>[id,i]));
 const pos=t=>ranks.get(t.id)??Number.MAX_SAFE_INTEGER;
 const chegada=t=>t.filaMaquina||t.passagens?.at(-1)?.entrada||Infinity;
 tarefas.sort((a,b)=>pos(a)-pos(b)||Number(!!b.prioridade)-Number(!!a.prioridade)||chegada(a)-chegada(b));
 // Quando há filtro (máquina, etapa ou O.S.), só permutar as posições do recorte.
 const recorte=new Set(ids);
 let i=0;
 const sequencia=tarefas.map(t=>recorte.has(t.id)?ids[i++]:t.id);
 s.ordens219=trocar(gravadas,{setor:c.setor,ids:sequencia},'setor');
 s.versao++;
 s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
 const nome=organizacao210(catalogo(s)).find(k=>k.id===c.setor)?.nome||c.setor;
 s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:'',acao:c.tipo,
  alvo:'Ordem da fila · '+nome+' · '+ids.length+' cartões',setorId:c.setor,osId:'',versao:s.versao});
}
function apresentarFila219(s,vista,ampla){
 if(ampla)vista.ordemFilas219=true;
 if(!s.ordens219?.length)return;
 const abertas=abertas219(s),visiveis=new Map(vista.tarefas.map(t=>[t.id,t]));
 for(const f of s.ordens219){
  const ids=new Set((abertas.get(f.setor)||[]).map(t=>t.id));
  // Renumerar a seleção do posto, sem expor sequer lacunas de outros operadores.
  let posicao=0;
  for(const id of f.ids){
   if(ids.has(id)&&visiveis.has(id))visiveis.get(id).posicao219=++posicao;
  }
 }
}
export function aplicar(antes,c,ctx){
 exigir(c&&typeof c.tipo==='string'&&typeof c.evento==='string'&&/^[\w:-]{8,90}$/.test(c.evento),'Comando sem identificador.');
 if(antes.eventos.some(e=>e.id===c.evento&&e.por===ctx.id))return antes;
 exigir(c.versaoFluxo===antes.versao,'O quadro mudou. Atualize antes de continuar.',409);
 const s=structuredClone(antes);
 if(ctx.design)exigir(s.piloto&&!ctx.posto&&!ctx.aprova&&!ctx.gestao&&!ctx.pcp&&
  ['jpg.enviar','jpg.revisar','jpg.destinos','jpg.ordenar'].includes(c.tipo),'Acesso restrito aos JPGs do Design.',403);
 if(c.tipo==='quadro.ordenar'){ordenarFila219(s,c,ctx);return s}
 if(c.tipo==='acesso.design215'){
  const log=concederDesign215(s,c,ctx);
  s.versao++;s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
  s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:'',acao:c.tipo,
   alvo:(c.ativo?'Atribuir':'Revogar')+' Design · '+(s.pessoas.find(p=>p.id===c.pessoaId)?.nome||'Pessoa inativa'),
   osId:log.osId,pessoaId:c.pessoaId,ativo:c.ativo,versao:s.versao});
  return s;
 }
 // Preferência compartilhada de leitura. IDs, filas, produção e cadastros permanecem intactos.
 if(c.tipo==='quadro.apresentacao'){
  exigir(s.piloto===true&&ctx.pcp===true&&!ctx.posto&&Number.isSafeInteger(ctx.agora),'Somente o PCP pode configurar o quadro.',403);
  pessoa(s,ctx.id);
  const setores=organizacao210(catalogo(s));
  const canonico=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
  const vistos=new Set(),nomes=new Set();
  exigir(c.colunas===null||Array.isArray(c.colunas)&&c.colunas.length===setores.length,'A lista de setores mudou. Atualize o quadro.',409);
  if(c.colunas===null)delete s.quadro211;
  else{
   const colunas=c.colunas.map(item=>{
    const setor=setores.find(k=>k.id===item?.id);
    exigir(setor&&!vistos.has(item.id),'Revise os setores e a ordem do quadro.');
    vistos.add(item.id);
    exigir(typeof item.titulo==='string'&&item.titulo.length<=64&&!/[<>\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(item.titulo)&&typeof item.oculta==='boolean','Revise o nome e a exibição da coluna.');
    const titulo=item.titulo.trim().replace(/\s+/g,' '),nome=canonico(titulo||setor.nome);
    exigir(nome&&!nomes.has(nome)&&(!titulo||!setores.some(k=>k.id!==item.id&&canonico(k.nome)===nome)),'Use um nome diferente para cada coluna.');
    nomes.add(nome);
    return {id:item.id,titulo:titulo===setor.nome?'':titulo,oculta:item.oculta};
   });
   exigir(colunas.some(k=>!k.oculta),'Mantenha ao menos uma coluna no quadro.');
   s.quadro211=colunas;
  }
  s.versao++;
  s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
  s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:'',acao:c.tipo,alvo:c.colunas===null?'Colunas originais do quadro':'Apresentação do quadro',osId:'',versao:s.versao});
  return s;
 }
 if(c.tipo.startsWith('estrutura.')){
  exigir(s.piloto&&ctx.gestao===true&&!ctx.posto&&Number.isSafeInteger(ctx.agora),'Somente a gestão configura o sistema.',403);
  pessoa(s,ctx.id);
  alterarEstrutura(s,c,ctx,ctx.agora);
  s.versao++;
  s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
  s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:'',acao:c.tipo,alvo:'Configurações do sistema',osId:'',versao:s.versao});
  return s;
 }
 if(/^(?:kit|saida|compra|recurso208|controle214)\./.test(c.tipo)){
  exigir(s.piloto&&ctx.pcp===true&&!ctx.posto&&ctx.id&&Number.isSafeInteger(ctx.agora),'Somente o PCP altera o plano.',403);
  const comando=c.tipo.startsWith('controle214.')?
   (s,c,ctx)=>controle214(s,c,ctx,resumoSaidas208(s,resumoKits(s)),v=>agenda208.rever(s,v)):
   c.tipo.startsWith('compra.')?compras208.comando:c.tipo.startsWith('kit.')?comandoKits:c.tipo.startsWith('saida.')?comandoSaidas208:comandoRecursos208;
  const log=comando(s,c,ctx);
  s.versao++;
  s.eventos.push({id:c.evento,por:ctx.id});s.eventos=s.eventos.slice(-2048);
  s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:'',acao:c.tipo,alvo:texto('Plano · '+(log?.alvo||c.itemId||c.id||c.osId||c.tipo),100),osId:texto(log?.osId||c.osId),versao:s.versao});
  return s;
 }
 recalcular(s,ctx.agora);
 if(s.piloto){
  exigir(!/^(visita\.|material\.|os\.(retirar|dependencias|fechar)$)/.test(c.tipo)&&!c.campo&&
   (!c.tipo.startsWith('jpg.')||!c.grupo||c.grupo==='Produção'||referencia215(c.grupo))&&
   (c.tipo!=='recurso'||(c.classe==='maquina'&&Array.isArray(c.setores)&&c.setores.every(k=>['impressao','router','uv'].includes(k)))),
   'Piloto restrito a Impressão e Acabamento.',403);
 }
 let trocaFila;
 if(c.tipo.startsWith('jpg.')){
  exigir(!ctx.posto,'Acesso restrito.',403);
  // Uma correção anterior pode ter ficado aguardando a aprovação do JPG novo.
  // Reavaliar apenas quando a assinatura dela mudou ou a liberação foi perdida.
  const antes=s.tarefas.filter(t=>t.grupo&&(t.estado==='concluida'||t.corrigido&&t.pendente))
   .map(t=>({t,ok:liberada(s,t),assinatura:destinosCorrecao220(s,t)}));
  alterarPranchas(s,c,ctx);
  for(const {t,ok,assinatura} of antes){
   if(obter(s.os,t.osId).encerrada||s.visitas.some(v=>v.id===t.visitaId&&v.aceite))continue;
   if(!ok&&t.estado==='concluida')continue;
   if(assinatura===destinosCorrecao220(s,t)&&(!ok||liberada(s,t)))continue;
   if(t.estado==='concluida')t.revisar=true;
   else reverCorrecao220(s,t,ctx.agora);
  }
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
 s.historico.push({em:ctx.agora,autor:ctx.nome,por:ctx.id,terminal:ctx.terminalId||'',acao:c.tipo,...(c.tipo==='os.equipePlano'||c.tipo==='os.caminho'&&c.equipePlanoId?{itemId:c.itemId,equipePlanoId:c.equipePlanoId||''}:{}),...(trocaFila||{}),...(c.tipo==='mover'?{origem:c.origem,destino:c.destino,tarefaId:a.id}:{}),alvo:c.tipo==='os.caminho'?texto('Item '+c.itemId+' · '+(c.paralelo?'Em paralelo · '+obter(paralelosOficina,c.paralelo).nome+' → '+obter(saidasOficina,c.saida).nome:c.passos.map(id=>obter(passosOficina,id).nome).concat(obter(saidasOficina,c.saida).nome).join(' → ')),550):texto(a?.nome||c.id||c.osId||c.pessoaId||c.setorId||c.nome||c.visita?.nome,100),osId:a?.osId||texto(c.osId),...vinculo215(s,c,a),versao:s.versao});
 return s;
}


// Necessidades do PCP, sem pedido financeiro, baixa de estoque ou liberação de posto.
// Uma linha por atividade/especificação. Milésimos físicos e centavos inteiros.
const compras208=(()=>{
 const lista=s=>s.compras208||[];
 const textoCurto=x=>{exigir(typeof x==='string'&&x.trim()&&x.trim().length<=90&&!/[\u0000-\u001f]/.test(x),'Informe a referência ou especificação (até 90 caracteres).');return x.trim().replace(/\s+/g,' ')};
 const dataOK=d=>{exigir(typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,'Informe uma data válida.');return d};
 const num=(x,min=0)=>n(x,min,1e9);
 const estado=(s,g,l)=>{
  if(l.separada===l.necessaria)return 'Separado';
  const o=s.os.find(z=>z.id===l.osId),t=s.tarefas.find(z=>z.id===l.tarefaId);
  if(!o||o.empresa!==s.empresa||o.encerrada||o.cancelada||o.bloqueada||!t||t.osId!==o.id||t.itemId!==l.itemId||final(t)||t.setorId!==l.setorId||t.revisar||l.rev!==String(o.revisao??''))return 'Rever vínculo';
  if(l.reservada===l.necessaria)return 'Separar';
  return g.etapa||'Cotar';
 };
 function resumo(s){
  return lista(s).map(g=>{
   const linhas=g.linhas.map(l=>({...l,situacao:estado(s,g,l),falta:l.necessaria-l.reservada}));
   const soma=k=>linhas.reduce((a,l)=>a+l[k],0),falta=soma('falta'),reservado=soma('reservada'),livre=g.saldo+g.recebido-reservado;
   return {...g,linhas,falta,reservado,livre,necessario:soma('necessaria'),separado:soma('separada'),pendente:linhas.some(l=>l.situacao==='Rever vínculo'),
    aComprar:Math.max(0,falta-g.transito),limite:linhas.filter(l=>l.falta).map(l=>l.limite).sort()[0]||''};
  });
 }
 function alocar(g){
  let livre=g.saldo+g.recebido-g.linhas.reduce((a,l)=>a+l.reservada,0);
  for(const l of [...g.linhas].sort((a,b)=>a.limite.localeCompare(b.limite)||a.em-b.em||a.id.localeCompare(b.id))){
   const q=Math.min(livre,l.necessaria-l.reservada);l.reservada+=q;livre-=q;
  }
  exigir(livre>=0,'Saldo do plano inconsistente.');
 }
 function comando(s,c,ctx){
  exigir(ctx.pcp&&!ctx.posto&&ctx.id,'Somente o PCP planeja suprimentos.',403);
  const por=ctx.id,em=ctx.agora,operacao=c.tipo.slice(7);
  let g;
  if(operacao==='incluir'){
   const o=obter(s.os,c.osId),t=obter(s.tarefas,c.tarefaId);
   exigir(!o.bloqueada&&!o.encerrada&&!o.cancelada&&o.empresa===s.empresa&&t.osId===o.id&&o.itens.some(i=>i.id===t.itemId)&&!final(t)&&!t.revisar,'Verifique a etapa e a O.S.');
   const material=textoCurto(c.material),unidade=c.unidade;
   exigir(['un','m','m²','kg','L','serviço'].includes(unidade),'Confira a unidade.');
   const grupos=s.compras208??=[];
   g=grupos.find(x=>x.material.toLocaleLowerCase('pt-BR')===material.toLocaleLowerCase('pt-BR')&&x.unidade===unidade&&(unidade!=='serviço'||x.linhas[0]?.osId===o.id));
   if(!g){
    exigir(grupos.length<500,'Limite de materiais no plano.');
    g={id:crypto.randomUUID(),material,unidade,linhas:[],historico:[],saldo:0,recebido:0,recusado:0,transito:0,etapa:''};grupos.push(g);
   }
   exigir(!g.linhas.some(l=>l.tarefaId===t.id)&&g.linhas.length<300,'Esta necessidade já está no plano ou o grupo está completo.');
   exigir(!g.etapa&&!g.linhas.some(l=>estado(s,g,l)==='Rever vínculo'),'Conclua o ciclo anterior ou reveja os vínculos antes de agrupar.');
   g.linhas.push({id:crypto.randomUUID(),osId:o.id,itemId:t.itemId,tarefaId:t.id,setorId:t.setorId,rev:String(o.revisao??''),necessaria:num(c.qtd,1),limite:dataOK(c.limite),reservada:0,separada:0,em,por});
   alocar(g);
  }else g=obter(lista(s),c.id);
  const r=obter(resumo(s),g.id);
  const inteira=g.unidade==='un'||g.unidade==='serviço';
  const medida=x=>{exigir(!inteira||x%1000===0,'Esta unidade exige quantidades inteiras.');return x};
  const log={em,por,operacao};
  if(operacao!=='retirar')exigir(!r.pendente,'Há uma etapa alterada ou encerrada. Reveja o plano.');
  if(operacao==='incluir'){log.qtd=medida(c.qtd);log.osId=c.osId;log.tarefaId=c.tarefaId}
  else if(operacao==='retirar'){
   const l=obter(g.linhas,c.linha);
   exigir(!g.etapa&&!l.separada&&!g.recebido,'Há recebimento, separação ou negociação. Preserve o histórico.');
   g.linhas=g.linhas.filter(x=>x!==l);log.osId=l.osId;log.tarefaId=l.tarefaId;alocar(g);
  }else if(operacao==='verificar'||operacao==='liberar'){
   const l=obter(g.linhas,c.linha),o=obter(s.os,l.osId),t=obter(s.tarefas,l.tarefaId);
   exigir(o.empresa===s.empresa&&!o.encerrada&&!o.cancelada&&!o.bloqueada&&!t.revisar&&!final(t)&&
    t.osId===o.id&&t.itemId===l.itemId&&t.setorId===l.setorId&&l.rev===String(o.revisao??''),'Reveja a etapa e a O.S. antes de confirmar.');
   if(operacao==='verificar'){
    exigir(!l.verificando210&&g.unidade!=='serviço'&&!g.etapa&&!g.saldo&&!g.recebido&&!g.recusado&&l.reservada<l.necessaria&&
     !g.historico.some(x=>x.operacao==='saldo'),'Estoque em conferência ou já registrado no plano.');
    l.verificando210={por,em};
   }else{
    exigir(!l.liberado210&&l.necessaria>0&&l.separada===l.necessaria&&l.reservada===l.necessaria,'Confirme a separação integral antes de liberar no plano.');
    l.liberado210={por,em};
   }
   Object.assign(log,{osId:l.osId,tarefaId:l.tarefaId,linha:l.id});
  }else if(operacao==='saldo'){
   exigir(g.unidade!=='serviço'&&!g.etapa,'Não é possível alterar este estoque durante a negociação.');
   const qtd=medida(num(c.qtd));exigir(qtd+g.recebido>=r.reservado,'O valor informado não cobre as reservas existentes.');
   g.saldo=qtd;log.qtd=qtd;alocar(g);
  }else if(operacao==='cotar'){
   exigir(!g.etapa&&r.aComprar>0,'Sem falta aberta para cotação.');
   g.cotacao={ciclo:crypto.randomUUID(),fornecedor:textoCurto(c.fornecedor),centavos:num(c.centavos,1),chegada:dataOK(c.chegada),qtd:r.aComprar};
   Object.assign(log,g.cotacao);g.etapa='Aguardando aprovação';
  }else if(operacao==='cancelar'){
   exigir(g.etapa==='Aguardando aprovação'||g.etapa==='Aguardando pedido','Só é possível rever antes do pedido.');
   g.etapa='';delete g.cotacao;
  }else if(operacao==='aprovacao'){
   exigir(g.etapa==='Aguardando aprovação','Confira a cotação.');
   log.referencia=textoCurto(c.referencia);g.etapa='Aguardando pedido';
  }else if(operacao==='pedido'){
   exigir(g.etapa==='Aguardando pedido'&&g.cotacao.qtd===r.aComprar&&r.aComprar>0&&!g.transito,'Confira a quantidade e a aprovação externa.');
   log.referencia=textoCurto(c.referencia);
   exigir(!g.historico.some(x=>x.operacao==='pedido'&&x.referencia===log.referencia),'Esta referência já foi vinculada ao material.');
   g.transito=r.aComprar;log.qtd=r.aComprar;g.etapa=g.unidade==='serviço'?'No fornecedor':'Em transporte';
  }else if(operacao==='receber'){
   const boas=medida(num(c.qtd)),ruins=medida(num(c.recusadas));
   exigir(g.transito>0&&boas+ruins>0&&boas+ruins<=g.transito,'Confira o saldo da remessa.');
   log.referencia=textoCurto(c.referencia);
   exigir(!g.historico.some(x=>x.operacao==='receber'&&x.referencia===log.referencia),'Informe uma referência única por recebimento.');
   const antes=new Map(g.linhas.map(l=>[l.id,l.reservada]));
   g.recebido+=boas;g.recusado+=ruins;g.transito-=boas+ruins;
   alocar(g);log.qtd=boas;log.recusadas=ruins;
   // Diferença entre totais arredondados evita perda de centavos nos recebimentos parciais.
   let acumulado=g.historico.filter(x=>x.operacao==='receber'&&x.ciclo===g.cotacao.ciclo).reduce((a,x)=>a+x.qtd,0);
   const custo=q=>Number((BigInt(q)*BigInt(g.cotacao.centavos)+500n)/1000n);
   log.ciclo=g.cotacao.ciclo;log.rateio=[];
   for(const l of g.linhas){
    const qtd=l.reservada-antes.get(l.id);if(!qtd)continue;
    const centavos=custo(acumulado+qtd)-custo(acumulado);exigir(Number.isSafeInteger(centavos),'Custo além do limite.');
    log.rateio.push({osId:l.osId,tarefaId:l.tarefaId,qtd,centavos});acumulado+=qtd;
   }
   if(!g.transito){g.etapa='';delete g.cotacao}
  }else if(operacao==='separar'){
   const l=obter(g.linhas,c.linha);
   const qtd=medida(num(c.qtd,1));exigir(l.separada+qtd<=l.reservada,'A quantidade supera a reserva desta etapa.');
   l.separada+=qtd;log.osId=l.osId;log.tarefaId=l.tarefaId;log.qtd=qtd;
  }else exigir(false,'Operação de suprimentos inválida.');
  exigir(g.historico.length<1000,'Limite de movimentações no plano.');
  g.historico.push(log);return {osId:log.osId||'',alvo:g.material};
 }
 return {resumo,comando};
})();
export const resumoCompras208=compras208.resumo;

// Planejamento por posição. Não autoriza produção, saída, baixa de estoque ou entrega.
// Cada índice na sequência identifica uma peça na mesma revisão do mesmo item.
const modelosKitsPCP=[
 ['letra-luz','Letra iluminada',['Corpo soldado e curado','Face de acrílico','Fundo usinado','Iluminação'],'Montagem de letras'],
 ['letra','Letra sem iluminação',['Corpo acabado','Face','Fundo'],'Montagem de letras'],
 ['fachada','Fachada de ACM',['Estrutura','Revestimento dobrado','Fixação'],'Montagem interna'],
 ['porta','Porta de ACM',['Quadro','Faces','Ferragens'],'Montagem de portas'],
 ['lona','Lona com estrutura',['Estrutura','Impressão acabada'],'Montagem interna'],
 ['placa','Placa adesivada',['Base usinada','Adesivo recortado'],'Montagem interna'],
 ['acrilico','Acrílico',['Peça cortada e acabada','Aplicação ou colagem curada'],'Acabamento'],
 ['brinde','Brinde personalizado',['Produto recebido','Personalização por posição'],'Montagem de kits'],
 ['simples','Peça única por posição',['Peça acabada'],'Conferência']
].map(([id,nome,partes,destino])=>({id,nome,partes,destino}));
const qualidadeKitsPCP=['Projeto e revisão','Medidas','Material','Cores','Quantidade','Acabamento','Montagem','Identificação e destino','Evidências'];
const expedicaoKitsPCP=['Produtos e volumes','Componentes e acessórios','Documentos e projetos'];
function exigirKitPCP(ok,m,status=400){
 if(!ok)throw Object.assign(new Error(m),{status});
}
function textoKitPCP(v){
 exigirKitPCP(typeof v==='string'&&v.trim()&&v.length<=96&&!/[\u0000-\u001f]/.test(v),'Use uma referência válida de até 96 caracteres.');
 return v.trim();
}
function posicoesKitPCP(v,total){
 exigirKitPCP(typeof v==='string'&&v.length>0&&v.length<=5000,'Informe posições como 1-6 ou 2, 5.');
 const ids=new Set();
 for(const parte of v.split(',')){
  const faixa=/^\s*(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*$/.exec(parte);
  exigirKitPCP(faixa,'Use números separados por vírgulas ou intervalos com hífen.');
  const a=Number(faixa[1]),b=Number(faixa[2]||a);
  exigirKitPCP(a>0&&a<=b&&b<=total,'Posição fora da quantidade planejada.');
  for(let i=a;i<=b;i++){
   exigirKitPCP(!ids.has(i),'A mesma posição foi indicada mais de uma vez.');
   ids.add(i);
  }
 }
 return [...ids].sort((a,b)=>a-b);
}
function faixasKitPCP(ids){
 const partes=[];
 for(let i=0;i<ids.length;i++){
  const a=ids[i];
  while(i+1<ids.length&&ids[i+1]===ids[i]+1)i++;
  partes.push(a===ids[i]?String(a):a+'-'+ids[i]);
 }
 return partes.join(', ');
}
function versaoKitPCP(s,o,i){
 const arte=(s.pranchas||[]).filter(p=>p.ativa&&p.osId===o.id&&p.itemId===i.id).map(p=>[p.id,p.revisao,p.versao]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const rota=o.caminhos?.find(x=>x.itemId===i.id);
 return JSON.stringify([o.revisao,i.nome,i.qtd,rota?.paralelo,rota?.passos,rota?.saida,arte]);
}
function roteiroKitPCP(o,k){
 const caminho=o.caminhos?.find(x=>x.itemId===k.itemId);
 const luz=k.modelo==='letra-luz'||caminho?.passos?.includes('eletrica');
 return {
  qualidade:[...qualidadeKitsPCP,...(luz?['Iluminação testada']:[])],
  expedicao:[...expedicaoKitsPCP,...(caminho?.saida==='instalacao'?['Ferramentas e equipamentos','Materiais de instalação','Equipe e transporte']:caminho?.saida==='entrega'?['Responsável e transporte']:[])],
  saida:caminho?.saida||''
 };
}
function travaKitPCP(s,o,i,k){
 if(!o||!i||o.bloqueada||o.encerrada||o.empresa!==s.empresa)return 'O.S. indisponível para alterações.';
 if((s.tarefas||[]).some(t=>t.osId===o.id&&t.itemId===i.id&&t.estado!=='cancelada'&&(t.revisar||t.retrabalho||t.pendente)))return 'O item tem revisão ou retrabalho pendente no quadro.';
 if(k&&k.versao!==versaoKitPCP(s,o,i))return 'O item, o caminho ou o JPG mudou. Planeje uma nova revisão.';
 return '';
}
const aptaKitPCP=(k,j)=>k.situacao[j]==='.'&&k.partes.every(p=>p[j]==='D');
export function resumoKits(s){
 const itens=[];
 for(const k of s.kits||[]){
  const o=s.os.find(x=>x.id===k.osId);
  if(!o)continue;
  const i=o.itens.find(x=>x.id===k.itemId);
  const trava=travaKitPCP(s,o,i,k);
  const aptas=[],pendentes=[],reparos=[],lotes=[],situacoes={M:[],Q:[],E:[],S:[]};
  const totais={montadas:0,conferidas:0,embaladas:0,prontas:0};
  for(let j=0;j<k.qtd;j++){
   const pos=j+1;
   if(!(j%k.lote))lotes.push({de:pos,ate:Math.min(k.qtd,j+k.lote),aptas:0,prontas:0});
   const lote=lotes.at(-1),estado=k.situacao[j];
   if(aptaKitPCP(k,j)&&!trava){aptas.push(pos);lote.aptas++}
   else if(estado==='.')pendentes.push(pos);
   if(k.partes.some(p=>'XP'.includes(p[j])))reparos.push(pos);
   if(estado!=='M'&&estado!=='Q'&&estado!=='E'&&estado!=='S')continue;
   situacoes[estado].push(pos);
   totais.montadas++;
   if('QES'.includes(estado))totais.conferidas++;
   if('ES'.includes(estado))totais.embaladas++;
   if(estado==='S'&&!trava){totais.prontas++;lote.prontas++}
  }
  const componentes=k.partes.map(p=>{
   const faltam=[],prontas=[],viagem=[],refazer=[];
   for(let j=0;j<k.qtd;j++){
    const lista=p[j]==='D'?prontas:p[j]==='T'?viagem:p[j]==='.'?faltam:refazer;
    lista.push(j+1);
   }
   return {recebidas:prontas.length,disponiveis:faixasKitPCP(prontas),faltam:faixasKitPCP(faltam),viagem:faixasKitPCP(viagem),refazer:faixasKitPCP(refazer)};
  });
  itens.push({id:k.id,osId:k.osId,itemId:k.itemId,trava,...roteiroKitPCP(o,k),...totais,componentes,
    conferir:faixasKitPCP(situacoes.M),embalar:faixasKitPCP(situacoes.Q),separar:faixasKitPCP(situacoes.E),separadas:faixasKitPCP(situacoes.S),
    aptas:aptas.length,posicoes:faixasKitPCP(aptas),faltas:faixasKitPCP(pendentes),reparos:faixasKitPCP(reparos),
    lotes:lotes.slice(0,24),totalLotes:lotes.length,lotesProntos:lotes.filter(l=>l.prontas===l.ate-l.de+1).length});
 }
 return {modelos:modelosKitsPCP,itens};
}
export function comandoKits(s,c,ctx){
 exigirKitPCP(ctx?.pcp===true&&!ctx.posto&&ctx.id&&Number.isSafeInteger(ctx.agora),'Somente o PCP pode planejar conjuntos.',403);
 const o=s.os.find(x=>x.id===c.osId),i=o?.itens.find(x=>x.id===c.itemId);
 const atual=(s.kits||[]).find(x=>x.osId===c.osId&&x.itemId===c.itemId);
 const trava=travaKitPCP(s,o,i,c.tipo==='kit.planejar'?null:atual);
 exigirKitPCP(!trava,trava,409);
 const autor={por:ctx.id,em:ctx.agora};
 if(c.tipo==='kit.planejar'){
  exigirKitPCP(!atual||c.kitId===atual.id&&c.substituir===true,'Este item já possui um plano. Confira a revisão.',409);
  exigirKitPCP(Number.isSafeInteger(i.qtd)&&i.qtd>=1&&i.qtd<=1000,'Este painel trabalha com itens de 1 a 1.000 unidades inteiras.');
  const modelo=modelosKitsPCP.find(m=>m.id===c.modelo);
  exigirKitPCP(modelo&&Number.isSafeInteger(c.lote)&&c.lote>0&&c.lote<=i.qtd,'Confira o modelo e a quantidade por lote.');
  const referencia=textoKitPCP(c.referencia);
  exigirKitPCP(!atual||atual.referencia!==referencia&&!atual.anteriores?.some(a=>a.referencia===referencia),'Indique uma referência nova. O plano anterior será arquivado.');
  const vazio='.'.repeat(i.qtd);
  const plano={id:crypto.randomUUID(),osId:o.id,itemId:i.id,modelo:modelo.id,referencia,lote:c.lote,qtd:i.qtd,versao:versaoKitPCP(s,o,i),
   partes:modelo.partes.map(()=>vazio),situacao:vazio,perdas:0,reposicoes:0,movimentos:[],...autor};
  if(atual){
   const {anteriores,...anterior}=atual;
   plano.anteriores=[...(anteriores||[]),anterior];
  }
  s.kits=[...(s.kits||[]).filter(k=>k!==atual),plano];
  return;
 }
 exigirKitPCP(atual&&c.kitId===atual.id,'Plano alterado. Atualize o quadro.',409);
 const k={...atual,partes:[...atual.partes]};
 const registro={...autor,acao:c.tipo,referencia:textoKitPCP(c.referencia)};
 if(c.tipo==='kit.amostra'){
  exigirKitPCP(k.modelo==='brinde'&&!k.amostra,'Confira o modelo e a amostra.');
  k.amostra=registro.referencia;
 }else{
  const pos=posicoesKitPCP(c.posicoes,k.qtd);
  registro.posicoes=faixasKitPCP(pos);
  const componente=['kit.transporte','kit.receber','kit.retrabalho','kit.perda'].includes(c.tipo);
  const idx=c.parte;
  if(componente){
   exigirKitPCP(Number.isSafeInteger(idx)&&idx>=0&&idx<k.partes.length,'Escolha um componente.');
   registro.parte=idx;
  }
  if(k.modelo==='brinde'&&!k.amostra)exigirKitPCP(componente&&idx===0,'Vincule a aprovação da amostra antes de planejar a personalização.');
  const regras=roteiroKitPCP(o,k);
  const verificacoes=c.tipo==='kit.conferir'?regras.qualidade:c.tipo==='kit.separar'?regras.expedicao:null;
  if(verificacoes){
   exigirKitPCP(Array.isArray(c.criterios)&&c.criterios.length===verificacoes.length&&verificacoes.every(x=>c.criterios.includes(x)),'Confira todos os critérios e indique a evidência.');
   registro.criterios=verificacoes;
  }
  if(c.tipo==='kit.separar')exigirKitPCP(['retirada','entrega','instalacao'].includes(regras.saida),'Defina a saída no roteiro antes de conferir a separação.');
  const estados=[...k.situacao],pecas=componente?[...k.partes[idx]]:null;
  for(const p of pos){
   const j=p-1,v=pecas?.[j];
   if(c.tipo==='kit.transporte'){
    exigirKitPCP(v==='.', 'A posição '+p+' já tem um registro.');pecas[j]='T';
   }else if(c.tipo==='kit.receber'){
    exigirKitPCP(c.compativel===true&&c.revisao===k.referencia,'Confirme a revisão e o encaixe das posições selecionadas.');
    exigirKitPCP(v!=='D','A posição '+p+' já foi recebida.');
    if(v==='P')k.reposicoes++;
    pecas[j]='D';
   }else if(c.tipo==='kit.retrabalho'||c.tipo==='kit.perda'){
    exigirKitPCP(v==='D'||v==='X'&&c.tipo==='kit.perda','Confira a posição '+p+' antes de isolar a peça.');
    const perda=c.tipo==='kit.perda';
    if(perda)k.perdas++;
    pecas[j]=perda?'P':'X';estados[j]='.';
   }else if(c.tipo==='kit.montar'){
    exigirKitPCP(aptaKitPCP(k,j),'Conjunto '+p+' incompleto ou já montado.');estados[j]='M';
   }else{
    const par=c.tipo==='kit.conferir'?'MQ':c.tipo==='kit.embalar'?'QE':c.tipo==='kit.separar'?'ES':'';
    exigirKitPCP(par&&estados[j]===par[0],'Confira a etapa anterior da posição '+p+'.');
    estados[j]=par[1];
   }
  }
  k.situacao=estados.join('');
  if(componente)k.partes[idx]=pecas.join('');
 }
 k.movimentos=[...atual.movimentos,registro];
 s.kits=s.kits.map(x=>x===atual?k:x);
}


import {conflitosAgenda as colisao208,conferirVolumes as volumes208} from './pcp-planejamento.mjs';

// O plano fica separado de tarefas, visitas, recursos e aceites oficiais.
// Somente os vínculos conhecidos geram referências ao cadastro. Sem cadastro,
// os números de cenário representam capacidade hipotética compartilhada.
const agenda208=(()=>{
 const lista=a=>Array.isArray(a)?a:[];
 const ok=(val,msg,status=400)=>{if(!val)throw Object.assign(Error(msg),{status})};
 const buscar=(a,id,msg)=>{const l=lista(a).filter(x=>x.id===id);ok(typeof id==='string'&&id&&l.length===1,msg);return l[0]};
 const texto=(x,n=180)=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+/g,' ').trim().slice(0,n):'';
 const unicos=x=>{ok(Array.isArray(x)&&x.length<=60&&x.every(i=>typeof i==='string'&&i.length<=180&&i)&&new Set(x).size===x.length,'Confira a seleção sem repetições.');return x};
 const numero=(x,min,max)=>{ok(Number.isSafeInteger(x)&&x>=min&&x<=max,'Confira a quantidade ou os minutos previstos.');return x};
 const tipos=['instalacao','entrega','retirada'];
 function catalogo(s){
  const recursos=(itens,tipo,n)=>lista(itens).length?itens.filter(x=>x.ativo!==false&&!x.manutencao&&x.disponivel!==false)
   .map(x=>({id:x.id,nome:x.nome,pessoas:lista(x.pessoas),lugares:x.lugares})):
   Array.from({length:n},(_,i)=>({id:'cenario-'+tipo+'-'+(i+1),nome:tipo+' '+(i+1)+' · simulação',simulado:true}));
  return {equipes:Array.isArray(s.equipesPlano208)?recursos(s.equipesPlano208,'Equipe',0):recursos(s.equipes,'Equipe',6),veiculos:Array.isArray(s.frotaPlano210)?recursos(s.frotaPlano210,'Veículo',0):recursos(s.veiculos,'Veículo',6),ferramentas:recursos(s.ferramentas,'Kit',6)};
 }
 function janela(v){
  const {data,inicio,fim}=v;
  const hora=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);
  ok(typeof data==='string'&&/^20\d\d-\d\d-\d\d$/.test(data)&&Number.isFinite(Date.parse(data))&&new Date(data).toISOString().slice(0,10)===data&&hora(inicio)&&hora(fim)&&inicio<fim,'Revise a data e a janela da visita em Brasília.');
  const minutos=h=>Date.parse(data+'T'+h+':00-03:00')/60000;
  const margem=numero(v.deslocamento??0,0,1440);
  const recursos=[v.equipeId&&'equipe:'+v.equipeId,v.apoioId&&'equipe:'+v.apoioId,v.veiculoId&&'veículo:'+v.veiculoId,
   ...lista(v.pessoas).map(k=>'pessoa:'+k),...lista(v.ferramentaIds).map(k=>'ferramenta:'+k)].filter(Boolean);
  return {inicio:minutos(inicio)-margem,fim:minutos(fim)+margem,recursos:[...new Set(recursos)]};
 }
 function reservar(s,v){
  const j=janela(v);
  if(!j.recursos.length)return;
  const existentes=[...lista(s.saidas208).filter(a=>a.id!==v.id),...lista(s.visitas)];
  for(const outro of existentes){
   if(outro.cancelada)continue;
   const anterior=janela(outro);
   // Visitas anteriores usam texto livre. Considerar nomes completos, sem casar por aproximação.
   const nomes=typeof outro.ferramentas==='string'?outro.ferramentas.split(/[,;\n]/).map(n=>n.trim().toLowerCase()):[];
   for(const f of catalogo(s).ferramentas){
    const chave='ferramenta:'+f.id;
    if(nomes.includes(texto(f.nome).toLowerCase())&&!anterior.recursos.includes(chave))anterior.recursos.push(chave);
   }
   if(!anterior.recursos.length)continue;
   const comum=anterior.recursos.find(r=>j.recursos.includes(r));
   if(!comum)continue;
   const conflito=colisao208(j,[anterior]).length||((outro.saida||outro.partida)&&!outro.retorno&&j.inicio>=anterior.inicio);
   ok(!conflito,'Conflito de '+comum.split(':')[0]+' com outra programação. Confira a ida, a volta e o retorno pendente.',409);
  }
 }
 function escala(s,v){
  const cat=catalogo(s);
  const ferramentas=v.ferramentaIds.map(k=>buscar(cat.ferramentas,k,'Ferramenta indisponível.'));
  if(v.destino==='retirada'){
   ok(!v.equipeId&&!v.apoioId&&!v.veiculoId&&!v.pessoas.length&&!v.ferramentaIds.length&&!v.deslocamento,'A retirada não reserva recursos externos.');
   return {equipe:'Retirada no balcão',pessoas:[],veiculo:'Sem veículo',ferramentas:[]};
  }
  const eq=buscar(cat.equipes,v.equipeId,'Selecione uma equipe disponível.');
  const apoio=v.apoioId?buscar(cat.equipes,v.apoioId,'Equipe de apoio indisponível.'):null;
  if(apoio)ok(v.destino==='instalacao'&&v.equipeId!==v.apoioId&&!apoio.simulado&&!eq.simulado,'Selecione equipes diferentes do cadastro para a instalação.');
  const carro=buscar(cat.veiculos,v.veiculoId,'Selecione um veículo disponível.');
  const pessoas=v.pessoas.map(id=>{
   const p=buscar(s.pessoas,id,'Pessoa indisponível no RH.');
   ok(p.ativo===true&&!p.desligado&&!p.idBloqueado&&!p.idRepetido&&!p.ausente&&!p.ferias&&p.disponivel!==false,'Revise a disponibilidade da equipe.');
   const equipeId=eq.simulado||eq.pessoas.includes(id)?eq.id:apoio?.pessoas.includes(id)?apoio.id:'';
   ok(equipeId,'Participante fora da equipe selecionada.');
   return {id,nome:p.nome,equipeId};
  });
  ok(pessoas.length&&v.pessoas.includes(v.liderId)&&v.pessoas.includes(v.motoristaId),'Inclua responsável e condutor entre os participantes.');
  if(apoio)ok(pessoas.some(p=>p.equipeId===apoio.id)&&pessoas.some(p=>p.id===v.liderId&&p.equipeId===eq.id),'Inclua um membro exclusivo da equipe de apoio e um líder da equipe principal.');
  ok(carro.simulado||Number(carro.lugares)>=pessoas.length,'Lotação insuficiente ou pendente no veículo.');
  ok(v.destino!=='instalacao'||ferramentas.length,'Reserve ao menos um kit para a instalação.');
  return {equipe:eq.nome,...(apoio?{apoio:apoio.nome}:{}),veiculo:carro.nome,pessoas,ferramentas:ferramentas.map(f=>f.nome),
   lider:pessoas.find(p=>p.id===v.liderId).nome,condutor:pessoas.find(p=>p.id===v.motoristaId).nome};
 }
 const comprometida=v=>v.cancelada?0:!v.retorno&&v.destino!=='retirada'?v.qtd:v.conferencia?.qtd??v.atendimento?.qtd??v.qtd;
 function resumo(s,prevKits){
  const planos=lista(s.saidas208),visitas=lista(s.visitas).filter(x=>!x.cancelada),tarefas=lista(s.tarefas).filter(t=>t.estado!=='cancelada');
  const linhas=[];
  const kits=lista(s.kits).length?(prevKits||resumoKits(s)).itens:[];
  for(const o of lista(s.os))for(const i of lista(o.itens)){
   const tt=tarefas.filter(t=>t.osId===o.id&&t.itemId===i.id);
   const destino=lista(o.caminhos).find(x=>x.itemId===i.id)?.saida||tt.find(t=>t.saida)?.saida||(tt.some(t=>t.grupo==='Instalação')?'instalacao':'');
   if(!tipos.includes(destino)||!Number.isSafeInteger(i.qtd)||i.qtd<=0)continue;
   // Um serviço impedido continua na viagem original até a devolução.
   const refs=new Set(visitas.filter(v=>v.osId===o.id).flatMap(v=>[
    ...lista(v.tarefas),...(!v.retorno?lista(v.impedidas).map(z=>z.id):[])]));
   const vinculos=tt.filter(t=>refs.has(t.id)||t.grupo==='Instalação'&&t.estado==='concluida');
   const semOrigem=[...refs].some(id=>!tarefas.some(t=>t.osId===o.id&&t.id===id))||
    vinculos.some(t=>!Number.isSafeInteger(t.qtd)||t.qtd<1);
   const originais=vinculos.reduce((n,t)=>n+(Number.isSafeInteger(t.qtd)?t.qtd:0),0);
   const prev=planos.filter(p=>p.osId===o.id&&p.itemId===i.id&&!p.assistencia&&!p.cancelada);
   const reservado=prev.reduce((n,v)=>n+comprometida(v),0);
   const conferido=prev.reduce((n,v)=>n+(v.conferencia?.qtd||0),0);
   const aceito=prev.reduce((n,v)=>n+(v.aceite?.qtd||0),0);
   const conjunto=kits.find(k=>k.osId===o.id&&k.itemId===i.id);
   const emExpedicao=prev.filter(v=>v.partida).reduce((n,v)=>n+comprometida(v),0);
   const kitLivre=conjunto?Math.max(0,conjunto.prontas-emExpedicao-originais):null;
   const producao=tt.filter(t=>t.conferencia&&!t.saida&&t.grupo!=='Instalação');
   const componentes=[...new Set(tt.map(t=>texto(t.componente,160)).filter(Boolean))];
   const necessidades=lista(s.compras208).filter(g=>g.linhas.some(l=>l.osId===o.id&&l.itemId===i.id));
   const materiaisPendentes=necessidades.reduce((n,g)=>n+g.linhas.filter(l=>l.osId===o.id&&l.itemId===i.id&&l.separada<l.necessaria).length,0);
   const materiais=lista(s.materiais).filter(m=>tt.some(t=>t.id===m.tarefaId)).map(m=>texto(m.nome,160)).filter(Boolean);
   materiais.push(...necessidades.map(g=>g.material+' ('+g.unidade+')'));
   const kit=['Produto, quantidade e identificação','Medidas, materiais, cores e acabamento','Projeto e revisão de referência',
    ...componentes.map(k=>'Componente · '+k),...materiais.map(k=>'Material · '+k),
    'Volumes, acessórios e documentos',...(destino==='retirada'?['Responsável pela retirada']:['Acesso e confirmação do cliente','Carga, transporte, equipe e segurança']),
    ...(destino==='instalacao'?['Fixadores, ferramentas e EPIs','Montagem e testes de iluminação aplicáveis','Fotos previstas antes, durante e depois']:[])];
   linhas.push({osId:o.id,itemId:i.id,nome:i.nome,qtd:i.qtd,destino,originais,reservado,conferido,aceito,kitLivre,materiaisPendentes,
    livre:semOrigem?0:Math.max(0,i.qtd-originais-reservado),excesso:semOrigem||originais+reservado>i.qtd,
    pronta:!!(o.liberada&&!o.bloqueada&&producao.length&&producao.every(t=>t.estado==='concluida'&&!t.revisar&&!t.pendente)),
    kit:[...new Set(kit)],servicos:tt.filter(t=>t.grupo==='Instalação'||t.saida&&!t.conferencia).map(t=>texto(t.nome))});
  }
  return {linhas,...catalogo(s)};
 }
 function comando(s,c,ctx){
  ok(ctx?.pcp===true&&!ctx.posto&&ctx.id&&Number.isFinite(ctx.agora),'Somente o PCP pode alterar o planejamento de saídas.',403);
  const o=buscar(s.os,c.osId,'Identifique a O.S. do plano.');
  ok(!o.empresa||o.empresa===s.empresa,'O.S. fora desta empresa.',403);
  const planos=lista(s.saidas208),marca={em:ctx.agora,por:ctx.id};
  const existente=c.tipo!=='saida.planejar'?buscar(planos,c.id,'Simulação inexistente.'):null;
  if(existente)ok(existente.osId===o.id&&!existente.cancelada&&c.revisao===existente.revisao,'A simulação mudou. Atualize a tela.',409);
  const itemId=existente?.itemId||c.itemId;
  const l=resumo(s).linhas.find(x=>x.osId===o.id&&x.itemId===itemId);
  if(c.tipo!=='saida.cancelar'){
   ok(l&&!o.encerrada&&!o.cancelada&&!o.bloqueada&&!o.finalizadaEm,'Revise a origem e o caminho do item.');
   ok(!l.excesso&&(!existente||existente.destino===l.destino&&existente.total===l.qtd&&existente.nome===l.nome),'O saldo ou o destino mudou. Reveja o plano.',409);
  }
  if(!existente){
   ok(planos.length<500,'O planejamento alcançou o limite de 500 simulações.');
   let max=l.livre;
   if(c.assistencia){
    const a=buscar(planos,c.assistencia,'Escolha um atendimento aceito para simular assistência.');
    ok(a.osId===o.id&&a.itemId===itemId&&!a.assistencia&&a.aceite?.qtd&&!a.cancelada,'Atendimento sem aceite simulado.');
    ok(a.destino==='retirada'||a.retorno,'Simule o retorno antes da assistência.');
    ok(!planos.some(p=>p.assistencia===a.id&&!p.cancelada&&(!p.conferencia||p.destino!=='retirada'&&!p.retorno)),'Há uma assistência em aberto.');
    max=a.aceite.qtd;
   }
   const v={id:crypto.randomUUID(),osId:o.id,itemId,revisao:1,simulacao:true,criada:marca,destino:l.destino,assistencia:c.assistencia||'',
    nome:l.nome,qtd:numero(c.qtd,1,max),total:l.qtd,local:texto(c.local),acesso:texto(c.acesso),data:c.data,inicio:c.inicio,fim:c.fim,
    deslocamento:numero(c.deslocamento??0,0,1440),equipeId:c.equipeId||'',veiculoId:c.veiculoId||'',pessoas:unicos(c.pessoas||[]),
    apoioId:c.apoioId||'',liderId:c.liderId||'',motoristaId:c.motoristaId||'',ferramentaIds:unicos(c.ferramentaIds||[]),kit:l.kit,servicos:l.servicos,separados:[]};
   ok(v.local,'Informe o local previsto.');
   if(v.destino==='retirada'){v.liderId='';v.motoristaId=''}
   ok(v.kit.length<=60,'Revise a composição do kit de saída.');
   v.escala=escala(s,v);reservar(s,v);
   s.saidas208=[...planos,v];return;
  }
  const v=structuredClone(existente);
  if(c.tipo==='saida.cancelar'){
   ok(!lista(s.controles214).some(a=>a.id===v.id&&a.osId===v.osId&&a.itemId===v.itemId&&a.inicio&&!a.fim),
    'Termine o acompanhamento da visita antes de cancelar o plano.',409);
   ok(!v.partida,'Não cancele uma simulação em andamento.');v.cancelada=marca;
  }else if(c.tipo==='saida.kit'||c.tipo==='saida.expedir'){
   ok(!v.partida,'Etapa de expedição já simulada.');
   ok(!l.kit.some(x=>x.length>180),'Revise os componentes do kit. Há um nome extenso.');
   const selecao=unicos(c.separados);
   const ver=volumes208(l.kit,selecao.map(id=>({id,conferido:true})));
   ok(!ver.estranhos.length,'Há itens fora da lista da expedição.');
   v.kit=l.kit;v.separados=selecao;
   if(c.tipo==='saida.expedir'){
    ok(v.assistencia||!l.materiaisPendentes,'Separe os materiais do item no plano de Compras antes da saída simulada.');
    ok(ver.liberar,'Complete a lista de expedição simulada.');
    ok(v.assistencia||l.kitLivre==null||l.kitLivre>=v.qtd,'Conclua a separação das posições no painel de kits antes de expedir.');
    reservar(s,v);const atual=escala(s,v);
    ok(['equipe','apoio','veiculo','lider','condutor'].every(k=>v.escala[k]===atual[k])&&v.escala.pessoas.every((p,i)=>p.id===atual.pessoas[i].id&&p.nome===atual.pessoas[i].nome&&(!p.equipeId||p.equipeId===atual.pessoas[i].equipeId))&&v.escala.ferramentas.every((f,i)=>f===atual.ferramentas[i]),'A composição prevista mudou. Refaça o planejamento.',409);
    v.partida=marca;
   }
  }else if(c.tipo==='saida.atender'){
   ok(v.partida&&!v.atendimento,'Simule a expedição primeiro ou confira a visita.');
   const qtd=numero(c.qtd,0,v.qtd),motivo=texto(c.motivo);
   ok(qtd===v.qtd||motivo,'Indique o impedimento do saldo.');
   v.atendimento={...marca,qtd,motivo};
  }else if(c.tipo==='saida.voltar'){
   ok(v.destino!=='retirada'&&v.atendimento&&!v.retorno&&c.devolucao===true,'Revise atendimento, veículo e devolução.');
   v.retorno=marca;
  }else if(c.tipo==='saida.conferir'){
   ok(v.atendimento&&!v.conferencia&&c.qualidade===true,'Revise o serviço, a qualidade e as evidências previstas.');
   const qtd=numero(c.qtd,0,v.atendimento.qtd),motivo=texto(c.motivo);
   ok(qtd===v.atendimento.qtd||motivo,'Indique o que deverá ser corrigido.');
   v.conferencia={...marca,qtd,motivo};
  }else if(c.tipo==='saida.aceite'){
   ok(v.conferencia?.qtd&&!v.aceite&&c.cliente===true,'Revise a conferência antes do aceite simulado.');
   v.aceite={...marca,qtd:v.conferencia.qtd};
  }else ok(false,'Ação de planejamento desconhecida.');
  v.revisao++;s.saidas208=planos.map(a=>a.id===v.id?v:a);
 }
 // Apenas leitura. Usar a mesma validação de escala e de conflitos da agenda.
 function rever(s,v){
  const avisos=[];
  try{
   const atual=escala(s,v);
   if(['equipe','apoio','veiculo','lider','condutor'].some(k=>v.escala?.[k]!==atual[k])||
    v.escala?.pessoas?.length!==atual.pessoas.length||v.escala.pessoas.some((p,i)=>p.id!==atual.pessoas[i].id||p.nome!==atual.pessoas[i].nome||p.equipeId&&p.equipeId!==atual.pessoas[i].equipeId)||
    v.escala?.ferramentas?.length!==atual.ferramentas.length||v.escala.ferramentas.some((f,i)=>f!==atual.ferramentas[i]))
     avisos.push('Rever a composição da equipe, veículo e ferramentas.');
  }catch(e){avisos.push(e.status?e.message:'Rever equipe e veículo.')}
  try{reservar(s,v)}catch(e){avisos.push(e.status?e.message:'Rever a janela de atendimento.')}
  return avisos;
 }
 return {comando,resumo,rever};
})();
export function comandoSaidas208(s,c,ctx){return agenda208.comando(s,c,ctx)}
export function resumoSaidas208(s,prevKits){return agenda208.resumo(s,prevKits)}

// Janelas hipotéticas do PCP. A disponibilidade, as escalas e as habilitações
// continuam sob os cadastros originais, inclusive depois do fim da janela.
export function comandoRecursos208(s,c,ctx){
 const validar=(cond,msg,status=400)=>{if(!cond)throw Object.assign(Error(msg),{status})};
 validar(ctx?.pcp===true&&!ctx.posto&&ctx.id&&Number.isSafeInteger(ctx.agora),'Somente o PCP pode planejar uma janela.',403);
 const agenda=s.agenda208||[],autor={por:ctx.id,em:ctx.agora};
 if(c.tipo==='recurso208.cancelar'){
  const plano=agenda.find(a=>a.id===c.id);
  validar(plano&&!plano.cancelada&&plano.fim>ctx.agora&&plano.maquinaId===c.maquinaId,'O plano de parada mudou. Atualize a tela.',409);
  s.agenda208=agenda.map(a=>a.id===plano.id?{...a,cancelada:autor}:a);
  return;
 }
 validar(c.tipo==='recurso208.planejar','Operação de manutenção desconhecida.');
 const achou=(s.maquinas||[]).filter(m=>m.id===c.maquinaId);
 validar(typeof c.maquinaId==='string'&&c.maquinaId&&achou.length===1,'Confira a máquina no cadastro.');
 validar(['preventiva','corretiva','inspecao'].includes(c.classe),'Selecione o tipo de intervenção.');
 const {inicio,fim}=c;
 validar([inicio,fim].every(v=>Number.isSafeInteger(v)&&v%60000===0)&&inicio>=Math.floor(ctx.agora/60000)*60000&&inicio<fim&&fim<=8640000000000000,'Informe uma janela futura válida em Brasília.');
 validar(typeof c.motivo==='string'&&c.motivo.trim()&&c.motivo.length<=180&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(c.motivo),'Indique o motivo em até 180 caracteres.');
 validar(!agenda.some(a=>!a.cancelada&&a.maquinaId===c.maquinaId&&a.inicio<fim&&a.fim>inicio),'Há outra intervenção planejada para essa máquina no intervalo.',409);
 const abertas=new Set((s.os||[]).filter(o=>!o.encerrada&&!o.cancelada).map(o=>o.id));
 const previstas=(s.tarefas||[]).filter(t=>(t.maquinaPlanejadaId||t.maquinaId)===c.maquinaId&&abertas.has(t.osId)&&!['cancelada','concluida'].includes(t.estado));
 s.agenda208=agenda.concat({id:crypto.randomUUID(),maquinaId:c.maquinaId,nome:achou[0].nome,inicio,fim,classe:c.classe,
  motivo:c.motivo.trim(),criada:autor,simulacao:true,etapas:previstas.length,ordens:new Set(previstas.map(t=>t.osId)).size});
}

// Projeções de leitura distintas do cadastro de execução e das versões de cada ordem.
function recursoCfg(s,id){
 return s.estrutura?.ativa?.maquinas.find(m=>(m.patrimonio||m.id)===id);
}
function maquinasPlanejaveis(s){
 const locais=(s.estrutura?.ativa?.maquinas||[]).filter(m=>!m.patrimonio&&m.ativo!==false);
 return s.maquinas.concat(locais.map(m=>({id:m.id,nome:m.nome,uso:m.operacao,prevista:true,setores:[],disponivel:false,largura:m.largura,setorPrevisto:m.setor})));
}
function bloqueioCfg(s,t,id,executar=false){
 const ficha=recursoCfg(s,id);
 if(!ficha)return '';
 if(ficha.manutencao||ficha.ativo===false)return 'Máquina em manutenção ou inativa';
 if(ficha.largura&&t.largura&&Number(t.largura)>Number(ficha.largura))return 'Largura maior que a da máquina';
 if(ficha.espessura&&t.espessura&&Number(t.espessura)>Number(ficha.espessura))return 'Espessura acima do limite';
 if(executar&&(!ficha.patrimonio||!ficha.largura||!ficha.perfil||!ficha.material))return 'A confirmar · confira patrimônio, largura, material e perfil da máquina';
 return '';
}
function exibirEstrutura(s,ctx,vista,ampla){
 if(!s.piloto)return;
 const cat=s.estrutura?.ativa?.versao||ampla?catalogo(s):null;
 if(!cat)return;
 const ativos=cat.setores.filter(k=>k.ativo!==false).sort((a,b)=>a.ordem-b.ordem);
 if(s.estrutura?.ativa?.versao){
  if(ampla)vista.estados209=cat.estados.map(({id,nome,ordem,visivel})=>({id,nome,ordem,visivel}));
  vista.mapa209=ativos.filter(k=>k.mapa).map(({id,nome,grupo,tipo,descricao,cor,icone,apelido})=>({id,nome,area:grupo,tipo:tipo==='fila'?'Fila':'Setor',descricao,cor,icone,apelido}));
  if(ampla){
   vista.ordem209=ativos.filter(k=>k.planejamento).map(({id,nome,ordem,cor})=>({id,nome,ordem,cor}));
   const exibir=x=>{const k=ativos.find(k=>k.id===x.id);return k?{...x,nome:k.nome}:x};
   vista.setores=vista.setores.map(exibir);
   vista.destinosQuadro=vista.destinosQuadro.map(exibir);
   vista.filas209=maquinasPlanejaveis(s).map(m=>{
    const f=recursoCfg(s,m.id);
    if(!f)return m;
    return {...m,nome:f.nome,nomeOrigem:m.nome,largura:[f.largura,m.largura].filter(x=>Number(x)>0).map(Number).sort((a,b)=>a-b)[0],
     indisponivel:!!f.manutencao||f.ativo===false,disponivel:m.disponivel&&!f.manutencao&&f.ativo!==false,
     confirmar:!f.patrimonio||!f.perfil||!f.material||!f.largura,setorPrevisto:f.setor};
   });
  }
 }
 if(ampla){
  vista.oficina210=organizacao210(cat);
  if(Array.isArray(s.quadro211))vista.quadro211=s.quadro211;
  const porId=new Map(vista.oficina210.map(k=>[k.id,k]));
  for(const t of vista.tarefas){
   const setor=area210(t);
   t.area210=porId.has(setor)?setor:t.setorId;
  }
  vista.filas209=(vista.filas209||vista.maquinas).map(m=>({...m,grupo210:grupoMaquina210(m)}));
  vista.modelos209=cat.processos.filter(p=>p.ativo!==false);
  vista.revisao209=s.estrutura?.ativa?.versao||0;
  if(ctx.gestao){
   const draft=rascunho(s);
   vista.central209={catalogo:cat,rascunho:draft,impacto:impacto(s,draft||cat),
    historico:(s.estrutura?.historico||[]).map(({versao,autor,em,motivo,acao})=>({versao,autor,em,motivo,acao}))};
  }
 }
 // O posto recebe só as opções visuais da tarefa visível. Sem dados da gestão.
 const porOS=new Map(s.os.map(o=>[o.id,o]));
 const operacoes=new Map(s.tarefas.map(t=>[t.id,t.operacao209]));
 for(const t of vista.tarefas){
  const o=porOS.get(t.osId),visual=s.visuais209?.[o?.visual209];
  if(!visual||(!ampla&&!ctx.posto))continue;
  const i=o.itens.find(i=>i.id===t.itemId);
  const modo=ctx.posto?'posto':ctx.pcp?'pcp':'gestao';
  const filtros={setor:t.setorId,maquina:t.maquinaPlanejadaId||t.maquinaId,operacao:operacoes.get(t.id),produto:i?.contexto?.produto||i?.produto||i?.nome};
  let melhor=-1;
  for(const m of visual.cards){
   if(!m.ativo||m.perfil&&m.perfil!=='todos'&&m.perfil!==modo)continue;
   const chaves=Object.keys(filtros).filter(k=>m[k]);
   if(chaves.some(k=>m[k]!==filtros[k]))continue;
   const peso=chaves.length*2+(m.perfil&&m.perfil!=='todos'?1:0);
   if(peso<melhor)continue;
   melhor=peso;
   t.modelo209={cor:m.cor,campos:m.campos,destaque:m.destaque,checklist:m.checklist,prioridade:m.prioridade,obrigatorios:m.obrigatorios,etiqueta:m.etiqueta};
  }
  const est=visual.estados.find(e=>e.id===t.estado);
  if(est)t.estado209={nome:est.nome,cor:est.cor,alerta:est.alerta};
 }
}
function fixarVisual209(s){
 const cat=s.estrutura?.ativa;
 if(!cat?.versao)return {};
 const id='v'+cat.versao;
 (s.visuais209??={})[id]??={estados:cat.estados,cards:cat.cards.map(m=>({...m,maquina:cat.maquinas.find(k=>k.id===m.maquina)?.patrimonio||m.maquina}))};
 return {visual209:id};
}
// O cliente envia somente a chave do modelo. As dependências e as conferências
// são montadas aqui. Uma cópia do roteiro permanece atrelada ao item original.
function criarComModelo(s,o,c){
 const cat=catalogo(s),p=obter(cat.processos,c.modeloId);
 exigir(c.revisao===(s.estrutura?.ativa?.versao||0)&&p.ativo!==false,'Modelo alterado. Atualize e confira o caminho.',409);
 const passos=p.etapas.map(e=>e.operacao);
 const detalhes=p.etapas.map((e,i)=>{
  const d={passo:passos[i]};
  if(e.maquina){
   const m=obter(cat.maquinas,e.maquina);
   exigir(m.ativo!==false&&!m.manutencao,'Confira a máquina prevista.');
   d.maquina=m.patrimonio||m.id;
  }
  if(e.tipoTinta||e.cor)d.pintura={tipo:e.tipoTinta,cor:e.cor};
  return d;
 });
 const dados={itemId:c.itemId,passos,detalhes,saida:p.saida,equipePlanoId:c.equipePlanoId,...(p.tipoLetra?{tipoLetra:p.tipoLetra}:{})};
 programarCaminho(s,o,dados,p);
}
function etapasDoModelo(p,saida){
 exigir(p.etapas.length>=1&&p.etapas.length<=16,'Confira o tamanho do roteiro.');
 const avulsa=conferenciaAvulsa213(p.etapas.map(e=>e.operacao),saida);
 const pendentes=new Set(),ids=new Map();
 const lista=p.etapas.map((e,i)=>{
  const op=obter(passosOficina,e.operacao);
  exigir(!ids.has(e.id)&&e.depende.every(id=>ids.has(id)),'Reveja a ordem e os pré-requisitos do modelo.');
  const depende=e.depende.map(id=>ids.get(id));
  depende.forEach(k=>pendentes.delete(k));pendentes.add(i);ids.set(e.id,i);
  exigir(e.setor===op.setorId||e.setor.startsWith('cfg-'),'Confira o setor desta operação.');
  return {nome:e.nome||op.operacao,setorId:e.setor,operacao209:op.id,grupo:avulsa?'':'Produção',recurso:!!op.uso,usoRecurso:op.uso,
    conferencia:!!e.conferencia,componente:e.componente||'',depende,referencia209:{documento:e.documento,responsavel:e.responsavel,
     prazo:e.prazo,liberacao:e.liberacao,retrabalho:e.retrabalho,opcional:e.opcional}};
 });
 exigir(avulsa||[...pendentes].every(k=>!obter(passosOficina,p.etapas[k].operacao).preparacao),'Conecte as etapas de apoio à produção.');
 lista.push({nome:avulsa||'Conferir produção',setorId:lista.at(-1).setorId,conferencia:true,grupo:'',recurso:false,depende:[...pendentes]});
 for(const [setorId,nome,conferencia=false] of obter(saidasOficina,saida).fim)
  lista.push({setorId,nome,conferencia,grupo:'',recurso:false,saida,depende:[lista.length-1]});
 return lista;
}

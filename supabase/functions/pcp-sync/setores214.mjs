import {visitaFechada} from './visitas.mjs';

// Índices de leitura. Uma coluna referencia o ID original e nunca representa
// uma passagem, uma dependência nova ou um destino permitido para movimentação.
const conferir=['conferir','Conferência'];
const corte=['corte','Corte e usinagem','router','acrilico'];
const montagem=['montagem','Montagem interna','letras'];
const eletrica=['eletrica','Elétrica e testes','teste-eletrico'];
const pintar=['pintura','Pintura e secagem'];
const corpo=['corpo','Dobra e soldagem','soldagem'];
const unir=['montagem-letras','Montagem de letras','montar-letras'];
const acabamento=['acabamento','Acabamento','laminacao','refile','ilhos','solda-lona','bastao','mascara'];
const impressao=['impressao','Impressão'];
const recorte=['recorte','Recorte digital','meio-corte','contorno','corte-total','cartela'];
const acrilico=['acrilicos','Acrílicos','dobrar-acrilico','polir-acrilico'];
const estrutura=['serralheria','Estrutura'];
const dobra=['acm','Dobra e preparação do ACM'];
const letras='familia-letras',placas='familia-placas';
// Cada linha contém a chave da coluna, o título e, quando necessário, os
// outros códigos que compartilham a fila. Uma coluna vazia não cria serviço.
const estruturaPorSetor=new Map(Object.entries({
 comercial:[['triagem','Triagem'],['atendimento','Atendimento','comercial'],['posvenda','Pós-venda'],conferir],
 projetos:[['medicao','Medição'],['criar','Criação','design'],['arte','Projeto'],['arte-final','Arte-final'],conferir],
 pcp:[['planejar','Planejamento','pcp'],['apoio-os','Apoio da O.S.'],['terceiro','Terceirização'],conferir],
 suprimentos:[['estoque','Estoque','suprimentos'],['compras','Compras'],['recebimento','Recebimento'],['separar-item','Separação'],conferir],
 impressao:[impressao,['recorte','Plotter e recorte','meio-corte','contorno','corte-total'],['cartela','Cartelas'],conferir],
 router:[['router','Corte e usinagem','usinagem'],['acrilico','Corte de acrílico'],conferir],
 uv:[['amostra','Amostra'],['uv','Personalização','brindes'],['kit','Montagem de kits'],conferir],
 serralheria:[['metalurgia','Preparação de perfis'],estrutura,conferir],
 corpo:[corpo,conferir],
 pintura:[pintar,conferir],
 acrilicos:[['acrilicos','Fabricação'],['dobrar-acrilico','Dobra'],['polir-acrilico','Polimento'],conferir],
 'montagem-letras':[unir,conferir],
 acabamento:[['laminacao','Laminação'],['refile','Refile'],['acabamento','Acabamento'],['solda-lona','Solda de lona'],
  ['ilhos','Ilhós'],['bastao','Bastões'],['mascara','Máscara'],conferir],
 letras:[dobra,montagem,['eletrica','Elétrica'],['teste-eletrico','Teste de iluminação'],conferir],
 portas:[['portas','Montagem de portas'],['ferragens','Ferragens'],['ajuste-portas','Ajuste e teste'],['outros-conjuntos','Outras montagens'],conferir],
 expedicao:[conferir,['embalagem','Embalagem','expedicao'],['kit-campo','Kit de instalação'],['retirada','Retirada'],['entrega','Entrega']],
 instalacao:[['programacao','Programação'],['instalacao','Instalação'],['externo','Acabamento em campo'],conferir],
 conferencia:[['conferir','Conferência da instalação'],['revisao','Revisão e retrabalho']],
 [letras]:[corte,corpo,pintar,acrilico,unir,eletrica,montagem,conferir],
 [placas]:[corte,dobra,estrutura,pintar,impressao,recorte,acabamento,montagem,conferir]
}));
const opLetras=new Set(['soldagem','corpo','montar-letras','montagem-letras']);
const componentesLetra=new Set(['Corpo','Face','Fundo','Letra']);
const ignorar=new Set(['atendimento','criar','arte','medicao','arte-final','planejar','apoio-os','compras','terceiro','recebimento',
 'estoque','separar-item','embalagem','kit-campo','externo']);
const foraDaProducao=new Set(['comercial','projetos','pcp','suprimentos','expedicao','conferencia','instalacao','financeiro','direcao']);
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
function familiaDoItem(c){
 const origem=c.paralelo||c.modelo209?.origem;
 if(origem==='fachada-led')return 'mista';
 if(origem==='luminoso')return letras;
 if(origem==='fachada')return placas;
 // Usar a referência congelada na programação. Não classificar pela descrição
 // livre da ordem, pela posição, nem pelo nome atual do produto na origem.
 const grupo=normal(c.ficha209?.grupo||c.modelo209?.familia);
 if(/^(letras?|letreiros?)( |$)/.test(grupo))return letras;
 if(/^(placas?|fachadas?|painel de acm|paineis de acm)( |$)/.test(grupo))return placas;
 if(c.passos?.some(k=>opLetras.has(k)))return letras;
 return '';
}
function porItem(vista){
 const familias=new Map();
 for(const o of vista.os){
  const itens=new Map();
  for(const c of o.caminhos||[])itens.set(c.itemId,familiaDoItem(c));
  familias.set(o.id,itens);
 }
 // Caminhos antigos sem ficha ainda podem identificar operações próprias de
 // letras. A operação genérica "letras" é Montagem Interna e não é evidência.
 for(const t of vista.tarefas){
  if(t.estado==='cancelada')continue;
  const itens=familias.get(t.osId);
  if(itens&&!itens.get(t.itemId)&&(t.tipoLetra||opLetras.has(t.operacao209)))itens.set(t.itemId,letras);
 }
 return familias;
}
function montarSetor(id,nome,operacoes){
 const etapas=[],porOperacao=new Map();
 function incluir([chave,titulo,...tambem]){
  const coluna={id:chave,nome:titulo,ids:[]};
  etapas.push(coluna);
  for(const k of [chave,...tambem])porOperacao.set(k,coluna);
  return coluna;
 }
 for(const e of estruturaPorSetor.get(id)||[])incluir(e);
 function referenciar(chave,tarefa){
  let coluna=porOperacao.get(chave);
  if(!coluna){
   const nome=chave==='reprogramada'?'Reprogramação':operacoes.get(chave)?.nome;
   if(nome)coluna=incluir([chave,nome]);
   else coluna=porOperacao.get('outras')||incluir(['outras','Outras etapas']);
  }
  coluna.ids.push(tarefa.id);
 }
 function resultado(){
  // As configurações podem trazer uma fila recém-criada ou sem movimentos.
  if(!etapas.length)incluir(['outras','Etapas do setor']);
  if(!porOperacao.has('conferir'))incluir(conferir);
  if(id!=='expedicao')etapas.push(...etapas.splice(etapas.indexOf(porOperacao.get('conferir')),1));
  return {id,nome,etapas};
 }
 return {referenciar,resultado};
}
function etapaFisica(t,id){
 if(id==='conferencia'&&(t.revisar||t.retrabalho||t.estado==='retrabalho'))return 'revisao';
 if(t.conferencia)return 'conferir';
 if(t.saida==='retirada')return 'retirada';
 if(t.saida==='instalacao')return t.nome==='Programar instalação'?'programacao':'instalacao';
 if(t.saida==='entrega')return t.setorId==='entrega'?'entrega':'embalagem';
 if(t.movimentos?.length&&t.movimentos[0].origem!==t.setorId)return 'reprogramada';
 return t.operacao209||t.setorId;
}
export function setores214(vista){
 const setores=new Map(),familias=porItem(vista);
 const operacoes=new Map(vista.catalogoCaminhos.operacoes.map(k=>[k.id,k]));
 const nomes=new Map([...(vista.destinosQuadro||[]),...(vista.ordem209||[]),...vista.oficina210].map(k=>[k.id,k.nome]));
 for(const k of vista.quadro211||[])if(k.titulo)nomes.set(k.id,k.titulo);
 const agregar=new Map([[letras,montarSetor(letras,'Letras',operacoes)],[placas,montarSetor(placas,'Placas e Fachadas',operacoes)]]);
 for(const k of vista.oficina210)setores.set(k.id,montarSetor(k.id,nomes.get(k.id),operacoes));
 const vistos=new Set();
 for(const t of vista.tarefas){
  if(t.estado==='cancelada'||vistos.has(t.id))continue;
  vistos.add(t.id);
  const id=t.area210||t.setorId;
  if(!setores.has(id))setores.set(id,montarSetor(id,nomes.get(id)||'Setor anterior',operacoes));
  const etapa=etapaFisica(t,id);
  setores.get(id).referenciar(etapa,t);
  if(t.saida||t.grupo==='Instalação'||ignorar.has(t.operacao209)||foraDaProducao.has(id))continue;
  let familia=familias.get(t.osId)?.get(t.itemId);
  // As duas frentes da fachada ocupam as filas reais ao mesmo tempo. A peça
  // de cada frente só entra em sua família, e o conjunto final fica na placa.
  if(familia==='mista')familia=componentesLetra.has(t.componente)?letras:placas;
  if(familia)agregar.get(familia).referenciar(etapa,t);
 }
 return [...setores.values(),...agregar.values()].map(s=>s.resultado());
}

// A segunda programação reúne os saldos do servidor e o histórico das idas.
// A data sugerida na origem não reserva uma equipe. Um plano não é uma visita.
const lista=v=>Array.isArray(v)?v:[];
const positivo=n=>Number.isSafeInteger(n)&&n>0;
const inclui=(a,id)=>lista(a).includes(id);
const um=(a,id)=>{const itens=lista(a).filter(v=>id&&v.id===id);return itens.length===1?itens[0]:null};
function recursosVisita(s,v,avisar){
 const e=um(s.equipes,v.equipeId),pessoas=lista(v.pessoas),veiculo=um(s.veiculos,v.veiculoId);
 if(!e||e.ativo===false||!pessoas.length||new Set(pessoas).size!==pessoas.length||pessoas.some(id=>{
  const p=um(s.pessoas,id);
  return !inclui(e.pessoas,id)||!p?.ativo||!p.habilitado||p.idBloqueado||p.idRepetido||p.desligado||p.ausente||p.ferias||p.disponivel===false;
 }))avisar('Visita · Rever equipe e disponibilidade das pessoas.');
 if(!v.interna&&(!veiculo?.disponivel||veiculo.manutencao||!(+veiculo.lugares>=pessoas.length)||!pessoas.includes(v.motoristaId)))
  avisar('Visita · Confirmar veículo, lotação e condutor.');
 if(!v.local||!v.acesso||!v.volumes||!v.ferramentas)avisar('Visita · Completar local, acesso, volumes e ferramentas.');
}
function prova(s,v,tipo){
 const p=um(s.evidencias,v.provas?.[tipo]);
 return p&&p.osId===v.osId&&(!p.visitaId||p.visitaId===v.id)&&p.tipo===tipo&&!p.cancelada&&!p.excluida;
}
function espelho(marca,t){
 const item=um(marca?.itens,t.id);
 return item&&item.itemId===t.itemId&&item.qtd===t.qtd;
}
function projetarLinha(s,l,rever){
 const {osId,itemId}=l,os=um(s.os,osId);
 const mesmo=v=>v.osId===osId&&v.itemId===itemId&&!v.cancelada;
 const tarefas=s.tarefas.filter(t=>mesmo(t)&&t.estado!=='cancelada');
 const planos=s.saidas208.filter(mesmo);
 const visitas=s.visitas.filter(v=>v.osId===osId&&!v.cancelada&&tarefas.some(t=>inclui(v.tarefas,t.id)||um(v.impedidas,t.id)));
 const avisos=new Set(),aviso=m=>avisos.add(m);
 const resultado=etapa=>({osId,itemId,etapa,pendencias:[...avisos],planos:[...new Set(planos.map(v=>v.id))],visitas:[...new Set(visitas.map(v=>v.id))]});
 let revisar=false,programada=false,campo=false,conferir=false,novaIda=false,feitas=0;
 const erro=m=>{revisar=true;aviso(m)};
 if(!os||os.bloqueada||os.cancelada||!um(os.itens,itemId)||l.excesso||!positivo(l.qtd)||
    [l.originais,l.reservado,l.livre].some(n=>!Number.isSafeInteger(n)||n<0)||l.originais+l.reservado+l.livre!==l.qtd)
  erro('Revisar o vínculo da origem e o saldo do item.');
 const oficiais=tarefas.filter(t=>t.grupo==='Instalação');
 const alocadas=new Set(),lotes=new Set();
 let reservadoReal=0;
 for(const v of visitas){
  const ativas=oficiais.filter(t=>inclui(v.tarefas,t.id));
  const impedidas=oficiais.filter(t=>um(v.impedidas,t.id));
  if(!um(s.visitas,v.id)||!ativas.length&&!impedidas.length||v.simulacao||!Array.isArray(v.tarefas)||
     new Set(v.tarefas).size!==v.tarefas.length||v.saida&&v.liberada!==true||v.retorno&&!v.saida||v.conferencia&&!v.saida||v.aceite&&!v.conferencia)
   erro('Visita · Rever vínculos, saída e registros de campo.');
  if(impedidas.length&&!v.retorno){
   campo=true;aviso('Visita · Registrar devolução antes de reprogramar as frentes impedidas.');
  }
  if(impedidas.length&&v.retorno&&l.livre)novaIda=true;
  for(const t of [...ativas,...(!v.retorno?impedidas:[])]){
   const lote=normal(t.lote);
   if(alocadas.has(t.id)||lotes.has(lote)||!positivo(t.qtd)||t.visitaId!==v.id||!v.equipeId||t.equipeId!==v.equipeId||
      v.saida&&!espelho(v.saida,t)||v.conferencia&&ativas.includes(t)&&!espelho(v.conferencia,t))
    erro('Visita · Conferir equipe, lote, quantidade e vínculo com o item.');
   alocadas.add(t.id);lotes.add(lote);reservadoReal+=t.qtd;
  }
  if(!ativas.length)continue;
  const completo=ativas.every(t=>t.estado==='concluida'&&!t.pendente&&!t.revisar&&!t.retrabalho);
  if(!v.saida){
   if(v.liberada||ativas.some(t=>t.estado==='concluida'))erro('Visita · Execução sem saída comprovada.');
   programada=true;recursosVisita(s,v,aviso);
   if(ativas.some(t=>t.estadoPrancha!=='Aprovado'))aviso('Visita · Confirmar a aprovação dos JPGs de instalação.');
   aviso('Visita · Confirmar a saída da equipe.');
  }else if(!completo){
   if(v.retorno||v.conferencia)erro('Visita · Rever serviços pendentes na conferência.');
   campo=true;aviso('Visita · Acompanhar os serviços em campo.');
  }else if(visitaFechada(v)&&v.liberada===true&&['antes','durante','depois','relato','aceite'].every(k=>prova(s,v,k))){
   feitas+=ativas.reduce((total,t)=>total+t.qtd,0);
  }else{
   conferir=true;
   if(!v.conferencia)aviso('Visita · Conferir serviços e fotos da instalação.');
   if(!v.aceite)aviso('Visita · Falta o aceite do cliente.');
   if(!v.retorno)aviso('Visita · Confirmar retorno e devolução de materiais.');
   if(v.conferencia&&v.aceite&&v.retorno)erro('Visita · Validar as evidências e os registros da instalação.');
  }
 }
 if(reservadoReal!==l.originais||alocadas.size>1&&lotes.has('')||oficiais.some(t=>t.visitaId&&!alocadas.has(t.id)))
  erro('Conferir tarefas, lotes e saldos sem visita identificada.');
 for(const v of planos){
  const prefixo=v.assistencia?'Assistência simulada · ':'Simulação · ';
  const anotar=m=>aviso(prefixo+m);
  const origem=v.assistencia&&um(planos,v.assistencia);
  if(!um(s.saidas208,v.id)||!v.simulacao||v.total!==l.qtd||v.nome!==l.nome||v.destino!==l.destino||!positivo(v.qtd)||v.qtd>l.qtd||
     v.assistencia&&(!origem?.aceite?.qtd||origem.assistencia||origem.aceite.qtd<v.qtd)||
     v.atendimento&&!v.partida||v.retorno&&!v.atendimento||v.conferencia&&!v.atendimento||v.aceite&&v.aceite.qtd!==v.conferencia?.qtd||
     v.atendimento&&(!Number.isSafeInteger(v.atendimento.qtd)||v.atendimento.qtd<0||v.atendimento.qtd>v.qtd)||
     v.conferencia&&(!Number.isSafeInteger(v.conferencia.qtd)||v.conferencia.qtd<0||v.conferencia.qtd>v.atendimento?.qtd))
   erro(prefixo+'Rever a referência, o destino e as quantidades.');
  if(!v.partida){
   programada=true;
   for(const m of rever(v))anotar(m);
   if(l.kit.some(k=>!inclui(v.separados,k))||lista(v.separados).some(k=>!l.kit.includes(k)))anotar('Rever o kit e a lista de expedição.');
   anotar('Plano sem registro de saída real.');
  }else if(!v.atendimento){
   campo=true;anotar('Atendimento em campo apenas simulado.');
  }else{
   if(!v.conferencia||v.conferencia.qtd&&!v.aceite){
    conferir=true;anotar(v.conferencia?'Falta aceite simulado.':'Conferir a quantidade atendida.');
   }
   if(!v.retorno){conferir=true;anotar('Falta a devolução simulada do veículo.')}
   if(!v.assistencia&&v.retorno&&l.livre&&(v.conferencia?.qtd??v.atendimento.qtd)<v.qtd)novaIda=true;
  }
 }
 if(feitas&&l.livre)novaIda=true;
 if(revisar)return resultado('revisar');
 if(feitas===l.qtd&&!planos.length)return resultado('concluida');
 if(!l.pronta)aviso('Concluir a produção e a conferência do item.');
 const kit=lista(s.resumoKits?.itens).find(mesmo);
 if(kit?.trava)aviso('Kit · '+kit.trava);
 if(l.materiaisPendentes||tarefas.some(t=>t.faltasPlano||t.materiais?.some(id=>{
  const m=um(s.materiais,id);return !m||m.reservado<m.demanda;
 })))aviso('Revisar a separação e a reserva dos materiais.');
 if(l.kitLivre!=null&&l.kitLivre<l.livre+planos.filter(v=>!v.partida&&!v.assistencia).reduce((n,v)=>n+v.qtd,0))
  aviso('Concluir a separação das posições do kit.');
 if(l.livre){
  aviso((novaIda?'Programar nova ida para o saldo':planos.length||visitas.length?'Programar o saldo da instalação':'Programar instalação')+' · '+l.livre+' un.');
  const equipe=os?.caminhos?.find(c=>c.itemId===itemId)?.equipePlanoId;
  if(!um(s.resumoSaidas208.equipes,equipe))aviso('Definir equipe disponível para o saldo.');
  aviso('Confirmar data, hora, cliente, acesso e veículo para o saldo.');
 }
 if(campo)return resultado('campo');
 if(conferir)return resultado('conferir');
 if(novaIda)return resultado('retorno');
 if(l.livre)return resultado(l.pronta?'programar':'previsao');
 if(programada)return resultado('programada');
 if(l.aceito>0&&feitas+l.aceito===l.qtd){
  aviso('O aceite simulado não comprova instalação ou entrega.');
  return resultado('simulada');
 }
 aviso('Conferir o saldo e as evidências de atendimento.');
 return resultado('revisar');
}
export function instalacao214(s,rever=()=>[]){
 const mapa=new Map();
 for(const l of s.resumoSaidas208.linhas){
  if(l.destino!=='instalacao')continue;
  const chave=JSON.stringify([l.osId,l.itemId]);
  if(mapa.has(chave)){
   const anterior=mapa.get(chave);
   anterior.etapa='revisar';
   anterior.pendencias=['Item repetido na origem. Conferir o vínculo e o saldo.'];
  }else mapa.set(chave,projetarLinha(s,l,rever));
 }
 return [...mapa.values()];
}

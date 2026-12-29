import {conferir221,restaurar221,vincularChegada221} from './desbloqueio221.mjs';
import {fila212} from './fila212.mjs';
import {catalogo,organizacao210} from './estrutura.mjs';
// Adaptador privado do piloto. Não altera fichas de origem, estoque ou ERP.
import {exigir,vazio,perfil,recalcular,aplicar,visao} from './fluxo.mjs';
import {validarJpeg,podeLer} from './pranchas.mjs';
const enc=new TextEncoder();
export async function digest(v){
 const hash=await crypto.subtle.digest('SHA-256',typeof v==='string'?enc.encode(v):v);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
// Recebe a projeção de pessoasRH. Não deduz identidade por nome, apelido ou slug.
// O catálogo serve para planejar. A escala e os acessos têm validação própria.
export function equipesAtivas208(config,pessoas){
 const equipes=config?.performancePCP?.equipes;
 if(!Array.isArray(equipes)||!Array.isArray(pessoas))return [];
 const idRH=x=>typeof x==='string'&&/^\d{6}$/.test(x);
 const unicos=itens=>{
  const vistos=new Map();
  for(const item of itens){
   if(typeof item?.id!=='string')continue;
   const id=item.id.trim();
   vistos.set(id,vistos.has(id)?null:item);
  }
  return vistos;
 };
 // Um registro inativo com o mesmo ID também torna a chave ambígua.
 const rh=unicos(pessoas),porId=unicos(equipes),resultado=[];
 for(const e of equipes){
  if(e?.ativo!==true||typeof e.id!=='string'||!e.id||e.id.length>150||porId.get(e.id)!==e||
     e.id.startsWith('cenario-Equipe-')||typeof e.nome!=='string'||!e.nome.trim()||e.nome.length>60||
     !Array.isArray(e.membros))continue;
  const membros=new Set(),repetidos=new Set();
  for(const m of e.membros){
   if(!m||typeof m!=='object'||Array.isArray(m)||(m.ativo!==undefined&&m.ativo!==true))continue;
   const id=m.chave??m.pessoaId;
   if(!idRH(id)||(m.pessoaId!=null&&m.pessoaId!==id))continue;
   const p=rh.get(id);
   if(p?.ativo!==true||p.id!==id)continue;
   if(membros.has(id))repetidos.add(id);
   membros.add(id);
  }
  const ids=[...membros].filter(id=>!repetidos.has(id));
  if(!ids.length)continue;
  resultado.push({id:e.id,nome:e.nome.trim(),pessoas:ids,
   ...(ids.includes(e.liderPadraoId)?{liderPadraoId:e.liderPadraoId}:{})});
 }
 return resultado;
}

const ticket=()=>crypto.randomUUID()+crypto.randomUUID();
const arr=x=>Array.isArray(x)?x:[];
function linha(res){exigir(!res.error,'Não foi possível validar os dados de origem.',503);return res.data}
async function guardar(db,nova){
 const {data,error}=await db.select('revisao').maybeSingle();
 if(error?.code==='23505'||(!data&&!error))exigir(false,'Outra sessão atualizou a ficha. Recarregue o quadro.',409);
 exigir(!error&&data?.revisao===nova,'Não foi possível confirmar a gravação.',503);
}
function selecionarPosto(s,id,agora){
 return exigir(s.terminais.find(t=>t.id===id&&!t.revogado&&t.ate>agora),'Este terminal precisa de autorização da gestão.',403);
}
const camposExternos=['elencoPCP211','frotaPlano210','baseProdutos209','pessoas','maquinas','veiculos','pedidos','equipes','evidencias','fontes','janelas','equipesPlano208','financeiro208'];
export function pessoasRH(rows,piloto=false){
 return rows.filter(g=>typeof g.idPessoa==='string'&&/^\d{6}$/.test(g.idPessoa)).map(g=>({
  id:g.idPessoa,nome:String(g.nome||''),ativo:(!piloto||g.empresa==='Impresilk'&&!rows.some(a=>arr(a.idPessoaAnteriores).includes(g.idPessoa)))&&!!g.nome&&!g.idPessoaBloqueado&&!g.dataDesligamento&&['ativo','experiencia','direcao','aviso'].includes(g.statusId)
   &&rows.filter(a=>a.idPessoa===g.idPessoa).length===1
 }));
}
// Somente a consulta de planejamento recebe os dados extras. A descrição original
// continua identificando a peça no posto. A data isolada não define a saída.
const rotulo208=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v)?v.trim():'';
export function contextoItem208(g,i){
 const a=g.instalacao||{},d=rotulo208(a.data,10),hora=rotulo208(a.hora,5),periodo=rotulo208(a.periodo,20);
 const alternativas=arr(i.alternativas).filter(a=>Number.isSafeInteger(a?.linha)&&a.linha>0).map(a=>({produto:rotulo208(a.produto,120),modelo:rotulo208(a.modelo,120),linha:a.linha})).filter(a=>a.produto&&a.modelo);
 return {...(alternativas.length?{alternativas}:{}),...(i.motivoVinculo?{motivoVinculo:rotulo208(i.motivoVinculo,150)||'Item em revisão'}:{}),produto:rotulo208(i.produto,120),modelo:rotulo208(i.modelo,120),medidas:rotulo208(i.medidas,80),
  servico:rotulo208(g.servico,160),tipo:['interno','externo'].includes(g.tipo)?g.tipo:'',
  temEquipe:typeof g.temEquipe==='boolean'?g.temEquipe:null,
  data:/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:'',
  periodo:['Manhã','Tarde','Dia inteiro','Horário'].includes(periodo)?periodo:'',
  hora:/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)&&hora!=='00:00'?hora:''};
}
export function ficha(origem,empresa){
 const g=origem.registro;
 const itens=arr(g.itens).map(i=>({id:String(i.uid||i.id||i.item||''),nome:String(i.descricao||'Item'),qtd:Number(i.qtde)}));
 if(origem.erpId)for(const [j,item] of itens.entries())item.contexto=contextoItem208(g,g.itens[j]);
 const bloqueada=!itens.length||!itens.every(i=>i.id&&Number.isSafeInteger(i.qtd)&&i.qtd>0)||new Set(itens.map(i=>i.id)).size!==itens.length;
 const opcoesOrigem=arr(g.opcoesOrigem).map(x=>({produto:rotulo208(x.produto,120),modelo:rotulo208(x.modelo,120)})).filter(x=>x.produto&&x.modelo);
 return {...(opcoesOrigem.length?{opcoesOrigem}:{}),id:origem.id,origemId:origem.id,...(origem.erpId?{erpId:origem.erpId,categoria:origem.categoria}:{}),empresa,numero:String(g.numero||''),cliente:String(g.cliente||''),prazo:String(g.prazoCombinado||g.previsaoEntrega||'').slice(0,10),itens,bloqueada:bloqueada||!g.numero||!!g.arquivadaEm||!!g.finalizadaEm||/cancel/i.test(String(g.statusERP))};
}
// JSONB pode devolver propriedades em ordem diferente sem alterar o serviço.
const opcoesDaLinha=i=>JSON.stringify((i.contexto?.alternativas||[]).map(x=>[x.linha,x.produto,x.modelo]).sort());
export function mesmaFicha(p,o){
 return !!p&&!p.bloqueada&&p.origemId===o.origemId&&p.erpId===o.erpId&&p.categoria===o.categoria&&p.empresa===o.empresa&&p.numero===o.numero&&p.cliente===o.cliente&&p.prazo===o.prazo&&
  p.itens.length===o.itens.length&&p.itens.every((i,k)=>i.id===o.itens[k].id&&i.nome===o.itens[k].nome&&i.qtd===o.itens[k].qtd&&(!o.itens[k].contexto||opcoesDaLinha(i)===opcoesDaLinha(o.itens[k])&&
   ['produto','modelo','servico','tipo','medidas','motivoVinculo'].every(ch=>i.contexto?.[ch]===o.itens[k].contexto[ch])))&&JSON.stringify((p.opcoesOrigem||[]).map(v=>[v.produto,v.modelo]).sort())===JSON.stringify((o.opcoesOrigem||[]).map(v=>[v.produto,v.modelo]).sort());
}
// O número do ativo vincula os dois cadastros. A lista de modelos delimita o piloto.
const impressoras=['Roland SG-540','MyPrinter Z4 1801','Ampla Targa XT 3216','Baysoon BN-1602Li UV','NovaJet GTW2513'];
const plotters=['Ninacut','NovaCut AKCN-59 CCD-CS'];
const corte=['M1530LCW 150W corte laser fibra','NovaCut Magic CCD 1325 MF 300 W','Router CNC Jaragua Solid 50192','Seccionadora Vertical ACM'];
const brindes=['Metalique Laser Fiber','Baysoon BN-300 UV DTF'];
const modelo=nome=>String(nome||'').trim().replace(/\s+/g,' ').toLowerCase();
const usos=new Map([...impressoras.map(n=>[modelo(n),'impressao']),...plotters.map(n=>[modelo(n),'recorte']),...corte.map(n=>[modelo(n),'corte']),...brindes.map(n=>[modelo(n),'brindes'])]);
export function maquinasPiloto(ativos,patrimonio){
 return ativos.flatMap(a=>{
  const uso=usos.get(modelo(a.nome));
  if(!uso||!a.id||a.tipo!=='maquina'||!/^(ativo|ativa)?$/i.test(a.status??'')||ativos.filter(x=>x.id===a.id).length!==1)return [];
  const pares=patrimonio.filter(p=>p.origem===a.id);
  if(pares.length!==1||pares[0].setor!==(uso==='corte'?'COR':uso==='brindes'?'DTF':'IMP')||pares[0].situacao!=='uso')return [];
  return [{...a,uso}];
 });
}
async function carregar(s,{sb,rh,cfg,fontes,piloto,produtos209},agora,planejamento,op){
 // Vínculos de origem validados no piloto por ID, nunca um número ou nome aproximado.
 const escopo=fontes[s.empresa]||{};
 const ids=Object.keys(escopo.ordens||{});
 s.janelas=Array.isArray(escopo.turnos)&&escopo.turnos.length&&escopo.turnos.every(t=>Number.isSafeInteger(t.inicio)&&Number.isSafeInteger(t.fim)&&t.inicio>=0&&t.fim>t.inicio)?escopo.turnos:null;
 const [pessoas,config,ativos,patrimonio,origens]=await Promise.all([
  rh(),piloto?(planejamento?Promise.resolve().then(()=>cfg?.()).catch(()=>null):null):cfg(),sb.from('painel_registros').select('id,registro->>tipo,registro->>nome,registro->especificacao->>lugares,registro->>status,lugaresAntigos:registro->>lugares,placa:registro->especificacao->>placa,modelo:registro->especificacao->>marcaModelo,registro->disponivel,registro->manutencao').eq('colecao','ativo').in('registro->>tipo',['maquina','veiculo']),
  piloto?sb.from('painel_registros').select('origem:registro->>origemAtivoId,setor:registro->>setorSigla,situacao:registro->>situacao').eq('colecao','patrimonio'):{data:[]},
  piloto?sb.rpc(produtos209?'pcp_fluxo_candidatas209':'pcp_fluxo_candidatas'):ids.length?sb.from('pcp_registros').select('id,registro').eq('colecao','os').eq('apagado',false).in('id',ids):{data:[]}
 ]);
 s.pessoas=pessoasRH(pessoas,piloto).filter(p=>!piloto||p.ativo).map(p=>({...p,habilitado:s.qualificacoes.some(a=>a.pessoaId===p.id&&a.recurso==='campo'&&a.ate>agora)}));
 if(piloto)s.equipesPlano208=equipesAtivas208(config,s.pessoas).map(e=>({...e,incompleta:e.pessoas.length!==config.performancePCP.equipes.find(x=>x?.id===e.id).membros.length}));
 s.equipes=piloto?[]:arr(config?.performancePCP?.equipes).filter(e=>e.ativo!==false).map(e=>({id:e.id,nome:e.nome,pessoas:arr(e.membros).map(m=>String(m.pessoaId||m.chave)).filter(id=>s.pessoas.some(p=>p.id===id&&p.ativo))}));
 const recursos=(piloto?maquinasPiloto(linha(ativos),linha(patrimonio)):linha(ativos)).map(g=>{
  const r=arr(s.recursos).find(a=>a.id===g.id);
  return {id:g.id,nome:g.nome,classe:g.tipo,...(piloto?{uso:g.uso}:{}),lugares:Number(g.lugares)||0,disponivel:r?.disponivel===true,setores:r?.setores||[]};
 });
 s.veiculos=recursos.filter(a=>a.classe==='veiculo');s.maquinas=recursos.filter(a=>a.classe==='maquina');
 // Recursos de planejamento não habilitam a saída nem substituem a autorização do veículo.
 if(piloto&&produtos209&&planejamento){
  const {frota,prevista}=elencoFrota211(linha(ativos),linha(patrimonio));
  s.frotaPlano210=prevista;
  s.elencoPCP211={frota,marcas:marcas211(s.equipesPlano208,config?.performancePCP?.equipes)};
 }
 const fonte=linha(origens);
 if(piloto)exigir(fonte?.em&&Array.isArray(fonte.ordens),'A carteira do Mubi está indisponível ou sem atualização há mais de duas horas. Tente atualizar novamente.',503);
 const rows=piloto?fonte.ordens:fonte;
 s.pedidos=rows.map(r=>ficha(r,s.empresa));
 s.fontes=piloto?{em:Date.parse(fonte.em),ordens:rows.length,origem:produtos209?'PCP / Mubi · por produto e modelo':'PCP / Mubi · adesivos e lonas, um item'}:{em:agora,ordens:rows.length,esperadas:ids.length,origem:'PCP / Mubi • ordens validadas para o piloto'};
 // Antes de recalcular os tempos, revalidar também as antigas já no quadro.
 // Um posto só pode ter uma origem revalidada. Não recebe a carteira e a fila.
 const ampla=planejamento&&['ler','executar','conferir221'].includes(op);
 if(piloto&&produtos209&&(ampla||s.os.some(o=>!s.pedidos.some(p=>p.id===o.origemId)))){
  const carteira=await lerPainel211(sb,agora);
  if(ampla&&carteira)s.fontes.carteira211=carteira;
  const fila=await fila212(sb,s,carteira,agora,ampla).catch(()=>null);
  if(fila){
   for(const origem of fila.recuperadas)s.pedidos.push(ficha(origem,s.empresa));
   s.fontes.ordens=s.pedidos.length;
   if(ampla)s.fontes.bloqueios212={em:fila.em,linhas:fila.linhas};
   if(s.desbloqueios221?.length)await restaurar221(sb,s,carteira,ampla);
  }
 }
 s.evidencias=[];
 for(const o of s.os){
  const p=s.pedidos.find(p=>p.id===o.origemId);
  o.bloqueada=!mesmaFicha(p,o)&&!(o.somentePlano221&&await vincularChegada221(s,sb,o,p));
  const row=rows.find(r=>r.id===o.origemId)?.registro;
  if(!row||piloto)continue;
  const grupo=escopo.ordens[o.origemId];
  // Chaves de provas previamente classificadas e vinculadas ao espelho.
  for(const e of arr(grupo?.evidencias)){
   if(!e.id||!e.visitaId||!['antes','durante','depois','relato','aceite'].includes(e.tipo))continue;
   const fotos=[...arr(row.fotosCheckinIds),...arr(row.fotosRetornoIds)];
   const existe=e.tipo==='relato'?row.relatoId===e.id||arr(row.relatos).some(a=>a.id===e.id):e.tipo==='aceite'?row.aceiteId===e.id:fotos.includes(e.id);
   if(existe)s.evidencias.push({id:e.id,tipo:e.tipo,nome:e.tipo+' · '+e.visitaId,osId:o.id,visitaId:e.visitaId});
  }
 }
 recalcular(s,agora);
}
export function contaPessoal(cracha,papeis,contas,agora){
 const correspondencias=contas.filter(a=>papeis.some(p=>p.conta_id===a.id&&(p.login===cracha.sub||a.usuario===cracha.sub)));
 const a=correspondencias[0];
 exigir(correspondencias.length===1&&a.ativo&&a.tipo==='pessoa'&&(!a.valido_ate||Date.parse(a.valido_ate)>agora)&&
   typeof a.id_pessoa==='string'&&/^\d{6}$/.test(a.id_pessoa)&&(!cracha.id||cracha.id===a.id_pessoa),
   'Entre com uma conta pessoal do PCP vinculada ao RH.',403);
 return {...cracha,id:a.id_pessoa};
}
async function identificar(s,b,dep,agora){
 const {sb,cracha}=dep, empresa=s.empresa;
 if(!b.terminal){
  exigir(cracha?.sis==='pcp'&&cracha.sub&&!cracha.montagemIndividual&&!['montagem','instalador'].includes(cracha.papel),'Entre na sua conta do PCP.',403);
  const res=await sb.rpc('acesso_revogado',{p_sistema:'pcp',p_sub:cracha.sub,p_papel:cracha.papel});
  exigir(!res.error&&res.data===false,'Não foi possível validar a sessão de gestão.',403);
  if(dep.piloto){
   const papeis=linha(await sb.from('acesso_papel').select('conta_id,login').eq('sistema','pcp').eq('papel',cracha.papel).eq('ativo',true));
   const contas=papeis.length?linha(await sb.from('acesso_conta').select('id,usuario,tipo,id_pessoa,ativo,valido_ate').in('id',papeis.map(p=>p.conta_id))):[];
   const user=contaPessoal(cracha,papeis,contas,agora);
   // Apenas a identidade pessoal validada e indicada no ambiente deste servidor.
   const indicado=dep.planejadorId??globalThis.Deno?.env?.get?.('PCP_PLANEJADOR_ID');
   user.planejaTambem=empresa==='impresilk'&&user.papel==='admin'&&user.id===indicado;
   return {user};
  }
  return {user:{...cracha,planejaTambem:false}};
 }
 const terminal=selecionarPosto(s,b.terminal,agora);
 const tabela=()=>sb.from('pcp_fluxo_postos');
 const filtro=q=>q.eq('empresa',empresa).eq('terminal',terminal.id);
 const row=linha(await filtro(tabela().select('*')).maybeSingle());
 if(b.op==='parear'){
  exigir(!row&&b.codigo&&terminal.hash===await digest(b.codigo),'Código inválido ou já usado.',403);
  const prova=ticket();
  await guardar(tabela().insert({empresa,terminal:terminal.id,prova:await digest(prova),inicio:agora}),1);
  return {resposta:{prova}};
 }
 exigir(row&&row.prova===await digest(String(b.prova||'')),'Este aparelho não está autorizado.',403);
 const gravar=async dados=>guardar(filtro(tabela().update({...dados,revisao:row.revisao+1})).eq('revisao',row.revisao),row.revisao+1);
 if(b.op==='identificar'){
  const recente=agora-row.inicio<300000,tentativas=recente?row.tentativas:0;
  exigir(tentativas<5,'Aguarde cinco minutos antes de tentar novamente.',429);
  const usuario=s.pessoas.filter(p=>p.id===b.pessoaId&&p.ativo);
  let valido=false;
  try{if(usuario.length===1){perfil(s,usuario[0],agora,terminal);valido=true}}catch{valido=false}
  if(!valido){await gravar({tentativas:tentativas+1,inicio:recente?row.inicio:agora,sessao:null,pessoa:null});exigir(false,'Acesso indisponível para este posto.',403)}
  const sessao=ticket();
  await gravar({tentativas:0,sessao:await digest(sessao),pessoa:b.pessoaId,validade:agora+900000});
  return {resposta:{sessao}};
 }
 exigir(row.sessao&&row.validade>agora&&row.sessao===await digest(String(b.sessao||'')),'Sessão encerrada. Identifique-se novamente.',403);
 if(b.op==='sair'){await gravar({sessao:null,pessoa:null});return {resposta:{ok:true}}}
 return {user:{id:row.pessoa},terminal,versao:row.revisao,sessao:row.sessao};
}
// Índice de consulta. Nunca entra no estado da produção, nos postos ou no plano financeiro.
export function ordensMubi210(cache,em){
 const atualizado=Date.parse(cache?.atualizado_em);
 exigir(Number.isFinite(atualizado)&&atualizado===em&&Array.isArray(cache?.valor),'A carteira foi atualizada. Recarregue o quadro para consultá-la.',409);
 const lista=cache.valor.filter(x=>x?.empresaNome==='Impresilk C. V. Ltda');
 const ids=new Set();
 const seguro=v=>{
  const t=rotulo208(v,120);
  return /[<>{}@$]|https?:|www\.|(?:\d[\s./()-]*){7}|\b(cpf|cnpj|whats|tel|pix|boleto|desconto|contato|senha|email|telefone|preço|valor|custo|endereço)\b/i.test(t)?'':t;
 };
 return lista.map(x=>{
  const erpId=rotulo208(String(x.id??''),100);
  exigir(erpId&&!ids.has(erpId),'O Mubi retornou ordens sem identificação única. Atualize a carteira.',409);ids.add(erpId);
  const produtos=[...new Set(arr(x.itens).map(i=>[seguro(i?.produto),seguro(i?.modelo)].filter(Boolean).join(' · ')).filter(Boolean))];
  return {erpId,numero:rotulo208(String(x.numero??''),60),cliente:rotulo208(x.cliente,200),cancelada:x.cancelada!==false,
   tipo:seguro(x.tipo),data:/^\d{4}-\d{2}-\d{2}/.test(x.data)?x.data.slice(0,10):'',produtos};
 });
}
// Só a carteira corrente do ERP. Consulta opcional, fora do estado salvo da oficina.
// Um lote incompleto ou vencido não vira zero, nem usa o histórico como substituto.
export function painelMubi211(carteira,espelho,agora){
 const recente=em=>Number.isFinite(Date.parse(em))&&agora>=Date.parse(em)-60000&&agora-Date.parse(em)<=7200000;
 const valido=a=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length>0&&Object.keys(a).every(n=>/^\d{1,20}$/.test(n));
 const situacoesValidas=a=>valido(a)&&Object.values(a).every(x=>['PRODUCAO','CONCLUIDO','PAUSADO','PENDENTE'].includes(x));
 const mesmasOrdens=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(n=>Object.hasOwn(b,n));
 const temLista=recente(carteira?.em)&&situacoesValidas(carteira?.ordens);
 const prazoValido=d=>d===''||typeof d==='string'&&d>'1900-01-01'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const temDatas=recente(espelho?.em)&&valido(espelho?.prazos)&&Object.values(espelho.prazos).every(prazoValido);
 if(!temLista&&!temDatas)return null;
 const comercialEm=temLista?Date.parse(carteira.em):-Infinity,espelhoEm=temDatas?Date.parse(espelho.em):-Infinity;
 const numeracao=espelhoEm>comercialEm?espelho.prazos:carteira.ordens;
 const numeros=Object.keys(numeracao);
 const coincidem=temLista&&temDatas&&mesmasOrdens(carteira.ordens,espelho.prazos);
 const comPrazos=temDatas&&(espelhoEm>comercialEm||coincidem);
 // Os lotes são indivisíveis. Nunca completar um mapa parcial com a situação de outra consulta.
 let situacoes;
 if(comercialEm>espelhoEm)situacoes=carteira.ordens;
 else if(!espelho.statusAmbiguo212){
  if(!Object.hasOwn(espelho,'situacoes')){
   // A v211 gravava apenas os prazos. Só aproveitar a lista comercial se forem as mesmas O.S.
   if(coincidem)situacoes=carteira.ordens;
  }else if(situacoesValidas(espelho.situacoes)&&mesmasOrdens(espelho.prazos,espelho.situacoes)){
   const acordo=coincidem&&numeros.every(n=>espelho.situacoes[n]===carteira.ordens[n]);
   if(espelhoEm>comercialEm||acordo)situacoes=espelho.situacoes;
  }
 }
 return {em:Math.max(comercialEm,espelhoEm),numeros,
  prazos:comPrazos?espelho.prazos:null,prazosEm:comPrazos?espelhoEm:null,...(situacoes?{situacoes}:{})};
}
async function lerPainel211(sb,agora){
 // Cada integração pode estar em atualização. Uma falha não bloqueia o trabalho.
 const [lista,datas]=await Promise.allSettled([
  Promise.resolve().then(()=>sb.from('painel_pcp_comercial_carteira').select('em,ordens').maybeSingle()),
  Promise.resolve().then(()=>sb.from('pcp_meta').select('valor').eq('chave','carteira_prazos211').maybeSingle())
 ]);
 const obter=r=>r.status==='fulfilled'&&!r.value?.error?r.value?.data:null;
 return painelMubi211(obter(lista),obter(datas)?.valor,agora);
}
export async function atenderFluxo(b,dep){
 const {empresa,sb}=dep;
 exigir(/^[a-z0-9_-]{1,64}$/i.test(empresa),'Piloto ainda não ativado.',403);
 const agora=Date.now();
 const tab=()=>sb.from('pcp_fluxo');
 const row=linha(await tab().select('estado,revisao').eq('empresa',empresa).maybeSingle());
 const s=row?.estado||vazio(empresa);
 // Estrutura, apresentação e acompanhamento não persistem recálculos da leitura.
 const acessoDesign=b.op==='executar'&&b.cmd?.tipo==='acesso.design215';
 const acompanhamento=b.op==='executar'&&String(b.cmd?.tipo).startsWith('controle214.');
 const ordenar=b.op==='executar'&&b.cmd?.tipo==='quadro.ordenar';
 const destravar=b.op==='executar'&&b.cmd?.tipo==='os.destravar221';
 const original=b.op==='executar'&&(String(b.cmd?.tipo).startsWith('estrutura.')||b.cmd?.tipo==='quadro.apresentacao'||acompanhamento||acessoDesign||ordenar||destravar)?structuredClone(s):null;
 if(dep.piloto){
  exigir(empresa==='impresilk'&&(!row||s.piloto===true),'Verifique a configuração do piloto.',409);
  s.piloto=true;
  s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 }
 if(b.terminal&&b.op==='identificar')s.pessoas=pessoasRH(await dep.rh(),dep.piloto);
 const auth=await identificar(s,b,dep,agora);
 if(auth.resposta)return auth.resposta;
 if(b.op==='mapa'){
  exigir(dep.piloto&&!auth.terminal&&auth.user?.id,'Acesso pessoal necessário.',403);
  const cat=catalogo(s);
  if(b.organizacao210===true)return {versao:s.estrutura?.ativa?.versao||0,mapa:organizacao210(cat).map(({id,nome,area,tipo,descricao,cor,icone,apelido})=>({id,nome,area,tipo,descricao,cor,icone,apelido}))};
  return {versao:s.estrutura?.ativa?.versao||0,mapa:cat.setores.filter(k=>k.mapa&&k.ativo)
   .sort((a,b)=>a.ordem-b.ordem).map(({id,nome,grupo,tipo,descricao,cor,icone,apelido})=>
    ({id,nome,area:grupo,tipo:tipo==='fila'?'Fila':'Setor',descricao,cor,icone,apelido}))};
 }
 await carregar(s,dep,agora,!auth.terminal&&['admin','pcp'].includes(auth.user?.papel),b.op);
 const ctx=perfil(s,auth.user,agora,auth.terminal);
 if(b.op==='conferir221')return conferir221(s,ctx,b,dep);
 if(b.op==='carteira210'){
  exigir(dep.piloto&&dep.produtos209&&!auth.terminal&&!ctx.posto&&(ctx.pcp||ctx.gestao),'Entre com a conta pessoal de planejamento ou gestão.',403);
  exigir(s.versao===b.versao&&b.em===s.fontes.em,'A origem mudou. Atualize o quadro para consultar as ordens.',409);
  const cache=linha(await sb.from('painel_cache').select('valor,atualizado_em').eq('chave','ordens').maybeSingle());
  // Na abertura o cliente pede só o recorte atual. O histórico continua sob o mesmo controle de acesso.
  let ordens=ordensMubi210(cache,s.fontes.em);
  if(b.numeros211!==undefined){
   exigir(Array.isArray(b.numeros211)&&b.numeros211.every(n=>typeof n==='string'&&/^\d{1,20}$/.test(n)),'Atualize a carteira para consultar as ordens.',409);
   const alvo=new Set(b.numeros211);
   ordens=ordens.filter(o=>alvo.has(o.numero));
  }
  return {em:s.fontes.em,versao:s.versao,ordens};
 }
 if(dep.piloto&&dep.produtos209&&!auth.terminal&&(ctx.pcp||ctx.gestao)){
  const base=linha(await sb.rpc('pcp_fluxo_catalogo209'));
  exigir(Array.isArray(base)&&base.length>0,'Não foi possível carregar o catálogo privado. Atualize o quadro.',503);
  s.baseProdutos209=base;
 }
 if(b.op==='instalacao210'){
  exigir(dep.piloto&&dep.produtos209&&!auth.terminal&&!ctx.posto&&(ctx.pcp||ctx.gestao),'Use sua conta pessoal do planejamento.',403);
  const fila=s.os.filter(o=>o.id===b.osId&&o.empresa===s.empresa&&o.origemId);
  exigir(fila.length===1&&s.versao===b.versao,'Atualize a O.S. para rever a conferência.',409);
  const o=fila[0];
  exigir(s.os.filter(a=>a.origemId===o.origemId).length===1,'Origem repetida. Revise o planejamento.',409);
  const row=linha(await sb.from('pcp_registros').select('id,registro->numero,registro->cliente,registro->itens,registro->conferenciasEntrega,registro->entregaLancada,registro->cancelamento,registro->statusERP').eq('colecao','os').eq('apagado',false).eq('id',o.origemId).maybeSingle());
  return {osId:o.id,versao:s.versao,...vinculoInstalacao210(s,o,row,agora)};
 }
 if(b.op==='ler')return visao(s,ctx);
 const bucket=sb.storage.from('pcp-fluxo-privado');
 if(b.op==='imagem'){
  const p=s.pranchas.find(p=>p.id===b.id);
  exigir(p&&podeLer(s,p,ctx),'Arquivo não disponível para essa tarefa.',403);
  const obj=linha(await bucket.download(empresa+'/'+p.blobId));
  exigir(await digest(await obj.arrayBuffer())===p.digest,'Conteúdo divergente. Fale com o PCP.',409);
  const atual=linha(await tab().select('revisao').eq('empresa',empresa).maybeSingle());
  exigir(atual?.revisao===s.versao,'A prancha mudou. Atualize a tela.',409);
  await identificar(s,b,dep,Date.now());
  return obj;
 }
 exigir(b.op==='executar'&&b.cmd,'Operação inválida.');
 const cmd={...b.cmd};delete cmd.blobId;delete cmd.digest;delete cmd.hash;
 if(s.eventos.some(e=>e.id===cmd.evento&&e.por===ctx.id))return visao(s,ctx);
 let arquivo,codigo;
 if(cmd.tipo==='posto.criar'&&ctx.gestao){codigo=ticket();cmd.hash=await digest(codigo)}
 if(cmd.tipo==='jpg.enviar'||cmd.tipo==='jpg.revisar'){
  exigir((ctx.pcp||ctx.design)&&typeof cmd.jpeg==='string'&&cmd.jpeg.length<=5700000,'Arquivo fora do limite ou sem permissão.');
  arquivo=Uint8Array.from(atob(cmd.jpeg.replace(/^data:image\/jpeg;base64,/,'')),c=>c.charCodeAt(0));
  validarJpeg(arquivo);cmd.digest=await digest(arquivo);cmd.blobId=crypto.randomUUID();
 }
 if(destravar)exigir(!auth.terminal&&ctx.pcp&&!ctx.posto&&!ctx.design,'Somente o PCP pode destravar para planejamento.',403);
 const novo=destravar?await conferir221(s,ctx,cmd,dep,true):aplicar(s,cmd,ctx);
 if(arquivo&&novo.pranchas.some(p=>p.blobId===cmd.blobId))linha(await bucket.upload(empresa+'/'+cmd.blobId,arquivo,{contentType:'image/jpeg',upsert:false}));
 const persistido=original?{...original,piloto:novo.piloto,...(cmd.tipo==='quadro.apresentacao'||acompanhamento||acessoDesign||ordenar||destravar?{}:{estrutura:novo.estrutura}),versao:novo.versao,
  eventos:novo.eventos,historico:novo.historico}:{...novo};for(const k of camposExternos)delete persistido[k];
 if(destravar)persistido.desbloqueios221=novo.desbloqueios221;
 if(ordenar)persistido.ordens219=novo.ordens219;
 if(acessoDesign)persistido.design215=novo.design215;
 if(acompanhamento)persistido.controles214=novo.controles214;
 if(cmd.tipo==='quadro.apresentacao'){
  if(novo.quadro211)persistido.quadro211=novo.quadro211;else delete persistido.quadro211;
 }
 const dados={empresa,revisao:novo.versao,estado:persistido,atualizado_em:new Date(agora).toISOString()};
 if(auth.terminal){
  const salvo=linha(await sb.rpc('pcp_fluxo_salvar_posto',{p_empresa:empresa,p_terminal:auth.terminal.id,p_pessoa:ctx.id,p_sessao:auth.sessao,p_versao_posto:auth.versao,p_versao:s.versao,p_estado:persistido}));
  exigir(salvo===true,'A sessão ou o quadro mudou. Identifique-se novamente e confira a tarefa.',409);
 }else await guardar(row?tab().update(dados).eq('empresa',empresa).eq('revisao',row.revisao):tab().insert(dados),novo.versao);
 const resposta=visao(novo,perfil(novo,auth.user,agora,auth.terminal));
 if(codigo)resposta.pareamento=novo.terminais.at(-1).id+'.'+codigo;
 return resposta;
}

export function escopoAutorizado(adesao,agora,interruptor,empresaConfigurada){
 const ok=(!interruptor||interruptor==='1')&&adesao?.ativo===true&&adesao.chave==='impressao-acabamento'&&
  adesao.empresa==='impresilk'&&(!empresaConfigurada||empresaConfigurada===adesao.empresa)&&
  Array.isArray(adesao.setores)&&adesao.setores.length===2&&adesao.setores[0]==='impressao'&&adesao.setores[1]==='acabamento'&&
  Date.parse(adesao.inicio)<=agora&&agora<Date.parse(adesao.fim)&&Date.parse(adesao.fim)-Date.parse(adesao.inicio)<=31*86400000;
 exigir(ok,'O piloto de produção não está ativo para este escopo.',403);
 return {empresa:adesao.empresa,piloto:true,fontes:{}};
}

// Conferência oficial é consultada por O.S., nunca gravada no estado do piloto.
// A apuração e os períodos fechados continuam sob o motor de Performance.
import {CONFERENCIA_ENTREGA as entregas210} from '../_shared/pcp-conferencia-entrega.mjs';
import {DIVISAO as divisao210} from '../_shared/pcp-divisao.mjs';

export function frotaPrevista210(ativos,patrimonios){
 return arr(ativos).filter(a=>a?.tipo==='veiculo'&&typeof a.id==='string'&&a.id.trim()&&
  typeof a.nome==='string'&&a.nome.trim()&&/^(ativo|ativa)$/i.test(a.status||'')&&Number.isSafeInteger(+a.lugares)&&
  +a.lugares>=1&&+a.lugares<=100&&ativos.filter(x=>x.id===a.id).length===1&&
  !a.manutencao&&a.disponivel!==false&&patrimonios.filter(x=>x.origem===a.id).length<=1&&
  !patrimonios.some(x=>x.origem===a.id&&x.situacao!=='uso'))
  .map(a=>({id:a.id,nome:a.nome,lugares:+a.lugares,previsto:true}));
}
export function vinculoInstalacao210(s,o,row,agora){
 const bloqueio=aviso=>({aviso,entregas:[]});
 if(!row||!o.origemId||o.origemId!==row.id||!o.numero||o.numero!==String(row.numero)||!o.cliente||o.cliente!==row.cliente||
    o.cancelada||row.cancelamento?.ativo===true||/cancel/i.test(row.statusERP||''))return bloqueio('Origem indisponível ou alterada. Confira a O.S.');
 const oficiais=row.conferenciasEntrega;
 if(oficiais==null||Array.isArray(oficiais)&&!oficiais.length)return bloqueio(row.entregaLancada?
   'Há um lançamento por O.S. inteira. Consulte o histórico da Performance antes de qualquer divisão.':
   'Nenhuma conferência oficial por item. A programação sozinha não gera pontuação.');
 if(!Array.isArray(oficiais)||arr(row.itens).length!==o.itens.length||o.itens.some(i=>!i.id||arr(row.itens).filter(x=>x?.uid===i.id&&Number(x.qtde)===i.qtd).length!==1))
  return bloqueio('Itens alterados. Revise o vínculo antes de conferir.');
 const hoje=new Date(agora-10800000).toISOString().slice(0,10);
 try{
  if(entregas210.validar(row,oficiais,hoje))return bloqueio('Confira a identidade, o dia e o saldo dos itens na Performance.');
  const saida=[];
  for(const e of oficiais){
   if(divisao210.validar(e.alocacao)||e.alocacao.conferirRH)return bloqueio('Divisão de equipe ou cadastro do RH em revisão.');
   const pessoas=divisao210.finais(e.alocacao);
   const itens=e.itens.map(i=>({itemId:i.chave.slice(4),qtd:i.qtde}));
   if(itens.some(i=>!o.itens.some(x=>x.id===i.itemId)))return bloqueio('Item sem identificação no PCP.');
   const grupos=e.alocacao.grupos.map((g,j)=>{
    const nome=arr(s.equipesPlano208).find(k=>k.id===g.equipeId)?.nome;
    const membros=pessoas.filter(x=>x.grupo===j).map(x=>arr(s.pessoas).find(p=>p.id===x.pessoaId)?.nome||'Participante histórico');
    return {equipe:nome||(g.equipeId?'Equipe histórica':'Grupo avulso'),membros};
   });
   const planos=arr(s.saidas208).filter(v=>v.osId===o.id&&!v.cancelada&&!v.assistencia&&v.data===e.dia&&itens.some(i=>i.itemId===v.itemId));
   const realizado=new Set(pessoas.map(p=>p.pessoaId)),previsto=new Set(planos.flatMap(v=>arr(v.pessoas)));
   const equipes=new Set(e.alocacao.grupos.map(g=>g.equipeId)),previstas=new Set(planos.flatMap(v=>[v.equipeId,v.apoioId].filter(Boolean)));
   const iguais=(a,b)=>a.size===b.size&&Array.from(a).every(x=>b.has(x));
   const comparacao=!planos.length?'Sem programação para comparar':iguais(realizado,previsto)&&iguais(equipes,previstas)?'Participação igual ao previsto':'Participação diferente do previsto';
   saida.push({dia:e.dia,itens,grupos,comparacao});
  }
  return {entregas:saida,aviso:'Divisão registrada na conferência. Nomes pelo cadastro disponível. O resultado oficial segue a apuração da Performance.'};
 }catch{return bloqueio('Não foi possível conferir os registros da entrega.');}
}

// Mesmos ativos e lotação do elenco PCP. O inventário e a permissão de planejar são distintos.
export function elencoFrota211(ativos,patrimonio){
 const normalizados=arr(ativos).filter(a=>a&&typeof a==='object').map(a=>a.tipo==='veiculo'?
  {...a,lugares:a.lugares??a.lugaresAntigos,nome:typeof a.nome==='string'?a.nome.trim():''}:a);
 const bens=arr(patrimonio).filter(Boolean);
 const aptas=frotaPrevista210(normalizados,bens);
 const limpo=t=>typeof t==='string'?t.trim().slice(0,95):'';
 const frota=[];
 for(const a of normalizados){
  if(a.tipo!=='veiculo'||!limpo(a.id)||!a.nome||frota.some(f=>f.id===a.id))continue;
  const situacoes=bens.filter(p=>p.origem===a.id);
  const repetido=normalizados.filter(x=>x.id===a.id).length!==1;
  if(repetido){frota.push({id:a.id,nome:'Veículo com vínculo duplicado',motivo:'Conferir ID no Painel',lugares:null});continue}
  const lugares=(typeof a.lugares==='number'||typeof a.lugares==='string'&&/^\d+$/.test(a.lugares.trim()))&&Number.isInteger(+a.lugares)&&+a.lugares>0&&+a.lugares<=100?+a.lugares:null;
  const motivo=situacoes.length>1?'Patrimônio duplicado':a.manutencao||a.disponivel===false?'Veículo indisponível':
   situacoes.some(p=>p.situacao!=='uso')?'Sem liberação no Patrimônio':!/^(ativa|ativo)$/i.test(a.status||'')?'Situação a confirmar':
   !lugares?'Lotação a confirmar':!aptas.some(v=>v.id===a.id)?'Revisar cadastro':'';
  frota.push({id:a.id,nome:a.nome,modelo:limpo(a.modelo),placa:limpo(a.placa),lugares,motivo});
 }
 return {frota:frota.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR',{numeric:true})),prevista:aptas.filter(a=>frota.some(v=>v.id===a.id&&!v.motivo))};
}
export function marcas211(permitidas,cadastro){
 const animais=new Set(['aguia','leao','pantera','lobo','tigre','falcao','carcara','onca','lobo-guara','touro']);
 return arr(permitidas).flatMap(e=>{
  const iguais=arr(cadastro).filter(c=>c?.id===e.id);
  if(iguais.length!==1||iguais[0].ativo!==true)return [];
  const {logo,animal}=iguais[0];
  return [{id:e.id,animal:animais.has(animal)?animal:'',logo:typeof logo==='string'&&logo.length<=40000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(logo)?logo:''}];
 });
}

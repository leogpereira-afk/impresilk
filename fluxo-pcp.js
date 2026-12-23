// Fluxo de produção. Casca cliente, toda ação é revalidada pelo servidor.
(function(){
'use strict';
const dedicado=document.body?.hasAttribute('data-posto-piloto');
const paginaExemplo=!dedicado&&!document.getElementById('fx-gestao')&&!document.getElementById('fx-posto')&&
 (location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname)||document.body?.hasAttribute('data-oficina-exemplo'));
const demo=paginaExemplo?window.OficinaExemplo:null, local='pcp-posto-v1';
const modeloPiloto='Impressão, acabamento e conferência';
const etapasPiloto=[
 ['impressao','Imprimir',[],'Produção',1],
 ['acabamento','Dar acabamento',[0],'Produção'],
 ['acabamento','Conferir o item acabado',[1],'',0,1]
];
// Guardar só a intenção de envio, nunca a senha, a prova do terminal,
// o conteúdo do cartão ou um JPG. A confirmação continua no servidor.
const pendentes=new Map();
function chaveEnvio(){
 if(!ui.ctx?.posto||!ui.s||!terminal?.terminal||demo)return '';
 return 'pcp-envio-v1/'+JSON.stringify([ui.s.empresa,terminal.terminal,ui.ctx.id]);
}
function guardarEnvio(cmd){
 const chave=chaveEnvio();if(!chave)return;
 if(cmd)pendentes.set(chave,cmd);else pendentes.delete(chave);
 try{if(cmd)sessionStorage.setItem(chave,JSON.stringify(cmd));else sessionStorage.removeItem(chave)}catch{}
}
function recuperarEnvio(){
 const chave=chaveEnvio();if(!chave)return;
 let cmd=pendentes.get(chave);
 try{cmd=cmd||JSON.parse(sessionStorage.getItem(chave)||'null')}catch{}
 if(cmd&&['finalizar','retrabalho'].includes(cmd.tipo)&&typeof cmd.id==='string'&&typeof cmd.evento==='string'&&Number.isSafeInteger(cmd.versaoFluxo)){
  const {tipo,id,evento,versaoFluxo,qtd}=cmd;
  fila=[{tipo,id,evento,versaoFluxo,...(tipo==='retrabalho'?{qtd}:{})}];
 }
}
const h=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const by=(a,id)=>a?.find(x=>x.id===id)||{};
const nome=(a,id)=>h(by(a,id).nome||'Sem atribuição');
const options=(a,sel)=>a.map(x=>'<option value="'+h(x.id)+'" '+(sel===x.id?'selected':'')+'>'+h(x.nome)+'</option>').join('');
const linha=(k,v)=>'<div><small>'+h(k)+'</small><strong>'+h(v)+'</strong></div>';
const campo=(k,v)=>'<label class="fx-field">'+h(k)+v+'</label>';
const sel=(key,a,v='',inicio='Selecionar')=>'<select name="'+key+'">'+(inicio?'<option value="">'+h(inicio)+'</option>':'')+options(a,v)+'</select>';
const input=(k,v='',type='text',extra='')=>'<input name="'+k+'" type="'+type+'" value="'+h(v)+'" '+extra+'>';
const chk=(k,title,on=false,val='1')=>'<label class="fx-check"><input name="'+k+'" type="checkbox" value="'+h(val)+'" '+(on?'checked':'')+'>'+h(title)+'</label>';
const btn=(title,op,id='',cl='')=>'<button type="button" class="fx-btn '+cl+'" data-fx="'+op+'" data-key="'+h(id)+'">'+h(title)+'</button>';
const sub=(title,cl='fx-primary')=>'<button type="submit" class="fx-btn '+cl+'">'+h(title)+'</button>';
const data=v=>v?new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}):'Sem registro';
const tempo=v=>{let m=Math.floor((v||0)/60000),d=Math.floor(m/1440),a=Math.floor(m/60)%24;return d?d+(d===1?' dia':' dias')+(a?' '+a+' h':''):a?a+' h '+(m%60)+' min':m+' min'};
const dataCurta=d=>/^\d{4}-\d\d-\d\d$/.test(d)?d.split('-').reverse().join('/'):d||'a confirmar';
const dia=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
const estados={prevista:'Prevista',fila:'Liberada',espera:'Em espera',retrabalho:'Retrabalho',concluida:'Finalizada',cancelada:'Cancelada'};
const estadosCor={fila:'mint',prevista:'gray',espera:'gold',retrabalho:'red',concluida:'blue'};
const tag=(txt,t='gray')=>'<span class="fx-badge fx-'+t+'">'+h(txt)+'</span>';
const barra=(a,b='')=>'<div class="fx-row fx-between"><h2>'+h(a)+'</h2>'+b+'</div>';
const painel=s=>'<section class="fx-panel">'+s+'</section>';
const avisoVazio=(a)=>'<div class="fx-empty">'+h(a)+'</div>';
const forms=(key,body,id='')=>'<form class="fx-form" data-form="'+key+'" data-id="'+h(id)+'">'+body+'</form>';
const etapasPadrao={
 'Porta de ACM':[['router','Usinar revestimento',[],'Produção',1],['serralheria','Fabricar estrutura',[],'Produção'],['portas','Montar porta de ACM',[0,1],'Produção'],['portas','Conferir funcionamento',[2],'',0,1],['instalacao','Instalar porta',[3],'Instalação']],
 'Acrílico':[['uv','Corte a laser',[],'Produção',1],['acabamento','Acabamento de bordas',[0],'Produção'],['letras','Montagem interna',[1],'Produção'],['acabamento','Teste e conferência',[2],'',0,1],['suprimentos','Embalar e expedir',[3],'']],
 'Placa adesivada':[['impressao','Imprimir adesivo',[],'Produção',1],['router','Usinar a base',[],'Produção',1],['acabamento','Aplicar adesivo',[0,1],'Produção'],['acabamento','Conferir conjunto',[2],'',0,1],['instalacao','Instalar placa',[3],'Instalação']],
 'Banner para retirada':[['impressao','Imprimir lona',[],'Produção',1],['acabamento','Acabamento',[0],'Produção'],['acabamento','Conferir banner',[1],'',0,1],['triagem','Entrega no balcão',[2],'']],
 'Letreiro':[['router','Corte de letras',[],'Produção',1],['letras','Soldagem das letras',[0],'Produção'],['pintura','Pintura e cura',[1],'Produção'],['uv','Fundos de acrílico',[],'Produção',1],['serralheria','Estrutura',[],'Produção'],['letras','Montagem e elétrica',[2,3,4],'Produção'],['acabamento','Teste e conferência interna',[5],'',0,1],['suprimentos','Embalagem e expedição',[6],''],['instalacao','Instalar letreiro',[7],'Instalação']],
 'Brindes':[['uv','Personalização UV',[],'Produção',1],['acabamento','Conferir personalização',[0],'',0,1],['triagem','Retirada dos brindes',[1],'']]
};
let raiz,conteudo,rota='quadro',osId='',tid='',modo='',uid='',sessao='',terminal=null,geracao=0,ocupado=false,toast,ultimo=Date.now(),fila=[],atraso=false;
let visitaId='',filtro='',ramo='',filaSetor='',selecionado='',escolha='',previa=[],verId='';
const ui={s:null,ctx:null,executar,abrir,aviso,imagem,atualizar:async()=>{await ler();return ui},verificar:async(id,t,r)=>{
 await ler(); const p=by(ui.s.pranchas,id);
 if(!p.aprovadas?.includes(t)||p.selos?.[t]?.referencia!==r)throw Error('Revisão ou aprovação superada.');
 return p;
}};
function aviso(msg){
 let box=raiz.querySelector('.fx-aviso');if(!box)return;
 box.textContent=msg;box.hidden=false;clearTimeout(toast);toast=setTimeout(()=>box.hidden=true,5200);
}
async function request(b){
 if(demo)return demo.api(b);
 const geracaoPedido=geracao;
 const token=modo==='posto'?'':AUTH.cracha();
 if(modo!=='posto'&&token!==credencial){limpar();raiz.hidden=true;throw Error('A conta mudou. Entre novamente.')}
 const res=await fetch(API_BASE+'/pcp-sync',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action:'fluxoPCP',...(modo==='posto'?{terminal:terminal?.terminal,prova:terminal?.prova,sessao}:{}),...b}),signal:AbortSignal.timeout(20000)});
 if(res.ok&&b.op==='imagem')return res.blob();
 const r=await res.json();
 if(!res.ok||r.error){const e=Object.assign(Error(r.error||'O servidor não confirmou a operação.'),{status:res.status});if(geracaoPedido===geracao&&[401,403].includes(res.status)&&ui.ctx){limpar();if(modo!=='posto')raiz.hidden=true}throw e}
 return r;
}
async function imagem(id){
 const stamp=geracao,b=await request({op:'imagem',id});
 if(stamp!==geracao)throw Error('Sessão alterada.');return b;
}
function aceitar(x){
 const entrada=!ui.ctx;
 ui.ctx=x.ctx;ui.s=x.s;uid=x.ctx.id;
 if(entrada)recuperarEnvio();
 if(!by(x.s.os,osId).id)osId=(x.s.os.find(o=>!o.encerrada&&x.s.tarefas.some(t=>t.osId===o.id&&!['cancelada','concluida'].includes(t.estado)))||x.s.os.find(o=>!o.encerrada)||x.s.os[0])?.id||'';
 if(x.pareamento){const dlg=raiz.querySelector('dialog');dlg.innerHTML='<h2>Vincular posto</h2><p>Use este código uma vez em um aparelho dedicado, sem sessão de gestão.</p><textarea readonly>'+h(x.pareamento)+'</textarea>'+btn('Fechar','fechar-dialogo');dlg.showModal()}
}
async function ler(){
 const stamp=geracao;
 const r=await request({op:'ler'});
 if(stamp!==geracao)throw Error('Usuário alterado.');
 if(ui.s&&r.s.versao<ui.s.versao)return;
 aceitar(r);
}
async function executar(c){
 if(ocupado)throw Error('Aguarde a confirmação anterior.');
 if(ui.s?.piloto&&(/^(visita|material)\./.test(c.tipo)||c.tipo==='os.fechar'))throw Error('Operação fora do piloto.');
 if(!ui.ctx)throw Error('Entre novamente.');
 if(fila.length&&c!==fila[0])throw Error('Há um envio pendente. Resolva antes de continuar.');
 ocupado=true;const stamp=geracao;
 const cmd=c.evento?c:{...c,evento:crypto.randomUUID(),versaoFluxo:ui.s.versao};
 try{
  const x=await request({op:'executar',cmd});
  if(stamp!==geracao)throw Error('Sessão alterada.');
  if(c===fila[0]){fila.shift();guardarEnvio(null)}
  aceitar(x);
  if(ui.ctx.posto&&!by(ui.s.tarefas,tid).id)rota='quadro';
  if(c.tipo==='os.abrir'){osId=ui.s.os.find(x=>x.origemId===c.pedidoId)?.id;rota='roteiro'}
  if(!c.tipo.startsWith('jpg.')&&!c.tipo.startsWith('visita.'))render();
  aviso(demo?'Confirmado nesta simulação.':'Alteração confirmada.');return x;
 }catch(e){
  if(stamp===geracao&&ui.ctx?.posto&&['finalizar','retrabalho'].includes(c.tipo)&&(e.name==='TypeError'||e.name==='TimeoutError'||!navigator.onLine)&&!fila.length){
   fila.push(cmd);guardarEnvio(cmd);render();throw Error('Aguardando envio. Mantenha este posto aberto até a confirmação.');
  }
  if(e.status===409){atraso=true;avisarRevisao()}
  throw e;
 }finally{if(stamp===geracao)ocupado=false}
}
function avisarRevisao(){const a=raiz.querySelector('.fx-sync');if(a)a.hidden=false}
function abrir(vista,id=osId,tarefa=''){
 rota=vista;osId=id;tid=tarefa;visitaId=vista==='visitas'?tarefa:'';previa=[];escolha='';verId='';
 render();raiz.scrollTop=0;
}
function limpar(){
 window.PCPPranchas?.limpar?.();
 if(fila.length)guardarEnvio(fila[0]);
 caminho=null;marcado='';arrastando='';abaAjuste='pessoas';geracao++;ui.s=null;ui.ctx=null;ocupado=false;fila=[];uid='';sessao='';tid='';osId='';escolha='';previa=[];ramo='';filaSetor='';selecionado='';verId='';filtro='';visitaId='';atraso=false;
 if(raiz){raiz.querySelector('[data-equipe-mapa]')?.close();raiz.querySelector('dialog')?.close();raiz.querySelector('dialog')?.replaceChildren();conteudo.replaceChildren();raiz.querySelector('.fx-aviso').hidden=true}
 if(modo==='posto')login();
}
function login(){
 conteudo.innerHTML='<div class="fx-login">'+painel('<div class="fx-brand">impresilk <b>PCP</b></div><h2>Entrar no posto</h2>'+
 (terminal||demo?forms('login',campo('ID do RH',input('id',demo?'000042':'','text','required inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off"'))+sub('Entrar')+
 '<small>'+(demo?'Impressão 000042 · Router 000043 · Acabamento 000044 · Instalação 000045 · Conferência 000047 · Brindes 000048':'Use o ID de seis dígitos, incluindo os zeros à esquerda.')+'</small>'):forms('parear',campo('Código de autorização da gestão',input('codigo','','password','required'))+sub('Vincular aparelho')))+(terminal&&!demo?btn('Desvincular aparelho','desvincular'):'')+btn(demo?'Voltar à demonstração':'Voltar','sair'))+'</div>';
}
// A ordem visual não cria destinos de movimentação nem libera postos.
const colunasFixas=['impressao','serralheria','router','acabamento','uv','pintura','acm','acrilicos','corpo','montagem-letras','eletrica','letras','portas','compras','suprimentos','recebimento','expedicao','instalacao','externo','triagem','entrega','projetos','medicao','terceiro'];
const setoresDoQuadro=s=>[...(s.destinosQuadro||s.setores),...(s.catalogoCaminhos?.filas||[])].map(k=>s.piloto&&['router','uv'].includes(k.id)?{...k,nome:k.id==='router'?'Corte':'Brindes'}:k);
const postoMaquina=m=>m.uso==='corte'?'router':m.uso==='brindes'?'uv':'impressao';
// Apelidos de exibição. O vínculo e as movimentações continuam pelo ID do ativo.
const rotulosFila=new Map([
 ['novajet gtw2513','NovaJet · UV plana'],
 ['novacut magic ccd 1325 mf 300 w','NovaCut Magic · Laser CO₂'],
 ['baysoon bn-300 uv dtf','Impressora DTF UV'],
 ['metalique laser fiber','Metalique Fibra']
]);
const rotuloFila=m=>rotulosFila.get(String(m.nome||'').trim().toLowerCase().replace(/\s+/g,' '))||'';
const nomeFila=m=>rotuloFila(m)||m.nome;
const identificarMaquina=m=>rotuloFila(m)?nomeFila(m)+' · '+m.nome:m.nome;
const comRotulo=m=>({...m,nome:identificarMaquina(m)});
function filaCompativel(t,m){
 if(!m.id||!ui.s.piloto)return true;
 if(postoMaquina(m)!==t.setorId)return false;
 if(t.usoRecurso==='recorte')return m.uso==='recorte';
 if(['corte','brindes'].includes(m.uso))return true;
 return (t.movimentos?.[0]?.origem||t.setorId)===(m.uso==='recorte'?'acabamento':'impressao');
}
const localDoCartao=(s,id)=>by(setoresDoQuadro(s),id).nome||'Setor';
function movel(t){
 const {s,ctx}=ui,o=by(s.os,t.osId);
 return !!(s.destinosQuadro&&o.id&&!o.encerrada&&!o.bloqueada&&!ctx.posto&&(ctx.pcp||ctx.gestao)&&
  !t.saida&&!by(s.catalogoCaminhos?.filas,t.setorId).id&&!t.visitaId&&!t.equipeId&&t.grupo!=='Instalação'&&!t.retrabalho&&!t.revisar&&!t.pendente&&!t.corrigido&&!t.refazer&&['fila','espera','prevista'].includes(t.estado));
}
function maquinasDoSetor(s,id){
 if(!id)return [];
 return s.maquinas.filter(m=>s.piloto?postoMaquina(m)===id:m.setores.includes(id))
  .map(m=>({...m,disponivel:m.disponivel&&m.setores.includes(id)}));
}
function operadores(t,m){
 const {s,ctx}=ui;
 return s.pessoas.filter(p=>p.ativo&&s.qualificacoes.some(q=>q.recurso===m.id&&q.pessoaId===p.id&&(!q.ate||q.ate>ctx.agora))&&
  (s.operadoresQuadro||s.acessos||[]).some(a=>a.pessoaId===p.id&&a.setorId===t.setorId&&a.executar&&(!a.ate||a.ate>ctx.agora)&&(!a.maquinaId||a.maquinaId===m.id)&&(!a.tarefaId||a.tarefaId===t.id)&&!a.equipeId));
}
function dadosMaquina(t,destino){
 if(destino==='')return '<p>O cartão volta para A distribuir e fica sem operador.</p>';
 const m=by(maquinasDoSetor(ui.s,t.setorId),destino);
 if(!m.disponivel)return '<p>Escolha uma máquina disponível.</p>';
 if(['corte','brindes'].includes(m.uso))return '<p>Fila de planejamento de '+h(localDoCartao(ui.s,t.setorId))+'. O cartão fica em espera até a liberação do posto.</p>'+chk('compatibilidade','Conferi a máquina, as medidas e o material.');
 const aptos=operadores(t,m);
 if(!aptos.length)return '<p class="fx-note">Sem operador habilitado para esta máquina. Confira os acessos em Configurações.</p>';
 return (m.uso==='recorte'&&t.usoRecurso!=='recorte'?chk('recorte','Este cartão é de recorte. Vou revalidar o destino do JPG.'):'')+campo('Operador habilitado',sel('pessoaId',aptos,t.pessoaId,'Escolher operador'))+chk('compatibilidade','Conferi o material, a largura e o perfil do arquivo para esta máquina.');
}
function atualizarDestino(f){
 const t=by(ui.s.tarefas,f.dataset.id),d=f.elements.destino.value,alocar=f.dataset.form==='distribuir',area=f.querySelector('[data-efeito]');
 const fora=d&&!by(ui.s.setores,d).id;
 area.innerHTML=alocar?dadosMaquina(t,d):(!d?'':(fora?'<p class="fx-note">Setor fora do piloto. O cartão ficará em acompanhamento, sem execução.</p>':'')+
  '<p>O cartão sai da fila anterior, sem finalizar a etapa. A máquina e o operador ficam a definir.</p>'+
  (t.grupo?'<small>Confirme o novo destino dos JPGs e obtenha a aprovação para esse setor.</small>':''));
 f.querySelector('[type=submit]').disabled=alocar?(d==='-'||!!d&&!f.elements.compatibilidade):!d;
}
function escolher(t,destino='',alocar=false){
 if(!movel(t)||!['quadro','carteira'].includes(rota)||ocupado||atraso)return aviso('Atualize o quadro para conferir este cartão.');
 const {s}=ui,o=by(s.os,t.osId);
 if(alocar&&t.conferencia)return;
 const op=alocar?'distribuir':'mover';
 const lista=alocar?[{id:'',nome:'A distribuir'},...maquinasDoSetor(s,t.setorId).filter(m=>m.disponivel&&filaCompativel(t,m))].filter(m=>m.id!==(t.maquinaId||'')).map(comRotulo):setoresDoQuadro(s).filter(g=>!g.planejamento&&g.id!==t.setorId);
 if(alocar&&!lista.length)return aviso('Nenhuma máquina compatível liberada. Confira Configurações.');
 if(destino!=='-'&&destino&&!by(lista,destino).id)return aviso('Este destino não está disponível.');
 const de=alocar?by(s.maquinas,t.maquinaId).nome||'A distribuir':localDoCartao(s,t.setorId);
 const seletor='<select name="destino"><option value="'+(alocar?'-':'')+'">Escolher destino</option>'+options(lista,destino)+'</select>';
 modal('<small>O.S. '+h(o.numero)+' · '+h(de)+'</small><h2>'+h(t.nome)+'</h2>'+
  forms(op,campo(alocar?'Máquina de destino':'Setor de destino',seletor)+'<div data-efeito></div><div role="alert" class="fx-move-error"></div>'+sub('Confirmar mudança'),t.id));
 const f=raiz.querySelector('dialog form');f.dataset.rev=String(s.versao);f.dataset.origem=t.setorId;
 atualizarDestino(f);f.elements.destino.focus();
}
async function confirmarMover(f,tipo,id,v){
 const {s}=ui,t=by(s.tarefas,id),alerta=f.querySelector('[role=alert]'),botao=f.querySelector('[type=submit]');
 if(ocupado)return;
 if(atraso||Number(f.dataset.rev)!==s.versao||!t.id||!movel(t)||t.setorId!==f.dataset.origem){alerta.textContent='O quadro mudou. Feche e atualize os dados.';return}
 if(f.elements.recorte&&!v.recorte){alerta.textContent='Confirme a operação de recorte.';return}
 if(tipo==='distribuir'&&v.destino&&((f.elements.pessoaId&&!v.pessoaId)||!v.compatibilidade)){alerta.textContent='Selecione o operador e confirme a compatibilidade da máquina.';return}
 botao.disabled=true;
 const filtroAntes=filtro,setorAntes=filaSetor;
 filtro='';if(tipo==='mover')filaSetor='';
 try{
  await executar({tipo,id,osId:t.osId,origem:t.setorId,destino:v.destino,anterior:t.maquinaId||'',pessoaId:v.pessoaId||'',compatibilidade:!!v.compatibilidade,recorte:!!v.recorte});
  fechar();marcado=tipo==='distribuir'?'':id;
  const el=Array.from(conteudo.querySelectorAll('[data-cartao]')).find(el=>el.dataset.cartao===id);
  if(el){el.scrollIntoView({block:'nearest',inline:'nearest'});el.querySelector('.fx-card').focus({preventScroll:true})}
  aviso(tipo==='mover'?'Cartão movido para '+localDoCartao(ui.s,v.destino)+'.':'Fila atualizada.');
 }catch(e){
  filtro=filtroAntes;filaSetor=setorAntes;botao.disabled=false;alerta.textContent=e.message;
 }
}
let marcado='',arrastando='',versaoArraste=null;
function terminarArraste(){
 arrastando='';versaoArraste=null;raiz.querySelectorAll('.fx-alvo,.fx-arrastando,.fx-destino-ok').forEach(e=>e.classList.remove('fx-alvo','fx-arrastando','fx-destino-ok'));
}
function alvoArraste(e){
 const col=e.target.closest('[data-maquina],[data-destino],[data-avanco]'),t=by(ui.s?.tarefas,arrastando);
 if(!col||!t.id||ocupado||atraso||ui.s.versao!==versaoArraste)return;
 if(ui.ctx.posto)return podeAvancar(t)&&col.dataset.avanco===proxima(t)?col:null;
 if(!movel(t)||col.hasAttribute('data-avanco'))return;
 if(col.hasAttribute('data-maquina'))return !t.conferencia&&filaCompativel(t,by(ui.s.maquinas,col.dataset.maquina))&&col.dataset.maquina!==(t.maquinaId||'')?col:null;
 return col.dataset.destino!==t.setorId?col:null;
}

function candidatas(s){
 return (s.pedidos||[]).filter(p=>!p.bloqueada&&p.itens?.length===1&&!s.os.some(o=>o.origemId===p.origemId));
}
function seletorSetor(s){
 return '<select data-setor aria-label="Filtrar setor"><option value="">Todos os setores</option>'+options(setoresDoQuadro(s),filaSetor)+'</select>';
}
function painelEntrada(s,ctx){
 if(filaSetor)return quadro([],null);
 const disponiveis=candidatas(s);
 const itens=disponiveis.map(p=>'<article class="fx-card fx-pedido"><div class="fx-row fx-between"><small>O.S. '+h(p.numero)+'</small>'+tag('A planejar','gold')+'</div><strong>'+h(p.cliente)+'</strong><div>'+h(p.itens[0].qtd)+' un. · '+h(p.itens[0].nome)+'</div><div class="fx-row fx-between fx-clock"><span>Prazo '+h(dataCurta(p.prazo))+'</span>'+(ctx.pcp?btn('Planejar','os.abrir',p.id,'fx-soft'):ctx.gestao&&s.catalogoCaminhos?btn('Ver caminhos','prever-caminho',p.id,'fx-soft'):'')+'</div></article>').join('');
 const ordem=colunasFixas;
 const etapas=setoresDoQuadro(s).filter(k=>ordem.includes(k.id)).sort((a,b)=>ordem.indexOf(a.id)-ordem.indexOf(b.id)).map(k=>'<section class="fx-col"><div class="fx-lane fx-row fx-between">'+btn(k.nome,'setor',k.id,'fx-link')+tag(0)+'</div>'+
  (['impressao','router','uv'].includes(k.id)?'<div class="fx-mini">'+maquinasDoSetor(s,k.id).map(m=>'<button type="button" class="fx-btn fx-link" data-fx="abrir-maquina" data-key="'+h(m.id)+'"><b>'+h(nomeFila(m))+'</b>'+tag(m.disponivel?'Ver fila':'Sem liberação',m.disponivel?'mint':'gray')+'</button>').join('')+'</div>':avisoVazio(by(s.setores,k.id).id?'Nenhum cartão neste setor.':'Planejamento · sem cartões'))+'</section>').join('');
 return '<div class="fx-hero"><div><small>CARTEIRA DE PRODUÇÃO</small><h2>Ordens de serviço</h2><p>Pedidos disponíveis para o PCP planejar</p></div><div class="fx-progress"><strong>'+disponiveis.length+'</strong> a planejar</div></div>'+
 barra('Setores e máquinas',seletorSetor(s))+'<div class="fx-trilhos"><section class="fx-col"><div class="fx-lane fx-row fx-between"><b>A planejar</b>'+tag(disponiveis.length)+'</div>'+ (itens||avisoVazio('Nenhum pedido disponível.'))+'</section>'+etapas+'</div>';
}
function filaDaMaquina(ts,maquinas){
 const {s}=ui;
 const daFila=ts.filter(t=>!['concluida','cancelada'].includes(t.estado));
 const selecionavel=t=>movel(t)&&!t.conferencia;
 const t=daFila.find(t=>t.id===marcado&&selecionavel(t))||daFila.find(t=>!t.maquinaId&&selecionavel(t))||daFila.find(selecionavel);
 marcado=t?.id||'';
 const exibir=daFila.filter(c=>!filtro||c.estado===filtro);
 const colunas=[{id:'',nome:'A distribuir',disponivel:true},...maquinas];
 for(const t of daFila)if(t.maquinaId&&!colunas.some(m=>m.id===t.maquinaId))colunas.push({id:t.maquinaId,nome:by(s.maquinas,t.maquinaId).nome||'Máquina fora do cadastro',disponivel:false});
 const lanes=colunas.map(m=>{
  const lista=exibir.filter(x=>!x.conferencia&&(x.maquinaId||'')===m.id).sort((a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(a.filaMaquina||a.tempo.inicio||Infinity)-(b.filaMaquina||b.tempo.inicio||Infinity));
  const compativel=m.disponivel&&t&&filaCompativel(t,m)&&m.id!==(t.maquinaId||'')&&(!m.largura||!t.largura||t.largura<=m.largura);
  const nomeM=rotuloFila(m)||m.nome.replace(/ (SG-540|Z4 1801|XT 3216|BN-1602Li UV|GTW2513)$/i,'');
  const modelo=rotuloFila(m)?m.nome:m.nome.slice(nomeM.length).trim();
  const titulo='<div class="fx-row fx-between fx-lane"><b><i></i>'+h(nomeM)+'</b>'+tag(lista.length)+'</div><small class="fx-mlabel">'+h(modelo||(m.uso==='recorte'?'Plotter de recorte':m.uso==='corte'?'Corte · Programação':'')||(m.id?'Fila da máquina':'Sem máquina atribuída'))+'</small>';
  const soltar=compativel?'<div class="fx-soltar"><b>Soltar aqui</b>'+btn(m.id?'Escolher '+nomeM:'Retirar da máquina','atribuir-fila',m.id,'fx-primary')+'</div>':'';
  const bloqueio=!m.disponivel?'<div class="fx-parada">'+tag('Indisponível','red')+'<strong>Sem liberação</strong><p>Aguardando liberação da máquina para este setor.</p></div>':'';
  return '<section data-fila-id="'+h(m.id)+'" class="fx-col fx-maquina'+(!m.disponivel?' fx-travada':'')+'" '+(m.disponivel?'data-maquina="'+h(m.id)+'"':'')+'>'+titulo+bloqueio+
   lista.map(x=>cartao(x)).join('')+soltar+'<small class="fx-rodape-fila">'+(!m.disponivel?'Fila bloqueada':lista.length?lista.length+(m.id?' na fila':' a distribuir'):'Fila livre')+'</small></section>';
 }).join('');
 const checagens=exibir.filter(x=>x.conferencia);
 const filaConferencia=checagens.length?'<section class="fx-col"><div class="fx-lane fx-between fx-row"><b>Conferência</b>'+tag(checagens.length)+'</div>'+checagens.map(x=>cartao(x)).join('')+'</section>':'';
 const rev=t?Math.max(0,...s.pranchas.filter(p=>p.tarefas.includes(t.id)).map(p=>p.revisao||0)):0;
 const destaque=t?'<div class="fx-faixa"><b>O.S. '+h(by(s.os,t.osId).numero)+'　/　'+h(t.nome)+'</b><span>'+h([t.lote,rev?'Revisão '+rev:'',t.destino?.length?'Próxima etapa · '+t.destino.join(', '):''].filter(Boolean).join('　/　'))+'</span>'+tag('Cartão selecionado','blue')+'</div>':'';
 const nomeSetor=localDoCartao(s,filaSetor);
 const atalhos=maquinas.length>4?'<div class="fx-atalhos">'+[colunas[0],...maquinas].map(m=>btn(nomeFila(m),'ir-fila',m.id,'fx-soft')).join('')+'</div>':'';
 return '<div class="fx-maquinas"><div class="fx-row fx-between"><div><small>ORDENS DE SERVIÇO　/　PRODUÇÃO</small><h1>'+h(nomeSetor)+'</h1></div>'+btn('Voltar ao quadro','retornar-fila')+'</div>'+
 '<p>'+exibir.length+(exibir.length===1?' cartão na fila':' cartões na fila')+' · Arraste para uma máquina ou selecione o cartão e escolha o destino.</p>'+
 destaque+atalhos+'<div class="fx-trilhos">'+lanes+filaConferencia+'</div><p class="fx-muted">Confira material, largura, perfil do arquivo e operador antes de confirmar.</p></div>';
}

function shell(){
 raiz=document.createElement('div');raiz.className='fx';raiz.hidden=true;
 raiz.innerHTML='<div class="fx-view"></div><div role="status" class="fx-aviso" hidden></div><dialog></dialog>';
 document.body.append(raiz);conteudo=raiz.firstChild;
 raiz.addEventListener('click',ev=>{const el=ev.target.closest('[data-fx]');if(el){ev.preventDefault();acao(el.dataset.fx,el.dataset.key,el).catch(e=>aviso(e.message))}});
 raiz.addEventListener('submit',ev=>{if(ev.target.matches('[data-form]')){ev.preventDefault();enviar(ev.target).catch(e=>aviso(e.message))}});
 raiz.addEventListener('input',ev=>{
  if(!mostraMapa()||!ev.target.matches('[data-busca-setores]'))return;
  const lista=raiz.querySelector('[data-lista-setores]');if(lista)lista.innerHTML=mapaSetores(ev.target.value);
 });
 raiz.addEventListener('change',ev=>{const el=ev.target;
  if(el.matches('form[data-form=mover] select[name=destino],form[data-form=distribuir] select[name=destino]'))atualizarDestino(el.form);
  if(el.matches('[name=ativo]')&&ui.s.piloto){
   const m=by(ui.s.maquinas,el.value);el.form.elements.disponivel.checked=!!m.disponivel;el.form.elements.setores.checked=!!m.setores?.includes(postoMaquina(m));
  }
  if(el.matches('[data-order]')){filtro='';filaSetor='';abrir('quadro',el.value)}
  if(el.matches('[data-item]')){escolha=el.value;previa=[];render()}
  if(el.matches('[data-user]')){verId=el.value;render()}
  if(el.matches('[data-setor]')){filaSetor=el.value;marcado='';filtro='';render()}
 });
 raiz.addEventListener('dragstart',e=>{
  const a=e.target.closest('.fx-card[draggable=true]');if(!a)return;
  if(ocupado||atraso||fila.length){e.preventDefault();return}
  arrastando=a.dataset.key;versaoArraste=ui.s.versao;
  if(ui.ctx.posto){
   const t=by(ui.s.tarefas,arrastando);
   if(!podeAvancar(t)){terminarArraste();e.preventDefault();return}
   raiz.querySelectorAll('[data-avanco]').forEach(col=>col.classList.toggle('fx-destino-ok',col.dataset.avanco===proxima(t)));
  }
  e.dataTransfer.setData('text/plain',arrastando);e.dataTransfer.effectAllowed='move';a.classList.add('fx-arrastando');
 });
 raiz.addEventListener('dragend',terminarArraste);
 raiz.addEventListener('dragover',e=>{
  if(!arrastando)return;
  const trilho=e.target.closest('.fx-trilhos');
  if(trilho){const r=trilho.getBoundingClientRect();if(e.clientX>r.right-40)trilho.scrollLeft+=22;else if(e.clientX<r.left+40)trilho.scrollLeft-=22}
  const col=alvoArraste(e),antes=raiz.querySelector('.fx-alvo');
  if(antes!==col)antes?.classList.remove('fx-alvo');
  if(col){e.preventDefault();e.dataTransfer.dropEffect='move';col.classList.add('fx-alvo')}
 });
 raiz.addEventListener('drop',e=>{
  const col=alvoArraste(e),id=arrastando;terminarArraste();
  if(!col||!id)return;
  e.preventDefault();
  if(col.hasAttribute('data-avanco')){acao('finalizar',id).catch(e=>aviso(e.message));return}
  const alocar=col.hasAttribute('data-maquina');
  escolher(by(ui.s.tarefas,id),alocar?col.dataset.maquina:col.dataset.destino,alocar);
 });
 for(const e of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(e,ev=>{
  if(!raiz.hidden&&ev.target?.closest?.('.fx'))ultimo=Date.now();
 },{capture:true,passive:true});
 // O visor ampliado é um dialog anexado diretamente ao body.
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)expirar()});
 window.addEventListener('pageshow',expirar);
 // No piloto a galeria utiliza apenas Produção, inclusive ao redesenhar.
 const ajustarGaleria=()=>{
  if(!ui.s?.piloto)return;
  for(const b of raiz.querySelectorAll('.fx-jpg .jp-tab'))if(b.textContent.startsWith('Instalação'))b.hidden=true;
  for(const opt of raiz.querySelectorAll('.fx-jpg option[value="Instalação"]')){opt.hidden=true;opt.disabled=true}
 };
 new MutationObserver(ajustarGaleria).observe(conteudo,{childList:true,subtree:true});
}
async function abrirFluxo(posto){
 if(!raiz)shell();filaSetor='';filtro='';modo=posto?'posto':'gestao';raiz.hidden=false;ultimo=Date.now();rota='quadro';
 try{terminal=JSON.parse(localStorage.getItem(local)||'null')}catch{terminal=null}
 if(!terminal?.terminal||!terminal.prova)terminal=null;
 if(posto){login();return}
 conteudo.innerHTML=avisoVazio('Consultando setores e permissões…');
 try{await ler();if(mostraMapa()&&mapaDaEquipe()&&location.hash==='#setores')rota='setores';else if(!ui.ctx.pcp&&!ui.ctx.gestao)rota='pranchas';render()}
 catch(e){conteudo.innerHTML='<div class="fx-login">'+painel('<h2>Fluxo por setor</h2><p>'+h(e.message)+'</p>'+btn('Tentar novamente','reiniciar')+btn('Voltar ao PCP','sair'))+'</div>'}
}
// Catálogo apenas de leitura. Não alimenta permissões, roteiros, postos ou seletores de operação.
const mapaEmpresa=[
 ['triagem','Recepção e triagem','Comercial e criação','Setor','Receber o pedido e identificar o atendimento necessário.'],
 ['comercial','Comercial','Comercial e criação','Setor','Acompanhar o orçamento, o aceite e o prazo combinado.'],
 ['design','Design de criação','Comercial e criação','Fila','Preparar a criação e as propostas visuais.'],
 ['projetos','Setor Projetos','Comercial e criação','Setor','Conferir medidas e especificações do projeto técnico.'],
 ['arte','Arte-final e pré-impressão','Comercial e criação','Fila','Preparar o arquivo de produção e conferir a revisão do layout.'],
 ['marketing','Marketing','Comercial e criação','Fila','Organizar as demandas de comunicação e campanhas.'],
 ['posvenda','Pós-venda','Comercial e criação','Fila','Acompanhar o retorno do cliente e as solicitações após a entrega.'],
 ['pcp','Coordenação de Produção','Planejamento e suprimentos','Setor','Planejar a sequência do serviço, acompanhar impedimentos e prazos.'],
 ['compras','Compras','Planejamento e suprimentos','Fila','Acompanhar materiais solicitados e prazos de fornecimento.'],
 ['suprimentos','Almoxarifado & Suprimentos','Planejamento e suprimentos','Setor','Separar e conferir os materiais destinados à produção.'],
 ['manutencao','Manutenção','Planejamento e suprimentos','Fila','Acompanhar as necessidades de manutenção dos recursos.'],
 ['impressao','Impressão','Impressão e corte','Setor','Consultar a impressão digital, a fila de produção e as máquinas vinculadas.'],
 ['recorte','Recorte digital','Impressão e corte','Fila','Consultar os equipamentos de recorte vinculados à Impressão.'],
 ['uv','Laser e UV','Impressão e corte','Setor','Acompanhar a preparação de peças para laser e impressão UV.'],
 ['brindes','DTF UV e brindes','Impressão e corte','Fila','Acompanhar a personalização de brindes e o trabalho em DTF UV.'],
 ['router','Router & Laser Fibra','Impressão e corte','Setor','Acompanhar as peças para router e laser de fibra.'],
 ['usinagem','Corte de chapas e usinagem','Impressão e corte','Fila','Acompanhar a preparação e a usinagem de chapas.'],
 ['acrilicos','Acrílicos','Impressão e corte','Fila','Acompanhar o corte e o acabamento de peças em acrílico.'],
 ['metalurgia','Metalurgia','Fabricação e montagem','Fila','Organizar as demandas de fabricação de peças metálicas.'],
 ['serralheria','Serralheria','Fabricação e montagem','Setor','Acompanhar as estruturas e os componentes de serralheria.'],
 ['soldagem','Soldagem de letras','Fabricação e montagem','Fila','Acompanhar a soldagem e a preparação de letras.'],
 ['montagem_letras','Montagem de letras','Fabricação e montagem','Fila','Acompanhar a montagem e a integração dos componentes das letras.'],
 ['pintura','Pintura','Fabricação e montagem','Setor','Acompanhar a preparação de superfície, a pintura e a secagem.'],
 ['letras','Montagem Interna e Letras','Fabricação e montagem','Setor','Reunir componentes de diferentes setores para a montagem interna.'],
 ['portas','Montagem de Portas','Fabricação e montagem','Setor','Acompanhar a fabricação e a montagem de portas de ACM.'],
 ['acabamento','Acabamento','Fabricação e montagem','Setor','Consultar as etapas de acabamento e conferência do piloto.'],
 ['qualidade','Qualidade e conferência','Fabricação e montagem','Fila','Identificar as conferências de qualidade antes da expedição.'],
 ['expedicao','Expedição','Expedição e instalação','Fila','Acompanhar a separação, a embalagem e o despacho das peças.'],
 ['veiculos','Veículos','Expedição e instalação','Fila','Consultar a frente de transporte e apoio às saídas.'],
 ['programacao','Programação de instalação','Expedição e instalação','Fila','Organizar a agenda, as equipes e os recursos da instalação.'],
 ['instalacao','Montagem externa','Expedição e instalação','Setor','Acompanhar a execução das instalações de placas e a montagem em campo.'],
 ['externo','Acabamento externo','Expedição e instalação','Setor','Acompanhar o acabamento das peças no local de entrega.'],
 ['conferencia','Conferência da instalação','Expedição e instalação','Fila','Acompanhar as verificações finais e as pendências da instalação.'],
 ['direcao','Diretoria','Direção e apoio','Setor','Consultar o panorama das áreas e os pontos que exigem decisão.'],
 ['financeiro','Financeiro e RH','Direção e apoio','Setor','Identificar a frente de apoio administrativo e financeiro.'],
 ['rh','RH e DP','Direção e apoio','Fila','Identificar a frente de gestão de pessoas e departamento pessoal.'],
 ['ti','TI e sistemas','Direção e apoio','Fila','Identificar a frente de suporte aos sistemas e dispositivos.']
].map(([id,nome,area,tipo,descricao])=>({id,nome,area,tipo,descricao}));
const mostraMapa=()=>!!(ui.s?.piloto&&(ui.ctx?.posto||ui.ctx?.aprova||ui.ctx?.gestao||ui.ctx?.pcp));
const mapaDaEquipe=()=>!ui.ctx||ui.ctx.posto||!(ui.ctx.gestao||ui.ctx.pcp);
const normalizar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const aliasSetor={pcp:'pcp',portas:'acm',instalacao:'instalação de placas',uv:'digital',suprimentos:'estoque',letras:'montagem interna',impressao:'digital impressora',arte:'layout',router:'corte',qualidade:'controle',projetos:'técnicos',financeiro:'administrativo'};
function recursosMapa(id){
 const uso=id==='router'?'corte':id;
 if(!['impressao','recorte','corte','brindes'].includes(uso))return [];
 return ui.s.maquinas.filter(m=>m.uso===uso&&m.setores.includes(postoMaquina(m))).map(comRotulo);
}
function setoresPiloto(s){
 return s.setores.filter(k=>['impressao','acabamento'].includes(k.id)).map(k=>k.id);
}
function tarefasMapa(s){
 const ids=setoresPiloto(s);
 return s.tarefas.filter(t=>ids.includes(t.setorId)&&!['concluida','cancelada'].includes(t.estado)&&!by(s.os,t.osId).encerrada);
}
function mapaSetores(busca='',equipe=mapaDaEquipe()){
 const {s}=ui;
 const q=normalizar(busca),grupos=new Map(),abertas=equipe?[]:tarefasMapa(s),ids=equipe?[]:setoresPiloto(s);
 for(const k of mapaEmpresa){
  const recursos=equipe?[]:recursosMapa(k.id);
  if(!normalizar([k.nome,k.area,aliasSetor[k.id],...recursos.map(m=>m.nome)].join(' ')).includes(q))continue;
  if(!grupos.has(k.area))grupos.set(k.area,[]);
  const piloto=ids.includes(k.id),ts=abertas.filter(t=>t.setorId===k.id);
  const prontas=ts.filter(t=>t.estado==='fila').length,pend=ts.filter(t=>['espera','retrabalho'].includes(t.estado));
  const alerta=pend.length,maior=Math.max(0,...pend.map(t=>t.tempo?.espera||0));
  const legenda=!piloto?k.tipo+' · Só consulta':alerta?alerta+' em espera ou retrabalho'+(maior?' · '+tempo(maior):''):prontas?prontas+' na fila':ts.length?'Etapas previstas':'Piloto · Fila vazia';
  grupos.get(k.area).push('<button type="button" class="fx-unidade'+(alerta?' fx-pendente':piloto?' fx-livre':'')+'" data-fx="mapa-setor" data-key="'+h(k.id)+'">'+
   '<span class="fx-unidade-top"><b>'+h(k.nome)+'</b>'+(piloto?'<span aria-label="'+ts.length+' cartões">'+ts.length+'</span>':'')+'</span>'+
   '<span class="fx-unidade-sub">'+h(legenda)+(recursos.length?' · '+recursos.length+' máq.':'')+'</span></button>');
 }
 return [...grupos].map(([nome,b],i)=>'<section class="fx-grupo fx-grupo-'+i%6+'"><h3>'+h(nome)+' <small>'+b.length+'</small></h3><div class="fx-unidades">'+b.join('')+'</div></section>').join('')||avisoVazio('Nenhum setor encontrado. Tente outra palavra.');
}
function setoresTela(equipe=mapaDaEquipe()){
 if(equipe)return '<section class="fx-mapa-top"><div><small>IMPRESILK &nbsp; / &nbsp; EQUIPE</small><h2>Setores e filas de trabalho</h2><p>Veja o que cada área faz. As tarefas ficam na sua tela de trabalho.</p></div>'+
  '<div class="fx-mapa-totais">'+linha('Setores',mapaEmpresa.filter(k=>k.tipo==='Setor').length)+linha('Filas de apoio',mapaEmpresa.filter(k=>k.tipo==='Fila').length)+'</div></section>'+
  '<div class="fx-row fx-between fx-mapa-tools"><input data-busca-setores type="search" aria-label="Buscar setor ou fila" placeholder="Buscar setor ou fila" autocomplete="off">'+tag('Só consulta')+'</div>'+
  '<div data-lista-setores>'+mapaSetores('',true)+'</div><p class="fx-muted">Estrutura de 23/12/2026 · Organograma Vivo, Patrimônio e processos do PCP.</p>';
 const {s}=ui;
 const ativos=tarefasMapa(s);
 return '<section class="fx-mapa-top"><div><small>IMPRESILK &nbsp; / &nbsp; VISÃO GERAL</small><h2>Setores e filas de trabalho</h2><p>O piloto acompanha Impressão e Acabamento. As demais áreas estão disponíveis para consulta.</p></div>'+
  '<div class="fx-mapa-totais">'+linha('Setores',mapaEmpresa.filter(k=>k.tipo==='Setor').length)+linha('Filas de apoio',mapaEmpresa.filter(k=>k.tipo==='Fila').length)+linha('Etapas do piloto',ativos.length)+linha('Em espera',ativos.filter(t=>t.estado==='espera').length)+'</div></section>'+
  '<div class="fx-row fx-between fx-mapa-tools"><input data-busca-setores type="search" aria-label="Buscar setor ou máquina" placeholder="Buscar setor ou máquina" autocomplete="off">'+
  '<span class="fx-muted">Escolha um cartão para abrir os detalhes.</span></div>'+
  '<div data-lista-setores>'+mapaSetores()+'</div><p class="fx-muted">Estrutura de 23/12/2026 · Organograma Vivo, Patrimônio e processos do PCP. A contagem inclui apenas etapas abertas no piloto.</p>';
}
function detalheEquipe(id){
 const k=by(mapaEmpresa,id);
 return k.id?painel('<small>'+h(k.area)+' · '+h(k.tipo)+'</small>'+barra(k.nome,btn('Todos os setores','nav','setores','fx-soft'))+tag('Só consulta')+'<p>'+h(k.descricao)+'</p>'):setoresTela(true);
}
function filaDaEmpresa(){
 if(mapaDaEquipe())return detalheEquipe(filaSetor);
 const {s}=ui,k=by(mapaEmpresa,filaSetor);
 if(!k.id)return setoresTela();
 const ms=recursosMapa(k.id),ativo=setoresPiloto(s).includes(k.id);
 const ts=tarefasMapa(s).filter(t=>t.setorId===k.id);
 return painel('<small>'+h(k.area)+' · '+h(k.tipo)+'</small>'+barra(k.nome,btn('Todos os setores','nav','setores','fx-soft'))+
  tag(ativo?'Piloto':'Só consulta',ativo?'mint':'gray')+'<p>'+h(k.descricao)+'</p>'+
  (!ativo?'<p class="fx-muted">Esta área está fora do piloto. As O.S. e os tempos de espera dessa fila ainda não são medidos neste quadro.</p>':''))+
  (ms.length?painel(barra(k.id==='recorte'?'Máquinas de recorte vinculadas à Impressão':k.id==='impressao'?'Impressoras vinculadas':'Máquinas vinculadas')+'<div class="fx-row">'+ms.map(m=>tag(m.nome+' · '+(m.disponivel?'Disponível':'Sem liberação'),m.disponivel?'mint':'gray')).join('')+'</div>'):'')+
  (ativo?(ts.length?barra('Etapas abertas',tag(ts.length))+'<div class="fx-grid">'+ts.map(t=>cartao(t)).join('')+'</div>':avisoVazio('Fila vazia. Nenhuma etapa aberta neste setor.')):'');
}
function barraTitulo(){
 const {ctx,s}=ui;
 let menu=ctx.posto?[['quadro','Meu posto']]:ctx.pcp||ctx.gestao?[['quadro','Quadro'],['carteira','Todas as O.S.'],['roteiro','Roteiro'],['pranchas','JPGs e aprovação'],['materiais','Suprimentos'],['visitas','Instalação'],['metricas','Indicadores'],['historico','Histórico']]:[['pranchas','Aprovações']];
 if(mostraMapa())menu.push(['setores','Setores']);
 if(s.piloto)menu=menu.filter(([v])=>!['materiais','visitas'].includes(v));
 return '<header class="fx-head"><div class="fx-wrap fx-row fx-between"><div class="fx-brand">impresilk <b>PCP</b></div><div class="fx-row">'+
 (demo?tag('Demonstração • dados fictícios','gold')+btn('Perfis','perfis'):s.piloto?tag('Piloto • Impressão e Acabamento','blue'):'')+ '<b>'+h(ctx.nome)+'</b>'+(ctx.gestao?btn('⚙ Configurações','nav','acessos',rota==='acessos'?'fx-selected':''):'')+btn('Atualizar','atualizar')+btn(ctx.posto?'Trocar ID':'Sair','sair')+'</div></div></header>'+
 '<div class="fx-wrap"><div class="fx-sync" hidden>O quadro mudou. '+btn('Recarregar os dados','atualizar')+'</div>'+
 (fila.length?'<div class="fx-sync">Aguardando envio nesta sessão. '+btn('Tentar enviar','reenviar')+btn('Rever sem reenviar','desfazer-envio')+'</div>':'')+
 '<div class="fx-top fx-between fx-row"><div><small>PRODUÇÃO &nbsp; / &nbsp; '+h(ctx.funcao)+'</small><h1>'+(ctx.posto?'Meu trabalho':rota==='acessos'?'Configurações':'Fluxo por setor')+'</h1></div>'+
 (rota==='acessos'?btn('Voltar ao quadro','nav','quadro','fx-primary'):ctx.posto?'':'<div class="fx-row">'+(s.os.length?'<select aria-label="Ordem de serviço" data-order>'+options(s.os.map(o=>({id:o.id,nome:'O.S. '+o.numero+'  ·  '+(o.cliente||'Ordem de serviço')})),osId)+'</select>':'')+(ctx.pcp?btn('＋ Planejar O.S.','nova','','fx-primary'):s.piloto&&ctx.gestao?btn('Ver candidatas','nova'):'')+'</div>')+
 '</div><nav class="fx-nav" '+(rota==='acessos'?'hidden':'')+'>'+menu.map(([v,l])=>btn(l,'nav',v,v===rota?'fx-selected':'')).join('')+'</nav><main class="fx-main"></main><footer class="fx-footer">'+h(s.fontes?.origem||'PCP')+' · '+h(data(ctx.agora))+' · Revisão '+s.versao+'</footer></div>';
}
function render(){
 if(arrastando)terminarArraste();
 if(rota!=='pranchas')window.PCPPranchas?.limpar?.();
 const {s,ctx}=ui;if(!s)return;
 conteudo.innerHTML=barraTitulo();
 const el=conteudo.querySelector('.fx-main'),o=by(s.os,osId),ts=s.tarefas.filter(t=>t.osId===osId);
 if(atraso)avisarRevisao();
 if(s.piloto&&['visitas','materiais'].includes(rota))rota='quadro';
 if(mostraMapa()&&rota==='setores'){el.innerHTML=filaSetor?filaDaEmpresa():setoresTela();return}
 if(rota==='acessos'){el.innerHTML=acessos();return}
 if(rota==='nova'){el.innerHTML=nova();return}
 if(rota==='prever-caminho'&&ctx.gestao&&s.piloto&&s.catalogoCaminhos){
  const p=by(candidatas(s),tid);
  el.innerHTML=barra('Prévia de planejamento',btn('Voltar ao quadro','nav','quadro'))+(p.id?planejarCaminho(p,p.itens[0]):avisoVazio('Ordem indisponível. Atualize o quadro.'));
  return;
 }
 if(!ctx.posto&&!o.id&&s.piloto&&(ctx.gestao||ctx.pcp)&&!['metricas','historico'].includes(rota)){
  el.innerHTML=painelEntrada(s,ctx);return;
 }
 if(!ctx.posto&&!o.id&&!['metricas','historico'].includes(rota)){el.innerHTML=painel(barra('Nenhuma ordem no seu escopo')+avisoVazio('Confira a fonte e as permissões. Sem registro validado, o quadro fica vazio.')+(ctx.pcp?btn('Planejar uma O.S.','nova','','fx-primary'):''));return}
 if(rota==='pranchas'){
  if(!tid)return window.PCPPranchas.render(el,ui,osId,tid);
  el.innerHTML='<div class="fx-row">'+btn('Voltar ao cartão','tarefa',tid)+'</div><section class="fx-destino"></section>';
  return window.PCPPranchas.render(el.lastChild,ui,osId,tid);
 }
 if(rota==='visitas')return window.PCPVisitas.render(el,ui,osId,visitaId);
 if(rota==='tarefa'){el.innerHTML=tarefa(by(s.tarefas,tid));return}
 if(ctx.posto){el.innerHTML=(s.piloto?[]:s.programacao||[]).map(v=>painel(barra(v.equipe+' · '+dataCurta(v.data),tag(v.inicio+' a '+v.fim))+'<b>'+h(v.local)+'</b><p>'+h([v.acesso,v.volumes,v.ferramentas].filter(Boolean).join(' · '))+'</p>')).join('')+barra('Serviços atribuídos',tag(s.tarefas.length+(s.tarefas.length===1?' cartão':' cartões')))+quadroPosto(s);return}
 const views={quadro,carteira:()=>quadro(ui.s.tarefas.filter(t=>!by(ui.s.os,t.osId).encerrada),null),roteiro,materiais,metricas,historico};el.innerHTML=(views[rota]||quadro)(ts,o);
}
// No posto, o gesto e o botão usam exatamente a mesma ação da ficha.
// O servidor conhece as dependências. O nome da coluna nunca troca o roteiro.
function podeAvancar(t){
 const c=ui.ctx;
 return !!(t.id&&c?.posto&&t.estado==='fila'&&!fila.length&&!atraso&&
  (t.conferencia?c.conferir:c.executar)?.includes(t.id));
}
function proxima(t){
 if(t.refazer)return 'Reinspeção';
 const destinos=[...new Set(t.destino||[])];
 return destinos.length?(t.proximaConferencia?'Conferência · ':'')+destinos.join(' + '):'Finalizado';
}
function rotuloConclusao(t){
 return t.refazer?'Enviar à reinspeção':proxima(t)==='Finalizado'?'Aprovar e finalizar':'Aprovar e avançar';
}
function quadroPosto(s){
 if(!s.tarefas.length)return avisoVazio('Nenhum trabalho liberado neste posto.');
 const grupos=new Map(),alvos=new Map();
 for(const t of s.tarefas){
  const chave=JSON.stringify([t.setorId,t.maquinaId||'']);
  if(!grupos.has(chave))grupos.set(chave,[]);
  grupos.get(chave).push(t);
  if(podeAvancar(t))alvos.set(proxima(t),(alvos.get(proxima(t))||0)+1);
 }
 const fontes=[...grupos.values()].sort((a,b)=>Number(b.some(podeAvancar))-Number(a.some(podeAvancar))).map(tt=>{
  const t=tt[0],m=by(s.maquinas,t.maquinaId),setor=localDoCartao(s,t.setorId);
  const titulo=m.id?nomeFila(m):setor;
  return '<section class="fx-col"><div class="fx-lane fx-between fx-row"><b>'+h(titulo)+'</b>'+tag(tt.length)+'</div>'+
   (m.id?'<small class="fx-mlabel">'+h(setor)+'</small>':'')+tt.map(t=>cartao(t,true)).join('')+'</section>';
 }).join('');
 const destinos=Array.from(alvos,([nome,n])=>'<section data-avanco="'+h(nome)+'" class="fx-col fx-proxima"><div class="fx-lane fx-between fx-row"><b>→ '+h(nome)+'</b>'+tag(n)+'</div>'+
  '<div class="fx-soltar"><b>'+(nome==='Reinspeção'?'Solte para enviar à reinspeção':'Solte para aprovar a etapa')+'</b><small>'+(nome==='Finalizado'?'Concluir a última etapa do roteiro':'O próximo trabalho aguarda as demais liberações.')+'</small></div></section>').join('');
 return (alvos.size?'<p class="fx-aprovacao">Arraste o cartão para o destino indicado ou use o botão no cartão.</p>':'')+
  '<div class="fx-trilhos">'+fontes+destinos+'</div>';
}
function cartao(t,posto=false){
 const {s}=ui,lim=s.limites?.[t.setorId],stale=lim&&t.tempo.espera>lim*3600000;
 const imagens=s.pranchas.filter(p=>p.tarefas.includes(t.id));
 const mover=!posto&&['quadro','carteira'].includes(rota)&&movel(t);
 const emMaquina=mover&&!!filaSetor&&maquinasDoSetor(s,filaSetor).length&&!t.conferencia;
 const avanca=posto&&podeAvancar(t);
 const acoes=avanca?'<div class="fx-move">'+btn(rotuloConclusao(t),'finalizar',t.id,'fx-success fx-avancar')+btn('Retrabalho','retrabalho',t.id,'fx-danger')+'</div>':mover?'<div class="fx-move">'+(emMaquina?btn(t.id===marcado?'Selecionado':'Selecionar','selecionar',t.id,'fx-link')+btn('Máquina','fila-maquina',t.id,'fx-link'):'')+btn('Reprogramar','mover',t.id,'fx-link')+'</div>':'';
 return (mover||avanca?'<div data-cartao="'+h(t.id)+'" class="fx-unidade '+(emMaquina&&t.id===marcado?'fx-marcado':'')+'">':'')+'<button class="fx-card '+(t.prioridade?'urgente':'')+'" data-fx="tarefa" data-key="'+h(t.id)+'" '+(mover||avanca?'draggable="true"':'')+'>'+
 '<div class="fx-between fx-row"><small>'+h(posto||rota==='carteira'||rota==='setores'||emMaquina?'O.S. '+by(s.os,t.osId).numero+' • '+t.itemId:'ITEM '+t.itemId)+' '+(t.prioridade?' • PRIORIDADE':'')+'</small>'+tag(estados[t.estado],estadosCor[t.estado])+'</div>'+
 (t.componente&&t.componente!==localDoCartao(s,t.setorId)?'<small>'+h(t.componente)+'</small>':'')+'<strong>'+h(t.nome)+'</strong><div>'+h(t.qtd)+' un. '+h(t.lote||'')+'</div>'+
 (t.maquinaId?'<div>'+h(nomeFila(by(s.maquinas,t.maquinaId))||'Verificar máquina')+'</div>':'')+
 (!posto&&t.destino?.length&&t.estado!=='concluida'?'<small>Depois · '+h(t.destino.join(' + '))+'</small>':'')+
 (t.motivo?'<p class="fx-reason">'+h(t.motivo)+'</p>':'')+
 (avanca?'<div class="fx-aprovacao">→ '+h(proxima(t))+'</div>':'')+
 '<div class="fx-row fx-between fx-clock">'+(t.tempo.inicio!=null?'<span>No setor há '+tempo(t.tempo.setor)+'</span>':'<span>Sem entrada</span>')+
 (t.tempo.espera||t.estado==='espera'?tag('Espera há '+tempo(t.tempo.espera),stale?'red':'gold'):'<span>'+imagens.length+' JPG</span>')+'</div></button>'+(mover||avanca?acoes+'</div>':'');
}
function quadro(ts,o){
 const {s}=ui;
 const ativas=ts.filter(t=>!['cancelada','concluida'].includes(t.estado));
 const total=ts.filter(t=>t.estado!=='cancelada').length;
 const qtd=total-ativas.length;
 const pares=[['Todas',total,''],['Liberadas',ts.filter(t=>t.estado==='fila').length,'fila'],['Em espera',ts.filter(t=>t.estado==='espera').length,'espera'],['Retrabalho',ts.filter(t=>t.estado==='retrabalho').length,'retrabalho'],['Finalizadas',qtd,'concluida']];
 const arr=ts.filter(t=>t.estado!=='cancelada'&&(!filtro||t.estado===filtro)&&(!filaSetor||t.setorId===filaSetor)).sort((a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(b.tempo.setor-a.tempo.setor));
 const setores=setoresDoQuadro(s).filter(g=>arr.some(t=>t.setorId===g.id)||(!filtro&&s.piloto&&
  (filaSetor?filaSetor===g.id:colunasFixas.includes(g.id)||by(s.setores,g.id).id)));
 if(s.piloto||o?.caminhos?.length){
  const ordem=[...new Set([...ts.filter(t=>t.estado!=='cancelada').map(t=>t.setorId),...colunasFixas])];
  const pos=k=>ordem.includes(k.id)?ordem.indexOf(k.id):ordem.length;
  setores.sort((a,b)=>pos(a)-pos(b));
 }
 const maquinas=maquinasDoSetor(s,filaSetor);
 if(maquinas.length)return filaDaMaquina(s.tarefas.filter(t=>t.setorId===filaSetor&&!by(s.os,t.osId).encerrada),maquinas);
 const trilhos=setores.map(g=>{
  const tt=arr.filter(t=>t.setorId===g.id);
  return '<section class="fx-col" '+(g.planejamento?'data-planejamento':'data-destino')+'="'+h(g.id)+'"><div class="fx-lane fx-between fx-row">'+
   btn(g.nome,'setor',g.id,'fx-link')+tag(tt.length)+'</div>'+(s.piloto&&!by(s.setores,g.id).id?'<small class="fx-mlabel">Somente planejamento</small>':'')+tt.map(t=>cartao(t)).join('')+(!tt.length?avisoVazio('Fila vazia'):'')+'</section>';
 }).join('');
 const visaoCaminho=o?.caminhos?.length?'<div class="fx-aprovacao">'+o.caminhos.map(c=>{
  const etapas=ts.filter(t=>t.itemId===c.itemId&&t.estado!=='cancelada');
  if(c.paralelo){
   const frentes=etapas.filter(t=>t.estado!=='concluida'&&!t.motivo?.startsWith('Aguarda revisão')&&t.dependencias.every(k=>by(s.tarefas,k).estado==='concluida'&&!by(s.tarefas,k).revisar));
   const pendentes=etapas.filter(t=>t.revisar);
   const ativas=[...pendentes,...frentes].map(t=>(t.revisar?'Revisar · ':'')+(t.componente&&t.componente!==localDoCartao(s,t.setorId)?t.componente+' / ':'')+localDoCartao(s,t.setorId));
   return '<div><b>'+h(by(o.itens,c.itemId).nome)+' · '+(o.liberada?'Frentes atuais':'Início previsto')+'</b>　'+h(ativas.join(' • ')||'Consulte as etapas')+'</div>';
  }
  const atual=etapas.find(t=>t.estado!=='concluida');
  const fase=atual?(!o.liberada?'Planejado':atual.estado==='espera'?'Em espera':'Agora')+' · '+localDoCartao(s,atual.setorId)+' · '+atual.nome:'Produção conferida';
  return '<div><b>'+h(by(o.itens,c.itemId).nome)+' · '+h(fase)+'</b>　'+h(by(s.catalogoCaminhos?.saidas,c.saida).nome)+'</div>';
 }).join('')+'</div>':'';
 const nSetores=new Set(arr.map(t=>t.setorId)).size;
 const escopo=nSetores+(nSetores===1?' setor com cartões':' setores com cartões');
 const cabecalho=!o?'<div><small>CARTEIRA &nbsp; / &nbsp; '+s.os.filter(x=>!x.encerrada).length+' O.S. ABERTAS</small><h2>Todos os serviços</h2><p>'+escopo+' · '+total+(total===1?' cartão':' cartões')+' em roteiro</p></div>':'<div><small>O.S. '+h(o.numero)+' &nbsp; / &nbsp; '+o.itens.length+(o.itens.length===1?' ITEM':' ITENS')+'</small><h2>'+h(o.cliente)+'</h2><p>'+h(o.bloqueada?'Origem em revisão':o.encerrada?'Concluída':o.liberada?'Roteiro liberado':'Roteiro em planejamento')+' · '+escopo+' · Prazo '+h(dataCurta(o.prazo))+'</p></div>';
 return '<div class="fx-hero">'+cabecalho+'<div class="fx-progress"><strong>'+qtd+' / '+total+'</strong> etapas concluídas<progress value="'+qtd+'" max="'+(total||1)+'"></progress></div></div>'+visaoCaminho+
 '<div class="fx-stats">'+pares.map(([a,b,k])=>btn(a+'  ·  '+b,'filtro',k,filtro===k?'fx-selected':'')).join('')+'</div>'+
 barra(filaSetor?localDoCartao(s,filaSetor):o?'Roteiro da O.S.':'Filas de produção',seletorSetor(s)) +
 '<p class="fx-muted">Abra um setor para ver sua fila. O PCP reprograma os cartões e o posto responsável aprova a etapa.</p>'+
 (trilhos?'<div class="fx-trilhos">'+trilhos+'</div>':avisoVazio('Nenhuma tarefa nesta seleção.'))+(!total&&o&&ui.ctx.pcp?btn('Montar roteiro','nav','roteiro','fx-primary'):'');
}

function tarefa(t){
 if(!t.id)return avisoVazio('O cartão já saiu do seu posto.');
 const {s,ctx}=ui,final=['concluida','cancelada'].includes(t.estado),g=t.tempo;
 const consulta=ramo==='setores'&&mostraMapa();
 const pode=!consulta&&ctx.posto&&(ctx.executar.includes(t.id)||ctx.conferir.includes(t.id));
 const livre=pode&&podeAvancar(t);
 let info='<small>O.S. '+h(by(s.os,t.osId).numero)+' · '+h(by(by(s.os,t.osId).itens,t.itemId).nome)+' · Prazo '+h(dataCurta(t.prazo))+'</small>'+barra(t.componente?t.componente+' · '+t.nome:t.nome,btn(consulta?'Voltar ao setor':'Voltar ao quadro','voltar'))+
 '<div class="fx-row">'+tag(estados[t.estado],estadosCor[t.estado])+tag('Item '+t.itemId)+' '+tag(t.refazer?'Refazer '+t.refazer+' un.':t.qtd+' un. '+(t.lote||''))+' '+tag(localDoCartao(s,t.setorId),'blue')+'</div>'+
 (t.instrucao?'<p class="fx-note">'+h(t.instrucao)+'</p>':'')+
 '<div class="fx-nums">'+linha('No setor',g.inicio==null?'Aguardando etapa':tempo(g.setor))+linha('Em espera',tempo(g.espera))+linha('Espera total',tempo(g.acumulada))+linha('Entrada',data(g.inicio))+'</div>'+
 (g.util!=null?'<p>Tempo útil no calendário validado · '+tempo(g.util)+'</p>':'')+
 (t.maquinaId?'<p>Máquina · '+h(identificarMaquina(by(s.maquinas,t.maquinaId))||'Verificar máquina')+(t.filaMaquina?' · Alocada em '+h(data(t.filaMaquina)):'')+'</p>':'')+
 (g.semInicio?'<p>Início sem confirmação · '+tempo(g.naFila)+' desde a entrada.</p>':'')+
 '<p class="fx-muted">Tempo trabalhado sem medição. A espera já está incluída na permanência.</p>'+
 (t.motivo?'<p class="fx-note">'+h(t.motivo)+(t.responsavel?' · '+h(t.responsavel):'')+'</p>':'')+
 '<p>Destino · '+h(t.destino.join(' / ')||'Conferência de encerramento')+'</p>'+
 '<div class="fx-row">'+(s.piloto?['Produção']:['Produção','Instalação']).map(g=>g===t.grupo?(consulta?tag(g+' • '+s.pranchas.filter(p=>p.tarefas.includes(t.id)).length+' JPG'):btn(g+' • '+s.pranchas.filter(p=>p.tarefas.includes(t.id)).length+' JPG','jpg',t.id,'fx-soft'))+tag(t.estadoPrancha,t.estadoPrancha==='Aprovado'?'mint':'gold'):tag(g+' • Não se aplica')).join('')+'</div>'+
 (pode&&!final?'<div class="fx-two">'+[rotuloConclusao(t),'Retrabalho'].map((a,j)=>'<button class="fx-btn '+(j?'fx-danger':'fx-success')+'" data-fx="'+(j?'retrabalho':'finalizar')+'" data-key="'+h(t.id)+'" '+(livre?'':'disabled')+'>'+a+'</button>').join('')+'</div>':'');
 if(consulta)return painel(info+tag('Só consulta'));
 if(ctx.posto)return painel(info);
 const prev=(t.dependencias||[]).map(k=>by(s.tarefas,k));
 info+='<div class="fx-row">'+prev.map(p=>btn((p.estado==='concluida'&&!p.revisar?'✓ ':'Aguarda · ')+(p.componente?p.componente+' / ':'')+p.nome,'tarefa',p.id)).join('')+'</div>';
 if(ctx.pcp&&t.revisar)info+=forms('reaproveitar',campo('Referência do parecer técnico para reaproveitar',input('parecer','','text','required'))+sub('Confirmar reaproveitamento'),t.id);
 if(!ctx.pcp||final||!by(s.setores,t.setorId).id)return painel(info);
 const maquinas=t.conferencia?[]:s.maquinas.filter(m=>m.setores.includes(t.setorId)&&m.disponivel&&(!s.piloto||m.uso===(t.usoRecurso||'impressao'))).map(comRotulo);
 let edit=barra('Programar o posto')+forms('atribuir',(t.grupo!=='Instalação'?campo('Pessoa do RH',sel('pessoaId',s.pessoas.filter(p=>p.ativo),t.pessoaId,'Atribuir depois'))+
 (maquinas.length||t.recurso?campo('Máquina',sel('maquinaId',maquinas,selecionado||t.maquinaId,'A distribuir'))+chk('compatibilidade','Material, largura, perfil e máquina conferidos'):'' ):'')+
 campo('Instruções do PCP','<textarea name="instrucao" maxlength="600">'+h(t.instrucao)+'</textarea>')+chk('prioridade','Prioridade na fila',t.prioridade)+sub('Salvar programação'),t.id);
 if(t.retrabalho)edit+=forms('corrigir',campo('Tratativa da ocorrência',input('causa','','text','required'))+campo('Origem confirmada',sel('origem',s.tarefas.filter(x=>x.osId===t.osId),'','Em investigação'))+(t.retrabalho.qtd<t.qtd?campo('Posições a refazer',input('unidades','','text','required'))+chk('restanteConferido','Restante do lote conferido'):'')+sub('Liberar correção'),t.id);
 else if(t.corrigido)edit+=btn('Confirmar reinspeção','reconferir',t.id);
 else if(t.bloqueio)edit+=btn('Impedimento resolvido','liberar',t.id);
 else edit+=forms('reter',campo('Motivo da espera',input('motivo','','text','required'))+campo('Quem resolve',input('responsavel','','text','required'))+sub('Colocar em espera','fx-soft'),t.id);
 if(!s.piloto&&t.estado==='prevista'&&!t.visitaId)edit+='<details><summary>Ajustar dependências</summary>'+forms('os.dependencias',s.tarefas.filter(x=>x.osId===osId&&x.id!==t.id&&x.estado!=='cancelada').map(x=>chk('deps',x.nome,t.dependencias.includes(x.id),x.id)).join('')+sub('Alterar anteriores'),t.id)+btn('Cancelar etapa futura','os.retirar',t.id,'fx-danger')+'</details>';
 selecionado='';
 return '<div class="fx-grid">'+painel(info)+painel(edit)+'</div>';
}
function nova(){
 const s=ui.s;return painel(barra('Ordens disponíveis',btn('Cancelar','nav','quadro'))+(s.piloto?'<p>Adesivos e lonas com um item. Escolha o caminho de cada serviço em Roteiro. O Mubi permanece intacto.</p><small>Carteira de '+data(s.fontes.em)+'</small>':'<p>Somente ordens com empresa e origem vinculadas podem entrar. Nenhuma alteração é enviada ao Mubi.</p>')+
 (s.pedidos.filter(p=>(!s.piloto||(!p.bloqueada&&p.itens?.length===1))&&!s.os.some(o=>o.origemId===p.origemId)).map(p=>'<div class="fx-list fx-row fx-between"><b>O.S. '+h(p.numero)+' · '+h(p.cliente)+'</b>'+(s.piloto?'<small>'+h(p.categoria)+' · '+h(p.itens[0].qtd)+' un. · '+h(p.itens[0].nome)+' · Prazo '+h(dataCurta(p.prazo))+'</small>':'')+(!ui.ctx.pcp?'':p.bloqueada?tag('Origem em revisão','gold'):btn('Iniciar planejamento','os.abrir',p.id))+'</div>').join('')||avisoVazio('Nenhuma nova ordem vinculada.')));
}
// O PCP escolhe as operações e a saída. Os nomes, quantidades, dependências e
// conferências salvos vêm do servidor. O modelo sugerido não libera produção.
const trajetos=[
 ['lona-direta','Pronta na impressão',['impressao']],
 ['lona-acabamento','Impressão e acabamento',['impressao','acabamento']],
 ['lona-estrutura','Direto à serralheria',['impressao','serralheria']],
 ['lona-completa','Acabamento e serralheria',['impressao','acabamento','serralheria']],
 ['adesivo','Adesivo com recorte',['impressao','recorte','acabamento']],
 ['corte-direto','Só corte',['router']],
 ['corte-montagem','Corte e montagem',['router','letras']],
 ['corte-estrutura','Corte e serralheria',['router','serralheria']],
 ['brindes','Brindes',['uv','acabamento']]
].map(([id,nome,passos])=>({id,nome,passos}));
let caminho=null;
function sugestao(o,item){
 const texto=normalizar(item.nome);
 if(/fachada/.test(texto)){
  if(/letra/.test(texto)&&/iluminad|\bled\b/.test(texto))return 'fachada-led';
  return /impress|adesiv/.test(texto)?'fachada':'';
 }
 if(/letra/.test(texto)&&/iluminad|\bled\b/.test(texto))return 'luminoso';
 if(/display/.test(texto)&&/adesiv/.test(texto))return 'display';
 if(/lona/.test(texto)&&/compra/.test(texto)&&/perfis|metalon/.test(texto))return 'lona-perfis';
 if(/lona/.test(texto)&&/em paralelo/.test(texto))return 'lona-armada';
 if(/brinde|squeeze|caneca|chaveiro/.test(texto))return 'brindes';
 if(/corte|usina|router|laser/.test(texto)&&!/recorte/.test(texto))return /montagem/.test(texto)?'corte-montagem':/serralheria/.test(texto)?'corte-estrutura':'corte-direto';
 if(/recorte|plotter/.test(texto))return 'adesivo';
 if(/serralheria|metalon|estrutura/.test(texto))return /acabamento|ilhos|bainha/.test(texto)?'lona-completa':'lona-estrutura';
 if(/lona|adesivo/.test(texto)||['LONAS','ADESIVOS'].includes(o.categoria))return 'lona-acabamento';
 return '';
}
function planejarCaminho(o,item){
 const {s,ctx}=ui,{operacoes,saidas,paralelos=[]}=s.catalogoCaminhos;
 if(!caminho||caminho.osId!==o.id||caminho.itemId!==item.id)caminho={osId:o.id,itemId:item.id,passos:[],saida:''};
 const {passos,saida}=caminho,op=k=>by(operacoes,k),fim=by(saidas,saida),modelo=by(paralelos,caminho.paralelo);
 const sugestaoId=sugestao(o,item),modelos=trajetos.filter(m=>m.passos.every(k=>op(k).id));
 const frentes=paralelos.map(m=>btn((sugestaoId===m.id?'Sugestão · ':'')+m.nome,'paralelo',m.id,modelo.id===m.id?'fx-primary':'')).join('');
 const atalhos=modelos.sort((a,b)=>Number(b.id===sugestaoId)-Number(a.id===sugestaoId)).map(m=>
  btn((m.id===sugestaoId?'Sugestão · ':'')+m.nome,'trajeto',m.id,m.passos.join()===passos.join()?'fx-primary':'')).join('');
 const montar=operacoes.map(p=>btn('+ '+p.nome,'passo-add',p.id,'fx-link')).join('');
 const trilha=modelo.id?passos.map((k,i)=>{
  const anteriores=modelo.depende[i].map(n=>String(n+1)).join(' + ');
  return '<div class="fx-passo">'+tag(i+1,'blue')+'<b>'+(modelo.componentes[i]!==op(k).nome?h(modelo.componentes[i])+' · ':'')+h(op(k).nome)+
   '<br><small class="fx-muted">'+(anteriores?'Após '+h(anteriores):'Início independente')+'</small></b></div>';
 }).join(''):passos.map((k,i)=>'<div class="fx-passo">'+tag(i+1,'blue')+'<b>'+h(op(k).nome)+'</b>'+
  (i?btn('↑','passo-subir',String(i),'fx-soft'):'')+btn('Remover','passo-remover',String(i),'fx-link')+'</div>').join('');
 const emEspera=[...new Set(passos.map(op).filter(p=>!by(s.setores,p.setorId).id).map(p=>p.nome))];
 const preparacao=passos.length&&op(passos.at(-1)).preparacao;
 const final=preparacao?'<p class="fx-note">Adicione a operação de produção que recebe o material ou o projeto.</p>':passos.length?'<div class="fx-passo">'+tag('✓','mint')+'<b>Conferência em '+h(op(passos.at(-1)).nome)+'</b></div>':'';
 const fimLista=(passos.length&&!preparacao?fim.fim||[]:[]).map(([,nome])=>'<div class="fx-passo">'+tag('→','blue')+'<b>'+h(nome)+'</b></div>').join('');
 const pronto=passos.length&&!preparacao&&saida&&!o.bloqueada&&ctx.pcp;
 return painel(barra('Caminho de produção',tag(item.qtd+' un.'))+
 '<p><b>'+h(item.nome)+'</b> · Escolha um caminho ou toque nos setores na ordem do serviço.</p>'+
 '<div class="fx-rotas"><section><h3>1. Por onde vai passar?</h3><div class="fx-row">'+atalhos+'</div>'+
 (frentes?'<h3>Frentes em paralelo</h3><div class="fx-row">'+frentes+'</div>':'')+
 (modelo.id?'<p class="fx-muted">As frentes se encontram na montagem. Use Limpar para criar uma sequência livre.</p>':'<details'+(passos.length?' open':'')+'><summary>Adicionar setor</summary><div class="fx-row fx-setores-add">'+montar+'</div></details>')+
 '<h3>2. Como termina?</h3><div class="fx-row">'+saidas.map(x=>btn(x.nome,'saida',x.id,x.id===saida?'fx-primary':'')).join('')+
 '</div><p class="fx-muted">Saídas ficam na programação. A entrega física precisa de confirmação.</p></section>'+
 '<section class="fx-previa">'+barra('Roteiro do item',passos.length?btn('Limpar','passo-limpar','','fx-link'):'')+
 (trilha||avisoVazio('Escolha a primeira operação.'))+final+fimLista+
 (fim.id==='pronto'&&passos.length&&!preparacao?tag('Pronto no próprio setor','mint'):'')+
 (emEspera.length?'<p class="fx-note">Somente programação por enquanto em '+h(emEspera.join(', '))+'. A sequência aguarda a liberação desses postos.</p>':'')+
 (ctx.pcp?'<button type="button" class="fx-btn fx-primary" data-fx="caminho-gravar" '+(pronto?'':'disabled')+'>Gravar caminho do item</button>':'<p>Prévia da gestão. A gravação é feita pelo PCP.</p>')+
 '</section></div>');
}
function editarCaminho(op,id){
 const {s,ctx}=ui,prevendo=rota==='prever-caminho'&&ctx.gestao,o=prevendo?by(candidatas(s),tid):by(s.os,osId);
 if(ocupado||atraso||(!prevendo&&rota!=='roteiro')||!s.catalogoCaminhos||!caminho||caminho.osId!==o.id||o.liberada||o.encerrada||o.bloqueada)return aviso('Atualize a ordem para revisar o caminho.');
 const p=caminho.passos.slice(),i=Number(id);
 if(op==='caminho-gravar'){
  if(prevendo||!ctx.pcp||!p.length||by(s.catalogoCaminhos.operacoes,p.at(-1)).preparacao||!caminho.saida)return;
  return executar({tipo:'os.caminho',...caminho,passos:p});
 }
 if(op==='paralelo'){
  const modelo=by(s.catalogoCaminhos.paralelos,id);
  if(!modelo.id)return;
  p.splice(0,p.length,...modelo.passos);caminho.paralelo=id;
 }
 if(op==='trajeto'){p.splice(0,p.length,...by(trajetos,id).passos);delete caminho.paralelo}
 if(caminho.paralelo&&['passo-add','passo-remover','passo-subir'].includes(op))return;
 if(op==='saida'&&by(s.catalogoCaminhos.saidas,id).id)caminho.saida=id;
 if(op==='passo-add'&&by(s.catalogoCaminhos.operacoes,id).id)p.push(id);
 if(op==='passo-remover'&&p[i])p.splice(i,1);
 if(op==='passo-subir'&&i>0&&p[i])[p[i-1],p[i]]=[p[i],p[i-1]];
 if(op==='passo-limpar'){p.length=0;caminho.saida='';delete caminho.paralelo}
 if(p.length>16||p.some((k,i)=>i&&p[i-1]===k))return aviso('Evite repetir uma operação seguida e use até 16 passos.');
 caminho.passos=p;render();
}
function roteiro(ts,o){
 const {ctx,s}=ui;
 const caminhos=o.itens.map(i=>'<div class="fx-list"><b>'+h(i.id)+' · '+h(i.nome)+' · '+h(i.qtd)+' un.</b><div class="fx-row">'+ts.filter(t=>t.itemId===i.id&&t.estado!=='cancelada').map(t=>btn(t.componente?t.componente+' · '+t.nome:t.nome,'tarefa',t.id,'fx-'+(estadosCor[t.estado]||'gray'))).join('')+'</div></div>').join('');
 const item=by(o.itens,escolha).id?by(o.itens,escolha):o.itens[0];escolha=item.id;
 let editar='';
 if(s.piloto){
  const pendentes=o.itens.filter(i=>!ts.some(t=>t.itemId===i.id&&t.estado!=='cancelada'));
  if(s.catalogoCaminhos&&pendentes.length&&!o.encerrada&&!o.liberada){
   const atual=by(pendentes,escolha).id?item:pendentes[0];escolha=atual.id;
   return (ts.length?painel(barra('Etapas planejadas')+caminhos):'')+
    (pendentes.length>1?campo('Item da O.S.','<select data-item>'+options(pendentes,escolha)+'</select>'):'')+
    planejarCaminho(o,atual);
  }
  if(ctx.pcp&&!o.encerrada&&!o.liberada){
   if(!ts.some(t=>t.estado!=='cancelada')){
    editar=painel(barra('Roteiro do piloto')+'<p>Impressão em máquina e acabamento usam JPG aprovado. Outra pessoa confere o item acabado.</p>'+
     (previa.length?previa.map((t,i)=>'<div class="fx-list">'+(i+1)+' · '+h(t.nome)+' · '+h(t.qtd)+' un. · '+nome(s.setores,t.setorId)+'</div>').join('')+
     btn('Gravar etapas','roteiro-gravar','','fx-primary')+btn('Descartar prévia','limpar-previa'):btn('Preparar roteiro','modelo',modeloPiloto,'fx-primary')));
   }else editar=painel(barra('Liberação pelo PCP')+forms('os.liberar',chk('dossie','Dossiê completo')+chk('medicao','Medição aplicável confirmada')+chk('comercial','Aceite comercial registrado')+chk('tecnica','Liberação técnica registrada')+chk('diretoria','Autorização de início verificada')+sub('Liberar roteiro do piloto')));
  }
  return painel(barra('Caminho do item',tag(o.liberada?'Liberado':'Planejamento'))+caminhos+'<p>A conferência da produção é independente da retirada ou instalação. Só Impressão e Acabamento executam no piloto.</p>')+editar;
 }
 if(ctx.pcp&&!o.encerrada){
 const op=c=>c.map((x,i)=>({id:String(i),nome:x[1]}));
 editar=painel(barra('Montar a rota do item')+campo('Item da O.S.','<select data-item>'+options(o.itens.map(i=>({...i,nome:i.id+' · '+i.nome})),escolha)+'</select>')+
 '<h3>Adicionar sequência pronta</h3><div class="fx-row">'+Object.keys(etapasPadrao).map(k=>btn(k,'modelo',k)).join('')+'</div>'+
 '<h3>Ou incluir uma etapa</h3>'+forms('adicionar','<div class="fx-grid">'+campo('Operação',input('nome','','text','required'))+campo('Setor',sel('setorId',s.setores))+campo('Pranchas',sel('grupo',[{id:'Produção',nome:'Produção'},{id:'Instalação',nome:'Instalação'}],'','Não se aplica'))+campo('Unidades',input('qtd',item.qtd,'number','min="1" required max="'+Number(item.qtd)+'"'))+campo('Lote ou posição',input('lote'))+campo('Previsão em minutos',input('duracao',60,'number','min="1" required'))+'</div>'+
 '<div class="fx-row">'+chk('recurso','Exige máquina')+chk('conferencia','Conferência independente')+'</div>'+
 '<details open><summary>Aguardar quais etapas? Sem seleção, pode seguir em paralelo.</summary><div class="fx-row">'+ts.filter(t=>t.estado!=='cancelada').map(t=>chk('deps',t.itemId+' · '+t.nome,false,t.id)).join('')+previa.map(t=>chk('deps','Nova · '+t.nome,false,t.chave)).join('')+'</div></details>'+sub('Adicionar à prévia','fx-soft'))+
 (previa.length?'<h3>Prévia antes de gravar</h3>'+previa.map(e=>'<div class="fx-list">'+h(e.nome)+' · '+nome(s.setores,e.setorId)+'<small>Após '+h(e.dependencias.map(id=>by(ts,id).nome||previa.find(x=>x.chave===id)?.nome).join(', ')||'a liberação')+'</small></div>').join('')+'<div class="fx-row">'+btn('Gravar etapas','roteiro-gravar','','fx-primary')+btn('Descartar prévia','limpar-previa')+'</div>':''));
 if(!o.liberada)editar+=painel(barra('Liberação pelo PCP')+forms('os.liberar',chk('dossie','Dossiê completo')+chk('medicao','Medição aplicável confirmada')+chk('comercial','Aceite comercial registrado')+chk('tecnica','Liberação técnica registrada')+chk('diretoria','Autorização de início verificada')+sub('Liberar roteiro do pedido')));
 else editar+=painel(barra('Encerrar O.S.')+forms('os.fechar',chk('aceite','Aceite e retirada verificados')+chk('devolucoes','Devoluções conferidas')+sub('Conferir e encerrar')));
 }
 return painel(barra('Caminho completo',tag(o.liberada?'Liberado':'Planejamento'))+caminhos)+editar;
}
function materiais(ts){
 const {s,ctx}=ui;
 return painel(barra('Almoxarifado e Compras')+'<p class="fx-muted">Simulação de reserva. O pedido e a entrada física permanecem no sistema de origem.</p>')+
 '<div class="fx-grid">'+s.materiais.filter(m=>m.osId===osId).map(m=>painel(barra(m.nome,tag('A comprar '+(m.falta-m.emPedido),m.falta?'gold':'mint'))+
 '<p>'+h(m.codigo)+' · '+h(m.fornecedor||'Fornecedor a confirmar')+' · Previsão '+h(dataCurta(m.previsao))+'</p><div class="fx-nums">'+linha('Demanda',m.demanda)+linha('Reservado',m.reservado)+linha('Em pedido',m.emPedido)+linha('Falta',m.falta)+'</div>'+btn('Ver etapa vinculada','tarefa',m.tarefaId)+
 (ctx.pcp&&m.falta?forms('material.mov',campo('Movimento',sel('mov',[{id:'material.pedido',nome:'Vincular pedido já emitido'},{id:'material.receber',nome:'Recebimento aceito'}],'',''))+
 input('materialId',m.id,'hidden')+campo('Fornecedor do pedido',input('fornecedor',m.fornecedor))+campo('Previsão',input('previsao',m.previsao,'date'))+campo('Linha do documento',input('referencia','','text','required'))+campo('Quantidade',input('qtd',1,'number','min="1" required'))+chk('conferido','Material conferido')+sub('Registrar no piloto'),m.tarefaId):'')+
 m.movimentos.map(b=>'<small>'+h(b.ref)+' · '+h(b.qtd)+' · '+data(b.em)+'</small>').join(''))).join('')+'</div>'+
 (ctx.pcp?painel(barra('Vincular material')+forms('material.reservar','<div class="fx-grid">'+campo('Operação',sel('tarefaId',ts.filter(t=>!['concluida','cancelada'].includes(t.estado))))+campo('Código e unidade',input('codigo','','text','required'))+campo('Material',input('nome','','text','required'))+campo('Demanda',input('demanda',1,'number','min=1 required'))+campo('Estoque físico conferido',input('estoque',0,'number','min=0 required'))+'</div>'+sub('Calcular reserva e falta'))):'');
}
function metricas(){
 const {s,ctx}=ui;
 const ts=s.tarefas.filter(t=>!['cancelada','concluida'].includes(t.estado)),abertas=s.os.filter(o=>!o.encerrada);
 const pc=(titulo,tarefas)=>'<details class="fx-panel"><summary>'+h(titulo)+' · '+tarefas.length+'</summary><div class="fx-grid">'+tarefas.map(t=>cartao(t)).join('')+'</div></details>';
 const ord=ts.filter(t=>t.tempo.inicio!=null).sort((a,b)=>b.tempo.setor-a.tempo.setor);
 const agrupadas=setoresDoQuadro(s).map(k=>({...k,tt:ord.filter(t=>t.setorId===k.id)})).filter(k=>k.tt.length).sort((a,b)=>b.tt.length-a.tt.length);
 return painel(barra('Carteira do PCP',s.piloto?'':btn('Modo TV','tv'))+
 '<div class="fx-nums">'+linha('O.S. abertas',abertas.length)+linha('Setores em atividade',agrupadas.length)+linha('Cartões nos setores',ord.length)+linha('Etapas futuras',ts.length-ord.length)+'</div>'+
 '<p>Base atual por O.S. única e cartão ativo. Tempo corrido desde a entrada efetiva. As etapas simultâneas não se somam ao prazo.</p>'+
 '<p class="fx-muted">Previsão teórica em fila contínua, com os recursos atribuídos e as durações previstas. '+(s.previsao?'Última operação alocada em '+tempo(s.previsao.fim*60000)+' · '+s.previsao.pendentes.length+' sem encaixe.':'Previsão indisponível.')+' A confirmar conforme turnos, condições e liberações.</p>')+
 pc('Mais antigas',ord)+pc('Prazo de O.S. vencido ou em risco',ts.filter(t=>t.prazo&&t.prazo<=dia()||t.tempo.espera>(s.limites[t.setorId]||Infinity)*3600000))+
 pc('Em espera',ord.filter(t=>t.estado==='espera'))+pc('Retrabalho',ord.filter(t=>t.estado==='retrabalho'))+pc('Conferências em aberto',ts.filter(t=>t.conferencia))+(s.piloto?'':pc('Material pendente',ts.filter(t=>s.materiais.some(m=>m.tarefaId===t.id&&m.falta))))+
 pc('Reaproveitamento a decidir',s.tarefas.filter(t=>t.revisar))+(s.piloto?'':pc('Instalações por executar',ts.filter(t=>t.grupo==='Instalação')))+
 painel(barra('Máquinas disponíveis')+'<div class="fx-row">'+s.maquinas.filter(m=>m.disponivel&&m.setores.length).map(m=>btn(m.nome+' · '+ord.filter(t=>t.maquinaId===m.id).length+' em fila','setor',m.setores[0],'fx-mint')).join('')+'</div>')+
 painel(barra('Tempo por impedimento')+temposMotivos(s,ctx))+
 painel(barra('Permanência por setor')+'<p>Passagens de cartões ativos e finalizados. A média e a mediana usam uma observação por passagem.</p>'+
 setoresDoQuadro(s).map(k=>{const vals=s.tarefas.flatMap(t=>t.passagens.filter(a=>(a.setorId||t.setorId)===k.id).map(a=>(a.saida||ctx.agora)-a.entrada)).sort((a,b)=>a-b);const n=vals.length;if(!n)return '';return '<div class="fx-list fx-row fx-between">'+btn(k.nome,'setor',k.id)+'<span>'+n+' passagens · Média '+tempo(vals.reduce((a,b)=>a+b,0)/n)+' · Mediana '+tempo((vals[(n-1)>>1]+vals[n>>1])/2)+'</span></div>'}).join('')+
 (ctx.pcp?forms('limite',campo('Setor',sel('setorId',s.setores))+campo('Alertar após quantas horas de espera?',input('horas',24,'number','min=1 required'))+sub('Definir alerta')):''));
}
function temposMotivos(s,ctx){
 const grupos=new Map();
 for(const t of s.tarefas)for(const p of t.passagens)for(const b of p.bloqueios){
  if(!grupos.has(b.motivo))grupos.set(b.motivo,[]);
  grupos.get(b.motivo).push({t,ms:(b.ate??p.saida??ctx.agora)-b.de});
 }
 return [...grupos].map(([motivo,lista])=>{
  const xs=lista.map(a=>a.ms).sort((a,b)=>a-b),n=xs.length;
  return '<details class="fx-list"><summary>'+h(motivo)+' · '+n+' registros</summary><p>Média '+tempo(xs.reduce((a,b)=>a+b,0)/n)+' · Mediana '+tempo((xs[(n-1)>>1]+xs[n>>1])/2)+'</p><div class="fx-row">'+lista.map(({t,ms})=>btn(t.nome+' · '+tempo(ms),'tarefa',t.id)).join('')+'</div></details>';
 }).join('')||avisoVazio('Nenhum impedimento registrado.');
}
function historico(){
 return painel(barra('Histórico do piloto')+ui.s.historico.slice().reverse().map(a=>'<div class="fx-list"><b>'+h(a.acao==='mover'?'Movido de '+localDoCartao(ui.s,a.origem)+' para '+localDoCartao(ui.s,a.destino):a.acao==='distribuir'?'Fila de '+a.de+' para '+a.para:a.acao==='os.caminho'?'Caminho definido':a.acao==='finalizar'?'Conclusão do posto':a.acao)+' · '+h(a.alvo)+'</b><small>'+h(a.autor)+' · '+data(a.em)+' · Revisão '+a.versao+'</small></div>').join(''));
}
function catalogoPiloto(s){
 return '<p class="fx-muted">Impressão, recorte, Corte e Brindes · Confira cada equipamento antes de liberar a fila. A habilitação do operador é individual.</p>'+
 s.maquinas.map(m=>'<div class="fx-list fx-row"><b>'+h(identificarMaquina(m))+'</b>'+tag(m.uso==='corte'?'Corte':m.uso==='brindes'?'Brindes':m.uso==='recorte'?'Recorte':'Impressora')+
  (m.setores.includes(postoMaquina(m))?'Vinculada · '+(m.disponivel?'Disponível':'Sem liberação'):'Sem vínculo')+'</div>').join('');
}
let abaAjuste='pessoas';
function acessos(){
 const {s,ctx}=ui;if(!ctx.gestao)return avisoVazio('Acesso reservado à gestão.');
 const ativos=s.pessoas.filter(p=>p.ativo),p=by(ativos,verId).id?by(ativos,verId):ativos[0],id=p?.id;
 verId=id;const a=s.acessos.filter(a=>a.pessoaId===id);
 const esc=s.aprovadores.find(g=>g.pessoaId===id);
 const marcar=list=>'<div class="fx-row">'+s.setores.map(k=>chk('setores',k.nome,list?.includes(k.id),k.id)).join('')+'</div>';
 const coletivo=s.piloto?painel('<div class="fx-row fx-between"><div>'+tag('Toda a equipe · Só consulta','mint')+'<h2>Mapa de todos os setores</h2></div>'+btn('Ver como a equipe','mapa-equipe','','fx-soft')+'</div><p>Quem entra no PCP pode consultar os 17 setores e as 20 filas de apoio. As O.S., os JPGs e os comandos continuam com as permissões individuais abaixo.</p>'):'';
 const cab='<div class="fx-stats fx-ajustes">'+[['pessoas','Pessoas e acessos'],['maquinas','Máquinas'],['postos','Aparelhos']].map(([id,n])=>btn(n,'ajuste',id,id===abaAjuste?'fx-selected':'')).join('')+'</div>';
 if(abaAjuste==='maquinas')return cab+painel('<details open><summary>'+(s.piloto?'Máquinas':'Máquinas e veículos do Patrimônio')+'</summary>'+(s.piloto?catalogoPiloto(s):'')+forms('recurso',campo('Ativo',sel('ativo',s.piloto?s.maquinas.map(comRotulo):[...s.maquinas,...s.veiculos]))+(s.piloto?chk('setores','Vincular ao setor do Patrimônio',true,'cadastro'):marcar())+chk('disponivel','Disponibilidade e condições validadas')+sub('Salvar recurso no piloto'))+'</details>');
 if(abaAjuste==='postos')return cab+painel('<details open><summary>Aparelhos autorizados</summary>'+s.terminais.map(t=>'<div class="fx-row fx-list">'+h(t.nome)+' '+(t.revogado?'Revogado':btn('Revogar aparelho','posto.revogar',t.id))+'</div>').join('')+forms('posto.criar',campo('Posto',input('nome','','text','required'))+campo('Validade em dias',input('dias',30,'number','min=1 max=180'))+marcar()+sub('Gerar código único'))+'</details>');
 return cab+coletivo+painel(barra('Funcionários e acessos')+campo('Vínculo ativo do RH','<select data-user>'+options(ativos.map(p=>({id:p.id,nome:p.nome+' · '+p.id})),id)+'</select>')+
 a.map(p=>'<div class="fx-list fx-row fx-between">'+nome(s.setores,p.setorId)+' · Consulta '+(p.executar?' + execução':'')+(p.conferir?' + conferência':'')+' · '+(p.ate?data(p.ate):'Sem expiração')+btn('Revogar','revogar',p.setorId)+'</div>').join('')+
 '<details><summary>Ver como funcionário</summary>'+s.tarefas.filter(t=>a.some(g=>(!g.ate||g.ate>ctx.agora)&&g.setorId===t.setorId&&(!g.tarefaId||g.tarefaId===t.id)&&(!g.maquinaId||g.maquinaId===t.maquinaId)&&(!g.equipeId||g.equipeId===t.equipeId))&&(t.pessoaId===id||by(s.visitas,t.visitaId).pessoas?.includes(id))&&['fila','espera','retrabalho'].includes(t.estado)).map(t=>'<p>'+h(t.nome)+' · '+nome(s.setores,t.setorId)+'</p>').join('')+'<p>Prévia sujeita ao escopo do aparelho autorizado.</p></details>')+
 '<div class="fx-grid">'+painel(barra('Liberar módulo')+forms('acesso.definir',campo('Setor',sel('setorId',s.setores))+campo('Máquina',sel('maquinaId',s.maquinas,'','Sem restrição adicional'))+(s.piloto?'':campo('Equipe',sel('equipeId',s.equipes,'','Sem restrição adicional')))+campo('Uma tarefa',sel('tarefaId',s.tarefas,'','Todas as atribuídas'))+campo('Término em Brasília',input('ate','','datetime-local'))+
 chk('consultar','Consultar trabalhos atribuídos',true)+chk('executar','Executar')+chk('conferir','Conferir')+sub('Revisar permissão')))+
 painel(barra('Habilitação de recurso')+forms('acesso.habilitar',campo('Recurso',sel('maquinaId',s.maquinas,'',s.piloto?'Selecione uma máquina':'Trabalho em campo'))+campo('Validade em Brasília',input('ate','','datetime-local'))+chk('ativa','Habilitação vigente verificada')+sub('Atualizar habilitação'))+
 '<details><summary>Alçada de layout</summary>'+forms('acesso.aprovar',campo('Função autenticada',sel('funcao',['Diretoria','Coordenação','Gestão comercial'].map(id=>({id,nome:id})),esc?.funcao,''))+marcar(esc?.setores)+sub('Revisar alçada'))+'</details>')+'</div>';
}

let credencial='';
function modal(html){
 const d=raiz.querySelector('dialog');d.innerHTML=html+'<div class="fx-row">'+btn('Fechar','fechar-dialogo')+'</div>';d.showModal();
}
function fechar(){
 const d=raiz.querySelector('dialog');d.close();d.replaceChildren();
}
async function sair(){
 if(ocupado)return aviso('Aguarde o término da operação.');
 if(fila.length&&!confirm('Há um envio pendente. Entre novamente com o mesmo ID neste posto e nesta aba para conferir a tentativa. Continuar?'))return;
 if(modo==='posto'&&sessao)request({op:'sair'}).catch(()=>{});
 const idAtual=!!sessao;
 limpar();
 if(modo==='posto'&&idAtual)return;
 if(demo){demo.perfil('pcp');return abrirFluxo(false)}
 if(dedicado){location.assign('./');return}
 raiz.hidden=true;modo='';credencial='';
}
async function acao(op,id){
 if(op==='fechar-dialogo')return fechar();
 if(op==='sair')return sair();
 if(op==='desvincular'&&modo==='posto'&&!demo&&!ui.ctx&&!ocupado){
  if(!confirm('Desvincular este aparelho? Pendências da sessão anterior não poderão ser reenviadas. Será preciso um novo código da gestão.'))return;
  localStorage.removeItem(local);terminal=null;sessao='';geracao++;login();return;
 }
 if(op==='reiniciar')return abrirFluxo(false);
 if(op==='mapa-equipe'&&ui.ctx?.gestao&&mostraMapa())return abrirMapaEquipe(raiz);
 if(!ui.ctx)return;
 if(op==='perfis'&&demo)return modal('<h2>Experimentar outro perfil</h2><p>O exemplo fica nesta página até você recarregar.</p><div class="fx-grid">'+
 [['pcp','Planejamento • PCP'],['aprovar','Aprovação de layouts'],['gestao','Gestão e acessos'],['posto','Funcionário • ID do RH']].map(([k,v])=>btn(v,'simular',k,'fx-soft')).join('')+btn('Restaurar o exemplo','reset')+'</div>');
 if(op==='reset'&&demo){if(confirm('Reiniciar os dados fictícios e descartar as alterações locais?'))location.reload();return}
 if(op==='simular'&&demo){
  if(fila.length)return aviso('Confirme o envio antes da troca.');
  limpar();demo.perfil(id==='posto'?'pcp':id);return abrirFluxo(id==='posto');
 }
 if(op==='voltar')return abrir(['quadro','carteira','roteiro','metricas','materiais','setores'].includes(ramo)?ramo:'quadro');
 if(op==='mapa-setor'&&mostraMapa()&&by(mapaEmpresa,id).id){filtro='';filaSetor=id;return abrir('setores')}
 if(op==='ajuste'&&ui.ctx.gestao){abaAjuste=id;return render()}
 if(op==='nav'){filtro='';filaSetor='';marcado='';return abrir(id)}
 if(op==='mover')return escolher(by(ui.s.tarefas,id));
 if(op==='abrir-maquina'){
  const m=by(ui.s.maquinas,id);
  if(!m.id||!ui.s.piloto)return;
  filtro='';marcado='';filaSetor=postoMaquina(m);abrir('quadro');
  return acao('ir-fila',m.id);
 }
 if(op==='ir-fila')return [...raiz.querySelectorAll('[data-fila-id]')].find(k=>k.dataset.filaId===id)?.scrollIntoView({block:'nearest',inline:'center'});
 if(op==='retornar-fila'){filaSetor='';filtro='';marcado='';return abrir(rota)}
 if(op==='selecionar'){marcado=id;const x=raiz.querySelector('.fx-trilhos')?.scrollLeft;render();const el=raiz.querySelector('.fx-trilhos');if(el)el.scrollLeft=x||0;return}
 if(op==='atribuir-fila')return escolher(by(ui.s.tarefas,marcado),id,true);
 if(op==='fila-maquina')return escolher(by(ui.s.tarefas,id),'-',true);
 if(op==='filtro'){filtro=id;return render()}
 if(op==='setor'){filtro='';filaSetor=id;return abrir(rota==='quadro'?'quadro':'carteira')}
 if(op==='nova')return abrir('nova');
 if(op==='atualizar'||op==='desfazer-envio'){
  if(op==='desfazer-envio'&&!confirm('Conferir o estado registrado e retirar a tentativa pendente deste aparelho?'))return;
  await ler();if(op==='desfazer-envio'){fila=[];guardarEnvio(null)}atraso=false;
  if(rota==='tarefa'&&!by(ui.s.tarefas,tid).id)rota='quadro';
  return render();
 }
 if(op==='reenviar'&&fila.length)return executar(fila[0]);
 const {s}=ui,t=by(s.tarefas,id);
 if(op==='tarefa'){if(rota!=='pranchas')ramo=rota;return abrir('tarefa',t.osId,id)}
 if(op==='jpg')return abrir('pranchas',osId,id);
 if(op==='retrabalho'){
  return modal('<h2>Isolar para retrabalho</h2><p>'+h(t.nome)+' · '+h(t.lote||'Lote de '+t.qtd)+' · O PCP vai avaliar a causa.</p>'+
  forms('retrabalho',campo('Unidades afetadas',input('qtd',t.refazer||t.qtd,'number','required min="1" max="'+Number(t.refazer||t.qtd)+'"'))+sub('Registrar retrabalho','fx-danger'),id));
 }
 if(op==='finalizar'){
  if(!podeAvancar(t))return aviso('Atualize o quadro e confira a liberação desta etapa.');
  return executar({tipo:'finalizar',id:t.id,osId:t.osId});
 }
 if(['reconferir','liberar','posto.revogar','os.retirar'].includes(op)){
  if(['posto.revogar','os.retirar','reaproveitar'].includes(op)&&!confirm('Confirmar esta operação no piloto?'))return;
  return executar({tipo:op,id,osId,confirmarRevisao:op==='os.retirar'});
 }
 if(op==='prever-caminho'&&ui.ctx.gestao)return abrir('prever-caminho',osId,id);
 if(op==='os.abrir')return executar({tipo:op,pedidoId:id});
 if(op==='revogar'&&confirm('Revogar o acesso ao setor selecionado?'))return executar({tipo:'acesso.definir',pessoaId:verId,setorId:id,consultar:false});
 if(['trajeto','paralelo','saida','passo-add','passo-subir','passo-remover','passo-limpar','caminho-gravar'].includes(op))return editarCaminho(op,id);
 if(op==='modelo'){
  const item=by(by(s.os,osId).itens,escolha),base=previa.length;
  if(s.piloto&&(id!==modeloPiloto||previa.length))return;
  for(const [setorId,nome,deps,grupo,recurso,conferencia] of (s.piloto?etapasPiloto:etapasPadrao[id])){
   previa.push({chave:'etapa-'+previa.length,setorId,nome,dependencias:deps.map(k=>'etapa-'+(base+k)),grupo,recurso:!!recurso,conferencia:!!conferencia,itemId:escolha,qtd:item.qtd,duracao:60});
  }
  return render();
 }
 if(op==='roteiro-gravar'){
  if(by(s.os,osId).liberada&&!confirm('Incluir estas novas etapas na O.S. já liberada?'))return;
  const etapas=previa;await executar({tipo:'os.roteiro',osId,etapas,confirmarRevisao:true});previa=[];return render();
 }
 if(op==='limpar-previa'){previa=[];return render()}
 if(op==='tv'&&!s.piloto){
  const tt=s.tarefas.filter(t=>!['prevista','cancelada','concluida'].includes(t.estado));
  return modal('<div class="fx-tv"><h2>Produção · Quadro coletivo</h2><p>'+h(data(ui.ctx.agora))+' · '+new Set(tt.map(t=>t.osId)).size+' O.S. em operação</p><div class="fx-grid">'+s.setores.map(g=>{
   const a=tt.filter(t=>t.setorId===g.id);
   return !a.length?'':painel('<strong>'+h(g.nome)+'</strong><h2>'+a.length+' cartões</h2>'+tag(a.filter(t=>t.estado==='espera').length+' em espera','gold')+tag(a.filter(t=>t.estado==='retrabalho').length+' em retrabalho','red'));
  }).join('')+'</div></div>');
 }
}
async function enviar(f){
 const key=f.dataset.form,id=f.dataset.id,fd=new FormData(f),v=Object.fromEntries(fd);
 if(key==='mover'||key==='distribuir')return confirmarMover(f,key,id,v);
 if(key==='login'){
  if(ocupado)return;
  ocupado=true;const gen=geracao;
  try{
   const res=await request({op:'identificar',pessoaId:v.id});
   if(geracao!==gen)return;
   sessao=res.sessao;await ler();rota=mostraMapa()&&location.hash==='#setores'?'setores':'quadro';render();
  }finally{if(gen===geracao)ocupado=false}
  return;
 }
 if(key==='parear'){
  const [term,codigo]=v.codigo.trim().split('.');
  if(!term||!codigo)throw Error('Confira o código de autorização.');
  if(ocupado)return;
  ocupado=true;
  try{
   const res=await request({op:'parear',terminal:term,codigo});
   terminal={terminal:term,prova:res.prova};
   login();
   try{localStorage.setItem(local,JSON.stringify(terminal))}catch{aviso('Este navegador não guardou o vínculo. Fale com a gestão antes de fechar a página.')}
  }finally{ocupado=false}
  return;
 }
 for(const el of f.querySelectorAll('input[type=checkbox]'))if(!['setores','deps'].includes(el.name))v[el.name]=el.checked;
 for(const k of ['horas','qtd','duracao','demanda','estoque','dias'])if(k in v)v[k]=Number(v[k]);
 if(v.ate)v.ate=new Date(v.ate+':00-03:00').getTime();
 const deps=fd.getAll('deps'),setores=fd.getAll('setores');
 if(key==='adicionar'){
  if(!v.nome.trim()||!v.setorId)throw Error('Selecione o setor e a operação.');
  previa.push({...v,itemId:escolha,chave:'etapa-'+previa.length,dependencias:deps});return render();
 }
 if(key==='retrabalho'){fechar();return executar({tipo:key,id,qtd:v.qtd})}
 if(key==='material.mov')return executar({...v,tipo:v.mov,tarefaId:id});
 if(key==='os.dependencias'){
  if(!confirm('Substituir as etapas anteriores pelas selecionadas?'))return;
  return executar({tipo:key,osId,id,dependencias:deps,confirmarRevisao:true});
 }
 if(key==='recurso'&&ui.s.piloto){
  const m=by(ui.s.maquinas,v.ativo);if(!m.id)throw Error('Escolha a máquina.');
  if(v.disponivel&&!setores.length)throw Error('Vincule a máquina ao setor antes de liberar.');
  return executar({tipo:key,id:m.id,classe:'maquina',disponivel:v.disponivel,setores:setores.length?[postoMaquina(m)]:[]});
 }
 if(key==='recurso')return executar({...v,tipo:key,id:v.ativo,classe:by(ui.s.maquinas,v.ativo).id?'maquina':'veiculo',setores});
 if(key.startsWith('acesso.')){
  if(ui.s.piloto&&key==='acesso.habilitar'&&!v.maquinaId)throw Error('Selecione uma máquina.');
  const escopo=key==='acesso.aprovar'?setores.map(k=>by(ui.s.setores,k).nome).join(', ')||'Remover a alçada':
    key==='acesso.definir'?by(ui.s.setores,v.setorId).nome+' • '+(!v.consultar?'Revogar':(v.executar?'Executar':'Consulta')+(v.conferir?' e conferir':'')):
    (by(ui.s.maquinas,v.maquinaId).nome||'Campo')+' • '+(v.ativa?'Habilitar':'Revogar');
  if(!confirm('Confirmar a alteração para '+by(ui.s.pessoas,verId).nome+'?\n'+escopo+'\nA configuração anterior deste escopo será substituída.'))return;
  return executar({...v,tipo:key,setores,pessoaId:verId,campo:!ui.s.piloto&&!v.maquinaId});
 }
 return executar({...v,tipo:key,osId,id,setores});
}
// A prévia e o atalho no PCP geral usam exclusivamente o catálogo da tela.
// Não iniciam sessão de produção, nem carregam O.S., JPGs, pessoas ou permissões.
function abrirMapaEquipe(pai){
 if(!pai||pai.hidden||pai.classList.contains('hidden')||pai.querySelector('[data-equipe-mapa]'))return;
 const origem=document.activeElement;
 const caixa=document.createElement('dialog');
 caixa.setAttribute('data-equipe-mapa','');caixa.setAttribute('aria-label','Mapa de setores da equipe');
 caixa.className='fx fx-catalogo';
 caixa.innerHTML='<div class="fx-wrap"><div class="fx-row fx-between"><h1>Mapa da equipe</h1>'+btn('Voltar','fechar-mapa')+'</div><div data-corpo-mapa>'+setoresTela(true)+'</div></div>';
 pai.append(caixa);
 const corpo=caixa.querySelector('[data-corpo-mapa]');
 caixa.addEventListener('input',ev=>{
  ev.stopPropagation();
  if(ev.target.matches('[data-busca-setores]'))corpo.querySelector('[data-lista-setores]').innerHTML=mapaSetores(ev.target.value,true);
 });
 caixa.addEventListener('click',ev=>{
  ev.stopPropagation();
  const el=ev.target.closest('[data-fx]');if(!el)return;
  const {fx,key}=el.dataset;
  if(fx==='fechar-mapa')return caixa.close();
  if(fx!=='mapa-setor'&&fx!=='nav')return;
  corpo.innerHTML=fx==='nav'?setoresTela(true):detalheEquipe(key);
  caixa.scrollTop=0;corpo.querySelector('button,input')?.focus({preventScroll:true});
 });
 caixa.addEventListener('close',()=>{caixa.remove();origem?.focus()},{once:true});
 caixa.showModal();
}
function iniciar(){
 if(demo){abrirFluxo(false);return}
 if(dedicado){abrirFluxo(true);return}
 const gestao=document.getElementById('fx-gestao'),posto=document.getElementById('fx-posto');
 if(gestao){
  gestao.hidden=false;gestao.onclick=()=>{credencial=AUTH.cracha();abrirFluxo(false)};
  const app=document.getElementById('app');
  const contaComum=()=>typeof STATE!=='undefined'&&STATE.user&&!['admin','pcp'].includes(STATE.user.papel);
  if(app&&gestao.parentElement){
   const atalho=document.createElement('button');atalho.type='button';atalho.className=gestao.className;
   atalho.textContent='Setores';atalho.hidden=true;
   gestao.after(atalho);
   const exibir=()=>{atalho.hidden=!contaComum()||app.classList.contains('hidden');if(atalho.hidden)app.querySelector('[data-equipe-mapa]')?.close()};
   atalho.onclick=()=>{if(contaComum()&&AUTH.cracha())abrirMapaEquipe(app)};
   new MutationObserver(exibir).observe(app,{attributes:true,attributeFilter:['class']});exibir();
  }
  if(app&&['','#quadro','#setores'].includes(location.hash)){
   const destinoInicial=location.hash;
   const obs=new MutationObserver(iniciarSetores);
   function iniciarSetores(){
    if(app.classList.contains('hidden')||!AUTH.cracha())return;
    if(typeof STATE!=='undefined'&&STATE.user?.trocarSenha)return;
    obs.disconnect();if(location.hash===destinoInicial&&(!raiz||raiz.hidden)){if(contaComum()){if(destinoInicial==='#setores')abrirMapaEquipe(app)}else gestao.click()}
   }
   obs.observe(app,{attributes:true,attributeFilter:['class']});iniciarSetores();
  }
 }
 if(posto){posto.hidden=false;posto.onclick=()=>location.assign('./posto.html')}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
function expirar(){
 if(modo!=='posto'||!ui.ctx||ocupado||Date.now()-ultimo<=300000)return false;
 if(sessao)request({op:'sair'}).catch(()=>{});
 limpar();aviso('Sessão encerrada por inatividade. Entre com seu ID para continuar.');
 return true;
}
let consultando=false;
setInterval(async()=>{
 if(!raiz||raiz.hidden||!ui.ctx||consultando||ocupado)return;
 if(expirar())return;
 if(!demo&&modo!=='posto'&&credencial!==AUTH.cracha()){limpar();raiz.hidden=true;return}
 const gen=geracao;consultando=true;
 try{
  const r=await request({op:'ler'});
  if(gen!==geracao||ocupado||!ui.s)return;
  if(r.ctx.id!==uid){limpar();return}
  const mudou=r.s.versao>ui.s.versao;
  const revogou=ui.ctx.aprova!==r.ctx.aprova||JSON.stringify(ui.ctx.escopo)!==JSON.stringify(r.ctx.escopo)||ui.s.tarefas.some(t=>!r.s.tarefas.some(x=>x.id===t.id))||ui.s.pranchas.some(p=>!r.s.pranchas.some(x=>x.id===p.id&&x.versao===p.versao));
  if(!revogou&&(arrastando||raiz.querySelector('dialog').open)){if(mudou)avisarRevisao();return}
  if(revogou||modo==='posto'||(!previa.length&&['quadro','carteira','metricas','setores'].includes(rota))){
   if(!mudou&&!revogou&&(!['quadro','metricas','tarefa'].includes(rota)||raiz.querySelector('dialog').open))return;
   if(revogou)fechar();
   if(r.s.versao>=ui.s.versao){
    const x=raiz.querySelector('.fx-trilhos')?.scrollLeft,y=raiz.scrollTop;
    aceitarVista(r);render();const tr=raiz.querySelector('.fx-trilhos');if(tr&&x)tr.scrollLeft=x;raiz.scrollTop=y;
   }
  }else if(mudou)avisarRevisao();
 }catch(e){if(gen!==geracao)return;if(e.status===403||e.status===401){limpar();if(modo!=='posto')raiz.hidden=true}else aviso('Sem atualização. Aguarde a conexão para confirmar.')}
 finally{consultando=false}
},30000);
function aceitarVista(r){aceitar(r);if(rota==='tarefa'&&!by(ui.s.tarefas,tid).id)rota='quadro'}
})();

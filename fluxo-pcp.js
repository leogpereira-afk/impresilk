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
const motivosRetrabalho220=["Medida","Impressão","Corte","Criação","Material","Montagem","Instalação","Qualidade","Alteração do cliente","Dano","Outro"];
function recuperarEnvio(){
 const chave=chaveEnvio();if(!chave)return;
 let cmd=pendentes.get(chave);
 try{cmd=cmd||JSON.parse(sessionStorage.getItem(chave)||'null')}catch{}
 if(cmd&&['finalizar','retrabalho'].includes(cmd.tipo)&&typeof cmd.id==='string'&&typeof cmd.evento==='string'&&Number.isSafeInteger(cmd.versaoFluxo)){
  const {tipo,id,evento,versaoFluxo,qtd,motivo,osId}=cmd;
  const extra=tipo==='retrabalho'?{qtd,...(motivosRetrabalho220.includes(motivo)?{motivo}:{})}:
   (typeof osId==='string'&&osId.length>0&&osId.length<=160?{osId}:{});
  fila=[{tipo,id,evento,versaoFluxo,...extra}];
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
function acessoDesign215(id){
 const area=document.createElement('section'),{s,ctx}=ui,o=by(s.os,id);
 if(!ctx.gestao||ctx.posto||!s.piloto||!o.id||!Array.isArray(s.design215))return area;
 const lista=s.design215.filter(a=>a.osId===id),disponiveis=(s.pessoas||[]).filter(p=>p.ativo&&p.id!==ctx.id&&
  !lista.some(a=>a.pessoaId===p.id)&&!(s.aprovadores||[]).some(a=>p.id===a.pessoaId&&(!a.ate||a.ate>ctx.agora)))
  .sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
 area.className='t215-design';
 area.innerHTML='<details><summary>Design desta O.S. · '+lista.length+' com acesso</summary>'+
  '<p>Use uma conta pessoal do PCP vinculada ao RH, sem perfil de aprovação. O Design envia e revisa os JPGs desta ordem. A autorização não cria uma conta.</p>'+
  lista.map(a=>'<div class="fx-row fx-between"><b>'+h(by(s.pessoas,a.pessoaId).nome||'Pessoa inativa')+'</b>'+btn('Revogar','design215',a.pessoaId,'fx-soft')+'</div>').join('')+
  (o.bloqueada||o.encerrada||o.cancelada||o.finalizadaEm?'<p>Ordem indisponível para novos acessos.</p>':
   '<div class="fx-row"><label>Pessoa do RH <select data-pessoa215><option value="">Selecione</option>'+disponiveis.map(p=>'<option value="'+h(p.id)+'">'+h(p.nome)+'</option>').join('')+'</select></label>'+
    btn('Autorizar nesta O.S.','design215','','fx-primary')+'</div>')+
   '<p>Entrada do Design · <a href="./#design" target="_blank" rel="noopener">Abrir JPGs do Design</a></p></details>';
 return area;
}
async function mudarDesign215(id,el){
 const {s,ctx}=ui,o=by(s.os,osId),ativo=!id;
 if(!o.id||!ctx.gestao||ctx.posto)return;
 const pessoaId=id||el.closest('.t215-design').querySelector('[data-pessoa215]').value;
 if(!pessoaId)return aviso('Escolha uma pessoa do RH.');
 const pessoa=by(s.pessoas,pessoaId);
 if(ativo&&s.pessoas.filter(p=>p.nome===pessoa.nome&&p.ativo).length!==1)return aviso('Há nomes repetidos. Confira a identificação no RH antes de autorizar.');
 if(confirm((ativo?'Autorizar o envio de JPGs por ':'Revogar o acesso de ')+(pessoa.nome||'esta pessoa')+' na O.S. '+o.numero+'?'))
  await executar({tipo:'acesso.design215',osId:o.id,pessoaId,ativo});
}
const ui={s:null,ctx:null,acessoDesign215,executar,abrir,aviso,imagem,atualizar:async()=>{await ler();return ui},verificar:async(id,t,r)=>{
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
 if(ui.s?.revisao209!==x.s?.revisao209)caminho=null;
 ui.ctx=x.ctx;ui.s=x.s;uid=x.ctx.id;
 if(entrada)recuperarEnvio();
 if(!by(x.s.os,osId).id)osId=(x.s.os.find(o=>!o.encerrada&&x.s.tarefas.some(t=>t.osId===o.id&&!['cancelada','concluida'].includes(t.estado)))||x.s.os.find(o=>!o.encerrada)||x.s.os[0])?.id||'';
 if(x.pareamento){const dlg=raiz.querySelector('dialog');dlg.innerHTML='<h2>Vincular posto</h2><p>Use este código uma vez em um aparelho dedicado, sem sessão de gestão.</p><textarea readonly>'+h(x.pareamento)+'</textarea>'+btn('Fechar','fechar-dialogo');dlg.showModal()}
}
function validarSessao220(stamp,autor){
 if(stamp!==geracao)throw Error('Usuário alterado.');
 if(autor!==undefined&&(!autor||!ativa220()||principal220()!==autor)){
  limpar();raiz.hidden=true;throw Error('Sessão alterada.');
 }
}
async function ler(){
 const stamp=geracao;
 const autor=!demo&&modo==='gestao'?principal220():undefined;
 const r=await request({op:'ler'});
 validarSessao220(stamp,autor);
 if(ui.s&&r.s.versao<ui.s.versao)return;
 rede220(false);aceitar(r);
}
async function executar(c){
 if(ocupado)throw Error('Aguarde a confirmação anterior.');
 if(ui.s?.piloto&&(/^(visita|material)\./.test(c.tipo)||c.tipo==='os.fechar'))throw Error('Operação fora do piloto.');
 if(!ui.ctx)throw Error('Entre novamente.');
 if(fila.length&&c!==fila[0])throw Error('Há um envio pendente. Resolva antes de continuar.');
 ocupado=true;const stamp=geracao;
 const autor=!demo&&modo==='gestao'?principal220():undefined;
 const cmd=c.evento?c:{...c,evento:crypto.randomUUID(),versaoFluxo:ui.s.versao};
 try{
  const x=await request({op:'executar',cmd});
  validarSessao220(stamp,autor);
  if(c===fila[0]){fila.shift();guardarEnvio(null)}
  aceitar(x);
  if(ui.ctx.posto&&!by(ui.s.tarefas,tid).id)rota='quadro';
  if(c.tipo==='os.abrir'){geral219=false;osId=ui.s.os.find(x=>x.origemId===c.pedidoId)?.id;rota='roteiro'}
  if(!c.tipo.startsWith('jpg.')&&!c.tipo.startsWith('visita.'))render();
  aviso(demo?'Confirmado nesta simulação.':/^(kit|saida|compra|recurso208|controle214)\./.test(c.tipo)?'Plano salvo. Nenhuma baixa operacional.':'Alteração confirmada.');return x;
 }catch(e){
  if(stamp===geracao&&ui.ctx?.posto&&['finalizar','retrabalho'].includes(c.tipo)&&(e.name==='TypeError'||e.name==='TimeoutError'||!navigator.onLine)&&!fila.length){
   fila.push(cmd);guardarEnvio(cmd);render();throw Error('Aguardando envio. Mantenha este posto aberto até a confirmação.');
  }
  if(stamp===geracao&&e.status===409){atraso=true;avisarRevisao()}
  throw e;
 }finally{if(stamp===geracao){ocupado=false;drenar220()}}
}
function avisarRevisao(){const a=raiz.querySelector('.fx-sync');if(a)a.hidden=false}
let voltaCartao220=null,voltaLista220=null;
function posicaoTela220(id=''){
 if(!raiz||!conteudo)return null;
 const tr=conteudo.querySelector('.fx-trilhos');
 return {rota,osId,setor:filaSetor,id,x:tr?.scrollLeft||0,y:raiz.scrollTop,colunas:tr?[...tr.children].map(c=>c.scrollTop):[]};
}
function reposicionar220(pos){
 if(!pos||pos.rota!==rota||pos.setor!==filaSetor||!raiz)return;
 const tr=conteudo.querySelector('.fx-trilhos');
 if(tr){
  tr.scrollLeft=pos.x;
  [...tr.children].forEach((c,i)=>{if(pos.colunas[i])c.scrollTop=pos.colunas[i]});
  const cartao=pos.id&&[...tr.querySelectorAll('[data-cartao]')].find(k=>k.dataset.cartao===pos.id&&!k.hidden);
  cartao?.querySelector?.('.fx-card')?.focus?.({preventScroll:true});
 }
 raiz.scrollTop=pos.y;
}
function coletarFiltros220(){
 if(!['nova','carteira'].includes(rota))return null;
 const valor=k=>conteudo.querySelector(k)?.value||'';
 return {rota,busca:valor('[data-busca210],[data-filtrar-mubi]'),ordem:valor('[data-ordenar211]'),
  recorte:valor('[data-est210]'),pagina:Number(conteudo.querySelector('[data-carteira210]')?.dataset.pagina)||0};
}
function reporFiltros220(d){
 if(!d||d.rota!==rota||rota!=='nova')return;
 const busca=conteudo.querySelector('[data-filtrar-mubi]'),ordem=conteudo.querySelector('[data-ordenar211]');
 if(busca){busca.value=d.busca;if(ordem&&d.ordem)ordem.value=d.ordem;busca.dispatchEvent(new Event('input',{bubbles:true}))}
}
function retornar220(){
 const destino=['quadro','carteira','roteiro','metricas','materiais','setores','central','recursos'].includes(ramo)?ramo:'quadro';
 const pos=rota==='tarefa'?voltaCartao220:null;
 voltaCartao220=null;
 if(pos?.rota===destino)voltaLista220=pos.lista;
 abrir(destino,pos?.rota===destino&&by(ui.s.os,pos.osId).id?pos.osId:osId);
 reposicionar220(pos);
}
function abrir(vista,id=osId,tarefa=''){
 if(osId!==id){marcado='';caminho=null}
 rota=vista;osId=id;tid=tarefa;visitaId=vista==='visitas'?tarefa:'';previa=[];escolha='';verId='';
 render();raiz.scrollTop=0;
}
function limpar(){
 maisUma220=false;retomarTela220=null;voltaCartao220=null;voltaLista220=null;fechouRede220=false;
 if(temporizador220)clearTimeout(temporizador220);
 fimRapido220();
 limparMini219();vistos220.clear();lotes220=[];pref219={};geral219=false;tv219=false;busca219='';chip219='';
 cfg209=null;recorte211='';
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
const setoresDoQuadroOriginais=s=>[...(s.destinosQuadro||s.setores),...(s.catalogoCaminhos?.filas||[])].map(k=>s.piloto&&['router','uv'].includes(k.id)?{...k,nome:k.id==='router'?'Corte':'Brindes'}:k);
// A área de exibição não confere permissão para operar nem altera a tarefa original.
function areas210(s){
 const raw=setoresDoQuadro(s);
 if(!s.oficina210)return raw;
 const vistos=new Set(s.oficina210.map(k=>k.id));
 const historicas=raw.filter(k=>!vistos.has(k.id)&&s.tarefas.some(t=>(t.area210||t.setorId)===k.id));
 return s.oficina210.map(k=>({...k,planejamento:!by(s.destinosQuadro,k.id).id||by(raw,k.id).planejamento||!by(raw,k.id).id})).concat(historicas);
}
function gaveta210(s,k){
 if(!s.oficina210)return '';
 const destino={suprimentos:'compras',instalacao:'saidas',conferencia:'saidas',pcp:'central',projetos:'pranchas'}[k.id];
 if(destino)return btn({compras:'Ver materiais',saidas:'Ver equipes',central:'Planejamento',pranchas:'Ver JPGs'}[destino],'nav',destino,'fx-link');
 if(!['impressao','router','uv'].includes(k.id))return '';
 const ms=maquinasDoSetor(s,k.id);
 return '<div class="v210-strip">'+btn('Ver '+ms.length+' máquinas','setor',k.id,'fx-link')+'</div>';
}
const alvo210=t=>t.area210||t.setorId;
const prioridadeFila210=m=>{
 const n=normalizar(m.nomeOrigem||m.nome);
 const indice=['ampla','roland','myprinter','baysoon bn-1602','novajet','ninacut','novacut akcn'].findIndex(k=>n.startsWith(k));
 return indice<0?(m.uso==='recorte'?12:10):indice;
};
const aceita210=(passo,m)=>passo!=='cartela'||m.grupo210==='nina';
function resumo210(s,t,comDestinos=true){
 if(!s.oficina210)return '';
 const o=by(s.os,t.osId),i=by(o.itens,t.itemId),fim=t.prazo||o.prazo,em=new Date(ui.ctx.agora-10800000).toISOString().slice(0,10);
 const fonte=(i.contexto?.medidas||'').trim(),atraso=fim&&fim<em&&!['concluida','cancelada'].includes(t.estado);
 const proxima=comDestinos?s.tarefas.filter(k=>k.osId===o.id&&k.itemId===t.itemId&&k.estado!=='cancelada'&&k.dependencias?.includes(t.id)):[];
 const destino=proxima.map(p=>nomeFila(by(filas209(s),maquinaFila(p)))||p.nome).filter(Boolean);
 const texto=[fonte, fim&&'Prazo '+dataCurta(fim)].filter(Boolean).join(' · ');
 return (texto?'<small class="v210-detail'+(atraso?' v210-late':'')+'">'+h(texto)+'</small>':'')+
 (destino.length?'<small class="v210-next">→ '+h(destino.join(' + '))+'</small>':'')+
 (t.retrabalho?.motivo?tag(t.retrabalho.motivo,'gold'):'');
}
const kits210=[
 ['so-print','Imprimir',['impressao']],
 ['plot','Imprimir + recortar',['impressao','recorte']],
 ['cartela','Cartela na Nina Cut',['impressao','cartela']],
 ['duplo','Plotter + Nina Cut',['impressao','meio-corte','cartela']],
 ['lamina','Laminar e recortar',['impressao','laminacao','contorno']],
 ['sem-print','Só recortar',['recorte']],
 ['lona','Lona com ilhós',['impressao','ilhos']],
 ['portas','Porta com ferragens',['acm','portas','ferragens','ajuste-portas']],
 ['outros','Outras montagens',['outros-conjuntos']]
];
function selecao210(s){
 if(!s.oficina210||caminho.paralelo)return '';
 const portas=caminho.passos.includes('portas');
 const opcoes=kits210.filter(x=>x[2].every(k=>by(s.catalogoCaminhos.operacoes,k).id));
 const atalhos=opcoes.map(([id,nome,seq])=>btn(nome,'preset210',id,seq.join()===caminho.passos.join()?'fx-selected':'fx-soft')).join('');
 return '<section class="v210-shortcuts"><strong>Escolher uma sequência</strong><div class="fx-row">'+atalhos+
 '</div><small>'+(portas?'Confira as ferragens, ajustes e a saída prevista para a porta.':'Escolha ou personalize abaixo. As máquinas indicadas organizam a fila e exigem liberação para operar.')+'</small></section>';
}
function aplicarKit210(id){
 const s=ui.s,m=kits210.find(x=>x[0]===id);
 if(!m||!s.oficina210||!caminho||caminho.paralelo||ocupado||atraso||!['roteiro','prever-caminho'].includes(rota))return;
 // Uma porta de ACM pode vir da serralheria ou do corte. O atalho só completa o trecho da montagem.
 if(id==='portas'&&caminho.passos.includes('portas')){
  const pos=caminho.passos.indexOf('portas');
  const detalhes=caminho.passos.map((_,i)=>caminho.detalhes?.[i]||null);
  let i=pos+1;
  for(const etapa of ['ferragens','ajuste-portas']){
   if(caminho.passos.includes(etapa)){i=caminho.passos.indexOf(etapa)+1;continue}
   caminho.passos.splice(i,0,etapa);detalhes.splice(i++,0,null);
  }
  caminho.detalhes=detalhes;
  return render();
 }
 if((caminho.passos.length||caminho.tipoLetra)&&!confirm('Substituir a sequência e as máquinas do rascunho deste item? A ficha e a saída serão mantidas.'))return;
 caminho.passos=[...m[2]];delete caminho.tipoLetra;
 caminho.detalhes=m[2].map(passo=>{
  const grupo=passo==='cartela'?'nina':id==='duplo'&&passo==='meio-corte'?'plotter':'';
  if(!grupo)return null;
  const aptas=maquinasDoSetor(s,'impressao').filter(x=>x.grupo210===grupo&&!x.indisponivel&&x.uso==='recorte');
  return aptas.length===1?{passo,maquina:aptas[0].id}:null;
 });
 render();
}
function adicionarOperacoes210(ops,s){
 const grupos=new Map();
 for(const p of ops){
  const grupo=p.id==='soldagem'?'corpo':p.id==='montar-letras'?'montagem-letras':p.setorId;
  const k=by(s.oficina210,grupo).id?by(s.oficina210,grupo):s.oficina210.find(x=>x.filas.includes(grupo));
  const nome=k?.nome||'Outras operações';
  if(!grupos.has(nome))grupos.set(nome,[]);
  grupos.get(nome).push(btn('+ '+p.nome,'passo-add',p.id,'fx-link'));
 }
 return [...grupos].map(([nome,lista])=>'<div class="v210-ops"><b>'+h(nome)+'</b>'+lista.join('')+'</div>').join('');
}

function setoresDoQuadro(s){
 const orig= setoresDoQuadroOriginais(s);
 if(!s.ordem209)return orig;
 const ativas=s.ordem209.map(x=>({...by(orig,x.id),...x,...(!by(orig,x.id).id?{planejamento:true}:{})}));
 return ativas.concat(orig.filter(x=>!by(ativas,x.id).id&&s.tarefas.some(t=>t.setorId===x.id)));
}
const filas209=s=>s.filas209||s.maquinas;
const postoMaquina=m=>m.prevista&&m.setorPrevisto?m.setorPrevisto:m.uso==='corte'?'router':m.uso==='brindes'?'uv':'impressao';
// Apelidos de exibição. O vínculo e as movimentações continuam pelo ID do ativo.
const rotulosFila=new Map([
 ['novajet gtw2513','NovaJet · UV plana'],
 ['baysoon bn-1602li uv','UV rolo'],
 ['ninacut','Nina Cut'],
 ['novacut akcn-59 ccd-cs','Plotter de Recorte'],
 ['novacut magic ccd 1325 mf 300 w','NovaCut Magic · Laser CO₂'],
 ['baysoon bn-300 uv dtf','Impressora DTF UV'],
 ['metalique laser fiber','Metalique Fibra']
]);
const rotuloFila=m=>rotulosFila.get(String(m.nome||'').trim().toLowerCase().replace(/\s+/g,' '))||'';
const nomeFila=m=>rotuloFila(m)||m.nome;
const identificarMaquina=m=>rotuloFila(m)?nomeFila(m)+' · '+m.nome:m.nome;
const comRotulo=m=>({...m,nome:identificarMaquina(m)});
function filaCompativel(t,m){
 if(!m.id)return true;
 if(m.indisponivel||!aceita210(t.operacao209,m))return false;
 if(t.largura&&m.largura&&t.largura>m.largura)return false;
 if(!ui.s.piloto)return true;
 if(postoMaquina(m)!==t.setorId)return false;
 if(t.setorId.startsWith('cfg-'))return m.prevista&&t.usoRecurso===m.uso;
 if(['corte','brindes'].includes(m.uso))return true;
 const recorte=t.usoRecurso==='recorte'||t.usoImpressao==='recorte'||t.movimentos?.[0]?.origem==='acabamento';
 return m.uso===(recorte?'recorte':'impressao');
}
const localDoCartao=(s,id)=>by(s.quadro211,id).titulo||by(s.oficina210,id).nome||by(setoresDoQuadro(s),id).nome||'Setor';
function movel(t){
 const {s,ctx}=ui,o=by(s.os,t.osId);
 return !!(s.destinosQuadro&&o.id&&!o.encerrada&&!o.bloqueada&&!ctx.posto&&(ctx.pcp||ctx.gestao)&&
  !t.saida&&!by(s.catalogoCaminhos?.filas,t.setorId).id&&!t.visitaId&&!t.equipeId&&t.grupo!=='Instalação'&&!t.retrabalho&&!t.revisar&&!t.pendente&&!t.corrigido&&!t.refazer&&['fila','espera','prevista'].includes(t.estado));
}
function maquinasDoSetor(s,id){
 if(!id)return [];
 return filas209(s).filter(m=>s.piloto?postoMaquina(m)===id:m.setores.includes(id)).sort((a,b)=>id==='impressao'&&s.oficina210?prioridadeFila210(a)-prioridadeFila210(b):0)
  .map(m=>({...m,disponivel:m.disponivel&&m.setores.includes(id)}));
}
function operadores(t,m){
 const {s,ctx}=ui;
 return s.pessoas.filter(p=>p.ativo&&s.qualificacoes.some(q=>q.recurso===m.id&&q.pessoaId===p.id&&(!q.ate||q.ate>ctx.agora))&&
  (s.operadoresQuadro||s.acessos||[]).some(a=>a.pessoaId===p.id&&a.setorId===t.setorId&&a.executar&&(!a.ate||a.ate>ctx.agora)&&(!a.maquinaId||a.maquinaId===m.id)&&(!a.tarefaId||a.tarefaId===t.id)&&!a.equipeId));
}
function botaoMaquina(t){
 return btn(t.maquinaPlanejadaId?'Rever máquina':t.maquinaId?'Trocar máquina':'Escolher máquina','fila-maquina',t.id,'fx-soft');
}
function podeAlocar(t,m){
 return !!(m.id&&!m.confirmar&&!m.indisponivel&&m.disponivel&&m.setores.includes(t.setorId)&&
  !['corte','brindes'].includes(m.uso)&&operadores(t,m).length);
}
function dadosMaquina(t,destino){
 if(destino==='')return '<p>O cartão volta para A distribuir e fica sem operador.</p>';
 const m=by(maquinasDoSetor(ui.s,t.setorId),destino);
 if(ui.s.planoMaquinas&&m.id&&filaCompativel(t,m)&&!podeAlocar(t,m)){
  const motivo=m.confirmar?'Dados técnicos a confirmar.':['corte','brindes'].includes(m.uso)?'Setor em programação.':!m.disponivel?'Máquina sem liberação.':'Sem operador habilitado.';
  return '<p class="fx-note">'+motivo+' O cartão ficará na fila planejada. A execução continua bloqueada.</p>'+
   '<input type="hidden" name="planejar" value="sim">'+
   (t.maquinaId||t.pessoaId?chk('desalocar','Retirar a máquina e o operador atuais para replanejar.'):'')+
   (m.uso==='recorte'&&t.usoRecurso!=='recorte'?chk('recorte','Confirmo o recorte e a revisão do JPG.'):'')+
   chk('compatibilidade','Conferi o destino planejado.');
 }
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
 if(!t.id||!movel(t)||!(['quadro','carteira'].includes(rota)||alocar&&rota==='tarefa'&&tid===t.id&&ramo!=='setores')||ocupado||atraso)return aviso('Atualize o quadro para conferir este cartão.');
 const {s}=ui,o=by(s.os,t.osId);
 if(rota!=='tarefa'&&(rota==='quadro'&&!geralAtivo219()&&osId!==t.osId||filaSetor&&!pertence214(s,t,filaSetor)||filtro&&t.estado!==filtro))return aviso('Escolha um cartão visível.');
 if(alocar&&t.conferencia)return;
 const op=alocar?'distribuir':'mover';
 const lista=alocar?[{id:'',nome:'A distribuir'},...maquinasDoSetor(s,t.setorId).filter(m=>(m.disponivel||s.planoMaquinas)&&filaCompativel(t,m))].filter(m=>m.id!==maquinaFila(t)||s.planoMaquinas&&m.id&&!t.pessoaId&&podeAlocar(t,m)).map(m=>m.id&&maquinaFila(t)===m.id?{...m,nome:'Confirmar operador · '+nomeFila(m)}:comRotulo(m)):areas210(s).filter(g=>!g.planejamento&&g.id!==t.setorId&&g.id!==alvo210(t));
 if(alocar&&!lista.length)return aviso('Nenhuma máquina compatível liberada. Confira Configurações.');
 if(destino!=='-'&&destino&&!by(lista,destino).id)return aviso('Este destino não está disponível.');
 const de=alocar?by(filas209(s),maquinaFila(t)).nome||'A distribuir':localDoCartao(s,t.setorId);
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
 if(v.planejar&&(t.maquinaId||t.pessoaId)&&!v.desalocar){alerta.textContent='Confirme a retirada da alocação anterior.';return}
 if(f.elements.recorte&&!v.recorte){alerta.textContent='Confirme a operação de recorte.';return}
 if(tipo==='distribuir'&&v.destino&&((f.elements.pessoaId&&!v.pessoaId)||!v.compatibilidade)){alerta.textContent='Selecione o operador e confirme a compatibilidade da máquina.';return}
 botao.disabled=true;
 const filtroAntes=filtro,setorAntes=filaSetor;
 filtro='';if(tipo==='mover')filaSetor='';
 try{
  await executar({tipo,id,osId:t.osId,origem:t.setorId,destino:v.destino,anterior:maquinaFila(t),...(v.planejar?{planejar:true,desalocar:!!v.desalocar}:{}),pessoaId:v.pessoaId||'',compatibilidade:!!v.compatibilidade,recorte:!!v.recorte});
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
 if(col.hasAttribute('data-maquina'))return !t.conferencia&&filaCompativel(t,by(filas209(ui.s),col.dataset.maquina))&&col.dataset.maquina!==maquinaFila(t)?col:null;
 return col.dataset.destino!==t.setorId?col:null;
}

function candidatas(s){
 return (s.pedidos||[]).filter(p=>!p.bloqueada&&(s.produtos209?p.itens?.length>0:p.itens?.length===1)&&!s.os.some(o=>o.origemId===p.origemId));
}
// Os títulos do quadro são apenas visuais. A produção sempre segue os IDs reais.
function podeColunas211(s,ctx){
 return !!(s?.piloto&&s.oficina210?.length&&ctx?.pcp===true&&!ctx.posto);
}
function colunas211(s,lista){
 if(!s.oficina210||!Array.isArray(s.quadro211))return lista;
 const preferencias=new Map(s.quadro211.map((x,i)=>[x.id,{...x,ordem:i}]));
 const pos=x=>preferencias.get(x.id)?.ordem??Number.MAX_SAFE_INTEGER;
 const ocupadas=new Set(s.tarefas.filter(t=>t.estado!=='cancelada'&&(!by(s.os,t.osId).encerrada||t.osId===osId)).map(alvo210));
 return lista.map(x=>{
  const p=preferencias.get(x.id);
  if(!p)return x;
  return {...x,original211:x.nome,nome:p.titulo||x.nome,oculta211:p.oculta&&!ocupadas.has(x.id)};
 }).sort((a,b)=>pos(a)-pos(b));
}
function trilhos211(s){
 return colunas211(s,areas210(s)).filter(k=>!k.oculta211||k.id===filaSetor);
}
function configurarColunas211(){
 const {s,ctx}=ui;
 if(!podeColunas211(s,ctx)||!['quadro','carteira'].includes(rota))return;
 const d=raiz.querySelector('dialog'),versao=s.versao;
 const linha=(k,i)=>{
  const original=k.original211||k.nome;
  const p=by(s.quadro211,k.id);
  return '<li data-id="'+h(k.id)+'" data-fora="'+!!p.oculta+'"><span data-num draggable="true" title="Arraste para mover">'+h(i+1)+'</span>'+
   '<label><small>'+h(original)+'</small><input type="text" maxlength="64" value="'+h(p.titulo||original)+'" aria-label="Nome no quadro de '+h(original)+'"></label>'+
   '<div><button class="fx-btn" type="button" data-col="antes" aria-label="Mover '+h(original)+' para a esquerda">←</button>'+
   '<button class="fx-btn" type="button" data-col="depois" aria-label="Mover '+h(original)+' para a direita">→</button>'+
   '<button class="fx-btn" type="button" data-col="tirar"></button></div></li>';
 };
 d.innerHTML='<section class="q211-editor"><header><small>PCP · APRESENTAÇÃO</small><h2 id="q211-titulo">Configurar quadro</h2>'+
  '<p>A ordem e os nomes valem para o PCP e a Gestão. Remover esconde a coluna só quando estiver vazia. Os setores e os serviços ficam preservados.</p></header>'+
  '<ol aria-label="Colunas do quadro">'+colunas211(s,s.oficina210).map(linha).join('')+'</ol>'+
  '<p role="alert" hidden></p><footer><button type="button" class="fx-btn fx-link" data-col="padrao">Restaurar padrão</button>'+
  btn('Cancelar','fechar-dialogo')+'<button class="fx-btn fx-primary" data-col="salvar" type="button">Salvar quadro</button></footer></section>';
 const editor=d.firstElementChild,lista=editor.querySelector('ol'),erro=editor.querySelector('[role=alert]');
 const atualizar=()=>{
  [...lista.children].forEach((li,i)=>{
   const fora=li.dataset.fora==='true';
   li.querySelector('[data-num]').textContent=i+1;
   li.querySelector('input').disabled=fora;
   const [antes,depois,tirar]=li.querySelectorAll('button');
   antes.disabled=i===0;depois.disabled=i===lista.children.length-1;
   tirar.textContent=fora?'Repor':'Remover';
   tirar.setAttribute('aria-label',tirar.textContent+' '+li.querySelector('small').textContent+' do quadro');
  });
 };
 let movendo=null;
 lista.ondragstart=e=>{
  const alca=e.target.closest('[data-num]');
  if(!alca||ocupado)return;
  movendo=alca.closest('li');
  e.dataTransfer.setData('text/plain',movendo.dataset.id);e.dataTransfer.effectAllowed='move';
 };
 lista.ondragover=e=>{if(movendo&&e.target.closest('li'))e.preventDefault()};
 lista.ondrop=e=>{
  const de=movendo,para=e.target.closest('li');movendo=null;
  if(!de||!para||de===para||ocupado)return;
  e.preventDefault();
  const linhas=Array.from(lista.children);
  lista.insertBefore(de,linhas.indexOf(de)<linhas.indexOf(para)?para.nextElementSibling:para);
  atualizar();
 };
 lista.ondragend=()=>{movendo=null};
 atualizar();
 editor.onclick=async e=>{
  const b=e.target.closest('button[data-col]');
  if(!b||ocupado)return;
  const acao=b.dataset.col,li=b.closest('li');
  erro.hidden=true;
  if(li){
   if(acao==='antes'&&li.previousElementSibling)lista.insertBefore(li,li.previousElementSibling);
   if(acao==='depois'&&li.nextElementSibling)lista.insertBefore(li.nextElementSibling,li);
   if(acao==='tirar')li.dataset.fora=li.dataset.fora==='true'?'false':'true';
   atualizar();
   (b.disabled?li.querySelector('[data-col=tirar]'):b).focus({preventScroll:true});
   li.scrollIntoView({block:'nearest'});return;
  }
  const reset=acao==='padrao';
  if(reset&&!confirm('Restaurar a ordem e os nomes do cadastro para todos e exibir todas as colunas?'))return;
  const colunas=reset?null:[...lista.children].map(l=>{
   const titulo=l.querySelector('input').value.trim();
   return {id:l.dataset.id,titulo:titulo===l.querySelector('small').textContent?'':titulo,oculta:l.dataset.fora==='true'};
  });
  try{
   if(!podeColunas211(ui.s,ui.ctx)||versao!==ui.s.versao||atraso)throw Error('O quadro mudou. Feche e atualize antes de editar novamente.');
   if(!reset&&colunas.every(k=>k.oculta))throw Error('Mantenha ao menos uma coluna no quadro.');
   for(const campo of editor.querySelectorAll('button,input'))campo.disabled=true;
   await executar({tipo:'quadro.apresentacao',colunas});
   if(editor.isConnected){
    fechar();
    conteudo.querySelector('[data-fx="colunas211"]')?.focus({preventScroll:true});
    aviso(reset?'Quadro restaurado.':'Quadro salvo. Colunas com cartões continuam visíveis.');
   }
  }catch(err){
   erro.textContent=err.message;erro.hidden=false;
   for(const campo of editor.querySelectorAll('button,input'))campo.disabled=false;
   atualizar();
  }
 };
 d.setAttribute('aria-labelledby','q211-titulo');
 d.addEventListener('close',()=>{if(!d.open)d.removeAttribute('aria-labelledby');editor.remove()},{once:true});
 d.showModal();
}
// Cada coluna é uma lista de referências. A origem de todo movimento continua sendo t.setorId.
let emEtapas214='';
const familia214=id=>id==='familia-letras'||id==='familia-placas';
const comSetores214=s=>s.piloto&&!!s.oficina210&&Array.isArray(s.setores214)&&!ui.ctx?.posto&&(ui.ctx?.gestao||ui.ctx?.pcp);
const conta214=(n,singular,plural)=>n+' '+(n===1?singular:plural);
const servicos214=ts=>new Set(ts.map(t=>JSON.stringify([t.osId,t.itemId??t.id]))).size;
const concluiu214=t=>t.estado==='concluida'&&!t.revisar;
const status214=t=>t.revisar&&t.estado!=='cancelada'?'revisao':t.estado;
const emRevisao214=t=>t.revisar||t.retrabalho||t.estado==='retrabalho';
const pendente214=t=>t.estado==='espera';
const ordem214=(a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(b.tempo?.setor||0)-(a.tempo?.setor||0);
function opcaoSetores214(s){
 const ord=trilhos211(s);
 if(!comSetores214(s))return ord;
 return [...ord,...s.setores214.filter(g=>!by(ord,g.id).id&&(familia214(g.id)||g.id===filaSetor||!by(s.oficina210,g.id).id))];
}
function pertence214(s,t,id){
 if(!familia214(id))return alvo210(t)===id;
 return comSetores214(s)&&!!by(s.setores214,id).etapas?.some(e=>e.ids.includes(t.id));
}
function blocos214(s,ts){
 const indice=new Map(ts.filter(t=>t.estado!=='cancelada').map(t=>[t.id,t]));
 const carteiras=new Map((s.setores214||[]).map(k=>[k.id,k]));
 const locais=new Map();
 for(const t of indice.values()){
  const k=alvo210(t);
  if(!locais.has(k))locais.set(k,[]);
  locais.get(k).push(t);
 }
 return opcaoSetores214(s).map(g=>{
  const usados=new Set(),itens=[],etapas=[];
  const familia=familia214(g.id);
  for(const e of carteiras.get(g.id)?.etapas||[]){
   const tarefas=[];
   for(const id of e.ids){
    const t=indice.get(id);
    if(!t||usados.has(id)||(!familia&&alvo210(t)!==g.id))continue;
    usados.add(id);itens.push(t);tarefas.push(t);
   }
   etapas.push({id:e.id,nome:e.nome,tarefas:tarefas.sort(ordem214)});
  }
  // Uma etapa legada ou reprogramada nunca some ao trocar de versão.
  const extras=(locais.get(g.id)||[]).filter(t=>!usados.has(t.id));
  if(extras.length||!etapas.length){
   itens.push(...extras);
   etapas.push({id:'outras214',nome:etapas.length?'Outras etapas':'Fila do setor',tarefas:extras.sort(ordem214)});
  }
  return {id:g.id,nome:g.nome,familia,itens,etapas};
 });
}
function miniSetor214(g){
 const ativos=g.itens.filter(t=>!concluiu214(t));
 const total=g.itens.length,feito=total-ativos.length;
 const foco=ativos.find(emRevisao214)||ativos.find(pendente214)||ativos.find(t=>t.estado==='fila')||ativos[0];
 const local=foco&&g.etapas.find(e=>e.tarefas.includes(foco));
 const resumo=!total?'Sem cartões':!foco?'Concluído':(emRevisao214(foco)?'Revisar · ':pendente214(foco)?'Espera · ':foco.estado==='prevista'?'Prevista · ':'')+local.nome;
 const estado=!total?'vazia':!foco?'pronta':emRevisao214(foco)?'revisar':pendente214(foco)?'espera':'aberta';
 const ns=servicos214(g.itens);
 return '<button type="button" data-fx="setor" data-key="'+h(g.id)+'" class="s214-resumo" data-situacao214="'+estado+'" aria-pressed="'+(g.id===filaSetor)+'">'+
  '<span class="s214-linha"><strong>'+h(g.nome)+'</strong><b>'+ns+'</b></span>'+
  '<span class="s214-legenda"><span>'+h(resumo)+'</span><span aria-label="'+feito+' de '+total+' etapas concluídas">'+(total?feito+'/'+total:'')+'</span></span>'+
  (total?'<progress value="'+feito+'" max="'+total+'" aria-label="Etapas concluídas de '+h(g.nome)+'"></progress>':'')+'</button>';
}
function resumoSetores214(grupos,ts,o){
 const familias=grupos.filter(g=>g.familia);
 const setores=grupos.filter(g=>!g.familia);
 const ativos=setores.filter(g=>g.itens.length||g.id===filaSetor);
 const vazios=setores.filter(g=>!g.itens.length&&g.id!==filaSetor);
 const n=servicos214(ts.filter(t=>t.estado!=='cancelada'));
 const quadro=lista=>'<div class="s214-resumos">'+lista.map(miniSetor214).join('')+'</div>';
 const ref=familias.map(g=>btn(g.nome+' · '+servicos214(g.itens),'setor',g.id,g.id===filaSetor?'fx-selected':'fx-soft')).join('');
 const outros=vazios.length&&ativos.length?'<details class="s214-mais"><summary>Outros setores ('+vazios.length+')</summary>'+quadro(vazios)+'</details>':'';
 return '<nav class="s214-nav" aria-label="Abrir etapas por setor ou produto">'+
  '<div class="s214-cab"><b>'+conta214(n,'serviço','serviços')+(o?' nesta O.S.':' nas O.S. abertas')+'</b>'+
  (ref?'<div class="s214-produtos"><span>Por produto</span>'+ref+'</div>':'')+'</div>'+
  quadro(ativos.length?ativos:vazios)+outros+
  '<div class="s214-ajuda">Cada item da O.S. conta uma vez no total, mesmo passando por vários setores. A barra indica as etapas concluídas.</div></nav>';
}
function vinculos214(s,g){
 const titulos=new Map(opcaoSetores214(s).map(k=>[k.id,k.nome]));
 const setores=new Set(g.itens.map(alvo210));
 if(g.familia){
  return [...setores].filter(id=>titulos.has(id)).map(id=>btn(titulos.get(id),'setor',id,'fx-soft')).join('');
 }
 return g.id==='instalacao'?btn('Ver programação e qualidade','nav','saidas','fx-primary'):gaveta210(s,g);
}
// Postos são uma projeção da estrutura ativa e dos roteiros congelados.
// Nenhuma coluna cria operação, edita vínculo ou marca conclusão.
const postosBase219 = new Map(Object.entries({
 comercial:[['triagem','Recepção e triagem'],['atendimento','Atendimento'],['posvenda','Pós-venda']],
 projetos:[['medicao','Medição'],['criar','Criação'],['arte','Projeto'],['arte-final','Arte-final']],
 pcp:[['planejar','Planejamento'],['apoio-os','Apoio da O.S.'],['terceiro','Terceirização']],
 suprimentos:[['estoque','Estoque'],['compras','Compras'],['recebimento','Recebimento'],['separar-item','Separação']],
 impressao:[['impressao','Impressão'],['recorte','Plotter de recorte'],['cartela','Cartelas na Nina Cut']],
 router:[['router','Corte e usinagem'],['acrilico','Corte de acrílico']],
 uv:[['amostra','Amostra'],['uv','Personalização'],['aplicacao219','Aplicação'],['acab219','Acabamento'],['kit','Montagem de kits'],['embalar219','Embalagem']],
 serralheria:[['metalurgia','Separação de materiais'],['perfis219','Corte dos perfis'],['serralheria','Montagem da estrutura'],
  ['solda219','Soldagem'],['acab219','Acabamento'],['pintar219','Pintura'],['conferir','Conferência dimensional']],
 corpo:[['dobrar219','Dobra'],['corpo','Soldagem de letras']],
 pintura:[['preparo219','Preparação'],['pintura','Pintura'],['secar219','Secagem']],
 acrilicos:[['acrilicos','Fabricação'],['dobrar-acrilico','Dobra'],['colar219','Colagem'],['polir-acrilico','Polimento']],
 'montagem-letras':[['preparo219','Preparação'],['montagem-letras','Montagem de letras'],['teste219','Teste']],
 letras:[['receber219','Recebimento das peças'],['preparo219','Preparação'],['acm','Dobra e preparação do ACM'],
  ['montagem','Montagem interna'],['eletrica','Elétrica'],['aplicar219','Aplicação de adesivos'],['teste-eletrico','Testes']],
 portas:[['medidas219','Conferência das medidas'],['separar219','Separação dos componentes'],['estrutura219','Estrutura'],
  ['revestir219','Revestimento'],['ferragens','Ferragens'],['portas','Montagem de portas'],['ajuste-portas','Ajuste e teste'],['outros-conjuntos','Outras montagens']],
 'familia-letras':[['preparo219','Preparação'],['corte','Corte'],['dobra219','Dobra'],['corpo','Soldagem de letras'],['pintura','Pintura'],
  ['acrilicos','Acrílicos'],['montagem-letras','Montagem de letras'],['eletrica','Iluminação'],['teste219','Teste'],['montagem','Montagem interna']]
}));
const campoPostos219 = [
 ['programar','A programar'],['pre','Pré-agendada'],['producao','Aguardando produção'],['checar','Conferência pré-instalação'],
 ['escala','Equipe e veículo definidos'],['liberada','Liberada para instalação'],['saida','Saída e deslocamento'],
 ['campo','Em instalação'],['conferir','Conferência final'],['retorno','Retorno necessário'],['final','Finalizada'],['revisar','Rever vínculo ou saldo']
];
function indiceInterno219(xs,chave){
 // Vínculo repetido é ambíguo. Nunca selecionar arbitrariamente o último.
 const m=new Map();
 for(const x of xs||[]){
  const k=chave(x);
  m.set(k,m.has(k)?null:x);
 }
 return m;
}
function posicoesCampo219(s){
 const porItem=x=>JSON.stringify([x.osId,x.itemId]), porId=x=>x.id;
 const estados=indiceInterno219(s.instalacao214,porItem);
 const linhas=indiceInterno219(s.resumoSaidas208?.linhas,porItem);
 const ordens=indiceInterno219(s.os,porId);
 const visitas=indiceInterno219(s.visitas,porId),planos=indiceInterno219(s.saidas208,porId);
 const controles=indiceInterno219(s.controles214,porId);
 const alerta=(texto='Conferir vínculo e saldo.')=>({id:'revisar',texto});
 return t=>{
  const k=porItem(t),o=ordens.get(t.osId),r=estados.get(k),l=linhas.get(k);
  if(!o||o.cancelada||o.bloqueada||o.encerrada||o.finalizadaEm||!t.itemId||!r||!l||l.excesso||
    (o.itens||[]).filter(i=>i.id===t.itemId).length!==1||r.etapa==='revisar')return alerta(r?.pendencias?.[0]);
  const pp=(r.planos||[]).map(id=>planos.get(id));
  const vv=(r.visitas||[]).map(id=>visitas.get(id));
  if(pp.some(p=>!p||!p.simulacao||p.cancelada||p.destino!=='instalacao'||porItem(p)!==k)||
    vv.some(v=>!v||v.cancelada||v.simulacao||v.osId!==t.osId))return alerta();
  if(new Set(pp).size!==pp.length||new Set(vv).size!==vv.length)return alerta();
  const cp=pp.map(p=>controles.get(p.id));
  if(cp.some(a=>a===null||a&&porItem(a)!==k))return alerta();
  const v=t.visitaId&&visitas.get(t.visitaId);
  if(t.visitaId&&(!v||!vv.includes(v)||(!v.tarefas?.includes(t.id)&&!v.impedidas?.some(z=>z.id===t.id))))return alerta();
  const plano=pp.length===1?pp[0]:null;
  const a=plano&&cp[0],pendencia=r.pendencias?.[0];
  const pos=(id,texto)=>({id,texto,plano:plano?.id,simulado:!!pp.length});
  if(t.revisar||t.retrabalho||t.estado==='retrabalho'||r.etapa==='retorno'||cp.some(x=>x?.retorno)||v?.impedidas?.some(z=>z.id===t.id))
   return pos('retorno','Conferir a pendência e programar a nova ida.');
  if(r.etapa==='concluida'){
   if(!vv.length||pp.length||!concluiu214(t)||l.livre!==0||!vv.every(z=>z.liberada&&z.saida&&z.aceite&&z.conferencia&&z.retorno&&['antes','durante','depois','relato','aceite'].every(k=>!!z.provas?.[k])))
    return alerta('Conferir aceite e evidências da visita.');
   return pos('final','Visita conferida e aceita no cadastro.');
  }
  if(r.etapa==='conferir'||r.etapa==='simulada'||concluiu214(t)&&t.grupo==='Instalação')
   return pos('conferir',pendencia||'Confirmar fotos, aceite e retorno da equipe.');
  if(v&&(!!v.saida!==!!v.liberada))return alerta('Confira os registros de saída e liberação.');
  if(v?.saida&&v.liberada){
   if(v.retorno||v.conferencia)return alerta();
   if(v.provas?.antes||v.provas?.durante)
    return pos('campo','Serviço em campo. Acompanhar a execução.');
   if(v.interna)return pos('liberada','Visita interna liberada, sem deslocamento.');
   return pos('saida','Saída registrada. A chegada ainda precisa de confirmação.');
  }
  if(r.etapa==='campo'){
   if(vv.some(z=>z.saida&&z.liberada&&!z.retorno))return pos('campo','Há visita em campo. Verificar o serviço na agenda.');
   return pos('conferir','Saída simulada. Confirmar atendimento e retorno.');
  }
  if(l.pronta!==true||r.etapa==='previsao')return pos('producao','Aguardar produção e conferência do item.');
  if(l.materiaisPendentes||l.kitLivre!=null&&l.livre>l.kitLivre)return pos('checar','Completar a separação dos materiais e do kit.');
  if(r.etapa==='programar'||l.livre>0){
   const prevista=by(o.itens,t.itemId).contexto?.data;
   return pos(prevista&&!pp.length&&!vv.length?'pre':'programar',pendencia||'Falta definir a escala e a data.');
  }
  if(r.etapa!=='programada')return alerta();
  if(a?.fim||a?.depois)return pos('conferir','Avaliar acabamento, fotos e aceite no plano.');
  if(a?.inicio)return pos('campo','Tempo registrado no plano. Falta confirmação oficial.');
  const recurso=v||plano;
  if(!recurso)return pos('checar',pendencia||'Conferir as visitas e a divisão entre equipes.');
  if(!recurso.equipeId||!(recurso.veiculoId||recurso.interna))return pos('pre',pendencia||'Falta confirmar a escala.');
  if(!a?.antes)return pos('escala',pendencia||'Confirmar disponibilidade e conferir a saída.');
  const feitas=['cliente','local','produto','equipe','kit','seguranca'].filter(x=>a.pre?.includes(x)).length;
  return pos('checar',feitas+'/6 no plano. A saída depende da confirmação oficial.');
 };
}

function postosInternos219(s,g){
 const filas=new Map(),info=new Map(),nomes=new Map(),vistos=new Set();
 const campo=g.id==='instalacao'&&Array.isArray(s.instalacao214)&&Array.isArray(s.resumoSaidas208?.linhas);
 const situacao=campo&&posicoesCampo219(s);
 const op=new Map((s.catalogoCaminhos?.operacoes||[]).map(x=>[x.id,x.operacao]));
 const grupo=by(s.oficina210,g.id);
 function incluir(id,nome){
  if(!filas.has(id)){
   filas.set(id,{id,nome,tarefas:[]});
   nomes.set(normalizar(nome),id);
  }
  return filas.get(id);
 }
 const porNome=new Map();
 function personalizado(setor,operacao,nome){
  const titulo=normalizar(nome);
  if(!titulo||titulo===normalizar(op.get(operacao)))return;
  const padrao=nomes.get(titulo);
  if(padrao&&!padrao.startsWith('custom219-'))return filas.get(padrao);
  const chave=JSON.stringify([setor,operacao,titulo]);
  if(!porNome.has(chave)){
   const id='custom219-'+porNome.size;
   porNome.set(chave,incluir(id,nome));
  }
  return porNome.get(chave);
 }
 for(const [id,titulo] of (campo?campoPostos219:postosBase219.get(g.id)||[]))incluir(id,titulo);
 const previstas=g.etapas.filter(e=>!campo||!['programacao','instalacao','conferir'].includes(e.id));
 for(const e of previstas)incluir(e.id,e.nome);
 if(!g.familia&&!campo){
  const locais=new Set([g.id,...(grupo.filas||[])]);
  for(const p of s.modelos209||[]){
   if(p.ativo===false)continue;
   for(const e of p.etapas||[]){
    if(locais.has(e.setor)&&!e.conferencia)personalizado(e.setor,e.operacao,e.nome);
   }
  }
 }
 for(const e of g.etapas){
  for(const t of e.tarefas){
   if(vistos.has(t.id)||t.estado==='cancelada')continue;
   vistos.add(t.id);
   let alvo;
   const original=!['outras214','reprogramada'].includes(e.id)&&(!t.movimentos?.length||t.movimentos[0].origem===t.setorId);
   if(campo&&original&&(t.saida==='instalacao'||t.grupo==='Instalação')){
    const p=situacao(t);
    alvo=filas.get(p.id);info.set(t.id,p);
   }else if(original&&!t.conferencia&&g.id==='familia-letras'&&t.operacao209==='teste-eletrico'){
    alvo=filas.get('teste219');
   }else if(!campo&&original&&!t.conferencia&&t.referencia209&&t.operacao209){
    // O vínculo é o da tarefa emitida pelo modelo. Descrições de cliente ou
    // de produto não determinam por qual posto o serviço passa.
    alvo=personalizado(t.setorId,t.operacao209,t.nome);
   }
   (alvo||incluir(e.id,e.nome)).tarefas.push(t);
  }
 }
 if(!campo&&g.id!=='expedicao'&&filas.has('conferir')){
  const final=filas.get('conferir');
  filas.delete('conferir');filas.set('conferir',final);
 }
 const etapas=[...filas.values()];
 for(const e of etapas)e.tarefas.sort(ordem214);
 return {etapas,info,campo};
}
function modoInterno219(g,maquinas){
 if(emEtapas214===g.id)return 'etapas';
 if(maquinas.length&&emEtapas214!=='postos:'+g.id)return 'maquinas';
 return 'postos';
}
function abasInternas219(g,maquinas,modo,campo){
 const itens=[...(maquinas.length?[['maquinas','Máquinas']]:[]),['postos',campo?'Campo':'Postos'],['etapas','Etapas']];
 return '<div class="s214-modos" role="group" aria-label="Organizar filas">'+itens.map(([k,n])=>
  btn(n,'modo214',k,k===modo?'fx-selected':'fx-soft').replace('data-fx=','aria-pressed="'+(k===modo)+'" data-fx=')
 ).join('')+'</div>';
}
function complementoCampo219(t,p){
 if(!p)return '';
 const link=btn('Ver agenda','saida.abrir',JSON.stringify([t.osId,t.itemId,p.plano||'']),'fx-link');
 const abrir=p.plano?btn('Conferência','controle214',p.plano,'fx-soft'):'';
 return '<div class="s219-visita">'+tag(p.simulado?'Plano · simulação':'Acompanhamento',p.simulado?'gold':'blue')+
  '<span>'+h(p.texto)+'</span><div class="fx-row">'+link+abrir+'</div></div>';
}
function apoioPostos219(s,g,projecao){
 const n=projecao.etapas.filter(e=>e.tarefas.length).length;
 const legenda=projecao.campo?'A agenda e o saldo definem a posição. Simulações não comprovam entrega.':
  'Os cartões seguem o roteiro do item. Uma coluna vazia não cria uma etapa.';
 const ajustar=!g.familia&&podeCfg()&&by(s.central209.catalogo?.setores,g.id).id?gerenciarSetor209(g.id):'';
 return '<div class="s219-painel"><span><b>'+n+' de '+projecao.etapas.length+' filas com cartões</b> · '+legenda+'</span>'+
  (ajustar?'<details><summary>Configurar este setor</summary>'+ajustar+'</details>':'')+'</div>';
}

function filaInterna214(s,g,o,maquinas){
 const total=g.itens.length,feitas=g.itens.filter(concluiu214).length;
 const exibir=t=>!filtro||status214(t)===filtro;
 const modo219=modoInterno219(g,maquinas);
 const maquinasAtivas=modo219==='maquinas';
 const projecao219=modo219==='postos'?postosInternos219(s,g):null;
 const atalhos=abasInternas219(g,maquinas,modo219,projecao219?.campo||g.id==='instalacao'&&s.instalacao214);
 const escopo=o?'O.S. '+o.numero+' · '+(o.cliente||'Cliente a confirmar'):'Todas as O.S. abertas';
 const titulo='<div class="s214-cab"><div><small>'+h(escopo)+'</small><h2>'+h(g.nome)+'</h2></div><div class="s214-acoes">'+atalhos+btn('Voltar ao quadro','retornar-fila')+'</div></div>';
 const vinculos=maquinas.length?'':vinculos214(s,g);
 const ref=g.familia?'Filas responsáveis':'';
 const resumo=conta214(servicos214(g.itens),'serviço','serviços')+' · '+feitas+' de '+total+' etapas concluídas';
 const apoio='<div class="s214-cab"><div class="s214-info">'+h(resumo)+
  (g.familia?' · Mesmos cartões das filas responsáveis':!by(s.setores,g.id).id?' · Somente planejamento':'')+'</div>'+
  (vinculos?'<div class="s214-acoes">'+ref+vinculos+'</div>':'')+'</div>';
 const filtros=[['','Todas'],['prevista','Previstas'],['revisao','A revisar'],['fila','Na fila'],['espera','Em espera'],['retrabalho','Retrabalho'],['concluida','Finalizadas']];
 const opcoes=filtros.map(([id,nome])=>{
  const n=id?g.itens.filter(t=>status214(t)===id).length:total;
  if(id&&filtro!==id&&!n)return '';
  const texto=id&&id!=='fila'?by(s.estados209,id).nome||nome:nome;
  return btn(texto+' · '+n,'filtro',id,filtro===id?'fx-selected':'');
 }).join('');
 const header='<div class="s214-top">'+titulo+apoio+'<div class="s214-cab"><div class="fx-stats">'+opcoes+'</div>'+seletorSetor(s)+'</div></div>';
 if(maquinasAtivas)return header+filaDaMaquina(g.itens,maquinas,true);
 const etapas=(projecao219?.etapas||g.etapas).map(e=>({...e,lista:e.tarefas.filter(exibir)}));
 const ir=etapas.length>3?'<div class="s214-ir" aria-label="Ir à etapa">'+etapas.map(e=>
  btn(e.nome+' · '+e.lista.length,'ir214',e.id,'fx-soft')).join('')+'</div>':'';
 const colunas=etapas.map(e=>{
  const {lista}=e,primeira=lista.find(emRevisao214)||lista.find(pendente214);
  const estado=!lista.length?'vazia':lista.every(concluiu214)?'pronta':primeira?emRevisao214(primeira)?'revisar':'espera':'aberta';
  const conteudo=cartoes220(lista,t=>{
   const local=alvo210(t);
   const titulo=by(s.quadro211,local).titulo||localDoCartao(s,local);
   const abrir=g.familia?'<div class="s214-local">'+btn('Abrir '+titulo,'setor',local,'fx-link')+'</div>':'';
   const extra=abrir+complementoCampo219(t,projecao219?.info.get(t.id));
   const html=cartao(t);
   return extra?html.replace(/<\/div>$/,()=>extra+'</div>'):html;
  },!!g.familia);
  return '<section class="fx-col s214-etapa" data-etapa214="'+h(e.id)+'" data-situacao214="'+estado+'"><div class="fx-lane fx-row fx-between"><b>'+h(e.nome)+'</b>'+tag(lista.length)+'</div>'+
   (conteudo||avisoVazio(e.tarefas.length?'Sem cartões neste filtro':'Fila vazia'))+'</section>';
 }).join('');
 const pendentes=g.itens.filter(t=>!concluiu214(t)&&exibir(t));
 const espera=pendentes.find(t=>t.liberacao213?.faltas?.length);
 const detalhe=espera?'<div class="s214-alerta"><b>'+h(espera.nome)+'</b> · '+h(espera.liberacao213.faltas[0])+'</div>':'';
 return header+(projecao219?apoioPostos219(s,g,projecao219):'')+ir+'<div class="fx-trilhos s214-etapas" data-recorte214="'+h(JSON.stringify([g.id,o?.id,filtro,modo219]))+'">'+colunas+'</div>'+detalhe;
}

function seletorSetor(s){
 const combo='<select data-setor aria-label="Filtrar setor"><option value="">Todos os setores</option>'+options(opcaoSetores214(s),filaSetor)+'</select>';
 if(!podeColunas211(s,ui.ctx))return combo;
 return '<div class="q211-tools">'+btn('Configurar quadro','colunas211','','fx-soft')+combo+'</div>';
}

function orientacao208(o,i){
 const x=i?.contexto||{};
 const externo=x.tipo==='externo',interno=x.tipo==='interno';
 const veicular=externo&&o.categoria==='ADESIVOS'&&/automotiv|envelopamento|plotagem|veicul/.test(normalizar([x.produto,x.modelo,i.nome,x.servico].join(' ')));
 const medicao=!x.medidas||/^0[.,]0*1\s*[x×]\s*0[.,]0*1$/i.test(x.medidas);
 const agendado=[x.data&&dataCurta(x.data),x.periodo,x.hora].filter(Boolean).join(' · ');
 return {externo,interno,veicular,medicao,agendado,
  destino:interno?'Retirada no balcão':externo?(veicular?'Instalação sugerida':'Serviço externo'):'Saída a definir'};
}
function produto208(o,i,curto=false){
 const x=i.contexto||{},d=orientacao208(o,i);
 const produto=x.produto||i.nome||o.categoria||'Produto a confirmar';
 const saida=o.caminhos?.find(a=>a.itemId===i.id)?.saida;
 const rotulo=({instalacao:'Instalação planejada',retirada:'Retirada planejada',entrega:'Entrega sem instalação',pronto:'Pronto no setor'})[saida]||d.destino;
 return '<div class="fx-produto208"><b>'+h(i.qtd)+' un. · '+h(produto)+'</b>'+
 (x.modelo?'<span>'+h(x.modelo)+'</span>':'')+componentes221(x.componentes221)+
 (i.vinculo209&&curto?(i.vinculo209.id?tag('Roteiro · '+i.vinculo209.id,'mint'):tag('A definir pelo PCP','gold')):'')+
 (x.servico?'<span>'+h(x.servico)+'</span>':'')+
 (!curto&&x.produto&&x.produto!==i.nome?'<span>Descrição da ficha · '+h(i.nome)+'</span>':'')+
 (!curto?'<span>Medidas · '+(d.medicao?'A confirmar':h(x.medidas))+'</span>':'')+
 '<div class="fx-row">'+tag(rotulo,d.interno?'mint':'blue')+
 (d.externo&&x.temEquipe!=null?tag(x.temEquipe?'Equipe na origem':'Sem equipe na origem',x.temEquipe?'mint':'gold'):'')+'</div>'+
 (d.agendado?'<small>Agenda do PCP · '+h(d.agendado)+(x.data&&x.data<dia()?' · Data passada, confira o atendimento':'')+'</small>':'')+'</div>';
}
function escalaPrevista208(s,ctx,selecionada,itemId,gravada=false){
 const lista=s.equipesPlano208||[],e=by(lista,selecionada);
 const semEquipe=!lista.length;
 return '<section class="fx-prev208" data-vinculo208="'+h(itemId)+'">'+
  (semEquipe?'<p class="fx-reason">Equipes indisponíveis. Confira o cadastro ativo e os vínculos do RH.</p>':
  campo(gravada?'Equipe prevista no roteiro':'Equipe prevista · sem reserva','<select data-time208 '+(gravada&&!ctx.pcp?'disabled':'')+'><option value="">A definir</option>'+options(lista,selecionada)+'</select>')+
  '<p class="fx-muted" data-integrantes208>'+h(e.id?e.pessoas.map(id=>by(s.pessoas,id).nome).filter(Boolean).join(' · ')+(e.incompleta?' · Conferir composição no RH':''):selecionada?'Equipe indisponível. Reveja o vínculo.':'Selecione para ver os integrantes disponíveis no RH.')+'</p>')+
  (gravada?(ctx.pcp&&!semEquipe?btn('Salvar equipe prevista','vincular208',itemId,'fx-soft'):'')+btn('Ver programação','nav','saidas','fx-link'):'')+
  '<small>'+(ctx.gestao&&!ctx.pcp?'Prévia da gestão. O PCP salva o vínculo.':'Planejamento do item. A escala depende da programação de saída.')+'</small></section>';
}
function dadosCartao208(s,t){
 const o=by(s.os,t.osId),i=by(o.itens,t.itemId),r=o.caminhos?.find(x=>x.itemId===t.itemId);
 if(!i.id||!s.planejamento208)return '';
 return '<small>'+h([i.contexto?.produto||i.nome,i.contexto?.modelo].filter(Boolean).join(' · '))+'</small>'+
  (t.saida&&['entrega','instalacao'].includes(t.saida)?tag(by(s.equipesPlano208,r?.equipePlanoId).nome||'Equipe a definir',r?.equipePlanoId?'blue':'gold'):'');
}

function painelEntrada(s,ctx){
 if(filaSetor)return quadro([],null);
 const disponiveis=candidatas(s);
 const itens=disponiveis.map(p=>'<article class="fx-card fx-pedido"><div class="fx-row fx-between"><small>O.S. '+h(p.numero)+'</small>'+tag('A planejar','gold')+'</div><strong>'+h(p.cliente)+'</strong>'+p.itens.map(i=>produto208(p,i,true)).join('')+'<div class="fx-row fx-between fx-clock"><span>Prazo '+h(dataCurta(p.prazo))+'</span>'+(ctx.pcp?btn('Planejar','os.abrir',p.id,'fx-soft'):ctx.gestao&&s.catalogoCaminhos?btn('Ver caminhos','prever-caminho',p.id,'fx-soft'):'')+'</div></article>').join('');
 const ordem=s.oficina210?.map(k=>k.id)||s.ordem209?.map(k=>k.id)||colunasFixas;
 const etapas=colunas211(s,areas210(s).filter(k=>ordem.includes(k.id)).sort((a,b)=>ordem.indexOf(a.id)-ordem.indexOf(b.id))).filter(k=>!k.oculta211).map(k=>'<section class="fx-col"><div class="fx-lane fx-row fx-between">'+btn(k.nome,'setor',k.id,'fx-link')+tag(0)+'</div>'+
  (['impressao','router','uv'].includes(k.id)||maquinasDoSetor(s,k.id).length?'<div class="fx-mini">'+maquinasDoSetor(s,k.id).map(m=>'<button type="button" class="fx-btn fx-link" data-fx="abrir-maquina" data-key="'+h(m.id)+'"><b>'+h(nomeFila(m))+'</b>'+tag(m.disponivel?'Ver fila':'Sem liberação',m.disponivel?'mint':'gray')+'</button>').join('')+'</div>':avisoVazio(by(s.setores,k.id).id?'Nenhum cartão neste setor.':'Planejamento · sem cartões'))+'</section>').join('');
 return '<div class="fx-hero"><div><small>CARTEIRA DE PRODUÇÃO</small><h2>Ordens de serviço</h2><p>Pedidos disponíveis para o PCP planejar</p></div><div class="fx-progress"><strong>'+disponiveis.length+'</strong> a planejar</div></div>'+
 barra('Setores e máquinas',seletorSetor(s))+(comSetores214(s)?resumoSetores214(blocos214(s,[]),[],null):'')+'<div class="fx-trilhos"><section class="fx-col"><div class="fx-lane fx-row fx-between"><b>A planejar</b>'+tag(disponiveis.length)+'</div>'+ (itens||avisoVazio('Nenhum pedido disponível.'))+'</section>'+etapas+'</div>';
}
function filaDaMaquina(ts,maquinas,interna=false){
 const {s}=ui;
 const daFila=ts.filter(t=>!['concluida','cancelada'].includes(t.estado));
 const prontas=s.oficina210?ts.filter(t=>(interna?concluiu214(t):t.estado==='concluida')&&(!filtro||filtro==='concluida')):[];
 const revisar=interna&&(!filtro||filtro==='revisao')?ts.filter(t=>status214(t)==='revisao'):[];
 const selecionavel=t=>movel(t)&&!t.conferencia;
 const exibir=daFila.filter(c=>(!interna||!c.revisar)&&(!filtro||c.estado===filtro));
 const t=exibir.find(t=>t.id===marcado&&selecionavel(t));
 marcado=t?.id||'';
 const colunas=[{id:'',nome:'A distribuir',disponivel:true},...maquinas];
 for(const t of daFila){
  const id=maquinaFila(t);
  if(id&&!colunas.some(m=>m.id===id))colunas.push({id,nome:by(s.maquinas,id).nome||'Máquina fora do cadastro',disponivel:false,ausente:true});
 }
 const lanes=colunas.map(m=>{
  const lista=exibir.filter(x=>!x.conferencia&&maquinaFila(x)===m.id).sort((a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(a.filaMaquina||a.tempo.inicio||Infinity)-(b.filaMaquina||b.tempo.inicio||Infinity));
  const aceita=!m.ausente&&!m.indisponivel&&(m.disponivel||s.planoMaquinas);
  const compativel=aceita&&t&&filaCompativel(t,m)&&m.id!==maquinaFila(t);
  const nomeM=rotuloFila(m)||m.nome.replace(/ (SG-540|Z4 1801|XT 3216|BN-1602Li UV|GTW2513)$/i,'');
  const modelo=rotuloFila(m)?m.nome:m.nome.slice(nomeM.length).trim();
  const titulo='<div class="fx-row fx-between fx-lane"><b><i></i>'+h(nomeM)+'</b>'+tag(lista.length)+'</div><small class="fx-mlabel">'+h(modelo||(m.uso==='recorte'?'Plotter de recorte':m.uso==='corte'?'Corte · Programação':'')||(m.id?'Fila da máquina':'Sem máquina atribuída'))+'</small>';
  const soltar=compativel?'<div class="fx-soltar"><b>Soltar aqui</b>'+btn(m.id?'Escolher '+nomeM:'Retirar da máquina','atribuir-fila',m.id,'fx-primary')+'</div>':'';
  const bloqueio=!m.disponivel?'<div class="fx-aviso-fila">'+tag(m.indisponivel?'Bloqueada':m.prevista?'Prevista':m.confirmar?'A confirmar':aceita?'Só planejamento':'Indisponível','gold')+'<small>Sem liberação para executar</small></div>':'';
  return '<section data-fila-id="'+h(m.id)+'" class="fx-col fx-maquina'+(!m.disponivel?' fx-travada':'')+'" '+(aceita?'data-maquina="'+h(m.id)+'"':'')+'>'+titulo+bloqueio+
   cartoes220(lista)+soltar+'<small class="fx-rodape-fila">'+(!aceita?'Fila bloqueada':lista.length?lista.length+(m.id?' na fila':' a distribuir'):'Fila vazia')+'</small></section>';
 }).join('');
 const checagens=exibir.filter(x=>x.conferencia);
 const finais=s.oficina210?'<section data-fila-id="prontas210" class="fx-col v210-done"><div class="fx-lane fx-between fx-row"><b>Finalizados</b>'+tag(prontas.length,'mint')+'</div>'+cartoes220(prontas)+'</section>':'';
 const filaRevisao=revisar.length?'<section class="fx-col"><div class="fx-lane fx-between fx-row"><b>A revisar</b>'+tag(revisar.length,'gold')+'</div>'+cartoes220(revisar)+'</section>':'';
 const filaConferencia=checagens.length?'<section class="fx-col"><div class="fx-lane fx-between fx-row"><b>Conferência</b>'+tag(checagens.length)+'</div>'+cartoes220(checagens)+'</section>':'';
 const rev=t?Math.max(0,...s.pranchas.filter(p=>p.tarefas.includes(t.id)).map(p=>p.revisao||0)):0;
 const destaque=t?'<div class="fx-faixa"><b>O.S. '+h(by(s.os,t.osId).numero)+'　/　'+h(t.nome)+'</b><span>'+h([t.lote,rev?'Revisão '+rev:'',t.destino?.length?'Próxima etapa · '+t.destino.join(', '):''].filter(Boolean).join('　/　'))+'</span>'+tag('Cartão selecionado','blue')+'</div>':'';
 const nomeSetor=localDoCartao(s,filaSetor);
 const atalhos=maquinas.length>4?'<div class="fx-atalhos">'+[colunas[0],...maquinas,...(s.oficina210?[{nome:'Finalizados',id:'prontas210'}]:[])].map(m=>btn(nomeFila(m),'ir-fila',m.id,'fx-soft')).join('')+'</div>':'';
 return '<div class="fx-maquinas">'+(interna?'':'<div class="fx-row fx-between"><div><small>ORDENS DE SERVIÇO　/　PRODUÇÃO</small><h1>'+h(nomeSetor)+'</h1></div>'+btn('Voltar ao quadro','retornar-fila')+'</div>'+
 '<p>'+(rota==='quadro'&&osId?'O.S. '+h(by(s.os,osId).numero):'Todas as O.S.')+' · '+exibir.length+(exibir.length===1?' cartão na fila':' cartões na fila')+' · Arraste para uma máquina ou selecione o cartão e escolha o destino.</p>'+
 (filtro?btn('Limpar filtro','filtro','','fx-soft'):''))+
 (s.oficina210&&filaSetor==='impressao'?'<div class="v210-flow"><span>Impressão</span><b>→</b><span>Acabamento digital · Nina Cut ou Plotter</span><b>→</b><span>Próximo destino</span><b>Recorte opcional, com ou sem impressão</b></div>':'')+destaque+atalhos+'<div class="fx-trilhos">'+filaRevisao+lanes+filaConferencia+finais+'</div><p class="fx-muted">Confira material, largura, perfil do arquivo e operador antes de confirmar.</p></div>';
}

function shell(){
 window.addEventListener('offline',limparMini219);
 window.addEventListener('beforeunload',e=>{if(cfg209?.sujo){e.preventDefault();e.returnValue=''}});
 raiz=document.createElement('div');raiz.className='fx';raiz.hidden=true;
 raiz.innerHTML='<div class="fx-view"></div><div role="status" class="fx-aviso" hidden></div><dialog></dialog>';
 document.body.append(raiz);conteudo=raiz.firstChild;arrastePassos219();
 raiz.addEventListener('click',ev=>{const b=ev.target.closest('[data-cfg]');
  if(b){ev.preventDefault();agirCfg209(b.dataset.cfg,b.dataset.ref,b.dataset.extra).catch(e=>aviso(e.message));return}
  const el=ev.target.closest('[data-fx]');if(el){
   ev.preventDefault();
   const ir=()=>acao(el.dataset.fx,el.dataset.key,el).catch(e=>aviso(e.message));
   if(cfg209?.sujo&&!['fechar-dialogo'].includes(el.dataset.fx))return permitirSaida209(ir);
   ir();
  }});
 raiz.addEventListener('submit',ev=>{if(ev.target.matches('[data-form]')){ev.preventDefault();enviar(ev.target).catch(e=>aviso(e.message))}});
 raiz.addEventListener('input',ev=>{
  if(ev.target.matches('[data-op-buscar211]'))return filtrarOp211(ev.target);
  if(ev.target.matches('[data-especificar]'))return lerEspecificacao(ev.target);
  if(!mostraMapa()||!ev.target.matches('[data-busca-setores]'))return;
  const lista=raiz.querySelector('[data-lista-setores]');if(lista)lista.innerHTML=mapaSetores(ev.target.value);
 });
 raiz.addEventListener('change',ev=>{const el=ev.target;
  if(el.matches('[data-especificar]'))return lerEspecificacao(el);
  if(el.matches('form[data-form=mover] select[name=destino],form[data-form=distribuir] select[name=destino]'))atualizarDestino(el.form);
  if(el.matches('[name=ativo]')&&ui.s.piloto){
   const m=by(ui.s.maquinas,el.value);el.form.elements.disponivel.checked=!!m.disponivel;el.form.elements.setores.checked=!!m.setores?.includes(postoMaquina(m));
  }
  if(el.matches('[data-time208]')){
   const equipe=by(ui.s.equipesPlano208,el.value),box=el.closest('[data-vinculo208]');
   if(caminho&&box.dataset.vinculo208===caminho.itemId&&!box.querySelector('[data-fx="vincular208"]'))caminho.equipePlanoId=el.value;
   box.querySelector('[data-integrantes208]').textContent=equipe.id?equipe.pessoas.map(k=>by(ui.s.pessoas,k).nome).filter(Boolean).join(' · ')+(equipe.incompleta?' · Conferir composição no RH':''):'Equipe a definir.';
   return;
  }
  if(el.matches('[data-order]')){geral219=!el.value;chip219='';busca219='';emEtapas214='';marcado='';caminho=null;filtro='';filaSetor='';abrir(noPlano208()?rota:'quadro',el.value||osId)}
  if(el.matches('[data-exp] select[name=equipeId],[data-exp] select[name=apoioId]'))ajustarMembros208(el.closest('[data-exp]'));
  if(rota==='saidas'&&el.closest('[data-exp]'))vistas211.atualizar(el.closest('[data-exp]'),ui.s);
  if(el.matches('[data-opcao-mubi]')&&caminho){
   const o=by(rota==='prever-caminho'?candidatas(ui.s):ui.s.os,caminho.osId);
   const i=by(o.itens,caminho.itemId);
   if(!i.id||!confirm('Substituir a sequência deste item pela ficha escolhida? O vínculo será registrado como manual ao gravar.')){render();return}
   aplicarReferencia209(i,el.value);render();return;
  }
  if(el.matches('[data-item]')){escolha=el.value;previa=[];render()}
  if(el.matches('[data-user]')){verId=el.value;render()}
  if(el.matches('[data-setor]')){busca219='';chip219='';filtro='';filaSetor=el.value;marcado='';emEtapas214='';render();raiz.scrollTop=0}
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
 if(abrindo220&&!posto)return;
 if(!raiz)shell();emEtapas214='';filaSetor='';filtro='';modo=posto?'posto':'gestao';raiz.hidden=false;ultimo=Date.now();rota='quadro';
 try{terminal=JSON.parse(localStorage.getItem(local)||'null')}catch{terminal=null}
 if(!terminal?.terminal||!terminal.prova)terminal=null;
 if(posto){login();return}
 conteudo.innerHTML=avisoVazio('Consultando setores e permissões…');
 if(abrindo220)return;
 const g=geracao;abrindo220=true;retomarTela220=null;
 try{await ler();if(g!==geracao||raiz.hidden)return;iniciar219();if(!['','#quadro'].includes(location.hash)){geral219=false;filaSetor=''}if(mostraMapa()&&location.hash==='#setores')rota='setores';else if(location.hash==='#design'||(!ui.ctx.pcp&&!ui.ctx.gestao))rota='pranchas';else if(location.hash==='#catalogo'&&ui.s.produtos209){if(podeCfg()){abrirCentral209();cfg209.grupo='fichas'}else rota='biblioteca'}else if(location.hash==='#ordens-mubi')rota='nova';else if(location.hash==='#todas-os')rota='carteira';render()}
 catch(e){
  if(g!==geracao||raiz.hidden)return;
  const rede=!e.status&&(e.name==='TypeError'||e.name==='TimeoutError'||e.name==='AbortError'||navigator.onLine===false);
  if(rede&&!demo)retomarTela220=g;
  const motivo=rede?'Sem conexão com o PCP. Ao voltar a internet, vamos consultar o quadro novamente.':e.message;
  conteudo.innerHTML='<div class="fx-login">'+painel('<h2>Fluxo por setor</h2><p>'+h(motivo)+'</p>'+btn('Tentar novamente','reiniciar')+btn('Voltar ao PCP','sair'))+'</div>';
 }finally{abrindo220=false;drenar220()}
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
 if(ui.s.oficina210)return maquinasDoSetor(ui.s,id).map(comRotulo);
 const uso=id==='router'?'corte':id;
 return filas209(ui.s).filter(m=>(m.prevista?m.setorPrevisto===id:m.uso===uso)&&(ui.s.planoMaquinas||m.setores.includes(postoMaquina(m)))).map(comRotulo);
}
function setoresPiloto(s){
 return s.setores.filter(k=>['impressao','acabamento'].includes(k.id)).map(k=>k.id);
}
function tarefasMapa(s){
 const ids=setoresPiloto(s);
 return s.tarefas.filter(t=>(s.oficina210||ids.includes(t.setorId))&&!['concluida','cancelada'].includes(t.estado)&&!by(s.os,t.osId).encerrada);
}
// A estrutura vem do mapa publicado. Nomes pessoais só na visão de gestão, com vínculo ativo e único.
function responsavel211(k,equipe){
 const {s,ctx}=ui;
 if(equipe||ctx?.posto||ctx?.gestao!==true)return '';
 const refs=(s?.central209?.catalogo?.setores||[]).filter(x=>x.id===k.id&&x.ativo===true);
 if(refs.length!==1||!refs[0].responsavel)return '';
 const p=(s.pessoas||[]).filter(x=>x.id===refs[0].responsavel);
 return p.length===1&&p[0].ativo===true?p[0].nome||'':'';
}
function marca211(titulo,sub,acoes=''){
 return '<header class="silk211-head"><img alt="" width="50" height="50" src="silk-compacto.webp"><div><h2>'+h(titulo)+'</h2><small>'+h(sub)+'</small></div><div class="fx-row">'+acoes+'</div></header>';
}
function estrutura211(equipe){
 equipe=!!(equipe||mapaDaEquipe());
 const acoes=!equipe&&podeCfg()?bc209('Gerenciar estrutura','grupo','setores')+novoBtn209('setores')+novoBtn209('fila'):equipe?tag('Só consulta'):'';
 const setores=mapaAtual(),grupos=new Set(setores.map(k=>k.area));
 const subt=[grupos.size+' grupos',setores.filter(k=>k.tipo!=='Fila').length+' setores'];
 const filas=setores.filter(k=>k.tipo==='Fila').length;
 if(filas)subt.push(filas+' filas de apoio');
 if(!equipe)subt.push(filas209(ui.s).length+' máquinas');
 const dica=equipe?'Buscar setor ou fila':podeCfg()?'Buscar setor, máquina ou responsável':'Buscar setor ou máquina';
 return '<div class="org211">'+marca211('Organograma do PCP',subt.join(' · '),acoes)+
  '<div class="fx-row fx-between fx-mapa-tools"><input data-busca-setores type="search" aria-label="'+dica+'" placeholder="'+dica+'" autocomplete="off"><small>'+
  (equipe?'Abra o setor para ver sua função.':'Abra um setor para consultar etapas e filas. A execução depende da liberação do posto.')+
  '</small></div><div data-lista-setores>'+organograma211('',equipe)+'</div></div>';
}
function organograma211(busca,equipe){
 equipe=!!(equipe||mapaDaEquipe());
 const {s}=ui,grupos=new Map(),termos=normalizar(busca).split(/\s+/).filter(Boolean);
 const ordens=equipe?new Set():new Set(s.os.filter(o=>!o.cancelada&&!o.encerrada).map(o=>o.id));
 const porSetor=new Map();
 if(!equipe)for(const t of tarefasMapa(s)){
  if(!ordens.has(t.osId))continue;
  const id=alvo210(t);
  if(!porSetor.has(id))porSetor.set(id,[]);
  porSetor.get(id).push(t);
 }
 let total=0;
 const cores=['#5856bd','#0b827d','#136da3','#af5830','#a74277','#277a53'];
 for(const k of mapaAtual()){
  const ms=equipe?[]:recursosMapa(k.id);
  const nome=responsavel211(k,equipe);
  const chave=normalizar([k.nome,k.area,k.apelido,k.descricao,aliasSetor[k.id],...(k.filas||[]),...ms.map(m=>m.nome),nome].join(' '));
  if(!termos.every(x=>chave.includes(x)))continue;
  const tt=porSetor.get(k.id)||[],esperas=tt.filter(t=>t.estado==='espera').length,refazer=tt.filter(t=>t.estado==='retrabalho').length;
  const futuras=tt.filter(t=>t.estado==='prevista').length;
  const sub=equipe?[]:[tt.length+' em aberto',futuras?futuras+' futuras':'',ms.length?ms.length+' máq.':''].filter(Boolean);
  const sinal=[esperas?esperas+' em espera':'',refazer?refazer+' em retrabalho':''].filter(Boolean).join(' · ');
  const cor=/^#[\da-f]{6}$/i.test(k.cor)?' style="--org211:'+k.cor+'"':'';
  const ficha='<button type="button" class="org211-card" data-fx="mapa-setor" data-key="'+h(k.id)+'"'+cor+'>'+
   '<strong>'+h([k.icone,k.nome].filter(Boolean).join(' '))+'</strong>'+
   (k.tipo==='Fila'?'<small>Fila de apoio</small>':'')+
   (nome?'<span>Responsável · '+h(nome)+'</span>':'')+
   (sub.length?'<small>'+h(sub.join(' · '))+'</small>':'')+
   (sinal?'<span class="org211-flag">'+h(sinal)+'</span>':'')+'</button>';
  if(!grupos.has(k.area))grupos.set(k.area,[]);
  grupos.get(k.area).push(ficha);total++;
 }
 if(!total)return avisoVazio('Nenhum setor encontrado. Tente outra palavra.');
 return '<div class="org211-tree"><div class="org211-root"><b>Impresilk</b><span role="status">'+
  (termos.length?total+' de '+mapaAtual().length+' no filtro':'Estrutura por área')+'</span></div>'+
  '<div class="org211-groups">'+[...grupos].map(([area,linhas],i)=>'<section class="org211-group" style="--org211:'+cores[i%cores.length]+'"><h3>'+h(area||'Outros')+'<small>'+linhas.length+'</small></h3>'+
  '<div>'+linhas.join('')+'</div></section>').join('')+'</div></div>';
}
function mapaSetores(busca='',equipe=mapaDaEquipe()){
 if(ui.s?.oficina210||mapaEquipe209)return organograma211(busca,equipe);
 const {s}=ui;
 const q=normalizar(busca),grupos=new Map(),abertas=equipe?[]:tarefasMapa(s),ids=equipe?[]:setoresPiloto(s);
 for(const k of mapaAtual()){
  const recursos=equipe?[]:recursosMapa(k.id);
  if(!normalizar([k.nome,k.apelido,k.area,aliasSetor[k.id],...(k.filas||[]),...(s?.oficina210||mapaEquipe209? [k.descricao]:[]),...recursos.map(m=>m.nome)].join(' ')).includes(q))continue;
  if(!grupos.has(k.area))grupos.set(k.area,[]);
  const piloto=ids.includes(k.id),ts=abertas.filter(t=>alvo210(t)===k.id);
  const prontas=ts.filter(t=>t.estado==='fila').length,pend=ts.filter(t=>['espera','retrabalho'].includes(t.estado));
  const alerta=pend.length,maior=Math.max(0,...pend.map(t=>t.tempo?.espera||0));
  const legenda=!piloto?s?.oficina210&&!equipe?'Planejamento · '+ts.length+' etapas':k.tipo+' · Só consulta':alerta?alerta+' em espera ou retrabalho'+(maior?' · '+tempo(maior):''):prontas?prontas+' na fila':ts.length?'Etapas previstas':'Piloto · Fila vazia';
  grupos.get(k.area).push('<button type="button" class="fx-unidade'+(alerta?' fx-pendente':piloto?' fx-livre':'')+'" data-fx="mapa-setor" data-key="'+h(k.id)+'">'+
   '<span class="fx-unidade-top"><b>'+(k.cor?'<i style="display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:4px;background:'+h(k.cor)+'"></i>':'')+h([k.icone,k.nome].filter(Boolean).join(' '))+'</b>'+(piloto?'<span aria-label="'+ts.length+' cartões">'+ts.length+'</span>':'')+'</span>'+
   '<span class="fx-unidade-sub">'+h(legenda)+(recursos.length?' · '+recursos.length+' máq.':'')+'</span></button>');
 }
 return [...grupos].map(([nome,b],i)=>'<section class="fx-grupo fx-grupo-'+i%6+'"><h3>'+h(nome)+' <small>'+b.length+'</small></h3><div class="fx-unidades">'+b.join('')+'</div></section>').join('')||avisoVazio('Nenhum setor encontrado. Tente outra palavra.');
}
function setoresTela(equipe=mapaDaEquipe()){
 if(ui.s?.oficina210||mapaEquipe209)return estrutura211(equipe);
 if(equipe)return '<section class="fx-mapa-top"><div><small>IMPRESILK &nbsp; / &nbsp; EQUIPE</small><h2>Setores e filas de trabalho</h2><p>Veja o que cada área faz. As tarefas ficam na sua tela de trabalho.</p></div>'+
  '<div class="fx-mapa-totais">'+linha('Setores',mapaAtual().filter(k=>k.tipo==='Setor').length)+linha('Filas de apoio',mapaAtual().filter(k=>k.tipo==='Fila').length)+'</div></section>'+
  '<div class="fx-row fx-between fx-mapa-tools"><input data-busca-setores type="search" aria-label="Buscar setor ou fila" placeholder="Buscar setor ou fila" autocomplete="off">'+tag('Só consulta')+'</div>'+
  '<div data-lista-setores>'+mapaSetores('',true)+'</div><p class="fx-muted">Estrutura de referência · Organograma Vivo, Patrimônio e processos do PCP.</p>';
 const {s}=ui;
 const ativos=tarefasMapa(s);
 return '<section class="fx-mapa-top"><div><small>IMPRESILK &nbsp; / &nbsp; VISÃO GERAL</small><h2>Setores e filas de trabalho</h2><p>'+(s.oficina210?'Planeje em todos os setores. A execução está liberada apenas para os postos autorizados de Impressão e Acabamento.':'O piloto acompanha Impressão e Acabamento. As demais áreas estão disponíveis para consulta.')+'</p></div>'+
  '<div class="fx-mapa-totais">'+linha('Setores',mapaAtual().filter(k=>k.tipo==='Setor').length)+(s.oficina210?linha('Máquinas',filas209(s).length):linha('Filas de apoio',mapaAtual().filter(k=>k.tipo==='Fila').length))+linha(s.oficina210?'Etapas abertas':'Etapas do piloto',ativos.length)+linha('Em espera',ativos.filter(t=>t.estado==='espera').length)+'</div></section>'+
  '<div class="fx-row fx-between fx-mapa-tools"><input data-busca-setores type="search" aria-label="Buscar setor ou máquina" placeholder="Buscar setor ou máquina" autocomplete="off">'+
  (podeCfg()?'<div class="fx-row">'+bc209('Gerenciar estrutura','grupo','setores')+novoBtn209('setores')+novoBtn209('fila')+'</div>':'<span class="fx-muted">Escolha um cartão para abrir os detalhes.</span>')+'</div>'+
  '<div data-lista-setores>'+mapaSetores()+'</div><p class="fx-muted">Estrutura de referência · Organograma Vivo, Patrimônio e processos do PCP. Contagem de etapas em aberto. A execução depende da liberação de cada posto.</p>';
}
function detalheEquipe(id){
 const k=by(mapaAtual(),id);
 return k.id?painel('<small>'+h(k.area)+' · '+h(k.tipo)+'</small>'+barra(k.nome,btn('Todos os setores','nav','setores','fx-soft'))+tag('Só consulta')+'<p>'+h(k.descricao)+'</p>'):setoresTela(true);
}
function filaDaEmpresa(){
 if(mapaDaEquipe())return detalheEquipe(filaSetor);
 const {s}=ui,k=by(mapaAtual(),filaSetor);
 if(!k.id)return setoresTela();
 const ms=recursosMapa(k.id),ativo=setoresPiloto(s).includes(k.id);
 const ts=tarefasMapa(s).filter(t=>alvo210(t)===k.id);
 if(s.oficina210)return painel(barra(k.nome,btn('Todos os setores','nav','setores','fx-soft'))+gerenciarSetor209(k.id)+
  '<p>'+h(k.descricao)+'</p><div class="fx-row">'+btn(ms.length?'Abrir filas de máquinas':'Ver cartões','abrir-area210',k.id,'fx-primary')+gaveta210(s,k)+tag(ativo?'Piloto':'Planejamento',ativo?'mint':'gold')+'</div>')+
  (ms.length?painel('<div class="fx-row">'+ms.map(m=>btn(nomeFila(m),'abrir-maquina',m.id,'fx-soft')).join('')+'</div>'):'')+
  (ts.length?barra('Etapas abertas',tag(ts.length))+'<div class="fx-grid">'+ts.map(t=>cartao(t)).join('')+'</div>':avisoVazio('Sem cartões neste setor.'));
 return painel('<small>'+h(k.area)+' · '+h(k.tipo)+'</small>'+barra(k.nome,btn('Todos os setores','nav','setores','fx-soft'))+
  gerenciarSetor209(k.id)+tag(ativo?'Piloto':'Só consulta',ativo?'mint':'gray')+'<p>'+h(k.descricao)+'</p>'+
  (!ativo?'<p class="fx-muted">Esta área está fora do piloto. As O.S. e os tempos de espera dessa fila ainda não são medidos neste quadro.</p>':''))+
  (ms.length?painel(barra(s.planoMaquinas?'Máquinas do setor':k.id==='recorte'?'Máquinas de recorte vinculadas à Impressão':k.id==='impressao'?'Impressoras vinculadas':'Máquinas vinculadas')+'<div class="fx-row">'+ms.map(m=>s.planoMaquinas?btn(nomeFila(m)+' · '+(m.indisponivel?'Bloqueada':m.prevista?'Prevista':m.disponivel&&m.setores.includes(postoMaquina(m))?'Ver fila':'Só planejamento'),'abrir-maquina',m.id,'fx-soft'):tag(m.nome+' · '+(m.disponivel?'Disponível':'Sem liberação'),m.disponivel?'mint':'gray')).join('')+'</div>'):'')+
  (ativo?(ts.length?barra('Etapas abertas',tag(ts.length))+'<div class="fx-grid">'+ts.map(t=>cartao(t)).join('')+'</div>':avisoVazio('Fila vazia. Nenhuma etapa aberta neste setor.')):'');
}
const abasPlano208=[['central','Central'],['biblioteca','Biblioteca'],['compras','Compras'],['kits','Lotes e montagem'],['recursos','Recursos'],['saidas','Saídas e instalação']];
const permitePlano208=(s,c)=>!!(s?.planejamento208&&!c?.posto&&(c?.pcp||c?.gestao));
const noPlano208=()=>abasPlano208.some(([k])=>rota===k);
// O total do Mubi inclui hoje e atrasadas. A lista de planejamento é outro recorte.
// Posição do PCP. Cada O.S. pertence a um único grupo, mesmo com vários produtos.
const trabalho211=[
 ['todas','O.S. a fazer','Carteira do PCP','M3 5h18v15H3z M3 10h18 M9 10v10 M15 10v10'],
 ['sem','Sem planejamento','Nenhum item com roteiro','M4 4h16v16H4z M4 13h5l1 3h4l1-3h5 M12 7v5 M10 10l2 2 2-2'],
 ['parcial','Roteiro parcial','Faltam itens no plano','M9 5h12 M9 12h12 M9 19h12 M2 5l2 2 3-4 M3 12h1 M3 19h1'],
 ['aguarda','Sem avanço','Roteiro sem etapa concluída','M12 3a9 9 0 1 0 .01 0 M12 7v5l4 2'],
 ['andamento','Em andamento','Já houve conclusão de etapa','M3 12h4l3-8 4 16 3-8h4'],
 ['bloqueadas','Bloqueadas','Fora do total a fazer','M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3']
];
// A situação da carteira, das aprovações e das fichas também pode mudar
// sem uma nova gravação no quadro. A comparação não persiste os dados.
function assinaturaFonte220(s){
 const a=s.fontes||{},c=a.carteira211,b=a.bloqueios212;
 return JSON.stringify([a.em,c?.em,c?.prazosEm,c?.numeros,c?.prazos,c?.situacoes,b?.em,b?.linhas,
  s.os.map(o=>[o.id,!!o.bloqueada,!!o.encerrada,!!o.cancelada]),
  s.pedidos?.map(o=>[o.id,o.origemId,o.erpId,o.bloqueada,o.prazo]),s.equipesPlano208]);
}
function revogou220(antes,depois){
 const {ctx:c,s}=antes,{ctx:r,s:novo}=depois;
 if(c.id!==r.id||s.empresa!==novo.empresa||!!c.design!==!!r.design||c.pcp!==r.pcp||c.gestao!==r.gestao||
    c.aprova!==r.aprova||c.posto!==r.posto||JSON.stringify(c.escopo)!==JSON.stringify(r.escopo)||
    c.design&&JSON.stringify(c.osDesign215)!==JSON.stringify(r.osDesign215))return true;
 const tarefas=new Set(novo.tarefas.map(t=>t.id));
 if(s.tarefas.some(t=>!tarefas.has(t.id)))return true;
 const arquivos=new Map(novo.pranchas.map(p=>[p.id,p]));
 return s.pranchas.some(p=>{
  const q=arquivos.get(p.id);
  return !q||p.versao!==q.versao||p.revisao!==q.revisao||p.ativa!==q.ativa||
   JSON.stringify([p.tarefas,p.aprovadas,p.selos])!==JSON.stringify([q.tarefas,q.aprovadas,q.selos]);
 });
}
function atalhoPermitido220(destino,ctx,u,abas){
 if(!u||u.trocarSenha||!['admin','pcp'].includes(u.papel)||ctx?.design||ctx?.posto||!(ctx?.gestao||ctx?.pcp))return false;
 const aba=({classico:'pcp',equipes:'performance',sla:'entregas'})[destino];
 return typeof aba==='string'&&(abas==='*'||Array.isArray(abas)&&abas.includes(aba));
}
function operacao220(s){
 const ordens=new Map(s.os.filter(o=>!o.cancelada&&!o.encerrada&&!o.bloqueada&&!o.finalizadaEm).map(o=>[o.id,o]));
 const mapa=new Map(),vistos=new Set();
 const vencidas=[],dentro=[],semMeta=[],fila=[];
 for(const t of s.tarefas){
  const o=ordens.get(t.osId);
  if(!o||vistos.has(t.id)||!['espera','retrabalho','fila'].includes(t.estado))continue;
  vistos.add(t.id);
  const horas=s.limites?.[t.setorId],espera=t.tempo?.espera;
  const medido=Number.isFinite(espera)&&espera>=0&&Number.isFinite(horas)&&horas>0;
  const l={o,t,espera,horas,medido};
  if(t.estado==='fila'){fila.push(l);continue}
  const vencida=medido&&espera>horas*3600000;
  (!medido?semMeta:vencida?vencidas:dentro).push(l);
  let grupo=mapa.get(t.setorId);
  if(!grupo){grupo={id:t.setorId,n:0,fora:0,max:0,itens:[]};mapa.set(t.setorId,grupo)}
  grupo.n++;if(vencida)grupo.fora++;
  grupo.max=Math.max(grupo.max,Number.isFinite(espera)?espera:0);grupo.itens.push(l);
 }
 const maior=(a,b)=>(b.espera||0)-(a.espera||0);
 const setores=[...mapa.values()].sort((a,b)=>b.fora-a.fora||b.max-a.max||b.n-a.n);
 for(const g of setores)g.itens.sort(maior);
 return {vencidas:vencidas.sort(maior),dentro:dentro.sort(maior),semMeta:semMeta.sort(maior),fila,setores};
}
// Usa a mesma régua do relatório de Entregas. Não usar conclusão de etapa,
// visita planejada, recebimento ou retirada como data de baixa do ERP.
function baixas220(baixas,fichas,hoje){
 const cartas=new Map(),porChave=new Map();
 const chave=o=>String(o?.numero??'').trim();
 const empresa=o=>String(o?.empresa??'').trim();
 for(const o of fichas){
  const id=chave(o);if(id)cartas.set(id,cartas.has(id)?null:o);
 }
 let semNumero=0;
 for(const o of baixas){
  const data=diaSlaValido(o?.data);
  if(data&&(data<hoje.slice(0,7)+'-01'||data>hoje))continue;
  const numero=chave(o);
  if(!numero){semNumero++;continue}
  const anterior=porChave.get(numero);
  if(anterior){
   if(o.previsao&&!diaSlaValido(o.previsao))anterior.invalida=true;
   if(data!==anterior.data||diaSlaValido(o.previsao)!==anterior.erp||empresa(o)!==anterior.empresa)anterior.ambigua=true;
   continue;
  }
  porChave.set(numero,{numero,data,empresa:empresa(o),erp:diaSlaValido(o.previsao),invalida:!!o.previsao&&!diaSlaValido(o.previsao)});
 }
 const noPrazo=[],atrasadas=[],semRegua=[];
 for(const o of porChave.values()){
  const f=cartas.get(o.numero);
  const compativel=f&&(!empresa(f)||!o.empresa||empresa(f)===o.empresa);
  o.previsao=o.ambigua||o.invalida?'':o.erp||(compativel?diaSlaValido(f.previsaoEntrega):'');
  if(!o.data||!o.previsao){semRegua.push(o);continue}
  o.dias=diasEntreSla(o.previsao,o.data);
  (o.dias>0?atrasadas:noPrazo).push(o);
 }
 const sla=slaEntregas([...porChave.values()]);
 return {sla,noPrazo,atrasadas:atrasadas.sort((a,b)=>b.dias-a.dias),semRegua,semNumero};
}
function listaEquipes220(s,hoje){
 const mapa=new Map(),os=new Map(s.os.map(o=>[o.id,o])),vistos=new Set();
 for(const e of s.equipesPlano208||[]){
  if(!e.id||e.simulado||e.ativo===false)continue;
  mapa.set(e.id,{...e,servicos:[]});
 }
 for(const v of s.saidas208||[]){
  const o=os.get(v.osId);
  if(!o||o.encerrada||o.finalizadaEm||o.cancelada||o.bloqueada||!v.id||vistos.has(v.id)||
     v.cancelada||v.aceite&&(!v.partida||v.retorno)||v.conferencia&&!v.conferencia.qtd&&v.retorno||!['instalacao','entrega'].includes(v.destino))continue;
  vistos.add(v.id);
  mapa.get(v.equipeId)?.servicos.push({o,v,apoio:false,retornoPendente:!!(v.partida&&!v.retorno)});
  if(v.equipeId!==v.apoioId)mapa.get(v.apoioId)?.servicos.push({o,v,apoio:true,retornoPendente:!!(v.partida&&!v.retorno)});
 }
 for(const e of mapa.values()){
  e.servicos.sort((a,b)=>String(a.v.data+a.v.inicio).localeCompare(String(b.v.data+b.v.inicio)));
  e.hoje=e.servicos.filter(l=>l.v.data===hoje);
 }
 return [...mapa.values()].sort((a,b)=>b.hoje.length-a.hoje.length||a.nome.localeCompare(b.nome,'pt-BR'));
}
function ordenarColuna220(original,comparar){
 if(comparar)return original.slice().sort(comparar);
 const ativo=t=>!t.revisar&&!['concluida','cancelada'].includes(t.estado);
 const ordem=posicoes219(original.filter(ativo).map(t=>({t})));
 let i=0;
 return original.map(t=>ativo(t)?ordem[i++].t:t);
}
function posicao211(s){
 const filas=new Map(),vistos=new Set(),linhas=[];
 for(const t of s.tarefas||[]){
  if(t.estado==='cancelada')continue;
  if(!filas.has(t.osId))filas.set(t.osId,[]);
  filas.get(t.osId).push(t);
 }
 function incluir(o,fora){
  const ref=o.erpId?'erp/'+o.erpId:o.origemId?'origem/'+o.origemId:'id/'+o.id;
  if(!o.id||vistos.has(ref))return;
  vistos.add(ref);
  if(o.encerrada||o.cancelada||o.bloqueada||o.finalizadaEm||!o.itens?.length)return;
  const tt=fora?[]:filas.get(o.id)||[];
  const feitos=new Set(tt.map(t=>t.itemId)),pendentes=o.itens.filter(i=>!feitos.has(i.id));
  const ok=t=>t.estado==='concluida'&&!t.revisar&&!t.pendente;
  const feitas=tt.filter(ok).length;
  if(!pendentes.length&&feitas===tt.length)return;
  const grupo=pendentes.length===o.itens.length?'sem':pendentes.length?'parcial':feitas?'andamento':'aguarda';
  const aguarda=tt.find(t=>!ok(t)&&t.motivo)?.motivo;
  const motivo=o.bloqueada?'Origem em revisão':fora?'Ainda fora do quadro':grupo==='sem'?'No quadro, sem roteiro':
   grupo==='parcial'?pendentes.length+' de '+o.itens.length+' itens sem roteiro':!o.liberada?'Aguarda liberação do PCP':
   aguarda||(!feitas?'Aguarda a primeira conclusão':feitas+' de '+tt.length+' etapas concluídas');
  const produto=i=>[i.contexto?.produto||i.nome,i.contexto?.modelo].filter(Boolean).join(' · ');
  const nomes=(pendentes.length?pendentes:o.itens).map(produto);
  linhas.push({o,fora,grupo,motivo,nomes,prazo:o.prazo,numero:o.numero,cliente:o.cliente,
   busca:normalizar([o.numero,o.cliente,...o.itens.map(produto),motivo].join(' '))});
 }
 for(const o of s.os)incluir(o,false);
 for(const o of candidatas(s))incluir(o,true);
 return ordenar211(linhas,'prazo-asc');
}
const podePainel211=(s,c)=>!!(s?.oficina210&&s.piloto&&!c?.posto&&(c?.pcp||c?.gestao));
// A fila de bloqueios é só de consulta e não dá permissão para abrir uma O.S.
const recente212=(em,agora)=>Number.isFinite(em)&&agora-em<=7200000&&em-agora<=60000;
function bloqueadas212(s,ctx){
 const fonte=s.fontes?.bloqueios212;
 if(!podePainel211(s,ctx)||!Array.isArray(fonte?.linhas)||!recente212(fonte.em,ctx.agora))return null;
 const prazos=new Map(contar211(s,ctx.agora)?.linhas.map(x=>[x.numero,x.prazo]));
 const vistos=new Set(),linhas=[];
 for(const l of fonte.linhas){
  if(!l||!/^\d{1,20}$/.test(l.numero)||![l.codigo,l.motivo,l.proximo].every(v=>typeof v==='string'&&v.trim()))return null;
  const {codigo,motivo,proximo}=l,numero=String(l.numero);
  if(vistos.has(numero))continue;
  vistos.add(numero);
  linhas.push({numero,codigo,motivo,proximo,prazo:prazos.get(numero)||'',busca:normalizar([numero,motivo,proximo].join(' '))});
 }
 return ordenar211(linhas,'prazo-asc');
}
function filtroMotivos212(lista){
 const motivos=new Map();
 for(const {codigo,motivo} of lista){
  const r=motivos.get(codigo)||{id:codigo,motivo,n:0};r.n++;motivos.set(codigo,r);
 }
 const itens=[...motivos.values()].sort((a,b)=>b.n-a.n||a.motivo.localeCompare(b.motivo,'pt-BR'));
 return '<select data-motivo212 aria-label="Filtrar por motivo">'+options([{id:'',nome:'Todos os motivos ('+lista.length+')'},
  ...itens.map(m=>({id:m.id,nome:m.motivo+' ('+m.n+')'}))],'')+'</select>';
}
function linhaBloqueada212({numero,prazo,motivo,proximo}){
 return '<article class="pt212-item"><div><b>O.S. '+h(numero)+'</b><small>'+(prazo?'Prazo '+h(dataCurta(prazo)):'Prazo indisponível')+'</small></div>'+
  '<div><small>Motivo</small><b>'+h(motivo)+'</b></div><div><small>Próximo passo</small>'+h(proximo)+'</div>'+
  '<button type="button" class="fx-btn fx-soft" aria-haspopup="dialog" aria-label="Ver bloqueio da O.S. '+h(numero)+'" data-fx="bloqueio221" data-key="'+h(numero)+'">Ver bloqueio <span aria-hidden="true">›</span></button></article>';
}
function produto221(i){
 return (i?.qtd==null?'Quantidade a conferir':i.qtd+' un.')+' · '+(i?.nome||'Item a conferir');
}
function componentes221(lista){
 if(!Array.isArray(lista)||!lista.length)return '';
 return '<details class="b221-kit" data-manter211="conjunto"><summary>Componentes do conjunto · '+lista.length+'</summary>'+
  '<ul>'+lista.map(i=>'<li>'+h(produto221(i))+'</li>').join('')+'</ul></details>';
}
function comparar221(titulo,itens){
 return '<section><h3>'+h(titulo)+' '+tag(itens.length)+'</h3>'+
  (itens.length?'<ol>'+itens.map(i=>'<li>'+h(produto221(i))+(i.agrupado?' '+tag('Agrupado','blue'):'')+componentes221(i.componentes)+'</li>').join('')+'</ol>':
  '<p>Sem itens nesta consulta.</p>')+'</section>';
}
function associacoes221(r,valores){
 const usados=new Set();
 return r.pares.map(({linha,opcoes},i)=>{
  const mubi=Number(valores[i]);
  if(!opcoes.includes(mubi)||!r.mubi[mubi-1])throw Error('Escolha o item do Mubi para cada linha indicada.');
  if(usados.has(mubi))throw Error('O mesmo item do Mubi foi escolhido duas vezes. Confira os vínculos.');
  usados.add(mubi);
  return {linha,mubi};
 });
}
function autoria221(a){
 return 'Quem · '+h(a.autor||'PCP')+(a.por?' · ID do RH '+h(a.por):'');
}
function detalhe221(r,ctx){
 const externa=r.podeSincronizar===false;
 const pronto=r.consultado===true&&r.podeDestravar===true&&typeof r.assinatura==='string'&&!!r.assinatura;
 const edita=!externa&&ctx.pcp&&!ctx.posto&&!ctx.design&&pronto;
 const trilha=!ctx.posto&&!ctx.design&&(ctx.gestao||ctx.pcp)?r.historico||[]:[];
 const vinculos=edita&&r.pares.length?'<details class="b221-vinculos"><summary>Corrigir vínculos · '+r.pares.length+'</summary><p>Associe cada item do PCP a um único item do Mubi.</p>'+
  r.pares.map(({linha,opcoes})=>campo('PCP '+linha+' · '+produto221(r.pcp[linha-1]),
   '<select required data-vinculo221><option value="">Escolha o item do Mubi</option>'+opcoes.map(j=>'<option value="'+h(j)+'">Mubi '+h(j)+' · '+h(produto221(r.mubi[j-1]))+'</option>').join('')+'</select>')).join('')+'</details>':'';
 return '<div class="fx-row fx-between"><b>'+h(r.cliente||'Cliente a conferir')+'</b><small>'+h(r.prazo?'Prazo '+dataCurta(r.prazo):'Prazo indisponível')+'</small></div>'+
  '<section class="b221-motivo"><strong>'+h(r.motivo)+'</strong><p>'+h(r.proximo)+'</p></section>'+
  '<div class="b221-sinc"><div>'+tag(r.consultado?'Mubi consultado':'Dados do painel',r.consultado?'mint':'blue')+
  '<small>'+(externa?'Corrija na origem antes de atualizar a carteira.':r.consultado?'Consulta individual, sem gravação.':'Consulte a origem antes de resolver.')+'</small></div>'+
  '<button type="button" class="fx-btn fx-soft" data-sinc221'+(externa?' hidden':'')+'>Sincronizar com Mubi</button></div>'+
  (r.aviso?'<p class="b221-nota">'+h(r.aviso)+'</p>':'')+
  '<div class="b221-compara">'+comparar221('PCP',r.pcp)+comparar221('Mubi',r.mubi)+'</div>'+
  '<small>Confira os produtos e as quantidades. A posição na lista não define o vínculo. Os JPGs por setor ficam nos cartões de etapa.</small>'+
  '<details class="b221-hist"><summary>Histórico de desbloqueios · '+trilha.length+'</summary>'+
  (trilha.length?trilha.map(x=>'<div class="fx-list"><b>'+autoria221(x)+'</b> · '+h(data(x.em))+'<p>'+h(x.justificativa)+'</p></div>').join(''):'<p>Nenhum desbloqueio registrado.</p>')+'</details>'+
  (!ctx.pcp||ctx.posto?'<p class="b221-nota">Somente o PCP pode destravar esta O.S.</p>':edita?
  '<form data-destravar221>'+vinculos+campo('Justificativa do desbloqueio','<textarea required minlength="8" maxlength="240" rows="2" name="justificativa" placeholder="Explique o que foi conferido (8 a 240 caracteres)"></textarea>')+
  '<div class="b221-acao"><small>Libera apenas o planejamento. Não altera a O.S. no Mubi nem inicia a produção.</small>'+sub('Destravar O.S.')+'</div></form>':
  '<div class="b221-acao"><small>'+(externa?'Bloqueio protegido. A correção depende da origem.':r.consultado?'Resolva a pendência indicada e consulte novamente.':'Sincronize para verificar se é possível destravar.')+'</small><button type="button" class="fx-btn" disabled>Destravar O.S.</button></div>');
}
function abrirBloqueio221(numero,el){
 const {s,ctx}=ui;
 if(!ctx||!bloqueadas212(s,ctx)?.some(l=>l.numero===numero)||!['quadro','central','carteira'].includes(rota))return;
 if(ocupado||fila.length)return aviso('Conclua o envio anterior antes de conferir esta O.S.');
 const d=raiz.querySelector('dialog');
 if(d.open)return;
 const stamp=geracao,autor=!demo&&modo==='gestao'?principal220():undefined;
 const versao=s.versao;
 d.innerHTML='<section class="b221"><header><div><small>Planejamento · Bloqueadas</small><h2 id="b221-titulo">O.S. '+h(numero)+'</h2></div>'+
  '<button type="button" class="fx-btn" data-fechar221>Voltar à lista</button></header>'+
  '<div class="b221-corpo"></div><div class="b221-status" role="status" aria-live="polite"></div></section>';
 const caixa=d.querySelector('.b221-corpo'),status=d.querySelector('.b221-status'),voltar=d.querySelector('[data-fechar221]');
 let gravando=false,lendo=false;
 const valido=()=>d.open&&caixa.isConnected&&stamp===geracao&&!raiz.hidden;
 const conferir=()=>{
  validarSessao220(stamp,autor);
  if(s!==ui.s||ui.ctx!==ctx||versao!==ui.s.versao||atraso)throw Error('O quadro mudou. Volte à lista e atualize antes de continuar.');
  if(navigator.onLine===false)throw Error('Sem conexão. Reconecte e tente novamente.');
 };
 const mensagem=(txt,erro=false)=>{
  status.textContent=txt;status.classList.toggle('b221-erro',erro);
  if(erro)status.scrollIntoView({block:'nearest'});
 };
 const impedir=e=>{if(gravando)e.preventDefault()};
 d.addEventListener('cancel',impedir);
 d.addEventListener('close',()=>d.removeEventListener('cancel',impedir),{once:true});
 voltar.onclick=()=>{if(!gravando)d.close()};
 aoFecharAtalho220(d,caixa,el);
 d.setAttribute('aria-labelledby','b221-titulo');
 d.showModal();d.scrollTop=0;
 async function consultar(consultarMubi){
  if(lendo||gravando||!valido())return;
  lendo=true;
  caixa.setAttribute('aria-busy','true');
  caixa.replaceChildren();
  mensagem(consultarMubi?'Consultando a O.S. no Mubi…':'Carregando o bloqueio…');
  try{
   conferir();
   const r=await request({op:'conferir221',numero,versao,consultar:consultarMubi});
   if(!valido())return;
   conferir();
   if(r.pares==null&&!r.podeDestravar)r.pares=[];
   if(r.numero!==numero||r.versao!==versao||!Array.isArray(r.pcp)||!Array.isArray(r.mubi)||!Array.isArray(r.pares))throw Error('Dados da O.S. indisponíveis. Atualize o quadro.');
   caixa.innerHTML=detalhe221(r,ctx);
   mensagem(consultarMubi?'Consulta concluída.':'');
   const sincronizar=caixa.querySelector('[data-sinc221]');
   sincronizar.onclick=()=>consultar(true);
   if(consultarMubi&&!sincronizar.hidden)sincronizar.focus({preventScroll:true});
   d.scrollTop=0;
   const form=caixa.querySelector('[data-destravar221]');
   if(!form)return;
   const editor=form.querySelector('.b221-vinculos');
   if(editor)editor.open=true;
   form.onsubmit=async e=>{
    e.preventDefault();
    if(gravando||lendo||!valido()||!form.isConnected||!ctx.pcp||ctx.posto)return;
    const salvar=form.querySelector('[type=submit]');
    let enviou=false;
    try{
     conferir();
     const justificativa=form.elements.justificativa.value.trim().replace(/\s+/g,' ');
     if(/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(justificativa))throw Error('Escreva a justificativa em uma linha, sem sinais de maior ou menor.');
     if(justificativa.length<8||justificativa.length>240)throw Error('Informe uma justificativa de 8 a 240 caracteres.');
     const vinculos=associacoes221(r,[...form.querySelectorAll('[data-vinculo221]')].map(a=>a.value));
     if(!confirm('Destravar a O.S. '+numero+' para planejamento?'+(vinculos.length?'\nConfira os vínculos selecionados antes de confirmar.':'')+'\nA justificativa e a autoria ficarão no histórico.'))return;
     conferir();
     gravando=true;enviou=true;
     salvar.disabled=sincronizar.disabled=voltar.disabled=true;
     mensagem('Confirmando o desbloqueio…');
     await executar({tipo:'os.destravar221',numero,assinatura:r.assinatura,justificativa,vinculos});
     if(!valido())return;
     d.close();
     const sem=conteudo.querySelector('.pt211-tile[data-key="sem"]');
     if(sem){
      abrirPendentes211('sem',sem);
      const q=sem.closest('.pt211').querySelector('#pt211-fila input');
      if(q){q.value=numero;q.oninput();q.focus()}
     }
     aviso('O.S. '+numero+' destravada para planejamento.');
    }catch(err){
     if(!valido())return;
     if(enviou){
      form.remove();
      mensagem(err.status&&err.status<500?err.message:'Confirmação indisponível. Atualize o quadro e confira o histórico antes de tentar de novo.',true);
     }else mensagem(err.message,true);
    }finally{
     gravando=false;sincronizar.disabled=voltar.disabled=false;
    }
   };
  }catch(e){
   if(!valido())return;
   mensagem(e.name==='TimeoutError'||e.name==='TypeError'?'Não foi possível consultar a O.S. Confira a conexão.':e.message,true);
   caixa.innerHTML='<button type="button" class="fx-btn">Tentar novamente</button>';
   caixa.firstElementChild.onclick=()=>consultar(consultarMubi);
  }finally{
   lendo=false;caixa.removeAttribute('aria-busy');
  }
 }
 consultar(false);
}
function painelTrabalho211(s,c){
 if(!podePainel211(s,c))return '';
 if(!Array.isArray(s.pedidos))return avisoVazio('Pedidos indisponíveis. Atualize para consultar a fila de planejamento.');
 const lista=posicao211(s);
 const blocos=trabalho211.map(([id,titulo,nota,path])=>{
  const n=id==='bloqueadas'?bloqueadas212(s,c)?.length:id==='todas'?lista.length:lista.filter(x=>x.grupo===id).length;
  return '<button type="button" class="pt211-tile" data-fx="pendentes211" data-key="'+id+'" aria-expanded="false" aria-controls="pt211-fila">'+
   '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg><span>'+titulo+'</span><strong>'+(n??'–')+'</strong><small>'+(n==null?'Dados indisponíveis':nota)+'</small></button>';
 }).join('');
 const revisar=s.os.filter(o=>o.bloqueada&&!o.encerrada&&!o.cancelada);
 const aviso=revisar.length?'<details class="origens220"><summary>Origem em revisão · '+revisar.length+' no quadro, fora do total a fazer</summary><p>A ficha atual não confirmou o vínculo com o pedido. Confira a origem antes de produzir.</p><div class="fx-row">'+
  revisar.map(o=>btn('Ver O.S. '+o.numero,'pend-quadro211',o.id,'fx-soft')).join('')+'</div></details>':'';
 return '<section class="pt211" aria-label="Serviços a fazer no PCP"><div class="pt211-total">'+blocos+'</div><div id="pt211-fila" hidden></div>'+aviso+'</section>';
}
function abrirPendentes211(id,botao){
 const {s,ctx}=ui;
 if(!podePainel211(s,ctx)||!['quadro','central','carteira'].includes(rota))return;
 const bloco=botao.closest('.pt211'),area=bloco?.querySelector('#pt211-fila'),tipo=trabalho211.find(x=>x[0]===id);
 if(!area||!tipo)return;
 const aberto=botao.getAttribute('aria-expanded')==='true';
 for(const b of bloco.querySelectorAll('.pt211-tile'))b.setAttribute('aria-expanded','false');
 area.hidden=aberto;area.replaceChildren();if(aberto)return;
 botao.setAttribute('aria-expanded','true');
 const bloqueio=id==='bloqueadas';
 const lista=bloqueio?bloqueadas212(s,ctx):posicao211(s).filter(x=>id==='todas'||x.grupo===id);
 const fecharLista='<button class="fx-btn" type="button" data-recolher211>Fechar lista</button>';
 const fechar=()=>{botao.click();botao.focus()};
 if(!lista){
  area.innerHTML='<div class="pt211-bar"><h2>Bloqueadas</h2>'+fecharLista+'</div>'+avisoVazio('Bloqueios indisponíveis. Atualize o quadro para consultar os motivos.');
  area.querySelector('[data-recolher211]').onclick=fechar;
  return;
 }
 const filtro=bloqueio?'<input type="search" aria-label="Buscar O.S. ou motivo" placeholder="O.S. ou motivo">'+filtroMotivos212(lista):
  '<input type="search" aria-label="Buscar pendências" placeholder="O.S., cliente ou produto">';
 const explicacao=bloqueio?'O.S. fora do total a fazer. Confira a causa antes de planejar. Consulta de '+data(s.fontes.bloqueios212.em)+'.':
  'Uma vez por O.S. com trabalho pendente no quadro ou disponível para planejar. O histórico e as ordens de consulta ficam em Todas as O.S.';
 area.innerHTML='<div class="pt211-bar"><h2>'+tipo[1]+'</h2>'+filtro+ordem211('Prazo mais próximo',!bloqueio)+fecharLista+'</div>'+
  '<p class="fx-muted">'+h(explicacao)+'</p>'+
  '<div class="pt211-list"></div><div class="fx-row fx-between"><small aria-live="polite"></small><div class="fx-row"><button class="fx-btn" type="button" data-ant211>Anterior</button><button class="fx-btn" type="button" data-prox211>Próxima</button></div></div>';
 const q=area.querySelector('input'),ordem=area.querySelector('[data-ordenar211]'),motivos=area.querySelector('[data-motivo212]'),ant=area.querySelector('[data-ant211]'),prox=area.querySelector('[data-prox211]');
 const lote=10;let ini=0;
 const renderLista=()=>{
  const termos=normalizar(q.value).split(/\s+/);
  const linhas=ordenar211(lista.filter(x=>(!motivos?.value||x.codigo===motivos.value)&&termos.every(t=>x.busca.includes(t))),ordem.value);
  area.querySelector('.pt211-list').innerHTML=linhas.slice(ini,ini+lote).map(bloqueio?linhaBloqueada212:({o,fora,motivo,nomes,grupo})=>{
   const roteiro=!o.bloqueada&&!o.liberada&&(grupo==='sem'||grupo==='parcial'||grupo==='aguarda');
   const acao=fora?(ctx.pcp?btn('Iniciar planejamento','os.abrir',o.id,'fx-soft'):btn('Ver caminhos','prever-caminho',o.id,'fx-soft')):
    btn(roteiro?'Ver roteiro':'Ver quadro',roteiro?'pend-roteiro211':'pend-quadro211',o.id,'fx-soft');
   return '<article><div><b>O.S. '+h(o.numero)+' · '+h(o.cliente)+'</b>'+(o.somentePlano221?tag('Só planejamento · aguarda ficha','gold'):'')+'<small>'+h(nomes.join(' / '))+'</small></div>'+
    '<div><b>'+h(motivo)+'</b><small>Prazo '+h(dataCurta(o.prazo))+'</small></div>'+acao+'</article>';
  }).join('')||avisoVazio(lista.length?'Nenhuma O.S. corresponde à busca.':'Nenhuma O.S. nesta situação.');
  area.querySelector('[aria-live]').textContent=linhas.length?(ini+1)+' a '+Math.min(ini+lote,linhas.length)+' de '+linhas.length+' O.S.':'0 O.S.';
  ant.disabled=ini===0;prox.disabled=ini+lote>=linhas.length;
  ant.hidden=prox.hidden=linhas.length<=lote;
 };
 q.oninput=ordem.onchange=()=>{ini=0;renderLista()};
 if(motivos)motivos.onchange=ordem.onchange;
 ant.onclick=prox.onclick=e=>{ini+=e.currentTarget===ant?-lote:lote;renderLista();area.scrollIntoView({block:'start'})};
 area.querySelector('[data-recolher211]').onclick=fechar;
 renderLista();
}

function contar211(s,agora){
 const c=s.fontes?.carteira211;
 if(!c||!Array.isArray(c.numeros)||!c.numeros.length||!recente212(c.em,agora))return null;
 const hoje=new Date(agora-10800000).toISOString().slice(0,10);
 const numeros=[...new Set(c.numeros.map(String))];
 const valida=d=>d===''||typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>'1900-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const datas=c.prazos&&recente212(c.prazosEm,agora)&&numeros.every(n=>valida(c.prazos[n]))?c.prazos:null;
 const situacoes=datas&&numeros.every(n=>['PRODUCAO','CONCLUIDO','PENDENTE','PAUSADO'].includes(c.situacoes?.[n]))?c.situacoes:null;
 const linhas=numeros.map(numero=>{
  const prazo=datas?.[numero]||'';
  // Conclusão de produção mantém a O.S. na carteira, mas fora do atraso.
  const vencida=!situacoes?'aguardando':situacoes[numero]==='CONCLUIDO'?'concluidas':'atrasadas';
  return {numero,prazo,faixa:!prazo?'sem':prazo<hoje?vencida:prazo===hoje?'hoje':'depois'};
 });
 const quantas=k=>linhas.filter(l=>l.faixa===k).length;
 return {linhas,em:c.em,prazosEm:datas?c.prazosEm:null,total:linhas.length,
  hoje:datas?quantas('hoje'):null,atrasadas:situacoes?quantas('atrasadas'):null,
  concluidas:situacoes?quantas('concluidas'):null,sem:datas?quantas('sem'):null};
}
let recorte211='';
function farol211(s,ctx){
 if(!s.oficina210||!s.piloto||ctx.posto||!(ctx.pcp||ctx.gestao))return '';
 const r=contar211(s,ctx.agora);
 if(!r)return '<div class="os211-sem">Carteira do Mubi indisponível</div>';
 const botao=(k,t,v)=>'<button type="button" data-fx="farol211" data-key="'+k+'" title="'+h(v==null?'Aguardando prazos e situações do Mubi':t+' · Mubi · '+data(k?r.prazosEm:r.em))+'" '+(v==null?'disabled':'')+'><strong>'+(v??'–')+'</strong><span>'+t+'</span></button>';
 return '<div class="os211-farol" role="group" aria-label="Carteira do Mubi">'+botao('','O.S. no Mubi',r.total)+botao('hoje','Hoje',r.hoje)+botao('atrasadas','Atrasadas',r.atrasadas)+'</div>';
}
function seletor211(s,ctx){
 if(ctx.posto)return '';
 if(rota==='prever-caminho'&&ctx.gestao)return farol211(s,ctx)+'<div class="os211-acoes">'+btn('Escolher outra O.S.','nova')+'</div>';
 const i=s.os.findIndex(o=>o.id===osId);
 const seta=(d,n)=>s.os.length>1?'<button type="button" class="os211-passo" aria-label="'+n+'" title="'+n+'" data-fx="passo211" data-key="'+d+'" '+(!s.os[i+d]?'disabled':'')+'>'+(d<0?'↑':'↓')+'</button>':'';
 const ordens=s.os.length?'<div class="os211-escolha">'+seta(-1,'O.S. anterior no quadro')+'<select aria-label="Ordem de serviço" data-order>'+options(s.os.map(o=>({id:o.id,nome:'O.S. '+o.numero+'  ·  '+(o.cliente||'Ordem de serviço')})),osId)+'</select>'+seta(1,'Próxima O.S. no quadro')+'</div>':'';
 const candidatasBtn=ctx.pcp?btn('＋ Planejar O.S.','nova','','fx-primary'):s.piloto&&ctx.gestao?btn('Ver candidatas','nova'):'';
 return farol211(s,ctx)+'<div class="os211-acoes">'+ordens+candidatasBtn+'</div>';
}
const numeros211=new Intl.Collator('pt-BR',{numeric:true});
const numero211=(a,b)=>numeros211.compare(String(a.numero||''),String(b.numero||''));
function ordenar211(lista,ordem){
 if(!ordem)return lista;
 const [campo,direcao]=ordem.split('-'),sinal=direcao==='desc'?-1:1;
 return lista.slice().sort((a,b)=>{
  if(campo==='prazo'){
   const dia=x=>/^\d{4}-\d\d-\d\d$/.test(x.prazo)?x.prazo:'';
   const x=dia(a),y=dia(b);
   if(!x||!y)return Number(!!y)-Number(!!x)||numero211(a,b);
   return x.localeCompare(y)*sinal||numero211(a,b);
  }
  return campo==='cliente'?String(a.cliente||'').localeCompare(String(b.cliente||''),'pt-BR')*sinal||numero211(a,b):numero211(a,b)*sinal;
 });
}
function ordem211(padrao,comCliente=true){
 return '<select aria-label="Ordenar O.S." data-ordenar211><option value="">'+padrao+'</option><option value="numero-desc">O.S. ↓ Maior número</option><option value="numero-asc">O.S. ↑ Menor número</option><option value="prazo-asc">Prazo ↑ Mais próximo</option><option value="prazo-desc">Prazo ↓ Mais distante</option>'+(comCliente?'<option value="cliente-asc">Cliente · A a Z</option><option value="cliente-desc">Cliente · Z a A</option>':'')+'</select>';
}
function correntes211(linhas,resumo){
 if(!resumo)return linhas.filter(o=>o.origem!=='consulta'&&!o.encerrada);
 const grupos=new Map();
 for(const o of linhas){
  const n=String(o.numero);
  if(!grupos.has(n))grupos.set(n,[]);
  grupos.get(n).push(o);
 }
 // O número identifica a linha no painel de prazos. Nunca autoriza um novo vínculo.
 return resumo.linhas.map(({numero,prazo,faixa})=>{
  const g=grupos.get(numero)||[];
  const o=g.length===1&&!g[0].cancelada&&!g[0].encerrada?g[0]:
   {numero,cliente:g.length?'Identificação a conferir':'Detalhes indisponíveis',origem:'consulta',produtos:[],busca:numero};
  return {...o,prazo,faixa};
 });
}
// O menu do perfil já foi filtrado pela aplicação. O rodapé e a lista ampliada
// usam os mesmos destinos e o comando nav já existente.
function navegacaoFluxo(menu,expandido=false){
 const icones={
  quadro:'M3 4h18v16H3zM9 4v16m6-16v16',
  carteira:'M4 7h16v13H4zM9 7V4h6v3M4 12h16M12 11v3',
  roteiro:'M4 5h16M4 12h16M4 19h16M8 3v4M15 10v4M9 17v4',
  central:'M3 6h18v15H3zM8 3v6M16 3v6M3 11h18M9 16l2 2 4-4',
  pranchas:'M3 4h18v16H3zM3 16l6-6 7 7 3-4 2 2M16 8h.01',
  setores:'M3 4h7v16H3zM10 4h11v8H10zM10 12h11v8H10z',
 };
 const curtos={carteira:'O.S.',central:'Planejar',pranchas:'JPGs'};
 const ativo=v=>v===rota||v==='central'&&(rota==='prever-caminho'||noPlano208()&&!menu.some(m=>m[0]===rota));
 const direto=menu.length>5?menu.slice(0,4):menu;
 const item=([v,l])=>{
  const icone=icones[v]||'M4 5h16v14H4zM4 10h16';
  return '<button type="button" aria-label="'+h(l)+'" title="'+h(l)+'" data-fx="nav" data-key="'+h(v)+'"'+(ativo(v)?' class="fx-selected" aria-current="page"':'')+'>'+
    '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icone+'"/></svg>'+
    '<span>'+h(expandido?l:curtos[v]||l)+'</span></button>';
 };
 if(expandido)return '<div class="fx-lista-telas">'+menu.map(item).join('')+'</div>';
 if(['configuracoes','acessos'].includes(rota)||!menu.length)return '';
 // O modelo inerte evita expor atalhos duplicados a leitores de tela.
 const mais=menu.length>5?'<button type="button" data-fx="mais-telas" aria-haspopup="dialog" class="'+
   (direto.some(([v])=>ativo(v))?'':'fx-selected')+'"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg><span>Mais</span></button>'+
   '<template data-lista-telas>'+navegacaoFluxo(menu,true)+'</template>':'';
 return '<nav class="fx-nav fx-navegacao-app" aria-label="Atalhos da produção">'+direto.map(item).join('')+mais+'</nav>';
}

function barraTitulo(){
 const {ctx,s}=ui;
 let menu=ctx.posto?[['quadro','Meu posto']]:ctx.pcp||ctx.gestao?[['quadro','Quadro'],['carteira','Todas as O.S.'],['roteiro','Roteiro'],['pranchas','JPGs e aprovação'],['materiais','Suprimentos'],['visitas','Instalação'],['metricas','Indicadores'],['historico','Histórico']]:[['pranchas',ctx.design?'JPGs do Design':'Aprovações']];
 if(mostraMapa())menu.push(['setores','Setores']);
 if(s.piloto)menu=menu.filter(([v])=>!['materiais','visitas'].includes(v));
 if(permitePlano208(s,ctx)){
  menu.splice(3,0,['central','Planejamento']);
  if(s.oficina210)menu.splice(5,0,['compras','Suprimentos'],['saidas','Instalação']);
 }
 return '<header class="fx-head"><div class="fx-wrap fx-row fx-between"><div class="fx-brand">'+(s.oficina210?'<img src="silk-compacto.webp" class="v210-brand" alt="">':'')+'impresilk <b>PCP</b>'+(window.PCPApp219?.botao?.()||'')+'</div>'+botoes220()+'<div class="fx-row">'+
 (demo?tag('Demonstração • dados fictícios','gold')+btn('Perfis','perfis'):s.piloto?tag('Piloto • Impressão e Acabamento','blue'):'')+ '<b>'+h(ctx.nome)+'</b>'+(podeCfg()?(cfg209?'':bc209('Configurações do sistema','inicio')):ctx.gestao?btn('⚙ Configurações','nav','acessos',rota==='acessos'?'fx-selected':''):'')+btn('Atualizar','atualizar')+btn(ctx.posto?'Trocar ID':'Sair','sair')+'</div></div></header>'+
 '<div class="fx-wrap"><div class="rede220" data-rede220 role="status" '+(fechouRede220?'':'hidden')+'>Dados da última leitura. Aguardando conexão para atualizar. '+btn('Consultar novamente','reler220')+'</div><div class="fx-sync" hidden>O quadro mudou. '+btn('Recarregar os dados','atualizar')+'</div>'+
 (fila.length?'<div class="fx-sync">Aguardando envio nesta sessão. '+btn('Tentar enviar','reenviar')+btn('Rever sem reenviar','desfazer-envio')+'</div>':'')+
 (geralAtivo219()?'<div class="fx-top geral219">'+cabecalho219(s,ctx)+'</div>':'<div class="fx-top fx-between fx-row"><div><small>PRODUÇÃO &nbsp; / &nbsp; '+h(ctx.funcao)+'</small><h1>'+(ctx.posto?'Meu trabalho':rota==='configuracoes'?'Configurações do sistema':rota==='acessos'?'Configurações':'Fluxo por setor')+'</h1></div>'+
 (rota==='configuracoes'?bc209('← Voltar ao trabalho','voltar'):rota==='acessos'?btn('Voltar ao quadro','nav','quadro','fx-primary'):seletor211(s,ctx))+
 '</div>')+navegacaoFluxo(menu)+'<main class="fx-main"></main><footer class="fx-footer">'+h(s.fontes?.origem||'PCP')+' · '+h(data(ctx.agora))+' · Revisão '+s.versao+'</footer></div>';
}
// Os atalhos leem só as colunas já visíveis para este perfil e filtro.
// Mudar a área de leitura nunca aciona uma etapa, nem escolhe máquina.

// Quadro de entrada. A preferência é do usuário neste aparelho. A ordem
// oficial vem do servidor, inclusive quando ninguém personalizou a tela.
let geral219=false,tv219=false,busca219='',chip219='',pref219={},mini219=null;
const ordens219=[['','Ordem do PCP'],['prioridade','Prioridade'],['prazo','Prazo mais próximo'],['antiga','Mais antigos'],['nova','Mais recentes'],['espera','Maior espera'],['atraso','Atrasados primeiro'],['maquina','Máquina e fila'],['material','Material'],['produto','Produto']];
const campos219=[['cliente','Cliente'],['vendedor','Vendedor'],['produto','Produto'],['quantidade','Quantidade e lote'],['medidas','Medidas e prazo'],['material','Material e cor'],['maquina','Máquina e tinta'],['operador','Responsável'],['tempo','Tempo no setor e espera'],['destino','Próximo destino'],['historico','Autoria e conferência'],['mini','Prévia do JPG aprovado']];
const chave219=()=>JSON.stringify(['pcp-painel-v219',ui.s.empresa,ui.ctx.id,ui.ctx.posto?'posto':ui.ctx.pcp?'pcp':'gestao']);
const geralAtivo219=()=>geral219&&!!(ui.ctx?.pcp||ui.ctx?.gestao)&&rota==='quadro'&&!ui.ctx?.posto&&!ui.ctx?.design;
const escopo219=()=>filaSetor||'geral';
const ordenacao219=()=>pref219.ordens?.[escopo219()]||'';
function normalizarPreferencias219(p,s,ctx){
 const setores=[...(s.oficina210||[]),...(s.setores214||[]),...(s.setores||[])].map(v=>v.id);
 const ordens=Object.fromEntries(['geral',...setores].filter(k=>ordens219.some(([id])=>id&&id===p?.ordens?.[k])).map(k=>[k,p.ordens[k]]));
 const ocultos=campos219.filter(([k])=>Array.isArray(p?.ocultos)?p.ocultos.includes(k):k==='mini').map(([k])=>k);
 const setor=!ctx.posto&&setores.includes(p?.setor)?p.setor:'';
 const maquina=p?.maquina&&(ctx.posto?s.maquinas:filas209(s))?.some(m=>m.id===p?.maquina&&(ctx.posto||postoMaquina(m)===setor))?p.maquina:'';
 return {setor,maquina,ordens,ocultos,vazias:p?.vazias===true,tamanho:['compacto','detalhado'].includes(p?.tamanho)?p.tamanho:'normal'};
}
function iniciar219(){
 let anterior=null;
 try{anterior=JSON.parse(localStorage.getItem(chave219()))}catch{}
 pref219=normalizarPreferencias219(anterior,ui.s,ui.ctx);
 geral219=!!(ui.s.oficina210&&ui.s.piloto&&!ui.ctx.posto&&(ui.ctx.pcp||ui.ctx.gestao));
 chip219='';busca219='';tv219=false;
 filaSetor=geral219?pref219.setor:'';
}
function salvarPreferencias219(p){
 pref219=normalizarPreferencias219(p,ui.s,ui.ctx);
 try{localStorage.setItem(chave219(),JSON.stringify(pref219))}
 catch{aviso('Preferência aplicada só nesta sessão. Este aparelho não permitiu salvar.')}
}
function painelPreferencias219(){
 const {s,ctx}=ui;
 const escopo=escopo219();
 const setores=ctx.posto?[]:opcaoSetores214(s);
 const titulo=filaSetor?localDoCartao(s,filaSetor):ctx.posto?'Meu posto':'Quadro geral';
 const cab=campo('Tamanho dos cartões','<select name="tamanho">'+options([{id:'compacto',nome:'Compacto'},{id:'normal',nome:'Normal'},{id:'detalhado',nome:'Detalhado'}],pref219.tamanho)+'</select>')+
  campo('Ordenar em '+titulo,'<select name="ordem">'+options(ordens219.map(([id,nome])=>({id,nome})),ordenacao219())+'</select>');
 const inicio=ctx.posto?'':campo('Abrir ao entrar','<select name="setor"><option value="">Quadro geral</option>'+options(setores,pref219.setor)+'</select>');
 const gerenciar=(podeColunas211(s,ctx)?btn('Ordem e nomes dos setores','colunas211','','fx-soft'):'')+
  (podeCfg()?bc209('Setores, processos e máquinas','inicio'):'');
 const d=raiz.querySelector('dialog');
 d.innerHTML='<form class="prefer219"><h2>Configurar quadro</h2><p>Suas preferências neste aparelho. Para mudar a prioridade de todos, use Organizar fila no setor com permissão de PCP.</p>'+
  '<div class="form219">'+cab+inicio+campo('Fixar máquina na abertura','<select name="maquina"></select>')+'</div>'+
  chk('vazias','Ocultar filas vazias',pref219.vazias)+
  '<fieldset><legend>Informações nos cartões</legend><div class="form219">'+campos219.filter(([k])=>!ctx.posto||!['vendedor','historico','operador'].includes(k)).map(([k,n])=>chk('campo',n,!pref219.ocultos?.includes(k),k)).join('')+'</div></fieldset>'+
  '<small>As opções usam apenas os campos disponíveis para seu acesso. Bloqueios e revisões continuam visíveis.</small>'+
  (gerenciar?'<div class="fx-row">'+gerenciar+'</div>':'')+
  '<footer>'+btn('Cancelar','fechar-dialogo')+sub('Aplicar')+'</footer></form>';
 const form=d.firstElementChild;
 const preencher=()=>{
  const ms=ctx.posto?s.maquinas:maquinasDoSetor(s,form.elements.setor.value);
  form.elements.maquina.innerHTML='<option value="">Todas</option>'+options((ms||[]).filter(m=>m.id),pref219.maquina);
  form.elements.maquina.disabled=!ms?.length;
 };
 preencher();
 if(!ctx.posto)form.elements.setor.onchange=preencher;
 for(const botao of form.querySelectorAll('[data-cfg],[data-fx=colunas211]'))botao.addEventListener('click',()=>d.close());
 form.onsubmit=e=>{
  e.preventDefault();
  const dados=new FormData(form),campos=dados.getAll('campo');
  salvarPreferencias219({ordens:{...pref219.ordens,[escopo]:dados.get('ordem')},ocultos:campos219.map(([k])=>k).filter(k=>!campos.includes(k)),vazias:dados.has('vazias'),setor:dados.get('setor'),maquina:dados.get('maquina'),tamanho:dados.get('tamanho')});
  fechar();render();
 };
 d.showModal();d.scrollTop=0;
}
function dados219(s,t,ordens){
 const os=ordens?.get(t.osId)||by(s.os,t.osId),item=by(os.itens,t.itemId),x=item.contexto||{};
 const txt=v=>typeof v==='string'?v.trim():'';
 const material=txt(x.material)||txt(item.material)||txt(t.material);
 return {os,item,produto:txt(x.produto)||txt(item.nome),vendedor:txt(os.vendedor?.nome)||txt(os.vendedor)||txt(x.vendedor),material,
  cor:txt(x.cor)||txt(item.cor)||txt(t.cor),operador:txt(by(s.pessoas,t.operadorId||t.pessoaId).nome),
  prazo:t.prazo||os.prazo||'',maquina:maquinaFila(t)};
}
function complemento219(s,t,posto){
 const x=dados219(s,t),lin=(k,v)=>v?'<small class="c219-'+k+'">'+h(v)+'</small>':'';
 return lin('cliente',x.os.cliente)+(!posto?lin('vendedor',x.vendedor&&'Venda · '+x.vendedor):'')+
  (!s.planejamento208||posto?lin('produto',x.produto):'')+
  lin('material',[x.material,x.cor].filter(Boolean).join(' · '))+(!posto?lin('operador',x.operador&&'Operação · '+x.operador):'');
}
function comparar219(s,chave,agora){
 const hoje=new Date(agora-10800000).toISOString().slice(0,10);
 const cache=new Map(),ler=t=>{
  if(!cache.has(t))cache.set(t,dados219(s,t));
  return cache.get(t);
 };
 const data=(a,b,dir=1)=>!a||!b?Number(!!b)-Number(!!a):dir*(a<b?-1:a>b?1:0);
 const texto=(a,b)=>a&&b?a.localeCompare(b,'pt-BR',{numeric:true}):Number(!!b)-Number(!!a);
 const atraso=(t,x)=>!!x.prazo&&x.prazo<hoje&&!concluiu214(t)&&t.estado!=='cancelada';
 return (a,b)=>{
  const x=ler(a),y=ler(b);
  switch(chave){
   case 'prioridade':return Number(!!b.prioridade)-Number(!!a.prioridade);
   case 'prazo':return data(x.prazo,y.prazo);
   case 'nova':case 'antiga':return data(a.tempo?.inicio,b.tempo?.inicio,chave==='nova'?-1:1);
   case 'espera':return (b.tempo?.espera||0)-(a.tempo?.espera||0);
   case 'atraso':return Number(atraso(b,y))-Number(atraso(a,x))||data(x.prazo,y.prazo);
   case 'maquina':return texto(x.maquina,y.maquina)||data(a.filaMaquina,b.filaMaquina);
   case 'material':return texto(x.material,y.material);
   case 'produto':return texto(x.produto,y.produto);
   default:return 0;
  }
 };
}
function corresponde219(s,t,q,chip,lote){
 if(chip==='prioridade'&&!t.prioridade)return false;
 if(chip==='abertas'&&concluiu214(t))return false;
 if(chip==='espera'&&!['espera','retrabalho'].includes(t.estado)&&!t.revisar)return false;
 if(!q)return true;
 let campo=lote?.campos.get(t);
 if(campo==null){
 const x=dados219(s,t,lote?.ordens);
 campo=normalizar([x.os.numero,x.os.cliente,x.produto,x.vendedor,x.cor,x.material,t.nome,x.item.contexto?.modelo,t.lote,nomeFila(by(filas209(s),x.maquina))].filter(Boolean).join(' '));
 lote?.campos.set(t,campo);
 }
 return normalizar(q).split(/\s+/).every(z=>campo.includes(z));
}
function ferramentas219(s,ctx){
 const atalho=(chave,nome)=>btn(nome,'recorte219',chave,chip219===chave?'fx-selected':'').replace('data-fx=', 'aria-pressed="'+(chip219===chave)+'" data-fx=');
 return '<div class="tools219"><input type="search" aria-label="Buscar nos cartões" placeholder="Buscar" title="O.S., cliente, produto, material ou vendedor" value="'+h(busca219)+'" data-busca219>'+
  '<div class="chips219">'+atalho('','Todos')+atalho('abertas','A fazer')+atalho('prioridade','Urgentes')+atalho('espera','Pendências')+'</div>'+
  (!ctx.posto&&geralAtivo219()&&!filaSetor?'<select data-setor aria-label="Abrir setor"><option value="">Setores</option>'+options(opcaoSetores214(s),'')+'</select>':'')+
  '<button type="button" class="fx-btn fx-soft" data-fx="pref219" aria-label="Configurar quadro" title="Configurar quadro">⚙<span> Configurar</span></button>'+
  '<button type="button" class="fx-btn filtro219" aria-label="Filtros e visualização" aria-expanded="'+!!chip219+'">Filtros'+(chip219?' •':'')+'</button>'+(!ctx.posto?btn(tv219?'Sair da TV':'Modo TV','tv219'):'')+'</div>';
}
function cabecalho219(s,ctx){
 return '<div class="cab219"><div><small>PRODUÇÃO</small><h1>Quadro da fábrica</h1></div>'+farol211(s,ctx)+
  '<div class="os211-acoes">'+(s.os.length?'<select data-order aria-label="Abrir O.S."><option value="">Todas as O.S.</option>'+options(s.os.filter(o=>!o.encerrada&&!o.cancelada).map(o=>({id:o.id,nome:'O.S. '+o.numero+' · '+(o.cliente||'Sem cliente')})),'')+'</select>':'')+
  (ctx.pcp?btn('＋ Planejar O.S.','nova','','fx-primary'):btn('Ver candidatas','nova'))+'</div></div>';
}

function limparMini219(){
 mini219?.disconnect();
 mini219=null;
 for(const n of conteudo?.querySelectorAll?.('[data-mini219]')||[])n.replaceChildren();
}
// Carregar apenas na área visível, conferindo o selo após a resposta. Sem cache de imagens.
function miniaturas219(el,indice){
 if(tv219||pref219.ocultos?.includes('mini')||typeof IntersectionObserver==='undefined'||!navigator.onLine)return;
 const sessaoAtual=geracao;
 const observer=mini219=new IntersectionObserver(async entradas=>{
  for(const e of entradas){
   const alvo=e.target;
   if(!e.isIntersecting||!alvo.isConnected||observer!==mini219)continue;
   observer.unobserve(alvo);
   const tarefa=indice.get(alvo.dataset.mini219);
   const foto=layouts211(ui.s,ui.ctx,tarefa).find(p=>p.aprovadas?.includes(tarefa.id)&&p.selos?.[tarefa.id]?.referencia);
   if(!foto)continue;
   try{
    const img=await createImageBitmap(await imagem(foto.id),{resizeWidth:360,resizeQuality:'medium'});
    try{
     if(observer!==mini219||!alvo.isConnected||sessaoAtual!==geracao)continue;
     const selo=foto.selos[tarefa.id].referencia;
     const rev=await ui.verificar(foto.id,tarefa.id,selo);
     if(observer!==mini219||!alvo.isConnected||sessaoAtual!==geracao||rev?.osId!==tarefa.osId||rev.itemId!==tarefa.itemId||
       rev.id!==foto.id||rev.versao!==foto.versao||rev.revisao!==foto.revisao||rev.grupo!==foto.grupo||
       !rev.aprovadas?.includes(tarefa.id)||rev.selos?.[tarefa.id]?.referencia!==selo)continue;
     const cv=document.createElement('canvas');cv.width=360;cv.height=154;
     const k=Math.min(360/img.width,154/img.height);
     cv.getContext('2d').drawImage(img,(360-k*img.width)/2,(154-k*img.height)/2,k*img.width,k*img.height);
     alvo.replaceChildren(cv,'Revisão '+foto.revisao+' · Abrir layout');alvo.hidden=false;
    }finally{img.close()}
   }catch{/* Continua disponível o botão Ver layout. */}
  }
 });
 for(const n of el.querySelectorAll('[data-cartao]'))miniatura220(n,indice,observer);
}
function miniatura220(n,indice,observer){
  const t=indice.get(n.dataset.cartao);
  if(!t||!layouts211(ui.s,ui.ctx,t).some(p=>p.aprovadas?.includes(t.id)&&p.selos?.[t.id]?.referencia))return;
  const preview=document.createElement('button');preview.type='button';preview.dataset.mini219=t.id;preview.dataset.fx='layout211';preview.dataset.key=t.id;
  preview.textContent='Prévia do layout';n.querySelector('.fx-layout211')?.before(preview);
  observer.observe(preview);
}
// As filas compridas mantêm o recorte completo em memória. Só o trecho
// exibido gera cartões e miniaturas. Sem requisição ou edição ao ver mais.
let lotes220=[];
const vistos220=new Map();
function cartoes220(lista,pintar=t=>cartao(t),familia=false){
 if(lista.length<=(ui.s?.tarefas?.length>160?8:24)||!ui.s?.piloto||ui.ctx?.posto||ui.ctx?.design||!['quadro','carteira','setores'].includes(rota))
  return lista.map(pintar).join('');
 const n=lotes220.push({lista,pintar,familia})-1;
 return '<template data-lote220="'+n+'"></template>';
}
// Reaproveitar só o trecho já desenhado da mesma leitura e na mesma ordem.
// A identidade do objeto impede reaproveitar a arte de outra revisão com o mesmo id.
function mesmoTrecho220(antes,depois,n,limite){
 if(!n||n!==Math.min(limite,depois.length))return false;
 for(let i=0;i<n;i++)if(antes[i]!==depois[i])return false;
 return true;
}
function filaLonga220(col,s,ctx,indice,ordenar,editar){
 const ancora=col.querySelector('template[data-lote220]');
 if(!ancora)return;
 const {lista,pintar,familia}=lotes220[Number(ancora.dataset.lote220)];
 const dados=!ordenar&&(!editar||familia)?lista:ordenarColuna220(lista,ordenar);
 const chave=[rota,filaSetor,filtro,emEtapas214,ancora.dataset.lote220,col.dataset.filaId||col.dataset.etapa214||col.dataset.destino||col.dataset.planejamento].join('|');
 const mais=document.createElement('button');
 mais.type='button';mais.className='fx-btn fx-soft mais220';
 ancora.after(mais);
 const lote={dados,familia,visiveis:new Set(),ancora,campos:new Map()};
 let filhos=[],mostrados=0,resultado=[],ultimaBusca='';
 function incluir(limite,focar){
  const primeiro=mostrados,fim=Math.min(resultado.length,limite);
  if(primeiro!==fim){
   const tpl=document.createElement('template');
   tpl.innerHTML=resultado.slice(primeiro,fim).map(pintar).join('');
   const novos=Array.from(tpl.content.children);
   ancora.before(tpl.content);
   filhos.push(...novos);
   if(mini219)for(const item of novos)miniatura220(item,indice,mini219);
   mostrados=fim;
   if(focar)requestAnimationFrame(()=>{
    if(novos[0]?.isConnected&&document.activeElement===mais)novos[0].querySelector('.fx-card')?.focus({preventScroll:true});
   });
  }
  mais.hidden=fim>=resultado.length;
  mais.textContent=(tv219?'Exibindo ':('Ver mais '+Math.min(24,resultado.length-fim)+' · '))+fim+' de '+resultado.length;
  mais.setAttribute('aria-label',mais.textContent+' em '+(col.querySelector('.fx-lane')?.firstElementChild?.textContent||'fila'));
 }
 mais.onclick=evento=>{
  if(!ancora.isConnected||s!==ui.s)return;
  incluir(mostrados+24,!evento.detail);
  vistos220.set(chave,{busca:ultimaBusca,n:mostrados});
 };
 lote.filtrar=(q,chip)=>{
  const anterior=resultado;
  ultimaBusca=JSON.stringify([q,chip]);
  resultado=!q&&!chip?dados:dados.filter(t=>corresponde219(s,t,q,chip,lote));
  lote.visiveis=new Set(resultado);
  col.dataset.total220=resultado.length;
  col.dataset.aberta220=resultado.some(t=>!concluiu214(t)&&t.estado!=='cancelada')?'1':'0';
  const visto=vistos220.get(chave);
  const limite=visto?.busca===ultimaBusca?visto.n:4;
  if(s===ui.s&&filhos.length===mostrados&&mesmoTrecho220(anterior,resultado,mostrados,limite)&&filhos.every(n=>n.parentNode===col)){
   incluir(limite,false);
   return resultado.length;
  }
  for(const el of filhos){
   const previa=el.querySelector('[data-mini219]');
   if(previa)mini219?.unobserve(previa);
   el.remove();
  }
  filhos=[];mostrados=0;
  incluir(limite,false);
  return resultado.length;
 };
 return lote;
}
function preparar219(el){
 if(!el?.querySelectorAll||!el.querySelector('.fx-trilhos')||!['quadro','carteira','setores'].includes(rota))return;
 const {s,ctx}=ui;
 const trilho=el.querySelector('.fx-trilhos');
 const colunas=Array.from(trilho.children).filter(c=>c.classList.contains('fx-col'));
 const indice=new Map(s.tarefas.map(t=>[String(t.id),t]));
 const ordem=ordenacao219();
 const compara=comparar219(s,ordem,ctx.agora||Date.now());
 const visor=document.createElement('section');visor.className='barra219';
 visor.innerHTML=ferramentas219(s,ctx)+'<small role="status" class="leitura219"></small>';
 const area=el.querySelector('.s214-top,.fx-maquinas')||trilho;
 area.before(visor);
 el.dataset.tamanho219=pref219.tamanho||'normal';
 el.dataset.ocultos219=(pref219.ocultos||[]).join(' ');
 const input=visor.querySelector('[data-busca219]');
 const mais=visor.querySelector('.filtro219');
 mais.onclick=()=>mais.setAttribute('aria-expanded',String(mais.getAttribute('aria-expanded')!=='true'));
 const conteudoVisivel=coluna=>[...coluna.children].filter(n=>n.hasAttribute('data-cartao')&&indice.has(n.dataset.cartao));
 for(const col of colunas){
  const blocos=conteudoVisivel(col);
  if(ordem&&blocos.length>1){
   const lista=blocos.slice().sort((a,b)=>compara(indice.get(a.dataset.cartao),indice.get(b.dataset.cartao)));
   const lugares=blocos.map(b=>{const p=document.createComment('posição');b.replaceWith(p);return p});
   lugares.forEach((p,i)=>p.replaceWith(lista[i]));
  }
 }
 const longas=new Map(),ordens220=lotes220.length?new Map(s.os.map(o=>[o.id,o])):null;
 for(const col of colunas){
  const lote=filaLonga220(col,s,ctx,indice,ordem?compara:null,s.piloto&&!ctx.design);
  if(lote){lote.ordens=ordens220;longas.set(col,lote)}
 }
 aplicarOrdem219(el,!ordem,longas);
 function filtrar(mover){
  let total=0,primeira=null;
  for(const col of colunas){
   const lote=longas.get(col);
   if(lote){
    const n=lote.filtrar(busca219,chip219);
    if(n&&!primeira)primeira=col;
    total+=n;
    const badge=col.querySelector('.fx-lane .fx-badge');
    if(badge)badge.textContent=n===lote.dados.length?String(n):n+' / '+lote.dados.length;
    const organizar=col.querySelector('.ordem219-abrir');
    if(organizar)organizar.hidden=n<2||tv219;
    const destino=col.matches('[data-maquina],[data-avanco]')&&(!!marcado||!!arrastando||ctx.posto);
    col.hidden=!!(!n&&!destino&&!col.querySelector('.fx-pedido')&&(pref219.vazias||busca219||chip219));
    continue;
   }
   const blocos=conteudoVisivel(col);
   const nada=!blocos.length;
   let n=0;
   for(const b of blocos){
    const t=indice.get(b.dataset.cartao);
    b.hidden=!corresponde219(s,t,busca219,chip219);
    if(!b.hidden){n++;if(!primeira)primeira=col}
   }
   total+=n;
   const badge=col.querySelector('.fx-lane .fx-badge');
   if(badge&&blocos.length)badge.textContent=n===blocos.length?String(n):n+' / '+blocos.length;
   const organizar=col.querySelector('.ordem219-abrir');
   if(organizar)organizar.hidden=n<2||tv219;
   const destino=col.matches('[data-maquina],[data-avanco]')&&(!!marcado||!!arrastando||ctx.posto);
   col.hidden=(!n&&!destino&&!col.querySelector('.fx-pedido')&&(pref219.vazias||!!busca219||!!chip219)&&(!nada||!col.matches('[data-maquina]')||!marcado));
  }
  visor.querySelector('.leitura219').textContent=(s.piloto&&geralAtivo219()?'Piloto · ':'')+(total?total+(total===1?' cartão':' cartões')+' · '+(ordens219.find(([k])=>k===ordem)?.[1]||'Ordem do PCP'):'Sem cartões neste recorte. Revise os filtros ou abra outra fila.');
  if(mover){
   el.querySelector('.fx-filas218')?.remove();conteudo.querySelector('.fx-pular218')?.remove();
   trilho.scrollLeft=0;
   atalhosToque218(el);
   if(primeira&&!trilho.scrollLeft)trilho.scrollLeft=Math.max(0,primeira.getBoundingClientRect().left-trilho.getBoundingClientRect().left-10);
  }
 }
 input.oninput=()=>{busca219=input.value;filtrar(true)};
 visor.filtrar220=()=>{
  for(const b of visor.querySelectorAll('[data-fx="recorte219"]')){
   const selecionado=b.dataset.key===chip219;
   b.classList.toggle('fx-selected',selecionado);
   b.setAttribute('aria-pressed',String(selecionado));
  }
  mais.textContent='Filtros'+(chip219?' •':'');
  filtrar(true);
 };
 filtrar(false);miniaturas219(el,indice);
}
function telaInicial219(s,ctx,el){
 const ordens=new Map(s.os.map(o=>[o.id,o]));
 const abertas=s.tarefas.filter(t=>{const o=ordens.get(t.osId);return o?.id&&!o.encerrada&&!o.cancelada&&!o.finalizadaEm&&!o.bloqueada&&t.estado!=='cancelada'});
 const corpo=quadro(abertas,null);
 el.innerHTML=(filaSetor?'':painelTrabalho211(s,ctx))+corpo;
}
function trocarPasso219(de,para){
 if(!caminho||caminho.paralelo||!Number.isInteger(de)||!Number.isInteger(para)||de===para||
    !caminho.passos?.[de]||!caminho.passos[para])return;
 const mover=lista=>{const copia=lista.slice();copia.splice(para,0,copia.splice(de,1)[0]);return copia};
 const passos=mover(caminho.passos);
 if(passos.some((x,i)=>i&&x===passos[i-1]))return aviso('Evite repetir uma operação seguida.');
 if(caminho.detalhes)caminho.detalhes=mover(caminho.passos.map((_,i)=>caminho.detalhes[i]||null));
 caminho.passos=passos;render();
}
function arrastePassos219(){
 let inicio=null;
 raiz.addEventListener('dragstart',ev=>{
  const item=ev.target.closest('[data-ordem-passo219]');
  if(!item)return;
  inicio={de:Number(item.dataset.ordemPasso219),pai:item.parentElement};
  ev.dataTransfer.setData('text/plain',String(inicio.de));ev.dataTransfer.effectAllowed='move';
 });
 raiz.addEventListener('dragover',ev=>{
  if(inicio&&ev.target.closest('[data-ordem-passo219]')?.parentElement===inicio.pai)ev.preventDefault();
 });
 raiz.addEventListener('drop',ev=>{
  const destino=ev.target.closest('[data-ordem-passo219]');
  if(!inicio||destino?.parentElement!==inicio.pai)return;
  ev.preventDefault();const de=inicio.de;inicio=null;
  trocarPasso219(de,Number(destino.dataset.ordemPasso219));
 });
 raiz.addEventListener('dragend',()=>{inicio=null});
}

// A ordenação usa somente referências de cartões que já passaram pelos filtros.
// O posto recebe apenas o rank relativo das próprias tarefas, nunca os IDs alheios.
function recorteOrdem219(s,coluna,indice,ordens){
 const visiveis=Array.from(coluna.children).filter(el=>el.dataset.cartao&&!el.hidden);
 const ativos=[];
 for(const el of visiveis){
  const t=indice.get(el.dataset.cartao),os=t&&ordens.get(t.osId);
  if(!os||os.encerrada||os.cancelada||t.revisar||['cancelada','concluida'].includes(t.estado))continue;
  ativos.push({el,t,os});
 }
 return ativos;
}
function posicoes219(ativos){
 const pos=t=>Number.isSafeInteger(t.posicao219)&&t.posicao219>0?t.posicao219:Number.MAX_SAFE_INTEGER;
 return ativos.slice().sort((a,b)=>pos(a.t)-pos(b.t));
}
function podeOrdenar219(s,ctx){
 return !!(s?.piloto&&s.ordemFilas219===true&&ctx?.pcp===true&&!ctx.posto&&!ctx.design);
}
function moverNaFila219(itens,de,para){
 if(!Number.isInteger(de)||!Number.isInteger(para)||!itens[de]||!itens[para]||de===para)return itens;
 const copia=itens.slice();
 copia.splice(para,0,copia.splice(de,1)[0]);
 return copia;
}
function aplicarOrdem219(el,manual=true,longas=new Map()){
 const {s,ctx}=ui;
 if(!manual||!s?.piloto||!el?.querySelectorAll||!ctx||ctx.design)return;
 const indice=new Map(s.tarefas.map(t=>[t.id,t])),ordens=new Map(s.os.map(o=>[o.id,o]));
 const edita=ctx.pcp===true&&!ctx.posto&&['quadro','carteira'].includes(rota);
 for(const coluna of el.querySelectorAll('.fx-col')){
  if(coluna.dataset.ordem219||coluna.querySelector('.s214-local'))continue;
  const lote=longas.get(coluna);
  if(lote?.familia)continue;
  const ativos=lote?lote.dados.filter(t=>!t.revisar&&!['cancelada','concluida'].includes(t.estado))
   .map(t=>({t,os:ordens.get(t.osId)})).filter(x=>x.os&&!x.os.encerrada&&!x.os.cancelada):recorteOrdem219(s,coluna,indice,ordens);
  if(ativos.length<2)continue;
  const setor=alvo210(ativos[0].t);
  if(!ctx.posto&&ativos.some(x=>alvo210(x.t)!==setor))continue;
  coluna.dataset.ordem219='1';
  const itens=posicoes219(ativos);
  if(!lote&&itens.some((x,i)=>ativos[i]!==x)){
   const lugares=ativos.map(({el})=>{
    const lugar=document.createComment('fila');
    el.replaceWith(lugar);return lugar;
   });
   lugares.forEach((lugar,i)=>lugar.replaceWith(itens[i].el));
  }
  if(!edita)continue;
  const nome=coluna.querySelector('.fx-lane > :first-child')?.textContent.trim()||'Setor';
  const botao=document.createElement('button');
  botao.type='button';botao.className='fx-btn fx-soft ordem219-abrir';
  botao.textContent='↕ Organizar fila';
  botao.setAttribute('aria-label','Organizar fila de '+nome);
  (lote?.ancora||itens[0].el).before(botao);
  if(!podeOrdenar219(s,ctx)){
   botao.onclick=()=>aviso('A ordem compartilhada aguarda a atualização do servidor.');
   continue;
  }
  const abrir=(de,para)=>{
   if(ocupado||atraso||fila.length||s.versao!==ui.s?.versao)return aviso('Atualize o quadro antes de organizar a fila.');
   const atuais=itens.filter(x=>lote?lote.visiveis.has(x.t):!x.el.hidden);
   if(atuais.length<2)return aviso('É preciso ter ao menos dois cartões visíveis para organizar.');
   editarOrdem219(atuais,nome,botao,atuais.indexOf(de),atuais.indexOf(para));
  };
  botao.onclick=()=>abrir();
  // Só interceptar o arraste da própria coluna. Entre máquinas e entre
  // setores permanecem as regras de distribuição e reprogramação.
  const tratar=e=>{
   if(!arrastando||versaoArraste!==s.versao)return;
   const de=itens.find(x=>x.t.id===arrastando);
   if(!de)return;
   const alvo=e.target.closest('[data-cartao]');
   const para=itens.find(x=>lote?x.t.id===alvo?.dataset.cartao:x.el===alvo);
   e.stopPropagation();
   if(!para||de===para)return;
   e.preventDefault();
   if(e.type==='dragover'){e.dataTransfer.dropEffect='move';return}
   terminarArraste();
   abrir(de,para);
  };
  coluna.addEventListener('dragover',tratar);
  coluna.addEventListener('drop',tratar);
 }
}
function editarOrdem219(ativos,nome,botao,de,para){
 const {ctx,s}=ui;
 if(!podeOrdenar219(s,ctx))return;
 const d=raiz.querySelector('dialog');
 if(d.open)return;
 const setor=alvo210(ativos[0].t);
 let ordem=moverNaFila219(ativos,de,para),arraste=-1,salvando=false,incerta=false;
 d.innerHTML='<section class="ordem219-editor"><header><small>ORDEM DO PCP</small><h2 id="ordem219-titulo">'+h(nome)+'</h2>'+
  '<p>Arraste ou use as setas. Ao salvar, os aparelhos atualizados seguirão esta ordem. Apenas estes cartões trocam de lugar no setor.</p></header>'+
  '<ol aria-label="Sequência dos cartões"></ol><p role="alert" hidden></p>'+
  '<footer><button type="button" class="fx-btn">Cancelar</button><button type="button" class="fx-btn fx-primary">Salvar ordem</button></footer></section>';
 const editor=d.firstElementChild,lista=editor.querySelector('ol'),erro=editor.querySelector('[role=alert]');
 const [cancelar,salvar]=editor.querySelectorAll('footer button');
 function pintar(foco=-1,acao='subir'){
  lista.innerHTML=ordem.map(({t,os},i)=>{
   const item=by(os.itens,t.itemId),rotulo='O.S. '+(os.numero||'sem número')+' · '+(t.nome||item.nome||'Etapa');
   const info=[os.cliente,item.nome||t.itemId,t.lote,t.prazo&&dataCurta(t.prazo)].filter(Boolean).join(' · ');
   const seta=(acao,simbolo,desabilitada)=>'<button type="button" class="fx-btn" data-passo="'+acao+'" aria-label="'+(acao==='subir'?'Subir ':'Descer ')+h(rotulo)+'"'+(desabilitada?' disabled':'')+'>'+simbolo+'</button>';
   return '<li draggable="true" data-i="'+i+'"><span>'+(i+1)+'</span><div><b>'+h(rotulo)+'</b><small>'+h(info)+'</small></div>'+
    seta('subir','↑',i===0)+seta('descer','↓',i===ordem.length-1)+'</li>';
  }).join('');
  salvar.disabled=incerta||ordem.every((x,i)=>x===ativos[i]);
  const linha=lista.children[foco];
  if(linha){
   const b=linha.querySelector('[data-passo="'+acao+'"]');
   (b.disabled?linha.querySelector('button:not(:disabled)'):b).focus({preventScroll:true});
   linha.scrollIntoView({block:'nearest'});
  }
 }
 function mover(i,j,acao){
  if(salvando)return;
  ordem=moverNaFila219(ordem,i,j);
  pintar(j,acao);
 }
 lista.onclick=e=>{
  const b=e.target.closest('[data-passo]');
  if(!b||b.disabled)return;
  const i=Number(b.closest('li').dataset.i);
  mover(i,i+(b.dataset.passo==='subir'?-1:1),b.dataset.passo);
 };
 lista.ondragstart=e=>{
  const linha=e.target.closest('li');
  if(!linha||salvando){e.preventDefault();return}
  arraste=Number(linha.dataset.i);
  e.dataTransfer.setData('text/plain',String(arraste));
  e.dataTransfer.effectAllowed='move';
 };
 lista.ondragover=e=>{if(arraste>=0&&e.target.closest('li'))e.preventDefault()};
 lista.ondragend=()=>{arraste=-1};
 lista.ondrop=e=>{
  const linha=e.target.closest('li');
  if(!linha||arraste<0)return;
  e.preventDefault();e.stopPropagation();
  const i=arraste;arraste=-1;
  mover(i,Number(linha.dataset.i));
 };
 cancelar.onclick=()=>{if(!salvando)fechar()};
 const impedir=e=>{if(salvando)e.preventDefault()};
 d.addEventListener('cancel',impedir);
 d.setAttribute('aria-labelledby','ordem219-titulo');
 d.addEventListener('close',()=>{
  d.removeEventListener('cancel',impedir);editor.remove();
  if(d.open)return;
  d.removeAttribute('aria-labelledby');
  if(botao.isConnected)botao.focus({preventScroll:true});
 },{once:true});
 salvar.onclick=async()=>{
  if(salvando||salvar.disabled)return;
  try{
   if(!podeOrdenar219(ui.s,ui.ctx)||s.versao!==ui.s.versao||ctx.id!==ui.ctx.id||atraso)throw Error('O quadro mudou. Feche e atualize antes de organizar novamente.');
   if(navigator.onLine===false)throw Error('Sem conexão. Reconecte e atualize o quadro antes de salvar.');
   salvando=true;
   cancelar.disabled=salvar.disabled=true;
   const ids=ordem.map(x=>x.t.id);
   await executar({tipo:'quadro.ordenar',setor,ids});
   if(editor.isConnected){
    fechar();
    const foco=Array.from(conteudo.querySelectorAll('[data-cartao]')).find(x=>x.dataset.cartao===ids[0]);
    foco?.scrollIntoView({inline:'nearest',block:'nearest'});
    foco?.querySelector('.fx-card')?.focus({preventScroll:true});
    aviso('Ordem salva. As etapas continuam no mesmo setor e máquina.');
   }
  }catch(err){
   salvando=false;cancelar.disabled=false;
   incerta=err.status===409||err.name==='TypeError'||err.name==='TimeoutError';
   salvar.disabled=incerta;
   erro.textContent=incerta?'Não foi possível confirmar. Feche e atualize o quadro antes de tentar novamente.':err.message;
   erro.hidden=false;
  }
 };
 pintar();d.showModal();
}

function filasComCartoes218(trilho,tarefas){
 const abertas=new Set(tarefas.filter(t=>!concluiu214(t)&&t.estado!=='cancelada').map(t=>String(t.id)));
 return Array.from(trilho.children).filter(c=>c.classList.contains('fx-col')).flatMap(coluna=>{
  if(coluna.hidden)return [];
  const itens=Array.from(coluna.querySelectorAll('[data-cartao]')).filter(el=>!el.hidden);
  const aberta=coluna.dataset?.total220!=null?coluna.dataset.aberta220==='1':itens.some(c=>abertas.has(c.dataset.cartao));
  const nome=coluna.querySelector('.fx-lane > :first-child')?.textContent.trim();
  return itens.length&&nome?[{coluna,nome,n:Number(coluna.dataset?.total220)||itens.length,aberta}]:[];
 });
}
function atalhosToque218(el){
 const trilho=el.querySelector?.('.fx-trilhos');
 if(!trilho?.children)return;
 const filas=filasComCartoes218(trilho,ui.s.tarefas);
 if(!filas.length)return;
 const topo=conteudo.querySelector('.os211-acoes')||conteudo.querySelector('.fx-top');
 if(!topo)return;
 const pular=document.createElement('button');
 pular.type='button';pular.className='fx-pular218';pular.textContent='Ver cartões ↓';
 topo.append(pular);
 const barra=document.createElement('div');
 barra.className='fx-filas218';
 barra.setAttribute('role','group');
 barra.setAttribute('aria-label','Filas com cartões');
 barra.innerHTML='<button type="button" aria-label="Fila anterior com cartões">‹</button>'+
  '<select aria-label="Ir à fila com cartões">'+filas.map(({nome,n},i)=>'<option value="'+i+'">'+h(nome)+' · '+n+'</option>').join('')+'</select>'+
  '<button type="button" aria-label="Próxima fila com cartões">›</button>'+
  '<button type="button" aria-label="Voltar ao topo">↑</button>';
 trilho.before(barra);
 if(tv219&&geralAtivo219()){trilho.inert=true;const resumo=el.querySelector('.pt211');if(resumo)resumo.inert=true}
 const [anterior,lista,proxima,voltar]=barra.children;
 let marcada;
 function marcar(i){
  marcada?.classList.remove('fx-fila218');
  marcada=filas[i].coluna;
  lista.selectedIndex=i;
  anterior.disabled=i===0;proxima.disabled=i===filas.length-1;
  marcada.classList.add('fx-fila218');
 }
 function alinhar(i){
  const primeiro=(Array.from(trilho.children||[]).find(c=>!c.hidden)||trilho.firstElementChild).getBoundingClientRect().left;
  trilho.scrollLeft=filas[i].coluna.getBoundingClientRect().left-primeiro;
 }
 function ir(i){
  if(!filas[i])return;
  marcar(i);alinhar(i);
  // Use o trilho como referência. A barra pode estar presa ao alto.
  raiz.scrollTop+=trilho.getBoundingClientRect().top-raiz.getBoundingClientRect().top-barra.offsetHeight;
 }
 pular.onclick=ev=>{ir(lista.selectedIndex);if(!ev.detail)lista.focus({preventScroll:true})};
 anterior.onclick=()=>ir(lista.selectedIndex-1);
 proxima.onclick=()=>ir(lista.selectedIndex+1);
 lista.onchange=()=>ir(lista.selectedIndex);
 voltar.onclick=()=>{raiz.scrollTop=0;(geralAtivo219()?conteudo.querySelector('[data-busca219]'):pular)?.focus({preventScroll:true})};
 const maquina=pref219.maquina;
 const fixa=maquina?filas.findIndex(f=>f.coluna.dataset?.filaId===maquina||ui.ctx?.posto&&[...f.coluna.querySelectorAll('[data-cartao]')].some(n=>by(ui.s.tarefas,n.dataset.cartao).maquinaId===maquina)):-1;
 const inicial=fixa>=0?fixa:Math.max(0,filas.findIndex(f=>f.aberta));
 marcar(inicial);
 if((barra.offsetHeight||geralAtivo219())&&!trilho.scrollLeft)alinhar(inicial);
 if(geralAtivo219()&&barra.offsetHeight&&!tv219&&(filaSetor||window.innerHeight<550)){
  requestAnimationFrame(()=>{
   if(!barra.isConnected||raiz.scrollTop>0||raiz.querySelector('dialog').open||raiz.querySelector('[data-busca219]')===document.activeElement)return;
   const topo=barra.getBoundingClientRect().top-raiz.getBoundingClientRect().top;
   const limite=Math.max(48,Math.min(244,window.innerHeight-384));
   if(topo>limite)raiz.scrollTop=topo-limite;
  });
 }
 // Ao deslizar, conservar a escolha quando mais de uma coluna couber no tablet.
 let pendente=false;
 if(trilho.ouvinte220)trilho.removeEventListener?.('scroll',trilho.ouvinte220);
 trilho.ouvinte220=()=>{
  if(pendente||!barra.offsetHeight)return;
  pendente=true;
  requestAnimationFrame(()=>{
   pendente=false;
   if(!trilho.isConnected)return;
   const r=trilho.getBoundingClientRect();
   const atual=filas[lista.selectedIndex].coluna.getBoundingClientRect();
   if(atual.left>=r.left&&atual.right<=r.right)return;
   let melhor=0,indice=-1;
   filas.forEach(({coluna},i)=>{
    const b=coluna.getBoundingClientRect();
    const visivel=Math.min(b.right,r.right)-Math.max(b.left,r.left);
    if(visivel>melhor){melhor=visivel;indice=i}
   });
   if(indice!==-1)marcar(indice);
  });
 };
 trilho.addEventListener('scroll',trilho.ouvinte220,{passive:true});
}
function render(){
 lotes220=[];
 if(ui.ctx?.design){rota='pranchas';tid=''}
 if(arrastando)terminarArraste();
 if(rota!=='pranchas')window.PCPPranchas?.limpar?.();
 const {s,ctx}=ui;if(!s)return;
 const trilho214=conteudo.querySelector('.s214-etapas');
 const anterior211=conteudo.querySelector('.pl211');
 const planoAnterior211=anterior211?{id:anterior211.dataset.plano211,abertas:[...anterior211.querySelectorAll('[data-manter211][open]')].map(d=>d.dataset.manter211),busca:anterior211.querySelector('[data-op-buscar211]')?.value}:null;
 limparMini219();
 if(!geralAtivo219())tv219=false;
 conteudo.classList?.toggle('modoTV219',tv219);
 conteudo.classList?.toggle('inicial219',geralAtivo219());
 conteudo.innerHTML=barraTitulo();
 const menu=conteudo.querySelector('.fx-nav'),atual=menu?.querySelector?.('.fx-selected');
 // Medir apenas depois de montar .fx-main, que também determina o tamanho da barra.
 if(atual)requestAnimationFrame(()=>{
  if(!menu.isConnected||!atual.isConnected)return;
  const largura=menu.clientWidth;
  if(largura&&menu.scrollWidth>largura)menu.scrollLeft=Math.max(0,atual.offsetLeft-menu.offsetLeft-(largura-atual.offsetWidth)/2);
 });
 const el=conteudo.querySelector('.fx-main'),o=by(s.os,osId),ts=s.tarefas.filter(t=>t.osId===osId);
 if(atraso)avisarRevisao();
 if(rota==='configuracoes'&&podeCfg()&&cfg209)return painelCentral209(el);
 if(s.piloto&&['visitas','materiais'].includes(rota))rota='quadro';
 if(mostraMapa()&&rota==='setores'){el.innerHTML=filaSetor?filaDaEmpresa():setoresTela();if(filaSetor){preparar219(el);atalhosToque218(el)}return}
 if(noPlano208()&&permitePlano208(s,ctx)){
  const pagina={central:painelGestao208,biblioteca:biblioteca208,compras:suprir208.tela,kits:painelKits,saidas:painelSaidas208,recursos:painelRecursos208};
  const novaBiblioteca=rota==='biblioteca'&&s.produtos209;
  el.innerHTML=(ctx.gestao&&!ctx.pcp?'<p class="fx-muted">Modo de consulta da Gestão. O PCP registra o planejamento.</p>':'')+'<nav aria-label="Planejamento" class="fx-stats fx-plano208">'+abasPlano208.map(([k,l])=>btn(l,'nav',k,k===rota?'fx-primary':'')).join('')+'</nav>'+
   (rota==='central'&&s.planoMaquinas&&o.id?trilha215.cabecalho(s,ctx,o)+'<div class="fx-row fx-between fx-plano-atalho"><b>O.S. '+h(o.numero)+' · '+h(o.cliente)+'</b>'+btn(o.liberada||o.encerrada?'Ver roteiro da O.S.':'Planejar máquinas e pintura','nav','roteiro','fx-soft')+'</div>':'')+(novaBiblioteca?'<div data-catalogo-leitura></div>':pagina[rota](s,ctx,o));
  if(novaBiblioteca)catalogoVisual209(el.querySelector('[data-catalogo-leitura]'));
  if(rota==='saidas'){el.querySelectorAll('[data-exp]').forEach(ajustarMembros208);saidaTela208.confirmadas210(el,o);vistas211.carregar(el,ctx);el.querySelectorAll('[data-exp]').forEach(box=>vistas211.atualizar(box,s))}
  if(rota==='recursos'&&s.elencoPCP211){
   const diaFrota=el.querySelector('[data-dia211]'),campos=[...el.querySelectorAll('[data-sim211]')];
   const simular=()=>{
    const d=diaFrota.value,op={dia:d};for(const c of campos)op[c.dataset.sim211]=c.value;
    el.querySelector('[data-frota211]').innerHTML=d?vistas211.quadroFrota(s,d,op):avisoVazio('Escolha o dia da frota.');
   };
   if(diaFrota){
    diaFrota.onchange=simular;
    for(const campo of campos)campo.oninput=simular;
    el.querySelector('[data-limpar211]').onclick=()=>{for(const campo of campos)campo.value='';simular()};
   }
  }
  return;
 }
 if(rota==='acessos'){el.innerHTML=acessos();return}
 if(['quadro','carteira'].includes(rota)&&filaSetor&&familia214(filaSetor)&&(!comSetores214(s)||!by(s.setores214,filaSetor).id))filaSetor='';
 if(geralAtivo219()){
  telaInicial219(s,ctx,el);preparar219(el);atalhosToque218(el);return;
 }
 if(rota==='carteira'&&!filaSetor&&s.piloto&&s.oficina210&&!ctx.posto&&(ctx.pcp||ctx.gestao)){
  el.innerHTML='<section data-carteira210></section>'+quadro(s.tarefas.filter(t=>!by(s.os,t.osId).encerrada),null);
  consultar210(el,s,ctx);preparar219(el);atalhosToque218(el);return;
 }
 if(rota==='nova'){
  el.innerHTML=nova();
  habilitarNova211(el,s);
  return
 }
 if(rota==='prever-caminho'&&ctx.gestao&&s.piloto&&s.catalogoCaminhos){
  const p=by(candidatas(s),tid);
  el.innerHTML='<div class="pl211-heading">'+barra('Prévia de planejamento',btn('Voltar ao quadro','nav','quadro'))+(p.id&&p.itens.length>1?campo('Item da O.S.','<select data-item>'+itensDoPedido209(p,p.itens)+'</select>'):'')+'</div>'+(p.id?previaPedido209(p):avisoVazio('Ordem indisponível. Atualize o quadro.'));
  manterPlano211(planoAnterior211);
  return;
 }
 if(!ctx.posto&&!o.id&&s.piloto&&(ctx.gestao||ctx.pcp)&&!['metricas','historico'].includes(rota)){
  el.innerHTML=painelTrabalho211(s,ctx)+painelEntrada(s,ctx);return;
 }
 if(!ctx.posto&&!o.id&&!['metricas','historico'].includes(rota)){el.innerHTML=painel(barra('Nenhuma ordem no seu escopo')+avisoVazio('Confira a fonte e as permissões. Sem registro validado, o quadro fica vazio.')+(ctx.pcp?btn('Planejar uma O.S.','nova','','fx-primary'):''));return}
 if(rota==='pranchas'){
  if(!tid)return window.PCPPranchas.render(el,ui,osId,tid);
  el.innerHTML='<div class="fx-row">'+btn('Voltar ao cartão','tarefa',tid)+'</div><section class="fx-destino"></section>';
  return window.PCPPranchas.render(el.lastChild,ui,osId,tid);
 }
 if(rota==='visitas')return window.PCPVisitas.render(el,ui,osId,visitaId);
 if(rota==='tarefa'){el.innerHTML=tarefa(by(s.tarefas,tid));return}
 if(ctx.posto){el.innerHTML=(s.piloto?[]:s.programacao||[]).map(v=>painel(barra(v.equipe+' · '+dataCurta(v.data),tag(v.inicio+' a '+v.fim))+'<b>'+h(v.local)+'</b><p>'+h([v.acesso,v.volumes,v.ferramentas].filter(Boolean).join(' · '))+'</p>')).join('')+barra('Serviços atribuídos',tag(s.tarefas.length+(s.tarefas.length===1?' cartão':' cartões')))+quadroPosto(s);preparar219(el);atalhosToque218(el);return}
 const views={quadro,carteira:()=>quadro(ui.s.tarefas.filter(t=>!by(ui.s.os,t.osId).encerrada),null),roteiro,materiais,metricas,historico};el.innerHTML=(rota==='quadro'&&!filaSetor?painelTrabalho211(s,ctx):'')+(rota==='roteiro'?trilha215.cabecalho(s,ctx,o):'')+(views[rota]||quadro)(ts,o);
 manterPlano211(planoAnterior211);
 if(['quadro','carteira'].includes(rota)){preparar219(el);atalhosToque218(el)}
 const atual214=el.querySelector?.('.s214-etapas');
 if(atual214?.dataset?.recorte214){
  const primeiro=atual214.querySelector('[data-cartao]')?.closest('.s214-etapa');
  if(trilho214?.dataset?.recorte214===atual214.dataset.recorte214)atual214.scrollLeft=trilho214.scrollLeft;
  else if(primeiro)atual214.scrollLeft=Math.max(0,primeiro.getBoundingClientRect().left-atual214.getBoundingClientRect().left-10);
 }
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
const maquinaFila=t=>t.maquinaPlanejadaId||t.maquinaId||'';
function rotuloProduzir(s,t){
 const id=maquinaFila(t),nome=id?nomeFila(by(filas209(s),id))||'Rever cadastro':'';
 // Só herdar a tinta quando a relação é direta e sem ambiguidade, dentro do item.
 const ligadas=t.tipoLetra&&!t.pintura?s.tarefas.filter(u=>u.osId===t.osId&&u.itemId===t.itemId&&u.setorId==='pintura'&&
  u.estado!=='cancelada'&&!u.conferencia&&(u.dependencias?.includes(t.id)||t.dependencias?.includes(u.id))):[];
 const tinta=t.pintura||(ligadas.length===1&&ligadas[0].pintura);
 return [nome?(t.maquinaPlanejadaId?'Planejada · ':'Máquina · ')+nome:'',t.tipoLetra,
  tinta?'Tinta · '+tinta.tipo+' · '+tinta.cor:t.setorId==='pintura'&&!t.conferencia?'Tinta a definir':''].filter(Boolean).join(' · ');
}
// Atalho de consulta do cartão. O servidor já filtra os JPGs e revalida cada imagem.
// Um destino diferente é apenas referência para o PCP e a Gestão.
function layouts211(s,ctx,t){
 if(!ctx?.id||!t?.id||!t.itemId||!t.osId||!by(s.os,t.osId).id)return [];
 return (s.pranchas||[]).filter(p=>p.osId===t.osId&&p.itemId===t.itemId&&
  (p.grupo===t.grupo&&(!s.piloto||p.grupo==='Produção')||
   s.piloto&&t.grupo===''&&!ctx.posto&&(ctx.gestao||ctx.pcp||ctx.design)&&
   p.grupo===(t.saida==='instalacao'?'Referência de instalação':'Referência de produção'))&&p.tarefas?.includes(t.id)&&
  (!ctx.posto||p.aprovadas?.includes(t.id)&&p.selos?.[t.id]?.referencia));
}
function referencias211(s,ctx,t){
 if(!ctx?.id||ctx.posto||!(ctx.pcp||ctx.gestao)||!t?.itemId)return [];
 return s.tarefas.filter(a=>a.id!==t.id&&a.osId===t.osId&&a.itemId===t.itemId&&a.estado!=='cancelada'&&layouts211(s,ctx,a).length);
}
function botaoLayout211(t,imagens=layouts211(ui.s,ui.ctx,t)){
 const n=imagens.length,ok=n&&imagens.every(p=>p.aprovadas?.includes(t.id)&&p.selos?.[t.id]?.referencia);
 return '<button type="button" class="fx-btn fx-layout211" data-fx="layout211" data-key="'+h(t.id)+'" aria-haspopup="dialog" aria-label="Ver layout de '+h(t.nome)+' · Item '+h(t.itemId)+'">'+
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 4-4 3 3 5-6 5 5"/></svg>Ver layout'+
  '<span class="'+(ok?'fx-mint':'')+'">'+(n?n+' JPG':'Sem JPG')+'</span></button>';
}
function verLayout211(id,origem=''){
 const {s,ctx}=ui,t=by(s.tarefas,id),ref=by(s.tarefas,origem);
 if(!t.id||!ctx?.id)return aviso('Atualize o quadro para consultar este cartão.');
 if(origem&&!referencias211(s,ctx,ref).some(a=>a.id===t.id))return aviso('Referência indisponível para este item.');
 const imagens=layouts211(s,ctx,t);
 if(!imagens.length){
  const outros=referencias211(s,ctx,t);
  const texto=ctx.posto?'Nenhum JPG aprovado disponível para este posto. Consulte o PCP.':
   outros.length?'Sem JPG nesta etapa. Consulte o mesmo item em outro setor. A aprovação vale somente para o destino indicado.':
   'Nenhum JPG disponível para esta etapa.'+(ctx.pcp?' Confira o item e os destinos em JPGs e aprovação.':'');
  return modal('<section class="fx-sem-layout211"><small>O.S. '+h(by(s.os,t.osId).numero)+' · Item '+h(t.itemId)+'</small><h2>Layout · '+h(t.nome)+'</h2><p>'+texto+'</p>'+
   outros.map(a=>'<button type="button" class="fx-btn" data-fx="referencia211" data-key="'+h(a.id)+'" data-origem="'+h(t.id)+'">'+h(localDoCartao(s,a.setorId))+' · '+h(a.nome)+'</button>').join('')+'</section>');
 }
 if(!navigator.onLine)return aviso('Conecte-se para consultar a revisão vigente.');
 if(!window.PCPPranchas?.abrir)return aviso('Atualize a página para abrir o visor de layouts.');
 // Reaproveita o visor com zoom, carimbo, navegação e retorno ao botão de origem.
 // A consulta da revisão não deve substituir a carteira por baixo do quadro.
 const gen=geracao;
 const visor={...ui,s:{...s,pranchas:imagens},verificar:async(pid,destino,selo)=>{
  const r=await request({op:'ler'});
  if(gen!==geracao||r.ctx.id!==ctx.id||r.s.empresa!==s.empresa||destino!==t.id)throw Error('Sessão alterada.');
  const atual=by(r.s.tarefas,t.id);
  const p=by(layouts211(r.s,r.ctx,atual),pid);
  if(!p.aprovadas?.includes(t.id)||p.selos?.[t.id]?.referencia!==selo)throw Error('A aprovação mudou. Atualize o cartão.');
  return p;
 }};
 window.PCPPranchas.abrir(visor,imagens[0],t.id);
 const dlg=document.querySelector('dialog.fx-jpg.jp-view[open]');
 if(dlg){
  const titulo=document.createElement('small');
  titulo.textContent=(origem?'Referência de outro destino · ':'')+'O.S. '+by(s.os,t.osId).numero+' · '+localDoCartao(s,alvo210(t))+' · '+t.nome;
  dlg.prepend(titulo);
 }
}
// Referência de leitura. Usa só sinais já disponíveis no cartão, sem inferir uma aprovação.
function etapaFicha212(t){
 const setor=t.setorId,area=alvo210(t),acao=normalizar(t.nome);
 const campo=setor==='instalacao'||t.grupo==='Instalação'||setor==='programacao';
 if(area==='conferencia'||campo&&(t.conferencia||acao==='conferir instalacao'))
  return 'Compare o resultado com o layout. Confira fotos, aceite ou ressalvas e eventual retorno.';
 if(t.conferencia)return 'Compare a peça com a revisão aprovada. Confira quantidade, acabamento, volumes e destino.';
 if(setor==='programacao'||campo&&/^(programar instalacao|liberar saida|programar saida|saida de equipe|saida da equipe)\b/.test(acao))
  return 'Confirme horário, endereço e acesso com o cliente. Confira equipe, veículo, carga, ferramentas e liberação da saída.';
 if(campo)return 'Confira o layout de instalação, a superfície, a fixação prevista, o acesso e as autorizações aplicáveis.';
 if(setor==='triagem'&&(t.saida==='retirada'||acao==='aguardar retirada pelo cliente'))return 'Confira item, volumes e identificação de quem retira. Verifique o comprovante da retirada.';
 if(setor==='entrega')return 'Confira volumes, destino e comprovante de entrega ao cliente.';
 if(setor==='compras')return 'Compare material e quantidade do pedido com o estoque e o prazo do fornecedor.';
 if(setor==='recebimento')return 'Compare o material recebido, a quantidade e eventuais avarias com o pedido.';
 if(setor==='eletrica'||t.operacao209==='teste-eletrico'&&area==='letras')
  return 'Confira a iluminação prevista da placa e das letras separadamente. Verifique os testes antes e depois do fechamento.';
 if(setor==='acm')return 'Confira a espessura da chapa, cor, dobras, juntas e fixação previstas no projeto.';
 if(setor==='externo')return 'Confira as bordas, a proteção e o acabamento especificado para a peça.';
 switch(area){
  case 'comercial':return 'Confira produto, modelo, quantidades, medidas, prazo e destino do pedido.';
  case 'projetos':case 'arte':case 'design':return 'Compare medidas, unidades e arte com o pedido. Confira a revisão do layout e o setor de destino.';
  case 'pcp':return 'Confira roteiro por item, materiais, recursos, prazo e destino final.';
  case 'suprimentos':case 'estoque':return 'Confira materiais, quantidades e reservas da O.S. Para saída externa, revise ferramentas e fixadores.';
  case 'expedicao':return 'Confira peças, proteção, volumes numerados, acessórios e destino da carga.';
  case 'impressao':case 'recorte':
   return setor==='recorte'||t.usoRecurso==='recorte'||/^(recortar|meio-corte|separar as cartelas)\b/.test(acao)?
    'Compare o contorno e o tipo de corte com a arte. Confira quantidade e separação das peças.':
    'Compare o layout de produção com o item. Confira revisão, medidas, material, cor e quantidade.';
  case 'acabamento':return 'Confira medidas finais, bordas, proteção e acabamento conforme a ficha de produção.';
  case 'router':return 'Compare o plano de corte com material, espessura, medidas e quantidade de peças.';
  case 'uv':return 'Confira a arte de personalização, a posição na peça, o material e a quantidade.';
  case 'corpo':return 'Confira material, profundidade, laterais e união das peças de cada letra.';
  case 'montagem-letras':return 'Confira letras e quantidades por grupo, face, fundo, laterais, acabamento e gabarito de fixação.';
  case 'letras':return 'Compare os componentes com o projeto. Confira encaixe, acabamento e fixação do conjunto.';
  case 'portas':return 'Confira encaixe, alinhamento e ferragens previstas para o conjunto.';
  case 'pintura':return 'Compare o tipo de tinta e a cor com a amostra. Confira cobertura e secagem.';
  case 'acrilicos':return 'Confira espessura, cor, transparência e acabamento das bordas.';
  case 'serralheria':return 'Compare perfis, medidas, suportes e pontos de fixação com o projeto.';
  default:return 'Confira o item da O.S., as medidas, a quantidade e o destino da peça.';
 }
}
function ficha212(t){
 const motivo=String(t.motivo||'');
 let foco='';
 if(t.estado==='retrabalho'||t.refazer||t.revisar||t.corrigido)foco='Identifique a peça e o motivo da correção. Confira o resultado da reinspeção.';
 else if(t.estado==='espera'){
  if(motivo==='Aguarda JPG aprovado para este posto'||t.estadoPrancha==='Aguardando aprovação'||t.estadoPrancha==='Falta prancha')
   foco='Confira a revisão do JPG e a aprovação para este posto.';
  else if(motivo.startsWith('Falta material de ')||t.faltasPlano)foco='Confira a quantidade separada pelo almoxarifado.';
  else if(motivo==='Programar e liberar a saída')foco='Confirme agenda, equipe, veículo e liberação da saída.';
  else if(motivo.startsWith('Aguarda '))foco='Confira a pendência da etapa anterior.';
  else if(motivo==='Aguardando liberação pelo PCP'||motivo==='PCP deve liberar o roteiro')foco='Confira a liberação com o PCP.';
  else if(motivo==='Máquina indisponível'||motivo==='Escolher uma máquina compatível'||t.maquinaPlanejadaId)
   foco='Confira a disponibilidade da máquina e a habilitação do operador.';
 }
 return '<details class="fx-ficha212"><summary>O que conferir</summary>'+(foco?'<p>'+h(foco)+'</p>':'')+'<p>'+h(etapaFicha212(t))+'</p></details>';
}
// O servidor informa a situação desta etapa. O detalhe não confere liberação nem aciona o cartão.
const filaPendente213=(t,ctx)=>t.estado==='fila'&&!ctx?.posto&&(ctx?.gestao||ctx?.pcp)&&['pendente','revisao'].includes(t.liberacao213?.estado);
function liberacaoCartao213(t,ctx){
 const l=t.liberacao213;
 if(!l||ctx?.posto||!(ctx?.gestao||ctx?.pcp)||!['concluida','pendente','liberada','revisao'].includes(l.estado))return '';
 const textos=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x.trim());
 if(!textos(l.faltas)||!textos(l.proximas))return '';
 const faltas=[...new Set(l.faltas.map(x=>x.trim()))],proximas=l.proximas;
 const pendente=l.estado==='pendente'||l.estado==='revisao';
 if((!pendente&&faltas.length)||(l.estado==='pendente'&&!faltas.length))return '';
 const titulo={concluida:'Etapa concluída',liberada:'Sem pendências',revisao:'Em revisão',
  pendente:faltas.length===1?'1 pendência':faltas.length+' pendências'}[l.estado];
 const destinos=proximas.length===1?'1 destino':proximas.length+' destinos';
 const lista=(nome,itens)=>itens.length?'<div class="fx-lib213-lista"><b>'+nome+'</b><ul>'+
  itens.map(x=>'<li>'+h(x)+'</li>').join('')+'</ul></div>':'';
 const extra=lista('Outras pendências',faltas.slice(1))+lista(proximas.length===1?'Próxima etapa':'Próximas etapas',proximas);
 const cab='<span class="fx-lib213-titulo"><b>'+titulo+'</b>'+(proximas.length?'<span>'+destinos+'</span>':'')+'</span>'+
  (faltas.length?'<span class="fx-lib213-motivo">'+h(faltas[0])+'</span>':'');
 const atributos=' class="fx-lib213" data-estado="'+l.estado+'"';
 return extra?'<details'+atributos+'><summary>'+cab+'</summary>'+extra+'</details>':'<div'+atributos+'>'+cab+'</div>';
}
// Histórico da O.S. O acesso de posto recebe exclusivamente sua tarefa e seus JPGs.
const trilha215=(()=>{
 const pode=ctx=>ctx&&!ctx.posto&&!ctx.design&&(ctx.gestao||ctx.pcp);
 const lista=xs=>Array.isArray(xs)?xs:[];
 const fp=(s,id)=>{
  const encontrados=lista(s.pessoas).filter(p=>p.id===id);
  return encontrados.length===1?encontrados[0]:null;
 };
 const nome=(s,m)=>m?.por?(m.nome||fp(s,m.por)?.nome||'Pessoa sem identificação atual'):'Sem registro';
 const assinada=(m,por,em)=>m?.por?m:por?{por,em}:null;
 function planejamento(s,o){
  if(o.planejamento215?.por)return o.planejamento215;
  // Eventos antigos sem O.S. não permitem associar a assinatura por horário ou posição.
  const a=lista(s.historico).filter(e=>e.acao==='os.abrir'&&o.id&&e.osId===o.id&&e.em===o.criada&&e.por);
  return a.length===1?{por:a[0].por,em:a[0].em}:null;
 }
 const liberou=o=>assinada(o.liberacao215,o.liberadaPor,o.liberadaEm);
 const conclusao=t=>t.conclusao215||t.corrigido||assinada(null,t.por,t.reinspecao?null:t.fim);
 const reinspecao=t=>t.reinspecao215||t.reinspecao;
 const mesmoItem=(a,b)=>a.osId===b.osId&&a.itemId===b.itemId;
 const setor=(s,t)=>by(s.quadro211,t.area210||t.setorId).titulo||by(s.destinosJPG215,t.area210||t.setorId).nome||
  by(s.destinosQuadro,t.setorId).nome||by(s.setores,t.setorId).nome||t.setorId||'Setor';
 function revisoes(s,t){
  return s.tarefas.filter(a=>a.conferencia&&a.estado!=='cancelada'&&mesmoItem(a,t)&&lista(a.dependencias).includes(t.id));
 }
 function pessoa(s,m){
  if(!m?.por)return '';
  let foto='';
  if(fp(s,m.por)&&typeof pessoasRH==='function'){
   const candidatas=lista(pessoasRH()).filter(p=>p.id===m.por&&p.ativo!==false);
   if(candidatas.length===1)foto=candidatas[0].foto;
  }
  return /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(foto||'')?
   '<img alt="" src="'+h(foto)+'" width="32" height="32">':'<i aria-hidden="true">'+h(nome(s,m).trim().charAt(0).toUpperCase())+'</i>';
 }
 function assinatura(s,rotulo,m,vazio='',quando=null){
  return '<span class="t215-firma">'+pessoa(s,m)+'<span><small>'+h(rotulo)+'</small><b>'+h(m?.por?nome(s,m):vazio||'Sem registro')+'</b>'+
   (m?.em||quando?'<small>'+h(data(m?.em||quando))+'</small>':'')+'</span></span>';
 }
 function cabecalho(s,ctx,o){
  if(!pode(ctx)||!o?.id)return '';
  return '<section class="t215-base" data-planejamento215>'+assinatura(s,'Planejamento iniciado por',planejamento(s,o),'Sem registro',o.criada)+
   assinatura(s,'Roteiro liberado por',liberou(o),o.liberada?'Sem registro':'Ainda não liberado',o.liberadaEm)+
   btn('Histórico da O.S.','trilhaOS215',o.id,'fx-soft')+'</section>';
 }
 const linha=(r,v)=>'<div><span>'+h(r)+'</span><b>'+h(v)+'</b></div>';
 function resumo(s,ctx,t){
  if(!pode(ctx)||!t?.id)return '';
  const o=by(s.os,t.osId),p=planejamento(s,o),a=conclusao(t),conf=revisoes(s,t);
  const pendente=t.pendente?'Aguardando reconferência':t.estado==='concluida'?'Sem registro':'Em aberto';
  return '<div data-resumo215 class="t215-card">'+linha('Planejado por',nome(s,p))+
   linha(t.conferencia?'Conferido por':reinspecao(t)||t.corrigido?'Corrigido por':'Finalizado por',a?nome(s,a):pendente)+
   (reinspecao(t)?linha('Reconferido por',nome(s,reinspecao(t))):t.corrigido?linha('Reconferência','Pendente'):'')+
   (conf.length?linha('Conferido por',[...new Set(conf.map(k=>k.estado==='concluida'?nome(s,conclusao(k)):'Pendente'))].join(' · ')):'')+
   btn('Histórico da O.S.','trilha215',t.id,'fx-link')+'</div>';
 }
 function arquivos(m){
  const jpgs=lista(m?.jpgs);
  return !jpgs.length?'':'<p>JPGs desta passagem · '+jpgs.map(j=>h(j.nome)+' · rev. '+h(j.revisao)+(j.referencia?' ✓':'')).join(' / ')+'</p>';
 }
 function etapa(s,t,aberta){
  const a=conclusao(t),r=reinspecao(t),p=fp(s,t.pessoaId),m=a?.nomeMaquina||by(s.maquinas,t.maquinaId).nome;
  const destino=a?.proximas?a.proximas.map(x=>x.nome):lista(t.destino);
  const tempos=t.tempo||{},status=t.revisar?'Revisão pendente':t.pendente?'Em correção':t.retrabalho?'Retrabalho':
   ({concluida:'Concluída',fila:'Liberada',espera:'Em espera',prevista:'Prevista',cancelada:'Cancelada'})[t.estado]||'A confirmar';
  const ocorrencias=lista(t.passagens).map(k=>k.ocorrencia).concat(t.retrabalho).filter(Boolean);
  const conf=revisoes(s,t);
  return '<details class="t215-etapa" '+(aberta?'open':'')+'><summary>'+h(setor(s,t))+' · '+h(t.nome)+' '+tag(status,t.revisar||t.pendente||t.retrabalho?'gold':t.estado==='concluida'?'mint':'gray')+'</summary>'+
   '<p>'+h([m,p?'Atribuído a '+p.nome:'',t.lote?'Lote '+t.lote:''].filter(Boolean).join(' · '))+'</p>'+
   '<p>'+(tempos.inicio!=null?'Entrada '+h(data(tempos.inicio))+' · '+tempo(tempos.setor)+' no setor, incluindo '+tempo(tempos.acumulada)+' de espera':'Sem entrada registrada')+'</p>'+
   (t.motivo?'<p>'+h(t.motivo)+'</p>':'')+
   ocorrencias.map(x=>'<div class="t215-ocorrencia">'+assinatura(s,'Retrabalho apontado por',x.registro215||x)+
    '<p>'+h([x.motivo,x.causa].filter(Boolean).join(' · '))+'</p>'+arquivos(x.registro215)+
    (x.analista?assinatura(s,'Tratativa do PCP',{por:x.analista}):'')+'</div>').join('')+
   '<div class="t215-firmas">'+assinatura(s,t.conferencia?'Conferido por':r||t.corrigido?'Corrigido por':'Finalizado por',a,t.estado==='concluida'?'Sem registro':'Ainda não concluído')+
   (r||t.corrigido?assinatura(s,'Reconferido por',r,'Pendente'):'')+
   conf.map(k=>assinatura(s,k.nome+' · conferido por',k.estado==='concluida'?conclusao(k):null,k.estado==='concluida'?'Sem registro':'Pendente')).join('')+'</div>'+
   arquivos(a)+(destino.length?'<p>Próxima etapa · '+h(destino.join(' / '))+'</p>':'')+'</details>';
 }
 function mostrar(s,ctx,o,alvo){
  if(!pode(ctx)||!o?.id)return '';
  const itens=[...lista(o.itens)].sort((a,b)=>Number(b.id===alvo?.itemId)-Number(a.id===alvo?.itemId));
  const planos=lista(s.controles214).filter(x=>x.osId===o.id);
  return '<section data-trilha215 class="t215-modal"><small>HISTÓRICO DA O.S. '+h(o.numero)+'</small><h2>'+h(o.cliente)+'</h2><p>Prazo '+h(dataCurta(o.prazo))+' · Horário de Brasília</p>'+
   '<div class="t215-firmas">'+assinatura(s,'Planejamento iniciado por',planejamento(s,o),'Sem registro',o.criada)+
   assinatura(s,'Roteiro liberado por',liberou(o),o.liberada?'Sem registro':'Pendente',o.liberadaEm)+'</div>'+
   itens.map(i=>{
    const etapas=s.tarefas.filter(t=>t.osId===o.id&&t.itemId===i.id);
    return '<h3>'+h(i.nome)+' · '+h(i.qtd)+' un.</h3>'+
     (etapas.map(t=>etapa(s,t,t.id===alvo?.id)).join('')||'<p>Roteiro ainda sem etapas.</p>')+
     planos.filter(x=>x.itemId===i.id).map((x,n)=>'<details class="t215-etapa"><summary>Instalação · visita '+(n+1)+'</summary><p>Registros do PCP no acompanhamento da visita</p><div class="t215-firmas">'+
      [['antes','Pré-conferência'],['inicio','Início'],['fim','Término'],['depois','Conferência final']].map(([k,label])=>assinatura(s,label,x[k],'Pendente')).join('')+'</div>'+
      (x.depois?'<p>Qualidade '+h(x.qualidade)+'/5 · '+(x.retorno?'Retorno necessário':'Sem retorno indicado')+'</p>':'')+'</details>').join('');
   }).join('')+'<p>Os nomes correspondem ao acesso pessoal do RH. A atribuição da tarefa e a assinatura da execução são registros distintos.</p></section>';
 }
 function indicadores(s,ctx){
  if(!pode(ctx))return '';
  const ordens=new Map(s.os.filter(o=>!o.cancelada).map(o=>[o.id,o]));
  const tarefas=s.tarefas.filter(t=>ordens.has(t.osId)&&t.estado!=='cancelada');
  const concluidas=tarefas.filter(t=>t.estado==='concluida'),execucoes=concluidas.filter(t=>!t.conferencia);
  const refeita=t=>!!(t.retrabalho||t.reinspecao||t.pendente||lista(t.passagens).some(p=>p.ocorrencia));
  const pessoas=new Map(),setores=new Map();
  for(const t of concluidas){
   const m=conclusao(t),id=m?.por||'';
   const p=pessoas.get(id)||{nome:nome(s,m),feitas:0,checadas:0};
   if(t.conferencia)p.checadas++;else p.feitas++;
   pessoas.set(id,p);
   if(t.tempo?.inicio!=null){
    const k=t.area210||t.setorId,reg=setores.get(k)||{nome:setor(s,t),n:0,tempo:0,espera:0};
    reg.n++;reg.tempo+=t.tempo.setor;reg.espera+=t.tempo.acumulada||0;setores.set(k,reg);
   }
  }
  const porId=new Map(concluidas.map(t=>[t.id,t]));
  const verificadas=concluidas.filter(t=>t.conferencia&&conclusao(t)?.por&&lista(t.dependencias).length&&lista(t.dependencias).every(id=>{
   const a=porId.get(id);
   return a&&mesmoItem(t,a)&&conclusao(a)?.por&&conclusao(a).por!==conclusao(t).por;
  }));
  const primeira=verificadas.filter(t=>!refeita(t)&&!lista(t.dependencias).some(id=>refeita(porId.get(id))));
  const aceitas=[...ordens.values()].filter(o=>o.aceiteFinal?.em&&/^\d{4}-\d\d-\d\d$/.test(o.prazo));
  const noPrazo=aceitas.filter(o=>o.aceiteFinal.em<Date.parse(o.prazo+'T23:59:59.999-03:00')+1);
  const prop=(n,d)=>d?Math.round(100*n/d)+'% · '+n+'/'+d:'Sem base';
  const metrica=(txt,v)=>'<div><small>'+h(txt)+'</small><b>'+h(v)+'</b></div>';
  const registros=tarefas.filter(t=>t.tempo?.inicio!=null||t.estado==='concluida'||refeita(t));
  return '<section class="fx-panel t215-painel"><h3>Execução e qualidade · histórico do quadro</h3><div class="t215-metas">'+
   metrica('Etapas de execução concluídas',execucoes.length)+metrica('Etapas com retrabalho',prop(registros.filter(refeita).length,registros.length))+
   metrica('Conferidas sem retrabalho registrado',prop(primeira.length,verificadas.length))+metrica('Aceites finais no prazo',prop(noPrazo.length,aceitas.length))+
   '</div><details><summary>Por pessoa e por setor</summary><div class="t215-dupla"><div><h4>Assinaturas por pessoa</h4>'+
   ([...pessoas.values()].sort((a,b)=>b.feitas-a.feitas).map(p=>linha(p.nome,p.feitas+' exec. · '+p.checadas+' conf.')).join('')||'Sem conclusões')+
   '</div><div><h4>Última passagem · médias em etapas concluídas</h4>'+
   ([...setores.values()].sort((a,b)=>b.espera/b.n-a.espera/a.n).map(r=>linha(r.nome,tempo(r.tempo/r.n)+' · espera '+tempo(r.espera/r.n))).join('')||'Sem tempo registrado')+
   '</div></div><p>Espera incluída na permanência. Uma etapa conta uma vez. A conferência exige vínculo direto com a execução. Apenas aceites finais com prazo entram no indicador de pontualidade.</p></details></section>';
 }
 return {resumo,cabecalho,mostrar,indicadores};
})();
function cartao(t,posto=false){
 const {s}=ui,lim=s.limites?.[t.setorId],stale=lim&&t.tempo.espera>lim*3600000;
 const imagens=layouts211(s,ui.ctx,t);
 const liberacao=!posto&&['quadro','carteira'].includes(rota)?liberacaoCartao213(t,ui.ctx):'';
 // Uma etapa na fila ainda pode depender de responsável ou de acesso ao posto.
 const naFila=!posto&&filaPendente213(t,ui.ctx);
 const etiqueta=t.revisar&&liberacao?tag('A revisar','gold'):naFila?tag('Na fila','gray'):tag(estados[t.estado],estadosCor[t.estado]);
 const visual=t.revisar&&liberacao&&t.estado209?{...t.estado209,nome:'A revisar',cor:'#854d0e'}:naFila&&t.estado209?{...t.estado209,nome:'Na fila',cor:'#475569'}:t.estado209;
 const mover=!posto&&['quadro','carteira'].includes(rota)&&movel(t);
 const temMaquina=mover&&!t.conferencia&&(!!maquinaFila(t)||maquinasDoSetor(s,t.setorId).length>0);
 const emMaquina=temMaquina&&filaSetor===t.setorId&&emEtapas214!==filaSetor&&emEtapas214!=='postos:'+filaSetor;
 const avanca=posto&&podeAvancar(t);
 const acoes=avanca?'<div class="fx-move">'+btn(rotuloConclusao(t),'finalizar',t.id,'fx-success fx-avancar')+btn('Retrabalho','retrabalho',t.id,'fx-danger')+'</div>':mover?'<div class="fx-move">'+(emMaquina?btn(t.id===marcado?'Selecionado':'Selecionar','selecionar',t.id,'fx-link'):'')+(temMaquina?botaoMaquina(t):'')+btn('Reprogramar','mover',t.id,'fx-link')+'</div>':'';
 const conjunto=!posto&&by(by(s.os,t.osId).itens,t.itemId).contexto?.componentes221;
 const corpo209='<div data-cartao="'+h(t.id)+'" class="fx-unidade '+(emMaquina&&t.id===marcado?'fx-marcado':'')+'">'+'<button class="fx-card '+(t.prioridade?'urgente':'')+'" data-fx="tarefa" data-key="'+h(t.id)+'" '+(mover||avanca?'draggable="true"':'')+'>'+
 '<div class="fx-between fx-row"><small>'+h(posto||geralAtivo219()||rota==='carteira'||rota==='setores'||emMaquina?'O.S. '+by(s.os,t.osId).numero+' • '+t.itemId:'ITEM '+t.itemId)+' '+(t.prioridade?' • PRIORIDADE':'')+'</small>'+etiqueta+'</div>'+
 complemento219(s,t,posto)+(!posto?dadosCartao208(s,t).replace('<small>', '<small class="c219-produto">')+resumo210(s,t,!liberacao):'')+
 (conjunto?.length?tag('Conjunto · '+conjunto.length+' componentes','blue'):'')+
 (t.componente&&t.componente!==localDoCartao(s,t.setorId)?'<small>'+h(t.componente)+'</small>':'')+'<strong>'+h(t.nome)+'</strong><div class="c219-quantidade">'+h(t.qtd)+' un. '+h(t.lote||'')+'</div>'+
 (rotuloProduzir(s,t)?'<div class="fx-espec">'+h(rotuloProduzir(s,t))+'</div>':'')+
 (!posto&&!liberacao&&!s.oficina210&&t.destino?.length&&t.estado!=='concluida'?'<small>Depois · '+h(t.destino.join(' + '))+'</small>':'')+
 (!posto&&t.faltasPlano?tag('Materiais · '+t.faltasPlano+' a separar no plano. Confira antes de concluir.','gold'):'')+
 (!liberacao&&t.motivo?'<p class="fx-reason">'+h(t.motivo)+'</p>':'')+
 (avanca?'<div class="fx-aprovacao">→ '+h(proxima(t))+'</div>':'')+
 '<div class="fx-row fx-between fx-clock">'+(t.tempo.inicio!=null?'<span>No setor há '+tempo(t.tempo.setor)+'</span>':'<span>Sem entrada</span>')+
 (t.tempo.espera||t.estado==='espera'?tag('Espera há '+tempo(t.tempo.espera),stale?'red':'gold'):(t.modelo209?'<span>'+imagens.length+' JPG</span>':''))+'</div></button>'+botaoLayout211(t,imagens)+
 liberacao+((posto||rota==='quadro'||rota==='carteira')?ficha212(t):'')+(posto?'':trilha215.resumo(ui.s,ui.ctx,t))+acoes+'</div>';
 return t.modelo209||visual?aplicarModelo209(corpo209,t,t.modelo209,visual):corpo209;
}
function quadro(ts,o){
 const {s}=ui;
 const setores214=comSetores214(s);
 let grupos;
 if(setores214){
  const unicas=new Map(),ordens=new Map(s.os.map(k=>[k.id,k]));
  for(const t of ts){
   const os=ordens.get(t.osId);
   if(!os?.id||t.estado==='cancelada'||(o?t.osId!==o.id:os.encerrada||os.cancelada))continue;
   unicas.set(t.id,t);
  }
  ts=[...unicas.values()];
  grupos=blocos214(s,ts);
  if(filaSetor){
   const g=by(grupos,filaSetor);
   if(g.id)return filaInterna214(s,g,o,g.familia?[]:maquinasDoSetor(s,g.id));
   filaSetor='';marcado='';
  }
 }
 const status=t=>setores214?status214(t):t.estado;
 const ativas=ts.filter(t=>!['cancelada','concluida'].includes(status(t)));
 const total=ts.filter(t=>t.estado!=='cancelada').length;
 const qtd=total-ativas.length;
 let pares=[['Todas',total,''],['Liberadas',ts.filter(t=>status(t)==='fila').length,'fila'],['Em espera',ts.filter(t=>status(t)==='espera').length,'espera'],['Retrabalho',ts.filter(t=>status(t)==='retrabalho').length,'retrabalho'],['Finalizadas',qtd,'concluida']];
 if(setores214)for(const [id,label] of [['prevista','Previstas'],['revisao','A revisar']]){
  const n=ts.filter(t=>status(t)===id).length;
  if(n||filtro===id)pares.push([label,n,id]);
 }
 if(s.estados209){
  pares=pares.filter(([,n,k])=>!k||n||by(s.estados209,k).visivel!==false)
    .map(([label,n,k])=>[by(s.estados209,k).nome||label,n,k])
    .sort((a,b)=>(by(s.estados209,a[2]).ordem||0)-(by(s.estados209,b[2]).ordem||0));
 }
 if(ts.some(t=>filaPendente213(t,ui.ctx))){
  const grupo=pares.find(p=>p[2]==='fila');
  if(grupo)grupo[0]='Na fila';
 }
 const arr=ts.filter(t=>t.estado!=='cancelada'&&(!filtro||status(t)===filtro)&&(!filaSetor||alvo210(t)===filaSetor)).sort((a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(b.tempo.setor-a.tempo.setor));
 const setores=colunas211(s,areas210(s)).filter(g=>arr.some(t=>alvo210(t)===g.id)||(!filtro&&s.piloto&&(!g.oculta211||filaSetor===g.id)&&
  (filaSetor?filaSetor===g.id:s.oficina210||s.ordem209||colunasFixas.includes(g.id)||by(s.setores,g.id).id)));
 if(s.piloto||o?.caminhos?.length){
  const ordem=[...new Set([...ts.filter(t=>t.estado!=='cancelada').map(t=>alvo210(t)),...colunasFixas])];
  const pos=k=>ordem.includes(k.id)?ordem.indexOf(k.id):ordem.length;
  if(!s.ordem209&&!s.oficina210)setores.sort((a,b)=>pos(a)-pos(b));
 }
 const maquinas=maquinasDoSetor(s,filaSetor);
 if(maquinas.length)return filaDaMaquina((o?ts:s.tarefas).filter(t=>t.setorId===filaSetor&&!by(s.os,t.osId).encerrada),maquinas);
 const trilhos=setores.map(g=>{
  const tt=arr.filter(t=>alvo210(t)===g.id);
  return '<section class="fx-col" '+(g.planejamento?'data-planejamento':'data-destino')+'="'+h(g.id)+'"><div class="fx-lane fx-between fx-row">'+
   btn(g.nome,'setor',g.id,'fx-link')+tag(tt.length)+'</div>'+(g.original211&&g.nome!==g.original211?'<small class="fx-mlabel">'+h(g.original211)+'</small>':'')+gaveta210(s,g)+(s.piloto&&!by(s.setores,g.id).id?'<small class="fx-mlabel">Somente planejamento</small>':'')+cartoes220(tt)+(!tt.length?avisoVazio('Fila vazia'):'')+'</section>';
 }).join('');
 if(geralAtivo219()&&!o)return '<div class="fx-trilhos inicio-trilhos219">'+trilhos+'</div>';
 const visaoCaminho=o?.caminhos?.length?'<div class="fx-aprovacao">'+o.caminhos.map(c=>{
  const etapas=ts.filter(t=>t.itemId===c.itemId&&t.estado!=='cancelada');
  if(c.paralelo){
   const frentes=etapas.filter(t=>t.estado!=='concluida'&&!t.motivo?.startsWith('Aguarda revisão')&&t.dependencias.every(k=>by(s.tarefas,k).estado==='concluida'&&!by(s.tarefas,k).revisar));
   const pendentes=etapas.filter(t=>t.revisar);
   const ativas=[...pendentes,...frentes].map(t=>(t.revisar?'Revisar · ':'')+(t.componente&&t.componente!==localDoCartao(s,alvo210(t))?t.componente+' / ':'')+localDoCartao(s,alvo210(t)));
   return '<div><b>'+h(by(o.itens,c.itemId).nome)+' · '+(o.liberada?'Frentes atuais':'Início previsto')+'</b>　'+h(ativas.join(' • ')||'Consulte as etapas')+'</div>';
  }
  const atual=etapas.find(t=>status(t)!=='concluida');
  const fase=atual?(atual.revisar?'A revisar':!o.liberada?'Planejado':atual.estado==='espera'?'Em espera':'Agora')+' · '+localDoCartao(s,alvo210(atual))+' · '+atual.nome:'Produção conferida';
  return '<div><b>'+h(by(o.itens,c.itemId).nome)+' · '+h(fase)+'</b>　'+h(by(s.catalogoCaminhos?.saidas,c.saida).nome)+'</div>';
 }).join('')+'</div>':'';
 const nSetores=new Set(arr.map(alvo210)).size;
 const escopo=nSetores+(nSetores===1?' setor com cartões':' setores com cartões');
 const cabecalho=!o?'<div><small>CARTEIRA &nbsp; / &nbsp; '+s.os.filter(x=>!x.encerrada).length+' O.S. ABERTAS</small><h2>Todos os serviços</h2><p>'+escopo+' · '+total+(total===1?' cartão':' cartões')+' em roteiro</p></div>':'<div><small>O.S. '+h(o.numero)+' &nbsp; / &nbsp; '+o.itens.length+(o.itens.length===1?' ITEM':' ITENS')+'</small><h2>'+h(o.cliente)+'</h2><p>'+h(o.bloqueada?'Origem em revisão':o.encerrada?'Concluída':o.liberada?'Roteiro liberado':'Roteiro em planejamento')+' · '+escopo+' · Prazo '+h(dataCurta(o.prazo))+'</p></div>';
 return '<div class="fx-hero">'+cabecalho+'<div class="fx-progress"><strong>'+qtd+' / '+total+'</strong> etapas concluídas<progress value="'+qtd+'" max="'+(total||1)+'"></progress></div></div>'+trilha215.cabecalho(s,ui.ctx,o)+visaoCaminho+
 '<div class="fx-stats">'+pares.map(([a,b,k])=>btn(a+'  ·  '+b,'filtro',k,filtro===k?'fx-selected':'')).join('')+'</div>'+
 barra(filaSetor?localDoCartao(s,filaSetor):o?'Roteiro da O.S.':'Filas de produção',seletorSetor(s)) +
 '<details class="pt211-ajuda"><summary>Como usar o quadro</summary><p>Abra um setor para ver sua fila. O PCP reprograma os cartões e o posto responsável aprova a etapa.</p></details>'+
 (setores214?resumoSetores214(grupos,ts,o):s.oficina210&&!filaSetor?'<div class="v210-jump" aria-label="Ir ao setor">'+setores.filter(k=>arr.some(t=>alvo210(t)===k.id)).map(k=>btn(k.nome,'pular210',k.id,'fx-soft')).join('')+'</div>':'')+(trilhos?'<div class="fx-trilhos">'+trilhos+'</div>':avisoVazio('Nenhuma tarefa nesta seleção.'))+(!total&&o&&ui.ctx.pcp?btn('Montar roteiro','nav','roteiro','fx-primary'):'');
}

function avisoSeparacao220(s,t,ctx){
 if(!t.faltasPlano||ctx.posto||ctx.design||!(ctx.pcp||ctx.gestao)||['cancelada','concluida'].includes(t.estado))return '';
 const faltas=[];
 for(const g of s.resumoCompras208||[])for(const l of g.linhas||[]){
  if(l.tarefaId!==t.id||l.osId!==t.osId||!Number.isSafeInteger(l.necessaria)||!Number.isSafeInteger(l.separada)||l.separada<0||l.necessaria<=l.separada)continue;
  const saldo=((l.necessaria-l.separada)/1000).toLocaleString('pt-BR',{maximumFractionDigits:3});
  faltas.push([saldo,g.unidade,'de',g.material||'material'].filter(Boolean).join(' '));
 }
 const motivo=faltas.length?'A separar no plano · '+faltas.join(' • '):'Há material pendente no plano.';
 return '<div class="origens220"><strong>'+h(motivo)+'</strong><p>Confira a separação em Suprimentos antes de concluir. Fechar a etapa agora pode travar o saldo deste grupo.</p></div>';
}
// A correção não pode ser arrastada. O PCP pode substituir apenas a dupla
// indisponível no próprio posto, sem apagar o lote, a evidência ou a reinspeção.
function duplasCorrecao220(t){
 const {s,ctx}=ui,o=by(s.os,t.osId);
 if(!s.piloto||!s.planoMaquinas||!ctx.pcp||ctx.posto||!o.id||o.encerrada||o.bloqueada||
  o.finalizadaEm||o.cancelada||!t.pendente||!t.refazer||t.corrigido||t.revisar||
  t.conferencia||t.saida||t.visitaId||t.retrabalho||t.estado!=='espera'||!t.maquinaId||
  !by(s.setores,t.setorId).id)return [];
 const pares=[];
 for(const m of maquinasDoSetor(s,t.setorId)){
  if(!filaCompativel(t,m)||!podeAlocar(t,m)||m.uso!==(t.usoRecurso||'impressao'))continue;
  for(const p of operadores(t,m)){
   if(p.idRepetido||p.idBloqueado||p.desligado||p.ausente||p.ferias||p.disponivel===false)continue;
   if(m.id===t.maquinaId&&p.id===t.pessoaId)return [];
   pares.push({id:JSON.stringify([m.id,p.id]),nome:nomeFila(m)+' · '+p.nome,maquinaId:m.id,pessoaId:p.id});
  }
 }
 return pares;
}
function reprogramarCorrecao220(t){
 const pares=duplasCorrecao220(t);
 if(!pares.length)return '';
 return '<details><summary>Reprogramar correção</summary><p>A troca mantém o lote e a reinspeção obrigatória.</p>'+
  forms('realocar220',campo('Máquina e operador habilitado',sel('dupla',pares))+
  chk('compatibilidade','Conferi a máquina, o material, a largura e o perfil do arquivo.')+sub('Confirmar troca'),t.id)+'</details>';
}
function comandoDupla220(t,v){
 const par=by(duplasCorrecao220(t),v.dupla);
 if(!par.id||v.compatibilidade!==true)throw Error('Confira a máquina, o operador e a compatibilidade para a correção.');
 return {tipo:'atribuir',id:t.id,osId:t.osId,pessoaId:par.pessoaId,maquinaId:par.maquinaId,
  compatibilidade:true,prioridade:t.prioridade===true,instrucao:t.instrucao||''};
}
function tarefa(t){
 if(!t.id)return avisoVazio('O cartão já saiu do seu posto.');
 const {s,ctx}=ui,final=['concluida','cancelada'].includes(t.estado),g=t.tempo;
 const consulta=ramo==='setores'&&mostraMapa();
 const pode=!consulta&&ctx.posto&&(ctx.executar.includes(t.id)||ctx.conferir.includes(t.id));
 const livre=pode&&podeAvancar(t);
 let info='<small>O.S. '+h(by(s.os,t.osId).numero)+' · '+h(by(by(s.os,t.osId).itens,t.itemId).nome)+' · Prazo '+h(dataCurta(t.prazo))+'</small>'+barra(t.componente?t.componente+' · '+t.nome:t.nome,btn(consulta?'Voltar ao setor':'Voltar ao quadro','voltar'))+
 '<div class="fx-row">'+tag(t.estado209?.nome||estados[t.estado],estadosCor[t.estado])+tag('Item '+t.itemId)+' '+tag(t.refazer?'Refazer '+t.refazer+' un.':t.qtd+' un. '+(t.lote||''))+' '+tag(localDoCartao(s,t.setorId),'blue')+'</div>'+
 (!ctx.posto?componentes221(by(by(s.os,t.osId).itens,t.itemId).contexto?.componentes221):'')+
 avisoSeparacao220(s,t,ctx)+
 (t.modelo209?.etiqueta?tag(t.modelo209.etiqueta,'blue'):'')+
 (t.modelo209?.checklist?'<p class="fx-note">'+h(t.modelo209.checklist)+'</p>':'')+
 (t.referencia209&&!ctx.posto?'<p class="fx-muted">'+h([
  t.referencia209.responsavel?'Referência · '+(by(s.pessoas,t.referencia209.responsavel).nome||'Verificar RH'):'',
  t.referencia209.prazo?t.referencia209.prazo+' min previstos':'',
  t.referencia209.documento,t.referencia209.liberacao,
  t.referencia209.opcional?'Opcional no modelo, incluída neste plano':'',
  t.referencia209.retrabalho?'Retorno previsto · '+t.referencia209.retrabalho:''
 ].filter(Boolean).join(' · '))+'</p>':'')+
 (t.instrucao?'<p class="fx-note">'+h(t.instrucao)+'</p>':'')+
 '<div class="fx-nums">'+linha('No setor',g.inicio==null?'Aguardando etapa':tempo(g.setor))+linha('Em espera',tempo(g.espera))+linha('Espera total',tempo(g.acumulada))+linha('Entrada',data(g.inicio))+'</div>'+
 (g.util!=null?'<p>Tempo útil no calendário validado · '+tempo(g.util)+'</p>':'')+
 (rotuloProduzir(s,t)?'<p class="fx-espec">'+h(rotuloProduzir(s,t))+(maquinaFila(t)&&t.filaMaquina?' · Alocada em '+h(data(t.filaMaquina)):'')+'</p>':'')+
 (g.semInicio?'<p>Início sem confirmação · '+tempo(g.naFila)+' desde a entrada.</p>':'')+
 '<p class="fx-muted">Tempo trabalhado sem medição. A espera já está incluída na permanência.</p>'+
 (t.motivo?'<p class="fx-note">'+h(t.motivo)+(t.responsavel?' · '+h(t.responsavel):'')+'</p>':'')+
 '<p>Destino · '+h(t.destino.join(' / ')||'Conferência de encerramento')+'</p>'+
 '<div class="fx-row">'+(s.piloto?['Produção']:['Produção','Instalação']).map(g=>g===t.grupo?(consulta?tag(g+' • '+s.pranchas.filter(p=>p.tarefas.includes(t.id)).length+' JPG'):btn(g+' • '+s.pranchas.filter(p=>p.tarefas.includes(t.id)).length+' JPG','jpg',t.id,'fx-soft'))+tag(t.estadoPrancha,t.estadoPrancha==='Aprovado'?'mint':'gold'):tag(g+' • Não se aplica')).join('')+'</div>'+
 (consulta?'':botaoLayout211(t)+trilha215.resumo(s,ui.ctx,t))+
 (pode&&!final?'<div class="fx-two">'+[rotuloConclusao(t),'Retrabalho'].map((a,j)=>'<button class="fx-btn '+(j?'fx-danger':'fx-success')+'" data-fx="'+(j?'retrabalho':'finalizar')+'" data-key="'+h(t.id)+'" '+(livre?'':'disabled')+'>'+a+'</button>').join('')+'</div>':'');
 if(consulta)return painel(info+tag('Só consulta'));
 if(ctx.posto)return painel(info);
 const prev=(t.dependencias||[]).map(k=>by(s.tarefas,k));
 info+='<div class="fx-row">'+prev.map(p=>btn((p.estado==='concluida'&&!p.revisar?'✓ ':'Aguarda · ')+(p.componente?p.componente+' / ':'')+p.nome,'tarefa',p.id)).join('')+'</div>';
 if(ctx.pcp&&t.revisar)info+=forms('reaproveitar',campo('Referência do parecer técnico para reaproveitar',input('parecer','','text','required'))+sub('Confirmar reaproveitamento'),t.id);
 if(s.planoMaquinas&&movel(t)&&!t.conferencia&&(maquinaFila(t)||maquinasDoSetor(s,t.setorId).length))info+=botaoMaquina(t);
 if(s.planoMaquinas&&ctx.pcp&&movel(t)&&t.setorId==='pintura'&&!t.conferencia&&!by(s.os,t.osId).liberada&&!s.pranchas.some(p=>p.ativa&&p.aprovadas?.includes(t.id)))
  info+=forms('os.tinta',campo('Tipo de tinta',input('tipoTinta',t.pintura?.tipo||'','text','maxlength="80" required'))+
   campo('Cor da tinta',input('corTinta',t.pintura?.cor||'','text','maxlength="80" required'))+sub('Salvar tinta'),t.id);
 if(!ctx.pcp||final||!by(s.setores,t.setorId).id)return painel(info);
 const maquinas=t.conferencia?[]:s.maquinas.filter(m=>m.setores.includes(t.setorId)&&m.disponivel&&(!s.piloto||m.uso===(t.usoRecurso||'impressao'))).map(comRotulo);
 const separado=s.planoMaquinas&&!t.conferencia&&!!(t.maquinaId||t.maquinaPlanejadaId||t.recurso||maquinas.length||t.setorId==='impressao');
 let edit=barra('Programar o posto')+forms('atribuir',(separado?'<input type="hidden" name="soInstrucoes" value="sim">':(t.grupo!=='Instalação'?campo('Pessoa do RH',sel('pessoaId',s.pessoas.filter(p=>p.ativo),t.pessoaId,'Atribuir depois'))+
 (maquinas.length||t.recurso?campo('Máquina',sel('maquinaId',maquinas,selecionado||t.maquinaId,'A distribuir'))+chk('compatibilidade','Material, largura, perfil e máquina conferidos'):'' ):''))+
 campo('Instruções do PCP','<textarea name="instrucao" maxlength="600">'+h(t.instrucao)+'</textarea>')+chk('prioridade','Prioridade na fila',t.prioridade)+sub('Salvar programação'),t.id);
 if(separado)edit+=reprogramarCorrecao220(t);
 if(t.retrabalho)edit+=forms('corrigir',campo('Tratativa da ocorrência',input('causa','','text','required'))+campo('Origem confirmada',sel('origem',s.tarefas.filter(x=>x.osId===t.osId),'','Em investigação'))+(t.retrabalho.qtd<t.qtd?campo('Posições a refazer',input('unidades','','text','required'))+chk('restanteConferido','Restante do lote conferido'):'')+sub('Liberar correção'),t.id);
 else if(t.corrigido)edit+=btn('Confirmar reinspeção','reconferir',t.id);
 else if(t.bloqueio)edit+=btn('Impedimento resolvido','liberar',t.id);
 else edit+=forms('reter',campo('Motivo da espera',input('motivo','','text','required'))+campo('Quem resolve',input('responsavel','','text','required'))+sub('Colocar em espera','fx-soft'),t.id);
 if(!s.piloto&&t.estado==='prevista'&&!t.visitaId)edit+='<details><summary>Ajustar dependências</summary>'+forms('os.dependencias',s.tarefas.filter(x=>x.osId===osId&&x.id!==t.id&&x.estado!=='cancelada').map(x=>chk('deps',x.nome,t.dependencias.includes(x.id),x.id)).join('')+sub('Alterar anteriores'),t.id)+btn('Cancelar etapa futura','os.retirar',t.id,'fx-danger')+'</details>';
 selecionado='';
 return '<div class="fx-grid">'+painel(info)+painel(edit)+'</div>';
}
// A consulta completa fica apenas em memória durante a sessão pessoal.
// Os cartões e as ações continuam dependendo do vínculo por ID na carteira validada.
const leituras210=new WeakMap(),ativas211=new WeakMap();
function reunir210(s,espelho){
 const linhas=[],indice=new Map(),usados=new Set();
 const adicionar=(o,origem)=>{
  const k=String(o.erpId||'');
  if(k&&usados.has(k))return;
  const row={...o,origem,produtos:(o.itens||[]).map(i=>[i.contexto?.produto,i.contexto?.modelo].filter(Boolean).join(' · ')||i.nome)};
  if(k){usados.add(k);indice.set(k,row)}
  linhas.push(row);
 };
 for(const o of s.os)adicionar(o,'quadro');
 for(const p of candidatas(s))adicionar(p,'planejar');
 for(const p of espelho){
  const row=indice.get(p.erpId);
  if(row){
   if(row.numero!==p.numero||row.cliente!==p.cliente||p.cancelada){
    row.bloqueada=true;
    if(row.origem==='planejar')row.origem='consulta';
   }
   row.data=p.data;row.tipo=p.tipo;row.produtos=[...new Set([...row.produtos,...p.produtos])];
  }else linhas.push({...p,origem:'consulta'});
 }
 const pos={quadro:0,planejar:1,consulta:2};
 for(const o of linhas)o.busca=normalizar([o.numero,o.cliente,o.tipo,...o.produtos].join(' '));
 return linhas.sort((a,b)=>pos[a.origem]-pos[b.origem]||String(b.data||'').localeCompare(a.data||'')||numero211(b,a));
}
function consultar210(el,s,ctx){
 if(!s.oficina210||!s.piloto||ctx.posto||!(ctx.gestao||ctx.pcp))return;
 const cab=el.querySelector('[data-carteira210]');if(!cab)return;
 const resumo=contar211(s,ctx.agora);
 const vencidas=resumo?.atrasadas!=null?[['atrasadas','Atrasadas'],['concluidas','Concluídas com prazo vencido']]:[];
 const escopos=[['',resumo?'Todas no Mubi':'Visíveis no PCP'],...(resumo?.prazosEm?[['hoje','Para hoje'],...vencidas,['depois','Próximos dias'],['sem','Sem prazo']]:[]),['quadro','No quadro'],['planejar','A planejar'],['consulta','Só consulta'],['arquivo','Pesquisar histórico']];
 cab.innerHTML='<div class="v210-busca"><h2>Carteira de O.S.</h2><input data-busca210 aria-label="Buscar O.S., cliente ou produto" type="search" placeholder="O.S., cliente ou produto"><select aria-label="Filtrar carteira" data-est210>'+options(escopos.map(([id,nome])=>({id,nome})),recorte211)+'</select>'+ordem211('Ordem da carteira')+'</div><div data-aviso210 aria-live="polite"></div><div data-result210></div>';
 recorte211='';
 const busca=cab.querySelector('[data-busca210]'),f=cab.querySelector('[data-est210]'),av=cab.querySelector('[data-aviso210]'),dest=cab.querySelector('[data-result210]'),ordem=cab.querySelector('[data-ordenar211]');
 const recuperar=voltaLista220?.rota==='carteira'?voltaLista220:null;
 voltaLista220=null;
 if(recuperar){
  busca.value=recuperar.busca;
  if(recuperar.ordem)ordem.value=recuperar.ordem;
  if(escopos.some(([k])=>k===recuperar.recorte))f.value=recuperar.recorte;
 }
 let linhas=reunir210(s,[]),pagina=0,pronta=false;
 function desenhar(){
  const termos=normalizar(busca.value).split(/\s+/).filter(Boolean);
  const atuais=correntes211(linhas,resumo);
  const escopo=k=>k==='arquivo'?linhas:k==='planejar'||k==='quadro'?linhas.filter(o=>o.origem===k&&!o.encerrada):k==='consulta'?atuais.filter(o=>o.origem===k):k?atuais.filter(o=>o.faixa===k):atuais;
  const filtradas=ordenar211(escopo(f.value).filter(o=>termos.every(t=>o.busca.includes(t))),ordem.value);
  pagina=Math.min(pagina,Math.max(0,Math.ceil(filtradas.length/25)-1));if(cab.dataset)cab.dataset.pagina=String(pagina);
  const inicio=pagina*25,lista=filtradas.slice(inicio,inicio+25);
  const etiqueta={quadro:'No quadro',planejar:'A planejar',consulta:'Só consulta'};
  for(const [i,[k,nome]] of escopos.entries())f.options[i].textContent=nome+(k==='arquivo'||!pronta&&k==='consulta'?'':' · '+escopo(k).length);
  if(pronta)av.textContent=f.value==='arquivo'?'Histórico completo, incluindo encerradas e canceladas. Datas de cadastro e prazos são distintos.':
   f.value==='quadro'||f.value==='planejar'?'Recorte do PCP · '+data(s.fontes.em):
   !resumo?'Somente as ordens do PCP estão disponíveis. Atualize para consultar o total do Mubi.':
   'Mubi · '+data(resumo.em)+(resumo.prazosEm?' · Prazos de '+data(resumo.prazosEm)+(resumo.sem?' · '+resumo.sem+' sem prazo':''):' · Aguardando sincronização dos prazos')+(resumo.atrasadas!=null?' · As concluídas com prazo vencido ficam no total, fora das atrasadas.':resumo.prazosEm?' · Aguardando situações do Mubi para calcular os atrasos.':'');
  const html=lista.map(o=>{
   const estado=o.faixa==='concluidas'?'Produção concluída':o.encerrada?'Encerrada':o.cancelada?'Cancelada ou a conferir':o.bloqueada?'Origem em revisão':etiqueta[o.origem];
   const acao=o.origem==='quadro'?btn('Ver quadro','central.os',o.id,'fx-soft'):o.origem==='planejar'&&!o.bloqueada?(ctx.pcp?btn('Planejar','os.abrir',o.id,'fx-primary'):btn('Ver caminhos','prever-caminho',o.id,'fx-soft')):'';
   const prazo=o.prazo?tag('Prazo '+dataCurta(o.prazo),o.faixa==='atrasadas'?'red':o.faixa==='hoje'?'gold':'gray'):'';
   return '<article><div><b>O.S. '+h(o.numero||'sem número')+' · '+h(o.cliente||'Sem cliente informado')+'</b><small>'+h([o.tipo,o.data&&'Cadastro '+dataCurta(o.data),...o.produtos].filter(Boolean).join(' · '))+'</small></div><div class="fx-row">'+prazo+tag(estado,o.bloqueada?'gold':o.origem==='quadro'?'mint':o.origem==='planejar'?'blue':'gray')+acao+'</div></article>';
  }).join('');
  const anterior=pagina?'<button type="button" class="fx-btn fx-soft" data-pag210="-1">Anterior</button>':'';
  const depois=inicio+25<filtradas.length?'<button type="button" class="fx-btn fx-soft" data-pag210="1">Próxima</button>':'';
  dest.innerHTML='<div class="v210-os-lista" role="region" tabindex="0" aria-label="Resultados da carteira">'+(html||avisoVazio(pronta?'Nenhuma O.S. neste filtro.':'Nenhuma O.S. encontrada na parte já carregada.'))+'</div><div class="fx-row fx-between v210-pag"><small>'+(lista.length?(inicio+1)+' a '+(inicio+lista.length)+' de ':'')+filtradas.length+' O.S. · '+(pronta?(f.value==='arquivo'?'Histórico':resumo?'Carteira':'PCP'):'Carregando detalhes')+'</small><div class="fx-row">'+anterior+depois+'</div></div>';
 }
 busca.oninput=ordem.onchange=()=>{primeiraPagina=0;pagina=0;desenhar()};
 dest.onclick=ev=>{const b=ev.target.closest('[data-pag210]');if(b){pagina+=Number(b.dataset.pag210);desenhar()}};
 const atual=()=>ui.s===s&&ui.ctx===ctx&&rota==='carteira'&&cab.isConnected;
 let sequencia=0,primeiraPagina=recuperar?.pagina||0;
 async function carregarLista211(){
  const seq=++sequencia,arquivo=f.value==='arquivo',cache=arquivo?leituras210:ativas211;
  const filtro=arquivo?{}:{numeros211:resumo?.linhas.map(o=>o.numero)||[]};
  pronta=false;pagina=0;linhas=reunir210(s,[]);
  av.textContent=arquivo?'Consultando o histórico…':'Carregando os detalhes das ordens…';desenhar();
  try{
   if(!cache.has(s))cache.set(s,request({op:'carteira210',versao:s.versao,em:s.fontes.em,...filtro}).then(r=>{
    if(!Array.isArray(r.ordens)||r.versao!==s.versao||r.em!==s.fontes.em)throw Error('Atualize o quadro para carregar a carteira.');
    return reunir210(s,r.ordens);
   }).catch(e=>{cache.delete(s);throw e}));
   const carga=await cache.get(s);if(!atual()||seq!==sequencia)return;
   linhas=carga;pronta=true;pagina=primeiraPagina;primeiraPagina=0;desenhar();
  }catch(e){
   if(!atual()||seq!==sequencia)return;
   av.textContent='Lista parcial. '+e.message+' ';
   const b=document.createElement('button');b.className='fx-btn fx-soft';b.type="button";b.textContent=e.status===409?'Atualizar carteira':'Tentar novamente';
   b.onclick=async()=>{
    if(e.status!==409)return carregarLista211();
    if(!atual()||ocupado||fila.length)return;
    const filtro=coletarFiltros220(),pos=posicaoTela220();
    b.disabled=true;
    try{
     const r=await request({op:'ler'});
     if(!atual()||seq!==sequencia||ocupado||r.ctx.id!==uid||r.s.empresa!==s.empresa||r.s.versao<s.versao)return;
     if(!r.ctx.gestao&&!r.ctx.pcp||r.ctx.posto||r.ctx.design){limpar();raiz.hidden=true;return}
     voltaLista220=filtro;aceitarVista(r);render();reposicionar220(pos);
    }catch(erro){if(atual())aviso(erro.message)}finally{b.disabled=false}
   };av.appendChild(b);
  }
 }
 f.onchange=()=>{primeiraPagina=0;carregarLista211()};
 carregarLista211();
}
function cartaoDisponivel211(p,ctx,piloto,comProdutos){
 const acao=ctx.pcp?(p.bloqueada?tag('Origem em revisão','gold'):btn('Iniciar planejamento','os.abrir',p.id,'fx-primary')):
  comProdutos&&ctx.gestao?btn('Ver caminhos','prever-caminho',p.id,'fx-soft'):'';
 const itens=piloto?p.itens||[]:[];
 return '<article data-pedido209 class="os211-card" tabindex="-1"><header><div><strong>O.S. '+h(p.numero)+'</strong><h3>'+h(p.cliente||'Cliente a confirmar')+'</h3>'+(p.somentePlano221?tag('Só planejamento · aguarda ficha','gold'):'')+'</div>'+
  (piloto?'<div class="os211-meta"><span>'+itens.length+(itens.length===1?' item':' itens')+'</span><b>Prazo '+h(dataCurta(p.prazo))+'</b></div>':'')+acao+'</header>'+
  (itens.length?'<div class="os211-itens">'+itens.map(i=>{
   if(!i.guia213)return produto208(p,i,true);
   const g=i.guia213;
   return '<div>'+produto208(p,i,true)+'<small class="pl213-resumo">'+h(g.setores?.length?g.setores.join(' › '):'Caminho a definir pelo PCP')+'</small></div>';
  }).join('')+'</div>':'')+'</article>';
}
function nova(){
 const {s,ctx}=ui;
 const lista=s.piloto?candidatas(s):s.pedidos.filter(p=>!s.os.some(o=>o.origemId===p.origemId));
 return '<section class="os211-disponiveis"><div class="os211-titulo"><div><h2>Ordens disponíveis</h2><p>Para planejar · '+(s.piloto?'PCP e Mubi · '+data(s.fontes?.em):'Pedidos com origem vinculada')+'</p></div>'+
  btn('Voltar ao quadro','nav','quadro')+'</div>'+
  '<div class="os211-filtros"><input aria-label="Localizar O.S." type="search" data-filtrar-mubi placeholder="Buscar O.S., cliente, produto ou modelo">'+ordem211('Ordem da carteira')+
  '<div class="os211-trajeto"><b data-contagem209 aria-live="polite">'+lista.length+' O.S.</b><button type="button" data-salto211="-1" aria-label="Subir uma O.S." title="Subir uma O.S.">↑</button><button type="button" data-salto211="1" aria-label="Descer uma O.S." title="Descer uma O.S.">↓</button></div></div>'+
  '<div data-lista211>'+lista.map(o=>cartaoDisponivel211(o,ctx,s.piloto,s.produtos209)).join('')+'</div>'+
  '<p data-vazio211 '+(lista.length?'hidden':'')+'>'+(lista.length?'Nenhuma ordem corresponde à busca.':'Nenhuma nova ordem vinculada.')+'</p>'+
  '<details><summary>Quais ordens aparecem aqui?</summary><p>O PCP apresenta para planejamento as O.S. com origem e itens conferidos, fora do quadro. Consulte a carteira do Mubi em Todas as O.S. Escolher a ordem da lista mantém as filas de produção intactas.</p></details></section>';
}
function habilitarNova211(el,s){
 const q=el.querySelector('[data-filtrar-mubi]'),ordem=el.querySelector('[data-ordenar211]'),dest=el.querySelector('[data-lista211]');
 if(!q||!ordem||!dest)return;
 const base=s.piloto?candidatas(s):s.pedidos.filter(p=>!s.os.some(o=>o.origemId===p.origemId));
 const itens=Array.from(dest.children,(card,i)=>({numero:base[i].numero,cliente:base[i].cliente,prazo:base[i].prazo,card,busca:normalizar(card.innerText||card.textContent)}));
 const barra=el.querySelector('.os211-filtros'),contagem=el.querySelector('[data-contagem209]');
 let visiveis=itens;
 const botoes=[...el.querySelectorAll('[data-salto211]')];
 const pintar=()=>{
  const termos=normalizar(q.value).split(/\s+/).filter(Boolean);
  visiveis=ordenar211(itens.filter(o=>termos.every(t=>o.busca.includes(t))),ordem.value);
  dest.replaceChildren(...visiveis.map(o=>o.card));
  el.querySelector('[data-vazio211]').hidden=visiveis.length>0;
  contagem.textContent=visiveis.length+(visiveis.length===itens.length?'':' de '+itens.length)+' O.S.';
  for(const b of botoes)b.disabled=!visiveis.length;
  raiz.scrollTop=0;
 };
 q.oninput=ordem.onchange=pintar;
 for(const b of botoes){
  b.disabled=!itens.length;
  b.onclick=()=>{
   const limite=barra.getBoundingClientRect().height+raiz.getBoundingClientRect().top+10;
   let i=visiveis.findIndex(o=>o.card.getBoundingClientRect().bottom>limite+2);
   if(i<0)i=visiveis.length-1;
   if(b.dataset.salto211==='1')i++;else if(visiveis[i]?.card.getBoundingClientRect().top>=limite-4)i--;
   const o=visiveis[Math.max(0,Math.min(i,visiveis.length-1))];
   if(o){
    dest.querySelector('[data-atual211]')?.removeAttribute('data-atual211');
    o.card.setAttribute('data-atual211','');
    raiz.scrollTop+=o.card.getBoundingClientRect().top-limite;
   }
  };
 }
}
// O PCP escolhe as operações e a saída. Os nomes, quantidades, dependências e
// conferências salvos vêm do servidor. O modelo sugerido não libera produção.
const trajetos=[
 ['lona-direta','Pronta na impressão',['impressao']],
 ['lona-acabamento','Impressão e acabamento',['impressao','acabamento']],
 ['lona-estrutura','Direto à serralheria',['impressao','serralheria']],
 ['lona-completa','Acabamento e serralheria',['impressao','acabamento','serralheria']],
 ['adesivo','Adesivo com recorte',['impressao','recorte','acabamento']],
 ['letra-caixa','Letra caixa',['arte','router','corpo','pintura','montagem-letras']],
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
 if(o.categoria==='LETRA CAIXA'||/letra[s]? caixa/.test(texto))return 'letra-caixa';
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
const passoLetra=k=>['corpo','montagem-letras','soldagem','montar-letras','pintura'].includes(k);
function campoPlano(i,k,rotulo,valor,exemplo){
 return campo(rotulo,'<input data-especificar="'+k+'" data-indice="'+i+'" maxlength="80" value="'+h(valor||'')+'" placeholder="'+h(exemplo)+'">');
}
function detalhePasso(op,i){
 if(!ui.s.planoMaquinas)return '';
 const d=caminho.detalhes?.[i]||{};
 if(op.id==='pintura')return '<div class="fx-dados-passo fx-tintas">'+
  campoPlano(i,'tipo','Tipo de tinta',d.pintura?.tipo,'Ex. PU fosco')+
  campoPlano(i,'cor','Cor da tinta',d.pintura?.cor,'Nome ou código da cor')+'</div>';
 if(!op.uso)return '';
 const lista=maquinasDoSetor(ui.s,op.setorId).filter(m=>m.uso===op.uso&&!m.indisponivel&&aceita210(op.id,m));
 const pendente=d.maquina&&!by(lista,d.maquina).id;
 return '<div class="fx-dados-passo">'+campo('Máquina · '+op.nome,
  '<select data-indice="'+i+'" data-especificar="maquina"><option value="">A distribuir</option>'+
  (pendente?'<option selected disabled value="'+h(d.maquina)+'">Rever máquina fora do cadastro</option>':'')+
  options(lista.map(m=>({...m,nome:nomeFila(m)+(m.prevista?' · Prevista':m.confirmar?' · A confirmar':'')})),d.maquina)+'</select>')+
  '<small class="fx-muted">'+(!lista.length?'Nenhum equipamento do setor no cadastro.':pendente?'Escolha outra máquina.':'A escolha organiza a fila. A execução exige liberação.')+'</small></div>';
}
function lerEspecificacao(el){
 if(!caminho||!ui.s?.planoMaquinas||!['roteiro','prever-caminho'].includes(rota))return;
 const i=Number(el.dataset.indice),k=el.dataset.especificar;
 if(k==='tipoLetra'){caminho.tipoLetra=el.value;return}
 if(!caminho.passos[i])return;
 const dd=caminho.detalhes??=[];
 const d=dd[i]??={passo:caminho.passos[i]};
 if(k==='maquina'){if(el.value)d.maquina=el.value;else delete d.maquina}
 if(['cor','tipo'].includes(k))(d.pintura??={})[k]=el.value;
}
function comporPlano(c){
 const resultado={...c,passos:c.passos.slice()};
 delete resultado.detalhes;delete resultado.tipoLetra;
 if(!ui.s.planoMaquinas)return resultado;
 if(c.tipoLetra?.trim()&&c.passos.some(passoLetra))resultado.tipoLetra=c.tipoLetra.trim();
 const detalhes=c.passos.map((passo,i)=>{
  const d=c.detalhes?.[i];
  if(!d)return null;
  if(passo!==d.passo)throw Error('Revise a ordem das etapas.');
  if(d.maquina){
   const op=by(ui.s.catalogoCaminhos.operacoes,passo);
   if(!maquinasDoSetor(ui.s,op.setorId).some(m=>m.id===d.maquina&&m.uso===op.uso&&aceita210(op.id,m)))throw Error('Revise a máquina da etapa '+(i+1)+'.');
   return {passo,maquina:d.maquina};
  }
  const cor=d.pintura?.cor?.trim(),tipo=d.pintura?.tipo?.trim();
  if(!cor&&!tipo)return null;
  if(!tipo||!cor)throw Error('Informe o tipo e a cor da tinta na etapa '+(i+1)+'.');
  return {passo,pintura:{tipo,cor}};
 });
 if(detalhes.some(Boolean))resultado.detalhes=detalhes;
 return resultado;
}
function modelosSalvos209(o,item){
 const {s,ctx}=ui;
 if(!s.modelos209?.length)return '';
 const pontuar=m=>['produto','material','acabamento','servico'].filter(k=>m[k]&&normalizar(item[k]||item.contexto?.[k]||(k==='produto'?item.nome:'')).includes(normalizar(m[k])));
 return '<details class="fx-note"><summary>Processos configurados · '+s.modelos209.length+'</summary>'+
  [...s.modelos209].sort((a,b)=>pontuar(b).length-pontuar(a).length).map(m=>{
   const porque=item.vinculo209?[]:pontuar(m);
   return '<div class="cfg209-item"><div><b>'+h(m.nome)+'</b> '+(porque.length?tag('Sugestão por '+porque.join(', '),'mint'):'')+
    '<small>'+h(m.etapas.map(e=>e.nome).concat('Conferir produção',by(s.catalogoCaminhos.saidas,m.saida).nome).join(' → '))+'</small></div>'+
    (ctx.pcp&&rota==='roteiro'&&!o.bloqueada?btn('Usar processo','usar-modelo209',m.id).replace('data-fx=', 'data-item="'+h(item.id)+'" data-os="'+h(o.id)+'" data-fx='):'')+'</div>';
  }).join('')+'</details>';
}
function topoItem211(o,item,perfil){
 const x=item.contexto||{},titulo=x.produto||item.nome||o.categoria||'Produto a conferir';
 const modelo=[x.modelo,x.servico].filter(Boolean).join(' · ');
 const origem=x.produto&&item.nome&&x.produto!==item.nome;
 return '<header class="pl211-ficha"><div><div class="pl211-id"><b>O.S. '+h(o.numero)+'</b> '+h(o.cliente)+'</div>'+
  '<h2>'+h(titulo)+' <span>× '+h(item.qtd)+'</span></h2>'+(modelo?'<p>'+h(modelo)+'</p>':'')+
  componentes221(x.componentes221)+(origem?'<details data-manter211="descricao"><summary>Descrição da ficha</summary>'+h(item.nome)+'</details>':'')+'</div>'+
  '<div class="pl211-dados"><div role="group" aria-label="Medidas · '+h(perfil.medicao?'A confirmar':x.medidas)+'"><small>Medidas</small><b>'+h(perfil.medicao?'A confirmar':x.medidas)+'</b></div>'+
  '<div><small>Origem</small><b>'+h(perfil.destino)+'</b>'+(perfil.externo&&x.temEquipe!=null?'<small>'+h(x.temEquipe?'Equipe na origem':'Sem equipe na origem')+'</small>':'')+'</div>'+
  '<div><small>'+(perfil.agendado?'Agenda do PCP':'Prazo da O.S.')+'</small><b>'+h(perfil.agendado||dataCurta(o.prazo))+'</b>'+(x.data&&x.data<dia()?'<small>Data passada, confira o atendimento</small>':'')+'</div></div></header>';
}
function montarOpcoes211(montar,modelo,atalhos,frentes,s,o,item){
 const escolha=modelo.id?'<p class="fx-muted">As frentes se encontram na montagem. Use Limpar para criar uma sequência livre.</p>':
  '<details data-manter211="operacoes" class="pl211-add"><summary>Adicionar etapa</summary>'+
  '<input type="search" data-op-buscar211 aria-label="Buscar setor ou operação" placeholder="Buscar setor ou operação"><div class="fx-row fx-setores-add">'+montar+'</div><p hidden data-nada211>Nenhuma operação encontrada.</p></details>';
 return '<div class="pl211-ferramentas">'+escolha+
  '<details data-manter211="sequencias"><summary>Trocar sequência</summary><div class="pl211-alternativas">'+
  '<b>Caminhos de produção</b><div class="fx-row">'+atalhos+'</div>'+selecao210(s)+
  (frentes?'<b>Frentes em paralelo</b><div class="fx-row">'+frentes+'</div>':'')+modelosSalvos209(o,item)+'</div></details></div>';
}
function manterPlano211(salvo){
 const caixa=conteudo.querySelector('.pl211');
 if(!caixa)return;
 if(salvo?.id===caixa.dataset.plano211){
  for(const d of caixa.querySelectorAll('[data-manter211]'))d.open=salvo.abertas.includes(d.dataset.manter211);
  const busca=caixa.querySelector('[data-op-buscar211]');
  if(busca&&salvo.busca){busca.value=salvo.busca;filtrarOp211(busca)}
 }
}
function filtrarOp211(campo){
 const txt=normalizar(campo.value),pai=campo.closest('.pl211-add');
 const grupos=pai.querySelectorAll('.v210-ops');
 for(const b of pai.querySelectorAll('[data-fx="passo-add"]')){
  const setor=b.closest('.v210-ops')?.querySelector('b')?.textContent||'';
  b.hidden=!normalizar(setor+' '+b.textContent).includes(txt);
 }
 for(const g of grupos)g.hidden=!g.querySelector('button:not([hidden])');
 pai.querySelector('[data-nada211]').hidden=!!pai.querySelector('button:not([hidden])');
}
// A leitura combina a ficha selecionada com o rascunho em edição. Jamais
// enviar o diagnóstico ao servidor como prova de que o item está liberado.
function guiaDoItem213(item){
 if(!item?.guia213)return null;
 if(caminho?.catalogoId&&caminho.itemId===item.id&&!item.vinculo209?.id)
  return by(item.alternativas213,caminho.catalogoId).guia||null;
 return item.guia213;
}
function faltasRoteiro213(g,passos,saida){
 const erros=[];
 if(!g)return erros;
 for(const r of g.regras||[]){
  if(r.algum&&!r.algum.some(k=>passos.includes(k))||r.saida&&saida!==r.saida)erros.push(r.motivo);
 }
 if(passos.includes('teste-eletrico')&&passos.includes('eletrica')&&passos.lastIndexOf('teste-eletrico')<passos.lastIndexOf('eletrica'))erros.push('Programar o teste final depois da integração elétrica.');
 if(passos.includes('cartela')&&passos.some((k,i)=>i>passos.indexOf('cartela')&&['meio-corte','recorte','impressao'].includes(k)))erros.push('Separar as cartelas após imprimir e recortar.');
 for(const [id,dest] of [['kit-campo','instalacao'],['apoio-os','pronto'],['separar-item','']]){
  if(!passos.includes(id))continue;
  if(!g.passos.includes(id))erros.push('A operação avulsa não corresponde à ficha selecionada.');
  else if(dest&&passos.length!==1)erros.push('Separar a operação avulsa da fabricação.');
  else if(dest&&dest!==saida&&!erros.length)erros.push('Conferir o destino da operação avulsa.');
 }
 return [...new Set(erros)];
}
function nomeConferencia213(p){
 if(p.length!==1)return '';
 return ({'kit-campo':'Conferir kit de instalação','apoio-os':'Conferir apoio da O.S.','separar-item':'Conferir material separado'})[p[0]]||'';
}
function mapaRoteiro213(s,passos,saida,modelo){
 const cat=s.catalogoCaminhos;
 const area=k=>{
  const op=by(cat.operacoes,k);
  const id=k==='soldagem'?'corpo':k==='montar-letras'?'montagem-letras':op.setorId;
  const a=by(s.oficina210,id),grupo=a.id?a:s.oficina210?.find(x=>x.filas?.includes(id));
  return by(s.quadro211,grupo?.id).titulo||grupo?.nome||op.nome||'Revisar setor';
 };
 const lista=[];
 if(modelo?.id){
  // Cada nível mostra as frentes possíveis, sem transformar reuniões em uma sequência linear.
  const niveis=[],colunas=[];
  passos.forEach((k,i)=>{
   const n=1+Math.max(-1,...modelo.depende[i].map(j=>niveis[j]));
   niveis.push(n);(colunas[n]??=new Set()).add(area(k));
  });
  for(const col of colunas)lista.push([...col].join(' + '));
 }else for(const k of passos)if(area(k)!==lista.at(-1))lista.push(area(k));
 if(lista.length){
  lista.push(nomeConferencia213(passos)||'Conferência');
  lista.push(by(cat.saidas,saida).nome||'Definir destino');
  if(saida==='instalacao')lista.push('Conferência da instalação');
 }
 return lista;
}
function painelFicha213(s,item,g,erros){
 if(!g)return '';
 const {saida,passos}=caminho,modelo=by(s.catalogoCaminhos.paralelos,caminho.paralelo);
 const iguais=g.passos.join()===passos.join()&&(g.paralelo||'')===(caminho.paralelo||'');
 const mapa=g.processoId&&!passos.length?g.setores:mapaRoteiro213(s,passos,saida,modelo);
 const avisos=[...erros,...(g.decisoes||[])];
 if(!saida&&passos.length)avisos.push('Escolher o destino do item.');
 const opcoes=(g.opcoes||[]).map((o,i)=>{
  const ativo=o.passos.join()===passos.join()&&(o.paralelo||'')===(caminho.paralelo||'');
  if(faltasRoteiro213(g,o.passos,saida).length)return '';
  return btn(o.nome,'opcao213',String(i),ativo?'fx-selected':'fx-soft').replace('data-fx=', 'aria-pressed="'+ativo+'" data-fx=');
 }).filter(Boolean);
 const controles=[...(g.controles||[])];
 if(saida==='instalacao')controles.push(...(g.controlesInstalacao||['Confirmar cliente, acesso, horário, equipe, veículo, kit, fotos e aceite da visita.']));
 if(['entrega','instalacao'].includes(saida)&&!caminho.equipePlanoId)controles.push('Vincular a equipe antes da saída.');
 if(passos.some(k=>by(s.catalogoCaminhos.operacoes,k).uso))controles.push('Confirmar as máquinas e os operadores habilitados antes da execução.');
 return '<section class="pl213-guia" aria-label="Caminho pela ficha">'+
  '<div class="pl213-top"><strong>'+(modelo.id?'Frentes em paralelo':!g.passos.length&&!passos.length?'Roteiro a definir':iguais?'Caminho pela ficha':'Caminho em edição')+'</strong>'+
  tag(g.base,avisos.length?'gold':'mint')+'</div>'+
  (mapa.length?'<ol aria-label="Setores do item">'+mapa.map((n,i)=>'<li>'+(i?'<span aria-hidden="true">›</span>':'')+h(n)+'</li>').join('')+'</ol>':'')+
  (avisos.length?'<div class="pl213-falta" role="status"><b>Decisão do PCP</b>'+[...new Set(avisos)].map(t=>'<span>'+h(t)+'</span>').join('')+'</div>':'')+
  (opcoes.length>1?'<div class="fx-row pl213-opcoes" role="group" aria-label="Alternativas para este produto">'+opcoes.join('')+'</div>':'')+
  (controles.length?'<details data-manter211="controles213"><summary>Conferências do item</summary><ul>'+controles.map(t=>'<li>'+h(t)+'</li>').join('')+'</ul></details>':'')+
  '</section>';
}
function maquinasDaFicha213(s,passos){
 return passos.map(passo=>{
  const grupo=passo==='cartela'?'nina':passo==='meio-corte'&&passos.includes('cartela')?'plotter':'';
  if(!grupo)return null;
  const ms=maquinasDoSetor(s,'impressao').filter(m=>m.grupo210===grupo&&m.uso==='recorte'&&!m.indisponivel);
  return ms.length===1?{passo,maquina:ms[0].id}:null;
 });
}
function escolherOpcao213(id){
 const {s,ctx}=ui,prever=rota==='prever-caminho'&&ctx.gestao;
 if(!caminho||ocupado||atraso||(!prever&&(!ctx.pcp||rota!=='roteiro')))return;
 const o=prever?by(candidatas(s),tid):by(s.os,osId);
 if(!o.id||o.id!==caminho.osId||o.bloqueada||o.liberada||o.encerrada)return;
 const g=guiaDoItem213(by(o.itens,caminho.itemId)),op=g?.opcoes?.[Number(id)];
 if(!op||!op.passos.length||faltasRoteiro213(g,op.passos,caminho.saida).length)return;
 if(caminho.passos.join()===op.passos.join()&&(caminho.paralelo||'')===(op.paralelo||''))return;
 const detalhes=caminho.detalhes||[];
 if((caminho.tipoLetra||detalhes.some(d=>d?.maquina||d?.pintura))&&
    !confirm('Trocar o caminho do item e limpar as máquinas e especificações do rascunho?'))return;
 delete caminho.tipoLetra;delete caminho.paralelo;
 caminho.passos=op.passos.slice();
 if(op.paralelo)caminho.paralelo=op.paralelo;
 caminho.detalhes=maquinasDaFicha213(s,op.passos);
 render();
}
function planejarCaminho(o,item){
 const {s,ctx}=ui,{operacoes,saidas,paralelos=[]}=s.catalogoCaminhos;
 const perfil=orientacao208(o,item);
 if(!caminho||caminho.osId!==o.id||caminho.itemId!==item.id){
  const sugerir=!item.vinculo209&&perfil.veicular&&item.contexto?.data&&['impressao','acabamento'].every(id=>by(operacoes,id).id);
  caminho={osId:o.id,itemId:item.id,passos:sugerir?['impressao','acabamento']:[],saida:sugerir?'instalacao':perfil.interno?'retirada':''};
  if(item.vinculo209)aplicarReferencia209(item,item.vinculo209.id);
 }
 const {passos,saida}=caminho,op=k=>by(operacoes,k),fim=by(saidas,saida),modelo=by(paralelos,caminho.paralelo);
 const sugestaoId=item.vinculo209?'':sugestao(o,item),modelos=trajetos.filter(m=>m.passos.every(k=>op(k).id));
 const frentes=paralelos.map(m=>btn((sugestaoId===m.id?'Sugestão · ':'')+m.nome,'paralelo',m.id,modelo.id===m.id?'fx-primary':'')).join('');
 const atalhos=modelos.sort((a,b)=>Number(b.id===sugestaoId)-Number(a.id===sugestaoId)).map(m=>
  btn((m.id===sugestaoId?'Sugestão · ':'')+m.nome,'trajeto',m.id,m.passos.join()===passos.join()?'fx-primary':'')).join('');
 const montar=s.oficina210?adicionarOperacoes210(operacoes,s):operacoes.map(p=>btn('+ '+p.nome,'passo-add',p.id,'fx-link')).join('');
 const trilha=modelo.id?passos.map((k,i)=>{
  const anteriores=modelo.depende[i].map(n=>String(n+1)).join(' + ');
  return '<div class="fx-passo">'+tag(i+1,'blue')+'<b>'+(modelo.componentes[i]!==op(k).nome?h(modelo.componentes[i])+' · ':'')+h(op(k).nome)+
   '<br><small class="fx-muted">'+(anteriores?'Após '+h(anteriores):'Início independente')+'</small></b></div>'+detalhePasso(op(k),i);
 }).join(''):passos.map((k,i)=>'<div class="fx-passo" data-ordem-passo219="'+i+'" draggable="true">'+tag(i+1,'blue')+'<b>'+h(op(k).nome)+'</b>'+
  (i?btn('↑','passo-subir',String(i),'fx-soft').replace('data-fx=', 'aria-label="Subir etapa '+(i+1)+'" data-fx='):'')+(i<passos.length-1?btn('↓','passo-descer219',String(i),'fx-soft').replace('data-fx=', 'aria-label="Descer etapa '+(i+1)+'" data-fx='):'')+btn('Remover','passo-remover',String(i),'fx-link').replace('data-fx=', 'aria-label="Remover etapa '+(i+1)+'" data-fx=')+'</div>'+detalhePasso(op(k),i)).join('');
 const emEspera=[...new Set(passos.map(op).filter(p=>!by(s.setores,p.setorId).id).map(p=>p.nome))];
 const preparacao=passos.length&&op(passos.at(-1)).preparacao;
 const final=preparacao?'<p class="fx-note">Adicione a operação de produção que recebe o material ou o projeto.</p>':passos.length?'<div class="fx-passo">'+tag('✓','mint')+'<b>'+h(nomeConferencia213(passos)||'Conferência em '+op(passos.at(-1)).nome)+'</b></div>':'';
 const fimLista=(passos.length&&!preparacao?fim.fim||[]:[]).map(([,nome])=>'<div class="fx-passo">'+tag('→','blue')+'<b>'+h(nome)+'</b></div>').join('');
 const guia=guiaDoItem213(item),erros= faltasRoteiro213(guia,passos,saida);
 const pronto=passos.length&&!preparacao&&saida&&!o.bloqueada&&ctx.pcp&&!erros.length;
 const previa=rota==='prever-caminho'||!ctx.pcp;
 const ficha=by(s.produtos209,caminho.catalogoId);
 const atencao=perfil.externo&&['retirada','pronto'].includes(saida)?'A origem indica serviço externo. Confira a saída escolhida.':
  perfil.interno&&saida&&saida!=='retirada'?'A origem indica retirada. Confira a saída escolhida.':'';
 const motivo=o.bloqueada?'Origem em revisão':erros.length?'Revisar a ficha':!passos.length?'Adicione uma etapa':preparacao?'Inclua uma operação de produção':!saida?'Selecione a saída':'Roteiro e saída definidos';
 const equipe=['instalacao','entrega'].includes(saida)?escalaPrevista208(s,ctx,caminho.equipePlanoId,item.id):'';
 return '<div class="pl211" data-plano211="'+h(JSON.stringify([o.id,item.id]))+'">'+
  (s.oficina210?topoItem211(o,item,perfil):painel(barra('O.S. '+o.numero+' · '+o.cliente,tag(o.categoria||'Produção'))+produto208(o,item)))+
  painelFicha213(s,item,guia,erros)+
  '<div class="pl211-grid"><section class="pl211-box pl211-rota">'+
  '<div class="pl211-title"><div><small>01 &nbsp; PRODUÇÃO</small><h2>Roteiro do item</h2></div>'+tag(passos.length+(passos.length===1?' etapa':' etapas'),'blue')+
  (passos.length?btn('Limpar','passo-limpar','','fx-link'):'')+'</div>'+
  referenciasItem209(s,item,o)+
  (perfil.veicular?'<p class="fx-muted">Confira a aplicação no veículo e inclua o recorte se o projeto pedir.</p>':'')+
  (s.planoMaquinas&&passos.some(passoLetra)?campoPlano(-1,'tipoLetra','Tipo de letra',caminho.tipoLetra,'Ex. letra caixa')+
   (!passos.includes('pintura')&&!modelo.id?btn('+ Pintura','passo-add','pintura','fx-link'):''):'')+
  '<div class="pl211-trilha">'+(trilha||avisoVazio('Adicione uma etapa ou escolha uma sequência para começar.'))+'</div>'+
  montarOpcoes211(montar,modelo,atalhos,frentes,s,o,item)+
  '<div class="pl211-check">'+final+fimLista+(fim.id==='pronto'&&passos.length&&!preparacao?tag('Pronto no próprio setor','mint'):'')+'</div>'+
  '</section><aside class="pl211-side"><section class="pl211-box">'+
  '<div class="pl211-title"><div><small>02 &nbsp; DESTINO</small><h2>Como termina?</h2></div></div>'+
  '<div class="pl211-saidas">'+saidas.map(x=>btn(x.nome,'saida',x.id,x.id===saida?'fx-selected':'').replace('data-fx=','aria-pressed="'+(x.id===saida)+'" data-fx=')).join('')+'</div>'+
  (atencao?'<p class="fx-reason">'+h(atencao)+'</p>':'')+equipe+
  '<small>A saída prevista depende da confirmação da entrega.</small></section>'+
  '<section class="pl211-box pl211-final"><div class="pl211-title"><div><small>03 &nbsp; REVISÃO</small><h2>'+h(motivo)+'</h2></div></div>'+
  (ficha.revisar?'<p><b>Decisão do PCP</b> · '+h(ficha.revisar)+'</p>':'')+
  (emEspera.length?'<p class="fx-note"><b>Somente programação</b> · '+h(emEspera.join(', '))+'. A execução aguarda liberação.</p>':'')+
  (previa?'<div class="pl211-leitura">Prévia da gestão. A gravação é feita pelo PCP.</div>':
   '<button type="button" class="fx-btn fx-primary" data-fx="caminho-gravar" '+(pronto?'':'disabled')+'>Gravar caminho do item</button>')+
  '</section></aside></div></div>';
}
function editarCaminho(op,id){
 const {s,ctx}=ui,prevendo=rota==='prever-caminho'&&ctx.gestao,o=prevendo?by(candidatas(s),tid):by(s.os,osId);
 if(ocupado||atraso||(!prevendo&&rota!=='roteiro')||!s.catalogoCaminhos||!caminho||caminho.osId!==o.id||o.liberada||o.encerrada||o.bloqueada)return aviso('Atualize a ordem para revisar o caminho.');
 const p=caminho.passos.slice(),i=Number(id);
 if(['paralelo','trajeto','passo-limpar'].includes(op)&&(caminho.tipoLetra||caminho.detalhes?.some(d=>d?.maquina||d?.pintura))&&
  !confirm('Substituir este roteiro e limpar as máquinas e especificações do rascunho?'))return;
 if(op==='caminho-gravar'){
  if(prevendo||!ctx.pcp||!p.length||by(s.catalogoCaminhos.operacoes,p.at(-1)).preparacao||!caminho.saida)return;
  const item=by(o.itens,caminho.itemId),perfil=orientacao208(o,item);
  const faltas=faltasRoteiro213(guiaDoItem213(item),p,caminho.saida);
  if(faltas.length)return aviso(faltas.join(' '));
  if(((perfil.externo&&['retirada','pronto'].includes(caminho.saida))||(perfil.interno&&caminho.saida!=='retirada'))&&!confirm('A saída diverge do tipo registrado no PCP de origem. Confirmar o roteiro revisado para este item?'))return;
  const f=by(s.produtos209,caminho.catalogoId);
  if(f.roteiro?.some(t=>normalizar(t).includes('impressao ou recorte'))&&!p.some(k=>k==='impressao'||['recorte','cartela','contorno','meio-corte','corte-total'].includes(k)))return aviso('Defina como produzir o vinil antes de gravar o caminho.');
  if(f.revisar&&!confirm('Etapas a conferir no roteiro · '+f.revisar+'. A sequência de operações e a saída já contemplam o serviço?'))return;
  return executar({tipo:'os.caminho',...comporPlano(caminho)});
 }
 if(op==='paralelo'){
  const modelo=by(s.catalogoCaminhos.paralelos,id);
  if(!modelo.id)return;
  p.splice(0,p.length,...modelo.passos);caminho.paralelo=id;
 }
 if(op==='trajeto'){p.splice(0,p.length,...by(trajetos,id).passos);delete caminho.paralelo}
 if(caminho.paralelo&&['passo-add','passo-remover','passo-subir'].includes(op))return;
 if(op==='saida'&&by(s.catalogoCaminhos.saidas,id).id){caminho.saida=id;if(!['instalacao','entrega'].includes(id))delete caminho.equipePlanoId}
 if(op==='passo-add'&&by(s.catalogoCaminhos.operacoes,id).id)p.push(id);
 if(op==='passo-remover'&&p[i])p.splice(i,1);
 if(op==='passo-subir'&&i>0&&p[i])[p[i-1],p[i]]=[p[i],p[i-1]];
 if(op==='passo-limpar'){p.length=0;caminho.saida='';delete caminho.equipePlanoId;delete caminho.paralelo}
 if(p.length>16||p.some((k,i)=>i&&p[i-1]===k))return aviso('Evite repetir uma operação seguida e use até 16 passos.');
 if(['paralelo','trajeto','passo-limpar'].includes(op)){delete caminho.detalhes;delete caminho.tipoLetra}
 if(caminho.detalhes){
  const dd=caminho.detalhes;
  if(op==='passo-remover')dd.splice(i,1);
  if(op==='passo-subir'&&i>0&&caminho.passos[i])[dd[i-1],dd[i]]=[dd[i],dd[i-1]];
 }
 if(!p.some(passoLetra))delete caminho.tipoLetra;
 caminho.passos=p;render();
}
function roteiro(ts,o){
 const {ctx,s}=ui;
 const caminhos=o.itens.map(i=>'<div class="fx-list">'+(s.planejamento208?produto208(o,i):'<b>'+h(i.id)+' · '+h(i.nome)+' · '+h(i.qtd)+' un.</b>')+
 (o.caminhos?.find(k=>k.itemId===i.id)?.ficha209?'<details><summary>Ficha do produto no planejamento · '+h(resumo209(o.caminhos.find(k=>k.itemId===i.id).ficha209))+(o.caminhos.find(k=>k.itemId===i.id).ficha209.manual?' · Seleção manual':'')+'</summary>'+fichaTecnica209(o.caminhos.find(k=>k.itemId===i.id).ficha209,true)+'</details>':'')+
 (s.planejamento208&&!o.encerrada&&!o.bloqueada&&o.caminhos?.some(k=>k.itemId===i.id&&['instalacao','entrega'].includes(k.saida))?escalaPrevista208(s,ctx,o.caminhos.find(k=>k.itemId===i.id).equipePlanoId,i.id,true):'')+'<div class="fx-row">'+ts.filter(t=>t.itemId===i.id&&t.estado!=='cancelada').map(t=>btn([t.componente,t.nome,rotuloProduzir(s,t)].filter(Boolean).join(' · '),'tarefa',t.id,'fx-'+(estadosCor[t.estado]||'gray'))).join('')+'</div></div>').join('');
 const item=by(o.itens,escolha).id?by(o.itens,escolha):o.itens[0];escolha=item.id;
 let editar='';
 if(s.piloto){
  const soPlano=!!o.origemId&&s.pedidos?.some(p=>p.origemId===o.origemId&&p.somentePlano221);
  const aguarda=soPlano?'<p class="fx-note">Só planejamento. Aguarde a confirmação da ficha do PCP para liberar a produção.</p>':'';
  const pendentes=o.itens.filter(i=>!ts.some(t=>t.itemId===i.id&&t.estado!=='cancelada'));
  if(s.catalogoCaminhos&&pendentes.length&&!o.encerrada&&!o.liberada){
   const atual=by(pendentes,escolha).id?item:pendentes[0];escolha=atual.id;
   return aguarda+(ts.length?painel(barra('Etapas planejadas')+caminhos):'')+
    (pendentes.length>1?campo('Item da O.S.','<select data-item>'+itensDoPedido209(o,pendentes)+'</select>'):'')+
    planejarCaminho(o,atual);
  }
  if(ctx.pcp&&!o.encerrada&&!o.liberada){
   if(!ts.some(t=>t.estado!=='cancelada')){
    editar=painel(barra('Roteiro do piloto')+'<p>Impressão em máquina e acabamento usam JPG aprovado. Outra pessoa confere o item acabado.</p>'+
     (previa.length?previa.map((t,i)=>'<div class="fx-list">'+(i+1)+' · '+h(t.nome)+' · '+h(t.qtd)+' un. · '+nome(s.setores,t.setorId)+'</div>').join('')+
     btn('Gravar etapas','roteiro-gravar','','fx-primary')+btn('Descartar prévia','limpar-previa'):btn('Preparar roteiro','modelo',modeloPiloto,'fx-primary')));
   }else editar=soPlano?aguarda:painel(barra('Liberação pelo PCP')+forms('os.liberar',chk('dossie','Dossiê completo')+chk('medicao','Medição aplicável confirmada')+chk('comercial','Aceite comercial registrado')+chk('tecnica','Liberação técnica registrada')+chk('diretoria','Autorização de início verificada')+sub('Liberar roteiro do piloto')));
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

// PCP acompanha uma especificação por grupo. O estoque aqui é só uma referência do planejamento.
const suprir208=(()=>{
 const fmt=v=>(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:3});
 const reais=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const q=(nome,k='qtd',v='')=>campo(nome,input(k,v,'number','min="0" step="0.001" max="1000000"'));
 const txt=(label,k)=>campo(label,input(k,'','text','maxlength="90"'));
 const calendario=(nome,k,v='')=>campo(nome,input(k,v,'date'));
 // A mesma linha corresponde a uma única necessidade, mesmo com entrega parcial.
 const colunas210=['Solicitações','Verificar estoque','Comprar','Aguardando fornecedor','Recebido ou em estoque','Separado','Liberado no plano'];
 function situacao210(g,l){
  if(l.situacao==='Rever vínculo')return 0;
  if(l.separada===l.necessaria)return l.liberado210?6:5;
  if(l.reservada===l.necessaria)return 4;
  if(g.transito)return 3;
  if(g.etapa||g.unidade==='serviço'||g.saldo||g.recebido||g.recusado||g.historico.some(r=>r.operacao==='saldo'))return 2;
  return l.verificando210?1:0;
 }
 function quadro210(s,hoje){
  const colunas=colunas210.map(nome=>({nome,linhas:[]}));
  const ativas=new Map(s.tarefas.map(t=>[t.id,t])),ordens=new Map(s.os.map(o=>[o.id,o]));
  let risco=0,abertas=0;
  for(const g of s.resumoCompras208||[])for(const l of g.linhas){
   const k=situacao210(g,l),revisar=l.situacao==='Rever vínculo';
   const atencao=revisar||k<6&&Boolean(l.limite&&(l.limite<hoje||l.falta>0&&g.cotacao?.chegada>l.limite));
   if(atencao)risco++;
   if(k<6)abertas++;
   colunas[k].linhas.push({g,l,atencao,revisar,t:ativas.get(l.tarefaId),o:ordens.get(l.osId)});
  }
  for(const col of colunas)col.linhas.sort((a,b)=>Number(b.atencao)-Number(a.atencao)||Number(!!b.t?.prioridade)-Number(!!a.t?.prioridade)||String(a.l.limite).localeCompare(String(b.l.limite)));
  return {colunas,risco,abertas};
 }
 function trilha210(s,hoje){
  const {colunas,risco,abertas}=quadro210(s,hoje);
  const cabecalho=barra('Materiais por etapa',tag(abertas+' em aberto',abertas?'blue':'mint')+tag(risco+' em atenção',risco?'gold':'gray'));
  if(!colunas.some(c=>c.linhas.length))return painel(cabecalho+'<p>Sem necessidades vinculadas. Selecione a O.S. e adicione o material e a etapa que precisam dele.</p>');
  const faixas=colunas.map((c,k)=>'<section class="cp210-col"><div class="fx-row fx-between"><b>'+c.nome+'</b>'+tag(c.linhas.length,k===6?'mint':'blue')+'</div>'+
   c.linhas.map(({g,l,t,o,atencao,revisar})=>{
    const situacao=revisar?'Rever vínculo':l.separada?fmt(l.separada)+' separados':l.reservada?fmt(l.reservada)+' reservados':'';
    return '<button type="button" class="cp210-card" data-fx="compra.abrir" data-key="'+h(l.id)+'">'+
     '<small>O.S. '+h(o?.numero||'a confirmar')+' · '+h(localDoCartao(s,l.setorId))+'</small>'+
     '<strong>'+h(g.material)+'</strong><span>'+h(t?.nome||'Etapa a confirmar')+'</span>'+
     '<span>'+h(fmt(l.necessaria)+' '+g.unidade)+(l.falta>0?' · faltam '+h(fmt(l.falta)+' '+g.unidade):'')+'</span>'+
     '<span class="fx-row">'+tag(dataCurta(l.limite),atencao?'red':'gray')+(t?.prioridade?tag('Prioridade','gold'):'')+
     (situacao?tag(situacao,revisar?'gold':'mint'):'')+'</span></button>';
   }).join('')+(c.linhas.length?'':'<small>Sem itens</small>')+'</section>').join('');
  return painel(cabecalho+'<p class="fx-muted">Uma ficha por etapa e material. Selecione para conferir a O.S. e a reserva do grupo. Liberar no plano não autoriza a produção.</p>'+
   '<div class="cp210-board" role="region" tabindex="0" aria-label="Compras e Almoxarifado por situação">'+faixas+'</div>');
 }
 function focar210(id){
  const linha=Array.from(raiz.querySelectorAll('[data-necessidade210]')).find(x=>x.dataset.necessidade210===id);
  if(!linha)return aviso('A necessidade mudou. Atualize o quadro.');
  linha.focus({preventScroll:true});linha.scrollIntoView({block:'center',inline:'nearest'});
 }
 function tela(s,ctx,o){
  if(!ctx||ctx.posto||!(ctx.pcp||ctx.gestao))return '';

  const todos=s.resumoCompras208||[],pend=todos.filter(g=>g.linhas.some(l=>!l.liberado210));
  const ts=s.tarefas.filter(t=>t.osId===o?.id&&!['concluida','cancelada'].includes(t.estado)&&!t.revisar).map(t=>({id:t.id,nome:t.itemId+' · '+localDoCartao(s,t.setorId)+' · '+t.nome}));
  const editar=ctx.pcp&&!ctx.posto;
  const hoje=new Date(ctx.agora-10800000).toISOString().slice(0,10);
  const abertura=painel(barra('Compras e Almoxarifado',tag(pend.length+' grupos pendentes',pend.length?'gold':'mint'))+
   '<p>Planejamento de todas as O.S. A reserva calculada aqui não movimenta estoque, envia pedidos ou autoriza produção.</p>'+
   (editar&&o?.id&&ts.length&&!o.bloqueada&&!o.encerrada?
   '<details data-compra><summary>Adicionar necessidade · O.S. '+h(o.numero)+'</summary><div class="fx-grid">'+campo('Etapa que depende do material',sel('tarefaId',ts))+
   txt('Material ou serviço e especificação exata','material')+campo('Unidade',sel('unidade',['un','m','m²','kg','L','serviço'].map(id=>({id,nome:id})),'un',''))+
   q('Quantidade necessária')+calendario('Data limite','limite',o.prazo)+'</div>'+btn('Incluir no plano','compra.incluir',o.id,'fx-primary')+'</details>':
   editar?'<p>Selecione uma O.S. com etapas abertas para incluir uma necessidade.</p>':''));
  return abertura+trilha210(s,hoje)+todos.filter(g=>g.linhas.length||g.historico.length).sort((a,b)=>(a.limite||'9999').localeCompare(b.limite||'9999')).map(g=>{
   const campoAcao=(acao,titulo,campos='',linha='')=>editar?'<div class="fx-row" data-compra data-linha="'+h(linha)+'">'+campos+btn(titulo,'compra.'+acao,g.id,'fx-soft')+'</div>':'';
   const cot=g.cotacao,ref=txt('Referência do documento','referencia'),externo=g.unidade==='serviço';
   const cots=g.historico.filter(x=>x.operacao==='cotar'),ultima=cots.at(-1),anterior=cots.at(-2);
   const risco=g.limite&&(g.limite<hoje||cot?.chegada>g.limite);
   const un=x=>h(fmt(x)+' '+g.unidade);
   const detalhe=g.linhas.map(l=>{
    const ordem=by(s.os,l.osId),t=by(s.tarefas,l.tarefaId);
    const fase=situacao210(g,l);
    const situacao=l.situacao==='Rever vínculo'?l.situacao:colunas210[fase];
    return '<section class="fx-list" tabindex="-1" data-necessidade210="'+h(l.id)+'">'+barra('O.S. '+(ordem.numero||'a confirmar')+' · '+(ordem.cliente||'Cadastro a conferir'),tag(situacao,fase>=5?'mint':'gold'))+
    '<p>'+h(localDoCartao(s,l.setorId))+' · '+h(t.nome)+' · Até '+h(dataCurta(l.limite))+'</p>'+
    '<p>Necessidade '+un(l.necessaria)+' · Reserva '+un(l.reservada)+' · Separado '+un(l.separada)+' · Falta '+un(l.falta)+'</p>'+
    (fase===0&&!g.pendente?campoAcao('verificar','Verificar estoque','',l.id):'')+
    (fase===5&&!g.pendente&&!ordem.encerrada&&!ordem.cancelada&&!ordem.bloqueada&&!t.revisar&&t.id&&!['concluida','cancelada'].includes(t.estado)?campoAcao('liberar','Confirmar material da etapa no plano','',l.id):'')+
    (l.liberado210?'<small>Conferido no plano · '+h(data(l.liberado210.em))+'</small>':'')+
    (!g.pendente&&l.reservada>l.separada?campoAcao('separar','Registrar separação no plano',q('Separar','qtd',(l.reservada-l.separada)/1000),l.id):'')+
    (!g.etapa&&!l.separada&&!g.recebido?campoAcao('retirar','Retirar necessidade','',l.id):'')+'</section>';
   }).join('');
   let acoes='';
   if(g.pendente)acoes='<p class="fx-reason">Confira as etapas alteradas antes de continuar.</p>';
   else if(!g.etapa){
    if(!externo)acoes+=campoAcao('saldo','Recalcular reservas',q('Total disponível de referência, sem compras deste plano','qtd',g.saldo/1000));
    if(g.aComprar)acoes+=campoAcao('cotar','Registrar cotação',txt('Fornecedor','fornecedor')+campo('Preço por unidade (R$)',input('preco','','number','min="0.01" step="0.01"'))+calendario('Chegada prevista','chegada'));
   }else if(!g.transito)acoes=campoAcao(g.etapa==='Aguardando aprovação'?'aprovacao':'pedido',g.etapa==='Aguardando aprovação'?'Vincular aprovação externa':externo?'Vincular envio ao fornecedor':'Vincular pedido já emitido',ref)+campoAcao('cancelar','Rever cotação');
   else acoes=campoAcao('receber','Registrar conferência no plano',q('Aprovado','qtd',0)+q('Recusado','recusadas',0)+txt('NF e remessa ou protocolo','referencia'));
   return painel(barra(g.material,tag(g.pendente?'Revisar':g.etapa||(g.aComprar?'Cotar':g.separado<g.necessario?'Separar':g.linhas.some(l=>!l.liberado210)?'Confirmar separação':'Em dia'),g.pendente||risco?'red':'blue'))+
    (risco?'<p class="fx-reason">Prazo em risco · primeira necessidade em '+h(dataCurta(g.limite))+'</p>':'')+
    '<div class="fx-grid">'+linha('Para reservar',fmt(g.falta)+' '+g.unidade)+linha('Saldo livre',fmt(g.livre)+' '+g.unidade)+linha('Encomendado',fmt(g.transito)+' '+g.unidade)+linha('Falta pedir',fmt(g.aComprar)+' '+g.unidade)+'</div>'+
    (ultima?'<p>Última cotação · '+h(ultima.fornecedor)+' · '+reais(ultima.centavos)+' por '+h(g.unidade)+(anterior?' · Anterior '+reais(anterior.centavos):'')+(cot?' · Previsto para '+h(dataCurta(cot.chegada)):'')+'</p>':'')+
    detalhe+acoes+'<details><summary>Histórico · '+g.historico.length+(g.historico.length===1?' registro':' registros')+'</summary>'+g.historico.slice().reverse().map(x=>'<p>'+h(data(x.em))+' · '+h(by(s.pessoas,x.por).nome||'PCP')+' · '+h(({verificar:'Verificação de estoque',liberar:'Conferência da separação no plano',incluir:'Necessidade',saldo:'Estoque de referência',cotar:'Cotação',aprovacao:'Aprovação vinculada',pedido:'Encaminhamento',receber:'Recebimento',separar:'Separação',retirar:'Retirada do plano',cancelar:'Revisão'})[x.operacao])+(x.referencia?' · '+h(x.referencia):'')+
     (x.fornecedor?' · '+h(x.fornecedor)+' · '+reais(x.centavos):'')+(x.qtd!=null?' · '+un(x.qtd):'')+(x.recusadas?' · Recusado '+un(x.recusadas):'')+
     (x.rateio||[]).map(l=>' · O.S. '+h(by(s.os,l.osId).numero)+' · '+un(l.qtd)+' · Custo estimado '+reais(l.centavos)).join('')+'</p>').join('')+'</details>');
  }).join('');
 }
 async function acao(op,id,el){
  if(rota!=='compras'||ui.ctx.posto||!(ui.ctx.pcp||ui.ctx.gestao))return;
  if(op==='compra.abrir')return focar210(id);
  if(!ui.ctx.pcp||ui.ctx.posto)return;
  const box=el.closest('[data-compra]'),c={tipo:op,id,linha:box.dataset.linha};
  if(op==='compra.retirar'&&!confirm('Retirar esta necessidade e recalcular as reservas do plano?'))return;
  if(op==='compra.incluir')c.osId=id;
  for(const f of box.querySelectorAll('input,select')){
   if(!f.value||!f.checkValidity())throw Error('Confira o campo '+f.parentElement.textContent.trim().split('\n')[0]+'.');
   if(f.type==='number')c[f.name==='preco'?'centavos':f.name]=Math.round(Number(f.value)*(f.name==='preco'?100:1000));
   else c[f.name]=f.value;
  }
  return executar(c);
 }
 return {tela,acao,quadro210,situacao210};
})();

// Quadro auxiliar do PCP. As posições sempre pertencem a um item e a uma revisão.
function painelKits(s,ctx,o){
 if(ctx.posto||!ctx.pcp&&!ctx.gestao)return '';
 if(!o?.id)return avisoVazio('Escolha uma O.S. para ver os lotes.');
 const resumo=s.resumoKits;
 if(!resumo)return avisoVazio('Atualize para consultar os planos de montagem.');
 const pode=ctx.pcp&&!o.encerrada&&!o.bloqueada;
 const legenda=painel(barra('Lotes e montagem',tag('Planejamento do PCP','blue'))+
  '<p>O.S. '+h(o.numero)+' · '+h(o.cliente)+'</p>'+
  '<p class="fx-muted">Cada posição representa uma unidade do item na mesma revisão. Registros de planejamento ficam separados das baixas de produção, estoque e entrega.</p>');
 const saidas={instalacao:'Instalação',entrega:'Entrega',retirada:'Retirada',pronto:'Pronto no setor'};
 return legenda+o.itens.map(i=>{
  const k=s.kits?.find(x=>x.osId===o.id&&x.itemId===i.id);
  const r=k&&by(resumo.itens,k.id),m=k&&by(resumo.modelos,k.modelo);
  const botao=(txt,tipo,cl='fx-soft')=>btn(txt,'kit.'+tipo,i.id,cl);
  const parte=(titulo,miolo)=>'<details class="fx-list"><summary><b>'+h(titulo)+'</b></summary>'+miolo+'</details>';
  const dados=(campoNome,titulo,exemplo)=>campo(titulo,input(campoNome,'','text','maxlength="96" placeholder="'+h(exemplo)+'" autocomplete="off"'));
  const criar='<div data-kit-plano class="fx-form">'+
   '<div class="fx-grid">'+campo('Tipo de conjunto',sel('modelo',resumo.modelos,k?.modelo,'Escolher modelo'))+
   campo('Unidades por lote',input('lote',k?.lote||i.qtd,'number','min="1" max="'+Number(i.qtd)+'" step="1"'))+
   dados('revisao','Referência do projeto e revisão','Ex. Letreiro R03')+'</div>'+
   (k?'<p class="fx-note">A revisão anterior ficará no histórico. A nova começa com todas as posições pendentes.</p>':'')+
   botao(k?'Criar nova revisão':'Planejar lotes','planejar','fx-primary')+'</div>';
  const titulo=barra('Item '+i.id+' · '+i.nome,tag(i.qtd+' un.'));
  if(!k)return painel(titulo+(pode?(i.qtd>1000?'Planejamento por posição disponível para até 1.000 unidades.':criar):avisoVazio('Sem plano de lotes.')));
  if(!r?.id||!m?.id)return painel(titulo+avisoVazio('Plano indisponível. Atualize o quadro.'));
  const faixa=(a,b)=>a===b?String(a):a+'-'+b;
  const lista=(p,t)=>p?'<p><b>'+h(t)+'</b> · '+h(p)+'</p>':'';
  const lotes=r.lotes.map((l,n)=>'<div class="fx-row fx-between"><span>Lote '+(n+1)+' · '+faixa(l.de,l.ate)+'</span><span>'+l.aptas+' aptas · '+l.prontas+' separadas</span>'+
   (pode&&!r.trava?btn('Usar posições','kit.faixa',faixa(l.de,l.ate),'fx-link'):'')+'</div>').join('')+
   (r.totalLotes>r.lotes.length?'<p class="fx-muted">Primeiros '+r.lotes.length+' lotes. Informe as demais posições no campo abaixo.</p>':'');
  const componentes=m.partes.map((n,j)=>{
   const c=r.componentes[j];
   return parte(n+' · '+c.recebidas+' de '+k.qtd+' recebidas',lista(c.disponiveis,'Recebidas')+lista(c.viagem,'Em transporte interno')+lista(c.faltam,'Ainda sem registro')+lista(c.refazer,'Refazer ou repor'));
  }).join('');
  const posicoes='<div class="fx-grid">'+campo('Posições do item',input('posicoes','','text','maxlength="5000" autocomplete="off" placeholder="Ex. 1-6 ou 2, 5"'))+
   dados('ref','Referência, evidência ou motivo','Ex. caixa B, prateleira 2')+'</div>';
  const atalho=(p)=>p?'<div class="fx-row">'+btn('Usar posições '+p,'kit.faixa',p,'fx-link')+'</div>':'';
  const qualidade=(criterios,tipo)=>'<div class="fx-grid">'+criterios.map(x=>chk(tipo,x,false,x)).join('')+'</div>';
  const comandos='<div class="fx-form">'+
   (k.modelo==='brinde'&&!k.amostra?'<div class="fx-note">Personalização aguarda amostra. Informe a referência da aprovação abaixo. '+botao('Vincular amostra','amostra')+'</div>':'')+
   posicoes+
   '<div class="fx-row">'+campo('Componente',sel('parte',m.partes.map((nome,j)=>({id:String(j),nome})),'','Escolher peça'))+
   botao('Em transporte','transporte')+botao('Registrar recebimento','receber','fx-primary')+'</div>'+
   chk('compativel','Conferi as posições, o encaixe e a revisão '+k.referencia+'.')+
   '<div class="fx-row">'+botao('Isolar para retrabalho','retrabalho','fx-danger')+botao('Registrar perda','perda')+'</div></div>'+
   '<h3>Conjunto por posição</h3><p class="fx-muted">Use as posições e a referência acima em cada etapa. Para uma reposição, registre o recebimento do componente corrigido.</p>'+
   '<div class="fx-row">'+(r.aptas?botao('Usar as '+r.aptas+' aptas','aptas'):'')+botao('Registrar montagem','montar','fx-primary')+'</div>'+
   parte('Conferir produção',atalho(r.conferir)+qualidade(r.qualidade,'qualidade')+botao('Registrar conferência','conferir'))+
   parte('Embalagem e expedição',atalho(r.embalar)+botao('Registrar embalagem','embalar')+
    (['instalacao','entrega','retirada'].includes(r.saida)?'<h3>Separação para '+h(saidas[r.saida].toLowerCase())+'</h3>'+atalho(r.separar)+qualidade(r.expedicao,'expedicao')+botao('Registrar separação','separar'):'<p>Defina uma saída no roteiro para conferir a separação.</p>'));
  const acoes={amostra:'Amostra',receber:'Recebimento',transporte:'Em trânsito',retrabalho:'Retrabalho',perda:'Perda',montar:'Montagem',conferir:'Conferência',embalar:'Embalagem',separar:'Separação'};
  const historico=parte('Histórico do plano · '+k.movimentos.length,k.movimentos.slice(-20).reverse().map(a=>'<div class="fx-list"><b>'+h(acoes[a.acao.slice(4)])+'</b> '+h(m.partes[a.parte]||'')+' · '+h(a.posicoes||'')+'<p>'+h(a.referencia)+'</p><small>'+data(a.em)+' · '+h(by(s.pessoas,a.por).nome||'PCP')+'</small></div>').join('')+
   (k.movimentos.length>20?'<small>Últimos 20 movimentos</small>':'')+(k.anteriores||[]).map(a=>'<p>Revisão arquivada · '+h(a.referencia)+' · '+a.movimentos.length+' registros</p>').join(''));
  return painel('<div data-kit="'+h(k.id)+'">'+titulo+
   '<p>'+h(m.nome)+' · '+h(k.referencia)+' · '+h(m.destino)+' · '+h(saidas[r.saida]||'Saída a definir')+'</p>'+
   (r.trava?'<p class="fx-note">'+h(r.trava)+'</p>':'')+
   '<div class="fx-nums">'+linha('Aptas para montar',r.aptas)+linha('Montadas',r.montadas)+linha('Conferidas',r.conferidas)+linha('Embaladas',r.embaladas)+linha('Separadas',r.prontas)+linha('A separar',k.qtd-r.prontas)+'</div>'+
   lista(r.posicoes,'Posições aptas')+lista(r.faltas,'Pendentes')+lista(r.reparos,'Retrabalho ou reposição')+lista(r.conferir,'A conferir')+lista(r.embalar,'A embalar')+lista(r.separar,'Embaladas aguardando separação')+lista(r.separadas,'Já separadas')+
   '<small>'+k.perdas+' perdas · '+k.reposicoes+' reposições · Lotes separados '+r.lotesProntos+' de '+r.totalLotes+'</small>'+
   '<div class="fx-grid"><section><h3>Componentes</h3>'+componentes+parte('Lotes de até '+k.lote+' un.',lotes)+'</section><section>'+
   (pode&&!r.trava?comandos:'')+historico+(pode?parte('Replanejar este item',criar):'')+'</section></div></div>');
 }).join('');
}
async function acaoKits(op,id,el){
 const {s,ctx}=ui;
 if(!ctx?.pcp||ctx.posto||ocupado||atraso||!el?.isConnected)return aviso('Atualize a ordem para alterar o plano.');
 const o=by(s.os,osId),area=el.closest('[data-kit]'),k=by(s.kits,area?.dataset.kit);
 if(k.id&&k.osId!==o.id)return aviso('Atualize a ordem.');
 const valor=(em,chave)=>em.querySelector('[name="'+chave+'"]').value.trim();
 const cmd={tipo:op,osId:o.id,itemId:id,kitId:k.id};
 if(op==='kit.planejar'){
  const plano=el.closest('[data-kit-plano]');
  if(k.id&&!confirm('Arquivar a revisão anterior e iniciar um novo plano sem peças recebidas?'))return;
  return executar({...cmd,modelo:valor(plano,'modelo'),lote:Number(valor(plano,'lote')),referencia:valor(plano,'revisao'),substituir:!!k.id});
 }
 if(!k.id)return aviso('Atualize o plano.');
 if(op==='kit.faixa'||op==='kit.aptas'){
  const entrada=area.querySelector('[name=posicoes]');
  entrada.value=op==='kit.faixa'?id:by(s.resumoKits.itens,k.id).posicoes;
  entrada.focus();return;
 }
 if(k.itemId!==id)return aviso('O item mudou. Atualize o plano.');
 const posicoes=valor(area,'posicoes'),referencia=valor(area,'ref');
 const parte=valor(area,'parte'),compativel=area.querySelector('[name=compativel]').checked;
 const chave=op==='kit.conferir'?'qualidade':'expedicao';
 const criterios=[...area.querySelectorAll('[name="'+chave+'"]:checked')].map(x=>x.value);
 if((op==='kit.perda'||op==='kit.retrabalho')&&!confirm('Isolar apenas as posições informadas e exigir nova conferência dessas peças?'))return;
 return executar({...cmd,parte:parte===''?null:Number(parte),posicoes,referencia,revisao:k.referencia,compativel,criterios});
}


// Planejamento do PCP. Este painel não chama os comandos operacionais de visita.

// Dados reais da Performance e planejamento da frota. Não grava nos cadastros de origem.
const vistas211=(()=>{
 const ls=x=>Array.isArray(x)?x:[];
 const animais=new Set(['aguia','leao','pantera','lobo','tigre','falcao','carcara','onca','lobo-guara','touro']);
 function marca(e){
  const src=typeof e?.logo==='string'&&e.logo.length<=40000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(e.logo)?e.logo:
   animais.has(e?.animal)?'equipe-'+e.animal+'.webp':'';
  return src?'<img class="inst211-logo" loading="lazy" alt="" width="40" height="40" src="'+h(src)+'">':'';
 }
 function periodo(mes,hoje){
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)||mes>hoje.slice(0,7))return null;
  const fim=new Date(Date.UTC(Number(mes.slice(0,4)),Number(mes.slice(5)),0)).toISOString().slice(0,10);
  return {de:mes+'-01',ate:fim<hoje?fim:hoje};
 }
 function ranking(r,p){
  if(!p||r?.criterio!=='valor-confirmado'||r.periodo?.de!==p.de||r.periodo?.ate!==p.ate||!Array.isArray(r.equipes)||!r.resumo||r.resumo.equipes!==r.equipes.length||
     typeof r.fechado!=='boolean'||![r.resumo.entregasConfirmadas,r.resumo.aConferir].every(v=>Number.isInteger(v)&&v>=0)||
     r.equipes.some(e=>!Number.isSafeInteger(e?.posicao)||e.posicao<1||!e.nome||!Number.isInteger(e.entregas)||!Number.isFinite(e.equivalentes)))throw Error('Confira a fonte.');
  const n=r.resumo;
  const linhas=r.equipes.map(e=>'<article><strong>'+h(e.posicao)+'º</strong>'+marca(e)+'<div><b>'+h(e.nome)+'</b><small>'+
   h(({individual:'Individual',composicao:'Composição',equipe:'Equipe'})[e.tipo]||'Participação')+' · '+h(e.entregas)+(e.entregas===1?' entrega':' entregas')+'</small><small>'+
   h(e.equivalentes.toLocaleString('pt-BR',{maximumFractionDigits:2}))+(e.equivalentes===1?' O.S. equivalente':' O.S. equivalentes')+'</small></div></article>').join('');
  return '<div class="fx-row">'+tag(r.fechado?'Fechado'+(r.revisao?' · revisão '+r.revisao:''):'Provisório',r.fechado?'mint':'gold')+
   '<small>'+h(dataCurta(p.de))+' a '+h(dataCurta(p.ate))+' · '+h(n.entregasConfirmadas)+(n.entregasConfirmadas===1?' entrega conferida · ':' entregas conferidas · ')+h(n.aConferir)+' a conferir</small></div>'+
   (linhas?'<div class="inst211-top">'+linhas+'</div>':avisoVazio('Nenhuma participação classificada por valor no período.'))+
   '<p class="fx-muted">Performance do PCP · Todas as equipes e participações do período, por valor confirmado. Inclui entregas de outras O.S. Cada equipe recebe sua parcela nas entregas compartilhadas. A programação fica fora do ranking.</p>'+
   [n.semBase?n.semBase+' aguardando base':'',n.semPontos?n.semPontos+' sem pontos por retrabalho':'',n.falhaComprovada?n.falhaComprovada+' sem pontos por falha comprovada':'',r.avisoDecisoes].filter(Boolean).map(v=>'<p class="inst210-aviso">'+h(v)+'</p>').join('');
 }
 function dataLocal(t){return new Date((Number.isFinite(t)?t:Date.now())-10800000).toISOString().slice(0,10)}
 function painelRanking(c){
  const mes=dataLocal(c.agora).slice(0,7);
  return painel(barra('Ranking de entregas', '<div class="fx-row"><input aria-label="Mês do ranking" data-mes211 type="month" min="2000-01" max="'+mes+'" value="'+mes+'"><button class="fx-btn" type="button" data-repetir211>Atualizar ranking</button></div>')+
   '<div data-ranking211 aria-live="polite">Consultando a Performance...</div>');
 }
 function carregar(el,ctx,permitido){
  const alvo=el.querySelector('[data-ranking211]'),campo=el.querySelector('[data-mes211]');
  if(!alvo||!campo||ctx.posto||!(ctx.pcp||ctx.gestao))return;
  if(demo){alvo.textContent='Ranking oficial indisponível na demonstração.';campo.disabled=true;el.querySelector('[data-repetir211]').disabled=true;return}
  let seq=0;
  const atualizar=async()=>{
   if(permitido&&!permitido())return;
   const id=++seq,g=geracao,p=periodo(campo.value,dataLocal(ctx.agora));
   if(!p){alvo.textContent='Selecione um mês até o atual.';return}
   alvo.textContent='Consultando a Performance...';
   const valido=()=>id===seq&&geracao===g&&alvo.isConnected&&ui.ctx?.id===ctx.id&&(permitido?permitido():rota==='saidas');
   try{
    const r=await request({action:'performanceRankingEquipe',...p,ordemValor:true});
    if(valido())alvo.innerHTML=ranking(r,p);
   }catch{if(valido())alvo.textContent='Ranking temporariamente indisponível. Use Atualizar ranking.'}
  };
  campo.addEventListener('change',atualizar);el.querySelector('[data-repetir211]').onclick=atualizar;
  atualizar();
 }
 function janela(v){
  const margem=Number(v.deslocamento??0)*60000;
  const minuto=h=>Date.parse(v.data+'T'+h+':00-03:00');
  const inicio=minuto(v.inicio),fim=minuto(v.fim);
  if(!Number.isFinite(inicio)||!Number.isFinite(fim)||inicio>=fim||!Number.isInteger(margem)||margem<0||margem>86400000)return null;
  return {inicio:inicio-margem,fim:fim+margem,pendente:!!((v.saida||v.partida)&&!v.retorno)};
 }
 const sobrepoe=(a,b)=>a.inicio<(b.pendente?Infinity:b.fim)&&b.inicio<(a.pendente?Infinity:a.fim);
 const uso=s=>[...ls(s.visitas),...ls(s.saidas208)].filter(v=>!v.cancelada&&v.veiculoId);
 function agenda(s,dia){
  const ini=Date.parse(dia+'T00:00:00-03:00');
  const corte={inicio:ini,fim:ini+86400000};
  const carros=ls(s.elencoPCP211?.frota).map(c=>({...c,viagens:[]}));
  for(const v of uso(s)){
   const j=janela(v);
   if(j&&!sobrepoe(corte,j))continue;
   let carro=carros.find(f=>f.id===v.veiculoId);
   if(!carro){carro={id:v.veiculoId,nome:v.escala?.veiculo||'Veículo histórico',motivo:'Sem vínculo atual',viagens:[],historico:true};carros.push(carro)}
   carro.viagens.push({v,j,plano:ls(s.saidas208).includes(v)});
  }
  for(const f of carros){
   f.viagens.sort((a,b)=>(a.j?.inicio||0)-(b.j?.inicio||0));
   for(const i of f.viagens)i.alerta=!i.j?'Horário a conferir':i.j.pendente?'Retorno pendente':
    f.viagens.some(p=>p!==i&&p.j&&sobrepoe(i.j,p.j))?'Sobreposição':'';
  }
  return carros;
 }
 function simular211(s,carro,op){
  if(!op||!op.pessoas&&!op.de&&!op.ate)return '';
  if(op.pessoas&&(!Number.isInteger(+op.pessoas)||+op.pessoas<1||+op.pessoas>100))return 'Revise a quantidade de pessoas';
  if(op.pessoas&&(!carro.lugares||+op.pessoas>carro.lugares))return carro.lugares?'Lotação insuficiente':'Lotação não informada';
  if(op.de||op.ate){
   const j=janela({data:op.dia,inicio:op.de,fim:op.ate});
   if(!j)return 'Revise saída e retorno';
   const planos=uso(s).filter(v=>v.veiculoId===carro.id).map(janela);
   if(planos.some(v=>!v))return 'Horário a conferir';
   if(planos.some(v=>sobrepoe(j,v)))return 'Conflito na agenda';
  }
  return op.de?(op.pessoas?'Horário e lotação compatíveis':'Sem conflito na agenda'):'Atende à lotação';
 }
 function quadroFrota(s,dia,op){
  const carros=agenda(s,dia),viagens=carros.flatMap(f=>f.viagens);
  const resumo='<div class="fx-row">'+tag(carros.filter(f=>!f.historico).length+' no cadastro')+
   tag('Para planejar · '+carros.filter(f=>!f.motivo).length,'mint')+tag('Janelas no dia · '+viagens.length,'blue')+
   tag('Com alerta · '+viagens.filter(x=>x.alerta).length,viagens.some(x=>x.alerta)?'gold':'gray')+'</div>';
  return resumo+(carros.length?'<div class="inst211-carros">'+carros.map(f=>{
   const sim=simular211(s,f,op);
   const marca=f.motivo||((f.viagens.length?f.viagens.length+(f.viagens.length===1?' alocação':' alocações'):'Sem previsão no dia'));
   return '<section><div class="fx-row">'+tag(marca,f.motivo?'gold':f.viagens.length?'blue':'mint')+'</div><b><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 17V9h13v8M15 11h4l3 4v2h-2M2 17h2m4 0h8"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/></svg>'+h(f.nome)+'</b>'+
    '<small>'+h([f.modelo!==f.nome?f.modelo:'',f.placa,f.lugares?f.lugares+(f.lugares===1?' lugar':' lugares'):'Lotação a confirmar'].filter(Boolean).join(' · '))+'</small>'+
    (sim?tag(sim,/^(Atende|Sem conflito|Horário e lotação)/.test(sim)?'blue':'gold'):'')+
    f.viagens.map(({v,j,alerta,plano})=>{
     const o=by(s.os,v.osId);
     return '<article><b>'+h(o.id?'O.S. '+o.numero:'Visita registrada')+' · '+h(v.escala?.equipe||by(s.equipesPlano208,v.equipeId).nome||'Equipe a conferir')+'</b>'+
      '<small>'+h([plano?'Plano':'Visita',j?data(j.inicio)+' → '+data(j.fim):'',v.escala?.condutor].filter(Boolean).join(' · '))+'</small>'+
      (alerta?tag(alerta,'red'):'')+
      (plano&&o.id?btn('Ver programação','saida.abrir',JSON.stringify([o.id,v.itemId,v.id]),'fx-link'):'')+'</article>';
    }).join('')+'</section>';
  }).join('')+'</div>':avisoVazio('Nenhum veículo retornado pelo elenco do PCP.'));
 }
 function frota(s,c){
  if(!c||c.posto||!(c.gestao||c.pcp))return '';
  const d=dataLocal(c.agora);
  return painel(barra('Frota e alocação', '<div class="fx-row"><input type="date" data-dia211 aria-label="Dia da frota" value="'+d+'">'+btn(c.pcp?'Planejar saída':'Consultar saídas','nav','saidas','fx-soft')+'</div>')+
   '<p class="fx-muted">Ativos do Painel · Horários de Brasília com ida e volta. Apenas visitas e planos vinculados a este fluxo. Confirme a disponibilidade operacional antes de sair.</p>'+
   '<div class="os211-sim"><div><b>Simular uma saída</b><small>Compare horários e lotação, incluindo quem dirige. A simulação não reserva o carro.</small></div>'+
   campo('Saída','<input type="time" data-sim211="de">')+campo('Retorno','<input type="time" data-sim211="ate">')+
   campo('Pessoas','<input type="number" min="1" max="100" data-sim211="pessoas" placeholder="Total">')+
   '<button type="button" class="fx-btn" data-limpar211>Limpar</button></div>'+
   '<div data-frota211 aria-live="polite">'+(Array.isArray(s.elencoPCP211?.frota)?quadroFrota(s,d):avisoVazio('Elenco de veículos indisponível nesta versão.'))+'</div>');
 }
 function conflitos(s,v,n){
  const j=janela(v),a=uso(s);
  return ls(s.resumoSaidas208?.veiculos).filter(f=>!f.simulado).map(f=>{
   const planos=a.filter(x=>x.veiculoId===f.id);
   const aviso=n>f.lugares?'Lotação insuficiente':!j?'Defina data e horários':
    planos.some(x=>!janela(x))?'Rever horários':
    planos.some(x=>janela(x).pendente&&sobrepoe(j,janela(x)))?'Retorno pendente':
    planos.some(x=>sobrepoe(j,janela(x)))?'Horário ocupado':'';
   return {f,aviso};
  });
 }
 function atualizar(box,s){
  const alvo=box?.querySelector('[data-carros211]');
  if(!alvo||!Array.isArray(s.elencoPCP211?.frota))return;
  const valor=k=>box.querySelector('[name='+k+']')?.value||'';
  const ocupantes=new Set([...Array.from(box.querySelectorAll('[name=pessoas]:checked:not(:disabled)'),x=>x.value),valor('liderId'),valor('motoristaId')].filter(Boolean));
  const janelaAtual={data:valor('data'),inicio:valor('inicio'),fim:valor('fim'),deslocamento:valor('deslocamento')};
  const carros=conflitos(s,janelaAtual,ocupantes.size);
  alvo.innerHTML='<b>Veículo · '+ocupantes.size+(ocupantes.size===1?' pessoa prevista':' pessoas previstas')+'</b><p class="fx-muted">A janela inclui o deslocamento. A validação final ocorre ao salvar o plano.</p><div class="inst211-opcoes">'+
   carros.map(({f,aviso})=>'<button type="button" class="fx-btn" data-carro211="'+h(f.id)+'" aria-pressed="'+(valor('veiculoId')===f.id)+'" '+(aviso?'disabled':'')+'><b>'+h(f.nome)+'</b><small>'+h([by(s.elencoPCP211.frota,f.id).placa,f.lugares+(f.lugares===1?' lugar':' lugares')].filter(Boolean).join(' · '))+'</small>'+tag(aviso||'Sem conflito no plano',aviso?'gold':'mint')+'</button>').join('')+'</div>';
  const atual=carros.find(x=>x.f.id===valor('veiculoId'));
  if(atual?.aviso)alvo.innerHTML+='<p class="inst210-aviso">Veículo selecionado · '+h(atual.aviso)+'</p>';
  alvo.onclick=e=>{
   const b=e.target.closest('button[data-carro211]');
   if(!b||b.disabled)return;
   const select=box.querySelector('[name=veiculoId]');
   select.value=b.dataset.carro211;select.dispatchEvent(new Event('change',{bubbles:true}));
  };
 }
 return {agenda,conflitos,janela,marca,ranking,periodo,painelRanking,carregar,frota,quadroFrota,atualizar,simular211};
})();
// fim das projeções 211

// Duas programações, um único cartão por item. Os registros são do planejamento.
const controleCampo214=(()=>{
 const pre=[['cliente','Cliente avisado e horário confirmado'],['local','Acesso, medidas do local e base verificados'],['produto','Produto, medidas e layout conferidos'],['equipe','Equipe, veículo e rota confirmados'],['kit','Materiais, fixações, ferramentas e EPIs separados'],['seguranca','Autorizações e condições de segurança verificadas']];
 const pos=[['projeto','Posição e medidas conforme o projeto'],['acabamento','Alinhamento, fixação e acabamento conferidos'],['funcionamento','Funcionamento testado, se aplicável'],['limpeza','Local limpo e organizado'],['fotos','Fotos finais conferidas'],['aceite','Aceite do cliente verificado']];
 const estados={previsao:'Em produção',programar:'A programar',programada:'Agendada no plano',campo:'Em campo',conferir:'A conferir',retorno:'Nova ida',revisar:'Rever vínculo ou saldo',concluida:'Conferida no cadastro',simulada:'Ciclo simulado'};
 const mesmo=(x,v)=>x.osId===v.osId&&x.itemId===v.itemId;
 const registro=(s,v)=>(s.controles214||[]).find(a=>a.id===v.id&&mesmo(a,v))||{};
 const janela=v=>[dataCurta(v.data),v.inicio&&v.fim?v.inicio+'–'+v.fim:v.inicio||v.hora||v.periodo].filter(Boolean).join(' · ');
 const faltas=(lista,feitas)=>lista.filter(([k])=>!feitas?.includes(k));
 function duracao(a){
  if(!a.inicio)return '';
  if(!a.fim)return 'Início registrado · '+data(a.inicio.em);
  const seg=Math.floor((a.fim.em-a.inicio.em)/1000);
  return seg<0?'Rever horários':(seg>=3600?Math.floor(seg/3600)+' h ':'')+(seg>=60?Math.floor(seg/60)%60+' min ':'')+seg%60+' s';
 }
 function situacao(a){
  if(a.retorno)return ['Retorno solicitado','red'];
  if(a.depois){
   const n=faltas(pos,a.pos).length;
   return [n?n+' de 6 itens a conferir':a.qualidade<4?'Rever qualidade':'6/6 conferidos',n||a.qualidade<4?'gold':'mint'];
  }
  if(a.fim)return ['Avaliar qualidade','gold'];
  if(a.inicio)return ['Cronometrando','blue'];
  return [(6-faltas(pre,a.pre).length)+'/6 antes da saída',faltas(pre,a.pre).length?'gold':'mint'];
 }
 const rotulo=(v,a)=>v.assistencia?'Assistência':a.inicio&&!a.fim?'Em acompanhamento':'Visita';
 function plano(s,v,editar){
  const a=registro(s,v);
  return '<section class="i214-visita">'+
   '<div class="fx-row">'+vistas211.marca(by(s.elencoPCP211?.marcas,v.equipeId))+
   '<b>'+rotulo(v,a)+' · '+h(janela(v))+' · '+h(v.qtd)+' un.</b></div>'+
   '<small>'+h([v.escala?.equipe||'Sem equipe',v.escala?.veiculo||'Sem veículo',v.local].filter(Boolean).join(' · '))+'</small>'+
   '<div class="fx-row">'+tag(...situacao(a))+(a.qualidade?tag('Qualidade '+a.qualidade+'/5',a.qualidade<4?'gold':'blue'):'')+(a.inicio?tag(duracao(a)):'')+'</div>'+
   (a.retorno?'<span class="fx-reason">'+h(a.notaPos)+'</span>':'')+
   '<div class="fx-row">'+btn(editar?'Acompanhar visita':'Ver conferência','controle214',v.id,'fx-soft')+
   btn('Ver plano','saida.abrir',JSON.stringify([v.osId,v.itemId,v.id]),'fx-link')+'</div></section>';
 }
 function preparar(s,r){
  const o=by(s.os,r.osId),i=by(o.itens,r.itemId),l=s.resumoSaidas208.linhas.find(x=>mesmo(r,x))||{};
  const planos=r.planos.map(id=>by(s.saidas208,id)).filter(v=>v.id&&mesmo(r,v)&&v.simulacao&&v.destino==='instalacao'&&!v.cancelada).sort((a,b)=>janelaISO(a).localeCompare(janelaISO(b)));
  const visitas=r.visitas.map(id=>by(s.visitas,id)).filter(v=>v.id&&v.osId===r.osId&&!v.cancelada);
  const grupo=r.etapa==='revisar'?'revisar':planos.some(v=>registro(s,v).retorno)||r.etapa==='retorno'?'retorno':
   planos.some(v=>{const a=registro(s,v);return a.inicio&&(!a.depois||faltas(pos,a.pos).length||a.qualidade<4)})||['campo','conferir'].includes(r.etapa)?'conferir':
   ['previsao','programar'].includes(r.etapa)?'programar':'agenda';
  return {o,i,l,r,planos,visitas,grupo,dia:janelaISO(planos[0]||i.contexto||{})};
 }
 function janelaISO(v){return (v.data||'9999')+(v.inicio||v.hora||'')}
 function card(s,ctx,{o,i,l,r,planos,visitas}){
  const prevista=by(s.equipesPlano208,o.caminhos?.find(k=>k.itemId===i.id)?.equipePlanoId);
  const pode=ctx.pcp&&!o.bloqueada&&!o.encerrada&&!o.finalizadaEm&&r.etapa!=='revisar';
  const novo=pode&&l.livre>0;
  const primeira=janela(i.contexto||{})+' · '+(prevista.nome||'Equipe a definir');
  const originais=visitas.map(v=>'<p><b>Cadastro · </b>'+h([janela(v),v.saida?.escala?.equipe||by(s.equipes,v.equipeId).nome,v.local].filter(Boolean).join(' · '))+'</p>').join('');
  return '<article class="i214-item" data-item214="'+h(i.id)+'">'+
   '<div class="i214-origem"><div class="s214-cab"><b>O.S. '+h(o.numero)+' · '+h(o.cliente)+'</b>'+tag((planos.length?'Plano · ':'')+(r.etapa==='programar'&&planos.length?'Saldo a programar':r.etapa==='programada'&&visitas.length&&!planos.length?'Visita no cadastro':estados[r.etapa]),r.etapa==='revisar'?'red':r.etapa==='concluida'?'mint':'blue')+'</div>'+
   '<strong>'+h(l.nome)+' · '+h(l.qtd)+' un.</strong>'+
   '<small>1ª · Previsão da O.S.</small><div>'+h(primeira)+'</div><div class="fx-row">'+tag(l.pronta?'Produção conferida':'Produção a conferir',l.pronta?'mint':'gold')+tag((l.livre??0)+' un. livres no plano')+'</div></div><div class="i214-agenda">'+
   '<small>2ª · Agenda de instalação</small>'+originais+planos.map(v=>plano(s,v,pode)).join('')+
   (!planos.length&&!visitas.length?'<div>Sem visita programada</div>':'')+'</div><div class="i214-proximo">'+
   (r.pendencias.length?'<details class="i214-pend"><summary>'+h(r.pendencias[0])+(r.pendencias.length>1?' (+'+(r.pendencias.length-1)+')':'')+'</summary>'+
    '<ul>'+r.pendencias.slice(1).map(m=>'<li>'+h(m)+'</li>').join('')+'</ul><small>Confira a ficha e a escala antes de avançar.</small></details>':'')+
   (novo?btn((planos.length||visitas.length?'Programar nova ida':'Planejar visita')+' · '+l.livre+' un.','saida.abrir',JSON.stringify([o.id,i.id,'']),'fx-primary'):'')+'</div></article>';
 }
 let grupo='',escopo='';
 function painelCampo(s,ctx,o,antigo){
  if(!Array.isArray(s.instalacao214)||ctx.posto||!(ctx.pcp||ctx.gestao))return antigo;
  const todos=s.instalacao214.map(r=>preparar(s,r)).filter(x=>x.o.id&&!x.o.cancelada&&!x.o.encerrada&&!x.o.finalizadaEm).sort((a,b)=>a.dia.localeCompare(b.dia));
  const desta=todos.filter(x=>x.o.id===o?.id);
  const itens=escopo==='todas'||!desta.length?todos:desta;
  const chips=[['','Todos'],['programar','A programar'],['agenda','Agenda'],['conferir','Acompanhar'],['retorno','Nova ida'],['revisar','Revisar']];
  const recorte=itens.filter(x=>grupo===x.grupo);
  if(!recorte.length)grupo='';
  return '<section class="fx-panel i214-painel" data-instalacao214>'+
   '<div class="s214-cab"><div><small>Instalação · Planejamento e qualidade</small><h2>Da previsão à conferência</h2></div>'+
   (desta.length?btn(itens===desta?'Todas as O.S. ('+todos.length+' itens)':'O.S. '+o.numero+' ('+desta.length+')','escopo214',itens===desta?'todas':'','fx-soft'):tag('Todas as O.S. abertas'))+'</div>'+
   '<p class="fx-muted">'+(itens===desta?'O.S. '+h(o.numero):'Carteira aberta')+' · Horários de Brasília. O acompanhamento no plano é uma simulação. A entrega e a pontuação dependem da conferência oficial.</p>'+
   '<div class="fx-row">'+chips.map(([k,n])=>{
    const qtd=k?itens.filter(x=>x.grupo===k).length:itens.length;
    return btn(n+' · '+qtd,'grupo214',k,k===grupo?'fx-selected':'fx-soft').replace('data-fx=',(k&&!qtd?'disabled ':'')+'aria-pressed="'+(k===grupo)+'" data-fx=');
   }).join('')+'</div>'+
   (itens.length?'<div class="i214-cards">'+(grupo?recorte:itens).map(x=>card(s,ctx,x)).join('')+'</div>':avisoVazio('Sem itens de instalação nas O.S. abertas.'))+
   '</section><details class="i214-equipes"><summary>Ver agenda por equipe</summary>'+antigo+'</details>';
 }
 function ficha(s,ctx,v){
  const a=registro(s,v),o=by(s.os,v.osId),l=s.resumoSaidas208.linhas.find(x=>mesmo(x,v));
  const r=s.instalacao214.find(x=>mesmo(x,v));
  const pode=ctx.pcp&&!o.bloqueada&&!o.encerrada&&!o.cancelada&&!o.finalizadaEm&&r&&r.etapa!=='revisar';
  const autor=m=>m?'<small>'+h(data(m.em)+' · '+(by(s.pessoas,m.por).nome||'PCP'))+'</small>':'';
  const nota=(k,t)=>campo(t,'<textarea name="'+k+'" rows="2" maxlength="240">'+h(a[k]||'')+'</textarea>');
  const lista=(chaves,k,editar)=>'<div class="i214-lista">'+chaves.map(([id,t])=>editar?chk(k,t,a[k]?.includes(id),id):
   '<div class="fx-check">'+(a[k]?.includes(id)?'✓ ':'Pendente · ')+h(t)+'</div>').join('')+'</div>';
  const preEdit=pode&&!a.inicio;
  const posEdit=pode&&a.fim&&(!a.depois||!a.retorno&&faltas(pos,a.pos).length);
  const apto=preEdit&&!faltas(pre,a.pre).length&&l?.pronta&&!l.materiaisPendentes&&!l.excesso;
  return '<section class="i214-ficha" data-controle214="'+h(v.id)+'" data-versao="'+h(s.versao)+'">'+
   '<h2>O.S. '+h(o.numero)+' · '+h(v.nome)+'</h2><b>'+h(janela(v))+' · '+h(v.local)+'</b>'+
   '<div>'+h([v.escala?.equipe,v.escala?.veiculo,v.acesso].filter(Boolean).join(' · '))+'</div>'+
   '<div class="fx-row">'+tag('Simulação do PCP','gold')+tag(...situacao(a))+'</div>'+
   '<details '+(!a.inicio?'open':'')+'><summary>1 · Antes de sair</summary>'+autor(a.antes)+lista(pre,'pre',preEdit)+
   (preEdit?nota('notaPre','Pendência ou orientação')+btn('Salvar conferência','pre214',v.id,'fx-soft'):h(a.notaPre||''))+'</details>'+
   '<b>2 · Tempo de instalação</b>'+
   (a.inicio?'<div>'+h(duracao(a))+'</div>'+autor(a.inicio)+autor(a.fim):'<small>Marque e salve os seis itens. O início exige produção e materiais conferidos. O servidor valida a escala.</small>')+
   (apto?btn('Iniciar contagem','iniciar214',v.id,'fx-primary'):'')+
   (pode&&a.inicio&&!a.fim?btn('Terminar contagem','terminar214',v.id,'fx-primary'):'')+
   '<b>3 · Qualidade e retorno</b>'+autor(a.depois)+(!a.fim?'<small>A avaliação abre após o término.</small>':lista(pos,'pos',posEdit)+
    (posEdit?'<div class="i214-lista">'+campo('Qualidade','<select name="qualidade"><option value="">Selecione</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(a.qualidade===n?'selected':'')+'>'+n+' / 5</option>').join('')+'</select>')+
    campo('Precisa voltar?','<select name="retorno"><option value="">Selecione</option><option value="sim">Sim</option><option value="nao" '+(a.depois&&!a.retorno?'selected':'')+'>Não</option></select>')+'</div>'+
    nota('notaPos','O que faltou ou precisa de ajuste?')+btn('Salvar avaliação','pos214',v.id,'fx-primary'):
    '<div>'+h(a.depois?'Nota '+a.qualidade+'/5 · '+(a.retorno?'Precisa voltar':'Sem retorno solicitado'):'Sem avaliação')+'</div>'+h(a.notaPos||'')))+
   '<small>O tempo entre os cliques e os itens declarados pelo PCP ficam no plano. Fotos e aceite reais são verificados à parte.</small><div role="alert" class="fx-reason" hidden></div></section>';
 }
 async function acao(op,id,el){
  const {s,ctx}=ui;
  if(ocupado||!Array.isArray(s?.instalacao214)||ctx?.posto||!(ctx?.pcp||ctx?.gestao))return;
  if(op==='grupo214'||op==='escopo214'){
   grupo=op==='grupo214'?id:'';
   if(op==='escopo214')escopo=id;
   render();return;
  }
  const v=by(s.saidas208,id);
  if(!v.id||v.cancelada||v.destino!=='instalacao'||!v.simulacao)return aviso('Atualize a agenda.');
  if(op==='controle214')return modal(ficha(s,ctx,v));
  const box=el.closest('[data-controle214]');
  if(!ctx.pcp||box?.dataset.controle214!==id)return;
  const valor=k=>box.querySelector('[name="'+k+'"]')?.value;
  const selecionadas=k=>[...box.querySelectorAll('[name="'+k+'"]:checked')].map(x=>x.value);
  const comando={id,osId:v.osId,itemId:v.itemId};
  try{
   if(Number(box.dataset.versao)!==s.versao)throw Error('A programação mudou. Feche e abra a visita novamente.');
   if(op==='pre214')Object.assign(comando,{tipo:'controle214.salvar',pre:selecionadas('pre'),notaPre:valor('notaPre')});
   if(op==='iniciar214'){
    if(selecionadas('pre').length!==pre.length||valor('notaPre')!==registro(s,v).notaPre)throw Error('Salve a alteração da conferência antes de iniciar.');
    comando.tipo='controle214.iniciar';
   }
   if(op==='terminar214')comando.tipo='controle214.terminar';
   if(op==='pos214'){
    if(!valor('qualidade')||!valor('retorno'))throw Error('Escolha a nota e informe se precisa voltar.');
    Object.assign(comando,{tipo:'controle214.avaliar',pos:selecionadas('pos'),qualidade:Number(valor('qualidade')),retorno:valor('retorno')==='sim',notaPos:valor('notaPos')});
   }
   if(!comando.tipo)return;
   await executar(comando);
   if(!box.isConnected)return;
   fechar();
   const atualizado=by(ui.s?.saidas208,id);
   if(atualizado.id&&!atualizado.cancelada)modal(ficha(ui.s,ui.ctx,atualizado));
  }catch(e){
   const alerta=box.querySelector('[role="alert"]');alerta.hidden=false;alerta.textContent=e.message;alerta.scrollIntoView({block:'nearest'});
  }
 }
 return {painel:painelCampo,ficha,acao};
})();

const saidaTela208=(()=>{
 function quadro210(s){
  const mapa=new Map(),ativos=lista(s.saidas208).filter(x=>x.destino==='instalacao'&&!x.cancelada);
  const sem={nome:'A programar',cards:[]},fim={nome:'Aguardando conferência',cards:[]};
  for(const e of s.resumoSaidas208.equipes)mapa.set(e.id,{nome:e.nome,logo:vistas211.marca(by(s.elencoPCP211?.marcas,e.id)),cards:[]});
  for(const l of s.resumoSaidas208.linhas){
   const o=by(s.os,l.osId);
   if(l.destino!=='instalacao'||!l.livre||!o.id||o.cancelada||o.encerrada||o.finalizadaEm)continue;
   const prevista=by(s.equipesPlano208,o.caminhos?.find(x=>x.itemId===l.itemId)?.equipePlanoId);
   sem.cards.push('<article data-falta>'+barraCartao(o,l.nome,l.livre)+
    '<small>'+h(prevista.nome?'Prevista · '+prevista.nome:'Sem equipe no roteiro')+'</small>'+
    tag(o.bloqueada?'Rever origem':l.pronta?'Produção conferida':'Produção pendente',l.pronta&&!o.bloqueada?'mint':'gold')+
    b('Ver item','abrir',JSON.stringify([o.id,l.itemId,'']),'fx-soft')+'</article>');
  }
  for(const v of ativos.sort((a,b)=>(a.data+a.inicio).localeCompare(b.data+b.inicio))){
   const o=by(s.os,v.osId);
   if(!o.id||v.aceite||o.encerrada||o.cancelada||o.finalizadaEm||v.conferencia&&!v.conferencia.qtd&&v.retorno)continue;
   const check=!!v.atendimento&&!v.conferencia;
   if(!mapa.has(v.equipeId))mapa.set(v.equipeId,{nome:v.escala.equipe+' · histórico',cards:[]});
   const col=check?fim:mapa.get(v.equipeId);
   col.cards.push('<article'+(check?' data-conferir':'')+'>'+barraCartao(o,v.nome,v.qtd)+
    tag(status(v),check?'mint':'blue')+'<small>'+h(janela(v))+'</small><small>'+h([v.escala.equipe,v.escala.apoio?'Apoio · '+v.escala.apoio:'',v.escala.veiculo].filter(Boolean).join(' • '))+'</small>'+
    '<small>'+h(v.escala.pessoas.map(p=>p.nome).join(' · '))+'</small>'+
    b('Ver programação','abrir',JSON.stringify([o.id,v.itemId,v.id]),'fx-soft')+'</article>');
  }
  function barraCartao(o,t,q){return '<small>O.S. '+h(o.numero)+' · '+h(q)+' un.</small><b>'+h(t)+'</b>'}
  return painel(barra('Programação por equipe',tag('Todas as O.S. · planejamento','blue'))+
   '<p class="fx-muted">Cada visita aparece uma vez. Equipes de apoio ficam no card da principal. Saldos e conferências abaixo são do planejamento.</p>'+
   '<div class="inst210-listas" tabindex="0" role="region" aria-label="Agenda por equipe">'+[sem,...mapa.values(),fim].map(col=>'<section class="inst210-col"><h3>'+(col.logo||'')+h(col.nome)+tag(col.cards.length)+'</h3>'+
    (col.cards.join('')||'<p class="fx-muted">Sem cartões</p>')+'</section>').join('')+'</div>');
 }
 function mensagem210(o,v){
  return ['*IMPRESILK | PLANEJAMENTO DE INSTALAÇÃO*','Prévia de '+rotulo(v).toLowerCase()+' · aguarde autorização de saída.',
   janela(v),'O.S. '+o.numero+' · '+(o.cliente||''),v.qtd+' un. · '+v.nome,'Local · '+v.local,
   'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v.local),v.acesso?'Acesso · '+v.acesso:'',
   'Equipe · '+v.escala.equipe,v.escala.apoio?'Apoio · '+v.escala.apoio:'',
   'Participantes · '+v.escala.pessoas.map(p=>p.nome).join(', '),'Responsável · '+v.escala.lider,'Transporte · '+v.escala.veiculo,
   'Ferramentas · '+v.escala.ferramentas.join(', '),...v.servicos].filter(Boolean).join('\n');
 }
 function confirmadas210(el,o){
  const alvo=el.querySelector('[data-conferidas210]');
  if(!alvo||!o.id||!ui.ctx||ui.ctx.posto||!(ui.ctx.pcp||ui.ctx.gestao))return;
  const atual=geracao,versao=ui.s.versao;
  const valida=()=>atual===geracao&&alvo.isConnected&&o.id===osId&&versao===ui.s?.versao;
  if(demo){alvo.textContent='Os dados da Performance ficam fora da demonstração.';return}
  request({op:'instalacao210',osId:o.id,versao}).then(r=>{
   if(!valida())return;
   if(r.osId!==o.id||r.versao!==versao||!Array.isArray(r.entregas))throw Error('Atualize a origem.');
   alvo.innerHTML='<p class="fx-muted">'+h(r.aviso)+'</p>'+r.entregas.map(v=>'<article class="fx-list"><b>'+h(dataCurta(v.dia))+' · '+h(v.comparacao)+'</b><p>'+
    v.itens.map(i=>h(i.qtd)+' un. · '+nome(o.itens,i.itemId)).join(' / ')+'</p>'+
    v.grupos.map(g=>'<p><b>'+h(g.equipe)+'</b> · '+h(g.membros.join(', '))+'</p>').join('')+'</article>').join('');
  }).catch(()=>{if(valida())alvo.textContent='Consulta indisponível. Atualize o quadro para tentar novamente.'});
 }


 const lista=a=>Array.isArray(a)?a:[];
 const titulo={entrega:'Entrega',instalacao:'Instalação',retirada:'Retirada'};
 const viagem=v=>v.destino!=='retirada';
 const rotulo=v=>(v.assistencia?'Assistência · ':'')+titulo[v.destino];
 const janela=v=>dataCurta(v.data)+' · '+v.inicio+'–'+v.fim+' BRT';
 const b=(texto,op,id='',classe='')=>btn(texto,'saida.'+op,id,classe);
 const numero=(valor,max,min=0)=>input('qtd',valor,'number','min="'+min+'" max="'+max+'" step="1" required');
 const status=v=>v.cancelada?'Cancelada':v.aceite?'Aceite simulado':v.conferencia?(v.conferencia.qtd?'Aguardando aceite':'Reprogramar saldo'):
  v.atendimento?'A conferir':v.partida?'Em atendimento':v.separados.length===v.kit.length?'Kit separado':'Em preparação';
 const dados=(s,v)=>[
  ['Plano de saída',rotulo(v)+' · '+v.qtd+' un. de '+v.nome,janela(v),v.local,v.acesso||'Acesso a definir',
   'Deslocamento previsto por trecho · '+v.deslocamento+' min',...v.servicos],
  ['Recursos previstos',v.escala.equipe,v.escala.apoio?'Apoio · '+v.escala.apoio:'',v.escala.pessoas.map(p=>p.nome).join(', '),
   v.escala.lider?'Responsável · '+v.escala.lider:'',v.escala.veiculo,v.escala.condutor?'Condutor previsto · '+v.escala.condutor:'',
   v.escala.ferramentas.join(', ')],
  ['Kit de expedição',...v.kit.map(k=>(v.separados.includes(k)?'[x] ':'[ ] ')+k)],
  ['Evolução simulada',status(v),'Previstas · '+v.qtd+'   |   Executadas · '+(v.atendimento?.qtd??'pendente')+'   |   Conferidas · '+(v.conferencia?.qtd??'pendente'),
   'Aceitas · '+(v.aceite?.qtd??'pendente')+'   |   Sem conferência positiva · '+(v.qtd-(v.conferencia?.qtd||0)),
   v.atendimento?.motivo||'',v.conferencia?.motivo||'',viagem(v)?'Retorno do veículo · '+(v.retorno?'simulado':'pendente'):'Retirada sem veículo',
   'Simulação interna. Não comprova execução, fotos, aceite nem entrega.']
 ];
 function novo(s,l,ref){
  const a=s.resumoSaidas208,max=ref?.aceite.qtd||l.livre;
  const pessoas=lista(s.pessoas).filter(p=>p.ativo&&!p.desligado&&!p.ausente&&!p.ferias&&p.disponivel!==false);
  const externo=viagem(l);
  const origem=by(s.os,l.osId),item=by(origem.itens,l.itemId);
  const prevista=by(a.equipes,origem.caminhos?.find(x=>x.itemId===l.itemId)?.equipePlanoId);
  const adicional=l.destino==='instalacao'&&(l.originais>0||lista(s.saidas208).some(p=>p.osId===l.osId&&p.itemId===l.itemId&&!p.cancelada&&!p.assistencia));
  const agenda=(!ref&&!adicional&&item.contexto?.data>=dia())?item.contexto:null;
  return '<details data-exp data-item="'+h(l.itemId)+'" data-ref="'+h(ref?.id||'')+'"><summary>'+(ref?'Simular assistência técnica':adicional?'Programar nova ida · saldo de '+l.livre+' un.':'Planejar '+titulo[l.destino].toLowerCase())+'</summary>'+
   '<div class="fx-grid">'+campo('Quantidade · até '+max,numero(max,max,1))+campo('Data em Brasília',input('data',agenda?.data||(adicional?'':dia()),'date','required'))+
   campo('Início previsto',input('inicio',agenda?.hora||'','time','required'))+campo('Fim previsto',input('fim','','time','required'))+
   campo('Local previsto',input('local',ref?.local||(externo?'':'Balcão'),'text','maxlength="180" required'))+campo('Acesso e condições',input('acesso',ref?.acesso||'','text','maxlength="180"'))+
   (externo?campo('Minutos por trecho',input('deslocamento',0,'number','min="0" max="1440" required'))+
    campo('Equipe principal',sel('equipeId',a.equipes,prevista.id))+(l.destino==='instalacao'?campo('Equipe de apoio',sel('apoioId',a.equipes,'','Sem apoio')):'')+campo('Veículo',sel('veiculoId',a.veiculos))+campo('Responsável',sel('liderId',pessoas))+campo('Condutor previsto',sel('motoristaId',pessoas)):'')+'</div>'+
   (externo?'<p class="fx-muted">Os membros disponíveis são selecionados pela equipe. Confira o responsável e o condutor. Eles entram automaticamente na previsão de ocupação.</p><p data-apoio-aviso class="inst210-aviso"></p><div data-carros211 aria-live="polite"></div>'+
    '<details><summary>Participantes previstos · ajustar</summary><div class="fx-grid">'+pessoas.map(p=>chk('pessoas',p.nome,false,p.id)).join('')+'</div></details>'+
    '<p><b>Equipamentos compartilhados</b></p><div class="fx-grid">'+a.ferramentas.map(k=>chk('ferramentaIds',k.nome,false,k.id)).join('')+'</div>'+
    '<p class="fx-muted">Itens marcados como simulação representam capacidade hipotética. A janela considera a viagem de ida e de volta.</p>':'')+
    b('Salvar simulação','planejar','','fx-primary')+'</details>';
 }
 function proximas(v){
  if(!v.partida)return '<div class="fx-grid">'+v.kit.map(k=>chk('separados',k,v.separados.includes(k),k)).join('')+'</div>'+
   '<div class="fx-row">'+b('Guardar seleção','kit',v.id)+b(viagem(v)?'Simular saída':'Simular separação','expedir',v.id,'fx-primary')+b('Cancelar plano','cancelar',v.id,'fx-danger')+'</div>';
  if(!v.atendimento)return '<div class="fx-grid">'+campo('Quantidade atendida',numero(v.qtd,v.qtd))+campo('Impedimento ou dificuldade',input('motivo','','text','maxlength="180"'))+'</div>'+b('Simular atendimento','atender',v.id,'fx-primary');
  const voltar=viagem(v)&&!v.retorno?'<div class="fx-row">'+chk('devolucao','Veículo, materiais e ferramentas devolvidos no cenário')+b('Simular retorno','voltar',v.id)+'</div>':'';
  if(!v.conferencia)return voltar+'<div class="fx-grid">'+campo('Quantidade aprovada no cenário',numero(v.atendimento.qtd,v.atendimento.qtd))+
   campo('Correções ou pendências',input('motivo','','text','maxlength="180"'))+'</div>'+
   chk('qualidade','Prever inspeção independente do projeto, posição, quantidade, acabamento, testes, limpeza e fotos')+b('Simular conferência','conferir',v.id,'fx-primary');
  return voltar+(v.conferencia.qtd&&!v.aceite?'<div class="fx-row">'+chk('cliente','Considerar aceite do cliente para o saldo aprovado no cenário')+b('Simular aceite','aceite',v.id,'fx-primary')+'</div>':'');
 }
 function tela(s,ctx,o){
  if(ctx.posto||!(ctx.pcp||ctx.gestao))return avisoVazio('Área reservada ao planejamento.');
  if(!s.resumoSaidas208)return avisoVazio('O servidor ainda não oferece o planejamento de saídas.');
  const agenda214=controleCampo214.painel(s,ctx,o,quadro210(s));
  if(!o?.id)return agenda214+vistas211.painelRanking(ctx)+avisoVazio('Escolha uma O.S. para ver as saídas.');
  const itens=s.resumoSaidas208.linhas.filter(l=>l.osId===o.id);
  const planos=lista(s.saidas208).filter(v=>v.osId===o.id).sort((a,b)=>(a.data+a.inicio).localeCompare(b.data+b.inicio));
  const visitas=lista(s.visitas).filter(v=>v.osId===o.id&&!v.cancelada);
  const ativos=planos.filter(v=>!v.cancelada),pode=ctx.pcp&&!o.encerrada&&!o.finalizadaEm&&!o.bloqueada;
  const inicio=painel(barra('Expedição e instalação',tag('Somente planejamento','gold'))+
   '<p class="fx-muted">Simule a escala, as entregas e o atendimento de cada item. Nenhuma ação aqui movimenta veículos, envia mensagens, altera a produção ou dá baixa na O.S.</p>'+
   '<div class="fx-nums">'+linha('Itens com saída',itens.length)+linha('Planos ativos',ativos.length)+linha('A conferir',ativos.filter(v=>v.atendimento&&!v.conferencia).length)+
   linha('Devoluções de veículo pendentes',ativos.filter(v=>viagem(v)&&v.partida&&!v.retorno).length)+'</div>');
  const espelho=visitas.length?painel(barra('Visitas do cadastro',tag('Só consulta','blue'))+visitas.map(v=>{
   const equipe=v.saida?.escala?.equipe||by(s.equipes,v.equipeId).nome||'Equipe a confirmar';
   const carro=v.saida?.escala?.veiculo||by(s.veiculos,v.veiculoId).nome||'Veículo a confirmar';
   return '<div class="fx-list"><b>'+h(janela(v))+' · '+h(equipe)+' · '+h(carro)+'</b><p>'+h(v.local)+' · '+h(lista(v.tarefas).map(id=>by(s.tarefas,id).nome).filter(Boolean).join(', '))+'</p><div class="fx-row">'+
    ['saida','conferencia','aceite','retorno'].map((k,i)=>tag(['Saída','Conferência','Aceite','Retorno'][i]+' · '+(v[k]?data(v[k].em):'Pendente'),v[k]?'mint':'gray')).join('')+'</div></div>';
  }).join('')):'';
  const linhas=itens.map(l=>painel(barra(l.nome,tag(titulo[l.destino],'blue'))+
   produto208(o,by(o.itens,l.itemId),true)+
   (l.destino!=='retirada'?'<p><b>Equipe prevista · </b>'+nome(s.equipesPlano208,o.caminhos?.find(k=>k.itemId===l.itemId)?.equipePlanoId)+' '+btn('Ver vínculo','nav','roteiro','fx-link')+'</p>':'')+
   '<div class="fx-row">'+tag(l.pronta?'Produção conferida':'Conferência de produção pendente',l.pronta?'mint':'gold')+(l.excesso?tag('Conflito com o saldo do cadastro','red'):'')+'</div>'+
   '<div class="fx-nums">'+linha('Total',l.qtd)+linha('Cadastro',l.originais)+linha('Simulação',l.reservado)+linha('Livre para planejar',l.livre)+'</div>'+
   (l.materiaisPendentes?'<p class="fx-reason">'+h(l.materiaisPendentes)+' necessidades sem separação completa neste item.</p>'+btn('Ver materiais','nav','compras','fx-link'):'')+
   '<p class="fx-muted">No cenário · '+l.conferido+' conferidas · '+l.aceito+' aceitas. Assistência não soma unidades.</p>'+
   (l.kitLivre!=null?tag(l.kitLivre+' posições separadas e livres no plano de kits','blue'):'')+
   (pode&&l.livre?novo(s,l):'')
  )).join('');
  const historico=planos.map(v=>{
   const l=itens.find(x=>x.itemId===v.itemId);
   if(v.cancelada)return '<div class="fx-list">'+tag('Plano cancelado')+' '+h(janela(v))+' · '+h(v.nome)+'</div>';
   const resultado=dados(s,v).at(-1).slice(2,-1).filter(Boolean).map(h).join(' · ');
   return painel('<div data-exp data-programa="'+h(v.id)+'" data-rev="'+v.revisao+'">'+barra(rotulo(v)+' · '+v.nome,tag(status(v),v.aceite?'mint':'gold'))+
    '<p><b>'+h(janela(v))+'</b> · '+h(v.local)+' · '+h(v.escala.equipe)+(v.escala.apoio?' · Apoio '+h(v.escala.apoio):'')+' · '+h(v.escala.veiculo)+'</p>'+
    '<p class="fx-muted">'+h([...v.escala.pessoas.map(p=>p.nome),...v.escala.ferramentas].join(' · '))+'</p>'+
    '<p>'+h(v.servicos.join(' · '))+'</p><p>'+resultado+'</p>'+
    '<details'+(!v.partida?' open':'')+'><summary>Expedição · '+v.separados.length+' de '+v.kit.length+' itens</summary>'+
     (v.partida||!pode?'<ul>'+v.kit.map(k=>'<li>'+(v.separados.includes(k)?'✓ ':'')+h(k)+'</li>').join('')+'</ul>':'')+
     (pode&&!v.partida?proximas(v):'')+'</details>'+
    (pode&&v.partida?proximas(v):!pode&&ctx.pcp&&!v.partida?b('Cancelar plano','cancelar',v.id):'')+
    '<div class="fx-row">'+b('PDF da visita','pdf',v.id)+b('PDF do dia','diario',v.id)+(viagem(v)?b('PDF da equipe no dia','equipe',v.id):'')+b('Texto para WhatsApp','texto',v.id)+'<a target="_blank" rel="noopener noreferrer" class="fx-btn" href="https://www.google.com/maps/search/?api=1&amp;query='+h(encodeURIComponent(v.local))+'">Abrir mapa</a>'+'</div></div>'+
    (pode&&l&&v.aceite&&!v.assistencia&&(!viagem(v)||v.retorno)?novo(s,l,v):''));
  }).join('');
  return '<div data-central-saidas="'+h(o.id)+'">'+agenda214+vistas211.painelRanking(ctx)+inicio+
   painel(barra('Performance · O.S. '+o.numero,tag('Conferência por item · leitura','blue'))+
    '<div class="inst210-conf" data-conferidas210 aria-live="polite">Consultando as entregas oficiais...</div>')+espelho+(linhas||avisoVazio('Defina retirada, entrega ou instalação no roteiro do item.'))+
   (historico?barra('Agenda simulada',tag('Horário de Brasília'))+historico:'')+'</div>';
 }
 async function acao(op,id,el){
  const {s,ctx}=ui;
  if(!s||ctx.posto||!(ctx.pcp||ctx.gestao))return;
  const os=el.closest('[data-central-saidas]')?.dataset.centralSaidas,box=el.closest('[data-exp]');
  const o=by(s.os,os),v=by(s.saidas208,id);
  if(ocupado)return;
  const chave=op.slice(6);
  if(chave==='abrir'){
   const [destino,itemId,plano]=JSON.parse(id);
   if(!by(s.os,destino).id)return aviso('Atualize a agenda.');
   abrir('saidas',destino);
   const alvo=Array.from(raiz.querySelectorAll('[data-exp]')).find(d=>plano?d.dataset.programa===plano:d.dataset.item===itemId&&!d.dataset.ref);
   if(alvo?.matches('details'))alvo.open=true;
   (alvo||raiz.querySelector('[data-conferidas210]'))?.scrollIntoView({block:'center'});return;
  }
  if(!o.id||!box)return;
  if(chave!=='planejar'&&(!v.id||v.osId!==o.id||Number(box.dataset.rev)!==v.revisao))return aviso('Atualize a agenda antes de continuar.');
  if(['pdf','diario','equipe','texto'].includes(chave)){
   await ler();
   if(ui.ctx?.id!==ctx.id||ui.s?.versao!==s.versao||!el.isConnected||!by(ui.s.saidas208,id).id)return aviso('A agenda mudou. Atualize antes de exportar.');
   if(chave==='texto'){
    const msg=mensagem210(o,v);
    const link='https://wa.me/?text='+encodeURIComponent(msg);
    modal('<h2>Prévia para WhatsApp</h2><p>Escolha o destinatário no WhatsApp. Nenhuma mensagem foi enviada. A prévia não anexa projetos.</p><textarea aria-label="Texto de planejamento" rows="12" readonly>'+h(msg)+'</textarea>'+
     '<div class="inst210-acao"><button class="fx-btn" type="button" data-copiar210>Copiar mensagem</button><a class="fx-btn fx-primary" target="_blank" rel="noopener noreferrer" href="'+h(link)+'">Abrir WhatsApp</a></div>');
    const campo=raiz.querySelector('dialog textarea');
    campo.select();
    const copiar=raiz.querySelector('[data-copiar210]');
    copiar.onclick=async()=>{try{await navigator.clipboard.writeText(msg);copiar.textContent='Copiada'}catch{campo.select();copiar.textContent='Selecione e copie o texto'}};
    return;
   }
   if(!window.PCPVisitas?.pdf)return aviso('O gerador de PDF ainda não está disponível. Atualize a página.');
   const lote=chave==='pdf'?[v]:ui.s.saidas208.filter(a=>a.data===v.data&&!a.cancelada&&(chave==='diario'||a.equipeId===v.equipeId||a.apoioId===v.equipeId)).sort((a,b)=>a.inicio.localeCompare(b.inicio));
   if(lote.some(a=>{const orig=by(ui.s.os,a.osId);return !orig.id||orig.bloqueada||orig.cancelada||orig.encerrada||orig.finalizadaEm}))return aviso('Confira se as ordens ainda estão disponíveis antes de exportar.');
   const pdf=window.PCPVisitas.pdf(chave==='diario'?'Programação do dia':chave==='equipe'?'Agenda da equipe':'Programação da visita',
    'Planejamento • '+dataCurta(v.data)+(chave==='equipe'?' • '+v.escala.equipe:''),
    lote.flatMap(a=>{const orig=by(ui.s.os,a.osId);return [['O.S. '+orig.numero,orig.cliente||''],...dados(ui.s,a)]}),ui.ctx.agora);
   const a=document.createElement('a');a.href=URL.createObjectURL(pdf);a.download='pcp-simulacao-'+chave+'-'+v.data+'.pdf';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return;
  }
  if(!ctx.pcp)return;
  const valor=k=>box.querySelector('[name="'+k+'"]')?.value||'';
  const marcados=k=>Array.from(box.querySelectorAll('[name="'+k+'"]:checked'),x=>x.value);
  const qtd=valor('qtd')===''?null:Number(valor('qtd'));
  const cmd={tipo:op,osId:os,...(id?{id,revisao:v.revisao}:{})};
  if(chave==='planejar'){
   for(const k of ['data','inicio','fim','local','acesso','equipeId','apoioId','veiculoId','liderId','motoristaId'])cmd[k]=valor(k);
   cmd.pessoas=[...new Set([...marcados('pessoas'),cmd.liderId,cmd.motoristaId].filter(Boolean))];
   Object.assign(cmd,{itemId:box.dataset.item,assistencia:box.dataset.ref,qtd,deslocamento:Number(valor('deslocamento')),ferramentaIds:marcados('ferramentaIds')});
  }
  if(['kit','expedir'].includes(chave))cmd.separados=marcados('separados');
  if(['atender','conferir'].includes(chave))Object.assign(cmd,{qtd,motivo:valor('motivo'),qualidade:!!marcados('qualidade').length});
  if(chave==='voltar')cmd.devolucao=!!marcados('devolucao').length;
  if(chave==='aceite')cmd.cliente=!!marcados('cliente').length;
  if(chave==='cancelar'){
   const a=s.controles214?.find(x=>x.id===v.id&&x.osId===v.osId&&x.itemId===v.itemId);
   if(a?.inicio&&!a.fim)return aviso('Termine o acompanhamento antes de cancelar.');
   if(!confirm('Cancelar este plano e devolver o saldo simulado?'+(a?' O acompanhamento deste plano ficará arquivado e não poderá ser retomado.':'')))return;
  }
  await executar(cmd);
 }
 return {tela,acao,confirmadas210};
})();
function ajustarMembros208(box){
 const principal=box.querySelector('[name=equipeId]');
 if(!principal)return;
 const cat=ui.s.resumoSaidas208.equipes;
 const equipe=by(cat,principal.value),aux=box.querySelector('[name=apoioId]');
 if(aux){
  if(aux.value===principal.value)aux.value='';
  for(const op of aux.options)op.disabled=!!op.value&&(op.value===principal.value||!equipe.id||!!equipe.simulado||!!by(cat,op.value).simulado);
 }
 const apoio=by(cat,aux?.value),primarios=new Set(equipe.pessoas||[]),validos=new Set([...primarios,...(apoio.pessoas||[])]);
 const lider=box.querySelector('[name=liderId]'),condutor=box.querySelector('[name=motoristaId]');
 let comuns=false;
 for(const x of box.querySelectorAll('input[name=pessoas],select[name=liderId] option,select[name=motoristaId] option')){
  if(!x.value)continue;
  const omitir=!equipe.simulado&&!(x.parentElement===lider?primarios:validos).has(x.value);
  if(x.tagName==='OPTION'){x.disabled=omitir;x.hidden=omitir;if(omitir&&x.selected)x.parentElement.value=''}
  else{
   x.disabled=omitir;x.closest('label').hidden=omitir;
   x.checked=!omitir&&!equipe.simulado;
   if(!omitir&&primarios.has(x.value)&&apoio.pessoas?.includes(x.value))comuns=true;
  }
 }
 const padrao=by(ui.s.equipesPlano208,equipe.id).liderPadraoId;
 if(padrao&&primarios.has(padrao))lider.value=padrao;
 else if(!primarios.has(lider.value))lider.value='';
 if(!validos.has(condutor.value))condutor.value='';
 box.querySelector('[data-apoio-aviso]').textContent=[
  comuns?'Membro compartilhado aparece uma vez, na equipe principal.':'',
  [equipe,apoio].some(e=>by(ui.s.equipesPlano208,e.id).incompleta)?'Alguns vínculos da equipe precisam de revisão no RH.':'',
  !ui.s.resumoSaidas208.veiculos.length?'Sem veículo com cadastro disponível e lotação confirmada.':''
 ].filter(Boolean).join(' ');
}
function painelSaidas208(s,ctx,o){return saidaTela208.tela(s,ctx,o)}
async function acaoSaidas208(op,id,el){return saidaTela208.acao(op,id,el)}


// Central do PCP. Os cálculos usam a revisão já recebida. Nenhuma decisão altera a fila.
const central208=(()=>{
 const pode=c=>!!c&&!c.posto&&(c.pcp===true||c.gestao===true);
 const arr=a=>Array.isArray(a)?a:[];
 const emDia=ms=>Number.isFinite(ms)&&Math.abs(ms-10800000)<=8640000000000000?new Date(ms-10800000).toISOString().slice(0,10):'';
 const valida=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const cent=v=>Number.isSafeInteger(v)&&v>=0;
 const moeda=v=>cent(v)?brl.format(v/100):'Não apurado';
 const chave=(o,i)=>JSON.stringify([o,i]);
 const unir=(map,k,x)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(x)};
 const ordens=tt=>new Set(tt.map(t=>t.osId)).size;
 const espera=t=>t.tempo?.espera||0;
 const antigo=(a,b)=>espera(b)-espera(a)||String(a.id).localeCompare(String(b.id));
 const exclusivo=lista=>lista?.length===1?lista[0]:null;
 const cod=x=>typeof x==='string'&&x.trim().length>0;
 // O saldo líquido do item já vem rateado na origem. Sem vínculo unívoco não há inferência.
 function financeiro(abertas,retidas,base){
  const itens=new Map(),porOs=new Map(),fatos=new Map(),impedimentos=new Map();
  for(const o of abertas){
   unir(porOs,o.id,o);
   for(const i of arr(o.itens))unir(itens,chave(o.id,i.id),i);
  }
  for(const f of arr(base))if(f&&cod(f.osId)&&cod(f.itemId))unir(fatos,chave(f.osId,f.itemId),f);
  for(const t of retidas)unir(impedimentos,chave(t.osId,t.itemId),t);
  const linhas=[],grupos=new Map();
  for(const k of new Set([...itens.keys(),...impedimentos.keys()])){
   const [osId,itemId]=JSON.parse(k),o=exclusivo(porOs.get(osId)),item=exclusivo(itens.get(k));
   const f=o&&!o.bloqueada&&item&&exclusivo(fatos.get(k));
   const linha={osId,itemId,item,os:o,causas:(impedimentos.get(k)||[]).sort(antigo)};
   for(const v of ['contratado','custo','faturado','recebido','saldo']){
    const x=f?f[v+'Centavos']:null;
    linha[v]=cent(x)?x:null;
   }
   if(linha.contratado!==null&&linha.saldo>linha.contratado)linha.saldo=null;
   if(linha.contratado!==null&&linha.faturado!==null&&linha.contratado>=linha.faturado)linha.aFaturar=linha.contratado-linha.faturado;
   linhas.push(linha);
   if(linha.causas.length)unir(grupos,linha.causas[0].setorId,linha);
  }
  const soma=(lista,campo)=>{
   let valor=0,n=0;
   for(const x of lista)if(cent(x[campo])){valor+=x[campo];n++}
   return {valor:n&&cent(valor)?valor:null,n,total:lista.length};
  };
  const parados=linhas.filter(x=>x.causas.length);
  return {linhas,parados,grupos:Array.from(grupos,([setor,itens])=>({setor,itens,saldo:soma(itens,'saldo')})),
   saldo:soma(parados,'saldo'),investido:soma(parados,'custo'),contratado:soma(linhas,'contratado'),
   custo:soma(linhas,'custo'),faturado:soma(linhas,'faturado'),recebido:soma(linhas,'recebido'),aFaturar:soma(linhas,'aFaturar')};
 }
 // Casos acionáveis, sem alterar prioridades, movimentar material ou reagendar saídas.
 function sinais210(s,d){
  const {mapa,hoje,ativas,grupos}=d,porEtapa=new Map(ativas.map(t=>[t.id,t]));
  const materiais=new Map(),urgentes=new Set(),pendentes=new Set(),reservas=new Set();
  for(const g of arr(s.resumoCompras208)){
   for(const l of arr(g.linhas)){
    const t=porEtapa.get(l.tarefaId);
    if(!t||t.osId!==l.osId||t.setorId!==l.setorId||t.itemId!==l.itemId)continue;
    const fim=l.limite;
    if(l.situacao==='Rever vínculo'||l.separada<l.necessaria){
     pendentes.add(t);
     if(l.situacao==='Rever vínculo'||(valida(fim)&&(fim<hoje||l.falta>0&&g.cotacao?.chegada>fim)))urgentes.add(t);
    }else if(!l.liberado210)reservas.add(t);
    if(g.unidade!=='serviço'&&g.id&&cod(g.material))unir(materiais,t.id,g);
   }
  }
  const iguais=new Map(),maquinas=new Map(arr(s.maquinas).map(m=>[m.id,m]));
  for(const t of grupos.fila){
   const material=exclusivo(materiais.get(t.id));
   const id=t.maquinaId||t.maquinaPlanejadaId,m=maquinas.get(id);
   if(!material||t.setorId!=='impressao'||t.usoRecurso!=='impressao'||t.conferencia||t.revisar||
    t.estadoPrancha!=='Aprovado'||t.maquinaId&&t.maquinaPlanejadaId&&t.maquinaId!==t.maquinaPlanejadaId||
    t.prioridade||mapa.get(t.osId)?.bloqueada||pendentes.has(t)||reservas.has(t)||material.pendente||
    !m?.disponivel||m.indisponivel||m.confirmar||m.prevista||!arr(m.setores).includes('impressao'))continue;
   unir(iguais,chave(material.id,id),t);
  }
  const lotes=[...iguais.values()].filter(tt=>ordens(tt)>1).sort((a,b)=>b.length-a.length);
  const conflitos=new Set(),janelas=new Map();
  // Confronta planos e visitas já recebidos. Janela fechada no começo e aberta no fim.
  for(const v of [...arr(s.saidas208),...arr(s.visitas)]){
   if(!mapa.has(v.osId)||v.cancelada||v.retorno||v.destino==='retirada'||!valida(v.data)||v.data<hoje||
    ![v.inicio,v.fim].every(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||v.fim<=v.inicio)continue;
   const ms=Number.isSafeInteger(v.deslocamento)&&v.deslocamento>=0&&v.deslocamento<=1440?v.deslocamento*60000:0;
   const tempo=x=>Date.parse(v.data+'T'+x+':00-03:00');
   const janela={ini:tempo(v.inicio)-ms,fim:tempo(v.fim)+ms,osId:v.osId};
   const refs=[['equipe',v.equipeId],['veiculo',v.veiculoId],...new Set([...arr(v.pessoas),v.liderId,v.motoristaId].filter(cod))].map(x=>typeof x==='string'?['pessoa',x]:x);
   for(const [classe,id] of refs)if(cod(id)&&!id.startsWith('cenario-'))unir(janelas,chave(classe,id),janela);
  }
  for(const grupo of janelas.values()){
   let anterior;
   for(const j of grupo.sort((a,b)=>a.ini-b.ini)){
    if(anterior&&j.ini<anterior.fim){conflitos.add(mapa.get(anterior.osId));conflitos.add(mapa.get(j.osId))}
    if(!anterior||anterior.fim<j.fim)anterior=j;
   }
  }
  const amanha=valida(hoje)?new Date(Date.parse(hoje)+86400000).toISOString().slice(0,10):'';
  return {pendencias210:[...pendentes],insumos210:[...urgentes],separados210:[...reservas],
   agrupar210:lotes[0]||[],choques210:[...conflitos],
   iminentes210:grupos.semana.filter(o=>o.prazo===hoje||o.prazo===amanha)};
 }
 function dados(s,c){
  if(!pode(c)||!s)return null;
  const hoje=emDia(c.agora),fim=emDia(c.agora+6*86400000);
  const abertas=arr(s.os).filter(o=>!o.encerrada&&!o.cancelada);
  const mapa=new Map(abertas.map(o=>[o.id,o]));
  const conhecidas=new Set(arr(s.os).filter(o=>!o.cancelada).map(o=>o.id));
  const validas=arr(s.tarefas).filter(t=>t.estado!=='cancelada'&&conhecidas.has(t.osId));
  const ativas=validas.filter(t=>mapa.has(t.osId)&&t.estado!=='concluida');
  const agora=ativas.filter(t=>t.estado!=='prevista');
  const fila=agora.filter(t=>t.estado==='fila');
  const acompanhamento=t=>t.estado==='espera'&&(t.saida||/execução fora do piloto/i.test(t.motivo||''));
  const retidas=agora.filter(t=>t.estado==='retrabalho'||(t.estado==='espera'&&!acompanhamento(t))).sort(antigo);
  const retidos=new Set(retidas.map(t=>t.id));
  const impedidas=new Set(retidas.map(t=>t.osId));
  const comPrazo=abertas.filter(o=>valida(o.prazo)),atrasadas=comPrazo.filter(o=>o.prazo<hoje);
  const vencidas=new Set(atrasadas.map(o=>o.id));
  const semana=comPrazo.filter(o=>o.prazo>=hoje&&o.prazo<=fim);
  const excesso=new Set(retidas.filter(t=>s.limites?.[t.setorId]>0&&espera(t)>s.limites[t.setorId]*3600000).map(t=>t.osId));
  const risco=abertas.filter(o=>!vencidas.has(o.id)&&(excesso.has(o.id)||(impedidas.has(o.id)&&valida(o.prazo)&&o.prazo<=fim)));
  const finalizadas=validas.filter(t=>t.estado==='concluida'&&hoje&&emDia(t.fim)===hoje);
  const setores=new Map(),porMaquina=new Map(),material=new Map(),pendentes=new Map(),ta=new Map(ativas.map(t=>[t.id,t]));
  for(const t of agora){
   unir(setores,t.setorId,t);
   if(t.maquinaPlanejadaId||t.maquinaId)unir(porMaquina,t.maquinaPlanejadaId||t.maquinaId,t);
  }
  for(const m of arr(s.materiais)){
   const t=ta.get(m.tarefaId);
   if(t&&m.falta>0&&cod(m.codigo)){
    if(!material.has(m.codigo))material.set(m.codigo,new Map());
    material.get(m.codigo).set(t.id,t);
   }
  }
  for(const t of retidas)unir(pendentes,t.setorId,t);
  const maiores=Array.from(pendentes,([setor,tt])=>({setor,tt,n:ordens(tt)})).sort((a,b)=>b.n-a.n||antigo(a.tt[0],b.tt[0]));
  const faltas=Array.from(material,([codigo,reg])=>({codigo,tt:[...reg.values()]})).sort((a,b)=>ordens(b.tt)-ordens(a.tt));
  const prioridade=[...retidas].sort((a,b)=>Number(vencidas.has(b.osId))-Number(vencidas.has(a.osId))||
   Number(b.estado==='retrabalho')-Number(a.estado==='retrabalho')||Number(!!b.prioridade)-Number(!!a.prioridade)||antigo(a,b));
  const grupos={abertas,liberar:abertas.filter(o=>!o.liberada),atrasadas,risco,semana,
   semPrazo:abertas.filter(o=>!valida(o.prazo)),fila,retidas,finalizadas,
   retrabalho:agora.filter(t=>t.estado==='retrabalho'),conferencia:agora.filter(t=>t.conferencia),
   compras:agora.filter(t=>['compras','recebimento','suprimentos'].includes(t.setorId)),
   montar:fila.filter(t=>['letras','montagem-letras','portas'].includes(t.setorId)),
   saidas:agora.filter(acompanhamento),instalacao:ativas.filter(t=>t.saida==='instalacao'||t.grupo==='Instalação'),
   gargalo:maiores[0]?.tt||[],material:faltas[0]?.tt||[],prioridade};
  Object.assign(grupos,sinais210(s,{mapa,hoje,ativas,grupos}));
  return {hoje,fim,abertas,agora,ativas,mapa,setores,porMaquina,maiores,faltas,grupos,retidos,
   f:c.gestao===true?financeiro(abertas,retidas,s.financeiro208):null};
 }
 const modelos=[
  ['prazo','Prazo comercial',['Minutos líquidos por turno','Fila anterior em minutos','Novo pedido em minutos'],'Uma linha em série, com turnos iguais. Considere a preparação. O resultado não inclui dias sem expediente, compras ou transporte.'],
  ['urgente','Pedido urgente',['Minutos do pedido com preparo','Janela disponível em minutos'],'Considere a urgência no início da janela. As etapas alocadas na máquina deslocam-se pelo mesmo intervalo, sem reordenar as demais.'],
  ['contratar','Contratação',['Capacidade atual em min/dia','Ganho líquido em min/dia','Limite da etapa seguinte em min/dia'],'Informe o ganho já descontando treinamento e supervisão. Os tempos devem ser equivalentes para o mesmo produto.'],
  ['maquina','Nova máquina',['Capacidade atual em min/dia','Ganho líquido em min/dia','Limite da etapa seguinte em min/dia'],'Informe o ganho com operador, preparação e material disponíveis. A comparação considera apenas duas etapas sucessivas do mesmo produto.'],
  ['equipe','Instalação',['Equipes habilitadas','Equipes adicionais','Veículos disponíveis','Visitas por equipe no dia'],'Um veículo por equipe e visitas equivalentes, com deslocamento incluído. Ferramentas, segurança e acesso ao local exigem confirmação.'],
  ['parada','Manutenção',['Minutos de indisponibilidade','Janela disponível em minutos'],'Simula uma parada no início da janela e desloca toda a fila programada. Não prevê remanejamento ou dependências em outros postos.'],
  ['faturar','Faturamento',['Percentual a faturar no período'],'Aplique uma fração sobre contratado menos faturado dos mesmos itens com ambos os valores conhecidos. Sem previsão de recebimento ou autorização para emitir nota.']
 ];
 // Cenários locais, com parâmetros explícitos. Nenhum parâmetro é tempo apontado pelo operador.
 function simular(id,v,maquina,s,d){
  const def=modelos.find(a=>a[0]===id);
  if(!def||v.length!==def[2].length||!v.every(n=>cent(n)&&n<=1000000))return 'Informe números inteiros de 0 a 1.000.000 em todos os campos.';
  const [a,b,c,e]=v;
  if(id==='prazo'&&a>1440)return 'Um turno não pode exceder 1.440 minutos.';
  if(id==='prazo')return !a||!c?'Informe um turno e um pedido com duração positiva.':Math.ceil((b+c)/a)+(b+c>a?' turnos':' turno')+' para '+(b+c)+' min de fila e pedido.';
  if(id==='maquina'||id==='contratar'){
   const ganho=Math.min(a+b,c)-Math.min(a,c);
   return 'Ganho efetivo de '+ganho+' min/dia. '+(a+b>c?'A etapa seguinte limita o conjunto a '+c+' min/dia.':'Capacidade conjunta de '+(a+b)+' min/dia.');
  }
  if(id==='equipe'){
   const atual=Math.min(a,c)*e,nova=Math.min(a+b,c)*e;
   return 'De '+atual+' para '+nova+' visitas/dia. Ganho de '+(nova-atual)+'.'+(c<a+b?' A frota limita as equipes simultâneas.':'');
  }
  if(id==='faturar'){
   if(a>100)return 'Use uma porcentagem de 0 a 100.';
   const x=d.f?.aFaturar;
   if(x?.valor==null||!cent(x.valor*100))return 'Sem base financeira segura para a estimativa.';
   return 'Estimativa de '+moeda(Math.round(x.valor*a/100))+' sobre '+moeda(x.valor)+' com cobertura de '+x.n+' de '+x.total+' itens.';
  }
  if(!a||!b||!maquina)return 'Escolha a máquina e informe as durações positivas em minutos.';
  const agenda=new Map(arr(s.previsao?.agenda).map(t=>[t.id,t]));
  const tt=d.ativas.filter(t=>(t.maquinaPlanejadaId||t.maquinaId)===maquina),alocadas=tt.filter(t=>cent(agenda.get(t.id)?.fim));
  if(!alocadas.length)return 'Sem etapas alocadas na previsão desta máquina. Confira responsáveis e impedimentos.';
  const afetadas=alocadas.filter(t=>agenda.get(t.id).fim<=b&&agenda.get(t.id).fim+a>b);
  const ordensAfetadas=[...new Set(afetadas.map(t=>d.mapa.get(t.osId)?.numero).filter(Boolean))];
  return 'Deslocamento de '+a+' min sobre a fila teórica. '+afetadas.length+' etapa(s) passariam do limite da janela'+
   (ordensAfetadas.length?' em O.S. '+ordensAfetadas.join(', '):'')+'. Cobertura de '+alocadas.length+' de '+tt.length+' etapas. A fila usa durações de referência, inclusive 60 min quando adotado o padrão do roteiro.';
 }

 const nomes={
  iminentes210:'O.S. de hoje e amanhã',choques210:'O.S. com conflito',agrupar210:'Etapas para avaliar',
  insumos210:'Etapas em atenção',pendencias210:'Etapas aguardando material no plano',separados210:'Separações a confirmar',

  abertas:'O.S. abertas',liberar:'Sem liberação',atrasadas:'Prazo vencido',risco:'Risco de atraso',semana:'Próximos 7 dias',
  semPrazo:'Sem prazo válido',fila:'Etapas liberadas',retidas:'Bloqueadas',finalizadas:'Concluídas hoje',
  retrabalho:'Retrabalho',conferencia:'Conferências',compras:'Compras e Almoxarifado',montar:'Montagem liberada',
  saidas:'Saídas e acompanhamento',instalacao:'Instalação no roteiro',gargalo:'Maior fila bloqueada',material:'Material em falta',prioridade:'Prioridade sugerida'
 };
 const cobertura=x=>x.n+' de '+x.total+' itens'+(x.n<x.total?' · parcial':'');
 const titulo=(d,k)=>btn(nomes[k]+' · '+d.grupos[k].length,'central.lista',k,'fx-soft');
 const tem=(d,k)=>d.grupos[k].length?titulo(d,k):tag(nomes[k]+' · 0');
 const tituloOs=(o)=>'O.S. '+(o?.numero||'sem número');
 const detalhe=(titulo,html)=>'<details class="fx-panel"><summary>'+h(titulo)+'</summary>'+html+'</details>';
 const info=x=>'<p class="fx-muted">'+h(x)+'</p>';
 function silk(s,d){
  const topo=d.grupos.prioridade[0],maior=d.maiores[0],falta=d.faltas[0];
  let html='';
  if(topo){
   const setor=localDoCartao(s,topo.setorId),o=d.mapa.get(topo.osId);
   const recomendacao=topo.estado==='retrabalho'?'Avaliar a causa e decidir a correção antes de liberar a próxima etapa.':
    ['compras','recebimento'].includes(topo.setorId)?'Conferir pedido, previsão e saldo do material com Compras.':
    /JPG|prancha/i.test(topo.motivo||'')?'Verificar a revisão da arte e solicitar a aprovação do responsável.':
    /máquina|operador/i.test(topo.motivo||'')?'Conferir compatibilidade, disponibilidade e habilitação no posto.':
    'Verificar o impedimento com o setor e reavaliar a data prometida.';
   html+='<div class="fx-list">'+tag('Prioridade sugerida','gold')+' <b>'+h(tituloOs(o)+' · '+setor)+'</b>'+
    '<p>'+h(topo.motivo||topo.estado)+' · '+h(tempo(espera(topo)))+' em espera · Prazo '+h(dataCurta(o?.prazo))+'</p>'+
    '<div class="fx-row fx-between"><span>'+h(recomendacao)+'</span>'+btn('Ver etapa','tarefa',topo.id,'fx-primary')+'</div></div>';
  }
  if(maior)html+='<div class="fx-list fx-row fx-between"><span>'+h(localDoCartao(s,maior.setor))+' concentra bloqueios de '+maior.n+' O.S.</span>'+titulo(d,'gargalo')+'</div>';
  if(falta)html+='<div class="fx-list fx-row fx-between"><span>Conferir o material '+h(falta.codigo)+' em '+ordens(falta.tt)+' O.S. com falta registrada.</span>'+titulo(d,'material')+'</div>';
  if(!topo&&d.grupos.atrasadas.length)html+='<div class="fx-list fx-row fx-between">Verifique as ordens vencidas que continuam abertas.'+titulo(d,'atrasadas')+'</div>';
  const g=d.grupos;
  const insight=(chave,motivo,botao='')=>g[chave].length?'<div class="fx-list fx-row fx-between"><span>'+h(motivo)+'</span><span class="fx-row">'+titulo(d,chave)+botao+'</span></div>':'';
  const abrirPlano=(nome,k)=>btn(nome,'central.plano',JSON.stringify([k,'']),'fx-link');
  html+=insight('choques210','Confira os horários, deslocamentos e recursos das saídas com sobreposição na agenda.',abrirPlano('Ver programação','saidas'));
  html+=insight('insumos210','Há material com prazo vencido, previsão após a data limite ou vínculo a revisar. Confira o plano de suprimentos.',abrirPlano('Ver compras','compras'));
  html+=insight('iminentes210','Confira o prazo combinado e as etapas pendentes antes da expedição.');
  if(g.agrupar210.length){
   const primeira=g.agrupar210[0];
   const maquina=by(s.maquinas,primeira.maquinaId||primeira.maquinaPlanejadaId);
   html+=insight('agrupar210','Avalie agrupar '+ordens(g.agrupar210)+' O.S. com a mesma especificação de material em '+nomeFila(maquina)+'. Confira o perfil da arte, a largura e os prazos antes de alterar a fila.');
  }
  html+=insight('separados210','A separação consta no plano. Confira o material da etapa antes de confirmar.',abrirPlano('Abrir almoxarifado','compras'));
  return painel(barra('Silk · O que resolver primeiro',tag('Regras do PCP','blue'))+
   (html||info('Sem bloqueios identificados nos cartões avaliados. Confira a cobertura da carteira.'))+
   info('Ordem sugerida entre os bloqueios, por prazo vencido, retrabalho, prioridade marcada e maior espera. A maior fila usa O.S. distintas. A recomendação mantém a programação atual.')+
   (topo?titulo(d,'prioridade'):''));
 }
 function parteFinancas(d){
  const f=d.f;
  if(!f)return '';
  const valor=(nome,obj)=>'<div><small>'+h(nome)+'</small><strong>'+h(moeda(obj.valor))+'</strong><small>'+h(cobertura(obj))+'</small></div>';
  return painel(barra('Finanças · Dinheiro parado',btn('Ver itens','central.lista','parados','fx-soft'))+
   (f.parados.length?'<div class="fx-nums">'+valor('Saldo comercial bloqueado',f.saldo)+valor('Custo registrado nesses itens',f.investido)+'</div>':
    info('Nenhum item com bloqueio operacional identificado neste recorte.'))+
   f.grupos.map(g=>'<div class="fx-list fx-row fx-between"><b>'+h(g.nome)+'</b><span>'+h(cobertura(g.saldo))+'</span><b>'+h(moeda(g.saldo.valor))+'</b></div>').join('')+
   info('Saldo líquido de produção informado por item, uma vez. Em caso de bloqueios simultâneos, o de maior espera recebe o valor. O ID da etapa desempata. Custo registrado é mostrado à parte. Sem vínculo e rateio seguros, o valor fica fora da soma.')+
   barra('Carteira em aberto',btn('Ver composição','central.lista','linhas','fx-link'))+
   '<div class="fx-nums">'+valor('Contratado',f.contratado)+valor('Custo registrado',f.custo)+valor('Faturado',f.faturado)+valor('Recebido',f.recebido)+'</div>'+
   info('Somas independentes dos itens com valor confirmado na posição financeira da carteira do PCP. As coberturas podem diferir. Sem base de custos completa, a margem permanece a apurar.'));
 }
 function simuladores(s,c){
  const opcoes=arr(s.maquinas).map(m=>({id:m.id,nome:nomeFila(m)}));
  return detalhe('Simular mudanças de capacidade e prazo',
   info('Cenários hipotéticos. Usam somente as premissas abaixo e, quando indicado, a fila teórica atual. Nenhum dado é gravado.')+
   modelos.filter(([k])=>k!=='faturar'||c.gestao===true).map(([k,titulo,campos,nota])=>
    '<details class="fx-list" data-cenario="'+k+'"><summary>'+h(titulo)+'</summary>'+info(nota)+
    '<div class="fx-grid">'+(['parada','urgente'].includes(k)?campo('Máquina',sel('recurso208',opcoes)):'')+
    campos.map(rotulo=>campo(rotulo,input('param208','','number','min="0" max="1000000" step="1" inputmode="numeric"'))).join('')+'</div>'+
    '<div class="fx-row">'+btn('Simular','central.simular',k,'fx-soft')+'<output aria-live="polite"></output></div></details>').join(''));
 }
 function exibir(s,c){
  const d=dados(s,c);
  if(!d)return '';
  const g=d.grupos;
  if(d.f)for(const grupo of d.f.grupos)grupo.nome=localDoCartao(s,grupo.setor);
  const revisao='Consulta de '+data(c.agora)+' · Brasília'+(cent(s.versao)?' · Revisão '+s.versao:'');
  const maquinas=arr(s.maquinas),habilitadas=maquinas.filter(m=>m.disponivel&&m.setores?.length);
  const pessoas=new Set(arr(s.pessoas).filter(p=>p.ativo).map(p=>p.id));
  const comAcesso=new Set(arr(s.operadoresQuadro).filter(v=>v.executar&&pessoas.has(v.pessoaId)&&(!v.ate||v.ate>c.agora)).map(v=>v.pessoaId));
  const concluidas=g.finalizadas.filter(t=>!t.reinspecao&&!arr(t.passagens).some(p=>p.ocorrencia));
  const vis=arr(s.visitas).filter(v=>v.data>=d.hoje&&v.data<=d.fim&&!v.cancelada&&!v.retorno&&d.mapa.has(v.osId));
  const origens=new Set(arr(s.os).map(o=>o.origemId));
  const candidatas=arr(s.pedidos).filter(p=>!p.bloqueada&&(s.produtos209?p.itens?.length>0:p.itens?.length===1)&&!origens.has(p.origemId));
  const resumo=s.oficina210?'<div class="pc211-tit">'+barra('Painel de planejamento',btn('Modo TV','central.tv','','fx-soft'))+
   '<small>'+h(revisao)+' · '+h(s.fontes?.em?'Fonte de '+data(s.fontes.em):'Data da fonte indisponível')+'</small></div>'+painelTrabalho211(s,c):
   barra('Carteira de produção',btn('Modo TV','central.tv','','fx-primary'))+
   info(revisao+' · '+(s.fontes?.origem||'Fluxo do PCP')+(s.fontes?.em?' · Fonte de '+data(s.fontes.em):' · Data da fonte indisponível'))+
   (s.piloto?info('O painel mede as O.S. planejadas no piloto. As filas externas de acompanhamento ficam fora da medição de bloqueios da fábrica.'):'')+
   (candidatas.length?painel(barra('A planejar · '+candidatas.length,btn('Ver candidatas','nova','','fx-soft'))+info('Pedidos do ERP fora dos totais abaixo até entrar no roteiro.')):'');
  const vendas=painel(barra('Vendas · Prazos da carteira',tag('Até '+dataCurta(d.fim),'blue'))+
   '<div class="fx-row">'+['abertas','liberar','atrasadas','risco','semana','semPrazo'].map(k=>tem(d,k)).join('')+'</div>'+
   info('Cada grupo conta as O.S. abertas uma vez. O atraso começa no dia seguinte ao prazo. Risco indica espera acima do limite ou bloqueio com prazo entre hoje e os próximos seis dias. As categorias podem se sobrepor. '+(g.abertas.length-g.semPrazo.length)+' de '+g.abertas.length+' com prazo válido.'));
  const recursos=maquinas.length?detalhe('Filas por máquina · '+maquinas.length+' no cadastro',
   info('Etapas atuais por equipamento, sem incluir etapas futuras. Uma máquina liberada pode estar ocupada.')+
   maquinas.map(m=>{
    const tt=d.porMaquina.get(m.id)||[];
    return '<div class="fx-list fx-row fx-between"><b>'+h(nomeFila(m))+'</b>'+tag(m.disponivel&&m.setores?.length?'Liberada':'Sem liberação',m.disponivel&&m.setores?.length?'mint':'gray')+
     (tt.length?btn('Ver etapas · '+tt.length,'central.maquina',JSON.stringify([m.id,0]),'fx-soft'):tag('Sem etapas'))+'</div>';
   }).join('')):'';
  const operacao=painel(barra('Operação · Agora',s.oficina210?tag('Etapas do quadro','blue'):btn('Ver indicadores','nav','metricas','fx-link'))+
   '<div class="fx-row">'+['fila','retidas','retrabalho','conferencia','finalizadas','compras','pendencias210','montar','instalacao','saidas'].map(k=>tem(d,k)).join('')+'</div>'+
   info('Cada indicador conta etapas. Instalação inclui etapas futuras do roteiro. Saídas e acompanhamento podem incluir previsão de entrega. A conclusão de uma etapa não comprova entrega física.')+
   '<div class="fx-nums">'+linha('Máquinas liberadas',habilitadas.length+' de '+maquinas.length)+linha('Pessoas com acesso de execução',comAcesso.size)+
   linha('Concluídas hoje sem retrabalho registrado',g.finalizadas.length?concluidas.length+' de '+g.finalizadas.length:'Sem conclusões')+
   linha('Visitas da semana no fluxo',s.piloto?'Fora do piloto':vis.length)+'</div>'+
   info('Máquinas vinculadas e disponíveis no cadastro. Pessoas ativas distintas com permissão de execução. As horas livres dependem da escala. Tempo em espera é tempo corrido, separado do tempo de trabalho.'));
  const avisos=[];
  for(const x of arr(s.resumoCompras208)){
   const espera=x.linhas.filter(l=>l.separada<l.necessaria);
   const atraso=x.limite&&(x.limite<d.hoje||x.cotacao?.chegada>x.limite);
   if(espera.length)avisos.push({id:'compras',alerta:!!(atraso||x.pendente),texto:x.material+' · '+ordens(espera)+' O.S. · '+(x.pendente?'Rever vínculo':x.aComprar?'Falta pedir':x.transito?'Aguardando fornecedor':'Separar material')+(x.limite?' · '+dataCurta(x.limite):'')});
  }
  for(const x of arr(s.resumoKits?.itens)){
   if(!x.trava&&!x.reparos&&!x.aptas&&!x.conferir&&!x.embalar&&!x.separar)continue;
   const detalhe=x.trava||(x.reparos?'Repor ou refazer posições':x.aptas?x.aptas+' para montar':x.conferir?'Conferir montagem':x.embalar?'Embalar':'Separar volumes');
   avisos.push({id:'kits',osId:x.osId,alerta:!!(x.trava||x.reparos),texto:'O.S. '+by(s.os,x.osId).numero+' · Item '+x.itemId+' · '+detalhe});
  }
  for(const x of arr(s.saidas208)){
   if(x.cancelada||x.aceite&&(x.retorno||x.destino==='retirada'))continue;
   const pendencia=x.atendimento&&!x.conferencia?'Conferir atendimento':x.partida&&x.atendimento&&!x.retorno&&x.destino!=='retirada'?'Conferir retorno':x.conferencia?'Ver aceite e saldo':x.partida?'Em atendimento':'Preparar saída';
   avisos.push({id:'saidas',osId:x.osId,alerta:x.data<d.hoje,texto:'O.S. '+by(s.os,x.osId).numero+' · '+pendencia+' · '+dataCurta(x.data)});
  }
  const sinal=av=>'<div class="fx-row fx-between fx-list">'+tag(av.texto,av.alerta?'gold':'blue')+btn('Abrir '+({compras:'Compras',kits:'lotes',saidas:'saída'})[av.id],'central.plano',JSON.stringify([av.id,av.osId||'']),'fx-soft')+'</div>';
  avisos.sort((a,b)=>Number(b.alerta)-Number(a.alerta));
  const planos=avisos.length?painel(barra('Pendências dos planos',tag(avisos.length,'gold'))+
   avisos.slice(0,3).map(sinal).join('')+(avisos.length>3?detalhe('Mais '+(avisos.length-3)+' avisos',avisos.slice(3).map(sinal).join('')):'')+
   info('As pendências de planejamento ficam fora das baixas e dos bloqueios reais.')):'';
  if(s.oficina210)return '<div class="fx-central pc211">'+resumo+
   '<div class="pc211-grid"><div class="pc211-silk">'+silk(s,d)+planos+vendas+'</div><div class="pc211-live">'+filasPlanejamento211(s,c,d)+operacao+'</div></div>'+
   recursos+parteFinancas(d)+simuladores(s,c)+'</div>';
  return '<div class="fx-central">'+resumo+silk(s,d)+vendas+planos+operacao+recursos+parteFinancas(d)+simuladores(s,c)+'</div>';
 }
 // A TV recebe só contagens e textos fixos. Nem o nome de um setor é lido de texto livre.
 function tv(s,c){
  if(!pode(c)||!s)return '';
  const d=dados(s,{...c,gestao:false,pcp:true}),g=d.grupos;
  const setores=new Map(mapaAtual().map(x=>[x.id,x.nome]));
  setores.set('router','Corte');setores.set('uv','Brindes');
  return '<div class="fx-tv" data-central-tv>'+barra('Impresilk · Produção',tag('Posição de '+data(c.agora)+' · Brasília','blue'))+
   '<div class="fx-nums">'+linha('Liberadas',g.fila.length)+linha('Prioridade na fila',g.fila.filter(t=>t.prioridade).length)+linha('Bloqueadas',g.retidas.length)+linha('Retrabalho',g.retrabalho.length)+linha('Concluídas hoje',g.finalizadas.length)+'</div>'+
   '<div class="fx-grid">'+Array.from(d.setores,([k,tt])=>painel(barra(setores.get(k)||'Outra fila',tag(tt.length))+
    '<div class="fx-row">'+tag('Liberadas · '+tt.filter(t=>t.estado==='fila').length,'mint')+
    tag('Bloqueadas · '+tt.filter(t=>d.retidos.has(t.id)).length,'gold')+tag('Acompanhar · '+tt.filter(t=>t.estado!=='fila'&&!d.retidos.has(t.id)).length)+'</div>')).join('')+'</div>'+
   info('Etapas por setor. As categorias podem se sobrepor. Confira o horário da última consulta.')+'</div>';
 }

 function lista(s,d,id,inicio,maquina=''){
  const financeiros=['parados','linhas'].includes(id);
  const linhas=maquina?d.porMaquina.get(maquina):financeiros?d.f?.[id]:Object.hasOwn(nomes,id)?d.grupos[id]:null;
  if(!Array.isArray(linhas))return '';
  const cab=maquina?nomeFila(by(s.maquinas,maquina)):financeiros?(id==='parados'?'Composição do saldo bloqueado':'Posição dos itens'):nomes[id];
  const lote=25,ini=Math.min(inicio,Math.max(0,Math.floor((linhas.length-1)/lote)*lote));
  const paginar=(texto,pag)=>maquina?btn(texto,'central.maquina',JSON.stringify([maquina,pag])):btn(texto,'central.lista',id+'/'+pag);
  const os=new Map(arr(s.os).map(o=>[o.id,o]));
  const etapas=new Map();
  for(const t of d.agora)unir(etapas,t.osId,t);
  const botao=o=>o?btn(tituloOs(o),'central.os',o.id,'fx-soft'):tag('Vínculo pendente','gold');
  return '<h2>'+h(cab)+'</h2>'+info(linhas.length?'Mostrando '+(ini+1)+' a '+Math.min(ini+lote,linhas.length)+' de '+linhas.length:'Sem registros.')+
   linhas.slice(ini,ini+lote).map(x=>{
    if(financeiros){
     return '<div class="fx-list">'+botao(x.os)+' <b>'+h(x.item?.nome||x.itemId||'Item sem vínculo')+'</b>'+
      (id==='parados'?info('Saldo bloqueado · '+moeda(x.saldo)+' · Custo registrado · '+moeda(x.custo))+
       x.causas.map((t,i)=>btn((i?'Outra causa · ':'Principal · ')+localDoCartao(s,t.setorId)+' · '+(t.motivo||t.estado),'central.etapa',t.id,'fx-link')).join(' '):
       info('Contratado · '+moeda(x.contratado)+' · Custo · '+moeda(x.custo)+' · Faturado · '+moeda(x.faturado)+' · Recebido · '+moeda(x.recebido)))+'</div>';
    }
    const ordem=x.osId?os.get(x.osId):x;
    const tt=x.osId?[x]:etapas.get(x.id)||[];
    return '<div class="fx-list">'+botao(ordem)+' '+tag('Prazo · '+dataCurta(ordem?.prazo))+
     tt.map(t=>'<div>'+btn(localDoCartao(s,t.setorId)+' · '+t.nome,'central.etapa',t.id,'fx-link')+
      '<small>'+h((t.motivo||estados[t.estado]||t.estado)+(espera(t)?' · '+tempo(espera(t))+' de espera':''))+'</small></div>').join('')+'</div>';
   }).join('')+
   '<div class="fx-row">'+(ini?paginar('Anteriores',ini-lote):'')+
   (ini+lote<linhas.length?paginar('Próximos',ini+lote):'')+'</div>';
 }
 function agir(op,id,el){
  const {s,ctx}=ui;
  if(!pode(ctx)||!s||!(rota==='central'||(rota==='carteira'&&op==='central.os')||(rota==='metricas'&&permitePlano208(s,ctx)&&['central.lista','central.etapa','central.os','central.tv'].includes(op))))return;
  if(op==='central.plano'){
   const [aba,oid]=JSON.parse(id);
   if(['compras','kits','saidas'].includes(aba)&&(!oid||by(s.os,oid).id))return abrir(aba,oid||osId);
   return aviso('Atualize os planos antes de continuar.');
  }
  if(op==='central.tv')return modal(tv(s,ctx));
  if(op==='central.lista'||op==='central.maquina'){
   const [k,offset]=String(id).split('/');
   let maquina='',inicio=cent(Number(offset))?Number(offset):0;
   if(op==='central.maquina'){
    let par;
    try{par=JSON.parse(id)}catch{return}
    if(!Array.isArray(par)||!by(s.maquinas,par[0]).id||!cent(par[1]))return;
    [maquina,inicio]=par;
   }
   const html=lista(s,dados(s,ctx),maquina?'':k,inicio,maquina);
   if(!html)return;
   if(raiz.querySelector('dialog').open)fechar();
   modal(html);raiz.querySelector('dialog').scrollTop=0;return;
  }
  if(op==='central.etapa'||op==='central.os'){
   const t=op==='central.etapa'?by(s.tarefas,id):null,o=by(s.os,t?t.osId:id);
   if(!o.id)return;
   fechar();filtro='';filaSetor='';ramo=rota;return abrir(t?'tarefa':'quadro',o.id,t?.id||'');
  }
  if(op==='central.simular'){
   if(id==='faturar'&&!ctx.gestao)return;
   const caixa=el?.closest('[data-cenario]');
   if(!caixa||caixa.dataset.cenario!==id)return;
   const valores=Array.from(caixa.querySelectorAll('[name=param208]'),i=>i.value.trim()===''?NaN:Number(i.value));
   caixa.querySelector('output').textContent=simular(id,valores,caixa.querySelector('[name=recurso208]')?.value,s,dados(s,ctx));
  }
 }
 return {dados,financeiro,simular,tv,lista,exibir,agir,sinais210};
})();
function painelGestao208(s,ctx,o){return central208.exibir(s,ctx)}
async function acaoGestao208(op,id,el){return central208.agir(op,id,el)}
function atualizarTV208(r){
 const tv=raiz?.querySelector('dialog[open] [data-central-tv]');
 if(!tv)return false;
 if(!r?.s||r.ctx?.id!==ui.ctx?.id||r.ctx?.gestao!==ui.ctx?.gestao||r.ctx?.pcp!==ui.ctx?.pcp||r.s.versao<ui.s.versao){
  tv.textContent='Consulta interrompida. Verifique o acesso e atualize a tela.';return false;
 }
 tv.outerHTML=central208.tv(r.s,r.ctx);return true;
}

// Biblioteca do PCP. As sugestões montam apenas um rascunho do editor.
// As frentes em paralelo são sempre lidas do catálogo do motor.
const familiasBiblioteca208=[
 ['fachada','Fachada ACM',/\bfachadas?\b/,'medicao arte router acm letras','Medida final, projeto e compra de perfis se houver falta. Integrar estrutura e revestimento antes da instalação.'],
 ['veiculo','Adesivação de veículos',/\b(veicul\w*|carro\w*|frota|envelopamento|caminhao|caminhonete|van|moto)\b/,'medicao arte impressao recorte acabamento externo','Medir o veículo, validar a arte por face e prever janela para aplicação e conferência.'],
 ['assistencia','Manutenção externa',/\b(manutencao|assistencia|garantia|reparo)\b/,'medicao estoque externo','Vincular a origem e o diagnóstico. Confirmar material, acesso, equipe e agenda do retorno.'],
 ['terceiro','Terceirizado',/\b(terceiriz\w*|subcontrat\w*|terceiro)\b/,'arte compras terceiro recebimento','Especificar a peça e o aceite do fornecedor. Confirmar o destino após o recebimento.'],
 ['totem','Totem',/\btote[mn]s?\b/,'medicao arte serralheria router acm letras','A estrutura e o revestimento se encontram na montagem. Confirmar fixação e instalação.'],
 ['display','Display',/\b(display\w*|expositor\w*)\b/,'acrilicos impressao letras','Conferir a base, a impressão e o encaixe. Preparar a arte e a revisão antes do corte.'],
 ['trofeu','Troféu',/\btrofeu\w*\b/,'arte router uv letras','Identificar cada nome e colocação. Conferir base e personalização antes da montagem.'],
 ['luminoso','Letra iluminada',/\bletras?\b.*\b(luz|leds?|iluminad\w*|luminosa\w*|retroiluminad\w*)\b/,'@luminoso','Validar projeto, componentes por posição, alimentação e teste do conjunto antes da conferência.'],
 ['pvc','Letra em PVC',/\bletras?\b.*\bpvc\b/,'arte router acabamento pintura','Conferir espessura, ferramenta, acabamento e cura. Validar o processo de corte com o responsável técnico.'],
 ['acrilica','Letras em acrílico',/\bletras?\b.*\bacrilic\w*\b/,'arte acrilicos acabamento letras','Conferir corte, dobra, colagem e tempo técnico de cura quando aplicáveis.'],
 ['caixa','Letra caixa',/\bletras?\b.*\b(caixa\w*|inox|metal\w*)\b/,'arte router corpo pintura montagem-letras','Unir corpo, frente e fundo por posição. Conferir soldagem e cura antes de montar.'],
 ['placa','Placas de sinalização',/\b(placas?|sinalizacao|sinaletica)\b/,'arte impressao router acabamento','Confirmar base, desenho, furação, recorte e acabamento. Ajustar o roteiro se a base vier pronta.'],
 ['brinde','Brinde personalizado',/\b(brinde\w*|squeeze\w*|caneca\w*|chaveiro\w*|garrafa\w*)\b/,'estoque arte amostra uv kit','Comprar apenas a falta. Vincular amostra, personalização e lote antes de embalar.'],
 ['banner','Banner',/\b(banner\w*|banners?)\b/,'impressao acabamento','Arte aprovada antes da produção. Conferir acabamento, identificação e expedição.'],
 ['lona','Lona',/\blonas?\b/,'impressao acabamento','Validar medidas e arte. Conferir reforços, bainha e ilhós quando previstos.'],
 ['adesivo','Adesivo',/\b(adesiv\w*|vinil|etiqueta\w*)\b/,'impressao recorte acabamento','Validar revisão, material e perfil. Confirmar se existe recorte antes de manter a plotter.']
].map(([id,nome,padrao,base,conferir])=>({id,nome,padrao,base,conferir}));
function familiaBiblioteca208(i){
 const n=normalizar(i?.nome);
 const xs=familiasBiblioteca208.filter(f=>f.padrao.test(n));
 const tipo=xs.find(f=>['assistencia','terceiro'].includes(f.id))||xs[0];
 if(tipo?.id==='luminoso'&&/\b(sem|nao)\s+(luz|iluminacao|iluminad\w*|leds?)\b/.test(n))return xs.find(f=>['caixa','pvc','acrilica'].includes(f.id));
 return tipo;
}
function modeloBiblioteca208(s,f,item){
 const cat=s.catalogoCaminhos||{},n=normalizar(item?.nome);
 let base=f.base;
 if(f.id==='fachada'){
  if(/letra/.test(n)&&/\b(leds?|iluminad\w*)\b/.test(n)&&!/\bsem\b/.test(n))base='@fachada-led';
  else if(/impress|adesiv/.test(n))base='@fachada';
 }
 if(f.id==='display'&&/adesiv/.test(n))base='@display';
 if(['lona','banner'].includes(f.id)&&/\b(estrutura|metalon|perfis|armada)\b/.test(n))base=/compra/.test(n)?'@lona-perfis':'@lona-armada';
 if(f.id==='adesivo'&&/\bsem recorte\b/.test(n))base='impressao acabamento';
 if(['lona','banner'].includes(f.id)&&base[0]!=='@'&&/\bsem acabamento\b/.test(n))base='impressao';
 const paralelo=base[0]==='@'?by(cat.paralelos,base.slice(1)):null;
 const passos=paralelo?paralelo.passos||[]:base.split(' ');
 const ops=passos.map(k=>by(cat.operacoes,k));
 const falta=!passos.length||passos.length>16||ops.some((op,j)=>!op.id||!op.setorId||j>0&&op.id===ops[j-1].id)||ops.at(-1)?.preparacao||
  !!paralelo&&(!Array.isArray(paralelo.depende)||paralelo.depende.length!==passos.length||paralelo.componentes?.length!==passos.length||
    paralelo.depende.some((ds,j)=>!Array.isArray(ds)||ds.some(v=>!Number.isInteger(v)||v<0||v>=j)));
 const fora=[...new Set(ops.filter(p=>p.id&&!by(s.setores,p.setorId).id).map(p=>p.nome))];
 return {passos,paralelo,ops,falta,fora};
}
function semelhantesBiblioteca208(s,o,i,f){
 const familia=[],iguais=[],ciclos=[];
 for(const ant of s.os||[]){
  if(ant.id===o.id||ant.empresa!==o.empresa||ant.origemId&&ant.origemId===o.origemId||!ant.liberada||ant.bloqueada)continue;
  for(const c of ant.caminhos||[]){
   const p=by(ant.itens,c.itemId);
   if(!p.id||familiaBiblioteca208(p)?.id!==f.id)continue;
   const ts=s.tarefas.filter(t=>t.osId===ant.id&&t.itemId===p.id&&!t.saida&&t.estado!=='cancelada');
   if(!Array.isArray(c.passos)||!c.passos.length||ts.length!==c.passos.length+1||ts.filter(t=>t.conferencia).length!==1||ts.some(t=>t.revisar||t.pendente||t.retrabalho||t.movimentos?.length))continue;
   familia.push(c);
   if(p.qtd!==i.qtd||ant.categoria!==o.categoria||normalizar(i.nome)!==normalizar(p.nome))continue;
   iguais.push(c);
   if(ts.some(t=>t.estado!=='concluida'||!Number.isFinite(t.fim)||!Number.isFinite(t.passagens?.[0]?.entrada)||t.passagens[0].entrada>t.fim))continue;
   const fim=ts.find(t=>t.conferencia).fim;
   if(ts.some(t=>t.fim>fim))continue;
   const total=fim-Math.min(...ts.map(t=>t.passagens[0].entrada));
   if(total>0)ciclos.push(total);
  }
 }
 const rotas=new Set(iguais.map(c=>JSON.stringify([c.passos,c.paralelo])));
 return {familia:familia.length,iguais:iguais.length,distintas:rotas.size,anterior:rotas.size===1?iguais[0]:null,n:ciclos.length,media:ciclos.length?ciclos.reduce((a,v)=>a+v,0)/ciclos.length:null};
}
// O padrão de 60 min do motor não constitui estimativa validada. Os pesos
// abaixo são hipóteses informadas pelo PCP só nesta consulta.
function esforcoBiblioteca208(minutos,dependencias,feitas){
 if(!minutos.length||minutos.length!==dependencias.length||minutos.length!==feitas.length)return null;
 const finais=[];
 let total=0,pendente=0;
 for(let j=0;j<minutos.length;j++){
  const v=minutos[j],deps=dependencias[j];
  if(!Number.isSafeInteger(v)||v<1||v>144000||!Array.isArray(deps)||deps.some(d=>!Number.isInteger(d)||d<0||d>=j))return null;
  total+=v;
  if(!feitas[j])pendente+=v;
  finais.push(Math.max(0,...deps.map(d=>finais[d]))+(feitas[j]?0:v));
 }
 return {total,pendente,critico:Math.max(...finais),progresso:Math.floor((total-pendente)*100/total)};
}
function dadosBiblioteca208(s,ctx,o,f){
 const item=o?.itens?.length===1?o.itens[0]:null;
 const combina=!!item&&familiaBiblioteca208(item)?.id===f.id;
 const m=modeloBiblioteca208(s,f,combina?item:null);
 const ts=item?s.tarefas.filter(t=>t.osId===o.id&&t.itemId===item.id&&t.estado!=='cancelada'&&!t.saida):[];
 const modoResumo=combina&&ts.length>0;
 const pendentes=modoResumo?ts.map(t=>t.nome):[...m.ops.map((p,j)=>p.nome||m.passos[j]),'Conferência de produção'];
 const deps=modoResumo?ts.map(t=>t.dependencias.map(id=>ts.findIndex(x=>x.id===id))):pendentes.map((_,j)=>m.paralelo?.depende?.[j]??(j?[j-1]:[]));
 const feitas=modoResumo?ts.map(t=>t.estado==='concluida'&&!t.revisar&&!t.pendente&&!t.retrabalho):pendentes.map(()=>false);
 const apto=!!(combina&&s.piloto&&ctx.pcp&&!ctx.posto&&o.id&&!o.bloqueada&&!o.liberada&&!o.encerrada&&
  item.id&&Number.isSafeInteger(item.qtd)&&item.qtd>0&&['ADESIVOS','LONAS','LETRA CAIXA'].includes(o.categoria)&&
  (o.categoria==='LETRA CAIXA'?['caixa','luminoso'].includes(f.id):o.categoria==='LONAS'?['lona','banner'].includes(f.id):f.id==='adesivo')&&
  !m.falta&&!m.fora.length&&!o.caminhos?.length&&!ts.length&&!s.tarefas.some(t=>t.osId===o.id&&t.estado!=='cancelada')&&
  s.catalogoCaminhos?.saidas?.length);
 return {item,combina,m,modoResumo,pendentes,deps,feitas,apto};
}
function anteriorBiblioteca208(s,m,a){
 const p=a?.anterior?.passos;
 // Da experiência anterior importa somente a sequência. Não copiar a saída,
 // a equipe, a prancha nem a aprovação de outra ordem.
 if(!Array.isArray(p)||!p.length||p.length>16||a.anterior.paralelo||p.join()===m.passos.join())return null;
 const ops=p.map(k=>by(s.catalogoCaminhos?.operacoes,k));
 if(ops.some((t,j)=>!t.id||!by(s.setores,t.setorId).id||j&&p[j-1]===t.id)||ops.at(-1).preparacao)return null;
 return p;
}
function biblioteca208(s,ctx,o){
 if(ctx.posto||!(ctx.pcp||ctx.gestao))return '';
 const i=o?.itens?.length===1?o.itens[0]:null,f=familiaBiblioteca208(i);
 const ativas=s.tarefas.filter(t=>!['cancelada','concluida'].includes(t.estado)&&!by(s.os,t.osId).encerrada);
 const maquinas=(s.maquinas||[]).filter(m=>m.disponivel&&m.setores?.some(k=>by(s.setores,k).id));
 const suporte=linha('Ordens abertas',s.os.filter(x=>!x.encerrada).length)+linha('Em espera',ativas.filter(t=>t.estado==='espera').length)+
  linha('Em retrabalho',ativas.filter(t=>t.estado==='retrabalho').length)+linha('Máquinas disponíveis',maquinas.length);
 const intro=painel(barra('Biblioteca de roteiros',tag('16 famílias','blue'))+
  '<p>'+h(i?'O.S. '+o.numero+' · '+i.nome+' · '+i.qtd+' un.':'Consulta antes da venda')+'</p>'+
  (f?'<p><b>Sugestão pela descrição</b> · '+h(f.nome)+'</p>':avisoVazio(i?'Sem correspondência segura. Compare as famílias abaixo.':'Selecione uma ordem com um item para comparar o histórico.'))+
  '<div class="fx-nums">'+suporte+'</div><small>Recorte atual do PCP. Antes de oferecer prazo, valide saldo de materiais, fila de máquinas, operador, equipe e agenda de instalação. Disponibilidade cadastrada não garante vaga.</small>');
 const familias=f?[f,...familiasBiblioteca208.filter(x=>x!==f)]:familiasBiblioteca208;
 const cards=familias.map(x=>{
  const {m,combina,item,modoResumo,pendentes,apto}=dadosBiblioteca208(s,ctx,o,x);
  const semelhantes=combina?semelhantesBiblioteca208(s,o,item,x):null;
  let historico='';
  if(semelhantes){
   const a=semelhantes;
   const uso=a.anterior?.passos?.map(k=>by(s.catalogoCaminhos?.operacoes,k).nome||'Etapa a validar').join(' → ');
   historico='<p><b>Histórico liberado pelo PCP</b> · '+a.familia+' da família, '+a.iguais+' com a mesma descrição, categoria e quantidade.</p>'+
    (a.distintas>1?'<p class="fx-note">Há caminhos diferentes para essa descrição. Confira as variações do projeto.</p>':uso?'<small>Sequência registrada · '+h(uso)+'</small>':'')+
    (a.media?'<small>Da primeira entrada até a conferência · '+h(tempo(a.media))+' em média, com esperas. Base de '+a.n+(a.n===1?' ciclo.':' ciclos.')+'</small>':'<small>Sem ciclo completo comparável para prever duração.</small>');
  }
  const postos=m.ops.filter(p=>p.uso).map(p=>{
   const possiveis=maquinas.filter(a=>a.uso===p.uso&&a.setores.includes(p.setorId));
   const fila=ativas.filter(t=>t.setorId===p.setorId&&(t.usoRecurso||by(s.maquinas,t.maquinaId).uso||'impressao')===p.uso);
   return p.nome+' · '+possiveis.length+' máq. disponíveis · '+fila.length+' cartões abertos';
  });
  const falta=m.falta?'Somente planejamento · Modelo incompleto. Confira a próxima operação com o PCP.':m.fora.length?'Somente planejamento · '+m.fora.join(', '):!apto&&!modoResumo?'Somente planejamento · Verifique o item e o escopo do piloto.':'';
  const linhaRota=m.paralelo?.id&&!m.falta?m.paralelo.componentes.map((k,j)=>k+' · '+m.ops[j].nome+' ('+(m.paralelo.depende[j].length?'após '+m.paralelo.depende[j].map(d=>d+1).join(' e '):'início')+')'):[];
  const caminhoTexto=!m.passos.length?'<p>Frentes aguardando catálogo do PCP.</p>':linhaRota.length?'<ol>'+linhaRota.map(p=>'<li>'+h(p)+'</li>').join('')+'</ol>':'<p>'+h(m.ops.map((p,j)=>p.nome||m.passos[j]).join(' → '))+'</p>';
  const pesos=ctx.pcp&&!m.falta?'<details class="fx-list"><summary>Simular esforço '+(modoResumo?'do caminho gravado':'do modelo')+'</summary>'+
   '<p class="fx-muted">Estime minutos por etapa para a quantidade inteira, incluindo a preparação. As estimativas ficam apenas nesta tela.</p>'+
   '<div data-biblio-pesos>'+btn('Estimar etapas','biblio.pesos',x.id,'fx-soft')+'</div><div data-biblio-resultado role="status"></div></details>':'';
  return '<details class="fx-panel" data-biblio-os="'+h(o?.id||'')+'" data-biblio-item="'+h(item?.id||'')+'" '+(combina?'open':'')+'><summary>'+h(x.nome)+'</summary>'+
   '<small>'+(m.paralelo?.id?'Frentes em paralelo':'Caminho de referência')+'</small>'+caminhoTexto+'<p>'+h(x.conferir)+'</p>'+
   (postos.length?'<small>'+h([...new Set(postos)].join(' • '))+'</small>':'')+historico+
   (falta?'<p class="fx-note">'+h(falta)+'</p>':'')+
   (apto?'<div class="fx-row">'+btn('Revisar no roteiro','biblio.usar',x.id,'fx-primary')+
    (anteriorBiblioteca208(s,m,semelhantes)?btn('Revisar sequência anterior','biblio.anterior',x.id):'')+'</div>'+'<p class="fx-muted">Abre uma prévia. A saída e a gravação ficam com o PCP.</p>':'')+pesos+'</details>';
 }).join('');
 return intro+'<div class="fx-grid">'+cards+'</div>';
}
function acaoBiblioteca208(op,id,el){
 const {s,ctx}=ui;
 if(!ctx?.pcp||ctx.posto||ocupado||atraso||!el?.isConnected)return;
 const area=el.closest('[data-biblio-os]'),f=by(familiasBiblioteca208,id),o=by(s.os,osId);
 if(!area||!f.id||area.dataset.biblioOs!==(o.id||''))return aviso('Confira a ordem selecionada.');
 const {apto,m,item,pendentes,deps,feitas}=dadosBiblioteca208(s,ctx,o,f);
 if(area.dataset.biblioItem!==(item?.id||''))return aviso('Atualize o item da ordem.');
 if(op==='biblio.pesos'){
  area.querySelector('[data-biblio-pesos]').innerHTML='<div class="fx-grid">'+pendentes.map((p,j)=>campo((j+1)+' · '+p,input('minuto','','number','data-esforco min="1" max="144000" step="1"'))).join('')+'</div>'+
   '<div class="fx-row">'+btn('Calcular cenário','biblio.calcular',f.id,'fx-soft')+'</div>';
  area.querySelector('[data-esforco]')?.focus();return;
 }
 if(op==='biblio.calcular'){
  const valores=Array.from(area.querySelectorAll('[data-esforco]'),e=>Number(e.value));
  const x=valores.length===pendentes.length&&esforcoBiblioteca208(valores,deps,feitas);
  const saida=area.querySelector('[data-biblio-resultado]');
  saida.textContent=x?'Esforço total de '+tempo(x.total*60000)+' · '+tempo(x.pendente*60000)+' restantes · '+x.progresso+'% pelo esforço das etapas concluídas. Prazo mínimo teórico de '+tempo(x.critico*60000)+' sem filas, espera, saída ou conflitos de recursos.':'Preencha cada etapa com minutos inteiros positivos e confira as dependências.';
  return;
 }
 if(!['biblio.usar','biblio.anterior'].includes(op)||!apto)return aviso('Modelo disponível somente para consulta.');
 const plano=op==='biblio.anterior'?anteriorBiblioteca208(s,m,semelhantesBiblioteca208(s,o,item,f)):m.passos;
 if(!plano)return aviso('Histórico insuficiente ou incompatível. Confira o caminho.');
 if(caminho&&(caminho.passos?.length||caminho.saida)&&!confirm('Substituir o último rascunho pela sugestão deste item?'))return;
 caminho={osId:o.id,itemId:item.id,passos:[...plano],saida:'',...(m.paralelo?.id?{paralelo:m.paralelo.id}:{})};
 abrir('roteiro',o.id);
}


// A visão usa o cadastro autorizado e a projeção teórica do próprio fluxo.
// Nenhuma sugestão de capacidade constitui liberação de um equipamento.
const manutencaoTela208=(()=>{
 const arr=x=>Array.isArray(x)?x:[];
 const pode=c=>!!(c&&!c.posto&&(c.gestao||c.pcp));
 const classes=[{id:'preventiva',nome:'Preventiva'},{id:'corretiva',nome:'Corretiva'},{id:'inspecao',nome:'Inspeção técnica'}];
 const curta=m=>nomeFila(m)||m.nome||'Equipamento sem nome';
 const setor=m=>m.uso?postoMaquina(m):m.setores?.[0];
 const liberada=m=>m.disponivel===true&&arr(m.setores).includes(setor(m))&&!m.manutencao&&!m.emManutencao;
 const vigente=(q,agora)=>!q.ate||q.ate>agora;
 const nota=x=>'<p class="fx-muted">'+h(x)+'</p>';
 const expande=(rotulo,html,aberto=false)=>'<details'+(aberto?' open':'')+'><summary>'+h(rotulo)+'</summary>'+html+'</details>';
 const local=x=>new Date(x-10800000).toISOString().slice(0,16);
 function pessoas(s,m,agora,t){
  const qualificacoes=new Set(arr(s.qualificacoes).filter(q=>q.recurso===m.id&&vigente(q,agora)).map(q=>q.pessoaId));
  return arr(s.pessoas).filter(p=>p.ativo&&qualificacoes.has(p.id)&&!p.desligado&&!p.idBloqueado&&
   arr(s.operadoresQuadro||s.acessos).some(a=>a.pessoaId===p.id&&a.executar&&a.setorId===setor(m)&&vigente(a,agora)&&
    (!a.maquinaId||a.maquinaId===m.id)&&!a.equipeId&&(!a.tarefaId||a.tarefaId===t?.id)));
 }
 function alternativa(s,m,t,agora){
  const mesmoProcesso=n=>{
   if(m.uso!==n.uso||!m.uso||m.id===n.id||!liberada(n)||setor(n)!==t.setorId||t.conferencia)return false;
   // Uma laser de gravação e uma impressora de brindes compartilham o setor.
   // As filas de corte também não identificam por si só o processo de usinagem.
   if(['corte','brindes'].includes(m.uso)&&(!m.processo||m.processo!==n.processo))return false;
   if(m.processo&&n.processo&&n.processo!==m.processo)return false;
   if(t.usoRecurso&&n.uso!==t.usoRecurso)return false;
   if(t.largura&&n.largura&&t.largura>n.largura)return false;
   if(t.material&&arr(n.materiais).length&&!n.materiais.includes(t.material))return false;
   if(t.perfil&&arr(n.perfis).length&&!n.perfis.includes(t.perfil))return false;
   if(arr(s.agenda208).some(a=>!a.cancelada&&a.maquinaId===n.id&&a.inicio<=agora&&agora<a.fim))return false;
   return pessoas(s,n,agora,t).length>0;
  };
  return arr(s.maquinas).filter(mesmoProcesso);
 }
 function impactos(s,c){
  if(!pode(c))return [];
  const abertas=new Set(arr(s.os).filter(o=>!o.cancelada&&!o.encerrada).map(o=>o.id));
  const ativas=arr(s.tarefas).filter(t=>abertas.has(t.osId)&&!['cancelada','concluida'].includes(t.estado));
  const horarios=new Map(arr(s.previsao?.agenda).map(v=>[v.id,v]));
  const porPai=new Map();
  for(const t of ativas)for(const k of arr(t.dependencias)){
   if(!porPai.has(k))porPai.set(k,[]);
   porPai.get(k).push(t);
  }
  return arr(s.maquinas).map(m=>{
   const fila=ativas.filter(t=>(t.maquinaPlanejadaId||t.maquinaId)===m.id).sort((a,b)=>Number(!!b.prioridade)-Number(!!a.prioridade)||(a.filaMaquina||a.tempo?.inicio||Infinity)-(b.filaMaquina||b.tempo?.inicio||Infinity));
   const planos=arr(s.agenda208).filter(p=>p.maquinaId===m.id&&!p.cancelada&&p.fim>c.agora).sort((a,b)=>a.inicio-b.inicio);
   const indisponivel=!liberada(m);
   const afetadas=[],semHora=[];
   // Só projetar o deslocamento de uma etapa cronometrada na agenda contínua.
   // Atrasos de duas etapas nunca são somados como atraso da O.S.
   for(const t of fila){
    const j=horarios.get(t.id);
    if(indisponivel){afetadas.push({t,minutos:null});continue}
    if(!planos.length)continue;
    if(!Number.isFinite(j?.inicio)||!Number.isFinite(j?.fim)||j.fim<=j.inicio){semHora.push(t);continue}
    const duracao=(j.fim-j.inicio)*60000;
    let novo=c.agora+j.inicio*60000;
    for(const p of planos)if(p.inicio<novo+duracao&&p.fim>novo)novo=p.fim;
    const delta=novo-(c.agora+j.inicio*60000);
    if(delta>0)afetadas.push({t,minutos:Math.ceil(delta/60000)});
   }
   const diretas=new Set(afetadas.map(x=>x.t.id)),vistas=new Set(diretas),pilha=afetadas.map(x=>x.t);
   while(pilha.length){
    const t=pilha.pop();
    for(const de of porPai.get(t.id)||[])if(de.osId===t.osId&&!vistas.has(de.id)){
     vistas.add(de.id);pilha.push(de);
    }
   }
   const operadores=pessoas(s,m,c.agora);
   const historico=arr(s.tarefas).filter(t=>t.maquinaId===m.id&&t.estado==='concluida'&&Number.isFinite(t.fim)).sort((a,b)=>b.fim-a.fim);
   return {m,fila,planos,indisponivel,afetadas,semHora,operadores,historico,dependentes:vistas.size-diretas.size};
  }).sort((a,b)=>b.afetadas.length-a.afetadas.length||b.fila.length-a.fila.length);
 }
 function cartao(s,c,d){
  const {m,fila,planos,indisponivel,afetadas,semHora,operadores,historico}=d;
  const titulo=curta(m),aberto=afetadas.length>0;
  const resumo='<div class="fx-row fx-between"><b>'+h(titulo)+'</b>'+tag(indisponivel?'Sem liberação':'Disponível no cadastro',indisponivel?'gray':'mint')+'</div>'+
   '<div class="fx-row">'+tag(fila.length+' etapas atribuídas')+tag(operadores.length+' com habilitação geral')+
   (planos.length?tag(planos.length+' paradas previstas','blue'):'')+(aberto?tag(afetadas.length+' afetadas','red'):'')+'</div>';
  const info='<div class="fx-list">'+(m.nome!==titulo?nota(m.nome):'')+
   nota('Setor · '+localDoCartao(s,setor(m))+' · Largura limite '+(m.largura?m.largura+' mm':'a confirmar'))+
   nota('Materiais · '+(arr(m.materiais).join(', ')||'a confirmar')+' · Perfis · '+(arr(m.perfis).join(', ')||'a confirmar'))+
   nota('Habilitação geral e permissão de execução · '+(operadores.map(p=>p.nome).join(', ')||'sem vínculo vigente para toda a fila'))+'</div>';
  const riscos=aberto?'<p class="fx-note">'+new Set(afetadas.map(a=>a.t.osId)).size+' O.S. com impacto direto · '+d.dependentes+' etapas dependentes a revisar.</p>':'';
  const pressao=new Map(afetadas.map(a=>[a.t.id,a]));
  const filaHtml=fila.map(t=>{
   const o=by(s.os,t.osId),atingida=pressao.get(t.id);
   const op=pessoas(s,m,c.agora,t),alocado=op.find(p=>p.id===t.pessoaId);
   const alternativas=atingida?alternativa(s,m,t,c.agora):[];
   return '<div class="fx-list"><b>O.S. '+h(o.numero)+' · '+h(t.nome)+'</b> '+tag(estados[t.estado]||t.estado)+
    nota('Prazo '+dataCurta(o.prazo)+' · '+(alocado?alocado.nome:'Operador a confirmar')+(t.motivo?' · '+t.motivo:''))+
    (atingida?nota(atingida.minutos==null?'Indisponível no cadastro. Retorno técnico sem previsão.':'Se precisar reiniciar a etapa após a parada, o fim pode deslocar '+atingida.minutos+' min.')+
     (alternativas.length?nota('Alternativas a validar · '+alternativas.map(n=>curta(n)).join(', ')):
      nota('Sem alternativa identificada com operador. Avalie outra janela, habilitação ou cotação externa.')):'')+'</div>';
  }).join('');
  const anteriores=historico.slice(0,8).map(t=>'<div class="fx-list">'+h(data(t.fim))+' · O.S. '+h(by(s.os,t.osId).numero)+' · '+h(t.nome)+' · '+h(t.qtd)+' un.</div>').join('');
  const doPlano=c.pcp?btn('Planejar parada','recurso208.nova',m.id,'fx-soft'):'';
  return painel(resumo+riscos+expande('Fila, habilitações e histórico',info+filaHtml+
   (semHora.length?nota(semHora.length+' etapas sem horário na projeção. Verifique o impacto à parte.'):'')+
   expande('Últimas conclusões · '+historico.length+' registradas',anteriores||avisoVazio('Nenhuma conclusão vinculada a esta máquina.')),aberto)+
   '<div class="fx-row">'+doPlano+btn('Ver fila','abrir-maquina',m.id,'fx-link')+'</div>');
 }
 function tela(s,c){
  if(!pode(c)||!s)return '';
  const dd=impactos(s,c),ag=arr(s.agenda208).slice().sort((a,b)=>b.inicio-a.inicio);
  const qtd=dd.flatMap(d=>d.afetadas);
  const cab=painel(barra('Equipamentos e manutenção',tag('Planejamento','blue'))+
   '<div class="fx-nums">'+linha('Máquinas no cadastro',dd.length)+linha('Sem liberação',dd.filter(d=>d.indisponivel).length)+
    linha('O.S. com impacto direto',new Set(qtd.map(a=>a.t.osId)).size)+linha('Janelas futuras ou em curso',ag.filter(a=>!a.cancelada&&a.fim>c.agora).length)+'</div>'+
    nota('Visão de toda a oficina. As janelas simulam uma parada em Brasília sem alterar o Patrimônio, liberar máquinas ou mover cartões.')+
    nota('Estimativa por etapa na fila contínua, sem somar atrasos simultâneos. Valide o processo, o material, as medidas, o perfil do arquivo, a amostra e a escala antes de redistribuir.'));
  const agenda=ag.map(p=>'<div class="fx-list"><div class="fx-row fx-between"><b>'+h(p.nome)+' · '+h(by(classes,p.classe).nome)+'</b>'+
   tag(p.cancelada?'Plano cancelado':p.fim<=c.agora?'Janela encerrada':p.inicio<=c.agora?'Na janela prevista':'Planejada',p.cancelada||p.fim<=c.agora?'gray':'gold')+'</div>'+
   nota(data(p.inicio)+' a '+data(p.fim)+' · '+tempo(p.fim-p.inicio)+' · '+p.motivo)+
   nota('Ao planejar · '+p.etapas+' etapas atribuídas em '+p.ordens+' O.S. · '+data(p.criada.em))+
   (c.pcp&&!p.cancelada&&p.fim>c.agora?btn('Cancelar plano','recurso208.cancelar',p.id,'fx-link'):'')+'</div>').join('');
  return vistas211.frota(s,c)+cab+(ag.length?painel(expande('Agenda e histórico de planejamento · '+ag.length,agenda,true)):'')+
   (dd.length?'<div class="fx-grid">'+dd.map(d=>cartao(s,c,d)).join('')+'</div>':avisoVazio('Nenhuma máquina no cadastro disponível para consulta.'));
 }
 async function agir(op,id,el){
  const {s,ctx}=ui;
  if(!pode(ctx)||!ctx.pcp||!s||ocupado)return;
  if(op==='recurso208.cancelar'){
   const plano=by(s.agenda208,id);
   if(!plano.id||!confirm('Cancelar apenas esta janela simulada?'))return;
   return executar({tipo:op,id,maquinaId:plano.maquinaId});
  }
  const m=by(s.maquinas,id);
  if(!m.id)return;
  if(op==='recurso208.nova'){
   const base=Math.ceil(ctx.agora/3600000)*3600000;
   return modal('<div data-janela208="'+h(m.id)+'" data-revisao="'+s.versao+'"><h2>'+h(curta(m))+'</h2>'+
    nota('Planejar uma janela em Brasília. A situação real permanece sob avaliação técnica.')+
    campo('Intervenção',sel('classe',classes,'preventiva'))+
    campo('Início previsto',input('inicio',local(base),'datetime-local','required'))+
    campo('Fim previsto',input('fim',local(base+3600000),'datetime-local','required'))+
    campo('Motivo',input('motivo','','text','required maxlength="180"'))+
    bSalvar(m.id)+'</div>');
  }
  if(op!=='recurso208.planejar')return;
  const box=el?.closest('[data-janela208]');
  if(!box||box.dataset.janela208!==id||+box.dataset.revisao!==s.versao)return aviso('Atualize a agenda.');
  const valor=k=>box.querySelector('[name="'+k+'"]').value;
  const instante=k=>Date.parse(valor(k)+':00-03:00');
  await executar({tipo:op,maquinaId:id,classe:valor('classe'),inicio:instante('inicio'),fim:instante('fim'),motivo:valor('motivo')});
  fechar();
 }
 function bSalvar(id){return btn('Guardar simulação','recurso208.planejar',id,'fx-primary')}
 return {tela,agir,impactos,alternativa,pessoas};
})();
function painelRecursos208(s,ctx,o){return manutencaoTela208.tela(s,ctx)}
async function acaoRecursos208(op,id,el){return manutencaoTela208.agir(op,id,el)}

// A mesma seleção da Central rege os totais, as listas de detalhe e os dois gráficos de etapas.
function leitura211(s,c,d=central208.dados(s,c)){
 if(!d)return null;
 const {grupos:g,hoje}=d;
 const fim=Date.parse(hoje),dias=new Map();
 if(Number.isFinite(fim)){
  for(let i=6;i>=0;i--)dias.set(new Date(fim-i*86400000).toISOString().slice(0,10),0);
  const validas=new Set(s.os.filter(o=>!o.cancelada).map(o=>o.id));
  for(const t of s.tarefas){
   if(t.estado!=='concluida'||!validas.has(t.osId)||!Number.isFinite(t.fim)||Math.abs(t.fim-10800000)>8640000000000000)continue;
   const dia=new Date(t.fim-10800000).toISOString().slice(0,10);
   if(dias.has(dia))dias.set(dia,dias.get(dia)+1);
  }
 }
 const setores=new Map();
 for(const t of d.agora){
  const id=alvo210(t);
  if(!setores.has(id))setores.set(id,{id,nome:by(s.oficina210,id).nome||by(s.setores,id).nome||'Setor a identificar',n:0,bloq:0});
  const set=setores.get(id);
  set.n++;if(d.retidos.has(t.id))set.bloq++;
 }
 const carga=[...setores.values()].sort((a,b)=>b.n-a.n||b.bloq-a.bloq||a.nome.localeCompare(b.nome,'pt-BR'));
 const partes=[['Liberadas',g.fila.length,'#167c72','fila'],['Bloqueadas',g.retidas.length,'#bc431f','retidas'],['Acompanhamento',g.saidas.length,'#5263c9','saidas']];
 const demais=d.agora.length-partes.reduce((n,x)=>n+x[1],0);
 if(demais>0)partes.push(['Demais estados',demais,'#718299','']);
 return {hoje,g,dias,carga,partes,ativas:d.agora.length,futuras:d.ativas.length-d.agora.length};
}
function barrasSetores211(carga,limite=6){
 return carga.slice(0,limite).map(({id,nome,n,bloq})=>{
  const vinculo=mostraMapa()&&by(mapaAtual(),id).id;
  const info='<span>'+h(nome)+'</span><b>'+n+'</b><span class="ind211-bar"><i style="width:'+100*(n-bloq)/carga[0].n+'%"></i><i style="width:'+100*bloq/carga[0].n+'%"></i></span><small>'+bloq+' bloq.</small>';
  return vinculo?'<button type="button" data-fx="mapa-setor" data-key="'+h(id)+'">'+info+'</button>':'<div>'+info+'</div>';
 }).join('');
}
function filasPlanejamento211(s,c,d){
 const {carga,ativas}=leitura211(s,c,d);
 const topo=barra('Fila por setor',btn('Ver indicadores','nav','metricas','fx-link'));
 return '<section class="fx-panel pc211-carga">'+topo+
  '<div class="ind211-load">'+(barrasSetores211(carga,5)||avisoVazio('Nenhuma etapa na fila.'))+'</div>'+
  '<small>'+(carga.length>5?'5 maiores de '+carga.length+' filas · ':'')+ativas+' etapas atuais no quadro. Bloqueios em laranja.</small></section>';
}
function painel211(s,c){
 const r=leitura211(s,c);
 if(!r)return '';
 const {hoje,g,dias,carga,partes,ativas,futuras}=r;
 const ddmm=iso=>iso.slice(8,10)+'/'+iso.slice(5,7);
 const marca=(label,n,sub,chave,tom)=>'<button type="button" class="ind211-num" style="--ind211:'+tom+'" data-fx="central.lista" data-key="'+chave+'">'+
  '<span>'+label+'</span><strong>'+n+'</strong><small>'+h(sub)+'</small></button>';
 const kpis=marca('O.S. no quadro',g.abertas.length,g.semPrazo.length+' sem prazo válido','abertas','#4456be')+
   marca('Atrasadas no quadro',g.atrasadas.length,'Prazo já vencido','atrasadas','#b43039')+
   marca('O.S. em risco',g.risco.length,'Exclui as atrasadas','risco','#a95714')+
   marca('Etapas bloqueadas',g.retidas.length,g.retrabalho.length+' em retrabalho','retidas','#a43b6d')+
   marca('Concluídas hoje',g.finalizadas.length,'Etapas registradas','finalizadas','#127665');
 let volta=0;
 const arcos=partes.filter(p=>p[1]>0).map(([,n,cor])=>{
  const pct=n/ativas*100;
  const arco='<circle cx="60" cy="60" r="48" pathLength="100" stroke="'+cor+'" stroke-dasharray="'+pct+' 100" stroke-dashoffset="'+(-volta)+'"/>';
  volta+=pct;return arco;
 });
 const roda='<div class="ind211-wheel"><svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="13"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" stroke="#e7edf3"/>'+arcos.join('')+'</g></svg><div><strong>'+ativas+'</strong><small>etapas</small></div></div>';
 const fatias=partes.map(([label,n,cor,chave])=>{
  const valor='<span style="--ind211:'+cor+'">'+label+'</span><b>'+n+'</b>';
  return chave?'<button type="button" data-fx="central.lista" data-key="'+chave+'">'+valor+'</button>':'<div>'+valor+'</div>';
 }).join('');
 const max=Math.max(1,...dias.values());
 const barras=[...dias].map(([dia,n],i)=>{
  const x=24+i*52,alt=95*n/max;
  return '<g><title>'+ddmm(dia)+' · '+n+' etapas</title><rect x="'+(x-13)+'" y="'+(120-alt)+'" width="26" height="'+alt+'" rx="5" fill="'+(i===6?'#138472':'#5360be')+'"/><text x="'+x+'" y="'+(111-alt)+'" font-weight="700">'+n+'</text><text x="'+x+'" y="141">'+ddmm(dia)+'</text></g>';
 }).join('');
 const total=[...dias.values()].reduce((a,b)=>a+b,0);
 const grafico=!dias.size?avisoVazio('Data do servidor indisponível.'):'<svg role="img" aria-label="Etapas concluídas por dia. '+[...dias].map(([dia,n])=>ddmm(dia)+' · '+n).join(', ')+'" viewBox="0 0 360 150" font-size="13" text-anchor="middle" fill="#354762"><path d="M4 25H356 M4 73H356 M4 120H356" stroke="#dfe6ee" stroke-dasharray="4 3"/>'+barras+'</svg>';
 const filas=barrasSetores211(carga);
 const titulo=marca211('Indicadores de produção','Somente o quadro do PCP · '+(hoje?ddmm(hoje)+'/'+hoje.slice(0,4)+' · Brasília':'Data indisponível'),(mostraMapa()?btn('Organograma','nav','setores','fx-soft'):'')+btn('Modo TV','central.tv'));
 return '<div class="ind211">'+titulo+'<div class="ind211-kpis">'+kpis+'</div>'+
  '<div class="ind211-charts"><section><h3>Etapas atuais</h3><div class="ind211-dist">'+roda+'<div class="ind211-links">'+fatias+'</div></div><small>'+futuras+' etapas futuras fora do gráfico.</small></section>'+
  '<section><h3>Conclusões em 7 dias</h3><div class="ind211-trend">'+grafico+'</div><small>'+(dias.size?total+' etapas registradas · hoje em andamento. Zero indica ausência de registro.':'')+'</small></section>'+
  '<section><h3>Etapas por setor</h3><div class="ind211-load">'+(filas||avisoVazio('Sem etapas atuais.'))+'</div><small>'+ (carga.length>6?'6 maiores filas de '+carga.length+' · ':'')+'Segmento laranja indica bloqueio.</small></section></div>'+
  '<details class="ind211-nota"><summary>Como ler os indicadores</summary><p>Uma O.S. pode ter várias etapas em paralelo. As filas contam etapas atuais, inclusive as acompanhadas fora do piloto. As bloqueadas incluem espera por impedimento e retrabalho. O risco considera bloqueio próximo ao prazo ou espera acima do limite do setor. As conclusões contam etapas finalizadas no PCP, inclusive de O.S. já encerradas, pela data de Brasília. Cancelamentos ficam de fora.</p></details></div>';
}
// Produção observada. A duração padrão do roteiro não fornece evidência
// de desempenho da máquina e uma fila vazia não autoriza sua operação.
function leituraRitmo219(s,ctx){
 if(!s||!ctx||ctx.posto||ctx.design||!(ctx.gestao||ctx.pcp)||!Number.isSafeInteger(ctx.agora)||ctx.agora<=0||ctx.agora>8640000000000000)return null;
 const dia=86400000,agora=ctx.agora;
 const inicio=Math.floor((agora-10800000)/dia)*dia+10800000-6*dia;
 const valido=n=>Number.isSafeInteger(n)&&n>0&&n<=agora;
 const ordens=new Map((s.os||[]).filter(o=>o.id&&!o.cancelada).map(o=>[o.id,o]));
 const ultimos=new Map(),pendentes=new Set(),processos=new Map(),ciclos=new Map(),vistos=new Set();
 const registrar=(id,em)=>{if(valido(em))ultimos.set(id,Math.max(em,ultimos.get(id)||0))};
 for(const o of ordens.values()){registrar(o.id,o.criada);registrar(o.id,o.liberadaEm)}
 for(const x of s.historico||[])if(x.osId&&x.acao!=='quadro.ordenar')registrar(x.osId,x.em);
 const maquinas=new Map((filas209(s)||[]).map(m=>[m.id,{m,ativas:[],previstas:0,feitas:0,tempos:[]}]));
 const chave=(o,t)=>{
  const item=by(o.itens,t.itemId);
  if(!item.nome||!t.nome||!t.maquinaId||t.maquinaPlanejadaId||!Number.isFinite(t.qtd)||t.qtd<=0||t.conferencia||t.revisar||t.retrabalho||t.pendente||t.movimentos?.length||t.passagens?.some(p=>p.ocorrencia)||t.reinspecao)return '';
  return JSON.stringify([t.maquinaId,t.setorId,t.operacao209,t.nome,t.qtd,item.nome,item.contexto?.modelo,item.contexto?.medidas,t.material]);
 };
 for(const t of s.tarefas||[]){
  const o=ordens.get(t.osId);
  if(!o||!t.id||vistos.has(t.id)||t.estado==='cancelada')continue;
  vistos.add(t.id);
  for(const em of [t.filaMaquina,t.fim,t.tempo?.inicio,t.reinspecao?.em,t.corrigido?.em])registrar(o.id,em);
  for(const p of t.passagens||[]){
   for(const em of [p.entrada,p.inicio,p.saida])registrar(o.id,em);
   for(const b of p.bloqueios||[]){registrar(o.id,b.de);registrar(o.id,b.ate)}
  }
  for(const mov of t.movimentos||[])registrar(o.id,mov.em);
  const reg=maquinas.get(maquinaFila(t));
  if(t.estado!=='concluida'||t.revisar){
   if(!o.encerrada){
    pendentes.add(o.id);
    if(reg){if(t.estado==='prevista')reg.previstas++;else reg.ativas.push(t)}
   }
   continue;
  }
  if(!valido(t.fim)||t.saida||t.conferencia)continue;
  const semana=t.fim>=inicio;
  if(semana){
   const k=JSON.stringify([alvo210(t),t.operacao209||t.nome]);
   if(!processos.has(k))processos.set(k,{id:alvo210(t),nome:t.nome||'Processo a identificar',total:0,ordens:new Set(),tempos:[]});
   const op=processos.get(k);op.total++;op.ordens.add(o.id);
   if(valido(t.tempo?.inicio)&&t.tempo.inicio<=t.fim)op.tempos.push(t.fim-t.tempo.inicio);
  }
  if(!reg||!t.maquinaId||t.maquinaPlanejadaId)continue;
  if(semana)reg.feitas++;
  if(!valido(t.filaMaquina)||!valido(t.tempo?.inicio))continue;
  const duracao=t.fim-Math.max(t.filaMaquina,t.tempo.inicio);
  if(duracao<=0)continue;
  if(semana)reg.tempos.push(duracao);
  const k=chave(o,t);
  if(!k||o.bloqueada||t.fim<agora-90*dia)continue;
  if(!ciclos.has(k))ciclos.set(k,new Map());
  ciclos.get(k).set(o.id,duracao);
 }
 const filas=[...maquinas.values()];
 for(const f of filas){
  const {m}=f;
  f.excede=f.feitas>0&&f.ativas.length>f.feitas;
  f.livre=!f.ativas.length&&!f.previstas&&m.disponivel===true&&!m.indisponivel&&!m.prevista&&!m.confirmar&&!m.manutencao&&!m.emManutencao&&
   m.setores?.includes(postoMaquina(m))&&manutencaoTela208.pessoas(s,m,agora).length>0&&
   !(s.agenda208||[]).some(a=>!a.cancelada&&a.maquinaId===m.id&&a.inicio<=agora&&a.fim>agora);
  if(f.ativas.length!==1||!m.disponivel||m.indisponivel||m.confirmar||m.prevista||m.manutencao||m.emManutencao)continue;
  const t=f.ativas[0],o=ordens.get(t.osId);
  if(t.estado!=='fila'||o.bloqueada||!o.liberada||!valido(t.filaMaquina)||!valido(t.tempo?.inicio)||t.motivo)continue;
  const hist=ciclos.get(chave(o,t));
  if(!hist)continue;
  const base=[...hist].filter(([id])=>id!==o.id).map(([,v])=>v).sort((a,b)=>a-b);
  if(base.length<3)continue;
  const i=Math.floor(base.length/2),mediana=base.length%2?base[i]:(base[i-1]+base[i])/2;
  f.referencia={n:base.length,fim:Math.max(t.filaMaquina,t.tempo.inicio)+mediana};
 }
 const paradas=[...pendentes].filter(id=>ultimos.has(id)&&agora-ultimos.get(id)>=dia)
  .map(id=>({o:ordens.get(id),tempo:agora-ultimos.get(id)})).sort((a,b)=>b.tempo-a.tempo);
 return {filas:filas.sort((a,b)=>b.ativas.length-a.ativas.length||b.feitas-a.feitas),
  paradas,processos:[...processos.values()].sort((a,b)=>b.total-a.total),inicio,agora};
}
function painelRitmo219(s,ctx){
 const d=leituraRitmo219(s,ctx);
 if(!d)return '';
 const {filas,processos,paradas}=d;
 const media=xs=>xs.length?'Média '+tempo(xs.reduce((n,v)=>n+v,0)/xs.length)+' · '+xs.length+' amostras':'Sem duração válida';
 const detalhe=(titulo,nota,html)=>'<details><summary>'+h(titulo)+'</summary><p>'+h(nota)+'</p>'+html+'</details>';
 const total=processos.reduce((n,r)=>n+r.total,0);
 const livres=filas.filter(f=>f.livre),acima=filas.filter(f=>f.excede);
 const nomes=new Map([...(s.setores||[]),...(s.oficina210||[])].map(k=>[k.id,k.nome]));
 const maq=f=>'<article><div>'+btn(nomeFila(f.m)||f.m.nome||'Ver máquina','abrir-maquina',f.m.id,'fx-soft')+
  (f.livre?tag('Sem fila · avaliar','mint'):f.excede?tag('Rever carga','gold'):'')+'</div>'+
  '<b>'+f.ativas.length+' na fila · '+f.previstas+' futuras · '+f.feitas+' concluídas</b><small>'+h(media(f.tempos))+'</small>'+
  (f.referencia?'<small>'+(f.referencia.fim<=d.agora?'Mediana superada':'Referência de término '+h(data(f.referencia.fim)))+' · '+f.referencia.n+' O.S.</small>':'')+'</article>';
 const grade=itens=>itens.length?'<div class="ritmo219-lista">'+itens.join('')+'</div>':avisoVazio('Sem registros neste recorte.');
 return '<section class="fx-panel ritmo219">'+barra('Ritmo e capacidade',tag('Últimos 7 dias · Brasília','blue'))+
  '<p>Conclusões desde '+h(data(d.inicio))+' até '+h(data(d.agora))+'. As filas e os alertas mostram a posição atual.</p>'+
  detalhe('Máquinas · '+livres.length+' sem fila para avaliar · '+acima.length+' com carga acima do volume semanal',
   'Compare a fila atual com as execuções concluídas na máquina em 7 dias. Sem produção registrada, a comparação fica em aberto. Uma máquina sem fila exige disponibilidade, vínculo e operador habilitado. Confira o turno e o material antes de distribuir.',
   grade(filas.map(maq))+'<p>A média vai da entrada na última fila ou passagem até a conclusão, incluindo espera. A referência só aparece com uma etapa liberada sem concorrentes e pelo menos três O.S. semelhantes em 90 dias. Usa a mediana observada e não garante prazo.</p>')+
  detalhe('Processos · '+total+' execuções concluídas','Cada execução conta uma vez. A média considera a última passagem, incluindo espera. Saídas, cancelamentos, revisões e conferências ficam de fora.',
   grade(processos.map(p=>'<article><b>'+h(p.nome)+'</b><span>'+h(nomes.get(p.id)||'Setor a confirmar')+' · '+p.total+' etapas · '+p.ordens.size+' O.S.</span><small>'+h(media(p.tempos))+'</small></article>')))+
  detalhe('Sem movimento há 24h ou mais · '+paradas.length+' O.S.','Consulte as etapas e o último registro antes de acionar o setor. Considera O.S. abertas com pendência e data conhecida no PCP.',
   grade(paradas.map(p=>'<article>'+btn('O.S. '+p.o.numero,'trilhaOS215',p.o.id,'fx-soft')+'<b>'+h(tempo(p.tempo))+' sem registro</b></article>')))+
  '</section>';
}

function metricas(){
 const {s,ctx}=ui;
 if(!ctx||ctx.posto||!(ctx.pcp||ctx.gestao))return '';
 const abertas=s.os.filter(o=>!o.encerrada&&!o.cancelada),ids=new Set(abertas.map(o=>o.id));
 const ts=s.tarefas.filter(t=>ids.has(t.osId)&&!['cancelada','concluida'].includes(t.estado));
 const topo=permitePlano208(s,ctx)?painel211(s,ctx):'';
 const pc=(titulo,tarefas)=>'<details class="fx-panel"><summary>'+h(titulo)+' · '+tarefas.length+'</summary><div class="fx-grid">'+tarefas.map(t=>cartao(t)).join('')+'</div></details>';
 const ord=ts.filter(t=>t.tempo?.inicio!=null).sort((a,b)=>b.tempo.setor-a.tempo.setor);
 const agrupadas=setoresDoQuadro(s).map(k=>({...k,tt:ord.filter(t=>t.setorId===k.id)})).filter(k=>k.tt.length).sort((a,b)=>b.tt.length-a.tt.length);
 return topo+(topo?painelRitmo219(s,ctx):'')+trilha215.indicadores(s,ctx)+(topo?'<details class="fx-panel"><summary>Detalhes das filas, tempos e limites de espera</summary>':'')+painel(barra('Carteira do PCP',s.piloto?'':btn('Modo TV','tv'))+
 '<div class="fx-nums">'+linha('O.S. abertas',abertas.length)+linha('Setores em atividade',agrupadas.length)+linha('Cartões nos setores',ord.length)+linha('Etapas futuras',ts.length-ord.length)+'</div>'+
 '<p>Base atual por O.S. única e cartão ativo. Tempo corrido desde a entrada efetiva. As etapas simultâneas não se somam ao prazo.</p>'+
 '<p class="fx-muted">Previsão teórica em fila contínua, com os recursos atribuídos e as durações previstas. '+(s.previsao?'Última operação alocada em '+tempo(s.previsao.fim*60000)+' · '+s.previsao.pendentes.length+' sem encaixe.':'Previsão indisponível.')+' A confirmar conforme turnos, condições e liberações.</p>')+
 pc('Mais antigas',ord)+pc('Prazo de O.S. vencido ou em risco',ts.filter(t=>t.prazo&&t.prazo<=dia()||t.tempo?.espera>(s.limites?.[t.setorId]||Infinity)*3600000))+
 pc('Em espera',ord.filter(t=>t.estado==='espera'))+pc('Retrabalho',ord.filter(t=>t.estado==='retrabalho'))+pc('Conferências em aberto',ts.filter(t=>t.conferencia))+(s.piloto?'':pc('Material pendente',ts.filter(t=>s.materiais.some(m=>m.tarefaId===t.id&&m.falta))))+
 pc('Reaproveitamento a decidir',s.tarefas.filter(t=>t.revisar))+(s.piloto?'':pc('Instalações por executar',ts.filter(t=>t.grupo==='Instalação')))+
 painel(barra('Máquinas disponíveis')+'<div class="fx-row">'+s.maquinas.filter(m=>m.disponivel&&m.setores.length).map(m=>btn(m.nome+' · '+ord.filter(t=>t.maquinaId===m.id).length+' em fila','setor',m.setores[0],'fx-mint')).join('')+'</div>')+
 painel(barra('Tempo por impedimento')+temposMotivos(s,ctx))+
 painel(barra('Permanência por setor')+'<p>Passagens de cartões ativos e finalizados. A média e a mediana usam uma observação por passagem.</p>'+
 setoresDoQuadro(s).map(k=>{const vals=s.tarefas.flatMap(t=>(t.passagens||[]).filter(a=>(a.setorId||t.setorId)===k.id).map(a=>(a.saida||ctx.agora)-a.entrada)).sort((a,b)=>a-b);const n=vals.length;if(!n)return '';return '<div class="fx-list fx-row fx-between">'+btn(k.nome,'setor',k.id)+'<span>'+n+' passagens · Média '+tempo(vals.reduce((a,b)=>a+b,0)/n)+' · Mediana '+tempo((vals[(n-1)>>1]+vals[n>>1])/2)+'</span></div>'}).join('')+
 (ctx.pcp?forms('limite',campo('Setor',sel('setorId',s.setores))+campo('Alertar após quantas horas de espera?',input('horas',24,'number','min=1 required'))+sub('Definir alerta')):''))+(topo?'</details>':'');
}
function temposMotivos(s,ctx){
 const grupos=new Map();
 for(const t of s.tarefas)for(const p of t.passagens||[])for(const b of p.bloqueios||[]){
  if(!grupos.has(b.motivo))grupos.set(b.motivo,[]);
  grupos.get(b.motivo).push({t,ms:(b.ate??p.saida??ctx.agora)-b.de});
 }
 return [...grupos].map(([motivo,lista])=>{
  const xs=lista.map(a=>a.ms).sort((a,b)=>a-b),n=xs.length;
  return '<details class="fx-list"><summary>'+h(motivo)+' · '+n+' registros</summary><p>Média '+tempo(xs.reduce((a,b)=>a+b,0)/n)+' · Mediana '+tempo((xs[(n-1)>>1]+xs[n>>1])/2)+'</p><div class="fx-row">'+lista.map(({t,ms})=>btn(t.nome+' · '+tempo(ms),'tarefa',t.id)).join('')+'</div></details>';
 }).join('')||avisoVazio('Nenhum impedimento registrado.');
}
function historico(){
 const {ctx,s}=ui;
 const amplo=ctx&&!ctx.posto&&!ctx.design&&(ctx.gestao||ctx.pcp);
 return painel(barra('Histórico do piloto')+s.historico.slice().reverse().map(a=>a.acao==='os.destravar221'?
  (amplo?'<div class="fx-list"><b>Desbloqueio para planejamento · '+h(a.alvo)+'</b><small>'+autoria221(a)+' · '+h(data(a.em))+' · Revisão '+h(a.versao)+'</small><p>'+h(a.justificativa)+'</p></div>':''):
  '<div class="fx-list"><b>'+h(a.acao==='mover'?'Movido de '+localDoCartao(ui.s,a.origem)+' para '+localDoCartao(ui.s,a.destino):a.acao==='distribuir'?'Fila de '+a.de+' para '+a.para:a.acao==='os.caminho'?'Caminho definido':a.acao==='finalizar'?'Conclusão do posto':({'os.abrir':'Início do planejamento','os.liberar':'Liberação do roteiro','acesso.design215':'Acesso do Design','reconferir':'Reconferência','retrabalho':'Retrabalho','jpg.enviar':'Envio de JPG','jpg.revisar':'Revisão de JPG','jpg.destinos':'Destinos do JPG','jpg.aprovar':'Aprovação do JPG'})[a.acao]||a.acao)+' · '+h(a.alvo)+'</b><small>'+h(a.autor)+' · '+data(a.em)+' · Revisão '+h(a.versao)+'</small></div>').join(''));
}
function catalogoPiloto(s){
 return '<p class="fx-muted">Impressão, recorte, Corte e Brindes · Confira cada equipamento antes de liberar a fila. A habilitação do operador é individual.</p>'+
 s.maquinas.map(m=>'<div class="fx-list fx-row"><b>'+h(identificarMaquina(m))+'</b>'+tag(m.uso==='corte'?'Corte':m.uso==='brindes'?'Brindes':m.uso==='recorte'?'Recorte':'Impressora')+
  (m.setores.includes(postoMaquina(m))?'Vinculada · '+(m.disponivel?'Disponível':'Sem liberação'):'Sem vínculo')+'</div>').join('');
}
let abaAjuste='pessoas';
// Administração separada do quadro. O rascunho reúne várias fichas e só afeta
// a leitura da equipe depois da confirmação do servidor.
let cfg209=null;
function podeCfg(){return !!(ui.ctx?.gestao&&!ui.ctx?.posto&&ui.s?.central209)}
let mapaEquipe209=null;
function mapaAtual(){return ui.s?.oficina210||ui.s?.mapa209||mapaEquipe209||mapaEmpresa}

// O mesmo componente consulta as fichas aprovadas e edita as alterações esparsas da gestão.
const fontes209={ativo:'Produtos ativos',acervo:'Acervo',guia:'Catálogo 2026',estudo:'Em estudo'};
const ordem209=['Placa de ACM','Placa de acrílico','Acrílicos','Fachadas e revestimentos','Letra caixa','Adesivo leitoso','Lona front','Brindes personalizados','Porta de ACM'];
const ref209=f=>[f.p,f.id.startsWith('cfg-prod-')?'Local':f.id].filter(Boolean).join(' / ');
const resumo209=f=>[f.produto,f.modelo].filter(Boolean).join(' · ');
const fonte209=f=>fontes209[f.fonte]||'Referência';
function listaProdutos209(a){
 const map=new Map((ui.s.produtos209||[]).map(f=>[f.id,f]));
 if(a){
  for(const f of ui.s.central209.originais209||[])map.set(f.id,f);
  for(const f of a.cat.fichas||[])map.set(f.id,f);
 }
 return [...map.values()].filter(f=>a||f.ativo);
}
function fichaTecnica209(f,mini=false){
 const linhas=f.roteiro.map((t,i)=>'<li><span>'+h(i+1)+'</span>'+h(t)+'</li>').join('');
 const cab=mini?'':barra(f.grupo,tag(ref209(f),'blue'))+'<strong>'+h(resumo209(f))+'</strong>'+
  '<p class="fx-muted">'+h([f.processo,f.opcao,f.tipo,f.pagina?'Pág. '+f.pagina:''].filter(Boolean).join(' · '))+'</p>';
 const ds=f.fonte==='guia';
 return '<section class="cp209-sheet">'+cab+'<ol>'+linhas+'</ol><div class="cp209-check">'+
  [[ds?'Opções':'Antes de liberar',f.antes],[ds?'Validação':'Conferência de saída',f.fim]].map(([k,v])=>'<div><b>'+k+'</b>'+h(v)+'</div>').join('')+'</div>'+
  (f.revisar?'<p class="cp209-warn"><b>'+(f.fonte==='ativo'?'Decisão do PCP':'Referência')+'</b> · '+h(f.revisar)+'</p>':'')+'</section>';
}
function catalogoVisual209(el,a=null){
 const itens=listaProdutos209(a),r=a||(ui.buscaProdutos??={});
 const modelos=itens.filter(f=>f.fonte==='ativo'&&f.ativo);
 const tipos=Object.entries(fontes209);
 const cab='<div class="cp209-header"><div><small>IMPRESILK &nbsp; / &nbsp; PCP</small><h2>Catálogo de produtos</h2>'+
 '<p>'+modelos.length+' modelos ativos · '+new Set(modelos.map(f=>f.grupo)).size+' grupos ativos</p></div>'+
 (a?bc209('+ Novo produto','cp-novo','','fx-primary'):'')+'</div>';
 el.innerHTML='<div class="cp209">'+cab+'<div class="fx-row cp209-tabs">'+tipos.map(([k,l])=>'<button type="button" class="fx-btn" data-canal="'+k+'">'+l+' · '+itens.filter(f=>f.fonte===k).length+'</button>').join('')+'</div>'+
 '<div class="fx-row cp209-fast">'+ordem209.map((g,i)=>!itens.some(f=>f.grupo===g)?'':'<button class="fx-btn fx-soft" data-atalho="'+h(g)+'">'+h(['Placa de ACM','Placa de acrílico','Acrílicos','Fachadas','Letras','Adesivos','Lonas','Brindes','Portas'][i])+'</button>').join('')+'</div>'+
 '<div class="cp209-split"><aside><input type="search" value="'+h(r.termo)+'" aria-label="Buscar produto, etapa ou código" placeholder="Produto, etapa ou código"><div class="cp209-list"></div></aside><div class="cp209-view"></div></div></div>';
 const q=el.querySelector('input[type=search]'),nav=el.querySelector('.cp209-list'),v=el.querySelector('.cp209-view');
 const norm=x=>normalizar(x).replace(/\b(de|do|da|em|com)\b/g,' ').replace(/\bacrilic[oa]s?\b/g,'acrilico').replace(/\s+/g,' ').trim();
 function pintar(){
  r.canal=r.canal||'ativo';
  el.querySelectorAll('[data-canal]').forEach(b=>b.setAttribute('aria-pressed',String(r.canal===b.dataset.canal)));
  const busca=norm(q.value);r.termo=q.value;
  const grupos=new Map();
  for(const f of itens){
   if(r.canal!==f.fonte)continue;
   const dados=norm([f.grupo,f.familia,f.produto,f.modelo,f.processo,f.opcao,f.antes,...f.roteiro].join(' '));
   if(busca&&!busca.split(' ').every(t=>/^[pmaeg]\d+$/.test(t)?[f.p,f.id,f.id.replace(/^E-/,'')].some(x=>norm(x)===t):dados.includes(t)))continue;
   if(!grupos.has(f.grupo))grupos.set(f.grupo,[]);grupos.get(f.grupo).push(f);
  }
  const peso=g=>norm(g)===busca?-1:ordem209.includes(g)?ordem209.indexOf(g):50;
  const nomes=[...grupos.keys()].sort((x,y)=>peso(x)-peso(y)||x.localeCompare(y,'pt-BR'));
  if(!grupos.has(r.grupoAtual))r.grupoAtual=nomes[0];
  nav.innerHTML=nomes.map(g=>'<button type="button" data-escolher="'+h(g)+'" aria-pressed="'+(r.grupoAtual===g)+'">'+h(g)+'<span>'+grupos.get(g).length+'</span></button>').join('');
  if(!nomes.length){v.innerHTML=avisoVazio('Nenhuma ficha nesta aba. Limpe a busca ou escolha outra seção.');return}
  const atuais=grupos.get(r.grupoAtual);
  const f=atuais.find(x=>x.id===r.prodId)||atuais[0];r.prodId=f.id;
  const ops=atuais.map(o=>'<option value="'+h(o.id)+'" '+(o.id===f.id?'selected':'')+'>'+h((o.ativo?'':'Inativo · ')+resumo209(o)+' · '+ref209(o))+'</option>').join('');
  const tipo=f.fonte==='ativo',passos=f.processoId?by((a?.cat.processos||ui.s.modelos209),f.processoId).nome:
   f.passos.map(k=>by(ui.s.catalogoCaminhos.operacoes,k).nome).join(' → ');
  v.innerHTML='<div class="fx-row fx-between">'+(atuais.length>1?campo('Modelo e variação','<select data-variante>'+ops+'</select>'):'<span>'+h(fonte209(f))+'</span>')+
   (a?bc209('Editar ficha','cp-editar',f.id,'fx-primary'):'')+'</div>'+
   (f.ativo?'':tag('Inativo','gold'))+fichaTecnica209(f)+
   (tipo?'<div class="cp209-hint"><b>Planejamento</b><p>'+h(passos||'Definir as operações com o PCP')+'</p></div>':'<p class="fx-muted">Referência para consulta. Não gera cartões automaticamente.</p>')+
   (a&&tipo?bc209('Duplicar como novo modelo','cp-novo',f.id,'fx-link'):'');
  v.querySelector('select')?.addEventListener('change',e=>{r.prodId=e.target.value;pintar()});
 }
 const buscaAtual=()=>{r.prodId='';r.grupoAtual='';pintar()};
 q.oninput=buscaAtual;
 el.onclick=e=>{
  const t=e.target.closest('[data-canal],[data-atalho],[data-escolher]');if(!t)return;
  const d=t.dataset;r.prodId='';
  if(d.canal||d.atalho){r.canal=d.canal||itens.find(f=>f.grupo===d.atalho)?.fonte||'ativo';q.value='';r.grupoAtual=d.atalho||''}
  else r.grupoAtual=d.escolher;
  pintar();
 };
 pintar();
}
function editarProduto209(el,a,mudar){
 const f=by(a.cat.fichas,a.id),ativo=f.fonte==='ativo';
 const inputF=(k,l,grande=false)=>campo(l,grande?'<textarea rows="3" maxlength="1000" data-prod="'+k+'">'+h(f[k])+'</textarea>':'<input maxlength="120" data-prod="'+k+'" value="'+h(f[k])+'">');
 const selectF=(k,l,lista,v,placeholder)=>campo(l,'<select data-prod="'+k+'"><option value="">'+placeholder+'</option>'+lista.map(x=>'<option value="'+h(x.id)+'" '+(x.id===v?'selected':'')+'>'+h(x.nome)+'</option>').join('')+'</select>');
 const ops=ui.s.catalogoCaminhos.operacoes;
 function passos(){
  if(!ativo)return '';
  return '<h3>Operações do item</h3>'+selectF('processoId','Processo configurado',a.cat.processos.filter(p=>p.ativo),f.processoId,'Usar a sequência abaixo')+
   (f.processoId?'<p>O processo vinculado define as etapas, dependências e a saída. Edite os detalhes em Processos.</p>':
   '<div class="cp209-passos">'+f.passos.map((id,i)=>'<div>'+selectF('passo'+i,String(i+1),ops,id,'Selecione a operação')+
   (i?bc209('Subir','cp-subir',String(i)):'')+bc209('Remover','cp-remover',String(i))+'</div>').join('')+'</div>'+
   (f.passos.length<16?bc209('+ Operação','cp-add','','fx-soft'):''));
 }
 el.innerHTML='<div class="cp209 cp209-edit">'+barra('Editar ficha · '+fonte209(f),bc209('Cancelar','cancelar'))+
  '<p>As mudanças valem para o planejamento após a ativação. Os nomes de produto e modelo precisam coincidir com o Mubi para o vínculo automático.</p>'+
  '<div class="cp209-fields">'+inputF('produto','Produto')+inputF('modelo','Modelo')+inputF('grupo','Grupo')+inputF('familia','Família')+
  inputF('processo','Processo')+inputF('opcao','Variação')+inputF('tipo','Tipo')+'<label><input type="checkbox" data-prod="ativo" '+(f.ativo?'checked':'')+'> Ficha ativa</label></div>'+
  campo(f.fonte==='guia'?'Grupos relacionados, um por linha':'Etapas técnicas, uma por linha','<textarea rows="6" data-prod="roteiro">'+h(f.roteiro.join('\n'))+'</textarea>')+
  '<div class="cp209-fields">'+inputF('antes','Antes de liberar',true)+inputF('fim','Conferência de saída',true)+'</div>'+inputF('revisar',ativo?'Pontos para decisão do PCP':'Referência',true)+passos()+
  '<div class="fx-row">'+bc209('Salvar rascunho','salvar','','fx-primary')+bc209('Cancelar','cancelar')+'</div></div>';
 el.querySelectorAll('[data-prod]').forEach(b=>b.oninput=()=>{
  const k=b.dataset.prod;
  if(k.startsWith('passo'))f.passos[Number(k.slice(5))]=b.value;
  else f[k]=k==='roteiro'?b.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):k==='ativo'?b.checked:b.value;
  mudar(k==='processoId');
 });
}
function acaoProduto209(a,op,id){
 const cat=a.cat,edicoes=cat.fichas??=[];
 if(op==='cp-novo'||op==='cp-editar'){
  a.anterior={cat:structuredClone(cat),sujo:a.sujo};
  const x=id?structuredClone(by(listaProdutos209(a),id)):{familia:'',grupo:'',produto:'',modelo:'',ativo:true,opcao:'',tipo:'Produção',processo:'',roteiro:[],antes:'',fim:'',revisar:'',passos:[],processoId:''};
  if(op==='cp-novo'){Object.assign(x,{id:'cfg-prod-'+crypto.randomUUID(),p:'',pagina:0,fonte:'ativo',modelo:''});a.sujo=true;a.canal='ativo'}
  if(!by(edicoes,x.id).id)edicoes.push(x);
  a.id=x.id;
 }else{
  const f=by(edicoes,a.id),i=Number(id);
  if(op==='cp-add'&&f.passos.length<16)f.passos.push('');
  if(op==='cp-remover')f.passos.splice(i,1);
  if(op==='cp-subir'&&i>0)[f.passos[i-1],f.passos[i]]=[f.passos[i],f.passos[i-1]];
  a.sujo=true;
 }
 render();
 if(op==='cp-editar'||op==='cp-novo')raiz.scrollTop=0;
}

function referenciasItem209(s,i,o){
 const v=i.vinculo209;
 if(!v)return '';
 const id=caminho.catalogoId, f=by(s.produtos209,id);
 const candidatas=(v.candidatos||[]).map(k=>by(s.produtos209,k)).filter(f=>f.id);
 let seletor='';
 if(!v.id){
  seletor='<p class="cp209-warn">'+h(v.motivo)+'. A seleção vale só para este planejamento.</p>'+
  (candidatas.length?campo('Conferir com os produtos da O.S.','<select data-opcao-mubi><option value="">Escolha o produto confirmado</option>'+candidatas.map(x=>'<option value="'+h(x.id)+'" '+(x.id===id?'selected':'')+'>'+h(resumo209(x)+' · '+ref209(x))+'</option>').join('')+'</select>'):'');
 }
 if(!f.id)return seletor+(o.opcoesOrigem?.length?'<details><summary>Produtos da O.S. no Mubi</summary><p>Consulta da ordem inteira. A linha deste item não foi confirmada.</p>'+o.opcoesOrigem.map(x=>'<p>'+h(resumo209(x))+'</p>').join('')+'</details>':'');
 const p=by(s.modelos209,f.processoId);
 const decidir=!p.id&&f.roteiro.some(t=>normalizar(t).includes('impressao ou recorte'))&&caminho.passos.length&&!caminho.passos.some(x=>x==='impressao'||['recorte','cartela','contorno','meio-corte','corte-total'].includes(x))&&!caminho.paralelo;
 const escolhaVinil=decidir?'<div class="fx-row"><b>Como produzir o vinil?</b>'+btn('Imprimir','opcao-vinil','impressao','fx-soft')+btn('Recortar','opcao-vinil','recorte','fx-soft')+'</div>':'';
 const processo=p.id?'<p>'+h(p.etapas.map(e=>e.nome).join(' → '))+'</p>'+((ui.ctx.pcp&&rota==='roteiro')?btn('Usar '+p.nome,'usar-modelo209',p.id,'fx-primary').replace('data-fx=', 'data-item="'+h(i.id)+'" data-os="'+h(caminho.osId)+'" data-fx='):''):'';
 return seletor+'<details data-manter211="ficha" class="pl211-tec"><summary>Ficha técnica · '+h(f.grupo)+' '+tag((v.id?'Mubi · ':'Seleção manual · ')+ref209(f),'mint')+'</summary>'+fichaTecnica209({...f,revisar:''},true)+'</details>'+escolhaVinil+processo;
}
function aplicarReferencia209(item,id){
 const s=ui.s,x=by(s.produtos209,id);
 if(caminho.itemId!==item.id)return;
 const p=by(s.modelos209,x.processoId);
 delete caminho.paralelo;delete caminho.tipoLetra;delete caminho.detalhes;
 delete caminho.catalogoId;delete caminho.catalogoVersao;delete caminho.confirmarCatalogo;
 caminho.passos=[];
 if(!x.id){if(item.guia213){caminho.saida='';delete caminho.equipePlanoId}return}
 caminho.catalogoId=x.id;caminho.catalogoVersao=s.revisao209;
 if(!item.vinculo209.id)caminho.confirmarCatalogo=true;
 const g=guiaDoItem213(item);
 if(!p.id){
  caminho.passos=(g?.passos||x.passos).slice();
  if(g&&caminho.passos.includes('cartela'))caminho.detalhes=maquinasDaFicha213(s,caminho.passos);
 }
 if(g){
  const destino=g.saida||'';
  if(destino!==caminho.saida)delete caminho.equipePlanoId;
  caminho.saida=destino;
  if(g.paralelo)caminho.paralelo=g.paralelo;
 }
}
const itensDoPedido209=(o,itens)=>options(itens.map(x=>({...x,nome:(o.itens.findIndex(i=>i.id===x.id)+1)+' · '+x.qtd+' un. · '+(resumo209(x.contexto||{})||x.nome)})),escolha);
function previaPedido209(p){
 const i=by(p.itens,escolha).id?by(p.itens,escolha):p.itens[0];escolha=i.id;
 return planejarCaminho(p,i);
}

const grupos209=[
 ['setores','Setores e filas','Agrupe as áreas e escolha a ordem das colunas.','departamento estrutura posto mapa oficinas'],
 ['maquinas','Máquinas','Vincule o patrimônio ou prepare uma fila prevista.','impressora equipamento plotter recorte corte patrimônio'],
 ['processos','Processos','Monte roteiros por produto e simule as etapas.','fluxo modelos etapas caminho produtos operações'],
 ['cards','Modelos de card','Escolha os campos do cartão por setor e perfil.','cartões informações ficha visual detalhe'],
 ['estados','Estados e alertas','Ajuste nomes, cores e alertas de espera.','status prazo alerta retrabalho'],
 ['historico','Histórico','Compare versões e recupere uma configuração.','versões voltar reverter recuperar']
];
const produtoGrupo209=['fichas','Catálogo de produtos','Edite modelos, roteiros e vínculos com o Mubi.','acm acrílico produtos biblioteca modelos'];
const gruposComProdutos=()=>ui.s.produtos209?[...grupos209,produtoGrupo209]:grupos209;
const links209=[
 ['pessoas','Pessoas e acessos','RH, habilitações e aprovadores'],
 ['liberacao','Liberação de máquinas','Disponibilidade e vínculo do piloto'],
 ['postos','Aparelhos','Pareamento e prazo de acesso'],
 ['pranchas','JPGs e aprovação','Revisões e carimbos da O.S.'],
 ['compras','Suprimentos','Pedidos, recebimentos e separação'],
 ['kits','Lotes e kits','Componentes e quantidades'],
 ['saidas','Saídas e instalação','Agenda, equipe e conferência'],
 ['recursos','Recursos','Capacidade e planejamento'],
 ['metricas','Indicadores','Espera e prazos por setor'],
 ['origem','PCP principal','Conexão, equipes, listas, mensagens e comissões']
];
function bc209(label,op,ref='',cl=''){
 return '<button type="button" class="fx-btn '+cl+'" data-cfg="'+op+'" data-ref="'+h(ref)+'">'+h(label)+'</button>';
}
const ad209={setores:'+ Setor',fila:'+ Fila',maquinas:'+ Máquina',processos:'+ Processo',cards:'+ Modelo'};
function novoBtn209(k){return ad209[k]?bc209(ad209[k],'novo',k,k==='fila'?'fx-soft':'fx-primary'):''}
function novoId209(){return 'cfg-'+crypto.randomUUID()}
function abrirCentral209(){
 const c=ui.s.central209;
 const volta={rota,osId,tid,filaSetor,filtro,marcado,top:raiz.scrollTop};
 cfg209={cat:structuredClone(c.rascunho||c.catalogo),volta,grupo:'',id:'',busca:'',status:'',sujo:false};
 rota='configuracoes';
}
function menu209(){
 const a=cfg209,c=ui.s.central209;
 return '<div class="cfg209-bar"><div class="fx-row">'+bc209('Início','inicio','',a.grupo?'':'fx-selected')+
 gruposComProdutos().map(([k,l])=>bc209(l,'grupo',k,a.grupo===k?'fx-selected':'')).join('')+
 '</div><div class="fx-row">'+tag(a.sujo?'Editando':c.rascunho?'Rascunho salvo':'Ativa · v'+ui.s.revisao209,a.sujo||c.rascunho?'gold':'mint')+
 (a.sujo||a.id?bc209('Salvar rascunho','salvar','','fx-primary'):'')+
 (c.rascunho&&!a.sujo?bc209('Simular e conferir','simular','','fx-primary'):'')+'</div></div>';
}
function cab209(){
 const {s,ctx}=ui,c=s.central209,cat=cfg209.cat;
 const n=k=>cat[k].filter(x=>x.ativo!==false&&(k!=='setores'||x.mapa)).length;
 const ult=c.historico.at(-1);
 return '<section class="cfg209-capa"><div><small>IMPRESILK &nbsp; / &nbsp; GESTÃO</small><h2>Estrutura de produção</h2><p>'+
 h(ctx.pcp?'Seu perfil reúne gestão e planejamento.':'Seu perfil atual é Gestão.')+' '+(c.rascunho?'A equipe continua usando a versão ativa.':'Crie um rascunho e confira o impacto antes de ativar.')+'</p>'+
 '<div class="fx-row">'+novoBtn209('setores')+novoBtn209('fila')+novoBtn209('maquinas')+'</div></div>'+
 '<div class="cfg209-fatos">'+linha('No mapa ativo',s.oficina210?.length??n('setores'))+linha('Roteiros',n('processos'))+linha('Cards',n('cards'))+'</div></section>'+
 '<div class="cfg209-titulo">'+campo('Buscar configuração','<input type="search" data-cfg-busca placeholder="Ex. recorte, produto ou equipe" autocomplete="off">')+
 '<div class="fx-muted">'+(ult?'Última alteração · '+h(ult.autor)+' · '+data(ult.em):'Estrutura de origem · acesso restrito à gestão')+'</div></div>'+
 '<div data-cfg-lista>'+inicio209('')+'</div>'+
 (c.rascunho?'<div class="fx-row">'+tag(c.impacto.problemas.length+' pendências','gold')+bc209('Descartar rascunho compartilhado','descartar','','fx-danger')+'</div>':'');
}
function inicio209(q){
 const a=cfg209,cat=a.cat;
 const itens=(grupos,op)=>grupos.map(([k,l,d,p],i)=>{
  const lista=k==='fichas'?listaProdutos209(a):k==='setores'&&ui.s.oficina210&&!q?ui.s.oficina210:cat[k]||[],resultados=q?lista.filter(x=>normalizar([x.nome,x.apelido,x.modelo,x.grupo,x.familia,x.produto].join(' ')).includes(q)):[];
  if(q&&!normalizar([l,d,p].join(' ')).includes(q)&&!resultados.length&&!(k==='setores'&&ui.s.oficina210?.some(x=>normalizar(x.nome).includes(q))))return '';
  return '<button type="button" data-cfg="'+op+'" data-ref="'+k+'" class="cfg209-tile"><span class="cfg209-glyph">'+
  (op==='grupo'?['▦','◫','⇢','▤','◷','↺','▥'][i]:'↗')+'</span><span><b>'+h(l)+'</b><small>'+h(resultados.length?resultados.slice(0,3).map(x=>x.nome).join(' · '):d)+'</small></span>'+
  (lista.length?'<strong>'+lista.length+'</strong>':'')+'</button>';
 }).join('');
 const geral=itens(gruposComProdutos(),'grupo'),apoio=itens(links209,'atalho');
 return (geral?'<div class="cfg209-grid">'+geral+'</div>':'')+(apoio?'<h3>Operação e cadastros de origem</h3><div class="cfg209-grid">'+apoio+'</div>':'')+
 (!geral&&!apoio?avisoVazio('Nenhum resultado. Tente outro nome.'):'');
}
function patrimonio209(){
 const cat=cfg209.cat,ativos=ui.s.maquinas||[],fila=filas209(ui.s),usos=ativos.map(m=>by(fila,m.id));
 const validos=usos.filter(m=>m.disponivel&&m.setores?.includes(postoMaquina(m))&&!m.indisponivel&&!m.confirmar);
 return '<div class="cfg209-fatos">'+linha('Ativos da origem',ativos.length)+linha('Com ficha local',cat.maquinas.filter(m=>m.patrimonio).length)+
  linha('Disponíveis no cadastro',validos.length)+linha('A confirmar ou bloqueadas',ativos.length-validos.length)+
  linha('Previstas',cat.maquinas.filter(m=>!m.patrimonio&&m.ativo).length)+'</div>'+
  '<details class="cfg209-uso" '+(!cat.maquinas.length?'open':'')+'><summary>Máquinas do Patrimônio · '+ativos.length+'</summary>'+
  '<p>A lista reúne ativos reconhecidos pelo piloto. A execução ainda exige compatibilidade e operador habilitado.</p>'+
  ativos.map(m=>{
    const local=cat.maquinas.find(y=>y.patrimonio===m.id);
    return '<div class="cfg209-item"><div><b>'+h(nomeFila(m))+'</b><small>'+h(m.id)+' · '+h(m.uso)+' · '+(validos.some(x=>x.id===m.id)?'Disponível no cadastro':'Verificar liberação')+'</small></div>'+
     (local?bc209('Editar ficha','editar',local.id):bc209('Configurar fila','vincular',m.id))+'</div>';
  }).join('')+'</details>';
}
function tabela209(){
 const a=cfg209,k=a.grupo;
 const titulo=grupos209.find(g=>g[0]===k)[1];
 if(k==='historico'){
  const c=ui.s.central209;
  return painel(barra('Histórico das configurações')+'<p>Restaurar cria outro rascunho. As ordens existentes conservam sua versão.</p>'+
   [...c.historico].reverse().map(v=>'<div class="cfg209-item"><div><strong>v'+v.versao+' · '+h(({inicial:'Estrutura inicial',salvar:'Rascunho salvo',ativar:'Configuração ativada',descartar:'Rascunho descartado',restaurar:'Versão recuperada'})[v.acao.split('.')[1]])+'</strong><p>'+h(v.autor)+' · '+data(v.em)+' '+h(v.motivo)+'</p></div>'+
   (['estrutura.ativar','estrutura.inicial'].includes(v.acao)&&!c.rascunho?bc209('Restaurar','restaurar',v.versao):'')+'</div>').join('')||'');
 }
 return painel(barra(titulo,'<div class="fx-row">'+novoBtn209(k)+(k==='setores'?novoBtn209('fila'):'')+'</div>')+
 (k==='maquinas'?patrimonio209():'')+
 '<div class="cfg209-busca"><input type="search" aria-label="Buscar cadastro" data-cfg-busca value="'+h(a.busca)+'" placeholder="Buscar por nome, setor ou apelido">'+
 (k!=='estados'?'<select aria-label="Filtrar situação" data-cfg-status>'+options([{id:'',nome:'Todas as situações'},{id:'sim',nome:'Ativos'},{id:'nao',nome:'Inativos'}],a.status)+'</select>':'')+'</div>'+
 '<div data-cfg-lista>'+itens209()+'</div>');
}
function itens209(){
 const a=cfg209,k=a.grupo,cat=a.cat,seq=['setores','estados'].includes(k);
 const mapa=k==='setores'&&ui.s.oficina210;
 const area=x=>mapa&&mapa.find(v=>v.id===x.id||v.filas.includes(x.id));
 const lista=cat[k].filter(x=>(!a.status||a.status===(x.ativo?'sim':'nao'))&&
  normalizar([x.nome,x.apelido,x.grupo,x.modelo,by(cat.setores,x.setor).nome,x.produto,x.familia,x.tipo,x.operacao,area(x)?.nome].join(' ')).includes(normalizar(a.busca)));
 const linhas=lista.sort((x,y)=>(x.ordem||0)-(y.ordem||0)).map(x=>{
  const v=area(x),principal=v&&v.id===x.id,titulo=principal&&by(ui.s.central209.catalogo.setores,x.id).nome===x.nome?v.nome:x.nome;
  const extra=k==='setores'?[v&&!principal?'Vinculado a '+v.nome:'',titulo!==x.nome?'Cadastro de origem · '+x.nome:'',principal?'Setor':x.tipo,principal?v.area:x.grupo,principal||(!mapa&&x.mapa)?'Mapa':'',x.planejamento?'Planejamento':'',setoresPiloto(ui.s).includes(x.id)?'Piloto':'']:
   k==='maquinas'?[by(cat.setores,x.setor).nome,x.modelo,x.patrimonio?'Patrimônio':'Prevista',x.manutencao?'Em manutenção':'']:
   k==='processos'?[x.etapas.length+' etapas',x.familia,by(cat.saidas,x.saida).nome]:
   k==='cards'?[by(cat.setores,x.setor).nome||'Todos os setores',x.perfil]:[x.visivel?'Visível':'Somente no card',x.alerta?x.alerta+' h':''];
  return '<div class="cfg209-item" '+(seq?'draggable="true" data-cfg-ordem="'+h(x.id)+'"':'')+'><div><b><i style="background:'+h(x.cor||'#5555ca')+'"></i>'+h(titulo)+'</b> '+
   (x.ativo===false?tag('Inativo','gray'):'')+'<small>'+h(extra.filter(Boolean).join(' · '))+'</small></div><div class="fx-row">'+
   (seq?bc209('↑','subir',x.id)+bc209('↓','descer',x.id):'')+bc209('Editar','editar',x.id,'fx-soft')+'</div></div>';
 });
 if(!lista.length)return avisoVazio('Nenhum cadastro neste filtro.');
 if(!mapa||a.busca||a.status)return linhas.join('');
 const principais=ordenados210(a).map(v=>linhas[lista.findIndex(x=>v.id===x.id)]).filter(Boolean);
 const outros=linhas.filter((_,i)=>!mapa.some(v=>v.id===lista[i].id));
 return '<p class="fx-muted">Setores do quadro ativo. As filas vinculadas e os cadastros de apoio ficam ao final.</p>'+
 principais.join('')+(outros.length?'<details class="fx-panel"><summary>Outros cadastros e filas de apoio · '+outros.length+'</summary>'+outros.join('')+'</details>':'');
}
function controles209(x,cat,k){
 const campoTxt=(key,label,extra='')=>campo(label,'<input data-campo="'+key+'" value="'+h(x[key])+'" maxlength="120" '+extra+'>');
 const numero=(key,label,decimal=false)=>campo(label,'<input type="number" min="0" step="'+(decimal?'any':'1')+'" data-campo="'+key+'" value="'+h(x[key])+'">');
 const escolher=(key,label,itens,zero='')=>campo(label,'<select data-campo="'+key+'">'+options(zero?[{id:'',nome:zero},...itens]:itens,x[key])+'</select>');
 const ligar=(key,label)=>'<label class="fx-check"><input type="checkbox" data-campo="'+key+'" '+(x[key]?'checked':'')+'>'+h(label)+'</label>';
 const pessoas=ui.s.pessoas.filter(p=>p.ativo).map(p=>({id:p.id,nome:p.nome+' · '+p.id}));
 const comum=campoTxt('nome','Nome')+(k==='estados'?'':ligar('ativo','Ativo'));
 if(k==='setores')return comum+
  campoTxt('grupo','Grupo ou área','list="cfg209-grupos"')+'<datalist id="cfg209-grupos">'+[...new Set(cat.setores.map(s=>s.grupo))].map(g=>'<option value="'+h(g)+'"></option>').join('')+'</datalist>'+
  campoTxt('apelido','Apelido para busca')+campoTxt('icone','Ícone ou sigla','size="6"')+campoTxt('cor','Cor da identificação','type="color"')+
  escolher('responsavel','Responsável',pessoas,'A definir')+escolher('substituto','Substituto',pessoas,'A definir')+campoTxt('horario','Horário do setor')+numero('prazo','Tempo de referência em minutos')+
  ligar('mapa','Exibir no mapa da equipe')+ligar('planejamento','Exibir no planejamento')+campo('Descrição','<textarea rows="3" maxlength="400" data-campo="descricao">'+h(x.descricao)+'</textarea>');
 if(k==='maquinas')return comum+
  escolher('patrimonio','Ativo de origem',ui.s.maquinas.map(m=>({id:m.id,nome:m.nome+' · '+m.id})),'Máquina prevista')+
  escolher('setor','Setor',cat.setores)+escolher('operacao','Operação',[{id:'impressao',nome:'Impressão'},{id:'recorte',nome:'Recorte digital'},{id:'corte',nome:'Corte ou usinagem'},{id:'brindes',nome:'Personalização de brindes'}])+
  campoTxt('modelo','Modelo')+campoTxt('material','Material')+numero('largura','Largura útil em mm',true)+numero('espessura','Espessura máxima em mm',true)+
  campoTxt('perfil','Perfil de arquivo')+numero('capacidade','Capacidade por turno',true)+campoTxt('turno','Turnos')+
  escolher('alternativa','Máquina alternativa',cat.maquinas.filter(m=>m.id!==x.id&&m.setor===x.setor&&m.operacao===x.operacao),'Nenhuma')+ligar('manutencao','Em manutenção');
 return comum;
}
function uso209(x){
 const u=ui.s.central209.impacto.uso[x.id]||{};
 const nomes={os:'O.S.',abertas:'Em aberto',etapas:'Etapas',dependencias:'Dependências',maquinas:'Máquinas',funcionarios:'Pessoas',aparelhos:'Aparelhos',permissoes:'Permissões',modelos:'Modelos',relatorios:'Relatórios',historico:'Histórico',documentos:'JPGs'};
 return '<details class="cfg209-uso"><summary>Onde é usado · '+(u.abertas||0)+' O.S. em aberto</summary><div class="cfg209-fatos">'+Object.entries(nomes).map(([k,n])=>linha(n,u[k]??'—')).join('')+'</div><p>Conforme a última leitura do servidor.</p></details>';
}
function ficha209(){
 const a=cfg209,k=a.grupo,cat=a.cat,x=by(cat[k],a.id);
 if(!x.id)return tabela209();
 const setor=k==='setores',origem=x.id.startsWith('cfg-')?(x.patrimonio?'Patrimônio · vínculo local':'Cadastro local'):'Estrutura de origem';
 const uso=ui.s.central209.impacto.uso[x.id]||{};
 return painel('<div class="fx-row fx-between">'+bc209('← Voltar à lista','grupo',k)+tag(origem,'blue')+'</div>'+
  '<h2>'+h(x.nome||(setor?'Novo cadastro':grupos209.find(g=>g[0]===k)[1]))+'</h2>'+
  '<div class="cfg209-campos">'+controles209(x,cat,k)+'</div>'+
  (k==='maquinas'?'<p class="fx-muted">O planejamento pode usar filas previstas. A execução exige ativo validado, disponibilidade, dados técnicos e operador habilitado.</p>':'')+
  (setor?'<p class="fx-muted">A ativação altera o mapa e o planejamento. A execução continua limitada aos setores autorizados do piloto.</p>':'')+
  (['cards','processos','estados'].includes(k)?'<div data-avancado>'+editorAvancado(k,x,cat)+'</div>':'')+
  uso209(x)+'<p class="fx-muted">ID · '+h(x.id)+'</p>'+
  '<div class="fx-row">'+bc209('Cancelar edição','cancelar')+(k!=='estados'?bc209('Duplicar','duplicar',x.id):'')+
  (x.id.startsWith('cfg-')?bc209(uso.os||uso.historico?'Revisar vínculos':'Excluir','excluir',x.id,'fx-danger'):'')+'</div>');
}
function simular209(){
 const c=ui.s.central209,r=c.rascunho,imp=c.impacto;
 if(!r)return cab209();
 const dif=[];
 for(const f of r.fichas||[]){
  const ant=by(c.catalogo.fichas,f.id);
  if(ant.id&&Object.keys(f).every(k=>JSON.stringify(f[k])===JSON.stringify(ant[k])))continue;
  dif.push('<div class="cfg209-item"><b>'+h(resumo209(f))+'</b>'+tag(f.ativo?'Roteiro · '+ref209(f):'Inativo',f.ativo?'blue':'gold')+'</div>');
 }
 for(const [k,n] of grupos209.slice(0,5)){
  const antigo=c.catalogo[k];
  for(const x of r[k]){
   const y=by(antigo,x.id);
   if(JSON.stringify(x)===JSON.stringify(y))continue;
   const mudancas=Object.keys(x).filter(f=>JSON.stringify(x[f])!==JSON.stringify(y[f]));
   if(!mudancas.length)continue;
   const uso=imp.uso[x.id];
   dif.push('<div class="cfg209-item"><div><b>'+h(x.nome)+'</b><small>'+h(n)+' · '+(!y.id?'Incluir':y.nome!==x.nome?'Antes · '+h(y.nome):'Editar')+' · '+h(uso?.abertas||0)+' O.S. abertas</small></div>'+tag(x.ativo===false?'Inativo':!y.id?'Novo':'Alterado',x.ativo===false?'gold':'blue')+'</div>');
  }
 }
 return painel(barra('Simular e conferir impacto',bc209('Voltar ao rascunho','inicio'))+
  '<p>A equipe verá a nova estrutura. A versão visual e o roteiro de cada O.S. já aberta serão preservados.</p>'+
  (imp.problemas.length?'<div role="alert" class="fx-reason"><b>Resolva antes de ativar</b>'+imp.problemas.map(t=>'<p>'+h(t)+'</p>').join('')+'</div>':'')+
  dif.join('')+imp.exclusoes.map(x=>'<p class="fx-reason">Excluir · '+h(x)+'</p>').join('')+
  '<h3>Prévia do planejamento</h3><div class="cfg209-preview">'+r.setores.filter(x=>x.ativo&&x.planejamento).sort((a,b)=>a.ordem-b.ordem).map(x=>'<div><b>'+h(x.nome)+'</b><small>'+h(r.maquinas.filter(m=>m.setor===x.id&&m.ativo).map(m=>m.nome).join(' · ')||'Sem fila configurada')+'</small></div>').join('')+'</div>'+
  (imp.problemas.length||!imp.alteracoes?(!imp.alteracoes?'<p>Sem alterações para ativar.</p>':''):campo('Motivo da alteração','<input data-cfg-motivo maxlength="400" placeholder="Opcional">')+
   bc209('Ativar configuração','ativar','','fx-primary')));
}
function painelCentral209(el){
 const a=cfg209;
 el.innerHTML='<section class="cfg209">'+menu209()+(a.simular?simular209():a.grupo==='fichas'?'<div data-produtos209></div>':a.id?ficha209():a.grupo?tabela209():cab209())+'</section>';
 const area=el.querySelector('[data-avancado]');
 const mudar=repintar=>{a.sujo=true;el.querySelector('[data-cfg=simular]')?.remove();const s=el.querySelector('.cfg209-bar .fx-badge');if(s)s.textContent='Editando';if(repintar)render()};
 const cp=el.querySelector('[data-produtos209]');
 if(cp){if(a.id)editarProduto209(cp,a,mudar);else catalogoVisual209(cp,a);return}
 if(area)conectarAvancado(a.grupo,by(a.cat[a.grupo],a.id),a.cat,area,mudar);
 const busca=el.querySelector('[data-cfg-busca]'),sit=el.querySelector('[data-cfg-status]');
 if(busca)busca.oninput=()=>{
  const q=busca.value;if(a.grupo)a.busca=q;
  el.querySelector('[data-cfg-lista]').innerHTML=a.grupo?itens209():inicio209(normalizar(q));
 };
 if(sit)sit.onchange=()=>{a.status=sit.value;busca.oninput()};
 for(const input of el.querySelectorAll('[data-campo]')){
  input.oninput=()=>{
   const x=by(a.cat[a.grupo],a.id),k=input.dataset.campo;
   x[k]=input.type==='checkbox'?input.checked:input.type==='number'&&input.value!==''?Number(input.value):input.value;
   if(k==='patrimonio'&&x[k]){
    const m=by(ui.s.maquinas,x[k]);x.nome=x.nome||nomeFila(m);x.modelo=m.nome;x.setor=postoMaquina(m);x.operacao=m.uso;x.alternativa='';
   }
   if(k==='setor'||k==='operacao')x.alternativa='';
   mudar(['patrimonio','setor','operacao'].includes(k));
  };
 }
 let pegar='';
 el.ondragstart=e=>{pegar=e.target.closest('[data-cfg-ordem]')?.dataset.cfgOrdem||'';if(pegar)e.dataTransfer.setData('text/plain',pegar)};
 el.ondragover=e=>{if(pegar&&e.target.closest('[data-cfg-ordem]'))e.preventDefault()};
 el.ondrop=e=>{const dest=e.target.closest('[data-cfg-ordem]')?.dataset.cfgOrdem;if(!pegar||!dest)return;e.preventDefault();ordenar209(pegar,dest)};
}
function ordenados210(a){
 const mapa=ui.s.oficina210,lista=mapa.map(v=>a.cat.setores.find(x=>x.id===v.id)).filter(Boolean);
 return lista.some(x=>x.ordem!==by(ui.s.central209.catalogo.setores,x.id).ordem)?lista.sort((x,y)=>x.ordem-y.ordem):lista;
}
function ordenar209(id,dest){
 const a=cfg209;
 let lista=a.cat[a.grupo].sort((x,y)=>x.ordem-y.ordem);
 if(a.grupo==='setores'&&ui.s.oficina210){
  const principais=ordenados210(a);
  lista=[...principais,...lista.filter(x=>!principais.includes(x))];
  if(typeof dest==='number'&&principais.includes(by(lista,id))!==principais.includes(lista[lista.findIndex(x=>x.id===id)+dest]))return;
 }
 const i=lista.findIndex(x=>x.id===id);
 const j=typeof dest==='number'?i+dest:lista.findIndex(x=>x.id===dest);
 if(i<0||i===j||!lista[j])return;
 lista.splice(j,0,lista.splice(i,1)[0]);lista.forEach((x,n)=>x.ordem=n+1);a.sujo=true;render();
}
async function enviarCfg209(tipo,extra={}){
 const a=cfg209;
 const cmd={tipo:'estrutura.'+tipo,versao:a.cat.versao,...extra};
 if(tipo==='salvar')cmd.catalogo=a.cat;
 const json=JSON.stringify(cmd);
 const envio=a.envio?.json===json?a.envio.cmd:{...cmd,evento:crypto.randomUUID(),versaoFluxo:ui.s.versao};
 a.envio={cmd:envio,json};
 await executar(envio);
 if(cfg209!==a)return;
 const c=ui.s.central209;
 Object.assign(a,{cat:structuredClone(c.rascunho||c.catalogo),id:'',sujo:false,simular:false,envio:null,anterior:null});
 if(tipo==='ativar'||tipo==='descartar')a.grupo='';
 if(tipo==='restaurar')a.simular=true;
 render();raiz.scrollTop=0;
}
function sairCfg209(){
 const a=cfg209,v=a.volta;
 cfg209=null;rota=v.rota;osId=v.osId;tid=v.tid;filaSetor=v.filaSetor;filtro=v.filtro;marcado=v.marcado;
 render();raiz.scrollTop=v.top;
}
function permitirSaida209(continuar){
 if(!cfg209?.sujo)return continuar();
 cfg209.depois=continuar;
 modal('<h2>Alterações em andamento</h2><p>Salvar mantém as mudanças como rascunho compartilhado.</p><div class="fx-row">'+bc209('Continuar editando','continuar')+bc209('Descartar edição','abandonar')+bc209('Salvar e sair','guardar','','fx-primary')+'</div>');
}
async function agirCfg209(op,id,extra){
 if(!podeCfg()||ocupado)return;
 if(!cfg209)abrirCentral209();
 const a=cfg209,cat=a.cat;
 if(op.startsWith('cp-')&&a.grupo==='fichas')return acaoProduto209(a,op,id);
 if(op==='continuar'){fechar();a.depois=null;return}
 if(op==='abandonar'||op==='guardar'){
  const cb=a.depois;fechar();
  if(op==='guardar')await enviarCfg209('salvar');
  else {a.cat=structuredClone(ui.s.central209.rascunho||ui.s.central209.catalogo);a.id='';a.sujo=false}
  return cb?.();
 }
 if(op==='vincular'){
  const m=by(ui.s.maquinas,id);
  if(!m.id||a.grupo!=='maquinas')return;
  await agirCfg209('novo','maquinas',postoMaquina(m));
  Object.assign(by(cat.maquinas,a.id),{nome:nomeFila(m),patrimonio:m.id,modelo:m.nome,operacao:m.uso});
  return render();
 }
 if(op==='salvar')return enviarCfg209('salvar');
 if(op==='ativar'){
  if(!a.simular||a.sujo||!confirm('Ativar esta configuração para a equipe? As O.S. abertas mantêm seu roteiro.'))return;
  return enviarCfg209('ativar',{confirmar:true,motivo:raiz.querySelector('[data-cfg-motivo]')?.value||''});
 }
 if(op==='restaurar'&&confirm('Preparar um rascunho da versão selecionada?'))return enviarCfg209('restaurar',{revisao:Number(id)});
 if(op==='descartar'&&confirm('Descartar o rascunho compartilhado pela gestão?'))return enviarCfg209('descartar');
 if(op==='simular'){if(a.sujo)return aviso('Salve o rascunho antes de simular.');a.simular=true;a.id='';render();raiz.scrollTop=0;return}
 if(op==='cancelar'){
  if(a.sujo&&!confirm('Descartar as mudanças desta ficha?'))return;
  if(a.anterior){a.cat=a.anterior.cat;a.sujo=a.anterior.sujo}a.id='';a.anterior=null;render();return;
 }
 if(op==='excluir'){
  const item=by(cat[a.grupo],id),u=ui.s.central209.impacto.uso[id]||{};
  if(!id.startsWith('cfg-'))return;
  if(Object.values(u).some(n=>Number(n)>0)){
   const uso=raiz.querySelector('.cfg209-uso');if(uso){uso.open=true;uso.scrollIntoView({block:'center'})}
   return aviso('Cadastro com vínculos. Confira o uso antes de inativar.');
  }
  if(!confirm('Remover “'+item.nome+'” do rascunho? A exclusão depende da validação do servidor e da ativação.'))return;
  cat[a.grupo]=cat[a.grupo].filter(x=>x.id!==id);a.id='';a.sujo=true;render();return;
 }
 if(op==='subir'||op==='descer')return ordenar209(id,op==='subir'?-1:1);
 if(op==='duplicar'){
  const x=structuredClone(by(cat[a.grupo],id));
  x.id=novoId209();x.nome+=' · cópia';if(a.grupo==='maquinas')x.patrimonio='';
  if(a.grupo==='processos')x.origem='';
  if(x.ordem)x.ordem=cat[a.grupo].length+1;
  cat[a.grupo].push(x);a.id=x.id;a.sujo=true;render();raiz.scrollTop=0;return;
 }
 if(a.sujo&&['voltar','inicio','grupo','atalho'].includes(op))return permitirSaida209(()=>agirCfg209(op,id,extra));
 if(op==='voltar')return sairCfg209();
 if(op==='atalho'){
  if(id==='origem'){
   const t=document.querySelector('[data-tab="controle"]');
   if(!t||t.disabled||t.hidden)return aviso('Abra as Configurações do PCP principal com uma conta autorizada.');
   await sair();t.click();return;
  }
  cfg209=null;
  if(['pessoas','liberacao','postos'].includes(id)){abaAjuste=id==='liberacao'?'maquinas':id;return abrir('acessos')}
  return abrir(id);
 }
 a.simular=false;
 if(op==='inicio'||op==='grupo'){
  a.grupo=op==='grupo'?id:'';a.busca='';a.status='';a.id='';
 }else if(op==='editar'||op==='novo'){
  a.anterior={cat:structuredClone(cat),sujo:a.sujo};
  if(op==='editar'){
   if(extra)a.grupo=extra;
   a.id=id;
  }else{
   a.grupo=id==='fila'?'setores':id;
   const k=a.grupo;
   const inicial=k==='setores'?{tipo:id==='fila'?'fila':'setor',grupo:'Produção',mapa:true,planejamento:id!=='fila',ordem:cat.setores.length+1}:
    k==='maquinas'?{setor:extra||'impressao',operacao:({router:'corte',uv:'brindes',recorte:'recorte',brindes:'brindes'})[extra]||'impressao',patrimonio:'',manutencao:false}:novoAvancado(k,cat);
   const item={nome:'',...inicial,id:novoId209(),ativo:true};
   if(extra&&k==='cards')item.setor=extra;
   cat[k].push(item);a.id=item.id;a.sujo=true;
  }
 }
 render();raiz.scrollTop=0;
}
function gerenciarSetor209(id){
 if(!podeCfg())return '';
 const b=(l,k,r,x)=>bc209(l,k,r).replace('data-cfg=', 'data-extra="'+h(x)+'" data-cfg=');
 return '<div class="fx-row">'+b('Editar','editar',id,'setores')+b('+ Máquina','novo','maquinas',id)+bc209('Processos','grupo','processos')+b('Modelo do card','novo','cards',id)+'</div>';
}

// Configuração de processos, modelos e estados. Simulações sem eventos de produção.
const avancado209=(()=>{
 const visoes=new WeakMap(), campos={
  item:['Item e serviço','Item 01 · Letra caixa','O.S.'],quantidade:['Quantidade e material','2 un. · Chapa 3 mm','Item'],
  maquina:['Máquina','Router · exemplo','Planejamento'],destino:['Próxima etapa','Pintura','Roteiro'],
  motivo:['Motivo de espera','Aguarda peça da face','Etapa'],tempo:['Tempo no setor','No setor há 2 h · Espera 35 min','Passagens'],
  jpg:['Imagens','2 JPG · revisão 3','Pranchas'],componente:['Componente','Corpo da letra','Roteiro']
 };
 const todos=Object.keys(campos),perfis={todos:'Todos os perfis permitidos',pcp:'PCP',posto:'Posto',gestao:'Gestão',tv:'TV'};
 const modelo=()=>({setor:'',operacao:'',maquina:'',produto:'',perfil:'todos',cor:'#3856bc',campos:[...todos],destaque:'item',checklist:'',obrigatorios:[],etiqueta:'',prioridade:false});
 const novo=tipo=>tipo==='cards'?modelo():tipo==='estados'?{cor:'#536681',visivel:true,motivos:'',alerta:0}:
  {familia:'',produto:'',material:'',acabamento:'',servico:'',saida:'',tipoLetra:'',etapas:[]};
 const tela=o=>{if(!visoes.has(o))visoes.set(o,{indice:0,ausentes:new Set(),simular:false,modo:'pc',aberto:false});return visoes.get(o)};
 const operacoes=cat=>cat.operacoes||ui.s?.catalogoCaminhos?.operacoes||[];
 const saidas=cat=>cat.saidas||ui.s?.catalogoCaminhos?.saidas||[];
 const cor=x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#3856bc';
 const ativos=xs=>(xs||[]).filter(x=>x.ativo!==false);
 const rotulo=(x,i)=>(i+1)+'. '+(x.nome||'Nova etapa')+(x.componente?' · '+x.componente:'');
 const grid=(...itens)=>'<div class="adv209-grid">'+itens.join('')+'</div>';
 const ac=(id,txt,k='',cl='',bloq=false,aria='')=>'<button type="button" class="fx-btn '+cl+'" data-a209="'+id+'" data-index="'+h(k)+'"'+(bloq?' disabled':'')+(aria?' aria-label="'+h(aria)+'" title="'+h(aria)+'"':'')+'>'+h(txt)+'</button>';
 const aviso=txt=>'<p class="adv209-info">'+h(txt)+'</p>';
 const opts=map=>Object.entries(map).map(([id,nome])=>({id,nome}));
 const fld=(o,k,l,extra='',tipo='text',lim=120)=>campo(l,'<input data-a209-field="'+k+'" type="'+tipo+'" value="'+h(tipo==='color'?cor(o[k]):o[k])+'" maxlength="'+lim+'" '+extra+'>');
 const area=(o,k,l,n=800)=>campo(l,'<textarea data-a209-field="'+k+'" maxlength="'+n+'" rows="3">'+h(o[k])+'</textarea>');
 const check=(o,k,l)=>'<label class="adv209-check"><input type="checkbox" data-a209-field="'+k+'"'+(o[k]?' checked':'')+'>'+h(l)+'</label>';
 const lista=(o,k,l,items,vacio='Escolher')=>{
  const actual=o[k]||'',pendiente=actual&&!items.some(x=>x.id===actual);
  return campo(l,'<select data-a209-field="'+k+'">'+(vacio?'<option value="">'+h(vacio)+'</option>':'')+
   (pendiente?'<option selected value="'+h(actual)+'">Revisar vínculo · '+h(actual)+'</option>':'')+options(items,actual)+'</select>');
 };
 const nome=(arr,id)=>by(arr,id).nome||'A definir';
 function maquinas(cat,t){
  const op=by(operacoes(cat),t.operacao);
  return ativos(cat.maquinas).filter(m=>(!t.setor||m.setor===t.setor)&&(!op.id||op.uso&&m.operacao===op.uso)).map(m=>({...m,nome:(m.apelido||m.nome)+' · '+(m.patrimonio||m.id)+(m.manutencao?' · Manutenção':m.patrimonio?'':' · Prevista')}));
 }
 const setores=(cat,t)=>ativos(cat.setores).filter(s=>!t.operacao||s.id===by(operacoes(cat),t.operacao).setorId||s.id.startsWith('cfg-')&&s.planejamento);
 const sep=(t,d='')=>'<div class="adv209-section"><b>'+h(t)+'</b><small>'+h(d)+'</small></div>';
 const idEtapa=ts=>{let n=1;while(ts.some(t=>t.id==='p'+n))n++;return 'p'+n};
 const vazioEtapa=(ts,depende=[])=>({id:idEtapa(ts),nome:'',setor:'',operacao:'',maquina:'',componente:'',depende,prazo:0,documento:'',responsavel:'',liberacao:'',retrabalho:'',tipoTinta:'',cor:'',opcional:false,conferencia:false});
 function origens(ts,i){
  const ret=new Set([ts[i].id]);
  for(let n=i;n>=0;n--)if(ret.has(ts[n].id))for(const d of ts[n].depende||[])ret.add(d);
  return ret;
 }
 function simular(o,cat,faltas=[]){
  const ts=o.etapas||[], reter=new Set(faltas),alertas=[],feitas=new Map(),chaves=new Set(),ids=new Set();
  const fim=ts.at(-1),dados=[];
  if(!ts.length||ts.length>16)alertas.push('Monte uma sequência de 1 a 16 operações.');
  const saida=by(saidas(cat),o.saida);
  if(!saida.id)alertas.push('Defina como o produto será entregue.');
  for(const [k] of saida.fim||[]){
   const destino=by(cat.setores,k);
   if(!destino.ativo||!destino.planejamento)alertas.push('Libere '+(destino.nome||k)+' no planejamento para esta saída.');
  }
  if(o.tipoLetra&&!ts.some(t=>['corpo','montagem-letras','soldagem','montar-letras','pintura'].includes(t.operacao)))alertas.push('Revise o tipo de letra. O roteiro não inclui letras ou pintura.');
  for(const [i,t] of ts.entries()){
   const dep=t.depende||[],op=by(operacoes(cat),t.operacao),m=by(cat.maquinas,t.maquina),erros=[],pend=[];
   const chave=JSON.stringify([t.operacao,t.setor,String(t.componente||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' '),[...dep].sort()]);
   if(!t.id||ids.has(t.id))erros.push('Identificação repetida ou ausente');
   if(!String(t.nome||'').trim()||!ativos(cat.setores).some(k=>k.id===t.setor&&k.planejamento))erros.push('Informe nome e setor ativo disponível no planejamento');
   if(!op.id||!(op.setorId===t.setor||String(t.setor).startsWith('cfg-')&&by(cat.setores,t.setor).planejamento))erros.push('Operação divergente do setor');
   if(chaves.has(chave))erros.push('Etapa repetida. Identifique o componente ou a ligação');
   chaves.add(chave);
   if(t.opcional&&(t===fim||t.conferencia))erros.push('Conferência e última etapa são obrigatórias');
   if(t===fim&&op.preparacao)erros.push('Inclua produção após o preparo');
   if(!!String(t.tipoTinta||'').trim()!==!!String(t.cor||'').trim())erros.push('Complete o tipo e a cor da tinta');
   if((t.tipoTinta||t.cor)&&t.operacao!=='pintura')erros.push('Informe tinta e cor apenas na operação de pintura');
   if(t.retrabalho&&!origens(ts,i).has(t.retrabalho))erros.push('Escolha a própria etapa ou uma de suas origens para o retorno');
   if(dep.some(id=>!ids.has(id))||new Set(dep).size!==dep.length)erros.push('Revise a ordem e os vínculos. Só entram etapas anteriores');
   const faltando=dep.filter(id=>!feitas.get(id)?.ok);
   if(faltando.length)pend.push('Aguarda '+faltando.map(id=>by(ts,id).nome||'etapa').join(', '));
   if(reter.has(t.id))pend.push('Falta simulada');
   if(t.maquina&&!maquinas(cat,t).some(a=>a.id===t.maquina))erros.push('Revise máquina e operação');
   if(m.manutencao)pend.push('Máquina em manutenção');
   if(t.responsavel&&!ativos(ui.s?.pessoas).some(p=>p.id===t.responsavel))erros.push('Revise a pessoa responsável');
   const nivel=1+Math.max(0,...dep.map(id=>feitas.get(id)?.nivel||0));
   const linha={id:t.id,nome:rotulo(t,i),nivel,ok:!erros.length&&!pend.length,erros,pend};
   feitas.set(t.id,linha);dados.push(linha);ids.add(t.id);
   for(const msg of erros)alertas.push('Etapa '+(i+1)+' · '+msg);
  }
  const usados=new Set([fim?.id]);
  for(const t of [...ts].reverse())if(usados.has(t.id))for(const d of t.depende||[])usados.add(d);
  const soltas=ts.filter(x=>!usados.has(x.id));
  if(soltas.length)alertas.push('Conecte à etapa final também '+soltas.map(t=>t.nome||'etapa sem nome').join(', ')+'.');
  return {alertas,dados,ok:!alertas.length&&dados.every(x=>x.ok),saida:o.saida};
 }
 function relatorio(o,cat){
  const st=tela(o),ts=o.etapas||[],resultado=simular(o,cat,[...st.ausentes]);
  const status=resultado.alertas.length?'<div class="adv209-warn">'+resultado.alertas.map(x=>'<div>'+h(x)+'</div>').join('')+'</div>':'';
  if(!st.simular)return status;
  return status+'<div class="adv209-sim">'+sep('Simulação de dependências','Marque uma falta para ver quais etapas ficam em espera. O teste não aprova documentos, máquinas ou pessoas.')+
   resultado.dados.map((r,i)=>'<div class="adv209-result"><label><input type="checkbox" data-a209-falta="'+i+'" '+(st.ausentes.has(r.id)?'checked':'')+'> Falta</label><div><b>'+h(r.nome)+'</b><small>'+h([ts[i].maquina?nome(cat.maquinas,ts[i].maquina):'',ts[i].tipoTinta,ts[i].cor,...r.erros,...r.pend].filter(Boolean).join(' · '))+'</small></div>'+tag(r.ok?'Onda '+r.nivel:r.erros.length?'Revisar':'Em espera',r.ok?'mint':r.erros.length?'red':'gold')+'</div>').join('')+
   '<p>'+h(resultado.ok?'As dependências permitem chegar à conferência.':'Conferência de produção bloqueada.')+'</p>'+aviso('Onda indica a ordem lógica. Etapas da mesma onda podem correr em paralelo. A disponibilidade técnica é verificada no posto.')+'</div>';
 }
 function ordem(k,i,tam,nome){
  return '<div class="adv209-updown">'+ac(k+'-up','↑',i,'',!i,'Subir '+nome)+ac(k+'-down','↓',i,'',i===tam-1,'Descer '+nome)+'</div>';
 }
 function processo(o,cat){
  const ts=o.etapas||[],st=tela(o),i=Math.max(0,Math.min(st.indice,ts.length-1)),t=ts[i],esgotou=ts.length>=16;
  st.indice=i;
  const saida=by(saidas(cat),o.saida);
  const rota=ts.map((p,j)=>'<article data-a209-step="'+j+'" class="adv209-step '+(i===j?'adv209-current':'')+'">'+
    '<button type="button" draggable="true" data-a209="selecionar" data-index="'+j+'" class="adv209-open" aria-pressed="'+(i===j)+'"><strong>'+h(rotulo(p,j))+'</strong><small>'+h((p.depende||[]).length?'Após '+p.depende.map(id=>ts.findIndex(d=>d.id===id)+1).join(' + '):'Início independente')+'</small></button>'+
    ordem('passo',j,ts.length,rotulo(p,j))+'<span class="adv209-drop" data-a209-link="'+j+'">Solte aqui para conectar</span></article>').join('');
  let ed='';
  if(t){
   const op=by(operacoes(cat),t.operacao);
   const pais=origens(ts,i);
   const etapas=ts.slice(0,i+1).map((d,j)=>({id:d.id,nome:rotulo(d,j)})).filter(d=>pais.has(d.id));
   const deps=ts.slice(0,i).map((d,j)=>'<label class="adv209-check"><input type="checkbox" data-a209-dep="'+j+'" '+((t.depende||[]).includes(d.id)?'checked':'')+'>'+h(rotulo(d,j))+'</label>').join('');
   const err=(t.depende||[]).filter(id=>!ts.slice(0,i).some(d=>d.id===id));
   ed='<div class="adv209-editor" data-a209-etapa="'+i+'">'+sep('Etapa '+(i+1)+' de '+ts.length,'Selecione uma operação para preencher o setor.')+
    grid(lista(t,'operacao','Operação',operacoes(cat),'Selecione a operação'),lista(t,'setor','Setor ou fila',setores(cat,t),'Escolha o setor'),fld(t,'nome','Nome no cartão'),fld(t,'componente','Componente'),lista(t,'maquina','Máquina prevista',maquinas(cat,t),'A distribuir'),fld(t,'prazo','Prazo em minutos · 0 sem prazo','min="0" step="1"','number'))+
    (t.setor==='pintura'||t.operacao==='pintura'||t.tipoTinta||t.cor?grid(fld(t,'tipoTinta','Tipo de tinta','placeholder="Ex. PU fosco"','text',80),fld(t,'cor','Cor ou referência','placeholder="Ex. Azul RAL 5015"','text',80)):'')+
    (op.uso?aviso('O vínculo organiza a previsão de '+op.nome+'. O PCP confirma as condições antes de executar.'):'')+
    (deps||err.length?'<fieldset class="adv209-deps"><legend>Aguardar estas etapas</legend>'+deps+(err.length?ac('reparar','Remover vínculo inválido',i,'fx-danger'):'')+'</fieldset>':'')+
    '<details class="adv209-extra"><summary>Condições, documentos e retorno</summary>'+
    grid(lista(t,'responsavel','Responsável',ativos(ui.s?.pessoas),'A definir'),fld(t,'documento','Documento ou JPG exigido'),lista(t,'retrabalho','Em caso de retrabalho',etapas,'Seguir regra do PCP'),area(t,'liberacao','Condição de liberação',400))+
    grid(check(t,'opcional','Etapa opcional'),check(t,'conferencia','Conferência intermediária'))+'</details>'+
    '<div class="adv209-tools">'+ac('duplicar','Duplicar etapa',i,'fx-soft',esgotou)+ac('remover','Remover etapa',i,'fx-danger')+'</div></div>';
  }
  return grid(fld(o,'familia','Família de produto'),fld(o,'produto','Produto'),fld(o,'material','Material'),fld(o,'acabamento','Acabamento'),fld(o,'servico','Serviço'),fld(o,'tipoLetra','Tipo de letra, se houver','','text',80),lista(o,'saida','Saída após conferência',saidas(cat),'Decisão do PCP'))+
    sep('Roteiro · '+ts.length+' de 16 operações','Arraste a etapa sobre outra para ordenar ou na faixa para conectar. Pelo toque, use as setas e os pré-requisitos.')+
    '<div class="adv209-tools">'+ac('adicionar','+ Etapa','','fx-primary',esgotou)+ac('paralela','+ Frente paralela','','fx-soft',esgotou||!ts.length)+ac('simular',st.simular?'Fechar simulação':'Simular fluxo','','fx-soft')+'</div>'+
    (ts.length?'<div class="adv209-layout"><div class="adv209-steps">'+rota+'</div>'+ed+'</div>':aviso('Adicione a primeira etapa para iniciar o roteiro.'))+
    '<div class="adv209-end"><b>Conferir produção</b> → '+h(saida.nome||'Definir saída')+(saida.fim?.length?'<small>'+h(saida.fim.map(k=>k[1]).join(' → '))+'</small>':'')+'</div>'+
    aviso('A conferência final é obrigatória. Cada saída inclui os passos do PCP. Limite de 100 etapas na O.S., somando todos os itens.')+'<div data-a209-out aria-live="polite">'+relatorio(o,cat)+'</div>';
 }

 const modos={pc:'Computador',cel:'Celular',posto:'Posto',tv:'TV'};
 const visiveis=o=>Array.isArray(o.campos)?o.campos.filter(k=>todos.includes(k)):[...todos];
 const corBorda=(c)=>'style="--adv209-cor:'+cor(c)+'"';
 function marca(o){
  return (o.etiqueta?'<span class="adv209-mark">'+h(o.etiqueta)+'</span>':'')+(o.prioridade?tag('Destaque do modelo','blue'):'');
 }
 const listaCheck=o=>o.checklist?'<div class="adv209-list">'+String(o.checklist).split('\n').filter(x=>x.trim()).map(x=>'<span>□ '+h(x)+'</span>').join('')+'</div>':'';
 function previa(o){
  const st=tela(o);
  return '<div class="adv209-preview adv209-'+st.modo+'"><div class="adv209-sample" '+corBorda(o.cor)+'>'+
   '<div class="fx-between fx-row"><small>O.S. 004 · Item 01</small>'+tag('Em espera','gold')+'</div>'+marca(o)+'<strong>Montar o conjunto</strong>'+
   visiveis(o).map(k=>'<div class="'+(o.destaque===k?'adv209-highlight':'')+'">'+(st.aberto?'<small>'+h(campos[k][0])+(o.obrigatorios?.includes(k)?' *':'')+'</small>':'')+h(campos[k][1])+'</div>').join('')+
   (!visiveis(o).includes('motivo')?tag('Aguarda peça da face','gold'):'')+
   (st.aberto?listaCheck(o)+aviso('Ações conforme perfil e situação da tarefa.'):'')+'</div></div>';
 }
 function card(o,cat){
  const keys=visiveis(o),ordre=[...keys,...todos.filter(k=>!keys.includes(k))];
  return (o.id==='padrao'?aviso('Este é o modelo geral para todos os perfis. Para mudar os critérios de uso, faça uma cópia.'):sep('Onde aplicar','Combine os critérios. Os espaços em branco abrangem todas as opções permitidas.')+
   grid(lista(o,'perfil','Perfil',opts(perfis),''),lista(o,'operacao','Operação',operacoes(cat),'Todas'),lista(o,'setor','Setor',setores(cat,o),'Todos'),lista(o,'maquina','Máquina',maquinas(cat,o),'Todas'),fld(o,'produto','Produto')))+
   sep('Cartão compacto','Escolha os campos e use as setas para ordenar. A origem de cada dado aparece abaixo do nome.')+
   '<div class="adv209-fields">'+ordre.map((k,i)=>'<div class="adv209-fieldrow"><label class="adv209-check"><input type="checkbox" data-a209-visivel="'+k+'" '+(keys.includes(k)?'checked':'')+'><span>'+h(campos[k][0])+'<small>'+h(campos[k][2])+' · Leitura</small></span></label>'+
    (keys.includes(k)?'<label class="adv209-check"><input type="checkbox" data-a209-obrigatorio="'+k+'" '+(o.obrigatorios?.includes(k)?'checked':'')+'>Obrigatório</label>'+ordem('campo',i,keys.length,campos[k][0]):'<small>Oculto</small>')+'</div>').join('')+'</div>'+
   aviso('Identificação, restrições técnicas e alertas continuam visíveis. Um campo obrigatório em falta gera um aviso no cartão. O PCP edita o dado na origem.')+
   grid(lista(o,'destaque','Campo em destaque',keys.map(k=>({id:k,nome:campos[k][0]})),'Nenhum'),fld(o,'etiqueta','Etiqueta'),fld(o,'cor','Cor da borda','','color'),check(o,'prioridade','Destacar o modelo'),area(o,'checklist','Checklist · um item por linha'))+
   '<div class="adv209-tools">'+ac('padrao','Restaurar aparência padrão','','fx-soft')+'</div>'+
   sep('Prévia com dados de exemplo','As permissões da pessoa e os controles de segurança permanecem em vigor.')+
   '<div class="adv209-tools">'+Object.entries(modos).map(([k,v])=>ac('modo',v,k,tela(o).modo===k?'fx-primary':'')).join('')+ac('abrir',tela(o).aberto?'Ver compacto':'Ver ficha aberta','','fx-soft')+'</div>'+
   '<div data-a209-out>'+previa(o)+'</div>';
 }
 const selo=o=>'<div class="adv209-state" '+corBorda(o.cor)+'><b>'+h(o.nome||estados[o.id])+'</b> · '+h(estados[o.id]||'Estado do PCP')+(Number(o.alerta)>0?' · Alerta após '+h(o.alerta)+' h':'')+(o.visivel===false?' · Oculto no filtro':'')+'</div>';
 function estado(o){
  return sep('Estado do fluxo · '+(estados[o.id]||'PCP'),'O nome muda na visualização. O relógio, as permissões e as transições seguem a regra original.')+
   grid(fld(o,'ordem','Posição','min="1" step="1"','number'),fld(o,'cor','Cor de identificação','','color'),fld(o,'alerta','Alerta em horas · 0 desativa','min="0" step="1" placeholder="Sem limite extra"','number'),check(o,'visivel','Exibir nos filtros'))+
   area(o,'motivos','Motivos de referência · um por linha')+aviso('Ocultar o filtro preserva as tarefas e os alertas do quadro.')+'<div data-a209-out>'+selo(o)+'</div>';
 }
 const conteudo=(tipo,o,cat)=>(tipo==='processos'?processo(o,cat):tipo==='cards'?card(o,cat):estado(o))+'<div data-a209-msg role="alert"></div>';
 const render=(tipo,o,cat)=>'<div class="adv209-root">'+conteudo(tipo,o,cat)+'</div>';
 function conectar(tipo,o,cat,painel,mudar){
  const root=painel.querySelector('.adv209-root');
  if(!root)return;
  const st=tela(o),ts=o.etapas||[],proc=tipo==='processos',cart=tipo==='cards';
  const mostrar=txt=>{root.querySelector('[data-a209-msg]').textContent=txt};
  const pintar=(grava=false,seletor='')=>{
   if(grava)mudar();
   root.innerHTML=conteudo(tipo,o,cat);
   if(seletor)root.querySelector(seletor)?.focus({preventScroll:true});
  };
  const resumo=()=>{root.querySelector('[data-a209-out]').innerHTML=proc?relatorio(o,cat):cart?previa(o):selo(o)};
  function atribuir(el){
   const key=el.getAttribute('data-a209-field'),pos=el.closest('[data-a209-etapa]'),t=pos?ts[+pos.dataset.a209Etapa]:o;
   if(!t||!key)return;
   const original=t[key];
   t[key]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;
   if(key==='operacao'){
    const op=by(operacoes(cat),t.operacao),ant=by(operacoes(cat),original);
    if(op.id&&!setores(cat,t).some(x=>x.id===t.setor))t.setor=op.setorId;
    if(proc&&op.id&&(!t.nome||t.nome===ant.operacao))t.nome=op.operacao||op.nome;
   }
   if(['operacao','setor'].includes(key)&&t.maquina&&!maquinas(cat,t).some(x=>x.id===t.maquina))t.maquina='';
   if(['operacao','setor','saida','destaque','perfil'].includes(key))return pintar(true,'[data-a209-field="'+key+'"]');
   if(proc&&pos&&(key==='nome'||key==='componente'))root.querySelector('.adv209-current strong').textContent=rotulo(t,st.indice);
   mudar();resumo();
  }
  root.oninput=e=>{const el=e.target;if(el.hasAttribute('data-a209-field')&&el.tagName!=='SELECT'&&el.type!=='checkbox')atribuir(el)};
  root.onchange=e=>{
   const el=e.target;
   if(el.hasAttribute('data-a209-field')){if(el.tagName==='SELECT'||el.type==='checkbox')atribuir(el);return}
   const f=el.getAttribute('data-a209-falta'),d=el.getAttribute('data-a209-dep'),k=el.getAttribute('data-a209-visivel'),req=el.getAttribute('data-a209-obrigatorio');
   if(f!=null&&ts[f]){
    if(el.checked)st.ausentes.add(ts[f].id);else st.ausentes.delete(ts[f].id);
    resumo();root.querySelector('[data-a209-falta="'+f+'"]')?.focus({preventScroll:true});return;
   }
   if(d!=null&&ts[d]){const t=ts[st.indice],id=ts[d].id;t.depende=(t.depende||[]).filter(x=>x!==id);if(el.checked)t.depende.push(id);return pintar(true,'[data-a209-dep="'+d+'"]')}
   if(k&&todos.includes(k)){
    o.campos=visiveis(o).filter(x=>x!==k);if(el.checked)o.campos.push(k);
    if(!el.checked){o.obrigatorios=(o.obrigatorios||[]).filter(x=>x!==k);if(k===o.destaque)o.destaque=''}
    return pintar(true,'[data-a209-visivel="'+k+'"]');
   }
   if(req&&todos.includes(req)){o.obrigatorios=(o.obrigatorios||[]).filter(x=>x!==req);if(el.checked)o.obrigatorios.push(req);mudar();resumo()}
  };
  function mover(i,j){
   const a=proc?ts:visiveis(o);if(i===j||a[i]==null||a[j]==null)return;
   const novo=[...a];novo.splice(j,0,...novo.splice(i,1));
   if(proc){
    if(novo.some((t,k)=>[...(t.depende||[]),...(t.retrabalho&&t.retrabalho!==t.id?[t.retrabalho]:[])].some(id=>novo.findIndex(d=>d.id===id)>=k)))return mostrar('Revise as dependências e o retorno de retrabalho antes de inverter estas etapas.');
    ts.splice(0,ts.length,...novo);st.indice=j;
   }else o.campos=novo;
   pintar(true,proc?'.adv209-current button':'[data-a209-visivel="'+novo[j]+'"]');
  }
  root.onclick=e=>{
   const b=e.target.closest('[data-a209]');if(!b||b.disabled)return;
   const id=b.dataset.a209,x=b.dataset.index,i=Number(x),t=ts[i];
   if(id.endsWith('-up')||id.endsWith('-down'))return mover(i,i+(id.endsWith('-up')?-1:1));
   if(id==='selecionar'){st.indice=i;return pintar(false,'.adv209-current button')}
   if(id==='simular'){st.simular=!st.simular;if(!st.simular)st.ausentes.clear();pintar();root.querySelector('.adv209-sim')?.scrollIntoView({block:'nearest'});return}
   if(id==='modo'){st.modo=x;return pintar()}
   if(id==='abrir'){st.aberto=!st.aberto;return pintar()}
   if(id==='padrao'){
    if(!confirm('Restaurar campos, destaque, cor, etiqueta e checklist neste rascunho? Os critérios de aplicação serão mantidos.'))return;
    const def=modelo();for(const k of ['cor','campos','destaque','checklist','obrigatorios','etiqueta','prioridade'])o[k]=def[k];return pintar(true);
   }
   if(!proc)return;
   if(['adicionar','paralela','duplicar'].includes(id)&&ts.length<16){
    if(id==='duplicar'&&t){
     const copia={...t,id:idEtapa(ts),nome:((t.nome||'Etapa').slice(0,112)+' · cópia'),depende:[...(t.depende||[])]};
     if(copia.retrabalho===t.id)copia.retrabalho=copia.id;ts.splice(i+1,0,copia);st.indice=i+1;
    }else{ts.push(vazioEtapa(ts,id==='adicionar'&&ts.length?[ts.at(-1).id]:[]));o.etapas=ts;st.indice=ts.length-1}
    return pintar(true,'[data-a209-field=operacao]');
   }
   if(id==='remover'&&t&&confirm('Remover esta etapa do rascunho e desfazer seus vínculos? Revise os pré-requisitos e os retornos.')){
    ts.splice(i,1);for(const u of ts){u.depende=(u.depende||[]).filter(v=>v!==t.id);if(u.retrabalho===t.id)u.retrabalho=''}
    st.ausentes.delete(t.id);return pintar(true);
   }
   if(id==='reparar'&&t){t.depende=[...new Set((t.depende||[]).filter(v=>ts.slice(0,i).some(u=>u.id===v)))];return pintar(true)}
  };
  let origem=-1;
  root.ondragstart=e=>{
   const b=e.target.closest('[data-a209=selecionar]');if(!b)return;
   origem=Number(b.dataset.index);e.stopPropagation();e.dataTransfer.setData('text/plain','etapa-'+origem);e.dataTransfer.effectAllowed='move';root.classList.add('adv209-drag');
  };
  root.ondragover=e=>{if(origem>=0&&e.target.closest('[data-a209-step]')){e.preventDefault();e.stopPropagation()}};
  root.ondragend=()=>{origem=-1;root.classList.remove('adv209-drag')};
  root.ondrop=e=>{
   const el=e.target.closest('[data-a209-step]');if(origem<0||!el)return;
   e.preventDefault();e.stopPropagation();const i=origem,j=Number(el.dataset.a209Step);root.ondragend();
   if(!e.target.closest('[data-a209-link]'))return mover(i,j);
   if(i>=j)return mostrar('Conecte uma etapa anterior à que vai recebê-la.');
   ts[j].depende=[...new Set([...(ts[j].depende||[]),ts[i].id])];st.indice=j;pintar(true);
  };
 }

 // Reorganiza apenas o que o renderizador original já liberou para a pessoa.
 // Preserva identificação, motivo, participação, tinta, alerta, ação e destino obrigatório.
 function aplicar(html,t,m,est){
  if(!m&&!est)return html;
  const tpl=document.createElement('template');
  tpl.innerHTML=html;
  const raiz=tpl.content.querySelector('button.fx-card[data-fx=tarefa]');
  if(!raiz)return html;
  const faixa=raiz.firstElementChild,et=faixa?.querySelector('.fx-badge');
  if(est&&et){
   if(est.nome)et.textContent=est.nome;
   if(est.cor){et.style.setProperty('--adv209-cor',cor(est.cor));et.classList.add('adv209-badge')}
   const emEspera=t.estado==='espera';
   if(['fila','espera','retrabalho'].includes(t.estado)&&Number(est.alerta)>0&&(emEspera?t.tempo?.espera:t.tempo?.setor)>=Number(est.alerta)*3600000){
    faixa.insertAdjacentHTML('afterend',tag((emEspera?'Espera':'Permanência no setor')+' de '+est.alerta+' h ou mais','red'));
   }
  }
  if(!m||m.ativo===false)return tpl.innerHTML;
  const titulo=raiz.querySelector(':scope > strong');
  if(!titulo)return tpl.innerHTML;
  const filhos=[...raiz.children],clock=raiz.querySelector(':scope > .fx-clock');
  const ant=titulo.previousElementSibling;
  const parte=t.componente&&ant?.tagName==='SMALL'&&ant.textContent===t.componente?ant:null;
  const produto=filhos.find(x=>x.tagName==='SMALL'&&x!==parte&&!x.textContent.startsWith('Depois · '));
  const qtd=titulo.nextElementSibling,esp=raiz.querySelector(':scope > .fx-espec');
  const motivo=raiz.querySelector(':scope > .fx-reason');
  const destino=filhos.find(x=>x.tagName==='SMALL'&&x.textContent.startsWith('Depois · '));
  const jpg=clock&&[...clock.children].find(x=>/^\d+ JPG$/.test(x.textContent));
  const refs={item:produto,quantidade:qtd?.tagName==='DIV'&&!qtd.className?qtd:null,maquina:esp,destino,motivo,tempo:clock,jpg,componente:parte};
  const chaves=visiveis(m);
  const essenciais=new Set(['motivo']);
  if(clock?.querySelector('.fx-badge'))essenciais.add('tempo');
  if(esp&&(t.tipoLetra||t.pintura||t.setorId==='pintura'||esp.textContent.includes('Tinta')))essenciais.add('maquina');
  if(m.cor){raiz.style.setProperty('--adv209-cor',cor(m.cor));raiz.classList.add('adv209-model')}
  if(jpg)jpg.remove();
  const ordem=document.createDocumentFragment();
  for(const k of [...chaves,...todos.filter(x=>!chaves.includes(x))]){
   const no=refs[k];if(!no)continue;
   if(!chaves.includes(k)&&!essenciais.has(k)){no.remove();continue}
   if(k===m.destaque)no.classList.add('adv209-highlight');
   if(k==='jpg')no.classList.add('adv209-jpg');
   ordem.appendChild(no);
  }
  if(!produto&&m.destaque==='item')titulo.classList.add('adv209-highlight');
  titulo.after(ordem);
  const falta=(m.obrigatorios||[]).filter(k=>todos.includes(k)&&({
   item:!t.itemId,quantidade:!(Number(t.qtd)>0),maquina:!(t.maquinaId||t.maquinaPlanejadaId),destino:!t.destino?.length&&t.estado!=='concluida',
   motivo:t.estado==='espera'&&!t.motivo,tempo:t.tempo?.inicio==null,jpg:jpg?.textContent==='0 JPG'||t.estadoPrancha==='Aguardando aprovação',componente:!t.componente
  })[k]);
  titulo.insertAdjacentHTML('beforebegin',marca(m));
  if(falta.length)raiz.insertAdjacentHTML('beforeend',tag('Conferir · '+falta.map(k=>campos[k][0]).join(', '),'gold'));
  if(m.checklist)raiz.insertAdjacentHTML('beforeend',listaCheck(m));
  return tpl.innerHTML;
 }
 return {novo,simular,render,conectar,aplicar};
})();
function novoAvancado(tipo,cat){return avancado209.novo(tipo)}
function editorAvancado(tipo,obj,cat){return avancado209.render(tipo,obj,cat)}
function conectarAvancado(tipo,obj,cat,area,mudar){return avancado209.conectar(tipo,obj,cat,area,mudar)}
function simularProcesso209(obj,cat,faltas=[]){return avancado209.simular(obj,cat,faltas)}
function aplicarModelo209(html,t,modelo,estado){return avancado209.aplicar(html,t,modelo,estado)}


function acessos(){
 const {s,ctx}=ui;if(!ctx.gestao)return avisoVazio('Acesso reservado à gestão.');
 const ativos=s.pessoas.filter(p=>p.ativo),p=by(ativos,verId).id?by(ativos,verId):ativos[0],id=p?.id;
 verId=id;const a=s.acessos.filter(a=>a.pessoaId===id);
 const esc=s.aprovadores.find(g=>g.pessoaId===id);
 const marcar=list=>'<div class="fx-row">'+s.setores.map(k=>chk('setores',k.nome,list?.includes(k.id),k.id)).join('')+'</div>';
 const coletivo=s.piloto?painel('<div class="fx-row fx-between"><div>'+tag('Toda a equipe · Só consulta','mint')+'<h2>Mapa de todos os setores</h2></div>'+btn('Ver como a equipe','mapa-equipe','','fx-soft')+'</div><p>Quem entra no PCP pode consultar os setores e as filas de apoio. As O.S., os JPGs e os comandos continuam com as permissões individuais abaixo.</p>'):'';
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
 const d=raiz.querySelector('dialog');d.close();d.removeAttribute?.('aria-labelledby');d.replaceChildren();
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
async function acao(op,id,el){
 if(op==='rapido220')return abrirRapido220(id,el);
 if(op==='abrir-sla220'){
  if(!permitido220('sla')||!raiz.querySelector('dialog[open] [data-rapido220="sla"]')||!by(ui.s.tarefas,id).id)return;
  fechar();return acao('tarefa',id,el);
 }
 if(op==='pref219')return painelPreferencias219();
 if(op==='recorte219'){chip219=id;const barra=el?.closest?.('.barra219');return barra?.filtrar220?barra.filtrar220():render()}
 if(op==='tv219'&&!ui.ctx.posto){
  tv219=!tv219;
  if(tv219){geral219=true;rota='quadro';filaSetor='';filtro='';busca219='';chip219='';raiz.scrollTop=0}
  render();
  if(tv219&&!document.fullscreenElement)raiz.requestFullscreen?.().catch(()=>{});
  else if(!tv219&&document.fullscreenElement===raiz)document.exitFullscreen?.().catch(()=>{});
  return;
 }
 if(['pend-quadro211','pend-roteiro211','central.os','passo211','farol211','nova'].includes(op)){geral219=false;busca219='';chip219=''}
 if(op==='passo-descer219')return trocarPasso219(Number(id),Number(id)+1);

 if(op==='trilhaOS215'||op==='trilha215'){
  const {s,ctx}=ui,t=op==='trilha215'?by(s.tarefas,id):null;
  const html=trilha215.mostrar(s,ctx,by(s.os,t?t.osId:id),t);
  if(html){modal(html);const d=raiz.querySelector('dialog');d.scrollTop=0}
  return;
 }
 if(op==='design215')return mudarDesign215(id,el);
 if(['grupo214','escopo214','controle214','pre214','iniciar214','terminar214','pos214'].includes(op))return controleCampo214.acao(op,id,el);
 if(op==='bloqueio221')return abrirBloqueio221(id,el);
 if(op==='pendentes211')return abrirPendentes211(id,el);
 if((op==='pend-roteiro211'||op==='pend-quadro211')&&podePainel211(ui.s,ui.ctx)&&by(ui.s.os,id).id){
  filtro='';filaSetor='';marcado='';return abrir(op==='pend-roteiro211'?'roteiro':'quadro',id);
 }
 if(op==='colunas211')return configurarColunas211();
 if(op==='farol211'&&!ui.ctx.posto&&(ui.ctx.pcp||ui.ctx.gestao)){
  filtro='';filaSetor='';marcado='';recorte211=id;return abrir('carteira');
 }
 if(op==='passo211'){
  const seletor=conteudo.querySelector('[data-order]'),pos=seletor?.selectedIndex+Number(id);
  if(seletor?.options[pos]){seletor.selectedIndex=pos;seletor.dispatchEvent(new Event('change',{bubbles:true}))}
  return;
 }
 if(op==='preset210')return aplicarKit210(id);
 if(op==='pular210')return [...raiz.querySelectorAll('[data-destino],[data-planejamento]')].find(n=>(n.dataset.destino||n.dataset.planejamento)===id)?.scrollIntoView({block:'nearest',inline:'start'});
 if(op==='abrir-area210'&&ui.s.oficina210&&by(ui.s.oficina210,id).id){emEtapas214='';filaSetor=id;filtro='';marcado='';return abrir('carteira')}
 if(op==='fechar-dialogo')return fechar();
 if(op==='sair')return sair();
 if(op==='desvincular'&&modo==='posto'&&!demo&&!ui.ctx&&!ocupado){
  if(!confirm('Desvincular este aparelho? Pendências da sessão anterior não poderão ser reenviadas. Será preciso um novo código da gestão.'))return;
  localStorage.removeItem(local);terminal=null;sessao='';geracao++;login();return;
 }
 if(op==='opcao213')return escolherOpcao213(id);
 if(op==='opcao-vinil'&&caminho&&!caminho.paralelo&&['impressao','recorte'].includes(id)){
  const i=caminho.passos.indexOf('acabamento'),pos=i<0?caminho.passos.length:i;
  if(!caminho.passos.includes(id)){
   caminho.passos.splice(pos,0,id);
   if(caminho.detalhes)caminho.detalhes.splice(pos,0,null);
   render()
  }
  return;
 }
 if(op==='reler220')return atualizarRemoto219();
 if(op==='reiniciar')return abrirFluxo(false);
 if(op==='usar-modelo209'&&ui.ctx?.pcp){
  const m=by(ui.s.modelos209,id),o=by(ui.s.os,osId),item=by(o.itens,el.dataset.item);
  if(!m.id||!item.id||rota!=='roteiro'||el.dataset.os!==o.id)return aviso('Reabra o roteiro deste item.');
  if(!confirm('Planejar o item '+item.id+' com “'+m.nome+'”? A conferência de produção será incluída.'))return;
  await executar({tipo:'os.modelo',modeloId:id,osId:o.id,itemId:item.id,revisao:ui.s.revisao209,
   ...(caminho?.catalogoId?{catalogoId:caminho.catalogoId,catalogoVersao:caminho.catalogoVersao,confirmarCatalogo:caminho.confirmarCatalogo}:{}),
   equipePlanoId:['entrega','instalacao'].includes(m.saida)?caminho?.equipePlanoId:''});
  if(caminho?.itemId===item.id)caminho=null;return;
 }
 if(op==='mapa-equipe'&&ui.ctx?.gestao&&mostraMapa())return abrirMapaEquipe(raiz);
 if(!ui.ctx)return;
 if(permitePlano208(ui.s,ui.ctx)){
  if(op==='vincular208'&&ui.ctx.pcp&&rota==='roteiro'){
   const equipePlanoId=el.closest('[data-vinculo208]').querySelector('[data-time208]').value;
   return executar({tipo:'os.equipePlano',osId,itemId:id,equipePlanoId});
  }
  if(op.startsWith('kit.'))return acaoKits(op,id,el);
  if(op.startsWith('saida.'))return acaoSaidas208(op,id,el);
  if(op.startsWith('central.'))return acaoGestao208(op,id,el);
  if(op.startsWith('biblio.'))return acaoBiblioteca208(op,id,el);
  if(op.startsWith('compra.'))return suprir208.acao(op,id,el);
  if(op.startsWith('recurso208.'))return acaoRecursos208(op,id,el);
 }
 if(op==='perfis'&&demo)return modal('<h2>Experimentar outro perfil</h2><p>O exemplo fica nesta página até você recarregar.</p><div class="fx-grid">'+
 [['pcp','Planejamento • PCP'],['aprovar','Aprovação de layouts'],['gestao','Gestão e acessos'],['posto','Funcionário • ID do RH']].map(([k,v])=>btn(v,'simular',k,'fx-soft')).join('')+btn('Restaurar o exemplo','reset')+'</div>');
 if(op==='reset'&&demo){if(confirm('Reiniciar os dados fictícios e descartar as alterações locais?'))location.reload();return}
 if(op==='simular'&&demo){
  if(fila.length)return aviso('Confirme o envio antes da troca.');
  limpar();demo.perfil(id==='posto'?'pcp':id);return abrirFluxo(id==='posto');
 }
 if(op==='voltar')return retornar220();
 if(op==='mapa-setor'&&mostraMapa()&&by(mapaAtual(),id).id){filtro='';filaSetor=id;return abrir('setores')}
 if(op==='ajuste'&&ui.ctx.gestao){abaAjuste=id;return render()}
 if(op==='mais-telas'){
  const lista=conteudo.querySelector('template[data-lista-telas]');
  if(lista)modal('<h2>Fluxo por setor</h2>'+lista.innerHTML);
  return;
 }
 if(op==='nav'&&el.closest?.('.fx-lista-telas'))fechar();
 if(op==='nav'){geral219=id==='quadro'&&!!ui.s.oficina210&&!!ui.s.piloto&&!ui.ctx.posto;busca219='';chip219='';emEtapas214='';filtro='';filaSetor='';marcado='';return abrir(id)}
 if(op==='mover')return escolher(by(ui.s.tarefas,id));
 if(op==='abrir-maquina'){
  const m=by(filas209(ui.s),id);
  if(!m.id||!ui.s.piloto)return;
  emEtapas214='';filtro='';marcado='';filaSetor=postoMaquina(m);abrir('carteira');
  return acao('ir-fila',m.id);
 }
 if(op==='ir-fila')return [...raiz.querySelectorAll('[data-fila-id]')].find(k=>k.dataset.filaId===id)?.scrollIntoView({block:'nearest',inline:'center'});
 if(op==='modo214'&&comSetores214(ui.s)&&['quadro','carteira'].includes(rota)&&filaSetor){
  emEtapas214=id==='etapas'?filaSetor:id==='postos'?'postos:'+filaSetor:'';
  marcado='';return render();
 }
 if(op==='ir214')return [...raiz.querySelectorAll('[data-etapa214]')].find(k=>k.dataset.etapa214===id)?.scrollIntoView({block:'nearest',inline:'start'});
 if(op==='retornar-fila'){busca219='';chip219='';emEtapas214='';filaSetor='';marcado='';return abrir(rota)}
 if(op==='selecionar'){marcado=id;const x=raiz.querySelector('.fx-trilhos')?.scrollLeft;render();const el=raiz.querySelector('.fx-trilhos');if(el)el.scrollLeft=x||0;return}
 if(op==='atribuir-fila'){
  const t=by(ui.s.tarefas,marcado);
  if(!t.id||filtro&&t.estado!==filtro||t.setorId!==filaSetor||rota==='quadro'&&!geralAtivo219()&&t.osId!==osId||!movel(t))return aviso('Escolha um cartão visível.');
  return escolher(t,id,true);
 }
 if(op==='fila-maquina')return escolher(by(ui.s.tarefas,id),'-',true);
 if(op==='filtro'){marcado='';filtro=id;return render()}
 if(op==='setor'){busca219='';chip219='';emEtapas214='';marcado='';filaSetor=id;return abrir(rota==='quadro'?'quadro':'carteira')}
 if(op==='nova')return abrir('nova');
 if(op==='atualizar'||op==='desfazer-envio'){
  if(cfg209){const v=cfg209.volta;await ler();atraso=false;if(podeCfg()){abrirCentral209();cfg209.volta=v}else{cfg209=null;rota='quadro'}return render()}
  if(op==='desfazer-envio'&&!confirm('Conferir o estado registrado e retirar a tentativa pendente deste aparelho?'))return;
  await ler();if(op==='desfazer-envio'){fila=[];guardarEnvio(null)}atraso=false;
  if(rota==='tarefa'&&!by(ui.s.tarefas,tid).id)rota='quadro';
  return render();
 }
 if(op==='reenviar'&&fila.length)return executar(fila[0]);
 const {s}=ui,t=by(s.tarefas,id);
 if(op==='tarefa'){
  if(rota!=='pranchas'&&rota!=='tarefa'){ramo=rota;voltaCartao220={...posicaoTela220(id),lista:coletarFiltros220()}}
  return abrir('tarefa',t.osId,id)
 }
 if(op==='layout211')return verLayout211(id);
 if(op==='referencia211')return verLayout211(id,el.dataset.origem);
 if(op==='jpg')return abrir('pranchas',osId,id);
 if(op==='retrabalho'){
  return modal('<h2>Isolar para retrabalho</h2><p>'+h(t.nome)+' · '+h(t.lote||'Lote de '+t.qtd)+' · O PCP vai avaliar a causa.</p>'+
  forms('retrabalho',campo('Motivo observado',sel('motivo',motivosRetrabalho220.map(id=>({id,nome:id})),'','A apurar'))+campo('Unidades afetadas',input('qtd',t.refazer||t.qtd,'number','required min="1" max="'+Number(t.refazer||t.qtd)+'"'))+sub('Registrar retrabalho','fx-danger'),id));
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
 if(key==='atribuir'&&v.soInstrucoes)v.soInstrucoes=true;
 if(key==='os.tinta'){
  const t=by(ui.s.tarefas,id);
  return executar({tipo:key,id,osId:t.osId,itemId:t.itemId,pintura:{tipo:v.tipoTinta,cor:v.corTinta}});
 }
 if(key==='mover'||key==='distribuir')return confirmarMover(f,key,id,v);
 if(key==='login'){
  if(ocupado)return;
  ocupado=true;const gen=geracao;
  try{
   const res=await request({op:'identificar',pessoaId:v.id});
   if(geracao!==gen)return;
   sessao=res.sessao;await ler();iniciar219();rota=mostraMapa()&&location.hash==='#setores'?'setores':'quadro';render();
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
 if(key==='retrabalho'){fechar();return executar({tipo:key,id,qtd:v.qtd,...(v.motivo?{motivo:v.motivo}:{})})}
 if(key==='realocar220'){
  if(atraso||navigator.onLine===false)throw Error('Atualize o quadro antes de trocar o operador ou a máquina.');
  return executar(comandoDupla220(by(ui.s.tarefas,id),v));
 }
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
// A leitura avulsa da equipe pede só a projeção do mapa. Nenhuma O.S. é transferida.
async function carregarMapa209(caixa,corpo){
 const sessaoMapa=AUTH.cracha();
 if(!sessaoMapa)return;
 const mensagem=document.createElement('small');
 mensagem.textContent='Carregando mapa da equipe…';corpo.before(mensagem);
 try{
  const res=await fetch(API_BASE+'/pcp-sync',{method:'POST',cache:'no-store',
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessaoMapa},
   body:JSON.stringify({action:'fluxoPCP',op:'mapa',organizacao210:true}),signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Falha na leitura');
  const dados=await res.json();
  if(!caixa.open||AUTH.cracha()!==sessaoMapa)return;
  if(!Array.isArray(dados.mapa))throw Error('Mapa indisponível');
  mapaEquipe209=dados.mapa;
  const input=corpo.querySelector('[data-busca-setores]');
  if(input&&!input.value)corpo.innerHTML=setoresTela(true);
  else if(input)corpo.querySelector('[data-lista-setores]').innerHTML=mapaSetores(input.value,true);
  mensagem.textContent='Mapa ativo · v'+dados.versao;
 }catch{mensagem.textContent='Mapa de referência. A atualização não foi confirmada. Feche e abra de novo para tentar.'}
}
function abrirMapaEquipe(pai){
 if(!pai||pai.hidden||pai.classList.contains('hidden')||pai.querySelector('[data-equipe-mapa]'))return;
 const origem=document.activeElement;
 const caixa=document.createElement('dialog');
 caixa.setAttribute('data-equipe-mapa','');caixa.setAttribute('aria-label','Mapa de setores da equipe');
 caixa.className='fx fx-catalogo';
 caixa.innerHTML='<div class="fx-wrap"><div class="fx-row fx-between"><h1>Mapa da equipe</h1>'+btn('Voltar','fechar-mapa')+'</div><div data-corpo-mapa>'+setoresTela(true)+'</div></div>';
 pai.append(caixa);
 const corpo=caixa.querySelector('[data-corpo-mapa]');
 if(!ui.ctx)carregarMapa209(caixa,corpo);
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
 caixa.addEventListener('close',()=>{mapaEquipe209=null;caixa.remove();origem?.focus()},{once:true});
 caixa.showModal();
}
function iniciar(){
 if(demo){abrirFluxo(false);return}
 if(dedicado){abrirFluxo(true);return}
 const gestao=document.getElementById('fx-gestao'),posto=document.getElementById('fx-posto');
 if(gestao){
  gestao.hidden=false;gestao.onclick=()=>{if(classico220)return retomar220();credencial=AUTH.cracha();abrirFluxo(false)};
  const app=document.getElementById('app');
  if(app)new MutationObserver(atualizarAcesso220).observe(app,{attributes:true,attributeFilter:['class']});
  document.addEventListener('pcp:permissoes220',atualizarAcesso220);
  const contaComum=()=>typeof STATE!=='undefined'&&STATE.user&&!['admin','pcp'].includes(STATE.user.papel);
  if(app&&gestao.parentElement){
   const atalho=document.createElement('button');atalho.type='button';atalho.className=gestao.className;
   atalho.textContent='Setores';atalho.hidden=true;
   gestao.after(atalho);
   const exibir=()=>{atalho.hidden=!contaComum()||app.classList.contains('hidden');if(atalho.hidden)app.querySelector('[data-equipe-mapa]')?.close()};
   atalho.onclick=()=>{if(contaComum()&&AUTH.cracha())abrirMapaEquipe(app)};
   new MutationObserver(exibir).observe(app,{attributes:true,attributeFilter:['class']});exibir();
  }
  if(app&&['','#quadro','#design','#setores','#catalogo','#ordens-mubi','#todas-os'].includes(location.hash)){
   const destinoInicial=location.hash;
   const obs=new MutationObserver(iniciarSetores);
   function iniciarSetores(){
    if(app.classList.contains('hidden')||!AUTH.cracha())return;
    if(typeof STATE!=='undefined'&&STATE.user?.trocarSenha)return;
    obs.disconnect();if(location.hash===destinoInicial&&(!raiz||raiz.hidden)){if(contaComum()){if(destinoInicial==='#setores')abrirMapaEquipe(app);else if(destinoInicial==='#design')gestao.click()}else gestao.click()}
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
// Retomada é exclusivamente leitura. Uma oscilação curta acumula no
// máximo uma leitura após a atual. Nunca repete uma confirmação ou uma fila.
// A tela clássica continua usando as abas, permissões e sincronização da casa.
// Os detalhes de leitura usam o mesmo diálogo do fluxo, sem navegar ou gravar.
let classico220=null;
function permitido220(k){
 if(!ativa220()||typeof getPermissoes!=='function'||!ui.ctx||!ui.s)return false;
 const u=STATE.user;
 return atalhoPermitido220(k,ui.ctx,u,getPermissoes()?.[u.papel]?.abas);
}
function botoes220(){
 if(tv219||!['quadro','carteira','setores','metricas','tarefa'].includes(rota))return '';
 const itens=[
  ['classico','PCP clássico','M3 4h18v16H3zM3 9h18M9 9v11'],
  ['equipes','Equipes','M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4.5a3.5 3.5 0 0 1 0 6.6M18 14.5a4 4 0 0 1 3 4V20'],
  ['sla','SLA','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2']
 ];
 const html=itens.filter(([k])=>permitido220(k)).map(([k,n,d])=>
  '<button type="button" data-fx="rapido220" data-key="'+k+'" '+(k==='classico'?'':'aria-haspopup="dialog"')+' title="'+(k==='sla'?'Prazos de entrega e espera por setor':n)+'">'+
  '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="'+d+'"/></svg>'+n+'</button>').join('');
 return html?'<nav class="atalhos220" aria-label="Acesso rápido">'+html+'</nav>':'';
}
function fimRapido220(){
 if(classico220){classico220.botao.remove();classico220=null}
 const d=raiz?.querySelector?.('dialog');
 if(d?.querySelector?.('[data-rapido220]'))fechar();
}
function principal220(){
 const u=typeof STATE!=='undefined'&&STATE.user;
 return u&&typeof AUTH!=='undefined'&&credencial&&AUTH.cracha()===credencial&&
  !u.trocarSenha&&JSON.stringify([geracao,uid,ui.s?.empresa,u.papel,u.usuario]);
}
function retomar220(){
 if(!classico220)return;
 const a=classico220;
 fimRapido220();
 if(!a.principal||a.principal!==principal220()||document.getElementById('app')?.classList.contains('hidden')){
  limpar();raiz.hidden=true;return;
 }
 raiz.hidden=false;
 atualizarAcesso220();
 reposicionar220(a.pos);
 (a.el.isConnected?a.el:conteudo.querySelector('[data-fx="rapido220"][data-key="classico"]'))?.focus({preventScroll:true});
 agendar220();
}
function irClassico220(el){
 const tab=document.querySelector('#app .tab[data-tab="pcp"]:not([data-vista])');
 if(!permitido220('classico')||!tab||tab.disabled||tab.classList.contains('hidden'))return aviso('O PCP clássico não está disponível para esta conta.');
 if(classico220)return;
 const botao=document.createElement('button');
 botao.type='button';botao.setAttribute('data-retomar220','');
 botao.textContent='← Voltar aos cartões';
 botao.onclick=retomar220;
 classico220={botao,el,principal:principal220(),pos:posicaoTela220()};
 (document.getElementById('pcp-conteudo')||document.getElementById('app')).prepend(botao);
 limparMini219();raiz.hidden=true;
 if(!tab.classList.contains('active')||STATE.activeTab!=='pcp'||STATE.pcpVista)tab.click();
 botao.focus({preventScroll:true});
}
function atualizarAcesso220(){
 if(!raiz||demo||modo!=='gestao'||(!ui.ctx&&!abrindo220&&retomarTela220==null))return;
 if(!principal220()||document.getElementById('app')?.classList.contains('hidden')||
     classico220&&classico220.principal!==principal220()){
  limpar();raiz.hidden=true;return;
 }
 if(classico220||!ui.ctx)return;
 const dialogo=raiz.querySelector('dialog [data-rapido220]');
 if(dialogo&&!permitido220(dialogo.dataset.rapido220))fechar();
 const header=conteudo.querySelector('.fx-head > .fx-wrap');
 if(!header)return;
 const nav=header.querySelector('.atalhos220'),html=botoes220();
 if(nav){if(nav.outerHTML!==html)nav.outerHTML=html}
 else if(html)header.querySelector('.fx-brand')?.insertAdjacentHTML('afterend',html);
}
function abrirRapido220(k,el){
 if(!permitido220(k)||tv219||!['quadro','carteira','setores','metricas','tarefa'].includes(rota))return;
 if(ocupado||fila.length||arrastando||cfg209?.sujo)return aviso('Conclua a operação atual antes de sair do quadro.');
 if(k==='classico')return irClassico220(el);
 const d=raiz.querySelector('dialog');
 if(d.open)return;
 const titulo=k==='sla'?'Prazos e esperas':'Equipes';
 const hora=data(ui.ctx.agora);
 d.innerHTML='<section data-rapido220="'+k+'"><header class="r220-cab"><div><small>PCP · '+h(hora)+' · Brasília</small><h2 id="titulo220">'+titulo+'</h2></div>'+
  '<button type="button" data-rapido-fechar>Voltar ao quadro <span aria-hidden="true">×</span></button></header>'+
  '<div class="r220-corpo"></div></section>';
 const v=d.querySelector('.r220-corpo'),b=d.querySelector('[data-rapido-fechar]');
 const valido=()=>d.open&&v.isConnected&&permitido220(k);
 d.setAttribute('aria-labelledby','titulo220');
 b.onclick=()=>d.close();
 aoFecharAtalho220(d,v,el);
 // Montar a parte estática antes de o diálogo nativo calcular o foco.
 // A leitura do mês só começa depois da abertura, com o escopo revalidado.
 if(k==='equipes')painelEquipes220(v,valido);
 const iniciarSla=k==='sla'?painelSla220(v,valido,true):null;
 d.showModal();
 if(iniciarSla&&valido())iniciarSla();
}
// O fechamento do diálogo anterior pode chegar depois da próxima abertura.
function aoFecharAtalho220(d,v,el){
 const aoFechar=()=>{
  if(d.open&&v.isConnected)return;
  d.removeEventListener('close',aoFechar);
  if(!v.isConnected)return;
  d.removeAttribute('aria-labelledby');d.replaceChildren();
  if(el.isConnected)el.focus({preventScroll:true});
 };
 d.addEventListener('close',aoFechar);
}
function caixa220(label,valor,nota='',estilo=''){
 return '<div class="r220-cifra '+estilo+'"><span>'+h(label)+'</span><b>'+h(valor)+'</b><small>'+h(nota)+'</small></div>';
}
function agendaClassica220(m,lista,dia){
 const visitas=new Map();
 for(const o of m.programadas(lista,dia,dia)){
  if(!o.numero||o.cancelada||o.arquivada||m.encerradaERP(o)||m.interno(o))continue;
  for(const k of Array.isArray(o.equipe)?o.equipe:[]){
   // Aproveitar ID anterior e vínculo salvo. Não atribuir agenda por semelhança de nome.
   if(!m.ehIdPessoa(String(k).trim())&&!m.pessoaFixada(k))continue;
   const id=m.idPessoa(k);
   if(!id||m.idRepetido(id))continue;
   if(!visitas.has(id))visitas.set(id,new Set());
   visitas.get(id).add(o.numero);
  }
 }
 return visitas;
}
function presenca220(dia){
 const mapa=new Map();
 if(typeof presencaRH!=='function'||typeof pessoasRH!=='function'||typeof STORE==='undefined')return mapa;
 try{
  const rh=presencaRH(dia),fonte=typeof elencoRH==='function'?elencoRH():null;
  const visitas=typeof OPERACAO!=='undefined'&&typeof OPERACAO.programadas==='function'?
   agendaClassica220(OPERACAO,STORE.getAllOS?.()||[],dia):new Map();
  for(const p of pessoasRH()){
   if(!/^\d{6}$/.test(p?.id))continue;
   const ausente=rh.ausentes.some(a=>a.p?.id===p.id);
   const equipe=rh.presentes.some(a=>a.id===p.id);
   const estado=!fonte||!rh.sabeSituacao||!equipe&&!ausente?'Sem leitura de presença':ausente?'Indisponível no RH':'Sem ausência registrada';
   const foto=/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(p.foto||'')?p.foto:'';
   mapa.set(p.id,mapa.has(p.id)||p.ativo===false?null:{estado,foto,hoje:[...visitas.get(p.id)||[]]});
  }
 }catch{mapa.clear()}
 return mapa;
}
function escalaVisita220(v,grupos,pessoas){
 const equipe=grupos.get(v.equipeId),apoio=grupos.get(v.apoioId);
 const nomes=[],dados=v.escala?.pessoas||[];
 let mudou=!equipe||v.apoioId&&!apoio||!dados.length;
 for(const p of dados){
  const grupo=equipe?.pessoas?.includes(p.id)?equipe:apoio?.pessoas?.includes(p.id)?apoio:null;
  if(!grupo||p.equipeId&&p.equipeId!==grupo.id||!pessoas.get(p.id)||pessoas.get(p.id)?.nome!==p.nome)mudou=true;
  nomes.push((p.nome||'Sem nome')+(p.equipeId===v.apoioId&&v.apoioId?' (apoio)':''));
 }
 const dadosSaida=[v.escala?.lider&&'Líder da saída · '+v.escala.lider,nomes.length&&'Escala · '+nomes.join(', ')];
 return {mudou:!!mudou,html:dadosSaida.filter(Boolean).map(t=>'<small>'+h(t)+'</small>').join('')+
  (mudou?tag('Rever composição','gold'):'')};
}
function painelEquipes220(el,valido){
 const {s,ctx}=ui,dia=new Date(ctx.agora-10800000).toISOString().slice(0,10);
 const equipes=listaEquipes220(s,dia),rh=presenca220(dia),pessoas=new Map();
 for(const p of s.pessoas||[])pessoas.set(p.id,pessoas.has(p.id)||!p.ativo?null:p);
 const unicas=new Set(equipes.flatMap(e=>e.hoje.map(x=>x.v.id))),grupos=new Map(equipes.map(e=>[e.id,e]));
 const equipeHTML=e=>{
  const marca=vistas211.marca(by(s.elencoPCP211?.marcas,e.id));
  const membros=[...new Set(e.pessoas||[])].map(id=>{
   const p=pessoas.get(id),ficha=p&&rh.get(id);
   const nome=p?.nome||'Vínculo a confirmar';
   return '<div class="r220-pessoa">'+(ficha?.foto?'<img alt="" width="36" height="36" loading="lazy" src="'+h(ficha.foto)+'">':
    '<span aria-hidden="true">'+h(p?nome.split(/\s+/).map(t=>t[0]).slice(0,2).join('').toUpperCase():'?')+'</span>')+
    '<div><b>'+h(nome)+'</b>'+(id===e.liderPadraoId&&p?tag('Líder padrão','blue'):'')+
    '<small>'+h(ficha?.estado||'Sem leitura de presença')+'</small>'+
    (ficha?.hoje.length?'<small>Hoje no PCP clássico · '+ficha.hoje.map(k=>h('O.S. '+k)).join(' · ')+'</small>':'')+'</div></div>';
  }).join('');
  const escalas=e.servicos.map(({v})=>escalaVisita220(v,grupos,pessoas));
  const agenda=e.servicos.map(({o,v,apoio},i)=>'<li><strong>'+h('O.S. '+o.numero)+'</strong> · '+h(v.nome||'Serviço')+
   (apoio?' · Apoio':'')+(v.partida&&!v.retorno?' · Retorno pendente':'')+'<small>'+h([v.data===dia?'Hoje':dataCurta(v.data),[v.inicio,v.fim].filter(Boolean).join(' a '),v.escala?.veiculo].filter(Boolean).join(' · '))+'</small>'+escalas[i].html+'</li>').join('');
  const ocorrencia=e.incompleta||e.pessoas?.some(id=>!pessoas.get(id))||escalas.some(a=>a.mudou);
  return '<article class="r220-equipe"><div class="r220-nome">'+marca+'<div><h3>'+h(e.nome)+'</h3><small>'+
   h(e.hoje.length?e.hoje.length+' na agenda de hoje':'Sem saída planejada hoje')+'</small></div></div>'+
   (ocorrencia?tag('Verificar composição','gold'):'')+
   (e.servicos.some(x=>x.retornoPendente)?tag('Retorno pendente','gold'):'')+membros+
   (agenda?'<details><summary>Serviços no plano · '+e.servicos.length+'</summary><ul>'+agenda+'</ul></details>':'<small>Sem serviço em aberto no plano.</small>')+'</article>';
 };
 el.innerHTML='<div class="r220-links"><button type="button" aria-pressed="true" data-equipes220="escala">Escala e serviços</button><button type="button" aria-pressed="false" data-equipes220="ranking">Ranking</button></div>'+
  '<section data-escala220><div class="r220-cifras">'+caixa220('Equipes',equipes.length||'–',equipes.length?'Cadastro ativo':'Sem vínculo confirmado')+
  caixa220('Pessoas',equipes.length&&pessoas.size?new Set(equipes.flatMap(e=>e.pessoas||[]).filter(id=>pessoas.get(id))).size:'–','Vínculos únicos no RH')+
  caixa220('Saídas hoje',equipes.length?unicas.size:'–','Plano do quadro','azul')+'</div>'+
  '<p class="r220-nota">Uma saída com apoio conta uma vez. A agenda e as ausências registradas não confirmam disponibilidade ou entrega.</p>'+
  (equipes.length?'<div class="r220-equipes">'+equipes.map(equipeHTML).join('')+'</div>':avisoVazio('Nenhuma equipe ativa com vínculo confirmado nesta leitura.'))+
  '</section><section data-rank220 hidden></section>';
 const alvo=el.querySelector('[data-rank220]'),botoes=el.querySelectorAll('[data-equipes220]');
 for(const b of botoes)b.onclick=()=>{
  if(!valido())return;
  for(const a of botoes)a.setAttribute('aria-pressed',String(a===b));
  alvo.hidden=b.dataset.equipes220!=='ranking';
  el.querySelector('[data-escala220]').hidden=!alvo.hidden;
  if(!alvo.hidden&&!alvo.children.length){
   alvo.innerHTML=vistas211.painelRanking(ctx);
   vistas211.carregar(alvo,ctx,valido);
  }
 };
}
function painelSla220(el,valido,adiarLeitura=false){
 const {s,ctx}=ui,agora=ctx.agora,dia=new Date(agora-10800000).toISOString().slice(0,10);
 const mes=dia.slice(0,7),carteira=contar211(s,agora),op=operacao220(s);
 const grupos=[];
 const detalhe=(nome,linhas,linha,classe='')=>{
  if(!linhas?.length)return '<div class="r220-zero">'+h(nome)+'<b>'+(linhas?'0':'Sem dados')+'</b></div>';
  const i=grupos.push({linhas,linha})-1;
  return '<details class="r220-grupo '+classe+'" data-grupo220="'+i+'"><summary>'+h(nome)+'<b>'+linhas.length+'</b></summary><ul></ul></details>';
 };
 // Os totais são sempre completos. Montar a lista só ao abrir o grupo.
 const conectar=area=>{
  for(const d of area.querySelectorAll('[data-grupo220]')){
   const i=Number(d.dataset.grupo220),{linhas,linha}=grupos[i];grupos[i]=null;
   d.ontoggle=()=>{
    if(!d.open||!valido())return;
    d.ontoggle=null;
    d.querySelector('ul').innerHTML=linhas.map(linha).join('');
   };
  }
 };
 const linha=t=>'<li><b>'+h('O.S. '+t.o.numero+' · '+t.t.nome)+'</b><small>'+
  h([localDoCartao(s,t.t.setorId),t.t.motivo||estados[t.t.estado]||t.t.estado,t.t.estado==='fila'?'':Number.isFinite(t.espera)?tempo(t.espera)+' em espera':'Sem tempo registrado',
   t.t.estado==='fila'?'':t.medido?'Limite de '+t.horas+' h':'Sem régua válida'].filter(Boolean).join(' · '))+'</small>'+
  btn('Ver cartão','abrir-sla220',t.t.id,'fx-soft')+'</li>';
 const mubi=o=>'<li><b>'+h('O.S. '+o.numero)+'</b> · '+h(o.prazo?dataCurta(o.prazo):'Prazo em falta')+'</li>';
 const lista=faixa=>carteira?.linhas.filter(x=>x.faixa===faixa);
 const criticas=op.setores.filter(g=>g.fora);
 const p=carteira?.prazosEm;
 const cor=op.vencidas.length?'alerta':'';
 el.innerHTML='<div class="r220-cifras">'+caixa220('Atrasadas no Mubi',carteira?.atrasadas??'–','Pedidos',carteira?.atrasadas?'alerta':'')+
  caixa220('Prazo hoje',carteira?.hoje??'–','Pedidos')+caixa220('Espera excedida',op.vencidas.length,'Cartões com limite',cor)+'</div>'+
  '<section class="r220-secao"><h3>Compromissos do Mubi</h3><p class="r220-nota">'+h(p?'Prazos em '+data(p)+' · Brasília. Conclusões de produção vencidas ficam fora do atraso.':'Sem prazos atuais nesta leitura. Consulte de novo após a sincronização.')+'</p>'+
  detalhe('Atrasadas',carteira?.atrasadas!=null?lista('atrasadas'):null,mubi,'r220-atraso')+
  detalhe('Vencem hoje',p?lista('hoje'):null,mubi)+detalhe('Sem prazo',p?lista('sem'):null,mubi)+'</section>'+
  '<section class="r220-secao"><h3>Espera no setor</h3><p class="r220-nota">'+
  h(criticas.length?'Maior número de esperas acima do limite em '+localDoCartao(s,criticas[0].id)+' ('+criticas[0].fora+').':'Tempo de espera dos cartões acompanhados pelo PCP.')+
  ' O prazo da O.S. e o limite de espera são independentes.</p>'+
  detalhe('Acima do limite',op.vencidas,linha,'r220-atraso')+detalhe('Dentro do limite',op.dentro,linha)+
  detalhe('Sem limite ou tempo informado',op.semMeta,linha)+detalhe('Na fila do setor',op.fila,linha)+
  (op.setores.length?'<details class="r220-setores"><summary>Por setor</summary>'+op.setores.map(g=>detalhe(localDoCartao(s,g.id)+' · '+g.fora+' acima',g.itens,linha)).join('')+'</details>':'')+'</section>'+
  '<section class="r220-secao"><h3>Baixas no prazo · '+h(mes.slice(-2)+'/'+dia.slice(0,4))+'</h3>'+
  '<p class="r220-nota">Dias corridos entre previsão e baixa no ERP. Uma baixa não confirma entrega física. Sem prazo ou data válida, a O.S. fica fora do percentual.</p>'+
  '<div data-baixas220 aria-live="polite"></div></section>';
 conectar(el);
 const area=el.querySelector('[data-baixas220]');
 const saida=o=>'<li><b>'+h('O.S. '+o.numero)+'</b><small>'+h(o.ambigua?'Registros divergentes':
  'Prazo '+(o.previsao?dataCurta(o.previsao):'indisponível')+' · Baixa '+(o.data?dataCurta(o.data):'sem data')+
  (o.dias>0?' · '+o.dias+' d de atraso':'')+(!o.erp&&o.previsao?' · Prazo da ficha':''))+'</small></li>';
 let consultando=false,retornoConsulta="";
 const pintar=()=>{
  if(!valido())return;
  const pac=typeof STORE!=='undefined'&&STORE.entreguesMes?.(mes);
  let html='';
  if(!pac||!Array.isArray(pac.os)||pac.erro&&!pac.os.length||pac.mes&&pac.mes!==mes||typeof slaEntregas!=='function'){
   html='<p>'+h(consultando?'Consultando as baixas do mês…':'Sem leitura do mês. A pontualidade está indisponível.')+'</p>';
  }else{
   const m=baixas220(pac.os,STORE.getAllOS?.()||[],dia),r=m.sla;
   const parcial=pac.erro||pac.velho||!STORE.entreguesFresco?.(mes)||!Number.isFinite(Date.parse(pac.em));
   html='<div class="r220-cifras">'+caixa220('No prazo',r.pctEmDia===null?'–':r.pctEmDia.toLocaleString('pt-BR')+'%',r.emDia+' de '+r.comRegua+' comparáveis','azul')+
    caixa220('Atraso médio',r.mediaAtraso===null?'–':r.mediaAtraso.toLocaleString('pt-BR')+' d','Só baixas em atraso')+
    caixa220('Sem régua',r.semRegua,'Fora do cálculo')+'</div>'+
    '<p class="r220-nota">'+(parcial?'Leitura antiga ou incompleta. ':'')+h('ERP · '+(Number.isFinite(Date.parse(pac.em))?data(pac.em)+' · Brasília':'Sem horário de atualização')+(m.semNumero?' · '+m.semNumero+' registros sem número fora da conta':''))+'</p>'+
    detalhe('Baixas em atraso',m.atrasadas,saida,'r220-atraso')+detalhe('No prazo',m.noPrazo,saida)+detalhe('Sem régua',m.semRegua,saida);
  }
  area.innerHTML=html+(retornoConsulta?'<p class="r220-nota">'+h(retornoConsulta)+'</p>':'')+'<button type="button" class="fx-btn fx-soft" data-repetir220 '+(consultando?'disabled':'')+'>'+(consultando?'Consultando…':'Consultar baixas')+'</button>';
  conectar(area);
  area.querySelector('[data-repetir220]').onclick=()=>carregar(true);
 };
 async function carregar(manual=false){
  if(!valido()||consultando)return;
  consultando=true;retornoConsulta='';pintar();
  try{
   if(typeof STORE==='undefined'||navigator.onLine===false)retornoConsulta='Consulta indisponível. Confira a conexão.';
   else if(manual){
    const novo=await STORE.pullEntreguesMes?.(mes,true);
    if(!novo||novo.erro||novo.velho)retornoConsulta='Não foi possível confirmar a atualização das baixas.';
   }else await STORE.pullEntreguesLote?.([mes]);
  }catch{retornoConsulta='Não foi possível consultar as baixas agora.'}
  finally{consultando=false;pintar()}
 }
 const iniciar=()=>{
  if(!valido())return;
  if(typeof STORE!=='undefined'&&STORE.entreguesFresco?.(mes))pintar();else carregar();
 };
 if(adiarLeitura)return iniciar;
 iniciar();
}

let consultando=false,maisUma220=false,retomarTela220=null,abrindo220=false,fechouRede220=false;
let pausou220=false,temporizador220=0,ultimoSinal220=0;
function rede220(semRede){
 fechouRede220=semRede;
 const n=raiz?.querySelector?.('[data-rede220]');
 if(n)n.hidden=!semRede;
}
function mudouFonte220(a,b){
 return assinaturaFonte220(a)!==assinaturaFonte220(b);
}
function ativa220(){
 return !!(raiz&&!raiz.hidden&&!demo&&!dedicado&&modo!=='posto'&&credencial&&
  typeof AUTH!=='undefined'&&AUTH.cracha()===credencial&&typeof STATE!=='undefined'&&STATE.user&&
  !STATE.user.trocarSenha&&!document.getElementById('app')?.classList.contains('hidden'));
}
function agendar220(){
 if(!raiz||raiz.hidden||demo||navigator.onLine===false)return;
 // A segunda tentativa se limita à leitura que não terminou.
 if(consultando||abrindo220){maisUma220=true;return}
 clearTimeout(temporizador220);
 temporizador220=setTimeout(()=>{
  if(!raiz||raiz.hidden||navigator.onLine===false)return;
  if(consultando||abrindo220){maisUma220=true;return}
  if(ocupado){maisUma220=true;return}
  if(!ui.ctx){
   if(retomarTela220===geracao&&ativa220())abrirFluxo(false);
   return;
  }
  atualizarRemoto219();
 },90);
}
function drenar220(){
 if(!maisUma220||consultando||abrindo220||ocupado)return;
 maisUma220=false;agendar220();
}
function voltaAba220(){
 const agora=Date.now();
 if(document.hidden||!raiz||raiz.hidden||agora-ultimoSinal220<350)return;
 ultimoSinal220=agora;agendar220();
}
async function atualizarRemoto219(){
 if(!raiz||raiz.hidden||!ui.ctx||consultando||ocupado)return;
 if(expirar())return;
 if(!demo&&modo!=='posto'&&credencial!==AUTH.cracha()){limpar();raiz.hidden=true;return}
 const gen=geracao;consultando=true;
 const anterior=ui.s;
 try{
  const r=await request({op:'ler'});
  if(gen!==geracao||ocupado||!ui.s||raiz.hidden||ui.s!==anterior)return;
  if(r.ctx.id!==uid||r.s.empresa!==ui.s.empresa||(!demo&&modo!=='posto'&&credencial!==AUTH.cracha())){
   limpar();if(modo!=='posto')raiz.hidden=true;return;
  }
  if(r.s.versao<ui.s.versao){avisarRevisao();return}
  const mudou=r.s.versao>ui.s.versao||mudouFonte220(ui.s,r.s);
  const revogou=revogou220(ui,r);
  rede220(false);
  if(!revogou&&(rota==='central'||rota==='metricas')&&atualizarTV208(r)){if(mudou)avisarRevisao();return}
  if(!revogou&&(arrastando||raiz.querySelector('dialog').open||document.querySelector('dialog.fx-jpg.jp-view[open]'))){if(mudou)avisarRevisao();return}
  if(revogou||modo==='posto'||(!previa.length&&['quadro','carteira','metricas','setores','nova'].includes(rota))){
   if(!mudou&&!revogou&&!['quadro','metricas','tarefa'].includes(rota))return;
   if(revogou){window.PCPPranchas?.limpar?.();fechar();fimRapido220();voltaCartao220=null}
   const foco=document.activeElement,digitando=foco?.hasAttribute?.('data-busca219');
   if(!revogou&&!digitando&&((foco?.matches?.('input,textarea,select')&&raiz.contains(foco))||
      conteudo.querySelector('.pt211-tile[aria-expanded="true"]')||conteudo.querySelector('details.origens220[open]'))){
    if(mudou)avisarRevisao();
    return;
   }
   const manter=revogou?null:posicaoTela220();
   const range=digitando?[foco.selectionStart,foco.selectionEnd]:null;
   const dados=revogou?null:coletarFiltros220();
   aceitarVista(r);
   if(revogou&&(ui.ctx.design||!ui.ctx.posto&&!ui.ctx.pcp&&!ui.ctx.gestao)){rota='pranchas';filaSetor='';geral219=false}
   voltaLista220=dados;render();reporFiltros220(dados);reposicionar220(manter);
   if(range&&!revogou){const busca=raiz.querySelector('[data-busca219]');busca?.focus({preventScroll:true});busca?.setSelectionRange(...range)}
  }else if(mudou)avisarRevisao();
 }catch(e){
  if(gen!==geracao)return;
  if(e.status===403||e.status===401){limpar();if(modo!=='posto')raiz.hidden=true}
  else{rede220(true);aviso('Sem atualização. Aguarde a conexão para confirmar.')}
 }finally{consultando=false;drenar220()}
}
setInterval(atualizarRemoto219,30000);
window.addEventListener?.('online',agendar220);
window.addEventListener?.('offline',()=>{if(ui.ctx)rede220(true)});
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden)pausou220=true;
 else if(pausou220){pausou220=false;voltaAba220()}
});
window.addEventListener?.('pageshow',e=>{if(e.persisted)voltaAba220()});
function aceitarVista(r){aceitar(r);if(rota==='tarefa'&&!by(ui.s.tarefas,tid).id)rota='quadro'}
})();

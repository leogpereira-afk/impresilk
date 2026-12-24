// Estrutura administrativa versionada do PCP. Nenhuma gravação na origem ou nas O.S.
// Mapa de consulta, colunas do quadro e operações são conjuntos distintos.
// A configuração inicial preserva os identificadores públicos do fluxo v208.
import {complementos210,mapa210,compativel210} from './oficina210.mjs';
const colunasFixas=['comercial','pcp','impressao','serralheria','router','acabamento','uv','pintura','acm','acrilicos','corpo','montagem-letras','eletrica','letras','portas','compras','suprimentos','recebimento','expedicao','instalacao','externo','triagem','entrega','projetos','medicao','terceiro'];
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
const filasDoRoteiro=[
 ['medicao','Medição técnica'],['compras','Compras'],['recebimento','Recebimento'],
 ['acm','Fabricação de ACM'],['acrilicos','Acrílicos'],['corpo','Soldagem de letras'],
 ['montagem-letras','Montagem de letras'],['eletrica','Elétrica e testes'],
 ['expedicao','Expedição'],['entrega','Entrega'],['terceiro','Terceirização']
].map(([id,nome])=>({id,nome,planejamento:true}));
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
export const passosOficina=[
 ...complementos210.map(x=>[x.id,x.nome,x.operacao,x.setorId,x.uso]),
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
 ['portas','Montagem de portas e outros','Montar portas'],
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
 ['kit-campo','Kit de instalação','Preparar kit de instalação','expedicao'],
 ['apoio-os','Apoio da O.S.','Validar o apoio do serviço','pcp'],
 ['separar-item','Separação de material','Separar e identificar o material','suprimentos'],
 ['amostra','Amostra do brinde','Validar amostra','uv'],
 ['kit','Montar kits','Montar e identificar kits','uv']
].map(([id,nome,operacao,setorId=id,uso=''])=>({id,nome,operacao,setorId,uso}));
for(const op of passosOficina){
 if(['compras','recebimento','estoque','medicao','arte','amostra','terceiro','atendimento','planejar','criar','arte-final'].includes(op.id))op.preparacao=true;
}
const saidasOficina=[
 {id:'pronto',nome:'Pronto no setor',fim:[]},
 {id:'entrega',nome:'Entrega sem instalação',fim:[['expedicao','Embalar e conferir expedição'],['entrega','Confirmar entrega ao cliente']]},
 {id:'retirada',nome:'Retirada pelo cliente',fim:[['triagem','Aguardar retirada pelo cliente']]},
 {id:'instalacao',nome:'Instalação',fim:[['instalacao','Programar instalação'],['instalacao','Instalar no local'],['instalacao','Conferir instalação',true]]}
];

import {erroAvulsa213} from './roteiro213.mjs';
import {normalizarFichas,validarProdutos} from './produtos209.mjs';
const grupos=['setores','maquinas','processos','cards','estados'];
const categorias={setores:180,maquinas:240,processos:160,cards:180,estados:6};
const copiar=v=>structuredClone(v);
const lista=v=>Array.isArray(v)?v:[];
const unico=(a,id)=>a.filter(x=>x.id===id).length===1;
const ids=a=>new Set(a.map(x=>x.id));
const pega=(a,id)=>a.find(x=>x.id===id);
const usos={impressao:'impressao',recorte:'impressao',corte:'router',brindes:'uv'};
const partes=['item','quantidade','maquina','destino','motivo','tempo','jpg','componente'];
const rotulos=[
 ['prevista','Prevista','#64748b'],['fila','Liberada','#047857'],['espera','Em espera','#b45309'],
 ['retrabalho','Retrabalho','#be123c'],['concluida','Finalizada','#1d4ed8'],['cancelada','Cancelada','#64748b']
];
const planejadas=filasDoRoteiro.filter(f=>!pega(mapaEmpresa,f.id)).map(f=>({
 ...f,area:'Filas do roteiro',tipo:'Fila',descricao:'Destino de planejamento. Sem posto de execução.',
 nome:f.id==='corpo'?'Corpo de letra':f.id==='montagem-letras'?'Montagem de letras por posição':f.nome
}));
function processoInicial(p){
 const etapas=p.passos.map((k,i)=>{
  const op=pega(passosOficina,k);
  return {id:'e'+(i+1),nome:op.operacao,setor:op.setorId,operacao:k,maquina:'',
   componente:p.componentes?.[i]||'',depende:(p.depende?.[i]??(i?[i-1]:[])).map(j=>'e'+(j+1)),
   prazo:60,documento:'',responsavel:'',liberacao:'',retrabalho:'',tipoTinta:'',cor:'',opcional:false,conferencia:false};
 });
 return {id:'modelo-'+p.id,origem:p.id,nome:p.nome,ativo:true,familia:'',produto:'',material:'',
  acabamento:'',servico:'',tipoLetra:'',saida:'pronto',etapas};
}
const inicial={
 versao:0,
 setores:[...mapaEmpresa,...planejadas].map(({id,nome,area,tipo,descricao},i)=>({
  id,nome,grupo:area,tipo:tipo.toLowerCase(),ordem:i+1,ativo:true,mapa:i<mapaEmpresa.length,
  planejamento:colunasFixas.includes(id),cor:'',icone:'',apelido:'',descricao,
  responsavel:'',substituto:'',horario:'',prazo:0
 })),
 fichas:[],maquinas:[],processos:[...trajetos,...paralelosOficina].map(processoInicial),
 cards:[{id:'padrao',nome:'Padrão do quadro',ativo:true,setor:'',operacao:'',maquina:'',produto:'',
  perfil:'todos',cor:'',campos:partes,destaque:'',checklist:'',obrigatorios:[],etiqueta:'',prioridade:false}],
 estados:rotulos.map(([id,nome,cor],i)=>({id,nome,cor,ordem:i+1,visivel:true,motivos:'',alerta:0})),
 operacoes:passosOficina,saidas:saidasOficina
};
export function organizacao210(cat){return mapa210(cat,inicial.setores)}
export function base(){return copiar(inicial)}
const publicado=s=>s.estrutura?.ativa||inicial;
const versao=s=>s.estrutura?.versao??0;
export function catalogo(s){return {...copiar(publicado(s)),operacoes:copiar(passosOficina),versao:versao(s)}}
export function rascunho(s){return s.estrutura?.rascunho?{...copiar(s.estrutura.rascunho),operacoes:copiar(passosOficina),versao:versao(s)}:null}
function exigir(ok,msg,status=400){
 if(!ok)throw Object.assign(new Error(msg),{status});
}
function objeto(o,campos){
 exigir(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>campos.includes(k)),
  'Cadastro inválido ou com campos não permitidos.');
}
function texto(v='',max=120,obrigatorio=false){
 exigir(typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>{}]/.test(v),
  'Use texto simples de até '+max+' caracteres.');
 exigir(!obrigatorio||v.trim(),'Preencha os campos obrigatórios.');
 return v.trim();
}
function chave(v){
 exigir(typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(v)&&!(v in Object.prototype),
  'Identificador inválido.');
 return v;
}
const nome=v=>texto(v,120,true);
const ref=v=>v===undefined||v===''?'':chave(v);
const normal=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
function bool(v=false){exigir(typeof v==='boolean','Opção inválida.');return v}
function selecao(v,a){exigir(a.includes(v),'Opção não reconhecida.');return v}
function num(v=0){
 if(v==='')return 0;
 exigir(Number.isSafeInteger(v)&&v>=0&&v<=1e7,'Informe um número inteiro não negativo.');
 return v;
}
function medida(v=''){
 if(v==='')return '';
 exigir((typeof v==='number'||typeof v==='string'&&/^\d+(?:[.,]\d+)?$/.test(v)),'Medida inválida.');
 const n=Number(String(v).replace(',','.'));
 exigir(Number.isFinite(n)&&n>=0&&n<=1e9,'Confirme as medidas da máquina.');return n;
}
function cor(v=''){
 exigir(typeof v==='string'&&(!v||/^#[0-9a-f]{6}$/i.test(v)),'Use uma cor hexadecimal com seis dígitos.');
 return v;
}
function escolhas(v,max){
 exigir(Array.isArray(v)&&v.length<=max&&new Set(v).size===v.length,'Confira a lista. Há repetições ou excesso de opções.');
 return v.map(chave);
}
function validar(obj,conhecidos){
 objeto(obj,Object.keys(conhecidos));return conhecidos;
}
function setor(x){
 return validar(x,{id:chave(x.id),nome:nome(x.nome),grupo:nome(x.grupo),tipo:selecao(x.tipo,['setor','fila']),
  ordem:num(x.ordem),ativo:bool(x.ativo??true),mapa:bool(x.mapa),planejamento:bool(x.planejamento),
  cor:cor(x.cor),icone:texto(x.icone,40),apelido:texto(x.apelido),descricao:texto(x.descricao,400),
  responsavel:ref(x.responsavel),substituto:ref(x.substituto),horario:texto(x.horario),prazo:num(x.prazo)});
}
function maquina(x){
 return validar(x,{id:chave(x.id),nome:nome(x.nome),setor:chave(x.setor),ativo:bool(x.ativo??true),
  patrimonio:texto(x.patrimonio),modelo:texto(x.modelo),operacao:nome(x.operacao),material:texto(x.material),
  largura:medida(x.largura),espessura:medida(x.espessura),perfil:texto(x.perfil),capacidade:medida(x.capacidade),
  turno:texto(x.turno),manutencao:bool(x.manutencao),alternativa:ref(x.alternativa)});
}
function etapa(x){
 exigir(x&&typeof x==='object','Etapa inválida.');
 return validar(x,{id:chave(x.id),nome:nome(x.nome),setor:chave(x.setor),operacao:chave(x.operacao),
  maquina:ref(x.maquina),componente:texto(x.componente),depende:escolhas(x.depende,15),prazo:num(x.prazo),
  documento:texto(x.documento),responsavel:ref(x.responsavel),liberacao:texto(x.liberacao,400),
  retrabalho:ref(x.retrabalho),tipoTinta:texto(x.tipoTinta),cor:texto(x.cor),opcional:bool(x.opcional),
  conferencia:bool(x.conferencia)});
}
function processo(x){
 exigir(Array.isArray(x.etapas)&&x.etapas.length>=1&&x.etapas.length<=16,
  'Inclua entre uma e dezesseis etapas no processo.');
 return validar(x,{id:chave(x.id),origem:pega(inicial.processos,x.id)?.origem||'',nome:nome(x.nome),
  ativo:bool(x.ativo??true),familia:texto(x.familia),produto:texto(x.produto),material:texto(x.material),
  acabamento:texto(x.acabamento),servico:texto(x.servico),tipoLetra:texto(x.tipoLetra),
  saida:selecao(x.saida,saidasOficina.map(a=>a.id)),etapas:x.etapas.map(etapa)});
}
function card(x){
 return validar(x,{id:chave(x.id),nome:nome(x.nome),ativo:bool(x.ativo??true),setor:ref(x.setor),
  operacao:ref(x.operacao),maquina:ref(x.maquina),produto:texto(x.produto),
  perfil:selecao(x.perfil,['todos','pcp','posto','gestao','tv']),cor:cor(x.cor),
  campos:escolhas(x.campos,partes.length),destaque:ref(x.destaque),checklist:texto(x.checklist,800),
  obrigatorios:escolhas(x.obrigatorios??[],partes.length),etiqueta:texto(x.etiqueta),prioridade:bool(x.prioridade)});
}
function estado(x){
 return validar(x,{id:chave(x.id),nome:nome(x.nome),ordem:num(x.ordem),cor:cor(x.cor),
  visivel:bool(x.visivel??true),motivos:texto(x.motivos,800),alerta:num(x.alerta)});
}
const validarGrupo={setores:setor,maquinas:maquina,processos:processo,cards:card,estados:estado};
function normalizar(cat,s){
 objeto(cat,Object.keys(inicial));
 const out=base(),todos=new Set();
 out.fichas=normalizarFichas(s.baseProdutos209,cat.fichas,passosOficina);
 for(const grupo of grupos){
  const a=cat[grupo];
  exigir(Array.isArray(a)&&a.length<=categorias[grupo],'Lista de '+grupo+' ausente ou acima do limite.');
  out[grupo]=a.map(x=>{
   exigir(x&&typeof x==='object','Cadastro inválido.');
   const id=chave(x.id);
   exigir(!todos.has(id),'Identificador duplicado.');todos.add(id);
   exigir(pega(inicial[grupo],id)||grupo!=='estados'&&/^cfg-[A-Za-z0-9]/.test(id),'Não altere identificadores do sistema.');
   return validarGrupo[grupo](x);
  });
  exigir(inicial[grupo].every(x=>pega(out[grupo],x.id)),'Mantenha os cadastros de origem. É possível inativar sem apagar o histórico.');
 }
 return out;
}

function usoDe(s,antes,depois){
 const uso=Object.create(null),registros=new Map();
 for(const g of grupos)for(const x of [...antes[g],...depois[g]])registros.set(x.id,x);
 const tarefas=lista(s.tarefas),ordens=lista(s.os);
 const encerradas=new Set(ordens.filter(o=>o.encerrada).map(o=>o.id));
 const relacionadas=new Map();
 for(const t of tarefas){
  for(const k of [t.setorId,t.maquinaId,t.maquinaPlanejadaId,t.maquinaPrevista,t.maquinaPrevistaId,t.processoId,t.cardId,t.estado].filter(Boolean)){
   if(!relacionadas.has(k))relacionadas.set(k,new Set());
   relacionadas.get(k).add(t);
  }
 }
 for(const [id,x] of registros){
  const alvos=[id,x.patrimonio].filter(Boolean),tem=k=>alvos.includes(k);
  const refe=o=>!!o&&(tem(o.id)||tem(o.setorId)||tem(o.maquinaId)||tem(o.maquinaPlanejadaId)||tem(o.recurso)||lista(o.setores).some(tem));
  const etapas=[...new Set(alvos.flatMap(k=>[...relacionadas.get(k)||[]]))];
  const os=new Set(etapas.map(t=>t.osId).filter(Boolean));
  const abertas=new Set(etapas.filter(t=>!encerradas.has(t.osId)&&!['concluida','cancelada'].includes(t.estado)).map(t=>t.osId||t.id));
  const antigas=t=>lista(t.passagens).some(refe)||lista(t.movimentos).some(m=>refe(m)||tem(m.origem)||tem(m.destino));
  const passadas=tarefas.filter(antigas);
  for(const t of passadas)if(t.osId)os.add(t.osId);
  for(const o of ordens){
   const processo=lista(o.caminhos).some(c=>c.modelo209?.id===id||c.processoId===id||c.modelo===id||c.modeloId===id||x.origem&&c.paralelo===x.origem);
   const visual=s.visuais209?.[o.visual209];
   if(processo||lista(visual?.cards).some(m=>m.id===id||tem(m.maquina)||tem(m.setor)))os.add(o.id);
   if(processo&&!o.encerrada)abertas.add(o.id);
  }
  const deps=ids(etapas),pessoas=new Set();
  const permissoes=[...lista(s.acessos),...lista(s.qualificacoes),...lista(s.aprovadores)].filter(a=>refe(a)||deps.has(a.tarefaId));
  for(const t of [...etapas,...permissoes])if(t.pessoaId)pessoas.add(t.pessoaId);
  for(const p of lista(s.pessoas))if(p.setorId===id||lista(p.setores).includes(id))pessoas.add(p.id);
  for(const p of [x.responsavel,x.substituto])if(p)pessoas.add(p);
  const maquinas=new Set();
  for(const m of [...lista(s.maquinas),...lista(s.recursos)])if(lista(m.setores).includes(id))maquinas.add(m.id);
  for(const m of depois.maquinas)if(m.setor===id||m.alternativa===id)maquinas.add(m.patrimonio||m.id);
  const modelo=m=>m.setor===id||m.maquina===id;
  const modelos=depois.cards.filter(modelo).length+depois.processos.filter(p=>p.etapas.some(modelo)||pega(saidasOficina,p.saida).fim.some(([k])=>k===id)).length;
  const historico=passadas.length+lista(s.agenda208).filter(refe).length+lista(s.historico).filter(h=>refe(h)||tem(h.origem)||tem(h.destino)).length;
  const documentos=lista(s.pranchas).filter(a=>refe(a)||lista(a.tarefas).some(k=>deps.has(k))).length;
  uso[id]={os:os.size,abertas:abertas.size,etapas:etapas.length,
   dependencias:tarefas.reduce((n,t)=>n+lista(t.dependencias).filter(k=>deps.has(k)).length,0),
   maquinas:maquinas.size,funcionarios:pessoas.size,aparelhos:lista(s.terminais).filter(refe).length,
   permissoes:permissoes.length,modelos,relatorios:lista(s.relatorios).filter(refe).length,
   historico,documentos};
 }
 return uso;
}
const regraPessoa=(s,id)=>!id||unico(lista(s.pessoas),id)&&pega(s.pessoas,id).ativo;
function conferirProcesso(s,p,cat,aviso){
 const anteriores=new Map(),ancestrais=new Map(),tarefas=new Set();
 const falha=msg=>aviso(p.nome+' · '+msg);
 const avulsa=erroAvulsa213(p.etapas.map(e=>e.operacao),p.saida);
 if(avulsa)falha(avulsa);
 const dado=v=>v.length<=80&&!/[\u0000-\u001f]/.test(v);
 if(p.tipoLetra&&(!dado(p.tipoLetra)||!p.etapas.some(e=>['corpo','montagem-letras','soldagem','montar-letras','pintura'].includes(e.operacao))))
  falha('Confira o tipo de letra e inclua a operação correspondente.');
 for(const [i,e] of p.etapas.entries()){
  const op=pega(passosOficina,e.operacao),alvo=pega(cat.setores,e.setor),m=pega(cat.maquinas,e.maquina);
  const erro=msg=>falha(e.nome+' · '+msg);
  if(anteriores.has(e.id))erro('ID de etapa repetido.');
  if(!op)erro('Operação não reconhecida.');
  if((e.tipoTinta||e.cor)&&(e.operacao!=='pintura'||!e.tipoTinta||!e.cor||!dado(e.tipoTinta)||!dado(e.cor)))
   erro('Informe o tipo de tinta e a cor só para pintura, com até 80 caracteres por campo.');
  if(!alvo||p.ativo&&(!alvo.ativo||!alvo.planejamento))erro('Confirme o setor e a exibição no planejamento.');
  if(op&&op.setorId!==e.setor&&!e.setor.startsWith('cfg-'))erro('Operação incompatível com o setor.');
  if(m&&e.operacao==='cartela'&&!compativel210(e.operacao,pega(s.maquinas||[],m.patrimonio)||m))erro('Confira a Nina Cut na etapa de cartela.');
  if(e.maquina&&(!m||m.setor!==e.setor||!op?.uso||m.operacao!==op.uso||p.ativo&&!m.ativo))erro('Máquina incompatível com a operação ou setor.');
  if(p.ativo&&!regraPessoa(s,e.responsavel))erro('Responsável sem vínculo ativo no RH.');
  const pais=new Set();
  for(const d of e.depende){
   if(!anteriores.has(d)){erro('Ciclo ou dependência inválida. A etapa necessária precisa vir antes.');continue}
   pais.add(d);for(const k of ancestrais.get(d))pais.add(k);
  }
  if(e.retrabalho&&e.retrabalho!==e.id&&!pais.has(e.retrabalho))erro('O retrabalho deve voltar à própria etapa ou a uma etapa de origem.');
  if(e.opcional&&(e.conferencia||i===p.etapas.length-1))erro('Conferência ou etapa final não pode ser opcional.');
  if(i===p.etapas.length-1){
   if(op?.preparacao)erro('O roteiro precisa terminar com produção antes da conferência.');
   if(pais.size!==i)erro('Reúna todos os componentes antes da conferência final.');
  }
  const k=JSON.stringify([e.operacao,e.setor,normal(e.nome),normal(e.componente)]);
  if(tarefas.has(k))erro('Etapa duplicada. Diferencie os componentes.');
  tarefas.add(k);anteriores.set(e.id,e);ancestrais.set(e.id,pais);
 }
 for(const [k] of pega(saidasOficina,p.saida).fim){
  const d=pega(cat.setores,k);
  if(p.ativo&&(!d?.ativo||!d.planejamento))falha('A saída requer o destino '+(d?.nome||k)+'.');
 }
}
// O JSONB do servidor pode devolver as chaves de cada objeto em outra ordem.
const comparar=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function avaliar(s,cat){
 const antes=publicado(s),uso=usoDe(s,antes,cat),problemas=new Set(),exclusoes=[];
 let alteracoes=0;
 const aviso=msg=>problemas.add(msg);
 alteracoes+=validarProdutos(s,antes,cat,aviso);
 for(const g of grupos){
  const nomes=new Set();
  for(const x of cat[g]){
   const ant=pega(antes[g],x.id);
   if(comparar(ant)!==comparar(x))alteracoes++;
   const k=normal(x.nome);
   if(nomes.has(k)&&g!=='maquinas')aviso(x.nome+' · Nome duplicado.');
   nomes.add(k);
   if(!ant)continue;
   const retirado=ant.ativo&&!x.ativo||g==='setores'&&ant.planejamento&&!x.planejamento;
   if(uso[x.id].abertas&&(retirado||g==='maquinas'&&(ant.setor!==x.setor||ant.operacao!==x.operacao)))
    aviso(x.nome+' · Conclua ou reprograme as O.S. abertas antes de retirar este cadastro.');
   if(g==='maquinas'&&ant.patrimonio&&ant.patrimonio!==x.patrimonio)aviso(x.nome+' · Mantenha o ID de Patrimônio. Cadastre a outra máquina separadamente.');
   if(g==='setores'&&ant.tipo!==x.tipo&&(pega(inicial.setores,x.id)||uso[x.id].os))aviso(x.nome+' · Mantenha o tipo de cadastro de origem ou com histórico.');
  }
  for(const ant of antes[g])if(!pega(cat[g],ant.id)){
   alteracoes++;exclusoes.push(ant.nome);
   if(Object.values(uso[ant.id]).some(Boolean)||ant.patrimonio)
    aviso(ant.nome+' · Há uso, histórico ou vínculo externo. Inative sem excluir.');
  }
 }
 for(const x of cat.setores){
  if(x.responsavel&&x.responsavel===x.substituto)aviso(x.nome+' · Selecione um substituto diferente.');
  if(x.ativo&&(!regraPessoa(s,x.responsavel)||!regraPessoa(s,x.substituto)))aviso(x.nome+' · Confira os responsáveis no RH.');
 }
 const patrimonios=new Set(),previstas=new Set();
 for(const m of cat.maquinas){
  const setor=pega(cat.setores,m.setor);
  if(!setor||m.ativo&&!setor.ativo)aviso(m.nome+' · O setor da máquina está ausente ou inativo.');
  if(m.patrimonio){
   const ativos=lista(s.maquinas).filter(a=>a.id===m.patrimonio);
   if(patrimonios.has(m.patrimonio))aviso(m.nome+' · Patrimônio duplicado.');
   patrimonios.add(m.patrimonio);
   if(ativos.length!==1){
    if(m.ativo||pega(antes.maquinas,m.id)?.patrimonio!==m.patrimonio)aviso(m.nome+' · Patrimônio ausente ou ambíguo.');
   }else if(ativos[0].uso!==m.operacao||usos[m.operacao]!==m.setor)
    aviso(m.nome+' · Setor ou operação incompatível com o Patrimônio.');
  }else{
   const k=JSON.stringify([m.setor,normal(m.nome)]);
   if(previstas.has(k))aviso(m.nome+' · Diferencie as máquinas previstas no setor.');
   previstas.add(k);
  }
  if(m.alternativa){
   const a=pega(cat.maquinas,m.alternativa);
   if(!a||a.id===m.id||a.setor!==m.setor||m.operacao!==a.operacao||m.ativo&&!a.ativo)aviso(m.nome+' · Confira a máquina alternativa.');
  }
 }
 for(const p of cat.processos)conferirProcesso(s,p,cat,aviso);
 const escopos=new Set();
 for(const c of cat.cards){
  const setor=pega(cat.setores,c.setor),op=pega(passosOficina,c.operacao),m=pega(cat.maquinas,c.maquina);
  if(c.setor&&(!setor||c.ativo&&!setor.ativo)||c.operacao&&!op||c.maquina&&(!m||c.ativo&&!m.ativo))
   aviso(c.nome+' · Confira os vínculos do modelo de card.');
  if(c.setor&&m&&m.setor!==c.setor||op&&m&&op.uso!==m.operacao||op&&c.setor&&op.setorId!==c.setor&&!c.setor.startsWith('cfg-'))
   aviso(c.nome+' · Filtros de card incompatíveis.');
  if(c.campos.some(k=>!partes.includes(k))||c.obrigatorios.some(k=>!c.campos.includes(k))||c.destaque&&!c.campos.includes(c.destaque))
   aviso(c.nome+' · Confira os campos visíveis, obrigatórios e em destaque.');
  if(c.id==='padrao'&&(!c.ativo||c.setor||c.operacao||c.maquina||c.produto||c.perfil!=='todos'))aviso('Mantenha o card padrão disponível a todos os perfis.');
  const k=JSON.stringify([c.setor,c.operacao,c.maquina,normal(c.produto),c.perfil]);
  if(c.ativo&&escopos.has(k))aviso(c.nome+' · Existe outro modelo ativo com os mesmos filtros.');
  if(c.ativo)escopos.add(k);
 }
 if(!cat.estados.some(e=>e.visivel))aviso('Mantenha ao menos um estado visível.');
 return {uso,problemas:[...problemas],alteracoes,exclusoes};
}
export function impacto(s,cat=rascunho(s)||catalogo(s)){
 try{return avaliar(s,normalizar(cat,s))}
 catch(e){
  if(!e.status)throw e;
  return {uso:usoDe(s,publicado(s),publicado(s)),problemas:[e.message],alteracoes:0,exclusoes:[]};
 }
}

// A revisão é compartilhada pelo rascunho e pela configuração ativa. O motor externo
// serializa a transação da empresa e trata o reenvio pelo identificador do evento.
export function alterarEstrutura(s,c,perfil,agora=perfil?.agora){
 exigir(perfil?.gestao===true&&!perfil.posto&&!perfil.terminalId&&typeof perfil.id==='string'&&
  /^\d{6}$/.test(perfil.id)&&regraPessoa(s,perfil.id),'Somente a gestão com acesso pessoal ativo pode configurar o PCP.',403);
 exigir(Number.isSafeInteger(agora)&&agora>0,'Horário do servidor indisponível.');
 exigir(Number.isSafeInteger(c?.versao)&&c.versao===versao(s),'A estrutura mudou. Atualize e confira a revisão mais recente.',409);
 const v=c.versao+1,historico=[...lista(s.estrutura?.historico)];
 const motivo=texto(c.motivo,400);
 let ativa=publicado(s),proxima=s.estrutura?.rascunho||null;
 if(!historico.length)historico.push({versao:0,autor:'Sistema',por:'',em:agora,motivo:'Estrutura original',acao:'estrutura.inicial',catalogo:base()});
 switch(c.tipo){
  case 'estrutura.salvar':
   proxima=normalizar(c.catalogo,s);
   break;
  case 'estrutura.ativar':{
   exigir(proxima,'Salve o rascunho antes de ativar.');
   exigir(c.confirmar===true,'Confirme o impacto das mudanças antes de ativar.');
   const candidata=normalizar(proxima,s);
   const {problemas,alteracoes}=avaliar(s,candidata);
   exigir(!problemas.length,problemas[0]);
   exigir(alteracoes>0,'Não há mudanças para ativar.');
   ativa={...candidata,versao:v};proxima=null;
   break;
  }
  case 'estrutura.descartar':
   exigir(proxima,'Não há rascunho para descartar.');proxima=null;break;
  case 'estrutura.restaurar':{
   exigir(!proxima,'Descarte ou ative o rascunho antes de restaurar.');
   const anterior=historico.find(h=>h.versao===c.revisao&&h.catalogo);
   exigir(anterior,'Revisão de configuração indisponível.');
   proxima=normalizar(anterior.catalogo,s);break;
  }
  default:exigir(false,'Comando de estrutura desconhecido.');
 }
 if(proxima)proxima={...proxima,versao:v};
 historico.push({versao:v,autor:perfil.nome||perfil.id,por:perfil.id,em:agora,motivo,acao:c.tipo,
  ...(c.tipo==='estrutura.restaurar'?{revisao:c.revisao}:{}),
  ...(c.tipo==='estrutura.ativar'?{catalogo:copiar(ativa)}:{})});
 s.estrutura={versao:v,ativa:copiar(ativa),rascunho:proxima,historico};
 return impacto(s);
}

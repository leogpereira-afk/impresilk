'use strict';
// Exemplos fictícios e isolados. Nenhuma conexão com o ERP ou com a produção.
const test=require('node:test'), A=require('node:assert/strict');
const {ficha,mesmaFicha,contextoItem208}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {juntar,normalizarFichas,resolverProdutos}=require('../supabase/functions/pcp-sync/produtos209.mjs');
const {base,impacto,catalogo,rascunho}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const {aplicar,perfil,vazio,visao,tempos}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {avaliarRoteiro,impactoRoteiro,ordenarRoteiro}=require('../supabase/functions/pcp-sync/pcp-planejamento.mjs');

const PL='000001',ADM='000002',OP='000003',QA='000004';
const osId='ordem-teste',itemId='folha',empresa='oficina-ficticia';
const planejador={id:PL,papel:'pcp',nome:'Plano'};
const gestor={id:ADM,papel:'admin',nome:'Gestão'};
const origem=(campos={},extra={})=>({
 id:'local-id',erpId:'mubi-id',registro:{numero:'TESTE-A',cliente:'Exemplo',
 itens:[{uid:itemId,descricao:'Porta teste',qtde:'4',produto:'Peça de ensaio',modelo:'Porta B 4.0',...campos}],
 ...extra}
});
const pedido=(campos,extra)=>ficha(origem(campos,extra),empresa);
function setor(piloto=false){
 const s=vazio(empresa);s.piloto=piloto;
 s.os=[{...pedido(),id:osId,liberada:false}];
 s.pessoas=[PL,ADM,OP,QA].map(id=>({id,nome:'Pessoa fictícia '+id,ativo:true}));
 s.terminais=[{id:'posto-teste',setores:['acabamento'],ate:99999}];
 s.acessos=[{pessoaId:OP,setorId:'acabamento',executar:true},{pessoaId:QA,setorId:'acabamento',conferir:true}];
 return s;
}
function contexto(s,u=planejador){
 const agora=10000+s.versao*100;
 return typeof u==='string'?perfil(s,{id:u},agora,s.terminais[0]):perfil(s,u,agora);
}
function fazer(s,tipo,d={},u){
 return aplicar(s,{tipo,evento:crypto.randomUUID(),versaoFluxo:s.versao,osId,...d},contexto(s,u));
}
function recusar(s,fn,erro){
 const antes=structuredClone(s);
 A.throws(fn,erro);A.deepEqual(s,antes);
}
const nome=(grupo)=>(titulo,fn)=>test('V210 · '+grupo+' · '+titulo,fn);
const mubi=nome('Mubi');
mubi('Cliente sem referência de ERP não recebe metadados de instalação por aproximação',()=>{
 const local=origem({modelo:'modelo local'},{tipo:'externo'});delete local.erpId;
 const p=ficha(local,empresa);
 A.equal(p.itens[0].contexto,undefined);A.equal(p.itens[0].qtd,4);
});
mubi('Quantidade decimal não inteira impede criar O.S. mesmo com produto e modelo preenchidos',()=>{
 const s=setor(true);s.os=[];s.pedidos=[pedido({qtde:'0.75'})];
 recusar(s,()=>fazer(s,'os.abrir',{pedidoId:'local-id'}),/origem/);
});
mubi('Duas linhas com mesma descrição são preservadas por UID e não se somam',()=>{
 const o=origem();const l=o.registro.itens[0];
 o.registro.itens.push({...l,uid:'segunda',qtde:'3'});
 const p=ficha(o,empresa);
 A.equal(p.bloqueada,false);A.deepEqual(p.itens.map(i=>[i.id,i.qtd]),[[itemId,4],['segunda',3]]);
});
mubi('Dois modelos com o mesmo UID impedem criar a ordem, inclusive se um tiver outra medida',()=>{
 const o=origem();o.registro.itens.push({...o.registro.itens[0],modelo:'Modelo C',medidas:'30 x 40'});
 A.equal(ficha(o,empresa).bloqueada,true);
});
mubi('O identificador de um item com zeros à esquerda não é convertido em posição',()=>{
 const p=pedido({uid:'0007',item:'7',id:'outro'});
 A.equal(p.itens[0].id,'0007');A.equal(mesmaFicha(p,pedido({uid:'7'})),false);
});
mubi('Uma ordem cancelada depois da abertura perde a correspondência mesmo que os itens não mudem',()=>{
 const anterior=pedido(),hoje=pedido({},{statusERP:'CANCELADA'});
 A.equal(mesmaFicha(hoje,anterior),false);
});
mubi('Prazo negociado prevalece sobre a previsão antiga',()=>{
 const p=pedido({},{prazoCombinado:'2027-05-18T10:30:00Z',previsaoEntrega:'2027-05-12'});
 A.equal(p.prazo,'2027-05-18');
 A.equal(mesmaFicha(p,pedido({},{prazoCombinado:'2027-05-18'})),true);
});
mubi('Uma data de instalação impossível é omitida, sem perder a indicação de turno',()=>{
 const c=contextoItem208({instalacao:{data:'2027-02-29',hora:'00:00',periodo:'Manhã'}},{});
 A.deepEqual([c.data,c.hora,c.periodo],['','','Manhã']);
});
mubi('Uma data bissexta e o último minuto do dia preservam o agendamento local',()=>{
 const c=contextoItem208({instalacao:{data:'2028-02-29',hora:'23:59',periodo:'Horário'}},{});
 A.deepEqual([c.data,c.hora,c.periodo],['2028-02-29','23:59','Horário']);
});
mubi('A opção inválida fica fora da seleção do item e a linha válida conserva o índice de origem',()=>{
 const alt={linha:4,produto:'Porta',modelo:'B'};
 const p=pedido({alternativas:[{...alt,linha:0},{...alt,linha:'1'},{...alt,modelo:''},alt]});
 A.deepEqual(p.itens[0].contexto.alternativas,[alt]);
});
mubi('Reordenar as opções de uma linha ambígua não bloqueia a ficha',()=>{
 const a={linha:1,produto:'Peça',modelo:'B'},b={...a,linha:2,modelo:'A'};
 A.equal(mesmaFicha(pedido({alternativas:[a,b]}),pedido({alternativas:[b,a]})),true);
});
mubi('Transformar a linha em pendente impede reutilizar a associação anterior',()=>{
 A.equal(mesmaFicha(pedido({motivoVinculo:'Revisar agrupamento'}),pedido()),false);
});
mubi('Identidade de outra empresa nunca confere, mesmo com número e cliente iguais',()=>{
 A.equal(mesmaFicha(ficha(origem(),'outra-oficina'),pedido()),false);
});
mubi('Ao abrir uma ordem a projeção exclui informações financeiras e contato do produto',()=>{
 const s=setor(true);s.os=[];s.pedidos=[pedido({preco:17,valorTotal:68,contato:'fictício'},{telefone:'Exemplo',margem:'interna'})];
 const depois=fazer(s,'os.abrir',{pedidoId:'local-id'});
 A.doesNotMatch(JSON.stringify(depois.os),/preco|valorTotal|telefone|margem|contato/);
 A.equal(depois.os[0].itens[0].contexto.produto,'Peça de ensaio');
});
mubi('Reenvio da abertura é idempotente e outro evento não cria cópia paralela',()=>{
 const s=setor(true);s.os=[];s.pedidos=[pedido()];
 const dados={pedidoId:'local-id',evento:'evento-origem',versaoFluxo:0};
 const aberto=fazer(s,'os.abrir',dados);
 A.strictEqual(fazer(aberto,'os.abrir',dados),aberto);
 recusar(aberto,()=>fazer(aberto,'os.abrir',{pedidoId:'local-id'}),/já está/);
 A.equal(aberto.os.length,1);A.equal(aberto.historico.length,1);
});

const cat=nome('Catálogo');
const produto=(extra={})=>({id:'T1',p:'ref-teste',pagina:2,produto:'Peça de ensaio',modelo:'Porta B 4.0',
 grupo:'Portas',familia:'Teste',fonte:'ativo',ativo:true,opcao:'',tipo:'Fabricação',processo:'Montagem',processoId:'',
 antes:'Conferir o vão',fim:'Testar encaixe',passos:['portas'],roteiro:['Preparar','Montar'],revisar:'',...extra});
function plano(){
 const s=setor(true);s.baseProdutos209=[produto()];s.pedidos=[pedido()];return s;
}
const ops=base().operacoes;
const normal=(...edicoes)=>normalizarFichas([produto()],edicoes,ops);
const caminho=(s,d={})=>fazer(s,'os.caminho',{passos:['portas'],itemId,saida:'pronto',catalogoId:'T1',catalogoVersao:0,...d});
cat('O mesmo nome em modelo diferente não vincula uma ordem por semelhança',()=>{
 const {resolver}=resolverProdutos(plano());
 A.equal(resolver(pedido({modelo:'Porta B 4.01'}).itens[0]).id,undefined);
});
cat('Dois códigos associados ao mesmo par oferecem uma escolha única por hipótese, sem desempate automático',()=>{
 const s=plano();s.baseProdutos209.push(produto({id:'T2'}),produto({id:'T3',ativo:false}));
 const v=resolverProdutos(s).resolver(pedido().itens[0]);
 A.equal(v.id,undefined);A.deepEqual(v.candidatos,['T1','T2']);
});
cat('Desativar o par na edição ativa retira o vínculo sem remover a base original',()=>{
 const s=plano();s.estrutura={ativa:{fichas:[produto({ativo:false})]}};
 A.equal(resolverProdutos(s).resolver(pedido().itens[0]).id,undefined);
 A.equal(s.baseProdutos209[0].ativo,true);
});
cat('Acervo, estudo e guia não liberam serviço ao faltar o produto ativo',()=>{
 const s=plano();s.baseProdutos209=['guia','estudo','acervo'].map(fonte=>produto({id:fonte,fonte,passos:[]}));
 const r=resolverProdutos(s);A.equal(r.lista.length,3);A.deepEqual(r.resolver(pedido().itens[0]).candidatos,[]);
});
cat('Uma ficha criada pelo PCP é visível sem perder o código das anteriores',()=>{
 const original=produto(),nova=produto({id:'cfg-prod-folha',produto:'Folha extra',pagina:9});
 const editada=normal(nova)[0],lista=juntar([original],[editada]);
 A.deepEqual(lista.map(p=>p.id),['T1','cfg-prod-folha']);A.equal(editada.pagina,0);
});
cat('O agrupamento aceita maiúsculas e espaços sem confundir dígitos',()=>{
 const {resolver}=resolverProdutos(plano());
 A.equal(resolver(pedido({produto:' PEÇA  de ensaio ',modelo:'porta B   4.0 '}).itens[0]).id,'T1');
 A.equal(resolver(pedido({modelo:'Porta B 40'}).itens[0]).id,undefined);
});
cat('Edição guarda página e referência originais e remove espaços dos campos',()=>{
 const f=normal(produto({familia:' Montagem  ',p:'alterada',pagina:300,roteiro:[' Ajustar ']}))[0];
 A.deepEqual([f.familia,f.p,f.pagina,f.roteiro],['Montagem','ref-teste',2,['Ajustar']]);
});
cat('Duas edições simultâneas da mesma ficha não sobrescrevem uma à outra no lote',()=>{
 A.throws(()=>normal(produto(),produto({fim:'Outra revisão'})),/repetido/);
});
cat('Uma preparação sem operação produtiva não forma um roteiro inteiro',()=>{
 A.throws(()=>normal(produto({passos:['portas','estoque']})),/produtiva/);
});
cat('Um estudo não se transforma em ficha de execução pelo vínculo com um processo',()=>{
 A.throws(()=>normal(produto({id:'cfg-prod-estudo',fonte:'estudo',passos:[],processoId:'modelo-portas'})),/não geram/);
});
cat('Uma instrução de produto não aceita marcação HTML na saída',()=>{
 A.throws(()=>normal(produto({fim:'<b>fim</b>'})),/campos/);
});
cat('Uma ficha com operação desativada acusa conflito na simulação',()=>{
 const s=plano(),c=base();c.setores.find(x=>x.id===ops.find(o=>o.id==='portas').setorId).ativo=false;
 A.match(impacto(s,c).problemas.join(' '),/setor/i);
});
cat('Um caso de vinil em porta não avança sem decisão de imprimir ou recortar',()=>{
 const s=plano();s.baseProdutos209[0].roteiro=['Impressão ou recorte do vinil','Montar'];
 recusar(s,()=>caminho(s),/vinil/);
 const ok=caminho(s,{passos:['recorte','portas']});
 A.equal(ok.tarefas[0].usoRecurso,'recorte');A.equal(ok.os[0].caminhos[0].ficha209.id,'T1');
});
cat('Uma escolha manual fora das opções do item não substitui sua referência',()=>{
 const s=plano();s.baseProdutos209.push(produto({id:'T2',modelo:'Outro'}));
 const p=s.pedidos[0]=pedido({motivoVinculo:'Dúvida',alternativas:[{linha:1,produto:'Peça de ensaio',modelo:'Outro'}]});
 s.os[0]={...p,id:osId};
 recusar(s,()=>caminho(s,{confirmarCatalogo:true}),e=>e.status===409);
});
cat('O plano arquiva o roteiro do catálogo correspondente ao item e não cria uma segunda O.S.',()=>{
 const s=plano();s.pedidos=[pedido()];const p=caminho(s);
 A.equal(p.os.length,1);A.equal(p.os[0].caminhos.length,1);
 A.equal(p.os[0].caminhos[0].ficha209.modelo,'Porta B 4.0');
 A.deepEqual(p.os[0].caminhos[0].ficha209.roteiro,['Preparar','Montar']);
 A.equal(p.os[0].liberada,false);
});

function atividade(chave,extra={}){
 return {chave,itemId,nome:'Op. '+chave,setorId:'acabamento',qtd:4,grupo:'',...extra};
}
const liberar=s=>fazer(s,'os.liberar',{comercial:true,tecnica:true,diretoria:true,dossie:true,medicao:true});
const serie=(etapas,s=setor())=>fazer(s,'os.roteiro',{etapas});
function lote(){
 let s=serie([atividade('revisar',{lote:'01 a 04'}),atividade('conferir',{conferencia:true,dependencias:['revisar']})]);
 s=fazer(s,'atribuir',{id:s.tarefas[0].id,pessoaId:OP});
 s=fazer(s,'atribuir',{id:s.tarefas[1].id,pessoaId:QA});
 return liberar(s);
}
function reter(qtd=2){
 const s=lote();return fazer(s,'retrabalho',{id:s.tarefas[0].id,qtd},OP);
}
function corrigido(){
 const s=reter(),id=s.tarefas[0].id;
 const r=fazer(s,'corrigir',{id,causa:'Ajuste de recorte',restanteConferido:true,unidades:'1 4'});
 return fazer(r,'finalizar',{id},OP);
}

const grafo=nome('Roteiro');
const porta=()=>[
 {id:'receber',concluida:true},
 {id:'pintar',dependeDe:['cortar']},
 {id:'cortar',dependeDe:['receber'],concluida:true},
 {id:'imprimir',dependeDe:['receber']},
 {id:'montar',dependeDe:['pintar','imprimir']},
 {id:'conferir',dependeDe:['montar']}
];
grafo('A montagem de uma porta aguarda pintura e impressão mesmo que o corte esteja pronto',()=>{
 const r=avaliarRoteiro(porta());
 A.deepEqual(r.disponiveis,['pintar','imprimir']);A.deepEqual(r.previstas,['montar','conferir']);
});
grafo('Um lote de tinta em falta bloqueia só o ramo afetado',()=>{
 const etapas=porta();etapas[1].impedimentos=['Sem tinta'];
 const r=avaliarRoteiro(etapas);
 A.deepEqual(r.retidas,['pintar']);A.deepEqual(r.disponiveis,['imprimir']);
});
grafo('Uma conferência marcada pronta fora de ordem não satisfaz a cadeia',()=>{
 const etapas=porta();etapas[5].concluida=true;etapas.push({id:'retirada',dependeDe:['conferir']});
 const r=avaliarRoteiro(etapas);
 A.ok(!r.concluidas.includes('conferir'));A.ok(r.previstas.includes('retirada'));
});
grafo('A revisão simultânea de duas frentes alcança a montagem e conferência uma vez',()=>{
 const r=impactoRoteiro(porta(),['imprimir','pintar']);
 A.deepEqual(r.afetadas,['pintar','imprimir','montar','conferir']);A.deepEqual(r.preservadas,['receber','cortar']);
});
grafo('Uma montagem que já consumiu o adesivo impede a reversão simples da impressão',()=>{
 const etapas=porta();etapas[4].consumiu=true;
 A.equal(impactoRoteiro(etapas,['imprimir']).reversaoSimples,false);
});
grafo('A posição do card na entrada não prevalece sobre as dependências',()=>{
 const etapas=porta().reverse(),antes=structuredClone(etapas);
 const ordem=ordenarRoteiro(etapas);
 A.equal(ordem[0],'receber');A.equal(ordem.at(-1),'conferir');
 for(const e of etapas)for(const d of e.dependeDe||[])A.ok(ordem.indexOf(d)<ordem.indexOf(e.id));
 A.deepEqual(etapas,antes);
});
grafo('Um ciclo de replanejamento aponta os envolvidos sem imputar erro à conferência',()=>{
 const etapas=porta();etapas[2].dependeDe=['montar'];
 A.throws(()=>ordenarRoteiro(etapas),e=>e.ciclo?.includes('montar')&&!e.ciclo.includes('conferir')&&e.ciclo.at(-1)===e.ciclo[0]);
});
grafo('O vínculo de tarefa com etapa de outra O.S. não entra no histórico',()=>{
 const s=serie([atividade('base')]);s.os.push({...pedido(),id:'segunda'});
 const etapas=[atividade('final',{dependencias:[s.tarefas[0].id]})];
 recusar(s,()=>fazer(s,'os.roteiro',{etapas,osId:'segunda'}),/outra O.S./);
});
grafo('O servidor rejeita um ciclo criado ao editar uma rota antes da liberação',()=>{
 const s=serie([atividade('x'),atividade('y',{dependencias:['x']})]);
 recusar(s,()=>fazer(s,'os.dependencias',{id:s.tarefas[0].id,dependencias:[s.tarefas[1].id]}),/Ciclo/);
});
grafo('Não se exclui o componente de uma montagem enquanto houver consumo planejado',()=>{
 const s=serie([atividade('x'),atividade('y',{dependencias:['x']})]);
 recusar(s,()=>fazer(s,'os.retirar',{id:s.tarefas[0].id}),/dependências/);
});
grafo('Dois serviços com a mesma chave não passam por uma única revisão',()=>{
 const s=setor();recusar(s,()=>serie([atividade('x'),atividade('x',{nome:'Outra'})],s),/repetida/);
});
grafo('Uma porta feita com quatro peças não permite lote planejado de cinco',()=>{
 const s=setor();recusar(s,()=>serie([atividade('montagem',{setorId:'portas',qtd:5})],s),/Quantidade/);
});
grafo('Etapas futuras não recebem tempo de espera enquanto o primeiro setor está em fila',()=>{
 const s=lote();A.equal(s.tarefas[1].estado,'prevista');
 const t=contexto(s).agora;A.ok(tempos(s.tarefas[0],t).setor>0);A.equal(tempos(s.tarefas[1],t).setor,0);
});
grafo('Entre o fim da operação e o início da conferência não há tempo duplicado',()=>{
 const s=lote(),id=s.tarefas[0].id;
 const pronto=fazer(s,'finalizar',{id},OP);
 const [op,conf]=pronto.tarefas;
 A.equal(conf.estado,'fila');A.equal(op.passagens[0].saida,conf.passagens[0].entrada);
 A.equal(tempos(op,50000).setor+tempos(conf,50000).setor,50000-op.passagens[0].entrada);
});
grafo('Uma retenção de matéria prima não impede a liberação de um item independente',()=>{
 let s=setor();s.os[0].itens.push({id:'extra',qtd:4,nome:'Item independente'});
 s=liberar(serie([atividade('porta'),atividade('painel',{itemId:'extra'})],s));
 s=fazer(s,'reter',{id:s.tarefas[0].id,motivo:'Perfil ausente'});
 A.deepEqual(s.tarefas.map(t=>t.estado),['espera','fila']);
 s=fazer(s,'liberar',{id:s.tarefas[0].id});
 A.equal(tempos(s.tarefas[0],contexto(s).agora).acumulada,100);
 A.equal(tempos(s.tarefas[1],contexto(s).agora).acumulada,0);
});

const qa=nome('Retrabalho e conferência');
qa('Uma abertura parcial conserva o lote e não presume responsabilidade',()=>{
 const s=reter(),t=s.tarefas[0];
 A.equal(t.estado,'retrabalho');A.equal(t.qtd,4);A.equal(t.retrabalho.qtd,2);
 A.equal(t.retrabalho.por,OP);A.equal(t.retrabalho.causa,'A apurar');
});
qa('Reenviar o mesmo pedido de retrabalho não duplica a ocorrência nem o histórico',()=>{
 const s=lote(),d={id:s.tarefas[0].id,evento:'acao-no-posto',qtd:1,versaoFluxo:s.versao};
 const r=fazer(s,'retrabalho',d,OP),nova=fazer(r,'retrabalho',d,OP);
 A.strictEqual(nova,r);A.equal(nova.historico.filter(h=>h.acao==='retrabalho').length,1);
});
qa('O posto não envia quantidade maior que o próprio lote',()=>{
 const s=lote();recusar(s,()=>fazer(s,'retrabalho',{id:s.tarefas[0].id,qtd:5},OP),/Quantidade/);
});
qa('Repetir a mesma posição não cobre uma ocorrência de duas peças',()=>{
 const s=reter();
 recusar(s,()=>fazer(s,'corrigir',{id:s.tarefas[0].id,causa:'Ajuste',restanteConferido:true,unidades:'1,1'}),/posição distinta/);
});
qa('O PCP precisa conferir o restante do lote antes da correção parcial',()=>{
 const s=reter();
 recusar(s,()=>fazer(s,'corrigir',{id:s.tarefas[0].id,causa:'Revisão',unidades:'2 3'}),/restante/);
});
qa('A origem de um defeito não pode ser uma tarefa de outra ordem',()=>{
 const s=reter(4);s.os.push({...pedido(),id:'outra'});
 s.tarefas.push({...structuredClone(s.tarefas[0]),id:'externa',osId:'outra'});
 recusar(s,()=>fazer(s,'corrigir',{id:s.tarefas[0].id,causa:'Ajuste',origem:'externa'}),/fora desta ordem/);
});
qa('Ao refazer duas posições o restante não volta à fila e há duas passagens',()=>{
 const s=corrigido(),t=s.tarefas[0];
 A.equal(t.refazer,2);A.equal(t.passagens.length,2);
 const oc=t.passagens[0].ocorrencia;
 A.equal(oc.posicao,'1 4');A.equal(oc.restanteConferido,2);A.equal(oc.analista,PL);
 A.equal(s.tarefas[1].estado,'prevista');A.equal(t.corrigido.por,OP);
});
qa('O autor da correção não pode assumir a reinspeção passando a atuar no planejamento',()=>{
 const s=corrigido();
 recusar(s,()=>fazer(s,'reconferir',{id:s.tarefas[0].id},{id:OP,papel:'pcp'}),/outra pessoa/);
});
qa('A reinspeção independente registra ambos os autores e libera somente a conferência',()=>{
 const s=corrigido(),r=fazer(s,'reconferir',{id:s.tarefas[0].id});
 const [op,conf]=r.tarefas;
 A.equal(op.reinspecao.por,PL);A.equal(op.por,OP);A.equal(op.pendente,false);A.equal(op.refazer,0);
 A.equal(conf.estado,'fila');A.ok(!r.os[0].encerrada);
});
qa('O aceite exige execução, reinspeção, conferência completa e devoluções confirmadas',()=>{
 let s=corrigido();
 s=fazer(s,'reconferir',{id:s.tarefas[0].id});
 s=fazer(s,'finalizar',{id:s.tarefas[1].id},QA);
 recusar(s,()=>fazer(s,'os.fechar',{aceite:true}),/devoluções/);
 const fechado=fazer(s,'os.fechar',{aceite:true,devolucoes:true});
 A.equal(fechado.os[0].aceiteFinal.por,PL);A.ok(fechado.os[0].encerrada);
});

const conf=nome('Acesso e configuração');
conf('O posto não herda a função de gestão do usuário que também opera uma máquina',()=>{
 const s=lote(),p=perfil(s,{id:OP,papel:'admin',planejaTambem:true},12000,s.terminais[0]);
 A.equal(p.gestao,false);A.equal(p.pcp,false);A.deepEqual(p.executar,[s.tarefas[0].id]);A.deepEqual(p.conferir,[]);
});
conf('O responsável pela conferência só vê a peça após a execução',()=>{
 const s=lote(),r=fazer(s,'finalizar',{id:s.tarefas[0].id},OP);
 A.deepEqual(contexto(s,QA).tarefas,[]);A.deepEqual(contexto(r,QA).conferir,[s.tarefas[1].id]);
});
conf('O posto não recebe contato, cliente ou ficha de configuração junto da tarefa',()=>{
 const s=lote();s.os[0].contato='interna';
 const v=visao(s,contexto(s,OP)).s;
 A.ok(v.os.length);A.equal(v.os[0].cliente,undefined);A.equal(v.os[0].contato,undefined);
 A.equal(v.central209,undefined);A.equal(v.os[0].itens[0].contexto,undefined);
});
conf('A revogação do posto invalida um comando pendente com contexto antigo',()=>{
 const s=lote(),ctx=contexto(s,OP);s.terminais[0].revogado=true;
 recusar(s,()=>aplicar(s,{tipo:'finalizar',evento:'pendente-de-rede',id:s.tarefas[0].id,versaoFluxo:s.versao},ctx),e=>e.status===403);
});
conf('O escopo de uma tarefa específica não libera outro card do mesmo setor',()=>{
 const s=lote();s.acessos[0].tarefaId='outra';
 A.deepEqual(contexto(s,OP).executar,[]);
});
conf('A permissão vence no início do instante limite',()=>{
 const s=lote();s.acessos[0].ate=10100;
 A.throws(()=>perfil(s,{id:OP},10100,s.terminais[0]),e=>e.status===403);
});
function salvar(){
 const s=plano(),c=base();c.fichas=[produto({modelo:'Porta revisada'})];
 return fazer(s,'estrutura.salvar',{catalogo:c,versao:0},gestor);
}
conf('Editar uma cópia de leitura do rascunho não altera a versão gravada',()=>{
 const s=salvar();const d=rascunho(s);d.fichas[0].modelo='Modificado fora da tela';
 A.equal(rascunho(s).fichas[0].modelo,'Porta revisada');A.equal(catalogo(s).fichas.length,0);
});
conf('Descartar o rascunho preserva o catálogo original e registra autor e horário',()=>{
 const s=salvar(),r=fazer(s,'estrutura.descartar',{versao:1},gestor);
 A.equal(rascunho(r),null);A.equal(resolverProdutos(r).resolver(pedido().itens[0]).id,'T1');
 const h=r.estrutura.historico.at(-1);A.equal(h.por,ADM);A.equal(h.em,contexto(s,gestor).agora);
});
conf('Uma aba desatualizada não ativa o rascunho de outra revisão mesmo com o quadro atualizado',()=>{
 const s=salvar();recusar(s,()=>fazer(s,'estrutura.ativar',{versao:0,confirmar:true},gestor),e=>e.status===409);
});
conf('Desligamento do gestor entre o rascunho e a ativação impede a gravação',()=>{
 const s=salvar(),ctx=contexto(s,gestor);s.pessoas.find(p=>p.id===ADM).ativo=false;
 recusar(s,()=>aplicar(s,{tipo:'estrutura.ativar',evento:'tentativa-ativar',versaoFluxo:s.versao,versao:1,confirmar:true},ctx),e=>e.status===403);
});

qa('A mudança da identidade no Mubi trava a reinspeção de uma correção em andamento',()=>{
 const s=corrigido();s.os[0].bloqueada=true;
 recusar(s,()=>fazer(s,'reconferir',{id:s.tarefas[0].id}),e=>e.status===409);
 A.equal(s.tarefas[0].pendente,true);A.equal(s.tarefas[1].estado,'prevista');
});

const oficina=nome('Operações integradas');
function fabrica(){
 const s=setor(true);
 s.setores=s.setores.filter(x=>['impressao','acabamento'].includes(x.id));
 s.estrutura={ativa:{...base(),versao:2}};
 s.maquinas=[
  {id:'m-nina',nome:'Ninacut',uso:'recorte'},
  {id:'m-plot',nome:'NovaCut AKCN-59 CCD-CS',uso:'recorte'},
  {id:'m-imp',nome:'Impressora de ensaio',uso:'impressao'}
 ].map(m=>({...m,setores:['impressao'],disponivel:true}));
 return s;
}
const rotear=(passos,saida='pronto',detalhes,s=fabrica())=>fazer(s,'os.caminho',{itemId,passos,saida,detalhes});
const ver=s=>visao(s,contexto(s)).s;
oficina('As áreas do quadro não concedem execução em novos postos',()=>{
 const s=fabrica(),lista=ver(s).oficina210;
 A.equal(new Set(lista.map(x=>x.id)).size,18);A.equal(lista.length,18);
 A.deepEqual(s.setores.map(k=>k.id).sort(),['acabamento','impressao']);
 A.equal(lista.filter(k=>k.filas.includes('portas')).length,1);
});
oficina('Renomear o setor de portas preserva o caminho, os IDs e a fila de ferragens',()=>{
 const s=fabrica();s.estrutura.ativa.setores.find(k=>k.id==='portas').nome='Conjuntos de ensaio';
 const r=ver(rotear(['ferragens','ajuste-portas'],'pronto',undefined,s));
 A.equal(r.oficina210.find(x=>x.id==='portas').nome,'Conjuntos de ensaio');
 A.equal(r.tarefas[0].area210,'portas');A.deepEqual(r.tarefas[1].dependencias,[r.tarefas[0].id]);
});
oficina('Uma porta sob encomenda pode seguir da usinagem até a retirada sem montagem de letras',()=>{
 const v=ver(rotear(['router','portas','ferragens','ajuste-portas'],'retirada'));
 A.deepEqual(v.tarefas.slice(0,4).map(t=>t.area210),['router','portas','portas','portas']);
 A.equal(v.tarefas.at(-1).area210,'expedicao');A.equal(v.tarefas.at(-1).saida,'retirada');
});
oficina('Montagens especiais têm fila própria e não recebem autorização do posto de acabamento',()=>{
 const s=liberar(rotear(['outros-conjuntos']));
 const t=ver(s).tarefas[0];
 A.equal(t.area210,'portas');A.equal(t.estado,'espera');
 A.deepEqual(contexto(s,OP).tarefas,[]);A.ok(!s.os[0].encerrada);
});
oficina('A conferência de instalação não se confunde com a execução de montagem em campo',()=>{
 const s=rotear(['portas','ajuste-portas'],'instalacao'),fim=ver(s).tarefas.slice(-3);
 A.deepEqual(fim.map(t=>t.area210),['instalacao','instalacao','conferencia']);
 A.equal(fim[2].conferencia,true);A.deepEqual(fim[2].dependencias,[fim[1].id]);A.deepEqual(s.visitas,[]);
});
oficina('Compra, recebimento e estoque compartilham o mesmo departamento, mantendo as ações identificáveis',()=>{
 const v=ver(rotear(['compras','recebimento','estoque','portas']));
 A.deepEqual(v.tarefas.slice(0,3).map(t=>t.area210),['suprimentos','suprimentos','suprimentos']);
 A.deepEqual(v.tarefas.slice(0,3).map(t=>t.operacao209),['compras','recebimento','estoque']);
});
oficina('O percurso do atendimento à arte-final distingue PCP e criação antes de imprimir',()=>{
 const v=ver(rotear(['atendimento','planejar','criar','arte-final','impressao']));
 A.deepEqual(v.tarefas.slice(0,5).map(t=>t.area210),['comercial','pcp','projetos','projetos','impressao']);
 A.equal(v.tarefas[4].usoRecurso,'impressao');A.equal(v.tarefas[4].estado,'prevista');
});
oficina('Soldagem, montagem de letras e iluminação são distinguíveis nas ordens com IDs legados',()=>{
 const v=ver(rotear(['soldagem','montar-letras','eletrica','teste-eletrico']));
 A.deepEqual(v.tarefas.slice(0,4).map(t=>t.area210),['corpo','montagem-letras','letras','letras']);
});
oficina('Corte e preparo de acrílico são etapas diferentes de dobrar e polir',()=>{
 const v=ver(rotear(['acrilico','dobrar-acrilico','polir-acrilico','letras']));
 A.deepEqual(v.tarefas.slice(0,4).map(t=>t.area210),['router','acrilicos','acrilicos','letras']);
 A.equal(v.tarefas[0].usoRecurso,'corte');
});
oficina('A personalização do brinde mantém o kit no setor e envia a embalagem à expedição',()=>{
 const v=ver(rotear(['uv','kit','embalagem']));
 A.deepEqual(v.tarefas.slice(0,3).map(t=>t.area210),['uv','uv','expedicao']);
 A.equal(v.tarefas[0].usoRecurso,'brindes');
});
oficina('A plotter e a Nina Cut aparecem no planejamento com funções de recorte diferentes',()=>{
 const v=ver(fabrica());
 const grupos=Object.fromEntries(v.filas209.map(m=>[m.id,m.grupo210]));
 A.equal(grupos['m-plot'],'plotter');A.equal(grupos['m-nina'],'nina');A.equal(grupos['m-imp'],'');
});
oficina('O planejamento conserva as máquinas nas duas operações de recorte, sem iniciar trabalho',()=>{
 const passos=['impressao','meio-corte','cartela'];
 const detalhes=passos.map((passo,i)=>({passo,maquina:['m-imp','m-plot','m-nina'][i]}));
 const s=rotear(passos,'retirada',detalhes);
 const filas=s.tarefas.slice(0,3);
 A.deepEqual(filas.map(t=>t.maquinaPlanejadaId),['m-imp','m-plot','m-nina']);
 A.ok(filas.every(t=>t.estado==='prevista'&&!t.pessoaId&&!t.maquinaId&&t.passagens.length===0));
 A.deepEqual(filas[2].dependencias,[filas[1].id]);A.equal(s.os[0].caminhos.length,1);
});
oficina('Uma cartela não aceita a plotter como substituta da Nina Cut por uso genérico de recorte',()=>{
 const s=fabrica();
 recusar(s,()=>rotear(['cartela'],'pronto',[{passo:'cartela',maquina:'m-plot'}],s),/Nina Cut/);
});
oficina('Redistribuir uma cartela planejada respeita a compatibilidade da fila e preserva a primeira escolha',()=>{
 const s=rotear(['cartela'],'pronto',[{passo:'cartela',maquina:'m-nina'}]);
 recusar(s,()=>fazer(s,'distribuir',{id:s.tarefas[0].id,origem:'impressao',anterior:'m-nina',destino:'m-plot',planejar:true,compatibilidade:true}),/Nina Cut/);
});
oficina('A laminação faz o card sair da impressão e voltar para recorte no mesmo item',()=>{
 const r=ver(rotear(['impressao','laminacao','contorno','corte-total','mascara']));
 A.deepEqual(r.tarefas.slice(0,5).map(t=>t.area210),['impressao','acabamento','impressao','impressao','acabamento']);
 A.ok(r.tarefas.every(t=>t.itemId===itemId&&t.qtd===4));A.equal(r.os.length,1);
});
oficina('O acabamento de lona separa as operações mesmo na mesma fila funcional',()=>{
 const passos=['impressao','refile','solda-lona','ilhos','bastao'];
 const r=ver(rotear(passos,'entrega'));
 A.deepEqual(r.tarefas.slice(0,5).map(t=>t.operacao209),passos);
 A.ok(r.tarefas.slice(1,5).every(t=>t.area210==='acabamento'));
 A.equal(new Set(r.tarefas.map(t=>t.id)).size,r.tarefas.length);
});

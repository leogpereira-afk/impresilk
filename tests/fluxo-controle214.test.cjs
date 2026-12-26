'use strict';
// Planos fictícios criados pelo próprio motor. Nenhum acesso a serviço externo.
const test=require('node:test'),A=require('node:assert/strict');
const {controle214}=require('../supabase/functions/pcp-sync/controle214.mjs');
const {resumoSaidas208,comandoSaidas208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const pre=['cliente','local','produto','equipe','kit','seguranca'];
const pos=['projeto','acabamento','funcionamento','limpeza','fotos','aceite'];
const avaliacao={pos,qualidade:4,retorno:false};
function cenario(){
 const s={piloto:true,empresa:'teste',os:[{id:'os1',empresa:'teste',liberada:true,
  itens:[{id:'item',nome:'Placa',qtd:8}],caminhos:[{itemId:'item',saida:'instalacao'}]}],
  tarefas:[{id:'t1',osId:'os1',itemId:'item',conferencia:true,estado:'concluida'}],
  pessoas:[{id:'p1',nome:'Pessoa',ativo:true}],equipes:[{id:'e',nome:'Equipe',pessoas:['p1']}],
  veiculos:[{id:'v',nome:'Veículo',disponivel:true,lugares:2}],ferramentas:[{id:'f',nome:'Kit'}],
  visitas:[],evidencias:[],eventos:[],historico:[]};
 const ctx={id:'planejador',pcp:true,agora:1800000000000};
 const planejar=(dados={})=>{
  comandoSaidas208(s,{tipo:'saida.planejar',osId:'os1',itemId:'item',qtd:4,data:'2027-01-25',
   inicio:'10:00',fim:'12:00',local:'Local fictício',equipeId:'e',veiculoId:'v',pessoas:['p1'],
   liderId:'p1',motoristaId:'p1',ferramentaIds:['f'],...dados},ctx);
  return s.saidas208.at(-1);
 };
 const v=planejar();
 const registrar=(tipo,dados={},autor=ctx,rever)=>controle214(s,
  {tipo:'controle214.'+tipo,osId:'os1',itemId:'item',id:v.id,...dados},autor,resumoSaidas208(s),rever);
 const terminar=()=>{registrar('salvar',{pre});registrar('iniciar');ctx.agora+=480000;registrar('terminar')};
 return {s,v,ctx,registrar,terminar,planejar};
}
test('Acompanhamento · só PCP no piloto, O.S. e item corretos, plano único e ativo',()=>{
 const {s,v,ctx,registrar}=cenario(),salvar=()=>registrar('salvar',{pre});
 for(const dados of [{pcp:false,gestao:true},{posto:true},{id:''},{agora:NaN}]){
  A.throws(()=>registrar('salvar',{pre},{...ctx,...dados}),{status:403});
 }
 s.piloto=false;A.throws(salvar,{status:403});s.piloto=true;
 for(const dados of [{osId:'outra'},{itemId:'outro'},{id:'desconhecido'}])A.throws(()=>registrar('salvar',{...dados,pre}));
 for(const mudanca of [{cancelada:true},{destino:'entrega'},{simulacao:false},{total:9},{nome:'Outro'}]){
  s.saidas208=[{...v,...mudanca}];A.throws(salvar,{status:409});
 }
 s.saidas208=[v,v];A.throws(salvar);s.saidas208=[v];
 for(const campo of ['bloqueada','cancelada','finalizadaEm','encerrada']){
  s.os[0][campo]=true;A.throws(salvar);delete s.os[0][campo];
 }
 s.os[0].empresa='outra';A.throws(salvar);A.equal(s.controles214,undefined);
});
test('Acompanhamento · início depende das seis verificações salvas, do saldo, da produção e dos recursos no servidor',()=>{
 const {s,ctx,registrar}=cenario();
 const iniciar=()=>registrar('iniciar',{pre,pronta:true,materiaisPendentes:0,excesso:false});
 for(const extra of [{pre:['cliente','cliente']},{pre:['projeto']},{pre:'cliente'},{pre,nota:'z'.repeat(241)}])A.throws(()=>registrar('salvar',extra));
 A.throws(iniciar);registrar('salvar',{pre:pre.slice(1)});A.throws(iniciar);
 registrar('salvar',{pre});A.equal(s.controles214.length,1);
 s.tarefas[0].revisar=true;A.throws(iniciar,/produção/);s.tarefas[0].revisar=false;
 s.compras208=[{linhas:[{osId:'os1',itemId:'item',necessaria:2,separada:1}]}];
 A.throws(iniciar,/materiais/);s.compras208=[];
 s.tarefas[0].materialId='m';s.materiais=[{id:'m',tarefaId:'t1',nome:'Perfil',reservado:1,demanda:2}];
 A.throws(iniciar,/reserva dos materiais/);s.materiais[0].reservado=2;
 s.visitas=[{osId:'os1',tarefas:['tarefa-inexistente']}];A.throws(iniciar,/saldo/);s.visitas=[];
 A.throws(()=>registrar('iniciar',{},ctx,()=>['Veículo em manutenção.']),/Veículo/);
 A.equal(s.controles214[0].inicio,undefined);
 registrar('iniciar',{},ctx,()=>[]);A.throws(iniciar);A.throws(()=>registrar('salvar',{pre}));
});
test('Acompanhamento · usa o relógio e a identidade do servidor, mantendo visitas, produção e simulação intactas',()=>{
 const {s,v,ctx,registrar}=cenario(),base=structuredClone(s),agora=ctx.agora;
 const forjado={em:1,por:'outro'};
 A.throws(()=>registrar('terminar'));A.throws(()=>registrar('avaliar',avaliacao));
 A.deepEqual(registrar('salvar',{pre,nota:'  Portaria avisada ',inicio:forjado,antes:forjado}),{alvo:v.id,osId:'os1'});
 A.equal(s.controles214[0].inicio,undefined);A.equal(s.controles214[0].fim,undefined);
 registrar('iniciar',{inicio:forjado});A.throws(()=>registrar('avaliar',avaliacao));
 A.throws(()=>registrar('terminar',{},{...ctx,agora:agora-1}));
 ctx.agora+=900000;ctx.id='outro-pcp';registrar('terminar',{fim:forjado});A.throws(()=>registrar('terminar'));
 registrar('avaliar',{...avaliacao,notaPos:'Conferido',aprovado:true,pontos:80,depois:forjado});
 const {controles214,...resto}=s;
 A.deepEqual(resto,base);
 const inicio={em:agora,por:'planejador'},fim={em:agora+900000,por:'outro-pcp'};
 A.deepEqual(controles214,[{id:v.id,osId:'os1',itemId:'item',pre,notaPre:'Portaria avisada',antes:inicio,inicio,fim,
  pos,qualidade:4,retorno:false,notaPos:'Conferido',depois:fim}]);
 A.equal(controles214[0].fim.em-controles214[0].inicio.em,900000);
});
test('Acompanhamento · registra nota baixa e pendências sem aprovação automática e exige justificativa de retorno',()=>{
 const {s,terminar,registrar}=cenario();terminar();
 const avaliar=x=>registrar('avaliar',{...avaliacao,...x});
 for(const qualidade of [0,2.5,6,'4',null])A.throws(()=>avaliar({qualidade}));
 for(const extra of [{pos:['local']},{pos:['fotos','fotos']},{retorno:'sim'},{retorno:true,nota:'  '}])A.throws(()=>avaliar(extra));
 A.equal(s.controles214[0].depois,undefined);
 avaliar({qualidade:1,pos:pos.slice(1)});A.equal(s.controles214[0].qualidade,1);
 A.equal(s.controles214[0].aprovado,undefined);A.equal(s.controles214[0].retorno,false);
 avaliar({qualidade:2});A.equal(s.controles214[0].qualidade,2);A.equal(s.controles214[0].pos.length,6);
});
test('Acompanhamento · outra programação do mesmo item ganha controle e relógio próprios sem alterar o saldo',()=>{
 const {s,registrar,terminar,planejar}=cenario();terminar();
 registrar('avaliar',{pos:[],qualidade:3,retorno:true,nota:'Ajustar a fixação.'});
 const primeira=structuredClone(s.controles214[0]);
 const proxima=planejar({data:'2027-01-26'}),saldo=resumoSaidas208(s);
 registrar('salvar',{id:proxima.id,pre:[]});
 A.equal(s.controles214.length,2);A.deepEqual(s.controles214[0],primeira);
 A.equal(s.controles214[1].inicio,undefined);A.equal(s.controles214[1].qualidade,undefined);
 A.throws(()=>registrar('iniciar',{id:proxima.id}));
 A.deepEqual(resumoSaidas208(s),saldo);
});
test('Acompanhamento · assistência apenas para visita com retorno e aceite, sem reserva em dobro',()=>{
 const {s,v,ctx,registrar,planejar}=cenario();
 const simular=(op,dados={})=>comandoSaidas208(s,{tipo:'saida.'+op,osId:'os1',id:v.id,revisao:s.saidas208[0].revisao,...dados},ctx);
 simular('expedir',{separados:v.kit});simular('atender',{qtd:4});simular('voltar',{devolucao:true});
 simular('conferir',{qualidade:true,qtd:4});simular('aceite',{cliente:true});
 const saldo=resumoSaidas208(s).linhas[0];
 const a=planejar({assistencia:v.id,data:'2027-01-30'});
 registrar('salvar',{id:a.id,pre});registrar('iniciar',{id:a.id});
 A.deepEqual(resumoSaidas208(s).linhas[0],saldo);
 s.saidas208[0].cancelada=true;
 A.throws(()=>registrar('terminar',{id:a.id}),/vínculo do retorno/);
 A.equal(s.controles214[0].fim,undefined);
});

const {aplicar,visao,perfil,vazio}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {atenderFluxo,ficha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
function integrado(){
 const {s:base,v,ctx}=cenario();
 const s={...vazio('teste'),...base},agora=ctx.agora;
 s.pessoas.push(...['000001','000002','000003'].map(id=>({id,nome:'Ensaio '+id,ativo:true})));
 s.acessos=[{pessoaId:'000003',setorId:'impressao',executar:true}];
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 Object.assign(s.tarefas[0],{dependencias:[],passagens:[],setorId:'acabamento',qtd:8,nome:'Conferência'});
 const pcp=perfil(s,{id:'000001',nome:'PCP de teste',papel:'pcp'},agora);
 const gestao=perfil(s,{id:'000002',nome:'Gestão de teste',papel:'admin'},agora);
 const posto=perfil(s,{id:'000003'},agora,{id:'terminal',setores:['impressao']});
 const comando=(estado,op,dados={})=>({id:v.id,osId:v.osId,itemId:v.itemId,tipo:'controle214.'+op,
  evento:'teste-214-'+estado.versao,versaoFluxo:estado.versao,...dados});
 return {s,pcp,gestao,posto,comando,v};
}
test('Acompanhamento integrado · grava uma vez por evento, preserva o plano e registra o histórico do PCP',()=>{
 const {s,pcp,comando,v}=integrado(),base=structuredClone(s);
 let atual=s;
 for(const [op,dados] of [['salvar',{pre}],['iniciar',{}],['terminar',{}],['avaliar',avaliacao]]){
  const cmd=comando(atual,op,dados),ctx={...pcp,agora:pcp.agora+atual.versao*30000};
  atual=aplicar(atual,cmd,ctx);
  A.strictEqual(aplicar(atual,cmd,{...ctx,agora:ctx.agora+5000}),atual);
  A.throws(()=>aplicar(atual,{...cmd,evento:cmd.evento+'-concorrente'},ctx),{status:409});
  A.equal(atual.versao,cmd.versaoFluxo+1);A.equal(atual.eventos.length,atual.versao);
  A.equal(atual.historico.length,atual.versao);A.equal(atual.controles214.length,1);
  const h=atual.historico.at(-1);
  A.equal(h.acao,cmd.tipo);A.equal(h.osId,v.osId);A.ok(h.alvo.includes(v.id));
  A.equal(h.autor,pcp.nome);A.equal(h.por,pcp.id);A.equal(h.em,ctx.agora);A.equal(h.versao,atual.versao);
 }
 A.deepEqual(s,base);
 const {controles214,historico,eventos,versao,...resto}=atual;
 A.deepEqual({...resto,historico:[],eventos:[],versao:0},base);
 A.equal(controles214[0].fim.em-controles214[0].inicio.em,30000);
});
test('Acompanhamento integrado · Gestão lê, PCP registra e posto não recebe as observações',()=>{
 const {s,pcp,gestao,posto,comando}=integrado();
 const escritas=comando(s,'salvar',{pre,nota:'Observação privada de ensaio'});
 for(const semPermissao of [gestao,posto])A.throws(()=>aplicar(s,escritas,semPermissao),{status:403});
 const salvo=aplicar(s,escritas,pcp);
 for(const autor of [pcp,gestao])A.deepEqual(visao(salvo,autor).s.controles214,salvo.controles214);
 const restrita=visao(salvo,posto).s;
 A.equal(Object.hasOwn(restrita,'controles214'),false);
 A.equal(JSON.stringify(restrita).includes('Observação privada de ensaio'),false);
 A.throws(()=>aplicar(salvo,comando(salvo,'iniciar'),gestao),{status:403});
 const titular=perfil(s,{id:gestao.id,papel:'admin',planejaTambem:true},pcp.agora);
 const iniciado=aplicar(salvo,comando(salvo,'iniciar'),titular);
 A.equal(iniciado.controles214[0].inicio.por,titular.id);
});
test('Acompanhamento integrado · revalida veículo e produção na hora de iniciar',()=>{
 const {s,pcp,comando}=integrado();
 const salvo=aplicar(s,comando(s,'salvar',{pre}),pcp);
 const iniciar=()=>aplicar(salvo,comando(salvo,'iniciar',{pronta:true,recursos:true}),pcp);
 salvo.veiculos[0].manutencao=true;
 A.throws(iniciar,{status:409});salvo.veiculos[0].manutencao=false;
 salvo.tarefas[0].revisar=true;
 A.throws(iniciar,{status:409});
 A.equal(salvo.controles214[0].inicio,undefined);A.equal(salvo.historico.length,1);
});
test('Acompanhamento integrado · não cancela um plano com o relógio em andamento',()=>{
 const {s,pcp,comando,v}=integrado();
 const salvo=aplicar(s,comando(s,'salvar',{pre}),pcp);
 const cancelar=atual=>aplicar(atual,comando(atual,'cancelar',{tipo:'saida.cancelar',revisao:v.revisao}),pcp);
 const iniciado=aplicar(salvo,comando(salvo,'iniciar'),pcp);
 A.throws(()=>cancelar(iniciado),{status:409});A.equal(iniciado.saidas208[0].cancelada,undefined);
 const cancelado=cancelar(salvo);
 A.throws(()=>aplicar(cancelado,comando(cancelado,'iniciar'),pcp),{status:409});
});
test('Acompanhamento API · sincronização e reenvio preservam o controle gravado sem duplicar o histórico',async()=>{
 const {s,pcp,comando}=integrado();
 const empresa=s.empresa='impresilk';
 const origem={id:'origem-teste',erpId:'erp-ficticio',registro:{numero:'Fictícia',cliente:'Oficina de ensaio',
  itens:[{uid:'item',descricao:'Placa',qtde:8}]}};
 s.os[0]={...s.os[0],...ficha(origem,empresa),id:'os1'};
 // A leitura revisa o cartão, mas esta gravação só deve alterar o acompanhamento.
 s.tarefas.push({...s.tarefas[0],id:'extra',estado:'prevista',conferencia:false,grupo:'Produção'});
 for(const k of ['pessoas','maquinas','veiculos','pedidos','equipes','evidencias'])delete s[k];
 let estado=s,gravacoes=0;
 const sb={
  rpc:async k=>{
   if(k==='acesso_revogado')return {data:false};
   A.equal(k,'pcp_fluxo_candidatas');return {data:{em:new Date().toISOString(),ordens:[origem]}};
  },
  storage:{from:()=>({})},
  from(tabela){
   let escrita;const filtros={};
   const q={select:()=>q,in:()=>q,eq:(k,v)=>{filtros[k]=v;return q},
    update:d=>{A.equal(tabela,'pcp_fluxo');escrita=d;return q},
    then:(ok,erro)=>q.maybeSingle().then(ok,erro),
    async maybeSingle(){
     if(tabela==='acesso_papel')return {data:[{conta_id:'conta',login:'teste'}]};
     if(tabela==='acesso_conta')return {data:[{id:'conta',usuario:'teste',tipo:'pessoa',id_pessoa:pcp.id,ativo:true}]};
     if(tabela==='painel_registros')return {data:[]};
     A.equal(tabela,'pcp_fluxo');A.equal(filtros.empresa,empresa);
     if(!escrita)return {data:{estado:structuredClone(estado),revisao:estado.versao}};
     A.equal(filtros.revisao,estado.versao);A.equal(escrita.revisao,estado.versao+1);
     estado=structuredClone(escrita.estado);gravacoes++;return {data:{revisao:escrita.revisao}};
    }};
   return q;
  }
 };
 const dep={empresa,sb,piloto:true,fontes:{},cracha:{sis:'pcp',sub:'teste',papel:'pcp',nome:pcp.nome},
  rh:async()=>[{idPessoa:pcp.id,empresa:'Impresilk',nome:pcp.nome,statusId:'ativo'}],cfg:async()=>null};
 const cmd=comando(s,'salvar',{pre:['cliente'],nota:'Cliente de teste'});
 const salvo=await atenderFluxo({op:'executar',cmd},dep);
 A.notEqual(salvo.s.tarefas[1].estado,s.tarefas[1].estado);
 A.equal(estado.controles214[0].notaPre,'Cliente de teste');
 A.deepEqual(salvo.s.controles214,estado.controles214);
 origem.registro.instalacao={data:'2027-03-20',periodo:'Tarde'};
 const nova=await atenderFluxo({op:'ler'},dep);
 A.equal(nova.s.os[0].itens[0].contexto.data,'2027-03-20');
 A.deepEqual(nova.s.controles214,salvo.s.controles214);
 await atenderFluxo({op:'executar',cmd},dep);
 A.equal(gravacoes,1);A.equal(estado.historico.length,1);A.equal(estado.eventos.length,1);
 A.deepEqual(estado.saidas208,s.saidas208);A.deepEqual(estado.tarefas,s.tarefas);
});

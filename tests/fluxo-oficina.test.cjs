'use strict';
// Identidades, prazos, produtos e origens fictícios.
const test=require('node:test');
const A=require('node:assert/strict');
const {perfil,tempos,aplicar,vazio,visao,recalcular}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {atenderFluxo,pessoasRH,ficha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const inicio=Date.parse('2026-12-10T12:00:00Z'),hora=3600000;
const gerente={id:'000001',nome:'Administração',papel:'admin'},pcp={id:'000002',nome:'Planejamento',papel:'pcp'};
function oficina(){
 const s=vazio('teste');s.pessoas=[gerente,pcp,{id:'000003',nome:'Impressão'},{id:'000004',nome:'Conferência'}].map(p=>({...p,ativo:true}));
 s.terminais=[{id:'estacao',setores:['impressao','acabamento'],ate:inicio+90*hora}];
 s.acessos=[{pessoaId:'000003',setorId:'impressao',executar:true},{pessoaId:'000004',setorId:'acabamento',conferir:true}];
 s.pedidos=[{origemId:'unico',id:'unico',empresa:'teste',cliente:'Exemplo',numero:'A',itens:[{id:'1',nome:'Cartaz',qtd:4}]}];
 s.os=[{...s.pedidos[0],id:'os',liberada:true}];
 const t={id:'a',itemId:'1',osId:'os',nome:'Imprimir',qtd:4,grupo:'',setorId:'impressao',pessoaId:'000003',passagens:[],estado:'prevista',dependencias:[]};
 s.tarefas=[t,{...t,id:'b',nome:'Inspecionar',setorId:'acabamento',conferencia:true,pessoaId:'000004',dependencias:['a'],passagens:[]}];
 recalcular(s,inicio);return s;
}
const ctx=(s,id,agora=inicio)=>typeof id==='string'?perfil(s,{id},agora,s.terminais[0]):perfil(s,id,agora);
function fazer(s,c,u=pcp,ms=0){return aplicar(s,{versaoFluxo:s.versao,evento:crypto.randomUUID(),...c},ctx(s,u,inicio+ms))}
test('A identidade preserva zeros, nega repetição, inativo e matrícula numérica',()=>{
 const x={idPessoa:'000001',nome:'Exemplo',statusId:'ativo'};
 A.equal(pessoasRH([x])[0].id,'000001');A.equal(pessoasRH([x,x]).some(p=>p.ativo),false);
 A.equal(pessoasRH([{...x,idPessoa:1}]).length,0);
 for(const obj of [{statusId:'desligado'},{dataDesligamento:'ontem'},{idPessoaBloqueado:true}])A.ok(!pessoasRH([{...x,...obj}])[0].ativo);
 const s=oficina();s.pessoas[0].ativo=false;A.throws(()=>perfil(s,gerente,inicio),/Vínculo/);
});
test('Origem bloqueada, item repetido, empresa divergente e nova tentativa na mesma O.S.',()=>{
 const r={id:'x',registro:{numero:'A',itens:[{uid:'a',qtde:2},{uid:'a',qtde:3}]}};
 A.ok(ficha(r,'teste').bloqueada);
 const s=oficina();A.throws(()=>fazer(s,{tipo:'os.abrir',pedidoId:'unico'}),/já está/);
 s.pedidos[0].empresa='outra';A.throws(()=>fazer(s,{tipo:'os.abrir',pedidoId:'unico'}),/origem/);
});
test('Posto sem escopo amplo e só consulta não conclui nem escreve',()=>{
 const s=oficina();s.acessos[0].executar=false;const v=visao(s,ctx(s,'000003'));
 A.deepEqual(v.s.tarefas.map(t=>t.id),['a']);A.ok(!v.s.historico&&!v.s.pessoas&&!v.s.os[0].cliente);A.deepEqual(v.s.tarefas[0].destino,['Acabamento']);
 for(const tipo of ['atribuir','finalizar','retrabalho','acesso.definir','os.fechar','material.reservar','visita.programar','jpg.enviar'])A.throws(()=>fazer(s,{tipo,id:'a',osId:'os'},'000003'));
 A.throws(()=>fazer(s,{tipo:'finalizar',id:'a'}),/posto/);
});
test('Revogação bloqueia contexto antigo e expiração de terminal',()=>{
 const s=oficina(),antigo=ctx(s,'000003');
 const sem=fazer(s,{tipo:'acesso.definir',pessoaId:'000003',setorId:'impressao',consultar:false},gerente);
 A.throws(()=>aplicar(sem,{tipo:'finalizar',evento:'evento123',id:'a',versaoFluxo:sem.versao},antigo),/posto/);
 A.throws(()=>ctx(s,'000003',inicio+91*hora),/posto/);
});
test('Um toque, reenvio após falha e corrida de dois aparelhos preservam o mesmo evento',()=>{
 const s=oficina(),c={tipo:'finalizar',id:'a',versaoFluxo:0,evento:'evento-0001'};
 const gravado=fazer(s,c,'000003',hora);A.equal(gravado.versao,1);A.equal(fazer(gravado,c,'000003'),gravado);
 A.throws(()=>fazer(gravado,{...c,evento:'evento-0002'},'000003'),e=>e.status===409);
 A.equal(s.tarefas[0].estado,'fila');A.equal(gravado.tarefas[1].passagens[0].entrada,inicio+hora);
});
test('Liberação por dependência e conferência distinta impedem fechamento parcial',()=>{
 let s=oficina();A.equal(s.tarefas[1].passagens.length,0);A.throws(()=>fazer(s,{tipo:'finalizar',id:'b'},'000004'));
 s=fazer(s,{tipo:'finalizar',id:'a'},'000003',hora);
 s=fazer(s,{tipo:'finalizar',id:'b'},'000004',2*hora);
 const fechar={tipo:'os.fechar',osId:'os',aceite:true,devolucoes:true};
 A.ok(fazer(s,fechar,pcp,3*hora).os[0].encerrada);s.tarefas[1].qtd=2;A.throws(()=>fazer(s,fechar),/quantidade/);
});
test('Espera sobreposta, horas úteis validadas e falta de sinal de início',()=>{
 const t={passagens:[{entrada:0,bloqueios:[{de:hora,ate:5*hora},{de:2*hora,ate:6*hora},{de:8*hora}]}]};
 const a=tempos(t,10*hora,[{inicio:hora,fim:5*hora},{inicio:4*hora,fim:9*hora}]);
 A.equal(a.espera,2*hora);A.equal(a.acumulada,7*hora);A.equal(a.setor,10*hora);A.equal(a.util,8*hora);A.ok(a.semInicio);
 A.equal(tempos(t,hora).util,null);
});
test('Suprimentos libera apenas após as duas faltas, sem duplicar pedido ou recebimento',()=>{
 let s=oficina();
 for(const codigo of ['lona','tinta'])s=fazer(s,{tipo:'material.reservar',tarefaId:'a',nome:codigo,codigo,demanda:2,estoque:1});
 for(const m of s.materiais){
  const pedido={tipo:'material.pedido',tarefaId:'a',materialId:m.id,qtd:1,referencia:'pedido-'+m.codigo};
  s=fazer(s,pedido);A.throws(()=>fazer(s,pedido),/já utilizada/);
  const receber={...pedido,tipo:'material.receber',referencia:'receber-'+m.codigo,conferido:true};
  A.throws(()=>fazer(s,{...receber,conferido:false}),/remessa/);s=fazer(s,receber);
  A.throws(()=>fazer(s,receber),/já utilizada/);
  A.equal(s.tarefas[0].estado,m.codigo==='lona'?'espera':'fila');
 }
});
test('Trocar máquina mantém a passagem, exige habilitação e bloqueia nova manutenção',()=>{
 let s=oficina();const entrada=s.tarefas[0].passagens[0].entrada;
 for(const id of ['m1','m2']){
  s.maquinas.push({id,setores:['impressao'],disponivel:true});
  const c={tipo:'atribuir',id:'a',maquinaId:id,pessoaId:'000003',compatibilidade:true};
  A.throws(()=>fazer(s,c),/habilitação/);
  s=fazer(s,{tipo:'acesso.habilitar',pessoaId:'000003',maquinaId:id,ativa:true,ate:inicio+hora*50},gerente);
  s=fazer(s,c,pcp,hora);A.equal(s.tarefas[0].passagens[0].entrada,entrada);
 }
 s.maquinas[1].disponivel=false;A.throws(()=>fazer(s,{tipo:'finalizar',id:'a'},'000003'),/bloqueada/);
});
test('Grafo real rejeita ciclo e sobreposição de lotes de instalação sem alterar o pedido',()=>{
 const s=oficina(),etapas=['1','2'].map(chave=>({itemId:'1',nome:'Exemplo',chave,grupo:'',setorId:'portas',qtd:2,dependencias:[chave==='1'?'2':'1']}));
 const cmd={tipo:'os.roteiro',osId:'os',etapas,confirmarRevisao:true};
 A.throws(()=>fazer(s,cmd));for(const t of etapas){t.grupo='Instalação';t.lote='01 a 02';t.dependencias=[]}
 A.throws(()=>fazer(s,cmd),/repetidas/);A.equal(s.tarefas.length,2);
});
test('Camada do servidor nega sessão pessoal revogada, máquina, usuário de montagem e falha de confirmação',async()=>{
 const sb={from:()=>({select(){return this},eq(){return this},maybeSingle:()=>({data:null})}),rpc:async()=>({data:true})};
 const empresa='teste',user={...pcp,sub:'ficticio',sis:'pcp'};
 for(const cracha of [null,user,{...user,papel:'montagem'},{...user,montagemIndividual:true}]){
  await A.rejects(atenderFluxo({op:'ler'},{empresa,cracha,sb}),e=>e.status===403);
 }
 sb.rpc=async()=>({error:new Error('Falha fictícia')});
 await A.rejects(atenderFluxo({op:'ler'},{empresa,cracha:user,sb}),e=>e.status===403);
});
test('Adaptador isolado de ponta a ponta • pareamento, cinco tentativas, escopo, troca, revogação',async()=>{
 const rows={pcp_fluxo:null,pcp_fluxo_postos:null,painel_registros:[],pcp_registros:[]};
 const sb={
  from(t){
   let alterar=null,quando=[];
   const api={select:()=>api,in:()=>api,eq:(k,v)=>{quando.push([k,v]);return api},
    insert:obj=>{alterar=()=>{A.ok(!rows[t]);rows[t]={revisao:1,tentativas:0,...structuredClone(obj)}};return api},
    update:obj=>{alterar=()=>{A.ok(quando.every(([k,v])=>rows[t][k]===v));Object.assign(rows[t],structuredClone(obj))};return api},
    maybeSingle(){alterar?.();return {data:structuredClone(rows[t])}},
    then(ok){return ok(api.maybeSingle())}};
   return api;
  },
  rpc:async nome=>{A.equal(nome,'acesso_revogado');return {data:false}},
  storage:{from:()=>({download:()=>A.fail('Acesso ao bucket sem autorização.')})}
 };
 const dep={empresa:'teste',sb,cfg:async()=>({}),fontes:{},cracha:{...gerente,sub:'exemplo',sis:'pcp'},
   rh:async()=>oficina().pessoas.map(a=>({idPessoa:a.id,nome:a.nome,statusId:'ativo'}))};
 const rodar=async b=>atenderFluxo(b,dep);
 const admin=async c=>rodar({op:'executar',cmd:{...c,evento:crypto.randomUUID(),versaoFluxo:rows.pcp_fluxo?.revisao||0}});
 const secreta=await admin({tipo:'posto.criar',setores:['impressao'],nome:'Estação 1',dias:2});
 A.ok(!secreta.s.terminais[0].hash);
 await admin({tipo:'acesso.definir',pessoaId:'000003',setorId:'impressao',consultar:true});
 const [terminal,codigo]=secreta.pareamento.split('.');
 const cred=dep.cracha;dep.cracha=null;
 const {prova}=await rodar({op:'parear',terminal,codigo});A.ok(prova);
 await A.rejects(rodar({op:'parear',terminal,codigo}),/usado/);
 const via=(op,extra={})=>rodar({op,terminal,prova,...extra});
 for(let i=0;i<5;i++)await A.rejects(via('identificar',{pessoaId:'000004'}),e=>e.status===403);
 await A.rejects(via('identificar',{pessoaId:'000003'}),e=>e.status===429);
 rows.pcp_fluxo_postos.inicio-=301000;
 const {sessao}=await via('identificar',{pessoaId:'000003'});
 const r=await via('ler',{sessao});A.ok(r.ctx.posto&&!r.s.acessos&&!r.s.pessoas);
 await A.rejects(via('imagem',{sessao,id:'fora'}),e=>e.status===403);
 const segundo=await via('identificar',{pessoaId:'000003'});
 await A.rejects(via('ler',{sessao}),/encerrada/);
 dep.cracha=cred;await admin({tipo:'posto.revogar',id:terminal});
 await A.rejects(via('ler',segundo),e=>e.status===403);
});

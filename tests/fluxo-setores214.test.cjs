'use strict';
// Dados inteiramente fictícios. Nenhuma ordem, identificação ou endereço real.
const test=require('node:test'),A=require('node:assert/strict');
const {vazio,visao,aplicar,perfil,comandoSaidas208}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {alterarVisitas}=require('../supabase/functions/pcp-sync/visitas.mjs');
const {base}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const {setores214}=require('../supabase/functions/pcp-sync/setores214.mjs');
const pcp={id:'000001',papel:'pcp'},gestao={id:'000002',papel:'admin'},agora=6000;
const letras='familia-letras',placas='familia-placas';
const cmd=(s,tipo,dados)=>aplicar(s,{tipo,evento:'comando-'+s.versao,versaoFluxo:s.versao,...dados},perfil(s,pcp,agora));
const tela=(s,u=pcp)=>visao(s,perfil(s,u,agora)).s;
const setor=(v,id)=>v.setores214.find(k=>k.id===id);
const ids=(v,id,etapa)=>setor(v,id).etapas.filter(k=>!etapa||k.id===etapa).flatMap(k=>k.ids);
function verificar(v){
 const todas=v.tarefas.filter(t=>t.estado!=='cancelada').map(t=>t.id);
 const fisicas=v.setores214.filter(s=>![letras,placas].includes(s.id));
 const alocadas=fisicas.flatMap(s=>ids(v,s.id));
 A.deepEqual(alocadas.sort(),todas.sort());
 const agregadas=[...ids(v,letras),...ids(v,placas)];
 A.equal(new Set(agregadas).size,agregadas.length);
 A.ok(agregadas.every(id=>todas.includes(id)));
 for(const k of v.setores214){
  A.equal(k.etapas.length,new Set(k.etapas.map(e=>e.id)).size);
  A.ok(k.etapas.every(e=>e.nome&&Array.isArray(e.ids)));
 }
}
function ordem(quantidade=1){
 const s=vazio('exemplo');s.piloto=true;
 s.pessoas=[pcp,gestao,{id:'000003'},{id:'000004'}].map(p=>({...p,nome:'Exemplo',ativo:true,habilitado:true}));
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 s.pedidos=[{id:'p',origemId:'p',numero:'Fictícia',cliente:'Placas e Letras de teste',empresa:s.empresa,
  itens:Array.from({length:quantidade},(_,i)=>({id:'i'+i,nome:'Exemplo',qtd:1}))}];
 return cmd(s,'os.abrir',{pedidoId:'p'});
}
const gravar=(s,passos,itemId='i0',saida='pronto')=>cmd(s,'os.caminho',{osId:s.os[0].id,itemId,passos,saida});
test('Os setores vazios oferecem filas sem criar etapas e a resposta é só para o planejamento',()=>{
 const s=ordem(),antes=structuredClone(s),v=tela(s);
 A.deepEqual(v.setores214.map(k=>k.id),[...v.oficina210.map(k=>k.id),letras,placas]);
 for(const k of v.setores214)A.ok(k.etapas.length>=2&&k.etapas.every(e=>!e.ids.length));
 A.deepEqual(tela(s,gestao).setores214,v.setores214);A.deepEqual(s,antes);
 s.aprovadores=[{pessoaId:'000003',setores:['impressao'],funcao:'Aprovação'}];
 A.ok(!Object.hasOwn(tela(s,{id:'000003'}),'setores214'));
 const posto={...perfil(s,pcp,agora),posto:true,escopo:['impressao'],tarefas:[]};
 A.ok(!Object.hasOwn(visao(s,posto).s,'setores214'));
 A.ok(!Object.hasOwn(visao(s,posto).s,'instalacao214'));
 s.piloto=false;A.ok(!Object.hasOwn(tela(s),'setores214'));
});
test('Fachada iluminada distingue a pintura da estrutura e do corpo sem replicar o serviço',()=>{
 for(const usarModelo of [true,false]){
  let s=ordem();
  const d={osId:s.os[0].id,itemId:'i0'},paralelo='fachada-led';
  const passos=tela(s).catalogoCaminhos.paralelos.find(x=>x.id===paralelo).passos;
  s=usarModelo?cmd(s,'os.modelo',{...d,modeloId:'modelo-'+paralelo,revisao:0}):cmd(s,'os.caminho',{...d,passos,paralelo,saida:'instalacao'});
  const antes=structuredClone(s),v=tela(s),pinturas=s.tarefas.filter(t=>t.setorId==='pintura');
  verificar(v);
  A.deepEqual(ids(v,'pintura'),pinturas.map(t=>t.id));
  A.deepEqual(ids(v,letras,'pintura'),[pinturas.find(t=>t.componente==='Corpo').id]);
  A.deepEqual(ids(v,placas,'pintura'),[pinturas.find(t=>t.componente==='Estrutura').id]);
  A.equal(ids(v,letras,'corte').length,2);A.equal(ids(v,placas,'corte').length,1);
  A.deepEqual(ids(v,letras,'corpo'),ids(v,'corpo'));
  A.deepEqual(ids(v,letras,'montagem-letras'),ids(v,'montagem-letras'));
  const conjunto=s.tarefas.find(t=>t.componente==='Conjunto');
  A.equal(conjunto.dependencias.length,3);A.ok(ids(v,placas).includes(conjunto.id));
  A.equal(ids(v,letras).length+ids(v,placas).length,passos.length+1);
  if(!usarModelo){
   A.equal(ids(v,'instalacao','programacao').length,1);
   A.equal(ids(v,'instalacao','instalacao').length,1);
   A.equal(ids(v,'conferencia','conferir').length,1);
  }
  A.deepEqual(s,antes);
 }
});
test('A ficha gravada vale por item e ordem, sem usar o nome do cliente ou a posição',()=>{
 let s=ordem(3);
 s=gravar(s,['compras','estoque','router','impressao','acabamento'],'i0','retirada');
 s=gravar(s,['router','pintura','montagem-letras'],'i1','entrega');
 s=gravar(s,['letras'],'i2');
 s.os[0].caminhos[0].ficha209={grupo:'Placa de ACM'};
 s.os[0].caminhos[1].ficha209={grupo:'Letra acrílica'};
 s.os[0].itens.reverse();
 const outra={...structuredClone(s.os[0]),id:'outra',caminhos:[{itemId:'i0',ficha209:{grupo:'Letra caixa'}}]};
 s.os.push(outra);
 s.tarefas.push({...s.tarefas[2],osId:outra.id,id:'outra-tarefa',dependencias:[]});
 const v=tela(s);
 verificar(v);
 A.ok(ids(v,letras).includes('outra-tarefa'));
 A.deepEqual(ids(v,placas).sort(),s.tarefas.filter(t=>t.itemId==='i0'&&t.osId!==outra.id&&!t.saida&&!['compras','suprimentos'].includes(t.setorId)).map(t=>t.id).sort());
 A.equal(ids(v,letras).length,5);
 A.equal(ids(v,'expedicao','retirada').length,1);
 A.equal(ids(v,'expedicao','entrega').length,1);
 A.equal(ids(v,'suprimentos').length,2);
 A.equal(ids(v,'letras').length,2);
});
test('O mesmo ID de cartão acompanha reprogramação, retrabalho, conclusão e cancelamento',()=>{
 let s=gravar(ordem(),['impressao','acabamento']);
 s.os[0].caminhos[0].ficha209={grupo:'Placa de PVC e poliondas'};
 const {id,osId}=s.tarefas[0];
 A.deepEqual(ids(tela(s),'impressao'),[id]);
 s=cmd(s,'mover',{id,osId,origem:'impressao',destino:'pintura'});
 const alterado=s.tarefas.find(t=>t.id===id);
 for(const estado of ['prevista','retrabalho','concluida','cancelada']){
  alterado.estado=estado;const v=tela(s);verificar(v);
  A.deepEqual(ids(v,'impressao'),[]);
  A.deepEqual(ids(v,'pintura'),estado==='cancelada'?[]:[id]);
  A.equal(ids(v,placas).includes(id),estado!=='cancelada');
 }
});
test('Setores personalizados, nomes do quadro e registros históricos preservam todas as referências',()=>{
 const s=gravar(ordem(),['router','acabamento']);
 const v=tela(s);
 v.oficina210.push({id:'cfg-exemplo',nome:'Setor configurado'});
 v.quadro211=[{id:'acabamento',titulo:'Finalização'}];
 v.tarefas[0].area210='cfg-exemplo';v.tarefas[0].setorId='cfg-exemplo';
 v.tarefas.push({...v.tarefas[1],id:'antiga',area210:'antigo',setorId:'antigo',operacao209:undefined});
 v.setores214=setores214(v);verificar(v);
 A.equal(setor(v,'acabamento').nome,'Finalização');
 A.deepEqual(ids(v,'cfg-exemplo'),[s.tarefas[0].id]);
 A.deepEqual(ids(v,'antigo'),['antiga']);
});
test('Todas as operações do catálogo seguem o setor de execução sem duplicar as filas',()=>{
 const v=tela(ordem());
 const areas=new Map(v.oficina210.flatMap(k=>k.filas.map(f=>[f,k.id])));
 v.tarefas=base().operacoes.map(k=>({id:'etapa-'+k.id,operacao209:k.id,estado:'prevista',osId:v.os[0].id,itemId:k.id,
  setorId:k.setorId,area210:k.id==='soldagem'?'corpo':k.id==='montar-letras'?'montagem-letras':areas.get(k.setorId)||k.setorId}));
 v.setores214=setores214(v);verificar(v);
 for(const t of v.tarefas)A.ok(ids(v,t.area210).includes(t.id));
 A.deepEqual(ids(v,'impressao','cartela'),['etapa-cartela']);
 A.deepEqual(ids(v,'letras','teste-eletrico'),['etapa-teste-eletrico']);
 A.deepEqual(ids(v,'portas','ferragens'),['etapa-ferragens']);
 A.deepEqual(ids(v,'uv','kit'),['etapa-kit']);
});

function cenario(){
 let s=ordem(2);s.os[0].itens[0].qtd=2;
 s=gravar(s,['impressao'],'i0','instalacao');
 s=gravar(s,['acabamento'],'i1','retirada');
 const os=s.os[0],osId=os.id,itemId='i0';
 s.equipes=[{id:'e',pessoas:['000001','000002'],nome:'Equipe de teste'}];
 s.veiculos=[{id:'v',disponivel:true,lugares:3,nome:'Veículo de teste'}];s.ferramentas=[{id:'f',nome:'Kit'}];
 const ctx={id:'000004',agora:Date.parse('2027-01-04T09:00:00-03:00'),pcp:true};
 const dados={osId,equipeId:'e',pessoas:['000001'],veiculoId:'v',motoristaId:'000001',data:'2027-01-04',inicio:'09:00',fim:'12:00',
  local:'Local fictício',acesso:'Acesso fictício'};
 const linha=()=>{
  const antes=structuredClone(s),v=tela(s);
  A.deepEqual(s,antes);A.equal(v.instalacao214.length,1);
  A.equal(v.instalacao214[0].itemId,'i0');
  return v.instalacao214[0];
 };
 const pronta=()=>{os.liberada=true;for(const t of s.tarefas)if(t.itemId===itemId&&!t.saida)t.estado='concluida'};
 const planejar=(d={})=>{
  comandoSaidas208(s,{tipo:'saida.planejar',...dados,itemId,qtd:2,liderId:'000001',ferramentaIds:['f'],...d},ctx);
  return s.saidas208.at(-1).id;
 };
 const simular=(id,op,d={})=>{
  const p=s.saidas208.find(v=>v.id===id);
  comandoSaidas208(s,{tipo:'saida.'+op,id,osId,revisao:p.revisao,separados:p.kit,...d},ctx);
 };
 const visita=(op,v,extras={})=>alterarVisitas(s,{tipo:'visita.'+op,id:v?.id,revisao:v?.revisao,...extras},ctx,(_,t)=>!!t.ok);
 const programar=(tarefas,d={})=>visita('programar',null,{visita:{...dados,nome:'Visita fictícia',tarefas,ferramentas:'Kit',volumes:'Um',...d}});
 const frentes=()=>{
  const exemplo=s.tarefas.find(t=>t.nome==='Instalar no local');
  s.tarefas=s.tarefas.filter(t=>!t.saida);
  for(const id of ['a','b'])s.tarefas.push({...exemplo,id,dependencias:[],grupo:'Instalação',qtd:1,lote:id});
  return s.tarefas.slice(-2);
 };
 return {s,linha,pronta,planejar,simular,visita,programar,frentes};
}
test('A 2ª programação considera a conferência, a separação, os recursos e as simulações canceladas',()=>{
 const {s,linha,pronta,planejar,simular}=cenario();
 A.equal(linha().etapa,'previsao');pronta();A.equal(linha().etapa,'programar');
 const p=planejar();A.equal(linha().etapa,'programada');
 A.match(linha().pendencias.join(' '),/kit/);
 s.veiculos[0].manutencao=true;A.match(linha().pendencias.join(' '),/veículo/);
 s.veiculos[0].manutencao=false;
 s.pessoas[0].ferias=true;A.match(linha().pendencias.join(' '),/disponibilidade/);
 s.pessoas[0].ferias=false;simular(p,'cancelar');
 A.deepEqual(linha().planos,[]);A.equal(linha().etapa,'programar');
 s.os[0].itens.push({...s.os[0].itens[0]});A.equal(linha().etapa,'revisar');
});
test('Parcial gera saldo após a devolução. Assistência consome recursos sem duplicar o item e não comprova entrega',()=>{
 const {linha,pronta,planejar,simular}=cenario();pronta();
 const p=planejar();simular(p,'expedir');A.equal(linha().etapa,'campo');
 simular(p,'atender',{qtd:1,motivo:'Acesso'});A.equal(linha().etapa,'conferir');
 simular(p,'conferir',{qtd:1,qualidade:true});simular(p,'aceite',{cliente:true});
 A.equal(linha().etapa,'conferir');simular(p,'voltar',{devolucao:true});A.equal(linha().etapa,'retorno');
 const q=planejar({data:'2027-01-05',qtd:1});A.equal(linha().etapa,'programada');
 simular(q,'expedir');simular(q,'atender',{qtd:1});simular(q,'voltar',{devolucao:true});
 simular(q,'conferir',{qtd:1,qualidade:true});simular(q,'aceite',{cliente:true});
 A.equal(linha().etapa,'simulada');A.deepEqual(linha().visitas,[]);
 const r=planejar({data:'2027-01-06',qtd:1,assistencia:p});
 A.deepEqual(linha().planos,[p,q,r]);A.equal(linha().etapa,'programada');
 A.match(linha().pendencias.join(' '),/Assistência simulada/);
});
test('Comprovação oficial requer todos os lotes, conferência, aceite, fotos e devolução',()=>{
 const {s,pronta,linha,frentes,visita,programar}=cenario();pronta();
 const tt=frentes(),v=programar(['a','b']);A.equal(linha().etapa,'programada');
 s.veiculos[0].disponivel=false;A.match(linha().pendencias.join(' '),/veículo/);s.veiculos[0].disponivel=true;
 for(const t of tt)t.ok=true;
 visita('saida',v,{cliente:true,presenca:true,carga:true,seguranca:true});
 A.equal(linha().etapa,'campo');
 for(const t of tt){t.estado='concluida';t.por='000001'}
 A.equal(linha().etapa,'conferir');
 const provas={};for(const tipo of ['antes','durante','depois','relato','aceite']){
  provas[tipo]='doc-'+tipo;s.evidencias.push({tipo,id:provas[tipo],osId:v.osId,visitaId:v.id});
 }
 visita('conferir',v,{provas,verificada:true});visita('aceite',v,{provas});A.equal(linha().etapa,'conferir');
 visita('retorno',v,{provas,devolucao:true});
 A.equal(linha().etapa,'concluida');A.deepEqual(linha().pendencias,[]);
 s.evidencias[0].excluida=true;A.equal(linha().etapa,'revisar');s.evidencias[0].excluida=false;
 tt[1].lote=tt[0].lote;A.equal(linha().etapa,'revisar');
});
test('Uma frente impedida só volta para nova programação após a devolução',()=>{
 const {s,pronta,linha,frentes,visita,programar}=cenario();pronta();
 const tt=frentes(),v=programar(['a','b']);
 for(const t of tt)t.ok=true;
 visita('saida',v,{cliente:true,presenca:true,carga:true,seguranca:true});
 for(const t of tt){t.ok=false;visita('impedimento',v,{tarefaId:t.id,motivo:'Clima'})}
 A.equal(linha().etapa,'campo');
 s.evidencias.push({tipo:'relato',id:'r',osId:v.osId,visitaId:v.id});
 visita('retorno',v,{provas:{relato:'r'},devolucao:true});A.equal(linha().etapa,'retorno');
 const outra=programar(['a','b'],{data:'2027-01-05'});
 A.deepEqual(linha().visitas,[v.id,outra.id]);A.equal(linha().etapa,'programada');
 visita('cancelar',outra);A.equal(linha().etapa,'retorno');A.deepEqual(linha().visitas,[v.id]);
});

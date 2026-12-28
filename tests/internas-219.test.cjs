'use strict';
// Ordens, pessoas e vínculos fictícios. O motor roda exclusivamente em memória.
const test=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {vazio,perfil,visao,aplicar}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const fonte=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const app=new vm.Script(fonte.replace(/\}\)\(\);\s*$/,[
 'render=()=>{};abrir=r=>{rota=r};',
 'Object.assign(globalThis,{ui,acao,posicoesCampo219,postosInternos219,blocos214,filaCompativel,',
 ' mostrar(){rota="carteira";return quadro(ui.s.tarefas,null)}});})();'
].join('\n')));
function abrir(caminho=['impressao'],saida='pronto',maquinas=[]){
 let s=vazio('ficticia');
 s.piloto=true;
 s.pessoas=[{papel:'pcp',id:'000085',nome:'Usuário fictício',ativo:true}];
 s.os=[{id:'A',numero:'TESTE',cliente:'Exemplo',itens:[{id:'i',nome:'Peça fictícia',qtd:2}]}];
 s.setores=s.setores.filter(k=>['impressao','acabamento'].includes(k.id));
 s.maquinas=maquinas;
 const contexto=()=>perfil(s,s.pessoas[0],100000);
 s=aplicar(s,{tipo:'os.caminho',osId:'A',itemId:'i',passos:caminho,saida,versaoFluxo:s.versao,evento:'teste-internas-219'},contexto());
 const page={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},setInterval(){},
  document:{getElementById:()=>null,body:{hasAttribute:()=>false},readyState:'loading',addEventListener(){}}};
 app.runInNewContext(page);
 Object.assign(page.ui,visao(s,contexto()));
 page.mostrar();
 page.tocar=async(op,key)=>{await page.acao(op,key);return page.mostrar()};
 return page;
}
const ids=html=>Array.from(html.matchAll(/data-cartao="([^"]+)"/g),x=>x[1]).sort();
const desejadas=ts=>ts.map(t=>t.id).sort();
const receitas=[
 ['Triagem',['atendimento','arte','impressao'],'comercial','atendimento'],
 ['Elaboração',['criar','arte-final','impressao'],'projetos','arte-final'],
 ['Planejamento',['planejar','impressao'],'pcp','planejar'],
 ['Estoque',['compras','recebimento','estoque','serralheria'],'suprimentos','recebimento'],
 ['Recorte',['impressao','meio-corte','cartela'],'impressao','cartela'],
 ['Usinagem',['router','acrilico'],'router','acrilico'],
 ['Brindes',['amostra','uv','kit'],'uv','kit'],
 ['Estrutura',['serralheria','pintura'],'serralheria','serralheria'],
 ['Corpo de letra',['router','corpo','montagem-letras'],'corpo','corpo'],
 ['Tinta',['pintura','letras'],'pintura','pintura'],
 ['Acrílicos',['acrilicos','dobrar-acrilico','polir-acrilico'],'acrilicos','polir-acrilico'],
 ['Montagem de letras',['corpo','montagem-letras'],'montagem-letras','montagem-letras'],
 ['Acabamento',['laminacao','refile','ilhos'],'acabamento','refile'],
 ['Elétrica interna',['acm','letras','eletrica','teste-eletrico'],'letras','eletrica'],
 ['Portas',['portas','ferragens','ajuste-portas'],'portas','ferragens'],
 ['Outras montagens',['outros-conjuntos'],'portas','outros-conjuntos'],
 ['Retirada',['impressao'],'expedicao','retirada','retirada'],
 ['Entrega',['impressao'],'expedicao','entrega','entrega'],
 ['Instalação',['impressao'],'instalacao','producao','instalacao'],
 ['Conferência de instalação',['impressao'],'conferencia','conferir','instalacao']
];
for(const [nome,passos,setor,coluna,saida] of receitas){
 test('Roteiro por posto · '+nome+' preserva operações, filtros e atribuições',async()=>{
  const p=abrir(passos,saida),s=p.ui.s,antes=structuredClone(s);
  const ts=s.tarefas.filter(t=>t.area210===setor);
  A.ok(ts.length);
  await p.tocar('setor',setor);
  const html=await p.tocar('modo214','postos');
  A.match(html,new RegExp('data-etapa214="'+coluna+'"[^>]*>(?:(?!</section>)[\\s\\S])*?data-cartao='));
  A.deepEqual(ids(html),desejadas(ts));
  A.deepEqual(ids(await p.tocar('modo214','etapas')),desejadas(ts));
  await p.tocar('modo214','postos');
  A.deepEqual(ids(await p.tocar('filtro','prevista')),desejadas(ts.filter(x=>x.estado==='prevista')));
  A.deepEqual(s,antes);
 });
}
const equipamentos=[
 ['Ampla Targa XT 3216','impressao','impressao','impressao','Ampla Targa'],
 ['Roland SG-540','impressao','impressao','impressao','Roland'],
 ['MyPrinter Z4 1801','impressao','impressao','impressao','MyPrinter'],
 ['Baysoon BN-1602Li UV','impressao','impressao','impressao','UV rolo'],
 ['NovaJet GTW2513','impressao','impressao','impressao','NovaJet · UV plana'],
 ['Ninacut','recorte','impressao','cartela','Nina Cut'],
 ['NovaCut AKCN-59 CCD-CS','recorte','impressao','recorte','Plotter de Recorte'],
 ['Router CNC fictícia','corte','router','router','Router CNC'],
 ['NovaCut Magic CCD 1325 MF 300 W','corte','router','router','NovaCut Magic · Laser CO₂'],
 ['Laser fibra fictícia','corte','router','router','Laser fibra'],
 ['Seccionadora fictícia','corte','router','router','Seccionadora'],
 ['Baysoon BN-300 UV DTF','brindes','uv','uv','Impressora DTF UV'],
 ['Metalique Laser Fiber','brindes','uv','uv','Metalique Fibra']
];
for(const [nome,uso,setor,passo,titulo] of equipamentos){
 test('Máquina · '+titulo+' mantém o cartão em uma única fila e respeita o bloqueio',async()=>{
  const p=abrir([passo],'pronto',[{id:'equip',nome,uso,disponivel:false,setores:[setor]}]);
  const s=p.ui.s;
  s.tarefas[0].maquinaPlanejadaId='equip';
  const antes=structuredClone(s),html=await p.tocar('setor',setor);
  A.ok(html.includes(titulo));A.match(html,/Sem liberação para executar/);
  const fila=html.split('data-fila-id="equip"')[1].split('</section>')[0];
  A.deepEqual(ids(fila),[s.tarefas[0].id]);
  A.deepEqual(ids(html),desejadas(s.tarefas));
  const outro=await p.tocar('modo214','postos');
  A.doesNotMatch(outro,/data-fx="selecionar"/);
  A.deepEqual(ids(outro),ids(html));
  A.deepEqual(ids(await p.tocar('modo214','maquinas')),ids(html));
  A.deepEqual(s,antes);
 });
}

function cenarioCampo(){
 const item={osId:'A',itemId:'i'};
 const o={id:'A',itens:[{id:'i',contexto:{}}]};
 const t={...item,id:'t',grupo:'Instalação',estado:'prevista'};
 const r={...item,etapa:'programar',visitas:[],planos:[],pendencias:[]};
 const l={...item,destino:'instalacao',pronta:true,livre:1,materiaisPendentes:0};
 const v={osId:'A',id:'v',equipeId:'e',veiculoId:'f',tarefas:['t']};
 const p={...item,id:'p',simulacao:true,destino:'instalacao',equipeId:'e',veiculoId:'f'};
 const a={...item,id:'p',pre:[]};
 const s={os:[o],instalacao214:[r],resumoSaidas208:{linhas:[l]},visitas:[],saidas208:[],controles214:[]};
 function agendar(){
  s.visitas=[v];r.visitas.push(v.id);r.etapa='programada';t.visitaId=v.id;l.livre=0;
 }
 function simular(){
  s.saidas208=[p];s.controles214=[a];r.planos.push(p.id);r.etapa='programada';l.livre=0;
 }
 function sair(){
  agendar();v.liberada=true;v.saida={em:50};r.etapa='campo';
 }
 function fechar(){
  sair();v.provas={antes:'1',durante:'2',depois:'3',relato:'4',aceite:'5'};
  v.aceite={};v.conferencia={};v.retorno={};t.estado='concluida';r.etapa='concluida';
 }
 return {s,o,t,r,l,v,p,a,agendar,simular,sair,fechar};
}
for(const [nome,fase,preparar] of [
 ['aguarda escala','programar',()=>{}],
 ['previsão da O.S. não reserva equipe','pre',({o})=>o.itens[0].contexto.data='2029-02-01'],
 ['produção pendente prevalece sobre a data','producao',({l,o})=>{o.itens[0].contexto.data='2029-02-01';l.pronta=false}],
 ['kit incompleto','checar',({l})=>l.kitLivre=0],
 ['equipe agendada não libera a saída','escala',({agendar})=>agendar()],
 ['plano simulado completo não libera visita','checar',({simular,a})=>{simular();a.antes={};a.pre=['cliente','local','produto','equipe','kit','seguranca']}],
 ['liberação interna dispensa deslocamento','liberada',({sair,v})=>{sair();v.interna=true}],
 ['saída não confirma chegada','saida',({sair})=>sair()],
 ['início em campo registrado','campo',({sair,v})=>{sair();v.provas={antes:'1'}}],
 ['finalização da tarefa não substitui o aceite','conferir',({sair,t})=>{sair();t.estado='concluida'}],
 ['impedimento pede uma nova ida','retorno',({sair,v})=>{sair();v.tarefas=[];v.impedidas=[{id:'t'}]}],
 ['solicitação do plano mantém retorno','retorno',({simular,a})=>{simular();a.retorno=true}],
 ['aceite simulado não conta como finalizado','conferir',({simular,r})=>{simular();r.etapa='simulada'}],
 ['aceite oficial confirmado pelo motor','final',({fechar})=>fechar()],
 ['evidência faltante retém conclusão','revisar',({fechar,v})=>{fechar();delete v.provas.antes}],
 ['outra O.S. não fornece a visita','revisar',({agendar,v})=>{agendar();v.osId='B'}],
 ['outra visita não fornece a equipe','revisar',({agendar,t})=>{agendar();t.visitaId='outra'}],
 ['plano cancelado não é agendamento','revisar',({simular,p})=>{simular();p.cancelada=true}],
 ['conferência com item divergente','revisar',({simular,a})=>{simular();a.itemId='outro'}],
 ['saldo repetido não gera nova tarefa','revisar',({s,l})=>s.resumoSaidas208.linhas.push({...l})],
 ['duas referências à mesma visita não duplicam o crédito','revisar',({agendar,r})=>{agendar();r.visitas.push('v')}]
]){
 test('Programação de instalação · '+nome,()=>{
  const {posicoesCampo219}=abrir(),c=cenarioCampo();
  preparar(c);
  const antes=structuredClone(c.s);
  const resultado=posicoesCampo219(c.s)(c.t);
  A.equal(resultado.id,fase);
  if(c.s.saidas208.length&&fase!=='revisar')A.equal(resultado.simulado,true);
  A.deepEqual(c.s,antes);
 });
}
test('O posto configurado usa o título da etapa sem criar tarefa nem inferir pela descrição do cliente',async()=>{
 const p=abrir(['portas','ferragens']),s=p.ui.s,t=s.tarefas[0];
 const nome='Ensamblar <folhas>';
 s.modelos209=[{etapas:[{nome,operacao:'portas',setor:'portas'}]}];
 s.os[0].itens[0].nome=nome;
 const sem=await p.tocar('setor','portas');
 A.match(sem,/Ensamblar &lt;folhas&gt;/);
 A.doesNotMatch(sem,/Ensamblar <folhas>/);
 const coluna=html=>html.split('data-etapa214="custom219-0"')[1].split('</section>')[0];
 A.deepEqual(ids(coluna(sem)),[]);
 t.nome=nome;t.referencia209={};
 const com=p.mostrar();
 A.deepEqual(ids(coluna(com)),[t.id]);
 A.deepEqual(ids(com),ids(sem));
});
test('Postos · processo alterado não apaga o título histórico nem duplica a fila',async()=>{
 const p=abrir(['serralheria']),s=p.ui.s,t=s.tarefas[0];
 t.referencia209={};t.nome='Soldagem';
 s.modelos209=[{etapas:[{nome:'Soldagem',setor:'serralheria',operacao:'serralheria'}]}];
 const html=await p.tocar('setor','serralheria');
 A.deepEqual(ids(html.split('data-etapa214="solda219"')[1].split('</section>')[0]),[t.id]);
 A.equal(html.includes('data-etapa214="custom219-'),false);
 s.modelos209=[];
 A.deepEqual(ids(p.mostrar()),ids(html));
});
test('Postos · referências de produto mantêm os IDs da operação e do teste elétrico',async()=>{
 const p=abrir(['corpo','montagem-letras','eletrica','teste-eletrico']),s=p.ui.s;
 const html=await p.tocar('setor','familia-letras');
 const teste=s.tarefas.find(t=>t.operacao209==='teste-eletrico');
 A.deepEqual(ids(html.split('data-etapa214="teste219"')[1].split('</section>')[0]),[teste.id]);
 A.deepEqual(ids(html),desejadas(s.tarefas));
});
test('Postos · uma etapa reprogramada conserva a referência do setor atual',()=>{
 const p=abrir(),t={id:'t',setorId:'portas',area210:'portas',operacao209:'portas',referencia209:{},nome:'Ferragens',estado:'fila',movimentos:[{origem:'impressao'}]};
 const g={id:'portas',etapas:[{id:'reprogramada',nome:'Reprogramação',tarefas:[t,t]}]};
 const resultado=p.postosInternos219(p.ui.s,g).etapas;
 A.equal(resultado.flatMap(e=>e.tarefas).length,1);
 A.equal(resultado.find(e=>e.id==='reprogramada').tarefas[0],t);
});

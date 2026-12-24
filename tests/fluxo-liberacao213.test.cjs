'use strict';
// O.S., pessoas, materiais, equipamentos e credenciais fictícios.
const test=require('node:test'),A=require('node:assert/strict');
const {aplicar,perfil,vazio,visao,recalcular,motivo}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const agora=Date.parse('2026-12-09T11:00:00Z');
const pcp={id:'000001',papel:'pcp'},admin={id:'000002',papel:'admin'},operador='000003',conferente='000004',coord={id:'000005',nome:'Coordenação fictícia'};
function base(){
 const s=vazio('exemplo');
 s.pessoas=[pcp,admin,{id:operador},{id:conferente},coord].map(x=>({...x,nome:'Teste '+x.id,ativo:true,habilitado:true}));
 const setores=['impressao','instalacao'];
 s.aprovadores=[{pessoaId:coord.id,setores,funcao:'Coordenação'}];
 s.terminais=[{id:'posto',setores,ate:agora+50000}];
 s.acessos=[{pessoaId:operador,setorId:'impressao',executar:true,conferir:true},
  {pessoaId:conferente,setorId:'impressao',conferir:true},{pessoaId:operador,setorId:'instalacao',executar:true}];
 s.os=[{id:'os',liberada:true,numero:'EXEMPLO',itens:[{id:'i',qtd:2,nome:'Item fictício'}]}];
 s.tarefas=[{id:'a',osId:'os',itemId:'i',nome:'Imprimir',qtd:2,grupo:'',setorId:'impressao',pessoaId:operador,passagens:[],estado:'prevista',dependencias:[]}];
 return s;
}
const contexto=(s,u)=>typeof u==='string'?perfil(s,{id:u},agora,s.terminais[0]):perfil(s,u,agora);
function ler(s,u=pcp){return visao(s,contexto(s,u)).s.tarefas}
function dados(s,id='a'){return ler(s).find(t=>t.id===id).liberacao213}
function executar(s,u,c){return aplicar(s,{versaoFluxo:s.versao,evento:'exemplo-'+s.versao,...c},contexto(s,u))}
test('PCP e gestão veem só a projeção da leitura. O posto e a aprovação mantêm o escopo',()=>{
 let s=base();
 s.tarefas[0].grupo='Produção';
 s=executar(s,pcp,{tipo:'jpg.enviar',osId:'os',itemId:'i',tarefas:['a'],grupo:'Produção',nome:'Arte',digest:'a'.repeat(64),blobId:'arte'});
 const antes=structuredClone(s);
 A.deepEqual(dados(s),{estado:'pendente',faltas:['Aguarda JPG aprovado para este posto'],proximas:[]});
 A.deepEqual(ler(s,admin)[0].liberacao213,dados(s));
 for(const perfil of [operador,coord]){
  const tt=ler(s,perfil);
  A.equal(tt.length,1);
  A.ok(!Object.hasOwn(tt[0],'liberacao213'));
 }
 A.deepEqual(structuredClone(s),antes);
 s=executar(s,coord,{tipo:'jpg.aprovar',id:s.pranchas[0].id,versao:s.pranchas[0].versao,tarefas:['a']});
 A.equal(dados(s).estado,'liberada');
 A.ok(!Object.hasOwn(s.tarefas[0],'liberacao213'));
});
test('Frentes paralelas e conferência independente, sem incluir tarefas canceladas',()=>{
 let s=base();const a=s.tarefas[0];
 a.componente='Lona';
 s.tarefas.push({...a,id:'b',componente:'Base',nome:'Cortar',passagens:[]},
  {...a,id:'c',componente:'',nome:'Conferir',conferencia:true,dependencias:['a','b'],passagens:[]},
  {...a,id:'d',estado:'cancelada',dependencias:['a'],passagens:[]});
 recalcular(s,agora);
 A.deepEqual(dados(s),{estado:'liberada',faltas:[],proximas:['Conferir']});
 A.equal(motivo(s,s.tarefas[2],agora),'Aguarda Lona / Imprimir, Base / Cortar');
 A.deepEqual(dados(s,'c').faltas,['Aguarda Lona / Imprimir','Aguarda Base / Cortar']);
 s=executar(s,operador,{tipo:'finalizar',id:'a'});
 A.equal(dados(s).estado,'concluida');
 A.deepEqual(dados(s,'c').faltas,['Aguarda Base / Cortar']);
 s=executar(s,operador,{tipo:'finalizar',id:'b'});
 A.deepEqual(dados(s,'c').faltas,['A conferência requer outra pessoa']);
 s.tarefas[2].pessoaId=conferente;
 A.equal(dados(s,'c').estado,'liberada');
 s.tarefas[0].revisar=true;
 A.equal(dados(s).estado,'revisao');
 A.equal(dados(s,'c').estado,'revisao');
 A.match(dados(s,'c').faltas[0],/revisão/);
});
test('Máquina planejada, materiais, habilitação, configuração e revogação do posto',()=>{
 const s=base(),t=s.tarefas[0];
 Object.assign(t,{recurso:true,maquinaPlanejadaId:'m',materiais:['tinta','lona']});
 s.materiais=['tinta','lona'].map(id=>({id,nome:id,reservado:0,demanda:2}));
 recalcular(s,agora);
 A.equal(motivo(s,t,agora),'Falta material de tinta');
 A.deepEqual(dados(s).faltas,['Falta material de tinta','Falta material de lona','Máquina planejada. Aguardando confirmação para execução']);
 s.materiais.forEach(x=>x.reservado=2);
 delete t.maquinaPlanejadaId;
 A.deepEqual(dados(s).faltas,['Escolher uma máquina compatível']);
 t.maquinaId='m';
 s.maquinas=[{id:'m',disponivel:false,setores:['impressao']}];
 A.deepEqual(dados(s).faltas,['Habilitação a confirmar','Máquina indisponível']);
 s.qualificacoes=[{pessoaId:operador,recurso:'m',ate:agora+500}];
 s.maquinas[0].disponivel=true;
 recalcular(s,agora);
 A.equal(dados(s).estado,'liberada');
 s.estrutura={ativa:{maquinas:[{id:'m',manutencao:true}]}};
 A.deepEqual(dados(s).faltas,['Máquina em manutenção ou inativa']);
 delete s.estrutura;
 s.terminais[0].revogado=true;
 A.match(dados(s).faltas[0],/posto/);
 s.terminais[0].revogado=false;
 s.acessos[0].ate=agora;
 A.match(dados(s).faltas[0],/permissão/);
});
test('Tratativa, correção, reinspeção e bloqueio de origem são distintos',()=>{
 let s=base();recalcular(s,agora);
 s=executar(s,operador,{tipo:'retrabalho',id:'a',motivo:'Medida'});
 A.deepEqual(dados(s),{estado:'revisao',faltas:['PCP deve avaliar a ocorrência'],proximas:[]});
 s=executar(s,pcp,{tipo:'corrigir',id:'a',causa:'Refazer o item de teste'});
 A.equal(dados(s).estado,'liberada');
 s=executar(s,operador,{tipo:'finalizar',id:'a'});
 A.deepEqual(dados(s),{estado:'revisao',faltas:['Reinspeção independente'],proximas:[]});
 s.os[0].bloqueada=true;
 A.deepEqual(dados(s).faltas,['Origem ou identidade em revisão']);
});
test('Instalação só libera com equipe, saída efetiva e arte aprovada para a visita',()=>{
 let s=base();
 Object.assign(s.tarefas[0],{nome:'Instalar',grupo:'Instalação',setorId:'instalacao',pessoaId:''});
 s.equipes=[{id:'time',nome:'Equipe fictícia',pessoas:[operador]}];
 A.deepEqual(dados(s).faltas,['Aguarda JPG aprovado para este posto','Programar e liberar a saída']);
 s=executar(s,pcp,{tipo:'visita.programar',visita:{osId:'os',equipeId:'time',pessoas:[operador],interna:true,tarefas:['a'],data:'2026-12-09',inicio:'08:00',fim:'10:00',nome:'Visita fictícia',acesso:'Entrada',local:'Teste',volumes:'1',ferramentas:'Kit'}});
 s=executar(s,pcp,{tipo:'jpg.enviar',osId:'os',itemId:'i',tarefas:['a'],nome:'Instalação teste',grupo:'Instalação',digest:'b'.repeat(64),blobId:'exemplo'});
 s=executar(s,coord,{tipo:'jpg.aprovar',id:s.pranchas[0].id,versao:s.pranchas[0].versao,tarefas:['a']});
 A.deepEqual(dados(s).faltas,['Liberar a saída da equipe']);
 s=executar(s,pcp,{tipo:'visita.saida',osId:'os',id:s.visitas[0].id,revisao:s.visitas[0].revisao,cliente:true,carga:true,presenca:true,seguranca:true});
 A.equal(dados(s).estado,'liberada');
 s.pessoas.find(p=>p.id===operador).habilitado=false;
 A.equal(dados(s).estado,'pendente');
});

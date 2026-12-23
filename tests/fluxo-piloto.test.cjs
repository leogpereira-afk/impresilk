'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {maquinasPiloto,contaPessoal,ficha,mesmaFicha,pessoasRH,escopoAutorizado,atenderFluxo}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {aplicar,vazio,visao,perfil}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const agora=Date.parse('2026-12-22T10:00:00Z');
const adesao={chave:'impressao-acabamento',ativo:true,empresa:'impresilk',inicio:'2026-12-20',fim:'2027-01-12',setores:['impressao','acabamento']};
const origem={id:'ficha',erpId:'erp',categoria:'LONAS',registro:{numero:'XYZ',cliente:'Exemplo',itens:[{uid:'a',descricao:'Exemplo',qtde:'2'}]}};
const conta={id:'conta',id_pessoa:'000010',ativo:true,tipo:'pessoa',usuario:'diretoria'};
const papeis=[{login:'conta-privada',conta_id:'conta'}];
const pessoa={idPessoa:'000010',statusId:'ativo',empresa:'Impresilk',nome:'Exemplo'};
test('Sem adesão explícita da empresa e dos dois setores fica desligado',()=>{
 for(const r of [null,{},...[{ativo:false},{empresa:'outra'},{inicio:'2027-01-02'},{fim:'2026-12-22'},{fim:'2027-05-01'},{setores:['impressao','externo']}].map(p=>({...adesao,...p}))]){
  A.throws(()=>escopoAutorizado(r,agora,'1'),/ativo/);
 }
 A.throws(()=>escopoAutorizado(adesao,agora,'0'),/ativo/);
 A.throws(()=>escopoAutorizado(adesao,agora,'1','outra'),/ativo/);
 A.equal(escopoAutorizado(adesao,agora).piloto,true);
});
test('Conta pessoal inequívoca e vínculo de RH vigente, sem confiar em nome',()=>{
 const ler=(sub,contas=[conta],id)=>contaPessoal({sub,id},papeis,contas,agora).id;
 A.equal(ler('conta-privada'),'000010');A.equal(ler('diretoria'),'000010');
 for(const obj of [{ativo:false},{tipo:'funcao'},{valido_ate:'2025-01-01'},{id_pessoa:null}])A.throws(()=>ler('diretoria',[{...conta,...obj}]));
 A.throws(()=>ler('diretoria',[conta,conta]));A.throws(()=>ler('diretoria',[conta],'000009'));A.throws(()=>ler('Exemplo'));
 A.ok(pessoasRH([pessoa],true)[0].ativo);
 for(const obj of [{empresa:''},{empresa:'Outra'},{statusId:'desligado'},{idPessoaAnteriores:['000010']}])A.ok(!pessoasRH([{...pessoa,...obj}],true)[0].ativo);
});
test('JSONB reordenado mantém a ficha, mudança de vínculo, prazo ou peça a retém',()=>{
 const p=ficha(origem,'impresilk'),o={...p,id:'nova',itens:[{nome:'Exemplo',qtd:2,id:'a'}]};
 A.ok(mesmaFicha(p,o));
 for(const obj of [{erpId:'alterado'},{prazo:'outro'},{origemId:'outro'},{bloqueada:true},{itens:[{...p.itens[0],qtd:1}]}])A.ok(!mesmaFicha({...p,...obj},o));
});
function base(){
 const s=vazio('impresilk');s.piloto=true;s.setores=s.setores.filter(t=>adesao.setores.includes(t.id));
 s.pedidos=[ficha(origem,'impresilk')];s.pessoas=[{id:'000010',ativo:true}];return s;
}
const montar=(s,c)=>aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:s.versao,...c},perfil(s,{id:'000010',papel:'pcp'},agora));
const etapas=[
 {chave:'a',nome:'Imprimir',recurso:true,grupo:'Produção',setorId:'impressao'},
 {chave:'b',nome:'Acabamento',grupo:'Produção',setorId:'acabamento',dependencias:['a']},
 {chave:'c',nome:'Conferir',grupo:'',conferencia:true,setorId:'acabamento',dependencias:['b']}
].map(t=>({...t,qtd:2,itemId:'a'}));
test('Um roteiro desde impressão até conferência, sem desvio nem ação no ERP',()=>{
 const s=montar(base(),{tipo:'os.abrir',pedidoId:'ficha'}),osId=s.os[0].id;
 const gravar=e=>montar(s,{tipo:'os.roteiro',osId,etapas:e});
 for(const obj of [{setorId:'pcp'},{grupo:'Instalação'},{qtd:1},{recurso:false}])A.throws(()=>gravar([{...etapas[0],...obj},...etapas.slice(1)]));
 A.throws(()=>gravar(etapas.slice(0,2)));
 const plano=gravar(etapas);
 for(const tipo of ['material.receber','visita.programar','os.dependencias','os.retirar','os.fechar'])A.throws(()=>montar(plano,{tipo,osId}),/restrito/);
 const liberado=montar(plano,{tipo:'os.liberar',osId,comercial:true,diretoria:true,medicao:true,dossie:true,tecnica:true});
 A.equal(liberado.tarefas[0].estado,'espera');A.equal(liberado.tarefas[1].estado,'prevista');
 A.equal(visao(liberado,perfil(liberado,{papel:'admin',id:'000010'},agora)).s.piloto,true);
});
test('Primeira leitura exibe apenas origens e máquinas elegíveis sem alterar dados',async()=>{
 const tabelas={pcp_fluxo:null,acesso_conta:[conta],acesso_papel:papeis,painel_registros:[{id:'a',tipo:'maquina',nome:'Roland SG-540'},{tipo:'veiculo',nome:'Exemplo'},{tipo:'maquina',nome:'Router exemplo'}]};
 let em=new Date().toISOString();
 const dep={...escopoAutorizado(adesao,agora),cracha:{sis:'pcp',papel:'admin',sub:'diretoria'},rh:async()=>[pessoa],sb:{
  from(k){A.ok(Object.hasOwn(tabelas,k));let data=tabelas[k];const q={select:()=>q,eq:(campo,v)=>{if(campo==='colecao'&&v==='patrimonio')data=[{origem:'a',setor:'IMP',situacao:'uso'}];return q},in:()=>q,maybeSingle:async()=>({data}),then:ok=>ok(q.maybeSingle())};return q},
  rpc:async k=>k==='acesso_revogado'?{data:false}:k==='pcp_fluxo_candidatas'?{data:{em,ordens:[origem]}}:A.fail(k)
 }};
 const {s}=await atenderFluxo({op:'ler'},dep);
 A.deepEqual(s.setores.map(t=>t.id),adesao.setores);A.equal(s.pedidos.length,1);A.equal(s.os.length,0);
 A.equal(s.maquinas[0].uso,'impressao');A.equal(s.maquinas.length,1);A.ok(!s.maquinas[0].disponivel);A.equal(s.veiculos.length,0);
 em=null;await A.rejects(atenderFluxo({op:'ler'},dep),/carteira/);
});
test('Catálogo por vínculo único no Patrimônio, setor, condição e modelo exato',()=>{
 const nomes=['Roland SG-540','MyPrinter Z4 1801','Ampla Targa XT 3216','Baysoon BN-1602Li UV','NovaJet GTW2513','Ninacut','NovaCut AKCN-59 CCD-CS','Baysoon BN-300 UV DTF','NovaCut Magic CCD 1325 MF 300 W','Roland SG-540 cópia'];
 const ativos=nomes.map((nome,i)=>({nome,id:'maq'+i,tipo:'maquina',status:''}));
 const bens=ativos.map(a=>({origem:a.id,setor:'IMP',situacao:'uso'}));
 const catalogo=maquinasPiloto(ativos,bens);
 A.deepEqual(catalogo.map(m=>m.uso),[...Array(5).fill('impressao'),'recorte','recorte']);
 const a=ativos[0],b=bens[0];
 A.equal(maquinasPiloto([{...a,nome:' roland  SG-540 ',status:'Ativa'}],[b]).length,1);
 for(const itens of [[],[b,b],[{...b,origem:'x'}],[{...b,setor:'COR'}],[{...b,situacao:'manutencao'}]])A.deepEqual(maquinasPiloto([a],itens),[]);
 for(const itens of [[a,a],[{...a,tipo:'veiculo'}],[{...a,status:'inativa'}]])A.deepEqual(maquinasPiloto(itens,[b]),[]);
});
test('Registro de plotter não habilita operador nem permite imprimir nele',()=>{
 const s=base();s.maquinas=[{id:'rec',uso:'recorte',setores:[],disponivel:false}];
 const salvo=aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:0,tipo:'recurso',classe:'maquina',id:'rec',setores:['impressao'],disponivel:false},perfil(s,{id:'000010',papel:'admin'},agora));
 A.equal(salvo.qualificacoes.length,0);A.equal(salvo.recursos[0].disponivel,false);
 const o=montar(salvo,{tipo:'os.abrir',pedidoId:'ficha'});
 const p=montar(o,{tipo:'os.roteiro',osId:o.os[0].id,etapas});
 p.maquinas[0].disponivel=true;
 const atribuir=()=>montar(p,{tipo:'atribuir',id:p.tarefas[0].id,maquinaId:'rec',compatibilidade:true});
 A.throws(atribuir,/recorte/);
 p.maquinas[0].uso='impressao';A.equal(atribuir().tarefas[0].maquinaId,'rec');
});

'use strict';
// Planejamento fictício. Nenhuma operação de estoque, posto ou entrega.
const test=require('node:test');
const A=require('node:assert/strict');
const {comandoKits,resumoKits}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const pcp={pcp:true,posto:false,id:'pcp-teste',agora:12345678};
function estado(qtd=10,saida='instalacao'){
 return {empresa:'teste',os:[{empresa:'teste',id:'o',itens:[{id:'i',qtd,nome:'Teste'}],caminhos:[{itemId:'i',saida}]}],
  tarefas:[{id:'x',osId:'o',itemId:'i',estado:'prevista'}],pessoas:[],acessos:[],materiais:[],pranchas:[]};
}
const resumo=s=>resumoKits(s).itens[0];
const aplicarKit=(s,acao,extras={},ctx=pcp)=>comandoKits(s,{tipo:'kit.'+acao,osId:'o',itemId:'i',kitId:s.kits?.[0].id,
 referencia:'Doc. de teste',revisao:'R1',compativel:true,parte:0,posicoes:'1',...extras},ctx);
function plano(s,modelo='letra-luz',lote=3){
 aplicarKit(s,'planejar',{referencia:'R1',modelo,lote});
}
function receber(s,parte,posicoes){aplicarKit(s,'receber',{parte,posicoes})}
function completar(s,posicoes){
 aplicarKit(s,'montar',{posicoes});
 aplicarKit(s,'conferir',{posicoes,criterios:resumo(s).qualidade});
 aplicarKit(s,'embalar',{posicoes});
 aplicarKit(s,'separar',{posicoes,criterios:resumo(s).expedicao});
}
test('Letras · oito corpos, dez faces, oito fundos e seis conjuntos de iluminação dependem da posição exata',()=>{
 const s=estado(),antes=structuredClone(s);plano(s);
 receber(s,0,'1-8');receber(s,1,'1-10');receber(s,2,'3-10');receber(s,3,'1-6');
 A.equal(resumo(s).aptas,4);A.equal(resumo(s).posicoes,'3-6');
 const foto=structuredClone(s);
 A.throws(()=>aplicarKit(s,'montar',{posicoes:'3-7'}));A.deepEqual(s,foto);
 receber(s,2,'1-2');A.equal(resumo(s).posicoes,'1-6');
 completar(s,'1-6');const r=resumo(s);
 A.equal(r.prontas,6);A.equal(r.separadas,'1-6');A.equal(r.lotesProntos,2);A.equal(r.aptas,0);A.equal(r.faltas,'7-10');
 const {kits,...depois}=s;A.deepEqual(depois,antes);A.equal(kits[0].movimentos.at(-1).por,pcp.id);
 A.equal(kits[0].movimentos.at(-1).em,pcp.agora);
});
test('A perda de uma face bloqueia só a letra afetada e exige nova montagem e conferência',()=>{
 const s=estado();plano(s);
 for(let j=0;j<4;j++)receber(s,j,'1-10');
 completar(s,'1-10');aplicarKit(s,'retrabalho',{parte:1,posicoes:'4'});
 A.equal(resumo(s).prontas,9);A.equal(resumo(s).reparos,'4');
 aplicarKit(s,'perda',{parte:1,posicoes:'4'});
 A.equal(resumo(s).separadas,'1-3, 5-10');A.equal(s.kits[0].perdas,1);A.throws(()=>aplicarKit(s,'perda',{parte:1,posicoes:'4'}));
 receber(s,1,'4');A.equal(s.kits[0].reposicoes,1);A.equal(resumo(s).aptas,1);
 A.throws(()=>aplicarKit(s,'embalar',{posicoes:'4'}));
 completar(s,'4');A.equal(resumo(s).prontas,10);A.equal(resumo(s).lotesProntos,4);
});
for(const qtd of [10,100,500,1000])test('Brindes · amostra e lotes por posição em '+qtd+' unidades',()=>{
 const s=estado(qtd,'entrega');plano(s,'brinde',7);
 const posicoes='1-'+qtd;
 aplicarKit(s,'transporte',{posicoes});
 A.equal(resumo(s).componentes[0].viagem,posicoes);A.equal(resumo(s).componentes[0].recebidas,0);
 receber(s,0,posicoes);A.throws(()=>receber(s,1,posicoes),/amostra/);
 aplicarKit(s,'amostra');A.throws(()=>aplicarKit(s,'amostra'));
 receber(s,1,posicoes);A.equal(resumo(s).aptas,qtd);
 completar(s,posicoes);const r=resumo(s);
 A.equal(r.lotesProntos,Math.ceil(qtd/7));A.equal(r.prontas,qtd);A.equal(r.embaladas,qtd);
 A.equal(r.expedicao.includes('Equipe e transporte'),false);
 A.equal(r.qualidade.includes('Iluminação testada'),false);
 A.ok(JSON.stringify(s).length<7000);A.ok(r.lotes.length<=24);
});
test('Recusa faixas repetidas, malformadas, incompatíveis e duplicadas sem gravar parcialmente',()=>{
 const s=estado();plano(s);
 for(const posicoes of ['','1-', '1-3,03', '0','11','1.5','3-2','01,1','1-10000',null,[1], '3;4']){
  A.throws(()=>receber(s,0,posicoes));
 }
 for(const extra of [{parte:4},{parte:-1},{parte:null},{revisao:'outra'},{compativel:'true'},{referencia:' '}])A.throws(()=>aplicarKit(s,'receber',extra));
 A.equal(s.kits[0].movimentos.length,0);receber(s,0,'10');
 A.throws(()=>receber(s,0,'1-10'));A.equal(resumo(s).componentes[0].recebidas,1);
});
test('Nenhuma etapa pode pular qualidade, referência, embalagem ou identificação do destino',()=>{
 const s=estado(1);plano(s,'letra-luz',1);for(let j=0;j<4;j++)receber(s,j,'1');
 const r=resumo(s);A.ok(r.qualidade.includes('Iluminação testada'));A.ok(r.expedicao.includes('Equipe e transporte'));
 A.throws(()=>aplicarKit(s,'conferir',{criterios:r.qualidade}));aplicarKit(s,'montar');
 A.throws(()=>aplicarKit(s,'conferir',{criterios:r.qualidade.slice(0,-1)}));
 A.throws(()=>aplicarKit(s,'conferir',{criterios:r.qualidade,referencia:' '}));
 A.throws(()=>aplicarKit(s,'embalar'));aplicarKit(s,'conferir',{criterios:r.qualidade});
 A.throws(()=>aplicarKit(s,'separar',{criterios:r.expedicao}));aplicarKit(s,'embalar');
 A.throws(()=>aplicarKit(s,'separar',{criterios:r.expedicao.slice(1)}));
 aplicarKit(s,'separar',{criterios:r.expedicao});A.equal(resumo(s).prontas,1);
 A.throws(()=>aplicarKit(s,'separar',{criterios:r.expedicao}));
});
test('A revisão de JPG invalida o plano sem apagar o histórico anterior ou misturar versões',()=>{
 const s=estado();plano(s,'simples');receber(s,0,'1-3');
 const antigo=s.kits[0].id;s.pranchas.push({id:'p',ativa:true,itemId:'i',osId:'o',revisao:2,versao:3});
 A.ok(resumo(s).trava);A.equal(resumo(s).aptas,0);A.throws(()=>aplicarKit(s,'montar'));
 A.throws(()=>plano(s,'simples'));
 aplicarKit(s,'planejar',{lote:2,modelo:'placa',substituir:true,referencia:'R2'});
 A.throws(()=>aplicarKit(s,'planejar',{lote:1,modelo:'placa',substituir:true,referencia:'R1'}));
 A.equal(s.kits.length,1);A.equal(s.kits[0].anteriores[0].id,antigo);A.equal(resumo(s).trava,'');
 A.throws(()=>aplicarKit(s,'receber',{kitId:antigo,revisao:'R2'}));
 A.equal(resumo(s).componentes[0].recebidas,0);
});
test('Vínculo de O.S., papel, posto, origem e dados de quantidade são revalidados',()=>{
 for(const qtd of [0,1.2,1001,'20'])A.throws(()=>plano(estado(qtd)));
 const s=estado();
 for(const props of [{pcp:false,gestao:true},{posto:true},{id:''}]){
  A.throws(()=>aplicarKit(s,'planejar',{modelo:'placa',lote:3},{...pcp,...props}),{status:403});
 }
 for(const alteracao of [{osId:'x'},{itemId:'x'},{lote:0},{lote:11},{modelo:'tal'}])A.throws(()=>aplicarKit(s,'planejar',{modelo:'placa',lote:2,...alteracao}));
 A.equal(s.kits,undefined);plano(s,'lona');
 for(const k of ['bloqueada','encerrada']){s.os[0][k]=true;A.throws(()=>receber(s,0,'1'));delete s.os[0][k]}
 s.tarefas[0].revisar=true;A.throws(()=>receber(s,0,'1'));s.tarefas[0].revisar=false;
 s.os[0].empresa='outra';A.throws(()=>receber(s,0,'1'));
});
test('Sem destino, não separa para saída. O saldo de outra O.S. não completa o conjunto.',()=>{
 const s=estado(2,'pronto');plano(s,'simples',2);
 s.os.push({...structuredClone(s.os[0]),id:'outra'});
 aplicarKit(s,'planejar',{osId:'outra',lote:1,modelo:'simples',referencia:'R1'});
 receber(s,0,'1-2');A.equal(resumoKits(s).itens[1].aptas,0);
 A.throws(()=>aplicarKit(s,'montar',{osId:'outra'}));
 aplicarKit(s,'montar');aplicarKit(s,'conferir',{criterios:resumo(s).qualidade});aplicarKit(s,'embalar');
 A.throws(()=>aplicarKit(s,'separar',{criterios:resumo(s).expedicao}),/saída/);
});

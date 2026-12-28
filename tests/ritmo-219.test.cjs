'use strict';
// Ensaios com dados fictícios. Sem rede, relógio local nem gravação.
const test=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},setInterval(){},
 document:{body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}}};
vm.runInNewContext(src.replace(/\}\)\(\);\s*$/,
 'Object.assign(globalThis,{leituraRitmo219,painelRitmo219,moverNaFila219,podeOrdenar219,posicoes219,recorteOrdem219});})();'),env);
const {leituraRitmo219:ler,painelRitmo219:tela}=env;
const hora=3600000,agora=Date.parse('2028-02-19T01:43:00Z'),ctx={agora,pcp:true};
function sim(){
 const s={piloto:true,os:[],tarefas:[],maquinas:[{id:'m',nome:'Máquina fictícia',uso:'impressao',disponivel:true,setores:['impressao']}],
  pessoas:[{id:'p',ativo:true}],qualificacoes:[{pessoaId:'p',recurso:'m'}],
  operadoresQuadro:[{pessoaId:'p',executar:true,setorId:'impressao'}]};
 for(let i=0;i<4;i++){
  const osId='ordem-'+i,fim=agora-i*hora;
  s.os.push({id:osId,numero:'Exemplo '+i,liberada:true,criada:fim-40*hora,itens:[{id:'a',nome:'Adesivo'}]});
  s.tarefas.push({id:'t'+i,osId,itemId:'a',nome:'Imprimir',maquinaId:'m',setorId:'impressao',qtd:2,
   estado:i?'concluida':'fila',fim:i?fim:null,tempo:{inicio:fim-6*hora},filaMaquina:fim-(i||1)*hora});
 }
 return s;
}

test('Ritmo · média da última entrada e mediana comparável têm bases distintas',()=>{
 const s=sim(),antes=JSON.stringify(s),d=ler(s,ctx);
 a.equal(d.processos[0].total,3);a.equal(d.processos[0].ordens.size,3);
 a.equal(d.filas[0].ativas.length,1);a.equal(d.filas[0].feitas,3);
 a.equal(d.filas[0].tempos.reduce((a,v)=>a+v,0),6*hora);
 a.equal(d.filas[0].referencia.fim,agora+hora);
 a.equal(d.filas[0].referencia.n,3);
 a.match(tela(s,ctx),/Referência de término/);
 a.equal(JSON.stringify(s),antes);
});
test('Ritmo · a janela usa a data de Brasília, inclui o limite e exclui o futuro',()=>{
 const s=sim(),corte=Date.parse('2028-02-12T03:00:00Z');
 s.tarefas[1].fim=corte;s.tarefas[2].fim=corte-1;s.tarefas[3].fim=agora+1;
 const d=ler(s,ctx);
 a.equal(d.inicio,corte);a.equal(d.processos[0].total,1);
 a.equal(d.filas[0].tempos.length,0);
});
test('Ritmo · ignora cartão repetido e O.S. cancelada, inclui histórico de O.S. encerrada',()=>{
 const s=sim();s.tarefas.push(s.tarefas[1]);s.os[1].encerrada=agora;s.os[2].cancelada=true;
 a.equal(ler(s,ctx).processos[0].total,2);
});
test('Ritmo · conferência, saída e revisão não geram produção concluída',()=>{
 const s=sim();s.tarefas[1].conferencia=true;s.tarefas[2].saida='retirada';s.tarefas[3].revisar=true;
 a.equal(ler(s,ctx).processos.length,0);
 a.doesNotMatch(tela(s,ctx),/Referência de término/);
});
test('Ritmo · sem fila é só uma indicação e depende de operador elegível',()=>{
 const s=sim();s.tarefas.shift();
 a.equal(ler(s,ctx).filas[0].livre,true);
 s.operadoresQuadro[0].ate=agora;
 a.equal(ler(s,ctx).filas[0].livre,false);
});
test('Ritmo · manutenção atual e programação futura impedem sinal de máquina livre',()=>{
 const s=sim();s.tarefas[0].estado='prevista';
 a.equal(ler(s,ctx).filas[0].livre,false);
 s.tarefas.shift();s.agenda208=[{maquinaId:'m',inicio:agora-10,fim:agora+1}];
 a.equal(ler(s,ctx).filas[0].livre,false);
});
test('Ritmo · sem histórico não há comparação de carga',()=>{
 const s=sim();
 for(const t of s.tarefas)t.estado='fila';
 a.equal(ler(s,ctx).filas[0].excede,false);
 s.tarefas[2].estado='concluida';
 a.equal(ler(s,ctx).filas[0].excede,true);
});
test('Ritmo · uma O.S. só conta uma vez quando todas as etapas ficam 24h sem avanço',()=>{
 const s=sim();s.tarefas[0].filaMaquina=agora-24*hora;s.tarefas[0].tempo.inicio=agora-30*hora;
 s.tarefas.push({...s.tarefas[0],id:'x'});
 a.equal(ler(s,ctx).paradas.length,1);
 s.historico=[{osId:s.os[0].id,em:agora-1}];
 a.equal(ler(s,ctx).paradas.length,0);
});
test('Ritmo · sem data conhecida não inventar inatividade',()=>{
 const s=sim();s.os[0].criada=s.tarefas[0].tempo.inicio=s.tarefas[0].filaMaquina=null;
 a.equal(ler(s,ctx).paradas.length,0);
});
for(const [nome,ajustar] of [
 ['lote distinto',s=>s.tarefas[1].qtd=5],['máquina somente planejada',s=>s.tarefas[1].maquinaPlanejadaId='m'],
 ['origem bloqueada',s=>s.os[0].bloqueada=true],['retrabalho registrado',s=>s.tarefas[1].reinspecao={em:agora-1}],
 ['segundo cartão',s=>s.tarefas.push({...s.tarefas[0],id:'ficticio'})],
 ['execução futura',s=>s.tarefas[0].estado='prevista'],['máquina indisponível',s=>s.maquinas[0].disponivel=false],
 ['registro com mais de 90 dias',s=>s.tarefas[1].fim=agora-91*24*hora]
])test('Ritmo · não projeta com '+nome,()=>{
 const s=sim();ajustar(s);a.equal(ler(s,ctx).filas[0].referencia,undefined);
});
test('Ritmo · etiquetas livres são escapadas e perfis restritos não veem métricas',()=>{
 const s=sim();s.tarefas[1].nome='<span>Exemplo</span>';
 a.match(tela(s,ctx),/&lt;span&gt;Exemplo/);
 for(const c of [{...ctx,posto:true},{...ctx,design:true},{agora,aprova:true},{}])a.equal(tela(s,c),'');
});
test('Ordem · arraste e setas movem o mesmo cartão sem mutar a lista de origem',()=>{
 const itens=['A','B','C'];
 a.equal(env.moverNaFila219(itens,2,0).join(''),'CAB');
 a.equal(env.moverNaFila219(itens,0,2).join(''),'BCA');
 a.equal(env.moverNaFila219(itens,0,-1),itens);
 a.equal(itens.join(''),'ABC');
});
test('Ordem · navegador só salva com suporte informado e permissão de planejamento',()=>{
 const s={piloto:true,ordemFilas219:true};
 a.equal(env.podeOrdenar219(s,ctx),true);
 a.equal(env.podeOrdenar219(s,{...ctx,posto:true}),false);
 a.equal(env.podeOrdenar219(s,{gestao:true}),false);
 a.equal(env.podeOrdenar219({piloto:true},ctx),false);
});
test('Ordem · a ordenação pessoal não inclui ocultos, finalizados ou cartões em revisão',()=>{
 const tarefas=new Map(['a','b','c','d','e','f'].map(id=>[id,{id,osId:'o',estado:'fila'}]));
 tarefas.get('a').posicao219=2;tarefas.get('e').posicao219=1;
 tarefas.get('b').estado='concluida';tarefas.get('c').revisar=true;
 const coluna={children:[...tarefas.keys()].map(cartao=>({dataset:{cartao},hidden:cartao==='d'}))};
 const ativas=env.recorteOrdem219({},coluna,tarefas,new Map([['o',{}]]));
 a.equal(env.posicoes219(ativas).map(x=>x.t.id).join(''),'eaf');
});

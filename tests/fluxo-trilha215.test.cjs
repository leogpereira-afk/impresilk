'use strict';
const test=require('node:test'),A=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {vazio,perfil,aplicar,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {passagem215}=require('../supabase/functions/pcp-sync/trilha215.mjs');
const fonte=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
const programa=new vm.Script(fonte.replace(/\}\)\(\);\s*$/, 'globalThis.trilha=trilha215;})();'));
function tela(){
 const env={window:{},location:{protocol:'https:',hostname:'ensaio.invalid'},document:{body:{hasAttribute:()=>false},readyState:'loading',addEventListener(){},getElementById:()=>null},setInterval(){}};
 programa.runInNewContext(env);return env.trilha;
}
function cenario(){
 let s=vazio('teste'),n=0;
 const agora=Date.parse('2026-10-05T12:00:00Z');
 const [autor,pcp,op,rev]=s.pessoas=['Planejadora','Coordenador','Operadora','Inspetor'].map((nome,i)=>({id:'00000'+(i+1),nome,papel:i<2?'pcp':'posto',ativo:true}));
 const terminal={id:'terminal',setores:['acabamento']};
 s.terminais=[terminal];
 s.acessos=[op,rev].map(p=>({pessoaId:p.id,setorId:'acabamento',executar:true,conferir:true}));
 s.pedidos=[{id:'p',origemId:'origem',empresa:'teste',numero:'TESTE',cliente:'Empresa teste',prazo:'2026-10-05',itens:[{id:'i',nome:'Placa',qtd:1}]}];
 const contexto=(p=autor)=>perfil(s,p,agora+n*60000,p.papel==='posto'?terminal:null);
 const acao=(p,cmd)=>{n++;s=aplicar(s,{evento:'acao-teste-'+n,versaoFluxo:s.versao,...cmd},contexto(p))};
 acao(autor,{tipo:'os.abrir',pedidoId:'p',osId:'outra',por:op.id,nome:op.nome});
 const osId=s.os[0].id,base={itemId:'i',setorId:'acabamento',qtd:1,grupo:''};
 acao(pcp,{tipo:'os.roteiro',osId,etapas:[{...base,nome:'Acabar',chave:'a'},
  {...base,nome:'Conferir',chave:'b',dependencias:['a'],conferencia:true}]});
 acao(pcp,{tipo:'os.liberar',osId,dossie:true,medicao:true,comercial:true,tecnica:true,diretoria:true});
 const [a,b]=s.tarefas.map(t=>t.id);
 acao(pcp,{tipo:'atribuir',id:a,pessoaId:op.id});
 acao(pcp,{tipo:'atribuir',id:b,pessoaId:rev.id});
 return {get s(){return s},acao,contexto,autor,pcp,op,rev,a,b,osId};
}
test('Planejamento da O.S. registra abertura e liberação com os dois vínculos pessoais',()=>{
 const {s,autor,pcp,osId}=cenario(),o=s.os[0];
 A.equal(o.planejamento215.por,autor.id);A.equal(o.planejamento215.em,o.criada);
 A.equal(s.historico[0].osId,osId);A.equal(o.liberacao215.por,pcp.id);
 A.ok(o.liberacao215.em>o.criada);
});
test('Posto identifica o executor e a conferência direta, mesmo após alteração do nome no RH',()=>{
 const f=cenario(),{acao,op,rev,a,b}=f;
 const antes=visao(f.s,f.contexto(op)).s;
 A.equal(antes.os[0].planejamento215,undefined);
 A.throws(()=>acao(rev,{tipo:'finalizar',id:a}));
 const cmd={tipo:'finalizar',id:a,por:rev.id,nome:'Outro',evento:'finalizar-uma-vez'};
 acao(op,cmd);
 const v=f.s.versao;acao(op,cmd);A.equal(f.s.versao,v);
 A.equal(f.s.historico.at(-1).tarefaId,a);
 A.equal(f.s.tarefas[0].conclusao215.terminal,'terminal');
 acao(rev,{tipo:'finalizar',id:b});
 f.s.pessoas[2].nome='Atualizado';
 const {s,ctx}=visao(f.s,f.contexto()),u=tela(),card=u.resumo(s,ctx,s.tarefas[0]);
 A.match(card,/Planejadora/);A.match(card,/Operadora/);A.match(card,/Inspetor/);
 A.doesNotMatch(card,/000003|Atualizado/);
 A.match(u.indicadores(s,ctx),/100% · 1\/1/);
 A.match(u.mostrar(s,ctx,s.os[0],s.tarefas[0]),/Coordenador/);
 A.equal(u.resumo(s,{posto:true},s.tarefas[0]),'');
 A.equal(u.mostrar(s,{design:true},s.os[0]),'');
});
test('O retrabalho retém o apontamento, a correção, a reinspeção e a conferência final',()=>{
 const f=cenario(),{acao,op,pcp,rev,a,b}=f;
 acao(op,{tipo:'retrabalho',id:a,motivo:'Qualidade'});
 acao(pcp,{tipo:'corrigir',id:a,causa:'Ajuste de acabamento'});
 acao(op,{tipo:'finalizar',id:a});
 A.ok(f.s.tarefas[0].corrigido);A.notEqual(f.s.tarefas[0].estado,'concluida');
 acao(pcp,{tipo:'reconferir',id:a});acao(rev,{tipo:'finalizar',id:b});
 const {s,ctx}=visao(f.s,f.contexto()),u=tela(),html=u.mostrar(s,ctx,s.os[0],s.tarefas[0]);
 A.match(html,/Reconferido por/);A.match(html,/Ajuste de acabamento/);
 A.equal(s.tarefas[0].conclusao215.por,op.id);A.equal(s.tarefas[0].reinspecao215.por,pcp.id);
 A.ok(s.tarefas[0].conclusao215.em<s.tarefas[0].reinspecao215.em);
 A.match(u.indicadores(s,ctx),/0% · 0\/1/);
});
test('Histórico legado não associa o autor pelo horário, nome ou atribuição',()=>{
 const {s,contexto}=cenario(),o=s.os[0],u=tela();
 delete o.planejamento215;s.historico[0].osId='';
 const card=u.resumo(s,contexto(),s.tarefas[0]);
 A.match(card,/Sem registro/);A.doesNotMatch(card,/Planejadora|Operadora/);
 const outras={...s.tarefas[1],osId:'outra',estado:'concluida',por:'000004'};
 s.tarefas=[s.tarefas[0],outras];
 A.doesNotMatch(u.resumo(s,contexto(),s.tarefas[0]),/Inspetor/);
});
test('A assinatura memoriza a revisão da peça e o destino em vigor, sem copiar arquivo',()=>{
 const {s,contexto,op,a,osId}=cenario();
 const p={id:'foto',nome:'Produção',ativa:true,tarefas:[a],osId,itemId:'i',revisao:2,blobId:'privado',selos:{[a]:{referencia:'selo'}}};
 s.pranchas=[p,{...p,ativa:false},{...p,osId:'outra'}];
 const m=passagem215(s,s.tarefas[0],contexto(op));p.revisao++;
 A.equal(m.jpgs.length,1);A.equal(m.jpgs[0].revisao,2);A.equal(m.jpgs[0].referencia,'selo');
 A.doesNotMatch(JSON.stringify(m),/privado/);A.equal(m.proximas[0].nome,'Conferir');
});
test('Indicadores só contam aceites documentados e usam o dia de Brasília',()=>{
 const {s,contexto}=cenario(),u=tela(),o=s.os[0];
 A.match(u.indicadores(s,contexto()),/Aceites finais no prazo<\/small><b>Sem base/);
 o.aceiteFinal={em:Date.parse('2026-10-06T02:59:59Z')};
 A.match(u.indicadores(s,contexto()),/100% · 1\/1/);
 o.aceiteFinal.em+=1000;
 A.match(u.indicadores(s,contexto()),/0% · 0\/1/);
});

'use strict';
// Ensaios sintéticos do servidor, sem conexão com banco, arquivos privados ou ERP.
const test=require('node:test'),A=require('node:assert/strict'),path=require('node:path');
const repo=path.resolve(__dirname,'..');
const {vazio,aplicar,perfil,recalcular,visao}=require(path.join(repo,'supabase/functions/pcp-sync/fluxo.mjs'));
const {liberada,alterarPranchas}=require(path.join(repo,'supabase/functions/pcp-sync/pranchas.mjs'));
const pcp='100001',executor='100002',conferente='100003',aprovador='100004';
function oficina(){
 let s=vazio('teste'),agora=Date.parse('2026-12-26T12:00:00Z');
 s.piloto=true;s.setores=s.setores.filter(t=>['impressao','acabamento'].includes(t.id));
 const setores=s.setores.map(k=>k.id);
 s.pessoas=[pcp,executor,conferente,aprovador].map((id,i)=>({id,nome:'Pessoa '+i,papel:['pcp','posto','posto','coordenacao'][i],ativo:true}));
 s.terminais=[{id:'posto-laboratorio',setores}];
 s.aprovadores=[{pessoaId:aprovador,setores,funcao:'Coordenação'}];
 s.acessos=[executor,conferente].flatMap(pessoaId=>setores.map(setorId=>({pessoaId,setorId,executar:true,conferir:true})));
 s.maquinas=[{id:'m',nome:'Roland SG-540',uso:'impressao',disponivel:true,setores:['impressao']}];
 s.qualificacoes=[{pessoaId:executor,recurso:'m'}];
 s.pedidos=[{id:'p',origemId:'origem',empresa:'teste',numero:'LAB',cliente:'Teste',prazo:'2027-01-01',itens:[{id:'i',nome:'Lona',qtd:3}]}];
 const ctx=id=>{const p=s.pessoas.find(p=>p.id===id);return perfil(s,p,agora,p.papel==='posto'?s.terminais[0]:null)};
 const fazer=(tipo,d={},id=pcp)=>{
  agora+=60000;s=aplicar(s,{evento:crypto.randomUUID(),tipo,versaoFluxo:s.versao,osId:s.os[0]?.id,itemId:'i',...d},ctx(id));
 };
 fazer('os.abrir',{pedidoId:'p'});fazer('os.caminho',{passos:['impressao','acabamento'],saida:'pronto'});
 fazer('os.liberar',{comercial:true,diretoria:true,dossie:true,tecnica:true,medicao:true});
 const [a,b,c]=s.tarefas.map(k=>k.id);
 fazer('atribuir',{id:a,pessoaId:executor,maquinaId:'m',compatibilidade:true});
 fazer('atribuir',{id:b,pessoaId:executor});fazer('atribuir',{id:c,pessoaId:conferente});
 const enviar=tarefa=>{
  const n=s.pranchas.length+1;
  fazer('jpg.enviar',{tarefas:[tarefa],nome:'JPG '+n,grupo:'Produção',blobId:'b'+n,digest:String(n).repeat(64)});
 };
 const jpg=(op,i,extra={})=>{const p=s.pranchas[i];fazer('jpg.'+op,{id:p.id,tarefas:p.tarefas,versao:p.versao,...extra},['aprovar','revogar'].includes(op)?aprovador:pcp)};
 enviar(a);enviar(b);jpg('aprovar',0);jpg('aprovar',1);
 const trocar=(i=0)=>jpg('revisar',i,{blobId:'novo',digest:'a'.repeat(64)});
 const concluir=id=>fazer('finalizar',{id},id===c?conferente:executor);
 const corrigir=id=>{fazer('retrabalho',{id,motivo:'Qualidade'},executor);fazer('corrigir',{id,causa:'Refazer lote'});concluir(id)};
 return {get s(){return s},ctx,fazer,a,b,c,concluir,corrigir,jpg,trocar,enviar,agora:()=>agora};
}
test('JPG revisado no intervalo de reinspeção interrompe avanço e permite nova correção independente',()=>{
 const f=oficina(),{a,b,c}=f;f.corrigir(a);
 const original=structuredClone(f.s.tarefas[0].conclusao215);
 f.trocar();
 A.equal(liberada(f.s,f.s.tarefas[0]),false);
 A.throws(()=>f.fazer('reconferir',{id:a}));
 A.throws(()=>f.concluir(a));A.throws(()=>f.concluir(b));
 f.jpg('aprovar',2);
 A.throws(()=>f.fazer('reconferir',{id:a}));
 A.equal(f.s.tarefas[0].estado,'fila');A.equal(f.s.tarefas[0].refazer,3);
 f.concluir(a);A.equal(f.s.tarefas[0].estado,'espera');
 f.fazer('reconferir',{id:a});f.concluir(b);f.concluir(c);
 const t=f.s.tarefas[0];A.equal(t.conclusao215.jpgs[0].revisao,2);
 A.equal(t.reinspecao215.por,pcp);A.deepEqual(t.passagens[1].conclusao215,original);
 A.equal(f.s.tarefas.length,3);A.ok(f.s.tarefas.every(k=>k.estado==='concluida'));
});
test('Reaprovar o mesmo arquivo depois de revogar o selo não reaproveita a assinatura antiga',()=>{
 const f=oficina(),{a}=f;f.corrigir(a);f.jpg('revogar',0,{motivo:'Revisão técnica'});f.jpg('aprovar',0);
 A.throws(()=>f.fazer('reconferir',{id:a}));f.concluir(a);f.fazer('reconferir',{id:a});
 A.notEqual(f.s.tarefas[0].passagens[1].conclusao215.jpgs[0].referencia,f.s.tarefas[0].conclusao215.jpgs[0].referencia);
});
test('Nova prancha no mesmo cartão exige retomar a correção, sem duplicar o cartão',()=>{
 const f=oficina(),{a}=f;f.corrigir(a);f.enviar(a);f.jpg('aprovar',2);
 A.throws(()=>f.fazer('reconferir',{id:a}));f.concluir(a);f.fazer('reconferir',{id:a});
 A.equal(f.s.tarefas[0].conclusao215.jpgs.length,2);
});
test('Alterar somente apresentação dos JPGs ou a arte de outro setor não reabre a peça',()=>{
 const f=oficina(),{a}=f;f.corrigir(a);f.jpg('ordenar',0,{ordem:2,principal:true});f.trocar(1);
 f.fazer('reconferir',{id:a});A.equal(f.s.tarefas[0].passagens.length,2);A.equal(f.s.tarefas[0].estado,'concluida');
});
test('Arte de um antecessor indireto em revisão impede conferência de roteiro linear até parecer',()=>{
 const f=oficina(),{a,b,c}=f;f.concluir(a);f.concluir(b);f.trocar();
 A.equal(f.s.tarefas[0].revisar,true);A.throws(()=>f.concluir(c));
 A.match(visao(f.s,f.ctx(pcp)).s.tarefas[2].motivo,/revisão/);
 f.jpg('aprovar',2);A.throws(()=>f.concluir(c));
 f.fazer('reaproveitar',{id:a,parecer:'Revisão simulada'});f.concluir(c);A.equal(f.s.tarefas[2].estado,'concluida');
});
test('Revisão do antecessor interrompe a reinspeção do sucessor antes do parecer do PCP',()=>{
 const f=oficina(),{a,b}=f;f.concluir(a);f.corrigir(b);f.trocar();
 A.throws(()=>f.fazer('reconferir',{id:b}));f.jpg('aprovar',2);
 A.throws(()=>f.fazer('reconferir',{id:b}));f.fazer('reaproveitar',{id:a,parecer:'Conferido em laboratório'});
 f.fazer('reconferir',{id:b});A.equal(f.s.tarefas[1].estado,'concluida');
});
test('Selo divergente exige revisão explícita, sem reabrir a correção na consulta ou em outro pedido',()=>{
 const f=oficina(),{a}=f;f.corrigir(a);f.s.tarefas[0].conclusao215.jpgs[0].referencia='selo-antigo';
 const antes=structuredClone(f.s.tarefas[0]);
 recalcular(f.s,f.agora());recalcular(f.s,f.agora());
 A.deepEqual(f.s.tarefas[0],antes);
 A.throws(()=>f.fazer('reconferir',{id:a}),/JPGs/);
 f.trocar(1);A.deepEqual(f.s.tarefas[0],antes);
 f.jpg('revogar',0,{motivo:'Revisão técnica'});f.jpg('aprovar',0);
 A.equal(f.s.tarefas[0].passagens.length,3);A.equal(f.s.tarefas[0].estado,'fila');
 f.concluir(a);f.fazer('reconferir',{id:a});A.equal(f.s.tarefas[0].estado,'concluida');
});
test('Correção antiga sem carimbo não recebe aprovação implícita nem é reescrita pela leitura',()=>{
 const f=oficina(),{a}=f;f.corrigir(a);delete f.s.tarefas[0].conclusao215;
 const antes=structuredClone(f.s.tarefas[0]);
 visao(f.s,f.ctx(pcp));recalcular(f.s,f.agora());
 A.deepEqual(f.s.tarefas[0],antes);
 A.throws(()=>f.fazer('reconferir',{id:a}),/JPGs/);
});

// Reaproveita a oficina sintética acima. As leituras não podem persistir autorizações.
test('Leitura da gestão não amplia os destinos nem o escopo de um posto no mesmo processo',()=>{
 const f=oficina(),{a,b}=f;
 const leitura=id=>visao(f.s,f.ctx(id)).s;
 const antes=JSON.stringify(f.s);
 A.equal(leitura(pcp).pranchas.length,2);A.equal(leitura(conferente).pranchas.length,0);
 const posto=leitura(executor);A.deepEqual(posto.pranchas.map(p=>p.tarefas),[[a]]);
 A.ok(!posto.pranchas[0].digest&&!posto.pranchas[0].blobId&&!posto.historico);
 A.equal(antes,JSON.stringify(f.s));
 f.concluir(a);A.deepEqual(leitura(executor).pranchas.map(p=>p.tarefas),[[b]]);
 A.equal(leitura(pcp).pranchas.length,2);
});
test('Revogar selo e trocar JPG invalida a leitura anterior inclusive com o mesmo ID de destino',()=>{
 const f=oficina();
 const estado=()=>visao(f.s,f.ctx(pcp)).s.tarefas[0].estadoPrancha;
 const imagens=()=>visao(f.s,f.ctx(executor)).s.pranchas;
 A.equal(estado(),'Aprovado');A.equal(imagens().length,1);
 f.jpg('revogar',0,{motivo:'Revisão técnica'});
 A.equal(estado(),'Aguardando aprovação');A.equal(imagens().length,0);
 f.trocar();A.equal(estado(),'Aguardando aprovação');A.equal(imagens().length,0);
 f.jpg('aprovar',2);A.equal(estado(),'Aprovado');A.equal(imagens()[0].revisao,2);
});
test('Tarefas, itens e ordens com identidade duplicada não validam uma prancha',()=>{
 for(const alterar of [
  s=>s.tarefas.push(structuredClone(s.tarefas[0])),
  s=>s.os.push(structuredClone(s.os[0])),
  s=>s.os[0].itens.push(structuredClone(s.os[0].itens[0])),
 ]){
  const f=oficina();A.equal(visao(f.s,f.ctx(pcp)).s.tarefas[0].estadoPrancha,'Aprovado');
  alterar(f.s);A.equal(liberada(f.s,f.s.tarefas[0]),false);
  A.notEqual(visao(f.s,f.ctx(pcp)).s.tarefas[0].estadoPrancha,'Aprovado');
  A.equal(visao(f.s,f.ctx(executor)).s.pranchas.length,0);
 }
});
test('Destino removido e selo divergente não reaproveitam o resultado do mesmo objeto',()=>{
 for(const alterar of [
  (p,id)=>p.selos[id].referencia='',
  p=>p.tarefas=['destino-inexistente'],
  p=>p.ativa=false,
  p=>p.empresa='outra',
  p=>p.revisao++,
  p=>p.digest='d'.repeat(64),
 ]){
  const f=oficina(),ler=()=>visao(f.s,f.ctx(pcp)).s.tarefas[0];
  A.equal(ler().estadoPrancha,'Aprovado');alterar(f.s.pranchas[0],f.a);
  A.notEqual(ler().estadoPrancha,'Aprovado');
  A.equal(visao(f.s,f.ctx(executor)).s.pranchas.length,0);
  A.ok(ler().liberacao213.faltas.some(v=>v.includes('JPG')));
 }
});
test('Revogação do posto e duplicação de ID do RH são revalidadas entre leituras',()=>{
 const f=oficina();A.equal(visao(f.s,f.ctx(executor)).s.tarefas.length,1);
 f.s.terminais[0].revogado=true;A.throws(()=>f.ctx(executor),{status:403});
 f.s.terminais[0].revogado=false;A.equal(visao(f.s,f.ctx(executor)).s.tarefas.length,1);
 f.s.pessoas.push({...f.s.pessoas.find(p=>p.id===executor)});A.throws(()=>f.ctx(executor),{status:403});
});

test('Redirecionar só um dos dois JPGs após corrigir exige nova conclusão, mesmo com a outra arte aprovada',()=>{
 const f=oficina(),{a,b,c}=f;
 f.enviar(a);f.jpg('aprovar',2);f.corrigir(a);
 const anterior=structuredClone(f.s.tarefas[0].conclusao215);
 A.equal(anterior.jpgs.length,2);
 f.jpg('destinos',2,{tarefas:[b]});
 A.equal(liberada(f.s,f.s.tarefas[0]),true);
 A.equal(f.s.tarefas[0].estado,'fila');
 A.throws(()=>f.fazer('reconferir',{id:a}),{status:409});
 f.concluir(a);f.fazer('reconferir',{id:a});
 A.deepEqual(f.s.tarefas[0].passagens[1].conclusao215,anterior);
 A.deepEqual(f.s.tarefas[0].conclusao215.jpgs.map(p=>p.id),[f.s.pranchas[0].id]);
 A.throws(()=>f.concluir(b));f.jpg('aprovar',2);f.concluir(b);f.concluir(c);
 A.equal(f.s.tarefas.length,3);
});
test('Retirar o outro destino de um JPG compartilhado mantém válida a correção de quem conservou o selo',()=>{
 const f=oficina(),{a,b}=f;
 f.jpg('destinos',0,{tarefas:[a,b]});f.jpg('aprovar',0,{tarefas:[b]});f.corrigir(a);
 const antes=structuredClone(f.s.tarefas[0]);
 f.jpg('destinos',0,{tarefas:[a]});A.deepEqual(f.s.tarefas[0],antes);
 f.fazer('reconferir',{id:a});A.equal(f.s.tarefas[0].estado,'concluida');
});

test('Retirar um dos JPGs da etapa já concluída exige parecer antes do avanço mesmo com outros selos válidos',()=>{
 const f=oficina(),{a,b,c}=f;
 f.enviar(a);f.jpg('aprovar',2);f.concluir(a);
 f.jpg('destinos',2,{tarefas:[b]});
 A.equal(liberada(f.s,f.s.tarefas[0]),true);
 A.equal(f.s.tarefas[0].revisar,true);
 f.jpg('aprovar',2);A.throws(()=>f.concluir(b));
 f.fazer('reaproveitar',{id:a,parecer:'Conferido em laboratório'});f.concluir(b);f.concluir(c);
 A.equal(f.s.tarefas[2].estado,'concluida');
});

test('Correção aberta na versão anterior recupera a fila ao selar a nova arte da tarefa',()=>{
 const f=oficina(),{a,b,c}=f;f.corrigir(a);
 const p=f.s.pranchas[0],t=f.s.tarefas[0];
 // A versão anterior mudou a prancha e deixou a correção no cartão.
 alterarPranchas(f.s,{tipo:'jpg.revisar',id:p.id,tarefas:p.tarefas,versao:p.versao,
  blobId:'substituta',digest:'e'.repeat(64)},f.ctx(pcp));
 A.ok(t.corrigido);A.ok(!liberada(f.s,t));
 f.jpg('ordenar',1,{ordem:2,principal:true});
 A.ok(f.s.tarefas[0].corrigido);
 A.throws(()=>f.fazer('reconferir',{id:a}));
 f.jpg('aprovar',2);
 A.equal(f.s.tarefas[0].estado,'fila');
 A.throws(()=>f.fazer('reconferir',{id:a}));
 f.concluir(a);f.fazer('reconferir',{id:a});f.concluir(b);f.concluir(c);
 A.ok(f.s.tarefas.every(q=>q.estado==='concluida'));
});

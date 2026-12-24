'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {perfil,aplicar,vazio,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {catalogo}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const ator={id:'000975',nome:'Gestão fictícia',papel:'admin',ativo:true,planejaTambem:true};
function origem(){
 const s=vazio('ensaio');
 s.piloto=true;s.pessoas=[ator];s.setores=s.setores.filter(x=>['impressao','acabamento'].includes(x.id));
 const itens=[{id:'peca',nome:'Item de ensaio',qtd:3}];
 s.pedidos=['A','B','C'].map(id=>({id,origemId:id,empresa:s.empresa,numero:id,itens}));
 return s;
}
const ctx=s=>perfil(s,ator,12345678);
const comando=(s,tipo,extra={})=>aplicar(s,{evento:crypto.randomUUID(),versaoFluxo:s.versao,tipo,...extra},ctx(s));
const abrir=(s,pedidoId)=>comando(s,'os.abrir',{pedidoId});
const planejar=(s,modeloId,itemId='peca')=>comando(s,'os.modelo',{osId:s.os.at(-1).id,modeloId,itemId,revisao:s.estrutura?.ativa?.versao||0});
const salvar=(s,cat)=>comando(s,'estrutura.salvar',{versao:cat.versao,catalogo:cat});
const ativar=s=>comando(s,'estrutura.ativar',{versao:s.estrutura.versao,confirmar:true});
const vista=s=>visao(s,ctx(s)).s;
test('As 15 receitas padrão criam uma conferência em cada item e não aceitam salto de etapa enviado pelo navegador',()=>{
 const s=abrir(origem(),'A');
 for(const p of catalogo(s).processos){
  const r=comando(s,'os.modelo',{osId:s.os[0].id,itemId:'peca',modeloId:p.id,revisao:0,etapas:[],saida:'retirada'});
  A.equal(r.tarefas.length,p.etapas.length+1);
  A.equal(r.tarefas.at(-1).conferencia,true);
  A.equal(r.tarefas.at(-1).nome,'Conferir produção');
  A.throws(()=>planejar(r,p.id));
 }
});
for(const [saida,total] of [['pronto',0],['retirada',1],['entrega',2],['instalacao',3]]){
 test('Lona com perfis paralelos e saída '+saida+' preserva dependências, produto e revisão',()=>{
  const s=origem(),cat=catalogo(s),m=cat.processos.find(k=>k.id==='modelo-lona-perfis');
  m.saida=saida;m.nome+=' para '+saida;
  const a=abrir(ativar(salvar(s,cat)),'A'),r=planejar(a,m.id);
  const criadas=r.tarefas;
  A.equal(criadas.length,m.etapas.length+1+total);
  A.equal(criadas.filter(t=>!t.dependencias.length).length,2);
  A.ok(criadas.some(t=>t.dependencias.length===2));
  A.equal(criadas.filter(t=>t.conferencia).length,saida==='instalacao'?2:1);
  A.ok(criadas.every(t=>t.itemId==='peca'&&t.estado==='prevista'&&!t.passagens.length));
  const n=catalogo(r);n.processos.find(x=>x.id===m.id).nome+=' atual';
  const b=ativar(salvar(r,n));
  A.deepEqual(b.os,r.os);A.deepEqual(b.tarefas,r.tarefas);
  A.doesNotThrow(()=>comando(b,'os.liberar',{osId:b.os[0].id,dossie:true,medicao:true,tecnica:true,comercial:true,diretoria:true}));
  A.throws(()=>comando(a,'os.modelo',{osId:a.os[0].id,itemId:'peca',modeloId:m.id,revisao:0}));
 });
}
test('Cartões mudam só nas novas ordens e apenas no setor do modelo',()=>{
 const s=planejar(abrir(origem(),'A'),'modelo-lona-acabamento'),cat=catalogo(s);
 cat.cards.push({...cat.cards[0],id:'cfg-unico',setor:'impressao',nome:'Somente impressão',campos:['item','motivo'],etiqueta:'Conferir revisão',obrigatorios:['item']});
 const d=salvar(s,cat);
 A.equal(vista(d).ordem209,undefined);
 const novo=planejar(abrir(ativar(d),'B'),'modelo-lona-acabamento');
 const antes=vista(novo).tarefas;
 A.ok(antes.slice(0,3).every(t=>t.modelo209===undefined));
 A.equal(antes[3].modelo209.etiqueta,'Conferir revisão');
 A.deepEqual(antes[3].modelo209.obrigatorios,['item']);
 A.equal(antes[4].modelo209.etiqueta,'');
 const outra=catalogo(novo);outra.cards[1].etiqueta='Conferir largura';
 const v=vista(planejar(abrir(ativar(salvar(novo,outra)),'C'),'modelo-lona-acabamento'));
 A.equal(v.tarefas[3].modelo209.etiqueta,'Conferir revisão');A.equal(v.tarefas[6].modelo209.etiqueta,'Conferir largura');
});
test('Máquina prevista em setor de planejamento recebe somente o card do item e não ganha posto',()=>{
 const s=origem(),cat=catalogo(s);
 cat.setores.push({id:'cfg-novo',nome:'Corte especial',tipo:'setor',grupo:'Produção',mapa:true,planejamento:true});
 cat.maquinas.push({id:'cfg-serra',nome:'Serra prevista',setor:'cfg-novo',operacao:'corte',largura:700});
 const p=cat.processos.find(x=>x.id==='modelo-corte-direto');
 Object.assign(p.etapas[0],{setor:'cfg-novo',maquina:'cfg-serra'});
 const r=planejar(abrir(ativar(salvar(s,cat)),'A'),p.id);
 const t=r.tarefas[0];
 A.equal(t.maquinaPlanejadaId,'cfg-serra');A.equal(t.maquinaId,undefined);A.equal(vista(r).filas209[0].disponivel,false);
 A.throws(()=>comando(r,'atribuir',{id:t.id,pessoaId:ator.id,maquinaId:'cfg-serra',compatibilidade:true}));
 A.throws(()=>comando(r,'recurso',{classe:'maquina',id:'cfg-serra',disponivel:true,setores:['impressao']}));
 A.equal(r.maquinas.length,0);A.equal(r.setores.length,2);
 const d=catalogo(r);d.maquinas[0].manutencao=true;
 const f=ativar(salvar(r,d));A.deepEqual(f.tarefas,r.tarefas);
 A.throws(()=>planejar(abrir(f,'B'),p.id),/máquina prevista/);
});
test('Um pedido fictício com dois itens de saídas diferentes conserva quantidade e conferência por item',()=>{
 const s=origem();s.pedidos[0].itens.push({id:'parte',nome:'Parte de ensaio',qtd:1});
 const c=catalogo(s);c.processos.find(x=>x.id==='modelo-adesivo').saida='instalacao';
 const a=planejar(abrir(ativar(salvar(s,c)),'A'),'modelo-adesivo');
 const r=planejar(a,'modelo-lona-direta','parte');
 A.equal(r.os.length,1);A.equal(r.os[0].caminhos.length,2);
 A.equal(r.tarefas.filter(t=>t.itemId==='parte').length,2);
 A.equal(r.tarefas.filter(t=>t.itemId==='peca'&&t.conferencia).length,2);
 A.ok(r.tarefas.every(t=>t.dependencias.every(id=>r.tarefas.find(x=>x.id===id).itemId===t.itemId)));
});

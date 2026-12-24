'use strict';
// Todos os dados são fictícios.
const test=require('node:test'), A=require('node:assert/strict');
const {resolverProdutos,projetarProdutos,registrarReferencia}=require('../supabase/functions/pcp-sync/produtos209.mjs');
const {alterarEstrutura,base,impacto,catalogo}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const {ficha,mesmaFicha}=require('../supabase/functions/pcp-sync/fluxo-api.mjs');
const {vazio,visao,aplicar}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const fichaBase={id:'M1',p:'P1',pagina:1,produto:'Peça alfa',modelo:'Padrão 4.2',grupo:'Grupo de teste',familia:'Fictícia',ativo:true,fonte:'ativo',
 processo:'Gráfico',opcao:'',tipo:'Produção',roteiro:['Montar peça','Verificar'],antes:'Início',fim:'Fecho',passos:['impressao','acabamento'],revisar:'',processoId:''};
const ctx={gestao:true,pcp:true,id:'000001',agora:20000,nome:'Teste',escopo:[],tarefas:[]};
const sim=()=>{
 const s=vazio('exemplo');s.piloto=true;s.pessoas=[{id:ctx.id,nome:'Teste',ativo:true}];
 s.baseProdutos209=[fichaBase,{...fichaBase,id:'A001',fonte:'acervo',passos:[]},{...fichaBase,id:'E-P01',fonte:'estudo',passos:[]}];
 const origem={id:'exemplo',erpId:'teste',registro:{numero:'Fictícia',itens:[1,2].map(i=>({uid:'t'+i,descricao:'Exemplo',qtde:i,produto:' PECA    alfa ',modelo:'padrao 4.2'}))}};
 s.pedidos=[ficha(origem,s.empresa)];return s;
};
const cmd=(s,tipo,d={})=>aplicar(s,{tipo,evento:crypto.randomUUID(),versaoFluxo:s.versao,...d},ctx);
test('Catálogo · preserva números, resolve por par, sem acervo, estudo ou desempate arbitrário',()=>{
 const s=sim(),i=s.pedidos[0].itens[1];
 A.equal(resolverProdutos(s).resolver(i).id,'M1');
 for(const modelo of ['','Padrão','Padrão 42','Padrão 4,2'])A.ok(!resolverProdutos(s).resolver({contexto:{...i.contexto,modelo}}).id);
 s.baseProdutos209.push({...fichaBase,id:'M2'});
 A.deepEqual(resolverProdutos(s).resolver(i).candidatos,['M1','M2']);
});
test('Catálogo · configuração só muda o plano novo após ativação e mantém a cópia anterior',()=>{
 let s=sim();
 s=cmd(s,'os.abrir',{pedidoId:'exemplo'});
 const osId=s.os[0].id;
 A.equal(s.tarefas.length,0);
 A.equal(visao(s,ctx).s.os[0].itens[1].vinculo209.id,'M1');
 s=cmd(s,'os.caminho',{osId,itemId:'t1',passos:['impressao','acabamento'],catalogoId:'M1',catalogoVersao:0,saida:'pronto'});
 const antigo=structuredClone(s.os),cat=base();cat.fichas=[{...fichaBase,fim:'Conferir novamente'}];
 s=cmd(s,'estrutura.salvar',{versao:0,catalogo:cat});
 A.equal(resolverProdutos(s).lista[0].fim,'Fecho');
 s=cmd(s,'estrutura.ativar',{versao:1,confirmar:true});
 A.equal(resolverProdutos(s).lista[0].fim,'Conferir novamente');
 A.deepEqual(s.os,antigo);A.equal(s.os[0].caminhos[0].ficha209.fim,'Fecho');
 A.throws(()=>cmd(s,'os.caminho',{osId,itemId:'t2',passos:['impressao'],catalogoId:'M1',catalogoVersao:0,saida:'pronto'}),e=>e.status===409);
 A.equal(s.tarefas.length,3);A.equal(s.os[0].liberada,false);
 s=cmd(s,'estrutura.restaurar',{versao:2,revisao:0});
 s=cmd(s,'estrutura.ativar',{versao:3,confirmar:true});
 A.equal(resolverProdutos(s).lista[0].fim,'Fecho');
});
test('Catálogo · exige gestão e barra duplicidade, origem indevida e setor ausente',()=>{
 const s=sim(),cat=base();cat.fichas=[{...fichaBase,id:'cfg-prod-novo'}];
 A.throws(()=>alterarEstrutura(s,{tipo:'estrutura.salvar',catalogo:cat,versao:0},{...ctx,gestao:false}),/gestão/);
 A.match(impacto(s,cat).problemas.join(' '),/duplicado/);
 cat.fichas=[{...fichaBase,id:'A001'}];A.match(impacto(s,cat).problemas.join(' '),/origem/);
 cat.fichas=[];cat.setores.find(x=>x.id==='impressao').planejamento=false;
 A.match(impacto(s,cat).problemas.join(' '),/setor/);
});
test('Catálogo · opções manuais são específicas do item e uma linha não pode ser reaproveitada',()=>{
 const s=sim(),o=s.pedidos[0];o.opcoesOrigem=[fichaBase];
 const v={produto:fichaBase.produto,modelo:fichaBase.modelo,linha:2};
 for(const i of o.itens)i.contexto={motivoVinculo:'Em revisão'};
 A.deepEqual(resolverProdutos(s).resolver(o.itens[0],o).candidatos,[]);
 for(const i of o.itens)i.contexto.alternativas=[v];
 const dest={...o,caminhos:[{itemId:'t1'},{itemId:'t2'}]};
 const c={catalogoId:'M1',catalogoVersao:0,itemId:'t1',confirmarCatalogo:true};
 registrarReferencia(s,dest,c);
 A.equal(dest.caminhos[0].ficha209.manual,true);
 A.throws(()=>registrarReferencia(s,dest,{...c,itemId:'t2'}),e=>e.status===409);
 A.equal(mesmaFicha(o,dest),true);
 const nova=structuredClone(o);nova.itens[0].contexto.alternativas[0].linha=3;
 A.equal(mesmaFicha(nova,dest),false);
});
test('Catálogo · posto e aprovação não recebem biblioteca e a leitura não muta o estado',()=>{
 const s=sim(),copia=structuredClone(s);
 const r=visao(s,ctx);A.equal(r.s.produtos209.length,3);
 for(const posto of [true,false]){
  const v=visao(s,{...ctx,pcp:false,gestao:false,posto,aprova:!posto}).s;
  A.equal(v.produtos209,undefined);A.equal(v.pedidos,undefined);A.equal(v.central209,undefined);
 }
 A.deepEqual(s,copia);
});

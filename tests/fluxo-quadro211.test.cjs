'use strict';
// Somente dados fictícios. O quadro não altera setores oficiais ou O.S. de produção.
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {perfil,vazio,aplicar,visao}=require('../supabase/functions/pcp-sync/fluxo.mjs');
const {base,organizacao210}=require('../supabase/functions/pcp-sync/estrutura.mjs');
const src=fs.readFileSync(require.resolve('../fluxo-pcp.js'),'utf8');
function sim(){
 const s=vazio('exemplo'),agora=Date.parse('2027-02-03T12:00:00Z');
 const p={id:'000001',nome:'Pessoa fictícia',ativo:true,papel:'pcp'};
 s.pessoas=[p];s.piloto=true;
 const colunas=organizacao210(base()).map(({id})=>({id,titulo:'',oculta:false})).reverse();
 colunas[0].titulo='Revisão da equipe';
 colunas[1].oculta=true;
 const cmd={tipo:'quadro.apresentacao',versaoFluxo:0,evento:'teste-caso-1',colunas};
 return {s,p,agora,cmd,colunas,ctx:perfil(s,p,agora)};
}
function tela(s,ctx){
 const document={body:{hasAttribute:()=>false},getElementById:()=>null,readyState:'loading',addEventListener(){}};
 const env={window:{},location:{protocol:'https:',hostname:'teste.invalid'},document,setInterval(){}};
 vm.runInNewContext(src.replace(/\}\)\(\);\s*$/, 'Object.assign(globalThis,{ui,trilhos211,quadro,seletorSetor});})();'),env);
 env.ui.s=s;env.ui.ctx=ctx;return env;
}
test('PCP configura apresentação compartilhada sem trocar cadastro, ordem de produção ou histórico',()=>{
 const {s,cmd,ctx,colunas}=sim(),antes=structuredClone(s),novo=aplicar(s,cmd,ctx);
 a.deepEqual(s,antes);a.deepEqual(novo.quadro211,colunas);
 a.equal(novo.versao,1);a.equal(novo.historico[0].por,ctx.id);a.equal(novo.historico[0].em,ctx.agora);
 a.equal(aplicar(novo,cmd,ctx),novo);
 for(const k of Object.keys(s))if(!['eventos','historico','versao'].includes(k))a.deepEqual(novo[k],s[k]);
 const v=visao(novo,ctx).s,e=tela(v,ctx),html=e.quadro([],null);
 a.match(html,/Configurar quadro/);a.match(html,/Revisão da equipe/);
 a.equal(e.trilhos211(v)[0].id,colunas[0].id);a.equal(e.trilhos211(v).length,colunas.length-1);
 a.ok(!e.trilhos211(v).some(x=>x.id===colunas[1].id));
 v.tarefas=[{estado:'espera',area210:colunas[1].id}];
 a.ok(e.trilhos211(v).some(x=>x.id===colunas[1].id));
 a.throws(()=>aplicar(novo,{...cmd,evento:'teste-caso-2'},ctx),err=>err.status===409);
 const padrao=aplicar(novo,{...cmd,versaoFluxo:1,colunas:null,evento:'teste-caso-3'},ctx);
 a.equal(padrao.quadro211,undefined);a.equal(padrao.historico.length,2);
});
test('Gestão apenas consulta. A conta nomeada para planejar também pode salvar.',()=>{
 const {s,p,cmd,ctx,agora}=sim(),adm={...p,papel:'admin'};
 const op=perfil(s,{...adm,planejaTambem:true},agora),gestao=perfil(s,adm,agora);
 const novo=aplicar(s,cmd,op),v=visao(novo,gestao).s;
 a.deepEqual(v.quadro211,cmd.colunas);a.doesNotMatch(tela(v,gestao).seletorSetor(v),/Configurar quadro/);
 for(const c of [gestao,{...ctx,posto:true},{...ctx,pcp:false,aprova:true}])a.throws(()=>aplicar(s,cmd,c),err=>err.status===403);
 s.pessoas[0].ativo=false;a.throws(()=>aplicar(s,cmd,ctx),err=>err.status===403);
});
for(const [nome,desviar] of [
 ['setor inválido',c=>c[0].id='estranho'],['ID repetido',c=>c[0].id=c[1].id],
 ['nome repetido',c=>c[1].titulo='revisao DA EQUIPE'],['nome de outro setor',c=>c[0].titulo='Corte'],
 ['coluna faltante',c=>c.pop()],['HTML',c=>c[0].titulo='<img>'],['texto muito longo',c=>c[0].titulo='a'.repeat(80)],
 ['sem colunas',c=>c.forEach(x=>x.oculta=true)],['campo fora do formato',c=>c[0].oculta=1]
])test('Quadro rejeita '+nome,()=>{
 const {s,cmd,ctx,colunas}=sim();desviar(colunas);a.throws(()=>aplicar(s,cmd,ctx));
 a.equal(s.quadro211,undefined);a.equal(s.versao,0);
});

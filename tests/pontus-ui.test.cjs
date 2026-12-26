const test=require('node:test'),A=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function tela(papel='pcp'){
  const ctx=vm.createContext({STATE:{user:{papel}},esc:s=>String(s).replaceAll('<','&lt;'),OPERACAO:{interno:()=>false,dia:()=>true}});
  vm.runInContext(src('controle-entrega-ui.js'),ctx);
  const m=src('casa.js').match(/function classificarEntregas\(lista\) \{[\s\S]*?\n\}/);
  vm.runInContext(m[0],ctx);
  return ctx;
}
const os={id:'mub-991',numero:'991',finalizadaEm:'2026-12-01T20:00:00Z',baixaAutoERP:{status:'FORA DA CARTEIRA ABERTA'}};
test('Resolver situação só para gestão e baixa automática, com motivo escapado após salvar',()=>{
  A.match(tela().botaoSituacaoPontus(os),/Resolver situação/);
  A.equal(tela('montagem').botaoSituacaoPontus(os),'');
  A.equal(tela().botaoSituacaoPontus({...os,finalizadaEm:''}),'');
  const html=tela().botaoSituacaoPontus({...os,resolucaoPontus:{motivo:'<exemplo>'}});
  A.doesNotMatch(html,/Resolver situação|<exemplo/);
  A.match(html,/Sem crédito/);
});
test('resolução não aparece como instalação nem como baixa a lançar na prévia local',()=>{
  for(const situacao of ['entregue','retirada','cancelada']){
    const r=tela().classificarEntregas([{...os,resolucaoPontus:{semCredito:true,situacao}}]);
    A.equal(r.instalacoes.length+r.aLancar.length,0);
    A.equal(r.retiradas.length,Number(situacao==='retirada'));
    A.equal(r.canceladas.length,Number(situacao==='cancelada'));
  }
});
test('uma alteração local ainda não sincronizada impede a consulta e a decisão',async()=>{
  const t=tela();
  t.STORE={getQueue:()=>[{id:os.id}]};
  await A.rejects(t.consultarPontus(os),/sincronize/);
});

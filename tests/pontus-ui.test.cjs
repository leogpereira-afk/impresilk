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

test('a ficha separa o cancelamento do Mubi da justificativa interna e escapa texto livre',()=>{
  const t=tela(),r={situacao:'cancelada',empresa:'Impresilk',canceladaEm:'2026-10-19 13:10:05',motivoERP:'<exemplo>',motivo:'Análise interna'};
  const html=t.botaoSituacaoPontus({...os,resolucaoPontus:r});
  A.match(html,/19\/10\/2026/); A.match(html,/13:10/); A.match(html,/&lt;exemplo/); A.doesNotMatch(html,/<exemplo>/);
  A.match(html,/Análise interna/);
});

test('entregue com retirada não entra como instalação e entrega própria permanece separada',()=>{
  const t=tela();
  for(const l of ['retirada','propria']){
    const res={semCredito:true,situacao:'entregue',logistica:l};
    const r=t.classificarEntregas([{...os,resolucaoPontus:res}]);
    A.equal(r.retiradas.length,Number(l==='retirada')); A.equal(r.instalacoes.length+r.aLancar.length,0);
    if(l==='propria')A.match(t.textoConsultaPontus(res),/entrega própria/i);
  }
  A.match(t.textoConsultaPontus({situacao:'entregue',retrabalhoERP:true,origemERP:'800'}),/retrabalho.*800/i);
});

'use strict';
// Dados fictícios. Nenhuma chamada real e nenhum gravador disponível no banco simulado.
const test = require('node:test');
const A = require('node:assert/strict');
const modulo = import('../supabase/functions/pcp-sync/mubi221.mjs');
const cfg = {base:'https://api.mubisys.com/api/',publicKey:'chave-ficticia',accessToken:'ficticio-teste'};
function banco(config = cfg) {
  return {from(t){ A.equal(t,'pcp_meta');return {
    select(c){A.equal(c,'valor');return this},
    eq(k,v){A.equal(k,'chave');A.equal(v,'mubisys');return this},
    async maybeSingle(){return {data:{valor:config}}}
  }}};
}
function os() {
  return {id:59,sequencial_ordem:17,status:'Em produção',tipo:'Normal',empresa:'Oficina de teste',
    cliente:'Empresa fictícia',vendedor:'Vendas teste',cliente_contato:[{nome:'privado'}],cliente_endereco:[{}],
    data_entrega:'2028-04-20',data_cadastro:'2028-04-01 13:02:01',data_cancelamento:null,data_entregue:null,
    valor_total:'100.70',valor_desconto:'0.60',logistica:'Cliente retira',
    observacao_geral:'privado',imagens:{referencia:['privado']},
    itens:[{id:0,posicao:1,quantidade:1,uniao_item:'kit',sub_total:80,valor_unitario:80,
      itens_agrupados:Array.from({length:21},(_,i)=>({item:'Parte '+i,modelo:'Pequena',quantidade:1,
        observacao:'privado',valor_final:10,imagens:['privado']}))},
      {id:3,posicao:1,quantidade:'2.00',item:'Produto *',modelo:'Fosco',descricao:'Produto * Modelo: Fosco',
        largura:'0.40',altura:'0.12',sub_total:'20.70',valor_unitario:'10.35',observacao:'privado'}]};
}
const retorno = dados => ({status:200,redirected:false,json:async()=>dados});
test('221: GET privado, formato mínimo, posição repetida e kit de várias peças continuam duas linhas',async t=>{
  const {buscarMubi221} = await modulo;
  const original = os();
  const ler = t.mock.method(globalThis,'fetch',async()=>retorno({data:original}));
  const r = await buscarMubi221(banco(),'17');
  A.equal(ler.mock.callCount(),1);
  const [url,op] = ler.mock.calls[0].arguments;
  A.equal(url,'https://api.mubisys.com/api/chave-ficticia/ordem-servico/numero/17');
  A.equal(op.method,'GET');A.equal(op.body,undefined);A.equal(op.redirect,'error');
  A.ok(op.signal instanceof AbortSignal);
  A.deepEqual(op.headers,{'Access-Token':cfg.accessToken,Accept:'application/json'});
  A.equal(r.numero,'17');A.equal(r.id,'59');A.equal(r.empresaNome,'Oficina de teste');
  A.equal(r.statusERP,'PRODUCAO');A.equal(r.data,'2028-04-01');
  A.equal(r.cancelada,false);A.equal(r.tipoEntrega,'interno');A.equal(r.valor,100.10);
  A.equal(r.previsaoEntrega,'2028-04-20');A.equal(r.itens.length,2);
  const [kit,normal] = r.itens;
  A.equal(kit.agrupado,true);A.equal(kit.produto,'');A.equal(kit.descricao,'Item');
  A.equal(kit.quantidade,1);A.equal(kit.valorTotal,80);A.equal(kit.uid,'17:1:1');A.equal(kit.id,'');
  A.equal(kit.componentes.length,21);
  A.deepEqual(kit.componentes[1],{produto:'Parte 1',modelo:'Pequena',quantidade:1});
  A.deepEqual(normal,{uid:'17:1:2',posicao:'1',id:'3',agrupado:false,produto:'Produto *',modelo:'Fosco',
    descricao:'Produto * Modelo: Fosco',quantidade:2,valorUnit:10.35,valorTotal:20.70,medidas:'0.40x0.12'});
  A.doesNotMatch(JSON.stringify(r),/privado|ficticio-teste|chave-ficticia|cliente_contato|cliente_endereco/);
  A.deepEqual(original,os());
});
test('221: respeita os formatos individuais e não trata uniao_item como segunda linha',async t=>{
  const {buscarMubi221} = await modulo;
  let dados;
  t.mock.method(globalThis,'fetch',async()=>retorno(dados));
  const ficha = {...os(),logistica:'Instalado',status:'PRODUCAO',itens:[
    {posicao:0,item:'Papel',uniao_item:'Texto da união',quantidade:3,sub_total:20}]};
  for (dados of [ficha,[ficha],{data:[ficha],pagination:{total:1}},{results:[ficha]}]){
    const r = await buscarMubi221(banco(),17);
    A.equal(r.itens.length,1);A.equal(r.itens[0].agrupado,true);
    A.equal(r.itens[0].uid,'17:1:1');A.equal(r.itens[0].descricao,'Papel');A.equal(r.tipoEntrega,'externo');
  }
});
test('221: sem chamada para número ou endereço inválido, configuração quebrada ou banco indisponível',async t=>{
  const {buscarMubi221} = await modulo;
  const ler = t.mock.method(globalThis,'fetch',async()=>retorno(os()));
  for (const numero of ['','0',' 17','17/18','../1',Infinity,1.5,true,{},['17']])
    await A.rejects(buscarMubi221(banco(),numero),{status:409});
  for (const base of ['http://api.mubisys.com/api','https://api.mubisys.com.invalid/api',
    'https://api.mubisys.com@localhost/api','https://api.mubisys.com/api?q=','https://outro.invalid'])
    await A.rejects(buscarMubi221(banco({...cfg,base}),17),{status:503});
  await A.rejects(buscarMubi221({from(){throw Error('privado')}},17),e=>e.status===503&&!e.message.includes('privado'));
  A.equal(ler.mock.callCount(),0);
});
test('221: não aceita baixa, cancelamento, entrega real ou identificação divergente',async t=>{
  const {buscarMubi221} = await modulo;
  let d;
  t.mock.method(globalThis,'fetch',async()=>retorno(d));
  for (const patch of [{status:'Cancelada'},{status:'Pendente'},{status:'Entregue'},{status:'Concluída'},
    {status:null},{situacao:'Cancelada'},{cancelada:true},{cancelado:'false'},{data_cancelamento:'2028-03-27'},
    {data_entregue:'2028-03-27'},{motivo_cancelamento:'erro'},{sequencial_ordem:31},{id:0},{numero:22},
    {empresaNome:'Diferente'},{vendedor:null},{cliente:null},{data_cadastro:'2027-02-29'},
    {valor_total:'?'},{valor_desconto:200},{itens:[{quantidade:0}]},{itens:[{id:1,quantidade:1},{id:1,quantidade:2}]},
    {itens:[{quantidade:1,itens_agrupados:[{item:'Peça',quantidade:-1}]}]}]){
    d = {...os(),...patch};
    await A.rejects(buscarMubi221(banco(),17),{status:409});
  }
});
test('221: não adivinha a primeira O.S. de resposta ambígua nem aproveita retorno parcial',async t=>{
  const {buscarMubi221} = await modulo;
  let dados;
  t.mock.method(globalThis,'fetch',async()=>retorno(dados));
  for (dados of [null,{},[],[os(),os()],{data:[os(),os()]},{data:os(),results:[os()]},
    {data:os(),partial:true},{data:os(),pagination:{total:2}},{data:{...os(),ok:false}},{data:{...os(),itens:[]}}])
    await A.rejects(buscarMubi221(banco(),17),{status:409});
});
test('221: falha fechada sem vazar credenciais ou repetir GET em redirecionamento, rede e limite',async t=>{
  const {buscarMubi221} = await modulo;
  let r;
  const ler = t.mock.method(globalThis,'fetch',async(url,op)=>{
    if (!r) throw Error('privado '+url+' '+op.headers['Access-Token']);
    return r;
  });
  let n=0;
  for (r of [null,{...retorno(os()),redirected:true},{status:401},{status:404},{status:429},{status:500},
    {status:200,json(){throw Error('privado')}}]){
    await A.rejects(buscarMubi221(banco(),17),e=>{
      A.equal(e.status,r?.status===429?429:503);
      A.doesNotMatch(e.message,/privado|chave-ficticia|ficticio-teste|https:/);
      return true;
    });
    A.equal(ler.mock.callCount(),++n);
  }
});

test('Identificador zero só é aceito no pai de um grupo com componentes',async()=>{
 const {projetar}=await modulo;
 const pai=os();pai.id=0;
 A.throws(()=>projetar(pai,'17'));
 const avulsa=os();avulsa.itens[1].id=0;
 A.throws(()=>projetar(avulsa,'17'));
});

'use strict';
// V212. Somente dados fictícios, sem banco ou rede.
const test=require('node:test'), A=require('node:assert/strict');
const {classificar212}=require('../supabase/functions/pcp-sync/fila212.mjs');

const numero='901',agora=Date.parse('2028-03-20T18:00Z');
const caso=(nome,fn)=>test('V212 · Fila de O.S. · '+nome,fn);
function exemplo(){
 const x={numero,id:'m-A',empresaNome:'Impresilk C. V. Ltda',tipo:'Normal',cancelada:false,
  cliente:'Cliente A',data:'2028-01-01',vendedor:'Equipe',valor:60,
  itens:[{produto:'Lona',modelo:'Simples',quantidade:2,valorTotal:60,valorUnit:30}]};
 const p={id:'p-A',atualizado_em:'2028-01-02',registro:{numero,statusERP:'PRODUCAO',origemMubisys:true,
  cliente:x.cliente,vendedor:x.vendedor,dataEntrada:x.data,valorTotal:x.valor,
  itens:[{descricao:'Lona',uid:'abc',qtde:2,pronto:false,valorUnit:30,subtotal:60}]}};
 return {x,p};
}
const conferir=({x,p})=>classificar212(numero,x,p,agora);
function bloqueio(par){
 const v=conferir(par);
 A.deepEqual(Object.keys(v).sort(),['codigo','motivo','numero','proximo']);
 A.equal(v.numero,numero);
 for(const k of ['codigo','motivo','proximo']){
  A.equal(typeof v[k],'string');
  A.ok(v[k].trim().length,k);
 }
 A.doesNotMatch(JSON.stringify(v),/Cliente A|m-A|p-A|DADO_RESERVADO/);
 return v;
}
caso('recupera o vínculo inequívoco da ficha antiga sem alterar qualquer origem',()=>{
 const par=exemplo(),antes=structuredClone(par);
 const {origem}=conferir(par);
 A.ok(origem);
 A.equal(origem.id,par.p.id);A.equal(origem.erpId,par.x.id);
 A.equal(origem.registro.numero,numero);
 const [item]=origem.registro.itens;
 A.equal(item.uid,'abc');A.equal(item.produto,'Lona');A.equal(item.modelo,'Simples');A.equal(Number(item.qtde),2);
 A.deepEqual(par,antes);
});
caso('um segundo produto invertido casa pelo item, sem trocar os códigos do PCP',()=>{
 const par=exemplo(),{x,p:{registro:r}}=par;
 x.valor=r.valorTotal=100;
 x.itens.unshift({produto:'Adesivo',modelo:'Fosco',quantidade:4,valorUnit:10,valorTotal:40});
 r.itens.push({descricao:'Adesivo',uid:'def',qtde:4,pronto:false,valorUnit:10,subtotal:40});
 const {origem}=conferir(par);
 A.ok(origem);
 const itens=origem.registro.itens;
 A.equal(itens.length,2);
 A.deepEqual(Object.fromEntries(itens.map(i=>[i.uid,[i.produto,i.modelo,Number(i.qtde)]])),
  {abc:['Lona','Simples',2],def:['Adesivo','Fosco',4]});
});
caso('linhas de mesmo nome, quantidade e valor não ganham modelos por posição',()=>{
 const par=exemplo(),{x,p:{registro:r}}=par;
 x.valor=r.valorTotal=120;
 x.itens.push({...x.itens[0],modelo:'Duplo'});
 r.itens.push({...r.itens[0],uid:'def'});
 bloqueio(par);
});
caso('uma segunda linha sem correspondente impede importar a O.S. pela metade',()=>{
 const par=exemplo();
 par.p.registro.itens.push({...par.p.registro.itens[0],uid:'def'});
 bloqueio(par);
});
caso('quantidade inválida mesmo quando idêntica em ambos os sistemas',()=>{
 for(const q of [0,-2,1.5,null,'','abc']){
  const par=exemplo();
  par.x.itens[0].quantidade=par.p.registro.itens[0].qtde=q;
  bloqueio(par);
 }
});
caso('identidade e quantidade de cada item precisam estar conferidas',()=>{
 for(const mudanca of [{uid:''},{qtde:3},{pronto:true},{manual:true},{reprovado:true,motivoReprovado:'DADO_RESERVADO'}]){
  const par=exemplo();
  Object.assign(par.p.registro.itens[0],mudanca);
  bloqueio(par);
 }
});
caso('dados incompatíveis do cabeçalho mantêm a ficha fora do planejamento',()=>{
 const ajustes=[{cliente:'DADO_RESERVADO'},{vendedor:'DADO_RESERVADO'},{dataEntrada:'2028-01-05'},
  {valorTotal:60.01},{origemMubisys:false},{statusERP:'CONCLUIDO'},{finalizadaEm:'2028-02-01'},
  {arquivadaEm:'2028-02-01'},{erpCarteira:{aberta:false}}];
 for(const mudanca of ajustes){
  const par=exemplo();
  Object.assign(par.p.registro,mudanca);
  bloqueio(par);
 }
});
caso('pedido cancelado ou de outra empresa não entra por número igual',()=>{
 for(const mudanca of [{cancelada:true},{empresaNome:'DADO_RESERVADO'},{tipo:'DADO_RESERVADO'}]){
  const par=exemplo();Object.assign(par.x,mudanca);
  bloqueio(par);
 }
});
caso('a regra de recuperação não substitui a consulta principal para uma ficha recente',()=>{
 const par=exemplo();
 par.p.atualizado_em=new Date(agora-86400000).toISOString();
 bloqueio(par);
});
caso('cada ausência de origem devolve uma explicação e uma orientação',()=>{
 const {x,p}=exemplo();
 for(const ausente of [undefined,null]){
  bloqueio({x,p:ausente});bloqueio({x:ausente,p});
 }
});
caso('a projeção apta também deixa dados financeiros, contatos e notas de fora',()=>{
 const par=exemplo();
 for(const obj of [par.x,par.p.registro,par.x.itens[0],par.p.registro.itens[0]]){
  Object.assign(obj,{observacao:'DADO_RESERVADO',telefone:'DADO_RESERVADO',email:'DADO_RESERVADO'});
 }
 const {origem}=conferir(par);
 A.ok(origem);
 A.doesNotMatch(JSON.stringify(origem),/DADO_RESERVADO|"(?:valor|valorTotal|valorUnit|subtotal|telefone|email|observacao)":/);
});
caso('cancelamento ativo no PCP prevalece mesmo quando o Mubi indica produção',()=>{
 const par=exemplo();par.p.registro.cancelamento={ativo:true};
 bloqueio(par);
});
caso('uma linha única exige identidade do produto mesmo com preço e quantidade iguais',()=>{
 const par=exemplo();
 for(const descricao of ['Adesivo','Lona Modelo: Outro','Lona Modelo: Simples Variação: Lisa Modelo: Incerto']){
  par.p.registro.itens[0].descricao=descricao;bloqueio(par);
 }
 par.p.registro.itens[0].descricao='Lona Modelo: Simples Variação: Lisa';
 A.equal(conferir(par).origem.registro.itens[0].modelo,'Simples');
});

const test=require('node:test');
const assert=require('node:assert/strict');
let catalogo,rascunho,alterarEstrutura,impacto,base;
test.before(async()=>{({catalogo,rascunho,alterarEstrutura,impacto,base}=await import('../supabase/functions/pcp-sync/estrutura.mjs'))});
const admin={id:'000001',nome:'Gestão',gestao:true,posto:false};
const estado=()=>({empresa:'ensaio',pessoas:[{id:admin.id,ativo:true}],tarefas:[],os:[],maquinas:[],acessos:[],historico:[]});
const gravar=(s,tipo,dados={},p=admin)=>alterarEstrutura(s,{tipo:'estrutura.'+tipo,versao:catalogo(s).versao,...dados},p,12000);
const salvar=(s,c)=>gravar(s,'salvar',{catalogo:c});
const ativar=s=>gravar(s,'ativar',{confirmar:true});
function modelo(s){
 const c=catalogo(s);
 c.setores.push({id:'cfg-setor',nome:'Pintura especial',tipo:'setor',grupo:'Novos',planejamento:true,mapa:true},
 {id:'cfg-fila',nome:'Prévia do lote',tipo:'fila',grupo:'Novos',mapa:true});
 c.maquinas.push({id:'cfg-maquina',nome:'Bancada',setor:'cfg-setor',operacao:'pintura'});
 return c;
}
test('Estrutura · mapa, destinos e operações mantêm as identificações distintas',()=>{
 const c=base();
 assert.equal(c.setores.filter(x=>x.mapa&&x.tipo==='setor').length,17);
 assert.equal(c.setores.filter(x=>x.mapa&&x.tipo==='fila').length,20);
 assert.equal(c.setores.filter(x=>x.planejamento).length,24);
 assert.deepEqual([c.processos.length,c.operacoes.length,c.saidas.length,c.estados.length],[15,26,4,6]);
 assert.equal(c.operacoes.find(x=>x.id==='recorte').setorId,'impressao');
 assert.equal(c.operacoes.find(x=>x.id==='uv').uso,'brindes');
 assert.equal(c.setores.find(x=>x.id==='soldagem').mapa,true);
 assert.equal(c.setores.find(x=>x.id==='corpo').mapa,false);
 assert.equal(impacto(estado()).alteracoes,0);
 c.setores[0].nome='Outro';assert.notEqual(base().setores[0].nome,'Outro');
});
test('Estrutura · rascunho, ativação confirmada, releitura e restauração por nova revisão',()=>{
 const s=estado(),c=modelo(s);
 salvar(s,c);c.setores.pop();
 assert.equal(catalogo(s).maquinas.length,0);
 assert.equal(rascunho(s).setores.at(-1).id,'cfg-fila');
 assert.throws(()=>gravar(s,'ativar'),/Confirme/);
 ativar(s);
 const b=JSON.parse(JSON.stringify(s));
 assert.equal(rascunho(b),null);
 assert.equal(catalogo(b).maquinas.length,1);
 assert.equal(catalogo(b).maquinas[0].patrimonio,'');
 assert.equal(catalogo(b).versao,2);
 gravar(b,'restaurar',{revisao:0});
 assert.equal(catalogo(b).maquinas.length,1);
 ativar(b);assert.equal(catalogo(b).maquinas.length,0);
 gravar(b,'restaurar',{revisao:2});ativar(b);
 assert.equal(b.estrutura.ativa.versao,6);
 assert.equal(b.estrutura.historico.length,7);
 assert.equal(catalogo(b).maquinas.length,1);
 assert.equal(b.estrutura.historico.at(-1).por,admin.id);
});
test('Estrutura · só a gestão pessoal ativa pode alterar e conflitos não sobrescrevem o rascunho',()=>{
 const s=estado(),catalogo=modelo(s);
 for(const p of [{...admin,gestao:false,pcp:true},{...admin,gestao:false,aprova:true},{...admin,posto:true},{...admin,id:'111111'}]){
  assert.throws(()=>gravar(s,'salvar',{catalogo},p),e=>e.status===403);
 }
 assert.ok(!s.estrutura);
 salvar(s,catalogo);
 const antes=JSON.stringify(s);
 for(const versao of [0,undefined,'1',1.5])assert.throws(()=>gravar(s,'descartar',{versao}),e=>e.status===409);
 assert.equal(JSON.stringify(s),antes);
 gravar(s,'descartar');assert.equal(rascunho(s),null);
});
test('Estrutura · rejeita scripts, permissões, IDs colidentes e alterações dos códigos operacionais',()=>{
 const s=estado();
 for(const patch of [{id:'__proto__'},{nome:'<script>'},{executar:true},{id:'cfg-fila'},{id:'novo'}]){
  const c=modelo(s);Object.assign(c.maquinas[0],patch);
  assert.throws(()=>salvar(s,c));assert.ok(!s.estrutura);
 }
 const c=modelo(s);c.estados.pop();assert.throws(()=>salvar(s,c));
 const x=modelo(s);x.operacoes=[];x.saidas=[];salvar(s,x);
 assert.equal(rascunho(s).operacoes.length,26);assert.equal(rascunho(s).saidas.length,4);
});
test('Estrutura · modelagem com setor local não altera nenhum acesso, passagem ou ordem',()=>{
 const s=estado();
 s.tarefas=[{id:'t',setorId:'impressao',estado:'fila',passagens:[{entrada:11}],osId:'os',pessoaId:admin.id}];
 s.os=[{id:'os',liberada:true}];s.acessos=[{pessoaId:admin.id,setorId:'impressao',executar:true}];
 const antes=structuredClone(s),c=modelo(s);
 c.setores.find(x=>x.id==='impressao').nome='Impressão central';
 c.processos[0].etapas[0].setor='cfg-setor';
 salvar(s,c);ativar(s);
 const {estrutura,...resto}=s;assert.deepEqual(resto,antes);
 assert.equal(estrutura.historico[0].catalogo.setores.find(x=>x.id==='impressao').nome,'Impressão');
 assert.equal(impacto(s).uso.impressao.permissoes,1);
});
test('Estrutura · remoção local permite cancelamento e bloqueia dependência, O.S. aberta ou histórico',()=>{
 const s=estado();salvar(s,modelo(s));ativar(s);
 const c=catalogo(s);c.setores.pop();
 salvar(s,c);assert.ok(impacto(s).exclusoes.includes('Prévia do lote'));
 gravar(s,'descartar');assert.ok(catalogo(s).setores.some(x=>x.id==='cfg-fila'));
 salvar(s,c);ativar(s);
 c.setores.pop();salvar(s,c);assert.throws(()=>ativar(s),/uso|setor/);
 s.tarefas.push({id:'t',osId:'o',estado:'fila',setorId:'cfg-setor'});
 c.maquinas=[];salvar(s,c);
 assert.equal(impacto(s).uso['cfg-setor'].abertas,1);
 assert.throws(()=>ativar(s),/uso/);
 const d=catalogo(s);d.setores.at(-1).ativo=false;d.maquinas[0].ativo=false;salvar(s,d);
 assert.throws(()=>ativar(s),/abertas/);
 s.tarefas[0].estado='concluida';ativar(s);
 salvar(s,c);assert.throws(()=>ativar(s),/histórico/);
});
test('Estrutura · ativos de mesmo modelo com IDs diferentes, conflitos e setor de origem',()=>{
 const s=estado(),c=catalogo(s);
 for(const id of ['a','b']){
  s.maquinas.push({id,nome:'Impressora',uso:'impressao',disponivel:false,setores:[]});
  c.maquinas.push({id:'cfg-'+id,nome:'Impressora',operacao:'impressao',patrimonio:id,setor:'impressao'});
 }
 salvar(s,c);ativar(s);
 assert.ok(s.maquinas.every(m=>!m.disponivel&&!m.setores.length));
 for(const patch of [{patrimonio:'a'},{setor:'uv'},{operacao:'corte'},{patrimonio:'z'}]){
  const d=catalogo(s);Object.assign(d.maquinas[1],patch);salvar(s,d);assert.throws(()=>ativar(s));
 }
 s.maquinas.push({...s.maquinas[0]});salvar(s,c);
 assert.throws(()=>ativar(s),/ambíguo/);
});
test('Estrutura · preserva frentes paralelas e bloqueia ciclos, saídas e dependências inválidas',()=>{
 const s=estado();
 for(const mudar of [
  p=>p.etapas[0].depende=[p.etapas.at(-1).id],
  p=>p.etapas.at(-1).depende=[],
  p=>p.etapas.at(-1).opcional=true,
  p=>p.etapas[0].retrabalho=p.etapas.at(-1).id,
  p=>p.etapas[0].depende=['inexistente'],
  p=>p.etapas[0].setor='direcao',
  p=>p.etapas[0].operacao='ignorar'
 ]){
  const c=catalogo(s);mudar(c.processos.find(p=>p.origem==='luminoso'));salvar(s,c);
  assert.ok(impacto(s).problemas.length);assert.throws(()=>ativar(s));
 }
 const c=catalogo(s);c.processos[0].saida='sem-conferencia';assert.throws(()=>salvar(s,c));
 const d=catalogo(s);d.processos[0].etapas=Array(17).fill(d.processos[0].etapas[0]);assert.throws(()=>salvar(s,d));
 const e=catalogo(s);e.processos[0].etapas[0].pularConferencia=true;assert.throws(()=>salvar(s,e));
});
test('Estrutura · modelos de card por contexto e estados de leitura preservam código e campos visíveis',()=>{
 const s=estado(),c=catalogo(s);
 c.cards.push({...c.cards[0],nome:'Imprimir',id:'cfg-c',setor:'impressao',campos:['item','quantidade'],obrigatorios:['destino']});
 salvar(s,c);assert.throws(()=>ativar(s),/visíveis/);
 c.cards[1].obrigatorios=['item'];c.estados[0].nome='Planejada';
 salvar(s,c);ativar(s);
 assert.equal(catalogo(s).estados[0].id,'prevista');
 assert.equal(catalogo(s).cards[0].campos.length,8);
 c.cards[1].campos=['preco'];salvar(s,c);assert.throws(()=>ativar(s),/visíveis/);
});

test('Estrutura · respeita planejamento por máquina e versões já usadas por ordens',()=>{
 const s=estado(),c=modelo(s);
 c.processos.push({...c.processos[0],id:'cfg-lona',nome:'Lona especial'});
 c.cards.push({...c.cards[0],id:'cfg-ficha',nome:'Ficha especial',setor:'impressao'});
 salvar(s,c);ativar(s);
 s.tarefas=[{id:'t',osId:'o',estado:'prevista',maquinaPlanejadaId:'cfg-maquina'}];
 s.os=[{id:'o',visual209:'v2',caminhos:[{modelo209:{id:'cfg-lona'}}]}];
 s.visuais209={v2:{cards:c.cards}};
 const d=catalogo(s);
 d.maquinas=[];d.processos.pop();d.cards.pop();salvar(s,d);
 const {uso,problemas}=impacto(s);
 assert.equal(uso['cfg-maquina'].abertas,1);
 assert.equal(uso['cfg-ficha'].os,1);
 assert.equal(uso['cfg-lona'].os,1);
 assert.equal(problemas.length,3);
 assert.throws(()=>ativar(s));
});
test('Estrutura · letra com pinturas independentes e prazo opcional',()=>{
 const s=estado(),c=catalogo(s),p=c.processos.find(x=>x.origem==='fachada-led');
 p.tipoLetra='Caixa';p.etapas[0].prazo='';
 const [a,b]=p.etapas.filter(x=>x.operacao==='pintura');
 a.tipoTinta='PU';a.cor='Verde';b.tipoTinta='Esmalte';
 salvar(s,c);assert.throws(()=>ativar(s),/tinta/);
 b.cor='Cinza';salvar(s,c);ativar(s);
 assert.deepEqual(catalogo(s).processos.find(x=>x.id===p.id).etapas.filter(x=>x.operacao==='pintura').map(x=>x.cor),['Verde','Cinza']);
});

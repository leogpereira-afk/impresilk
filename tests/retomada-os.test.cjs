// Exercícios locais com pessoas e O.S. fictícias. Os timers não disparam:
// a página é encerrada antes de a cópia agendada da lista chegar ao disco.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

const dir = process.env.PCP_BASELINE || join(__dirname, '..');
const fonte = ['privacidade-valores.js','store.js'].map(nome=>readFileSync(join(dir,nome),'utf8')).join('\n');
const FILA = 'impresilk_inst_fila', LISTA = 'impresilk_inst_os';
const equipe = {usuario:'instalador-teste',nome:'Montagem de teste',papel:'montagem'};
const administracao = {usuario:'gestao-teste',nome:'Gestão de teste',papel:'admin'};
const ordem = (id='exemplo') => ({id, rev:1, atualizadoEm:'2026-01-01T12:00:00Z', obsTecnicas:'anterior'});
const nova = (id='exemplo') => ({...ordem(id), atualizadoEm:'2026-01-01T12:00:01Z', obsTecnicas:'editada'});

function aparelho({lista=[ordem()], listaServidor, semIDB=false, semEspacoFila=false,abortarLista=false}={}) {
  const ls = new Map(), disco = new Map(), envios = [], medidas={listasGravadas:0,leiturasFila:0};
  if (semIDB) ls.set(LISTA, JSON.stringify(lista));
  else disco.set('lista', structuredClone(lista));
  const db = {
    transaction() {
      const tx = {objectStore:()=>({
        get(k) {
          const req={};
          queueMicrotask(()=>req.onsuccess?.({target:{result:structuredClone(disco.get(k))}}));
          return req;
        },
        put(v,k) {
          if(abortarLista && k==='lista') return queueMicrotask(()=>tx.onabort?.());
          if(k==='lista') medidas.listasGravadas++;
          disco.set(k,structuredClone(v)); queueMicrotask(()=>tx.oncomplete?.());
        },
        delete(k) { disco.delete(k); queueMicrotask(()=>tx.oncomplete?.()); },
      })};
      return tx;
    }
  };
  async function abrir(dono=equipe) {
    const navegador = {onLine:false};
    const ctx = vm.createContext({
      navigator:navegador, console:{warn(){},error(){},log(){}}, window:{addEventListener(){}},
      localStorage:{
        getItem(k){if(k===FILA)medidas.leiturasFila++;return ls.get(k)??null;},
        setItem(k,v) { if (k===FILA && semEspacoFila) throw new Error('cota simulada'); ls.set(k,v); },
        removeItem:k=>ls.delete(k),
      },
      indexedDB:{open(){
        if (semIDB) throw new Error('IndexedDB indisponível');
        const req={}; queueMicrotask(()=>req.onsuccess({target:{result:db}})); return req;
      }},
      AUTH:{dono:()=>dono, cracha:()=>''},
      API_BASE:'http://exemplo.invalid',setTimeout:()=>1,clearTimeout(){},AbortController,
      fetch:async(_url,req)=>{
        const data=JSON.parse(req.body);envios.push(data);
        if(data.action==='list' && listaServidor)return {ok:true,status:200,json:async()=>({ok:true,os:listaServidor})};
        return {ok:true,status:200,json:async()=>({ok:true,os:{...data.os,rev:2}})};
      }
    });
    vm.runInContext(fonte,ctx);
    const s=vm.runInContext('STORE',ctx);await s.pronto();
    return {s,navegador};
  }
  const fila=()=>JSON.parse(ls.get(FILA) || '[]');
  const ajustar=fn=>ls.set(FILA,JSON.stringify(fn(fila())));
  return {abrir,disco,ls,envios,fila,ajustar,medidas};
}

test('retomar a observação antes de editar KM mantém os dois campos na fila e no envio',async()=>{
  const a=aparelho();
  const primeiro=await a.abrir();
  primeiro.s.saveOS(nova());
  assert.equal(a.disco.get('lista')[0].obsTecnicas,'anterior');
  const {s,navegador}=await a.abrir();
  assert.equal(s.getOS('exemplo').obsTecnicas,'editada');
  s.saveOS({...s.getOS('exemplo'),kmSaida:17});
  assert.equal(s.getQueue().length,1);
  assert.equal(s.getQueue()[0].os.obsTecnicas,'editada');
  navegador.onLine=true;await s.trySync();
  assert.equal(s.getQueue().length,0);
  assert.equal(a.envios.length,1);
  assert.equal(a.envios[0].os.kmSaida,17);
  assert.equal(a.envios[0].os.obsTecnicas,'editada');
  assert.deepEqual(Object.keys(a.envios[0]).sort(),['action','enfileiradoEm','os']);
});

for(const [modo,opt] of [['IndexedDB',{}],['sem IndexedDB',{semIDB:true}],['cota da fila esgotada',{semEspacoFila:true}]]){
  test('O.S. nova reaparece e continua disponível após a confirmação e outra recarga, '+modo,async()=>{
    const a=aparelho({lista:[],...opt});
    const inicial=await a.abrir();
    inicial.s.saveOS(nova());
    await new Promise(resolve=>setImmediate(resolve));
    const {s,navegador}=await a.abrir();
    assert.equal(s.getOS('exemplo')?.obsTecnicas,'editada');
    assert.equal(s.getQueue().length,1);
    navegador.onLine=true;await s.trySync();
    await new Promise(resolve=>setImmediate(resolve));
    const terceira=await a.abrir();
    assert.equal(terceira.s.getOS('exemplo')?.obsTecnicas,'editada');
    assert.equal(terceira.s.getQueue().length,0);
    assert.equal(a.envios.length,1);
  });
}

test('troca de pessoa, de perfil ou saída não injeta a pendência do dono anterior na lista',async()=>{
  const a=aparelho({lista:[]});const {s}=await a.abrir(administracao);
  s.saveOS({...nova(),valorTotal:100,porConta:'exemplo-ficticio'});
  const antes=a.ls.get(FILA);
  for(const outro of [{...administracao,usuario:'gestao-outra'},{...administracao,papel:'comercial'},null]){
    const sessao=await a.abrir(outro);
    assert.equal(sessao.s.getOS('exemplo'),null);
    assert.equal(a.ls.get(FILA),antes);
  }
  const original=await a.abrir(administracao);
  assert.equal(original.s.getOS('exemplo').valorTotal,100);
});

test('montagem retoma o próprio trabalho sem campos financeiros ou logins da gestão',async()=>{
  const a=aparelho({lista:[]});const {s}=await a.abrir();
  s.saveOS({...nova(),valorTotal:100,itens:[{id:'e',preco:5,porConta:'gestao-ficticia'}]});
  const antes=a.ls.get(FILA);
  const reaberta=await a.abrir();const os=reaberta.s.getOS('exemplo');
  assert.equal(os?.obsTecnicas,'editada');
  assert.equal(os.valorTotal,undefined);assert.equal(os.itens[0].preco,undefined);
  assert.equal(os.itens[0].porConta,undefined);
  assert.equal(a.ls.get(FILA),antes);
});

test('restauração não perde campos do servidor, recusas nem outras ações da fila',async()=>{
  const atual={...ordem(),erpComSaldo:{origem:'retorno fictício'}};
  const a=aparelho({lista:[atual]});const {s}=await a.abrir();
  s.saveOS(nova());
  a.ajustar(([item])=>[{...item,recusa:{status:422,motivo:'motivo fictício'}},
    {action:'setCfg',cfg:{}},{action:'putPhoto',fileId:'foto-ficticia'}]);
  const antes=a.ls.get(FILA);
  const reaberta=await a.abrir();const os=reaberta.s.getOS('exemplo');
  assert.equal(os.obsTecnicas,'editada');
  assert.equal(os.erpComSaldo.origem,'retorno fictício');
  assert.equal(a.ls.get(FILA),antes);
  assert.equal(a.envios.length,0);
});

test('não recupera O.S. com exclusão pendente ou revisão já superada no disco',async()=>{
  const a=aparelho({lista:[]});const {s}=await a.abrir();
  s.saveOS(nova('apagada'));s.saveOS(nova('anterior'));
  a.ajustar(q=>[...q,{action:'delete',id:'apagada'}]);
  a.disco.set('lista',[{...ordem('anterior'),rev:3,obsTecnicas:'mais nova'}]);
  const antes=a.ls.get(FILA);
  const segunda=await a.abrir();
  assert.equal(segunda.s.getOS('apagada'),null);
  assert.equal(segunda.s.getOS('anterior').obsTecnicas,'mais nova');
  assert.equal(a.ls.get(FILA),antes);
});

test('não descarta nem expõe como nova uma O.S. antiga cujo dono não pode ser determinado',async()=>{
  const a=aparelho({lista:[]});
  a.ajustar(()=>[{action:'upsert',os:nova(),fila:'legado'}]);
  const {s}=await a.abrir();
  assert.equal(s.getQueue().length,1);
  assert.equal(s.getOS('exemplo'),null);
});


test('após gravar a cópia recuperada, outro login não a vê nem a envia ou substitui',async()=>{
  const a=aparelho({lista:[]});
  const {s}=await a.abrir(administracao);
  s.saveOS(nova());
  await a.abrir(administracao);
  assert.equal(a.disco.get('lista')[0].obsTecnicas,'editada');
  const antes=a.ls.get(FILA);
  for(const outro of [null,equipe,{...administracao,papel:'comercial'},{...administracao,usuario:'outra-conta'}]){
    const sessao=await a.abrir(outro);
    assert.equal(sessao.s.getOS('exemplo'),null);
    sessao.navegador.onLine=true;await sessao.s.trySync();
    assert.equal(a.envios.length,0);
    assert.equal(a.ls.get(FILA),antes);
    sessao.navegador.onLine=false;
    const avisos=[];sessao.s.on('item-pendente',x=>avisos.push(x.motivo));
    assert.equal(sessao.s.saveOS(ordem()),false);
    assert.equal(sessao.s.getOS('exemplo'),null);
    assert.equal(a.ls.get(FILA),antes);
    assert.match(avisos[0],/outro perfil/);
  }
  const autor=await a.abrir(administracao);
  assert.equal(autor.s.getOS('exemplo')?.obsTecnicas,'editada');
});

test('a gestão pode transmitir a fila da montagem para concluir a reautorização',async()=>{
  const a=aparelho({lista:[]}); const {s}=await a.abrir();
  s.saveOS(nova());
  const outra=await a.abrir({...equipe,usuario:'montagem-2'});
  outra.navegador.onLine=true;await outra.s.trySync();
  assert.equal(a.envios.length,0);
  const gestao=await a.abrir(administracao);
  assert.equal(gestao.s.getOS('exemplo'),null);
  gestao.navegador.onLine=true;await gestao.s.trySync();
  assert.equal(a.envios.length,1);
  assert.equal(a.envios[0].os.obsTecnicas,'editada');
  assert.equal(gestao.s.getQueue().length,0);
});

test('falha de gravação da lista não deixa a abertura travada nem apaga a fila',async()=>{
  const a=aparelho({lista:[],abortarLista:true});const {s}=await a.abrir();
  s.saveOS(nova());
  const antes=a.ls.get(FILA);
  const reaberta=await a.abrir();
  assert.equal(reaberta.s.getOS('exemplo')?.obsTecnicas,'editada');
  assert.equal(a.ls.get(FILA),antes);
});

test('uma referência financeira aninhada do ERP não reaparece na montagem',async()=>{
  const a=aparelho({lista:[{...ordem(),erpComSaldo:{status:'ativo',valor:100}}]});
  const {s}=await a.abrir();s.saveOS(nova());
  const reaberta=await a.abrir();
  const os=reaberta.s.getOS('exemplo');
  assert.equal(os.erpComSaldo.status,'ativo');
  assert.equal(os.erpComSaldo.valor,undefined);
});

test('sincronizar antes do temporizador e reabrir sem rede mantém a revisão confirmada',async()=>{
  const a=aparelho({lista:[]});const {s,navegador}=await a.abrir();
  for(let i=0;i<5;i++)s.saveOS(nova('exemplo-'+i));
  assert.equal(a.medidas.listasGravadas,0);
  navegador.onLine=true;await s.trySync();
  assert.equal(a.envios.length,5);assert.equal(s.getQueue().length,0);
  const reaberta=await a.abrir();
  assert.equal(reaberta.s.getAllOS().length,5);
  assert.equal(reaberta.s.getOS('exemplo-4').rev,2);
  assert.equal(a.medidas.listasGravadas,1,'uma cópia por lote, sem gravar a lista a cada O.S.');
});

test('ao salvar sem sinal a notificação reaproveita a contagem da própria gravação',async()=>{
  const a=aparelho({lista:[]});const {s}=await a.abrir();
  const avisos=[];s.onSync((status,n)=>avisos.push([status,n]));
  const base=a.medidas.leiturasFila;
  s.saveOS(nova());s.saveOS(nova());s.saveOS(nova('outra'));
  assert.deepEqual(avisos,[['offline',1],['offline',1],['offline',2]]);
  assert.equal(a.medidas.leiturasFila-base,3);
});

test('outra conta não envia foto pendente nem substitui o envio pela exclusão',async()=>{
  const a=aparelho({lista:[]});const {s}=await a.abrir();
  s.saveOS(nova());
  a.ajustar(([item])=>[item,{action:'putPhoto',fileId:'imagem-ficticia',base64:'arquivo-de-teste',autorLocal:item.autorLocal}]);
  const antes=a.ls.get(FILA);
  const outra=await a.abrir({...equipe,usuario:'outra'});
  outra.navegador.onLine=true;await outra.s.trySync();
  assert.equal(a.envios.length,0);assert.equal(a.ls.get(FILA),antes);
  outra.navegador.onLine=false;outra.s.delFotoSync('imagem-ficticia');
  assert.equal(a.ls.get(FILA),antes);
  const autor=await a.abrir();autor.s.delFotoSync('imagem-ficticia');
  assert.deepEqual(a.fila().map(x=>x.action),['upsert','deletePhoto']);
  assert.equal(a.fila()[0].autorLocal,a.fila()[1].autorLocal);
  outra.navegador.onLine=true;await outra.s.trySync();
  assert.equal(a.envios.length,0);
});

test('edição sem autoria só sinaliza a ficha afetada e não expõe nada da fila',async()=>{
  const a=aparelho({lista:[ordem(),ordem('outra')]});
  a.ajustar(()=>[
    {action:'upsert',os:{...nova(),cliente:'Empresa reservada',obsTecnicas:'Texto confidencial'},fila:'legado'},
    {action:'putPhoto',fileId:'anexo'},
    {action:'setCfg',cfg:{}},
  ]);
  const original=a.ls.get(FILA);
  for(const perfil of [equipe,administracao,{...equipe,usuario:'segundo'}]){
    const {s}=await a.abrir(perfil);
    const aviso=s.avisoEdicaoAnterior('exemplo');
    assert.match(aviso,/sem autoria.*[Ss]incronize.*perfil de origem.*atualize a lista/);
    assert.doesNotMatch(aviso,/Empresa|reservada|Texto|confidencial|legado|exemplo|instalador/);
    assert.equal(s.avisoEdicaoAnterior('outra'),'');
    assert.equal(s.avisoEdicaoAnterior(null),'');
    assert.equal(s.getOS('exemplo').obsTecnicas,'anterior');
    assert.equal(a.ls.get(FILA),original);
    assert.equal(a.envios.length,0);
  }
});

test('pendência identificada do próprio perfil continua editável sem rede',async()=>{
  const a=aparelho();
  const {s}=await a.abrir();
  s.saveOS(nova());
  const seguinte=await a.abrir();
  assert.equal(seguinte.s.avisoEdicaoAnterior('exemplo'),'');
  assert.equal(seguinte.s.getOS('exemplo').obsTecnicas,'editada');
});

test('uma edição antiga já registrada no disco deixa de avisar após a confirmação',async()=>{
  const a=aparelho({lista:[nova()]});
  a.ajustar(()=>[{action:'upsert',os:nova(),fila:'legado'}]);
  const {s,navegador}=await a.abrir();
  assert.match(s.avisoEdicaoAnterior('exemplo'),/sem autoria/);
  navegador.onLine=true;
  await s.trySync();
  assert.equal(s.getQueue().length,0);
  assert.equal(s.avisoEdicaoAnterior('exemplo'),'');
});

test('se a cópia local é anterior ao envio antigo, aguardar a consulta da lista',async()=>{
  const a=aparelho({listaServidor:[{...nova(),rev:2}]});
  a.ajustar(()=>[{action:'upsert',os:nova(),fila:'legado'}]);
  const {s,navegador}=await a.abrir();
  navegador.onLine=true;
  await s.trySync();
  assert.equal(s.getQueue().length,0);
  assert.match(s.avisoEdicaoAnterior('exemplo'),/Atualize a lista/);
  assert.equal(s.avisoEdicaoAnterior('outra'),'');
  assert.equal(s.getOS('exemplo').obsTecnicas,'anterior');
  await s.pull(null,{completo:true});
  assert.equal(s.getOS('exemplo').obsTecnicas,'editada');
  assert.equal(s.avisoEdicaoAnterior('exemplo'),'');
});

test('atualização imediata: uma ficha antiga ou um lote não pode substituir a fila antes de conferir',async()=>{
  const a=aparelho({listaServidor:[{...nova(),rev:2}]});
  a.ajustar(()=>[{action:'upsert',os:nova(),fila:'legado'}]);
  const original=a.ls.get(FILA);
  const {s,navegador}=await a.abrir();
  const antigo={...s.getOS('exemplo'),kmSaida:33};
  assert.equal(s.saveOS(antigo),false);
  assert.equal(a.ls.get(FILA),original);
  navegador.onLine=true;
  await s.trySync();
  assert.equal(a.envios.length,1);
  assert.equal(a.envios[0].os.obsTecnicas,'editada');
  assert.equal(s.saveOS(antigo),false);
  assert.equal(s.getQueue().length,0);
  const segunda=await a.abrir();
  assert.equal(segunda.s.saveOS(antigo),false);
  assert.equal(segunda.s.getQueue().length,0);
  segunda.navegador.onLine=true;
  await segunda.s.pull(null,{completo:true});
  segunda.navegador.onLine=false;
  assert.equal(segunda.s.getOS('exemplo').obsTecnicas,'editada');
  segunda.s.saveOS({...segunda.s.getOS('exemplo'),kmSaida:33});
  assert.equal(segunda.s.getQueue()[0].os.obsTecnicas,'editada');
  assert.equal(segunda.s.getQueue()[0].os.kmSaida,33);
});

test('uma ação de cartão que edita a própria referência não desarma a proteção da ordem antiga',async()=>{
  const a=aparelho({listaServidor:[{...nova(),rev:2}]});
  a.ajustar(()=>[{action:'upsert',os:nova(),fila:'legado'}]);
  const {s,navegador}=await a.abrir();
  navegador.onLine=true;
  await s.trySync();
  const antigo=s.getOS('exemplo');
  antigo.kmSaida=33;
  antigo.atualizadoEm='2026-01-01T12:00:03Z';
  assert.equal(s.saveOS(antigo),false);
  assert.equal(s.getOS('exemplo').kmSaida,undefined);
  await s.pull(null,{completo:true});
  assert.equal(s.getOS('exemplo').obsTecnicas,'editada');
  assert.equal(s.avisoEdicaoAnterior('exemplo'),'');
});

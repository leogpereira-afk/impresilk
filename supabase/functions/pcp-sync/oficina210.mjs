// O quadro agrupa as filas históricas. Não troca o ID de uma O.S., equipamento ou permissão.
const plantas=[
 ['comercial','Comercial',['comercial','triagem','posvenda','marketing'],'Atendimento e criação','Receber o pedido e conferir os dados comerciais.'],
 ['projetos','Criação e Projetos',['projetos','arte','design','medicao'],'Atendimento e criação','Criação, projeto, arte-final e aprovação do arquivo.'],
 ['pcp','PCP',['pcp','terceiro'],'Planejamento','Planejar itens, recursos e prioridades.'],
 ['suprimentos','Compras e Almoxarifado',['suprimentos','compras','recebimento'],'Planejamento','Verificar estoque, comprar quando necessário e separar para a O.S.'],
 ['impressao','Impressão',['impressao','recorte'],'Produção gráfica','Escolher a impressora e programar os recortes digitais.'],
 ['router','Corte',['router','usinagem'],'Produção gráfica','Cortar chapas, usinar e cortar a laser.'],
 ['uv','Brindes',['uv','brindes'],'Produção gráfica','Personalizar em DTF UV ou gravar em fibra.'],
 ['serralheria','Serralheria',['serralheria','metalurgia'],'Fabricação','Preparar os perfis e fabricar estruturas.'],
 ['corpo','Soldagem de Letras',['corpo','soldagem'],'Fabricação','Dobrar e soldar as peças do corpo das letras.'],
 ['pintura','Pintura',['pintura'],'Fabricação','Preparar, aplicar a tinta especificada e conferir secagem.'],
 ['acrilicos','Acrílicos',['acrilicos'],'Fabricação','Preparar, dobrar, colar e polir as peças.'],
 ['montagem-letras','Montagem de Letras',['montagem-letras','montagem_letras'],'Fabricação','Unir as peças e conferir o conjunto.'],
 ['acabamento','Acabamento',['acabamento'],'Montagem e acabamento','Laminar, refilar, soldar lona ou aplicar ilhós.'],
 ['letras','Montagem Interna',['letras','eletrica','acm'],'Montagem e acabamento','Integrar os componentes, a elétrica e os testes previstos.'],
 ['portas','Montagem de portas e outros',['portas'],'Montagem e acabamento','Montar portas, conferir as ferragens e ajustar outros conjuntos.'],
 ['expedicao','Conferência e Expedição',['expedicao','entrega','qualidade'],'Entrega','Conferir a produção, separar, embalar e encaminhar para saída.'],
 ['instalacao','Instalação',['instalacao','externo','programacao'],'Entrega','Programar equipes, veículos e retornos.'],
 ['conferencia','Conferência de Instalação',['conferencia'],'Entrega','Validar a execução antes de reconhecer o trabalho.']
];
export function area210(t){
 if(t.setorId==='instalacao'&&t.conferencia)return 'conferencia';
 if(t.setorId==='triagem'&&t.saida==='retirada')return 'expedicao';
 if(t.setorId==='letras'&&!t.movimentos?.length){
  if(t.operacao209==='soldagem')return 'corpo';
  if(t.operacao209==='montar-letras')return 'montagem-letras';
 }
 return plantas.find(a=>a[2].includes(t.setorId))?.[0]||t.setorId;
}
export function mapa210(cat,anteriores){
 const itens=cat.setores;
 const orig=id=>anteriores.find(k=>k.id===id);
 const linhas=[];
 const reordenado=itens.some(k=>orig(k.id)&&k.ordem!==orig(k.id).ordem);
 for(const [id,titulo,filas,area,desc] of plantas){
  const ref=itens.find(k=>k.id===id),antes=orig(id);
  if(!ref||!ref.ativo||!ref.mapa&&antes?.mapa)continue;
  const ordem=reordenado?ref.ordem:plantas.findIndex(x=>x[0]===id)+1;
  linhas.push({id,ordem,nome:ref.nome!==antes?.nome?ref.nome:titulo,area:ref.grupo!==antes?.grupo?ref.grupo:area,tipo:'Setor',
   descricao:ref.descricao!==antes?.descricao?ref.descricao:desc,cor:ref.cor,icone:ref.icone,apelido:ref.apelido,
   filas:filas.filter(k=>itens.find(r=>r.id===k)?.ativo)});
 }
 for(const k of itens.filter(x=>x.ativo&&x.mapa&&x.id.startsWith('cfg-'))){
  const {id,nome,grupo,descricao,cor,icone,apelido,ordem}=k;
  linhas.push({id,nome,area:grupo,tipo:k.tipo==='setor'?'Setor':'Fila',descricao,cor,icone,apelido,ordem,filas:[id]});
 }
 return linhas.sort((a,b)=>a.ordem-b.ordem);
}
// Operações distintas permitem duas passagens consecutivas em máquinas de recorte.
export const complementos210=[
 ['cartela','Cartela na Nina Cut','Separar as cartelas na Nina Cut','impressao','recorte'],
 ['meio-corte','Meio-corte','Recortar sem atravessar o suporte','impressao','recorte'],
 ['contorno','Recorte de contorno','Recortar o contorno','impressao','recorte'],
 ['corte-total','Corte total','Separar as peças','impressao','recorte'],
 ['laminacao','Laminação','Laminar o material','acabamento'],
 ['refile','Refile','Refilar as peças','acabamento'],
 ['ilhos','Ilhós','Aplicar ilhós','acabamento'],
 ['solda-lona','Solda de lona','Soldar a lona','acabamento'],
 ['bastao','Bastão','Aplicar bastões','acabamento'],
 ['mascara','Máscara','Aplicar a máscara','acabamento'],
 ['ferragens','Ferragens da porta','Montar ferragens','portas'],
 ['ajuste-portas','Ajuste de portas','Ajustar e testar a porta','portas'],
 ['outros-conjuntos','Outras montagens','Montar o conjunto especificado','portas'],
 ['teste-eletrico','Teste de iluminação','Conferir funcionamento','eletrica'],
 ['dobrar-acrilico','Dobra de acrílico','Dobrar peças de acrílico','acrilicos'],
 ['polir-acrilico','Polimento','Polir o acrílico','acrilicos'],
 ['criar','Criação','Preparar criação','projetos'],
 ['arte-final','Arte-final','Preparar arquivo final','projetos'],
 ['atendimento','Comercial','Conferir dados do pedido','comercial'],
 ['planejar','PCP','Conferir plano de produção','pcp'],
 ['embalagem','Embalagem','Embalar o produto','expedicao']
].map(([id,nome,operacao,setorId,uso=''])=>({id,nome,operacao,setorId,uso,...(['atendimento','planejar','criar','arte-final'].includes(id)?{preparacao:true}:{})}));
export function grupoMaquina210(m){
 const n=String(m.nomeOrigem||m.nome||'').trim().toLowerCase().replace(/\s+/g,' ');
 const ind=m.uso==='recorte'?['ninacut','novacut akcn-59 ccd-cs'].indexOf(n):-1;
 return ind===0?'nina':ind===1?'plotter':'';
}
export function compativel210(passo,m){
 if(m.uso!=='recorte')return true;
 const grupo=grupoMaquina210(m);
 return passo!=='cartela'||grupo==='nina';
}

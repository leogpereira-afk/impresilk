// Leitura por item. Não analisar o nome do cliente ou notas da ordem como instruções.
// Os passos do catálogo e a edição do PCP são a fonte do roteiro.
import {area210} from './oficina210.mjs';
const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const cortes=['recorte','contorno','meio-corte','corte-total','cartela'];
const tem=(passos,ids)=>ids.some(k=>passos.includes(k));
const manual=(motivo)=>({base:'Definição pelo PCP',passos:[],saida:'',paralelo:'',setores:[],decisoes:[motivo],opcoes:[],regras:[],controles:[]});
const controlesInstalacao=['Conferir data, horário, acesso e confirmação do cliente.','Validar equipe, veículo, carga, ferramentas e liberação da saída.','Na volta, conferir fotos, aceite ou ressalva e necessidade de retorno.'];
export const avulsas213=['kit-campo','apoio-os','separar-item'];
// A ficha simples não contém uma saída. Um processo já inclui o destino.
export function erroAvulsa213(passos,saida){
 if(passos.includes('kit-campo')&&(passos.length!==1||saida!==undefined&&saida!=='instalacao'))
  return 'O kit de instalação avulsa exige uma única operação e saída para instalação.';
 if(passos.includes('apoio-os')&&(passos.length!==1||saida!==undefined&&saida!=='pronto'))
  return 'O apoio da O.S. exige uma única operação com saída pronta no setor.';
 return '';
}
function nomes213(passos,saida,vista,etapas){
 const nomes=[],cat=vista.catalogoCaminhos||{};
 function incluir(id){
  const nome=vista.oficina210?.find(s=>s.id===id)?.nome||vista.ordem209?.find(s=>s.id===id)?.nome||id;
  if(nome&&nome!==nomes.at(-1))nomes.push(nome);
 }
 for(const [i,k] of passos.entries()){
  const op=cat.operacoes?.find(a=>a.id===k);
  if(!op)continue;
  const etapa=etapas?.[i];
  const setor=area210({...op,setorId:etapa?.setor||op.setorId,operacao209:k,conferencia:etapa?.conferencia});
  if(vista.oficina210?.some(r=>r.id===setor)||vista.ordem209?.some(r=>r.id===setor))incluir(setor);
  else incluir(op.nome);
 }
 if(passos.length)incluir('Conferência');
 const destino=cat.saidas?.find(d=>d.id===saida);
 if(destino)incluir(destino.nome);
 if(saida==='instalacao')incluir(vista.oficina210?.some(r=>r.id==='conferencia')?'conferencia':'Conferência de Instalação');
 return nomes;
}
export function guiaProduto213(item,f,vista={},editada=false){
 if(!f?.ativo||f.fonte!=='ativo')return manual(item.vinculo209?.motivo||'Confirmar o produto e o modelo antes de escolher os setores.');
 const x=item.contexto||{},g=normal(f.grupo),m=normal(f.modelo),instrucoes=(f.roteiro||[]).map(normal);
 const padrao=Array.isArray(f.passos)?f.passos.slice():[];
 const proc=f.processoId&&vista.modelos209?.find(p=>p.id===f.processoId&&p.ativo!==false);
 const guia={base:proc?'Processo configurado':editada?'Ficha editada pelo PCP':'Ficha do produto',
  passos:padrao,saida:'',paralelo:'',setores:[],decisoes:[],opcoes:[],regras:[],controles:[]};
 const {decisoes,opcoes,regras,controles}=guia;
 const cat=vista.catalogoCaminhos||{};
 const opcao=(nome,passos,paralelo='')=>{
  if(passos.length&&passos.length<=16&&passos.every((k,i)=>k!==passos[i-1]&&cat.operacoes?.some(a=>a.id===k))&&
    !opcoes.some(o=>o.passos.join()===passos.join()&&o.paralelo===paralelo))opcoes.push({nome,passos,paralelo});
 };
 const frente=id=>{const p=cat.paralelos?.find(p=>p.id===id);if(p)opcao(p.nome,p.passos.slice(),p.id)};
 const exigir=(algum,motivo)=>regras.push({algum,motivo});
 const faltaDestino=(saida,motivo)=>regras.push({saida,motivo});
 const direta=!editada&&!f.processoId;
 const avulsa=g==='instalacao'&&!padrao.length;
 const apoio=g==='apoio a ordem de servico'&&!padrao.length;
 const complemento=/^(complementos de (placa|porta)|iluminacao)$/.test(g)&&!padrao.length;
 const vinil=instrucoes.some(t=>t.includes('impressao ou recorte'));
 const adesivo=/adesivo|vinil/.test(g), lona=/^lona(s| |$)/.test(g);
 const semImpressao=/^(s\/|sem )\s*impressao/.test(m);
 const luz=padrao.includes('eletrica')&&!/sem (luz|iluminacao)/.test(m);
 const veicular=adesivo&&/automotiv|veicular|envelopamento/.test(m);
 if(f.processoId){
  if(!proc)return manual('Rever o processo vinculado em Configurações antes de planejar.');
  guia.passos=proc.etapas.map(e=>e.operacao);
  guia.processoId=proc.id;guia.saida=proc.saida;
  decisoes.push('Usar o processo configurado ou montar uma sequência manual.');
 }else if(direta&&avulsa){
  guia.passos=['kit-campo'];guia.saida='instalacao';guia.base='Instalação avulsa';
 }else if(direta&&apoio){
  guia.passos=['apoio-os'];guia.saida='pronto';guia.base='Apoio da O.S.';
  controles.push('Conferir o vínculo do apoio com o serviço principal. Não gerar produção ou entrega.');
 }else if(direta&&complemento){
  guia.passos=['separar-item'];guia.base='Material ou complemento';
  controles.push('Conferir reserva, quantidade e a peça que recebe o componente.');
  decisoes.push('Confirmar se há só separação ou se o material faz parte de outra montagem.');
 }else if(!padrao.length){
  if(g==='visita, manutencao e retirada')return manual('Definir o trabalho em campo e os recursos da visita. Confirmar se haverá fabricação ou retorno.');
  if(g==='criacao e arquivos')return manual('Verificar o arquivo e a revisão com Criação e Projetos. Definir se haverá fabricação.');
  if(m==='gravacao laser')return manual('Conferir o material e a amostra antes de escolher a máquina de gravação.');
  if(m==='alvenaria')return manual('Confirmar a vistoria e o escopo de campo antes de planejar a execução.');
  if(m==='projeto especial')return manual('Aprovar o projeto e confirmar material, corte e montagem com o PCP.');
  return manual('A ficha não define uma sequência de produção. Escolher os setores com o PCP.');
 }
 if(guia.passos.includes('kit-campo')){
  guia.saida||='instalacao';
  exigir(['kit-campo'],'Preparar o kit da instalação avulsa.');
  faltaDestino('instalacao','Selecionar Instalação para a equipe externa.');
 }else if(guia.passos.includes('apoio-os')){
  guia.saida||='pronto';
  exigir(['apoio-os'],'Usar a conferência administrativa do PCP.');
  faltaDestino('pronto','Finalizar o apoio no próprio setor.');
 }
 if(!guia.saida){
  if(x.tipo==='interno')guia.saida='retirada';
  if(x.tipo==='externo'&&(veicular||instrucoes.some(t=>['instalacao','aplicacao no veiculo','instalacao no local'].includes(t))))guia.saida='instalacao';
 }
 if(direta&&lona&&padrao.includes('impressao')){
  if(!/(?:sem |s\/\s*)ilhos\b/.test(m)&&(/\bilhos\b/.test(m)||instrucoes.includes('aplicacao de ilhos'))){
   if(!padrao.includes('ilhos'))padrao.push('ilhos');
   exigir(['ilhos'],'Incluir a aplicação de ilhós da ficha.');
  }
  if(instrucoes.includes('aplicar bastoes')&&!padrao.includes('bastao'))padrao.push('bastao');
  if(!regras.length)opcao('Pronta na impressão',['impressao']);
  opcao('Com acabamento',padrao.slice());
  if(!regras.length)opcao('Direto à serralheria',['impressao','serralheria']);
  opcao('Com estrutura',[...padrao,'serralheria']);
  if(!regras.length){frente('lona-armada');frente('lona-perfis')}
  controles.push('Confirmar bordas, fixação e necessidade de estrutura antes da saída.');
 }
 if(direta&&adesivo&&!semImpressao&&padrao.includes('impressao')){
  if(instrucoes.includes('meio-corte')&&padrao.includes('recorte'))padrao[padrao.indexOf('recorte')]='meio-corte';
  if(instrucoes.includes('contagem por cartela'))controles.push('Conferir a quantidade por cartela. Escolher Plotter + Nina Cut se também houver separação em cartelas.');
  if(/\bcartelas?\b/.test(m)&&!/(?:sem |s\/\s*)cartelas?\b/.test(m)&&!padrao.includes('cartela')){
   if(!tem(padrao,cortes))padrao.push('meio-corte');
   padrao.push('cartela');
   exigir(['cartela'],'Incluir a separação das cartelas na Nina Cut.');
  }
  opcao('Sequência da ficha',padrao.slice());
  opcao('Recorte na plotter',['impressao','recorte','acabamento']);
  opcao('Cartela na Nina Cut',['impressao','cartela']);
  opcao('Plotter + Nina Cut',['impressao','meio-corte','cartela']);
  opcao('Laminação e contorno',['impressao','laminacao','contorno']);
  if(veicular)controles.push('Conferir o gabarito do veículo, os painéis e o sentido de aplicação.');
 }
 if(vinil&&(!proc||tem(guia.passos,avulsas213))){
  exigir(['impressao',...cortes],'Definir impressão ou recorte do vinil.');
  if(direta&&!tem(padrao,['impressao',...cortes])){
   const pos=padrao.at(-1)==='acabamento'?padrao.length-1:padrao.length;
   opcao('Imprimir o vinil',[...padrao.slice(0,pos),'impressao',...padrao.slice(pos)]);
   opcao('Recortar o vinil',[...padrao.slice(0,pos),'recorte',...padrao.slice(pos)]);
  }
  controles.push('Conferir a base e o vinil antes da aplicação.');
 }
 if(direta&&luz){
  const antes=padrao.indexOf('eletrica'),ultimo=padrao.lastIndexOf('eletrica');
  if(ultimo>antes)padrao[ultimo]='teste-eletrico';
  else if(!padrao.includes('teste-eletrico'))padrao.push('teste-eletrico');
  exigir(['eletrica'],'Incluir a integração elétrica da peça.');
  exigir(['teste-eletrico'],'Incluir o teste final de iluminação.');
  controles.push('Separar base e letras. Conferir os testes antes e depois do fechamento.');
 }
 if(direta&&g==='porta de acm'&&padrao.includes('portas')){
  if(!padrao.includes('ferragens')&&instrucoes.some(t=>t.includes('montagem e ferragens')))padrao.push('ferragens');
  if(!padrao.includes('ajuste-portas')&&instrucoes.includes('teste de abertura'))padrao.push('ajuste-portas');
  exigir(['portas'],'Incluir a montagem da porta.');
  controles.push('Conferir vão, sentido de abertura, ferragens e ajuste final.');
 }
 if(g==='brindes personalizados'&&guia.passos.includes('uv'))controles.push('Validar a amostra e o gabarito. Conferir DTF UV ou fibra conforme a peça.');
 if(!apoio&&!avulsa&&!complemento){
  if(instrucoes.some(t=>/arte|arquivo|prancha|vetor|gabarito/.test(t)))controles.push('Verificar medidas, revisão do JPG e aprovação para o setor.');
  if(guia.passos.includes('pintura'))controles.push('Conferir o tipo de tinta, a cor e a secagem.');
  controles.push('Conferir material, quantidade, acabamento e destino do item.');
 }
 if(!proc&&guia.passos.length&&opcoes.length&&!opcoes.some(o=>o.passos.join()===guia.passos.join()))opcao('Sequência da ficha',guia.passos.slice());
 if(!proc&&cat.operacoes&&guia.passos.some(k=>!cat.operacoes?.some(p=>p.id===k)))return manual('Uma operação está indisponível. Conferir a ficha em Configurações.');
 guia.setores=nomes213(guia.passos,guia.saida,vista,proc?.etapas);
 guia.controlesInstalacao=controlesInstalacao.slice();
 return guia;
}
export function verificarGuia213(guia,passos,saida){
 const erros=[];
 for(const r of guia.regras){
  if(r.algum&&!tem(passos,r.algum)||r.saida&&saida!==r.saida)erros.push(r.motivo);
 }
 if(passos.includes('teste-eletrico')&&passos.includes('eletrica')&&passos.lastIndexOf('teste-eletrico')<passos.lastIndexOf('eletrica'))erros.push('Programar o teste final depois da integração elétrica.');
 if(passos.includes('cartela')&&passos.some((k,i)=>i>passos.indexOf('cartela')&&['meio-corte','recorte','impressao'].includes(k)))erros.push('Separar as cartelas após imprimir e recortar.');
 return erros;
}

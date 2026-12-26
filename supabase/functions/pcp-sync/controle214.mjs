// Acompanhamento interno por plano de instalação. As marcações são declarações
// do PCP. Não substituem fotos, aceite, visita oficial ou a apuração da equipe.
const pre=['cliente','local','produto','equipe','kit','seguranca'];
const pos=['projeto','acabamento','funcionamento','limpeza','fotos','aceite'];
const lista=x=>Array.isArray(x)?x:[];
const chave=x=>typeof x==='string'&&x.trim().length>0;
function exigir(ok,mensagem,status=400){
 if(!ok)throw Object.assign(Error(mensagem),{status});
}
function unico(xs,id,campo='id'){
 const achados=lista(xs).filter(x=>x[campo]===id);
 exigir(chave(id)&&achados.length===1,'Atualize a O.S. e confira o vínculo da programação.',409);
 return achados[0];
}
function conferir(marcados,opcoes){
 exigir(Array.isArray(marcados)&&marcados.length<=opcoes.length&&
  new Set(marcados).size===marcados.length&&marcados.every(x=>opcoes.includes(x)),
  'Confira os itens selecionados. Use apenas as opções desta etapa, sem repetições.');
 return opcoes.filter(x=>marcados.includes(x));
}
function nota(valor=''){
 exigir(typeof valor==='string'&&valor.length<=240&&!/[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(valor),
  'Use uma observação de até 240 caracteres em texto simples.');
 return valor.trim().replace(/\s+/g,' ');
}
function ordem(marca,ate){
 exigir(chave(marca?.por)&&Number.isSafeInteger(marca.em)&&marca.em>=0&&marca.em<=ate,
  'Confira a sequência dos horários e atualize a programação.',409);
}
function validarPlano(s,c,resumo){
 const o=unico(s.os,c.osId),item=unico(o.itens,c.itemId),v=unico(s.saidas208,c.id);
 exigir((!o.empresa||o.empresa===s.empresa)&&!o.cancelada&&!o.encerrada&&!o.finalizadaEm&&!o.bloqueada,
  'A O.S. está encerrada ou com a origem em revisão.',409);
 exigir(v.osId===o.id&&v.itemId===item.id&&v.simulacao===true&&v.destino==='instalacao'&&!v.cancelada,
  'Escolha uma programação de instalação ativa deste item.',409);
 const linha=unico(lista(resumo?.linhas).filter(x=>x.osId===o.id),item.id,'itemId');
 exigir(linha.destino===v.destino&&linha.qtd===item.qtd&&v.total===item.qtd&&v.nome===item.nome&&linha.nome===item.nome&&
  Number.isSafeInteger(v.qtd)&&Number.isSafeInteger(v.total)&&v.qtd>0&&v.qtd<=v.total,
  'A quantidade, o item ou o destino mudou. Confira o plano de instalação.',409);
 if(v.assistencia){
  const origem=unico(s.saidas208,v.assistencia);
  exigir(origem.osId===o.id&&origem.itemId===item.id&&origem.destino===v.destino&&!origem.assistencia&&!origem.cancelada&&
   origem.retorno&&Number.isSafeInteger(origem.aceite?.qtd)&&origem.aceite.qtd>=v.qtd,
   'Revise o vínculo do retorno com o atendimento de origem.',409);
 }
 return {linha,v};
}

export function controle214(s,c,ctx,resumo,rever){
 exigir(s?.piloto===true&&ctx?.pcp===true&&!ctx.posto&&chave(ctx.id)&&Number.isSafeInteger(ctx.agora)&&ctx.agora>=0,
  'Somente o PCP pode registrar o acompanhamento de instalação.',403);
 const {linha,v}=validarPlano(s,c,resumo);
 const controles=s.controles214??[];
 exigir(Array.isArray(controles),'Atualize o acompanhamento.',409);
 const existentes=controles.filter(x=>x.id===v.id);
 const atual=existentes[0];
 exigir(existentes.length<=1&&(!atual||atual.osId===v.osId&&atual.itemId===v.itemId),
  'O acompanhamento não corresponde à programação. Atualize a tela.',409);
 const registro=atual?{...atual}:{id:v.id,osId:v.osId,itemId:v.itemId};
 const marca={em:ctx.agora,por:ctx.id};
 switch(c.tipo){
  case 'controle214.salvar':
   exigir(!registro.inicio&&!registro.fim&&!registro.depois,'A conferência inicial já foi encerrada.',409);
   if(registro.antes)ordem(registro.antes,ctx.agora);
   registro.pre=conferir(c.pre,pre);
   registro.notaPre=nota(c.notaPre??c.nota);
   registro.antes=marca;
   break;
  case 'controle214.iniciar': {
   exigir(registro.antes&&!registro.inicio&&!registro.fim&&!registro.depois,'Salve a conferência inicial e confira se a visita já começou.',409);
   ordem(registro.antes,ctx.agora);
   exigir(conferir(registro.pre,pre).length===pre.length,'Complete a conferência inicial.');
   exigir(linha.pronta===true&&linha.materiaisPendentes===0,'Confira a produção e a separação dos materiais.',409);
   exigir(linha.excesso===false,'Revise o saldo da instalação antes de iniciar.',409);
   for(const t of lista(s.tarefas)){
    if(t.osId!==v.osId||t.itemId!==v.itemId||t.estado==='cancelada')continue;
    for(const id of t.materiais||[t.materialId].filter(Boolean)){
     const m=unico(s.materiais,id);
     exigir(m.tarefaId===t.id&&m.reservado>=m.demanda,'Revise a reserva dos materiais deste item.',409);
    }
   }
   if(!v.assistencia&&!v.partida&&linha.kitLivre!=null)
    exigir(linha.kitLivre>=v.qtd,'Revise a separação das posições do kit.',409);
   if(rever){
    const avisos=rever(v);
    exigir(Array.isArray(avisos)&&avisos.length===0,avisos?.[0]||'Revise a escala e os recursos da visita.',409);
   }
   registro.inicio=marca;
   break;
  }
  case 'controle214.terminar':
   exigir(registro.inicio&&!registro.fim&&!registro.depois,'Confira o início da visita e se o término já foi registrado.',409);
   ordem(registro.inicio,ctx.agora);
   registro.fim=marca;
   break;
  case 'controle214.avaliar':
   exigir(registro.inicio&&registro.fim,'Registre o início e o término antes de avaliar.',409);
   ordem(registro.inicio,registro.fim.em);
   ordem(registro.fim,ctx.agora);
   if(registro.depois){
    ordem(registro.depois,ctx.agora);
    exigir(!registro.retorno&&registro.pos?.length<pos.length,'Esta visita já foi avaliada. Use outro plano para o retorno.',409);
   }
   registro.pos=conferir(c.pos,pos);
   exigir(Number.isInteger(c.qualidade)&&c.qualidade>=1&&c.qualidade<=5,'Escolha uma nota de 1 a 5.');
   exigir(typeof c.retorno==='boolean','Informe se há necessidade de retorno.');
   registro.notaPos=nota(c.notaPos??c.nota);
   exigir(!c.retorno||registro.notaPos,'Informe o motivo do retorno.');
   registro.qualidade=c.qualidade;
   registro.retorno=c.retorno;
   registro.depois=marca;
   break;
  default: exigir(false,'Ação de acompanhamento desconhecida.');
 }
 s.controles214=atual?controles.map(x=>x===atual?registro:x):[...controles,registro];
 return {alvo:v.id,osId:v.osId};
}

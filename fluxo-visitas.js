/* Programação e registros de instalação. Sem gravação em O.S. nem envio automático. */
(function(root){
  'use strict';
  const lista=a=>Array.isArray(a)?a:[];
  const buscar=(a,id)=>lista(a).find(x=>x.id===id);
  const limpo=x=>String(x??'').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+/g,' ').trim().slice(0,240);
  const h=x=>limpo(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dia=x=>x.split('-').reverse().join('/');
  const quando=ms=>Number.isFinite(ms)?new Date(ms).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})+' BRT':'Pendente';
  const dataHoje=ms=>new Date(ms-10800000).toISOString().slice(0,10);
  const permitido=u=>!!((u?.ctx?.pcp||u?.ctx?.gestao)&&!u.ctx.posto);
  const ativo=p=>p.ativo===true&&p.habilitado===true&&!p.desligado&&!p.idBloqueado&&!p.idRepetido;
  const textoTarefa=t=>[limpo(t.nome),limpo(t.lote),t.qtd+' un.'].filter(Boolean).join(' · ');
  const botoes=(op,nome,prim=false,k='')=>'<button type="button" class="fx-btn'+(prim?' fx-primary':'')+'" data-op="'+h(op)+'" data-k="'+h(k)+'">'+h(nome)+'</button>';
  const opcao=(id,nome,atual)=>'<option value="'+h(id)+'"'+(atual===id?' selected':'')+'>'+h(nome)+'</option>';
  const campo=(k,a,b='',tipo='text',extra='')=>'<label class="fx-field">'+h(a)+'<input name="'+h(k)+'" type="'+tipo+'" value="'+h(b)+'" maxlength="180" '+extra+'></label>';
  const seletor=(k,a,opcoes)=>'<label class="fx-field">'+h(a)+'<select name="'+h(k)+'" required>'+opcoes+'</select></label>';
  const check=(k,a,v='1',marcou=false)=>'<label class="fv-check"><input type="checkbox" name="'+h(k)+'" value="'+h(v)+'" '+(marcou?'checked':'')+'><span>'+h(a)+'</span></label>';
  const css='<style>.fx-visita{display:grid;gap:14px;min-width:0;overflow-wrap:anywhere}.fx-visita .fv-wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:12px}.fx-visita .fv-check{display:flex;align-items:center;gap:10px;padding:8px 4px;cursor:pointer;line-height:1.4}.fx-visita .fv-check input{width:18px;height:18px;min-width:18px;min-height:18px;margin:0;accent-color:#4445c7}.fx-visita .fx-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.fx-visita .fx-panel{min-width:0;display:grid;gap:10px}.fx-visita :is(h3,h4,p){margin:0}.fx-visita .fx-field{display:grid;min-width:0;gap:5px}.fx-visita :is(select,input:not([type=checkbox])){max-width:100%;width:100%;min-width:0;box-sizing:border-box}.fx-visita .fv-text{white-space:pre-wrap;background:#edf6f6;color:#153944;border-left:4px solid #00816e;border-radius:6px;padding:15px;line-height:1.55}.fx-visita .fv-warning{background:#fff4dd;color:#693c0b;padding:12px;border-radius:9px}.fx-visita .fv-list{display:grid;gap:5px;padding:0;margin:0;list-style:none}.fx-visita .fv-list li{padding:8px 0;border-bottom:1px solid #9ba9ba55}.fx-visita .fv-tabs button[aria-current=true]{box-shadow:0 0 0 2px #4645cc}.fx-visita summary{cursor:pointer;font-weight:600;padding:6px 0}.fx-visita .fv-pdf{width:100%;height:450px;border:1px solid #bac8ce;border-radius:8px}.fx-visita button{white-space:normal}.fx-visita .fv-inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}</style>';
  function permitidas(s,v,ts){
    const out=[];
    for(const p of lista(s.pranchas)){
      if(p.osId!==v.osId||p.grupo!=='Instalação'||out.some(a=>a.p.id===p.id))continue;
      const t=ts.find(t=>t.itemId===p.itemId&&lista(p.tarefas).includes(t.id)&&lista(p.aprovadas).includes(t.id)&&p.selos?.[t.id]?.referencia);
      if(t)out.push({p,t,ref:p.selos[t.id].referencia});
    }
    return out;
  }
  function dados(s,osId,id,agora){
    const v=buscar(s.visitas,id), os=buscar(s.os,osId);
    if(!v||!os||v.osId!==osId||v.cancelada)throw new Error('A programação não está mais disponível.');
    const ts=v.tarefas.map(tid=>buscar(s.tarefas,tid));
    if(ts.some(t=>!t||t.osId!==osId||t.grupo!=='Instalação'||t.visitaId!==id||t.equipeId!==v.equipeId||t.estado==='cancelada'))throw new Error('Atribuição alterada. Atualize a programação.');
    const escala=v.saida?.escala;
    const equipe=limpo(escala?.equipe||buscar(s.equipes,v.equipeId)?.nome||'Equipe a confirmar');
    const veiculo=limpo(escala?.veiculo||(v.interna?'Instalação interna':buscar(s.veiculos,v.veiculoId)?.nome)||'Veículo a confirmar');
    const pessoas=escala?.pessoas||v.pessoas.map(pid=>buscar(s.pessoas,pid));
    const nomes=pessoas.map(p=>limpo(p?.nome||'A confirmar')+(p?.id===v.motoristaId?' (condutor)':''));
    const autorizadas=permitidas(s,v,ts);
    const pendencias=[];
    if(!os.liberada||os.bloqueada)pendencias.push('Aguardar a liberação da O.S. pelo PCP');
    for(const t of ts){
      const refs=lista(s.pranchas).filter(p=>p.osId===osId&&p.itemId===t.itemId&&p.grupo==='Instalação'&&lista(p.tarefas).includes(t.id));
      if(!refs.length||refs.some(p=>!lista(p.aprovadas).includes(t.id)||!p.selos?.[t.id]?.referencia))pendencias.push('Prancha pendente • '+limpo(t.nome));
      const mat=buscar(s.materiais,t.materialId);
      if(t.materialId&&(!mat||mat.reservado<mat.demanda))pendencias.push('Material pendente • '+limpo(t.nome));
      if(t.bloqueio||t.pendente||['espera','retrabalho'].includes(t.estado)||lista(t.dependencias).some(tid=>buscar(s.tarefas,tid)?.estado!=='concluida'))pendencias.push('Etapa pendente • '+limpo(t.nome));
    }
    if(!escala){
      if(!v.acesso||!v.volumes||!v.ferramentas)pendencias.push('Completar acesso, volumes e ferramentas');
      if(pessoas.some(p=>!p||!ativo(p)))pendencias.push('Rever a escala');
      if(!v.interna&&!buscar(s.veiculos,v.veiculoId)?.disponivel)pendencias.push('Rever o veículo');
    }
    const atual=lista(s.visitas).filter(a=>a.equipeId===v.equipeId&&a.data===v.data&&!a.cancelada).sort(ordem);
    const seq=(atual.findIndex(a=>a.id===v.id)+1)+' de '+atual.length;
    const situacao=v.retorno?'Retorno registrado':pendencias.length?'Aguardando liberação':v.liberada&&v.saida?'Liberado':'Previsto';
    const proximo=v.retorno?'Conferir o relatório da visita.':pendencias.length?'Aguardar a liberação do PCP.':v.saida?'Conferir as condições no local.':'Aguardar a confirmação de saída.';
    const assunto=(root.OficinaExemplo?'SIMULAÇÃO • ':'')+'O.S. '+limpo(os.numero)+' • '+limpo(v.nome)+' • '+equipe;
    const horario=dia(v.data)+' • '+v.inicio+' a '+v.fim+' BRT';
    const detalhe=ts.map(textoTarefa);
    const msg=['*'+assunto+'*',horario+' • '+veiculo,'Local · '+limpo(v.local),...detalhe.map(t=>'• '+t),
      'Volumes · '+(limpo(v.volumes)||'A confirmar'),situacao,...pendencias,proximo].join('\n');
    const resumo=[
      ['Programação '+seq,horario,'Revisão '+v.revisao+'   |   '+situacao,'Local • '+limpo(v.local),'Acesso • '+(limpo(v.acesso)||'A confirmar')],
      ['Equipe e transporte',equipe+'   |   '+veiculo,nomes.join(', '),'Deslocamento previsto • '+(v.deslocamento||0)+' min'],
      ['Serviços desta frente',...detalhe],['Saída','Volumes • '+(limpo(v.volumes)||'A confirmar'),'Ferramentas • '+(limpo(v.ferramentas)||'A confirmar')],
      ['Pranchas de instalação aprovadas',...(autorizadas.length?autorizadas.map(({p,ref})=>limpo(p.nome)+' • Rev. '+p.revisao+' • '+limpo(ref)):['Nenhuma disponível'])],
      ['Próximo passo',...pendencias,proximo,'Esta programação não substitui a autorização de saída.']
    ];
    const conferidos=lista(v.conferencia?.itens);
    const relato=[
      ['Visita • '+dia(v.data),equipe+'   |   '+veiculo,nomes.join(', '),limpo(v.local),'Saída • '+quando(v.saida?.em),'Retorno e devolução • '+quando(v.retorno?.em)],
      ['Serviços realizados e saldo',...ts.map(t=>{
        const qtd=buscar(conferidos,t.id)?.qtd||0;
        return textoTarefa(t)+'   |   '+(t.estado==='concluida'?'Execução registrada':'Execução pendente')+'   |   '+qtd+' conferidas   |   Saldo '+(t.qtd-qtd);
      }),...lista(v.impedidas).map(i=>textoTarefa(i)+' • Saldo da visita • '+limpo(i.motivo))],
      ['Evidências do espelho',...['antes','durante','depois','relato','aceite'].map(k=>k+' • '+(v.provas?.[k]?'Vinculado':'Pendente'))],
      ['Conferência e aceite','Conferência • '+quando(v.conferencia?.em),'Aceite • '+quando(v.aceite?.em)],
      ['Próximo passo',...(!v.retorno?['Registrar o retorno e conferir as devoluções.']:[]),...(ts.length&&!v.aceite?[v.conferencia?'Confirmar o aceite do cliente.':'Conferir a execução e as evidências.']:[]),
        ...(v.impedidas?.length?['Verificar a nova programação do saldo impedido.']:v.retorno&&v.aceite?['Verificar o saldo da O.S. no PCP.']:[])]
    ];
    const assinatura=JSON.stringify([s.empresa,v,os.id,os.numero,resumo,relato,ts.map(t=>[t.id,t.estado,t.lote,t.qtd,t.revisao]),autorizadas.map(({p,t,ref})=>[p.id,p.versao,p.revisao,t.id,ref])]);
    return {v,ts,equipe,nomes,veiculo,horario,assunto,msg,resumo,relato,situacao,pendencias,autorizadas,assinatura,agora};
  }
  function ordem(a,b){return (a.data+a.inicio+a.id).localeCompare(b.data+b.inicio+b.id);}

  // PDF de texto pesquisável. Fontes básicas WinAnsi, fluxo ASCII e quebras de página.
  function pdf(titulo,assunto,grupos,emissao){
    const o=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
    const paginas=[];
    const hex=s=>Array.from(String(s).normalize('NFC'),c=>{
      const n=c.charCodeAt(0);
      return (n>=32&&n<=255?n:c==='•'?149:c==='–'?150:63).toString(16).padStart(2,'0');
    }).join('');
    let y=0,conteudo='';
    const linha=(x,yy,t,f=11,b=false,cor='0.10 0.20 0.30')=>{
      conteudo+='BT /F'+(b?'2':'1')+' '+f+' Tf '+cor+' rg '+x+' '+yy+' Td <'+hex(t)+'> Tj ET\n';
    };
    function nova(){
      conteudo='0.06 0.17 0.27 rg 0 737 595 105 re f\n0.08 0.69 0.56 rg 0 733 595 4 re f\n';
      linha(38,808,'IMPRESILK    /    PCP',10,true,'0.55 0.95 0.84');
      linha(38,778,titulo,21,true,'1 1 1');
      linha(38,753,assunto.slice(0,79),11,false,'1 1 1');
      linha(38,28,'Emissão • '+quando(emissao)+'     |     Referência interna',9);
      linha(505,28,'Pág. '+(paginas.length+1),9,true);
      y=702;
    }
    function fechar(){
      const id=o.length;
      o.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');
      o.push('<< /Length '+conteudo.length+' >>\nstream\n'+conteudo+'endstream');
      paginas.push(id+' 0 R');
    }
    function quebrar(texto){
      // Largura conservadora por grupo de glifos, inclusive palavras longas.
      const partes=[]; let seg='',w=0;
      for(const palavra of String(texto).split(/\s+/)){
        const peso=c=>/[il,. :;!'|]/.test(c)?4:/[MWm@%]/.test(c)?11:/[A-Z]/.test(c)?8.8:7.1;
        const pw=Array.from(palavra).reduce((n,c)=>n+peso(c),0);
        if(seg&&w+4+pw>501){partes.push(seg);seg='';w=0;}
        if(seg){seg+=' ';w+=4;}
        for(const c of palavra){
          if(w+peso(c)>501){partes.push(seg);seg='';w=0;}
          seg+=c;w+=peso(c);
        }
      }
      if(seg)partes.push(seg);
      return partes;
    }
    nova();
    for(const [cab,...corpo] of grupos){
      if(y<108){fechar();nova();}
      linha(38,y,cab,13,true,'0.02 0.41 0.37');y-=22;
      for(const linhaTexto of corpo)for(const seg of quebrar(linhaTexto)){
        if(y<60){fechar();nova();}
        linha(38,y,seg);y-=17;
      }
      y-=12;
    }
    fechar();
    o[2]='<< /Type /Pages /Count '+paginas.length+' /Kids ['+paginas.join(' ')+'] >>';
    let arquivo='%PDF-1.4\n',xref='xref\n0 '+o.length+'\n0000000000 65535 f \n';
    for(let j=1;j<o.length;j++){
      xref+=String(arquivo.length).padStart(10,'0')+' 00000 n \n';
      arquivo+=j+' 0 obj\n'+o[j]+'\nendobj\n';
    }
    return new Blob([arquivo+xref+'trailer\n<< /Size '+o.length+' /Root 1 0 R >>\nstartxref\n'+arquivo.length+'\n%%EOF\n'],{type:'application/pdf'});
  }
  function formulario(s,os,v,agora){
    const eqs=lista(s.equipes).filter(e=>e.ativo!==false);
    const ts=lista(s.tarefas).filter(t=>t.osId===os.id&&t.grupo==='Instalação'&&(!t.visitaId||t.visitaId===v?.id)&&['prevista','fila','espera'].includes(t.estado));
    if(!ts.length)return '<div class="fx-panel"><p>Nenhuma frente disponível. Confira a etapa de Instalação e os serviços já programados.</p>'+botoes('voltar','Voltar à programação')+'</div>';
    return '<form class="fx-panel" data-editor><h3>'+(v?'Reprogramar visita':'Nova visita')+'</h3>'+
      '<p class="fx-muted">Uma frente por equipe. Para mudar os destinos, revogue antes os selos afetados.</p><div class="fv-wrap">'+
      campo('nome','Nome da visita',v?.nome||'Visita '+String(lista(s.visitas).filter(a=>a.osId===os.id&&!a.cancelada).length+1).padStart(2,'0'),'text','required')+
      campo('data','Data de atendimento',v?.data||dataHoje(agora),'date','required')+
      campo('inicio','Início (Brasília)',v?.inicio||'','time','required')+
      campo('fim','Fim com retorno',v?.fim||'','time','required')+
      campo('deslocamento','Trajeto de ida (minutos)',v?.deslocamento??0,'number','min="0" max="1440" required')+
      seletor('equipeId','Equipe',opcao('','Escolha a equipe')+eqs.map(e=>opcao(e.id,e.nome,v?.equipeId)).join(''))+
      '</div><div><strong>Participantes</strong><div class="fv-wrap" data-membros></div></div>'+
      check('interna','Instalação interna sem veículo','1',v?.interna)+
      '<div data-transporte><div class="fv-wrap">'+
      seletor('veiculoId','Veículo',opcao('','Escolha o veículo')+lista(s.veiculos).filter(a=>a.disponivel&&!a.manutencao).map(a=>opcao(a.id,a.nome+' · '+(a.lugares||'?')+' lugares',v?.veiculoId)).join(''))+
      seletor('motoristaId','Condutor','')+'</div></div>'+
      '<div class="fv-wrap">'+campo('local','Local autorizado',v?.local||os.local||os.endereco||'','text','required')+
      campo('acesso','Acesso',v?.acesso||os.acesso)+campo('volumes','Volumes',v?.volumes)+campo('ferramentas','Ferramentas',v?.ferramentas)+'</div>'+
      '<strong>Serviços e posições desta equipe</strong><div class="fv-wrap">'+ts.map(t=>check('tarefas',textoTarefa(t),t.id,v?.tarefas.includes(t.id))).join('')+
      '</div><div class="fx-row"><button class="fx-btn fx-primary" type="submit">Salvar programação</button>'+botoes('voltar','Cancelar edição')+'</div></form>';
  }
  function ligarEditor(form,s,v){
    const f=form.elements;
    function transporte(){
      form.querySelector('[data-transporte]').hidden=f.interna.checked;
      f.veiculoId.disabled=f.motoristaId.disabled=f.interna.checked;
      const atual=f.motoristaId.value||v?.motoristaId;
      f.motoristaId.innerHTML=opcao('','Selecione o condutor')+
        new FormData(form).getAll('pessoas').map(id=>opcao(id,buscar(s.pessoas,id)?.nome,atual)).join('');
    }
    function equipe(){
      const ids=lista(buscar(s.equipes,f.equipeId.value)?.pessoas);
      const ps=lista(s.pessoas).filter(p=>ids.includes(p.id)&&ativo(p));
      form.querySelector('[data-membros]').innerHTML=ps.map(p=>check('pessoas',p.nome,p.id,
        v?.equipeId===f.equipeId.value?v.pessoas.includes(p.id):true)).join('')||'<p>Selecione uma equipe com pessoas habilitadas.</p>';
      transporte();
    }
    form.onchange=e=>{
      if(e.target.name==='equipeId')equipe();
      if(['pessoas','interna'].includes(e.target.name))transporte();
    };
    equipe();
  }
  function operacao(s,d){
    const {v,ts,pendencias}=d;
    const painel=(t,c)=>'<section class="fx-panel"><h3>'+t+'</h3>'+c+'</section>';
    if(!v.saida){
      return painel('Liberação de saída',
        '<p>A programação é uma previsão. Confirme no dia da visita.</p>'+
        '<div class="fv-wrap">'+check('cliente','Cliente, acesso e janela reconfirmados hoje')+check('presenca','Equipe presente, habilitada e escalada')+
        check('carga','Volumes, ferramentas, transporte e cautelas conferidos')+check('seguranca','Local e condições técnicas autorizados')+'</div>'+
        '<div class="fx-row">'+(!pendencias.length?botoes('saida','Confirmar saída',true):'<span class="fx-muted">Há pendências para resolver.</span>')+
        botoes('editar','Reprogramar')+botoes('cancelar','Cancelar visita')+'</div>');
    }
    const evidencia=tipo=>{
      const provas=lista(s.evidencias).filter(e=>e.osId===v.osId&&e.tipo===tipo&&!e.cancelada&&!e.excluida&&(!e.visitaId||e.visitaId===v.id)&&
        !s.visitas.some(o=>o.id!==v.id&&o.provas?.[tipo]===e.id));
      if(v.provas?.[tipo])return '<p class="fx-muted">'+h(tipo)+' · Vinculado</p>';
      return seletor('ev-'+tipo,tipo[0].toUpperCase()+tipo.slice(1),opcao('',provas.length?'Selecionar no espelho':'Sem registro no espelho')+
        provas.map(e=>opcao(e.id,e.nome||tipo)).join(''));
    };
    let out='';
    if(v.impedidas?.length)out+=painel('Frentes impedidas','<p>'+v.impedidas.map(t=>h(textoTarefa(t))+' · '+h(t.motivo)).join('<br>')+'</p>'+
      '<p>'+(v.retorno?'Verifique a reprogramação do saldo.':'Revogue as aprovações das frentes impedidas para transferir o saldo no retorno.')+'</p>');
    const faltam=ts.filter(t=>['fila','espera','prevista'].includes(t.estado));
    if(faltam.length&&!v.retorno&&!v.conferencia)out+=painel('Impedimento no local',
      '<p>Selecione apenas o lote inteiro que não foi executado. A parte concluída permanece nesta visita.</p>'+
      '<div class="fv-wrap">'+seletor('tarefaId','Lote impedido',opcao('','Escolha a frente')+faltam.map(t=>opcao(t.id,textoTarefa(t))).join(''))+
      seletor('motivo','Motivo',opcao('','Escolha o motivo')+['Acesso','Cliente','Clima','Segurança','Material','Equipamento'].map(a=>opcao(a,a)).join(''))+'</div>'+
      '<div>'+botoes('impedimento','Separar para retorno')+'</div>');
    if(!v.retorno||(!v.conferencia&&ts.length)){
      out+=painel('Registros do espelho','<p class="fx-muted">Use as evidências da visita. O relato acompanha a conferência e a devolução.</p>'+
        '<div class="fv-wrap">'+(['relato'].concat(ts.length?['antes','durante','depois']:[])).map(evidencia).join('')+'</div>');
    }
    if(ts.length&&!v.conferencia)out+=painel('Conferência independente',
      check('verificada','Conferi os serviços, posições, quantidades, fotos, acabamento e testes aplicáveis.')+
      '<div>'+botoes('conferir','Confirmar conferência',true)+'</div>');
    if(v.conferencia&&!v.aceite)out+=painel('Aceite do cliente',evidencia('aceite')+'<div>'+botoes('aceite','Vincular aceite da visita',true)+'</div>');
    if(!v.retorno)out+=painel('Retorno da equipe',check('devolucao','Confirmei a volta e as devoluções do veículo, ferramentas e sobras aplicáveis.')+
      '<div>'+botoes('retorno','Registrar retorno')+'</div>');
    return out+painel('Relatório automático da visita',d.relato.map(([t,...r])=>'<div><strong>'+h(t)+'</strong><p class="fx-muted">'+r.map(h).join('<br>')+'</p></div>').join('')+
      '<div>'+botoes('relatorio','Salvar relatório em PDF')+'</div>');
  }
  function previa(d){
    const {v,ts,equipe,horario,veiculo,nomes,pendencias,autorizadas}=d;
    const avisos=[...(v.historico?.length?['Programação anterior superada. Substitua cópias já distribuídas.']:[]),...pendencias];
    return '<section class="fx-panel"><div class="fv-inline"><h3>'+h(v.nome)+' · '+h(equipe)+'</h3><span class="fx-badge">'+h(d.situacao)+'</span></div>'+
      '<p>'+h(horario)+' · '+h(veiculo)+' · Rev. '+h(v.revisao)+'</p><p class="fx-muted">'+h(nomes.join(', '))+'</p>'+
      '<p>'+h(v.local)+' · '+h(v.acesso||'Acesso a confirmar')+'</p>'+
      (avisos.length?'<div class="fv-warning">'+avisos.map(h).join('<br>')+'</div>':'')+
      '<ul class="fv-list">'+ts.map(t=>'<li class="fv-inline"><span>'+h(textoTarefa(t))+'</span>'+botoes('tarefa','Ver serviço',false,t.id)+'</li>').join('')+'</ul></section>'+
      (v.retorno?'':'<section class="fx-panel"><h3>Programação de instalação</h3>'+
      '<p class="fx-muted">Prévia da equipe · '+h(quando(d.agora))+'</p>'+
      '<div class="fv-text">'+d.msg.split('\n').map(h).join('\n')+'</div>'+
      '<details><summary>Conferir o PDF da programação</summary><div data-previa></div></details>'+
      '<div class="fx-row">'+botoes('pdf','Salvar PDF')+botoes('copiar','Copiar texto para WhatsApp')+botoes('preparar','Preparar para WhatsApp',true)+'</div>'+
      '<section data-compartilhar hidden><h4>Compartilhar pranchas de instalação</h4><p>Destino · '+h(equipe)+' · '+h(nomes.join(', '))+'</p>'+
      '<p class="fx-muted">O texto e o PDF desta visita acompanham os JPGs selecionados.</p>'+
      (autorizadas.length?autorizadas.map(({p,ref},i)=>'<div class="fv-inline">'+check('jpg',p.nome+' · Rev. '+p.revisao+' · '+ref,String(i))+
        botoes('jpg','Visualizar',false,String(i))+'</div>').join(''):'<p class="fv-warning">Nenhum JPG aprovado para esta visita.</p>')+
      check('confirmou','Conferi a equipe, a conversa de destino, o texto e os arquivos desta revisão.')+
      '<div class="fx-row">'+botoes('compartilhar','Compartilhar seleção',true)+botoes('fechar','Cancelar')+'</div>'+
      '<div data-alternativa></div><p class="fx-muted">Escolha a conversa e confirme o envio no aparelho. Nenhuma mensagem sai automaticamente.</p></section></section>');
  }
  function salvar(blob,nome){
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=nome; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  const antesDeRenderizar=new WeakMap();
  function render(el,ui,osId,visitaId,editar=false){
    antesDeRenderizar.get(el)?.();
    el.replaceChildren();
    if(!permitido(ui)){el.textContent='Programação reservada à gestão do PCP.';return;}
    const s=ui.s,os=buscar(s.os,osId);
    if(!os){el.textContent='Selecione uma O.S. para consultar as visitas.';return;}
    const agora=ui.ctx.agora??Date.now();
    const visitas=lista(s.visitas).filter(a=>a.osId===osId&&!a.cancelada).sort(ordem);
    const v=editar&&!visitaId?undefined:buscar(visitas,visitaId)||visitas[0];
    const wrap=document.createElement('div');wrap.className='fx-visita';el.append(wrap);
    let d,arquivo,linkPdf,ocupado=false,token=0;
    const aviso=x=>{const node=wrap.querySelector('[role=status]');if(node)node.textContent=x;ui.aviso?.(x);};
    const disponivel=()=>el.contains(wrap)&&permitido(ui);
    const q=sel=>wrap.querySelector(sel);
    const campos=nome=>Array.from(wrap.querySelectorAll('[name="'+nome+'"]:checked')).map(a=>a.value);
    const valor=nome=>q('[name="'+nome+'"]')?.value;
    const marca=nome=>!!q('[name="'+nome+'"]')?.checked;
    const novo=()=>render(el,ui,osId,v?.id);
    const url=()=>linkPdf||(linkPdf=URL.createObjectURL(arquivo));
    antesDeRenderizar.set(el,()=>{if(linkPdf)URL.revokeObjectURL(linkPdf);token++;});
    if(!editar&&v){
      try{
        d=dados(s,osId,v.id,agora);
        if(!v.retorno)arquivo=pdf('Programação de instalação',d.assunto,d.resumo,d.agora);
      }catch(e){wrap.textContent=e.message;return;}
    }
    wrap.innerHTML=css+'<section class="fx-panel"><div class="fv-inline"><h3>Instalação · O.S. '+h(os.numero)+'</h3>'+
      (!editar&&ui.ctx.pcp?botoes('nova','Nova visita',true):'')+'</div>'+
      (!editar&&visitas.length?'<div class="fx-row fv-tabs">'+visitas.map(o=>'<button type="button" class="fx-btn" data-op="abrir" data-k="'+h(o.id)+'" aria-current="'+(o.id===v.id)+'">'+
      h(dia(o.data))+' · '+h(o.inicio)+' · '+h(o.saida?.escala?.equipe||buscar(s.equipes,o.equipeId)?.nome||o.nome)+'</button>').join('')+'</div>':'')+
      '<div role="status" aria-live="polite"></div></section>'+
      (editar?formulario(s,os,v,agora):d?previa(d)+operacao(s,d):'<p class="fx-muted">Nenhuma visita programada. Selecione os serviços de instalação para começar.</p>');
    if(!ui.ctx.pcp)q('[data-op=editar]')?.remove();
    const editor=q('[data-editor]');
    const arquivoNome=tipo=>'PCP-'+tipo+'-'+String(v.id).replace(/[^\w.-]/g,'_')+'-r'+v.revisao+'.pdf';
    async function executar(cmd){
      if(ocupado||!disponivel())return;
      ocupado=true;
      try{
        const antigo=lista(s.visitas).map(a=>a.id);
        await ui.executar(cmd);
        if(disponivel()){
          const id=cmd.id||lista(ui.s.visitas).find(a=>a.osId===osId&&!antigo.includes(a.id))?.id;
          render(el,ui,osId,id);
        }
      }catch(e){aviso(e.message||'Não foi possível registrar a alteração.');}
      finally{ocupado=false;}
    }
    if(editor){
      ligarEditor(editor,s,v);
      editor.onsubmit=e=>{
        e.preventDefault();
        const f=new FormData(editor);
        const visita={...Object.fromEntries(f),osId,pessoas:f.getAll('pessoas'),tarefas:f.getAll('tarefas'),deslocamento:Number(f.get('deslocamento')),interna:f.has('interna')};
        executar({tipo:'visita.programar',osId,visita,...(v?{id:v.id,revisao:v.revisao}:{})});
      };
    }
    const detalhes=q('details');
    if(detalhes)detalhes.ontoggle=()=>{
      if(detalhes.open&&disponivel()&&!q('[data-previa] object')){
        const obj=document.createElement('object');obj.className='fv-pdf';obj.type='application/pdf';obj.data=url();
        obj.textContent='Use Salvar PDF para conferir o arquivo neste aparelho.';
        q('[data-previa]').append(obj);
      }
    };
    async function vigente(){
      if(!disponivel()||typeof ui.atualizar!=='function')throw new Error('Conecte-se para validar a programação.');
      const atual=await ui.atualizar();
      if(!disponivel()||!permitido(atual)||atual.ctx.id!==autorInicial) {
        if(el.contains(wrap))el.replaceChildren();
        throw new Error('A sessão mudou. Reabra a programação.');
      }
      const atualizada=dados(atual.s,osId,v.id,agora);
      if(atualizada.assinatura!==d.assinatura){
        render(el,atual,osId,v.id);
        throw new Error('A programação mudou. Revise a nova prévia e substitua as cópias antigas.');
      }
      return {atual,atualizada};
    }
    const autorInicial=ui.ctx.id;
    function cancelar(){
      token++;
      if(q('[data-alternativa]'))q('[data-alternativa]').replaceChildren();
      if(q('[name=confirmou]'))q('[name=confirmou]').checked=false;
    }
    wrap.addEventListener('change',e=>{if(e.target.name==='jpg')cancelar();if(e.target.name==='confirmou'&&!e.target.checked)cancelar();});
    async function compartilhar(salvarUm){
      const rodada=++token;
      if(!marca('confirmou'))throw new Error('Confira a equipe e os arquivos antes de continuar.');
      const valida=()=>disponivel()&&rodada===token&&marca('confirmou');
      const {atual,atualizada}=await vigente();
      if(!valida())return;
      const arquivos=[new File([arquivo],arquivoNome('programacao'),{type:'application/pdf'})];
      const selecao=campos('jpg');
      for(const indice of selecao){
        const {p,t}=atualizada.autorizadas[Number(indice)];
        const file=await root.PCPPranchas.carimbado(atual,p,t.id);
        if(!valida())return;
        if(!(file instanceof File)||file.type!=='image/jpeg'||!file.size)throw new Error('Não foi possível validar o JPG carimbado.');
        arquivos.push(file);
      }
      if(selecao.length)await vigente();
      if(!valida())return;
      if(salvarUm!==null){
        const f=arquivos[salvarUm];
        if(f)salvar(f,'PCP-instalacao-'+v.revisao+'-'+salvarUm+'.jpg');
        return;
      }
      const pacote={text:d.msg,files:arquivos};
      if(navigator.share&&navigator.canShare?.(pacote)){
        try{
          await navigator.share(pacote);
          cancelar();aviso('Compartilhamento concluído no aparelho. O recebimento não foi confirmado.');
          return;
        }catch(e){
          if(e.name==='AbortError'){cancelar();aviso('Compartilhamento cancelado.');return;}
        }
      }
      if(!valida())return;
      q('[data-alternativa]').innerHTML='<p class="fv-warning">Este aparelho não compartilhou os arquivos. Salve o PDF e os JPGs, copie o texto e escolha a conversa no WhatsApp.</p><div class="fx-row">'+
        botoes('pdf','Salvar PDF')+botoes('copiar','Copiar texto')+selecao.map((n,i)=>botoes('salvarJpg','Salvar '+d.autorizadas[Number(n)].p.nome,false,String(i+1))).join('')+'</div>';
    }
    wrap.onclick=async e=>{
      const b=e.target.closest('button[data-op]');
      if(!b||!wrap.contains(b)||!disponivel()||b.disabled)return;
      const {op,k}=b.dataset;
      b.disabled=true;
      try{
        if(op==='nova')return render(el,ui,osId,null,true);
        if(op==='voltar')return novo();
        if(op==='abrir')return render(el,ui,osId,k);
        if(op==='editar')return render(el,ui,osId,v.id,true);
        if(op==='tarefa')return ui.abrir('tarefa',osId,k);
        if(op==='fechar'){cancelar();q('[data-compartilhar]').hidden=true;return;}
        if(op==='preparar'){
          await vigente();cancelar();q('[data-compartilhar]').hidden=false;
          detalhes.open=true;q('[data-compartilhar]').scrollIntoView?.({block:'nearest'});return;
        }
        if(op==='jpg'){
          const {atual,atualizada}=await vigente();
          const {p,t}=atualizada.autorizadas[Number(k)];
          await root.PCPPranchas.abrir(atual,p,t.id);return;
        }
        if(op==='compartilhar'||op==='salvarJpg'){await compartilhar(op==='salvarJpg'?Number(k):null);return;}
        if(['pdf','relatorio','copiar'].includes(op)){
          await vigente();
          if(op==='copiar'){
            try{await navigator.clipboard.writeText(d.msg);aviso('Texto copiado. Confira a conversa antes de enviar.');}
            catch{
              const range=document.createRange();range.selectNodeContents(q('.fv-text'));
              const sel=root.getSelection();sel.removeAllRanges();sel.addRange(range);aviso('Texto selecionado. Use Copiar no aparelho.');
            }
          }else salvar(op==='pdf'?arquivo:pdf('Relatório da visita',d.assunto,d.relato,d.agora),arquivoNome(op==='pdf'?'programacao':'relatorio'));
          return;
        }
        if(!['cancelar','saida','impedimento','conferir','aceite','retorno'].includes(op))return;
        if(op==='cancelar'&&!root.confirm('Cancelar a visita e devolver os serviços à programação?'))return;
        const cmd={tipo:'visita.'+op,id:v.id,osId,revisao:v.revisao};
        if(op==='saida')for(const c of ['presenca','cliente','carga','seguranca'])cmd[c]=marca(c);
        if(op==='impedimento'){cmd.tarefaId=valor('tarefaId');cmd.motivo=valor('motivo');}
        if(['conferir','aceite','retorno'].includes(op)){
          cmd.provas={...v.provas};
          for(const nome of ['antes','durante','depois','relato','aceite'])if(valor('ev-'+nome))cmd.provas[nome]=valor('ev-'+nome);
          cmd.verificada=marca('verificada');cmd.devolucao=marca('devolucao');
        }
        await executar(cmd);
      }catch(err){aviso(err.message||'Operação indisponível. Atualize a programação.');}
      finally{b.disabled=false;}
    };
  }
  root.PCPVisitas=Object.freeze({render,pdf});
})(window);

// Instalação do aplicativo. O acesso e os envios continuam sob responsabilidade
// do login, do fluxo e do store, inclusive quando a conexão volta.
(function () {
  'use strict';
  const doc = document;
  const sistema = window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const aviso = doc.getElementById('pwa219-rede');
  const modal = doc.getElementById('pwa219-guia');
  const instrucoes = doc.getElementById('pwa219-passos');
  let convite, emUso = false, instalado = false, sumir, semRede;
  const noApp = () => instalado || !!sistema?.matches || !!navigator.standalone;
  function botao() {
    if (noApp()) return '';
    return '<button type="button" class="pwa219-atalho" aria-label="Instalar PCP" title="Instalar PCP" data-pwa219-instalar>' +
      '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M8 4H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3M8 21h8M16 2v11m-4-4 4 4 4-4"/></svg></button>';
  }
  function atualizar() {
    doc.querySelectorAll('[data-pwa219-instalar]').forEach(el => { el.hidden = noApp(); });
    if (noApp() && modal?.open) modal.close();
  }
  function guia(falha) {
    if (!modal || !instrucoes || noApp()) return;
    const android = /Android/i.test(navigator.userAgent);
    const passos = ios ?
      ['Abra esta página no Safari e toque em Compartilhar.', 'Escolha Adicionar à Tela de Início.', 'Se aparecer, ative Abrir como App e toque em Adicionar.'] :
      android ? ['Abra o PCP pelo Chrome.', 'Toque no menu ⋮ e escolha Adicionar à tela inicial ou Instalar app.', 'Confirme a instalação.'] :
        ['Abra esta página no Chrome ou Edge.', 'Use o ícone de instalação na barra de endereço ou procure Instalar no menu do navegador.', 'Se a opção não aparecer, verifique se o PCP já está instalado.'];
    if (falha) passos.unshift('Não foi possível abrir a instalação automática aqui. Tente pelo navegador.');
    instrucoes.replaceChildren(...passos.map(txt => {
      const item = doc.createElement('li');
      item.textContent = txt;
      return item;
    }));
    if (!modal.open) modal.showModal();
  }
  async function instalar() {
    if (noApp() || emUso) return;
    if (!convite) return guia(false);
    // A autorização do navegador é de uso único e exige toque do usuário.
    const pedido = convite;
    convite = null;
    emUso = true;
    try {
      await pedido.prompt();
      await pedido.userChoice;
    } catch { guia(true); }
    finally { emUso = false; }
  }
  function mostrarRede() {
    const caiu = navigator.onLine === false;
    if (semRede === caiu || !aviso) return;
    const voltou = semRede && !caiu;
    semRede = caiu;
    clearTimeout(sumir);
    aviso.hidden = !caiu && !voltou;
    aviso.dataset.rede = caiu ? 'offline' : 'voltou';
    aviso.textContent = caiu ? 'Sem internet. Dados podem estar desatualizados. Aguarde a confirmação dos envios.' :
      voltou ? 'Rede disponível. Confira a sincronização.' : '';
    if (caiu) sumir = setTimeout(() => { aviso.textContent = 'Sem internet'; }, 6000);
    if (voltou) sumir = setTimeout(() => { aviso.hidden = true; }, 4200);
  }
  window.addEventListener('beforeinstallprompt', evento => {
    if (noApp()) return;
    evento.preventDefault();
    convite = evento;
  });
  window.addEventListener('appinstalled', () => {
    instalado = true;
    convite = null;
    atualizar();
  });
  sistema?.addEventListener?.('change', atualizar);
  doc.addEventListener('click', e => {
    if (e.target.closest?.('[data-pwa219-instalar]')) instalar();
  });
  window.addEventListener('offline', mostrarRede);
  window.addEventListener('online', mostrarRede);
  window.addEventListener('pageshow', mostrarRede);
  window.PCPApp219 = Object.freeze({ botao });
  atualizar();
  mostrarRede();
})();

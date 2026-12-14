/* Entrada com Google para os outros sistemas da casa.
 *
 * Copie este arquivo para o repositório do sistema. Ele não conhece React.
 * O Painel já planta o crachá no localStorage da origem
 * https://leogpereira-afk.github.io . Quem abre o Painel primeiro e entra
 * (senha ou Google) chega no outro sistema sem nova senha, se a chave abaixo
 * for a que esse sistema já lê.
 *
 * Este trecho serve para quando a pessoa abre ESSE sistema primeiro: tenta
 * o Google em silêncio e, se o servidor devolver o crachá daquele sistema,
 * grava na chave. A senha continua na tela de lá.
 *
 * Contrato (POST, JSON, sem segredo):
 *   https://heveemylixartyijxewh.supabase.co/functions/v1/acesso-entrar
 *   { action: "configGoogle" } → { clientId }
 *   { action: "entrarGoogle", idToken } → { ok, crachas: { SISTEMA: { token } }, erro, motivo }
 *   motivo "pendente" | "nao_vinculada" | "desativada" | "revogada" → não gravar crachá
 *
 * Sair explícito: localStorage impresilk_google_sem_auto = "1" e, se o script
 * do Google estiver na página, google.accounts.id.disableAutoSelect().
 * Entrar de novo pelo botão apaga a chave.
 *
 * Origem JavaScript já autorizada: https://leogpereira-afk.github.io
 * (e localhost:5173 / 127.0.0.1:5173 para desenvolver).
 *
 * Além do trecho do Painel: cancelar() corta a espera silenciosa (teto da
 * tela) e comCredencial() grava o crachá quando a pessoa toca no botão.
 */
(function (global) {
  var URL_ENTRADA = "https://heveemylixartyijxewh.supabase.co/functions/v1/acesso-entrar";
  var CHAVE_SEM_AUTO = "impresilk_google_sem_auto";
  var SCRIPT = "https://accounts.google.com/gsi/client?hl=pt-BR";
  var parado = false;
  var corte = null;

  function post(corpo) {
    return fetch(URL_ENTRADA, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        return { ok: r.ok, status: r.status, body: b };
      });
    });
  }

  function clientId() {
    return post({ action: "configGoogle" }).then(function (r) {
      var id = r.body && r.body.clientId;
      return typeof id === "string" ? id : "";
    }).catch(function () { return ""; });
  }

  function script() {
    if (global.google && global.google.accounts && global.google.accounts.id) {
      return Promise.resolve(global.google.accounts.id);
    }
    return new Promise(function (resolve, reject) {
      var tag = document.createElement("script");
      tag.src = SCRIPT;
      tag.async = true;
      tag.onload = function () {
        if (global.google && global.google.accounts) resolve(global.google.accounts.id);
        else reject(new Error("sem google"));
      };
      tag.onerror = function () { reject(new Error("script")); };
      document.head.appendChild(tag);
    });
  }

  function semAuto() {
    try { return localStorage.getItem(CHAVE_SEM_AUTO) === "1"; } catch (e) { return false; }
  }

  function tokenDo(corpo, sistema) {
    return corpo && corpo.crachas && corpo.crachas[sistema] && corpo.crachas[sistema].token;
  }

  function guardarToken(chave, token) {
    try { localStorage.removeItem(CHAVE_SEM_AUTO); localStorage.setItem(chave, token); } catch (e) {}
  }

  /** Corta a espera do silêncio. A tela chama isto no teto de 8 segundos. */
  function cancelar() {
    parado = true;
    var c = corte;
    corte = null;
    if (c) c();
    try { global.google.accounts.id.cancel(); } catch (e) {}
  }

  /** credential do Google, ou null se o silêncio não deu. */
  function silencio(id) {
    if (parado) return Promise.resolve(null);
    return script().then(function (gis) {
      if (parado) return null;
      return new Promise(function (resolve) {
        var terminou = false;
        var fim = function (valor) {
          if (terminou) return;
          terminou = true;
          if (corte === pedirCorte) corte = null;
          clearTimeout(timer);
          resolve(valor);
        };
        var pedirCorte = function () { try { gis.cancel(); } catch (e) {} fim(null); };
        corte = pedirCorte;
        var timer = setTimeout(function () { fim(null); }, 8000);
        try {
          gis.initialize({
            client_id: id,
            callback: function (resp) { fim(resp && resp.credential || null); },
            auto_select: true,
            cancel_on_tap_outside: false,
            itp_support: true,
            use_fedcm_for_prompt: true,
          });
          gis.prompt(function (n) {
            var caiu = (n.isNotDisplayed && n.isNotDisplayed()) || (n.isSkippedMoment && n.isSkippedMoment());
            var dispensou = n.isDismissedMoment && n.isDismissedMoment() && n.getDismissedReason && n.getDismissedReason() !== "credential_returned";
            if (caiu || dispensou) { try { gis.cancel(); } catch (e) {} fim(null); }
          });
        } catch (e) { fim(null); }
      });
    }).catch(function () { return null; });
  }

  /**
   * Se não houver crachá e a pessoa não tiver saído de propósito, tenta o Google.
   * Grava só o token do sistema pedido. Devolve { token, motivo, erro }.
   */
  function entrarSistema(sistema, chave) {
    parado = false;
    try { if (localStorage.getItem(chave)) return Promise.resolve({ token: localStorage.getItem(chave) }); }
    catch (e) { /* segue para o Google */ }
    if (semAuto()) return Promise.resolve({ motivo: "sem-auto" });
    return clientId().then(function (id) {
      if (parado) return { motivo: "cancelado" };
      if (!id) return { motivo: "sem-client-id" };
      return silencio(id).then(function (credential) {
        if (!credential) return { motivo: parado ? "cancelado" : "silencio" };
        return post({ action: "entrarGoogle", idToken: credential }).then(function (r) {
          var token = tokenDo(r.body, sistema);
          if (r.ok && token) {
            guardarToken(chave, token);
            return { token: token };
          }
          return { motivo: (r.body && r.body.motivo) || "recusado", erro: r.body && r.body.erro };
        });
      });
    });
  }

  /** O botão oficial. Mesma gravação do silêncio: só o crachá daquele sistema, e só se o servidor aceitar. */
  function comCredencial(sistema, chave, credential) {
    if (!credential) return Promise.resolve({ motivo: "sem-credencial" });
    return post({ action: "entrarGoogle", idToken: credential }).then(function (r) {
      var token = tokenDo(r.body, sistema);
      if (r.ok && token) {
        guardarToken(chave, token);
        return { token: token };
      }
      return { motivo: (r.body && r.body.motivo) || "recusado", erro: r.body && r.body.erro };
    }).catch(function () {
      return { motivo: "rede", erro: "Não consegui falar com o servidor. Entre com usuário e senha." };
    });
  }

  function aoSair() {
    try { localStorage.setItem(CHAVE_SEM_AUTO, "1"); } catch (e) {}
    try { global.google.accounts.id.disableAutoSelect(); } catch (e) {}
  }

  global.EntradaGoogle = {
    entrarSistema: entrarSistema,
    aoSair: aoSair,
    clientId: clientId,
    cancelar: cancelar,
    comCredencial: comCredencial,
  };
})(typeof window !== "undefined" ? window : globalThis);

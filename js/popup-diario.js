/**
 * ============================================================================
 * AMIGOS JUGONES — POPUP DINÁMICO DEL DÍA (MOBILE-FIRST)
 * ============================================================================
 * Consulta el endpoint action=popup_get_today del Orquestador y muestra
 * un aviso destacado al usuario una vez por sesión (sessionStorage).
 * ============================================================================
 */

(function () {
  'use strict';

  // Escape helper local para XSS (no depende de escapeHtml global)
  function _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  // Sanitiza href: solo http/https/#
  function _safeHref(url) {
    var u = String(url || '#').trim();
    return (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('#')) ? u : '#';
  }

  const STORAGE_KEY = 'aj_popup_mostrado_sesion';

  const GUEST_STORAGE_KEY = 'aj_guest_onboarding_shown';

  async function initPopupDiario() {
    // Si NO hay sesión iniciada, mostrar el Popup Centrado de Bienvenida & Formas de Ganar Puntos
    // (reservando los popups diarios solo para miembros logueados)
    const sess = window.AuthManager && window.AuthManager.session;
    if (!sess || !sess.nick) {
      if (!sessionStorage.getItem(GUEST_STORAGE_KEY)) {
        mostrarPopupBienvenidaVisitante();
      }
      return;
    }

    if (window.AJ_CONFIG && window.AJ_CONFIG.ready) {
      await window.AJ_CONFIG.ready;
    }
    const ORQUESTADOR_URL = window.AJ_CONFIG && window.AJ_CONFIG.ORQUESTADOR_URL;
    if (!ORQUESTADOR_URL) return;
    // 1. Verificar si ya fue mostrado en esta sesión de navegación
    if (sessionStorage.getItem(STORAGE_KEY)) {
      return;
    }

    try {
      const res = await fetch(`${ORQUESTADOR_URL}?action=popup_get_today`);
      const data = await res.json();

      if (!data || data.status !== 'ok' || !data.titulo) {
        return; // No hay anuncio activo para hoy
      }

      mostrarModalPopup(data);
    } catch (err) {
      console.warn('[Popup Diario] No se pudo cargar aviso dinámico:', err);
    }
  }

  function mostrarModalPopup(info) {
    // Evitar duplicados si ya existe en el DOM
    if (document.getElementById('aj-popup-modal')) return;

    // Crear overlay
    const overlay = document.createElement('div');
    overlay.id = 'aj-popup-modal';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(4, 4, 12, 0.78);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;

    // Tarjeta del Modal (Mobile First)
    const card = document.createElement('div');
    card.style.cssText = `
      background: linear-gradient(145deg, #0e0e22 0%, #080814 100%);
      border: 1px solid rgba(124, 58, 237, 0.45);
      border-radius: 20px;
      padding: 24px 20px;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(124, 58, 237, 0.25);
      text-align: center;
      position: relative;
      transform: scale(0.92);
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
      box-sizing: border-box;
      color: #ffffff;
      font-family: 'Outfit', sans-serif;
    `;

    // Botón Cerrar (X)
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Cerrar aviso');
    closeBtn.style.cssText = `
      position: absolute;
      top: 12px;
      right: 14px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #94a3b8;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      cursor: pointer;
      font-size: 20px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    `;
    closeBtn.onmouseover = () => { closeBtn.style.background = 'rgba(239, 68, 68, 0.2)'; closeBtn.style.color = '#ef4444'; };
    closeBtn.onmouseout = () => { closeBtn.style.background = 'rgba(255, 255, 255, 0.08)'; closeBtn.style.color = '#94a3b8'; };

    // Contenido del Modal — escapar todos los campos de API para prevenir XSS
    const icono   = _esc(info.icono   || '🎉');
    const tipo    = _esc(info.tipo    || 'DESTACADO');
    const titulo  = _esc(info.titulo  || 'Novedades de la Comunidad');
    const descripcion = _esc(info.descripcion || '');
    const ctaTexto = _esc(info.cta_texto || 'Ver Más');
    const ctaLink  = _safeHref(info.cta_link);

    card.innerHTML = `
      <div style="font-size: 3.2rem; margin-bottom: 8px; filter: drop-shadow(0 4px 12px rgba(0,0,0,0.5));">${icono}</div>
      <div style="display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 0.72rem; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3); margin-bottom: 12px;">
        ${tipo}
      </div>
      <h3 style="font-size: 1.35rem; font-weight: 800; margin: 0 0 10px 0; color: #f8fafc; line-height: 1.25;">
        ${titulo}
      </h3>
      <p style="font-size: 0.95rem; color: #94a3b8; line-height: 1.5; margin: 0 0 20px 0;">
        ${descripcion}
      </p>
      <div style="display: flex; gap: 10px; justify-content: center;">
        <a href="${ctaLink}" id="aj-popup-cta" style="flex: 1; padding: 12px 20px; border-radius: 12px; background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%); color: #ffffff; text-decoration: none; font-weight: 700; font-size: 0.95rem; box-shadow: 0 6px 20px rgba(124, 58, 237, 0.4); transition: transform 0.2s, box-shadow 0.2s; display: inline-block;">
          ${ctaTexto}
        </a>
      </div>
    `;

    card.appendChild(closeBtn);
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    // Animación de entrada
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      card.style.transform = 'scale(1)';
    });

    // Función para cerrar modal
    function cerrar() {
      sessionStorage.setItem(STORAGE_KEY, '1');
      overlay.style.opacity = '0';
      card.style.transform = 'scale(0.92)';
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 300);
    }

    closeBtn.addEventListener('click', cerrar);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) cerrar();
    });

    const ctaBtn = card.querySelector('#aj-popup-cta');
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => {
        sessionStorage.setItem(STORAGE_KEY, '1');
      });
    }
  }

  function mostrarPopupBienvenidaVisitante() {
    if (document.getElementById('aj-guest-onboarding-modal') || document.getElementById('aj-popup-modal')) return;

    const overlay = document.createElement('div');
    overlay.id = 'aj-guest-onboarding-modal';
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(4, 4, 12, 0.80);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      z-index: 999998;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
      opacity: 0;
      transition: opacity 0.25s ease;
    `;

    const card = document.createElement('div');
    card.style.cssText = `
      background: linear-gradient(155deg, #101028 0%, #070712 100%);
      border: 1px solid rgba(139, 92, 246, 0.5);
      border-radius: 20px;
      padding: 24px 20px 20px;
      max-width: 500px;
      width: 100%;
      max-height: 90dvh;
      overflow-y: auto;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85), 0 0 36px rgba(124, 58, 237, 0.25);
      text-align: center;
      position: relative;
      transform: scale(0.94);
      transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
      box-sizing: border-box;
    `;

    card.innerHTML = `
      <button id="aj-guest-close-x" aria-label="Cerrar" style="
        position:absolute; top:12px; right:12px; width:32px; height:32px;
        border-radius:50%; background:rgba(255,255,255,0.08);
        border:1px solid rgba(255,255,255,0.16); color:#cbd5e1;
        font-size:15px; cursor:pointer; display:flex; align-items:center; justify-content:center;
      ">✕</button>

      <div style="
        display:inline-block; padding:4px 12px; border-radius:999px;
        background:rgba(139,92,246,0.2); border:1px solid rgba(167,139,250,0.45);
        color:#ddd6fe; font-size:0.72rem; font-weight:800; letter-spacing:0.6px; margin-bottom:10px;
      ">🧭 GUÍA RÁPIDA · AMIGOS JUGONES</div>

      <h2 style="margin:0 0 6px; font-size:1.3rem; font-weight:900; color:#ffffff;">
        ¡Bienvenido al Cuartel Jugón!
      </h2>
      <p style="margin:0 0 14px; font-size:0.86rem; color:#cbd5e1; line-height:1.45;">
        Inicia sesión con tu WhatsApp del grupo para acumular <strong>PTS</strong> en estas actividades y competir por premios:
      </p>

      <button id="aj-guest-login-btn" type="button" style="
        width:100%; padding:12px 16px; border-radius:12px; border:none;
        background:linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%);
        color:#ffffff; font-size:0.95rem; font-weight:900; cursor:pointer;
        box-shadow:0 6px 20px rgba(139, 92, 246, 0.45);
      ">🔑 Iniciar Sesión con tu Nick</button>

      <div class="aj-guest-grid">
        <a href="criptico.html" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🧠</span>
          <div class="aj-guest-btn-txt">
            <strong>Críptico del Día</strong>
            <span>Adivina la palabra diaria</span>
          </div>
        </a>
        <a href="trivia.html" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🧩</span>
          <div class="aj-guest-btn-txt">
            <strong>Trivia Geek</strong>
            <span>Responde preguntas y suma</span>
          </div>
        </a>
        <a href="darkpool.html" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🕶️</span>
          <div class="aj-guest-btn-txt">
            <strong>DARKPOOL</strong>
            <span>5 nodos · Apuesta PTS</span>
          </div>
        </a>
        <a href="juegos.html" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🕹️</span>
          <div class="aj-guest-btn-txt">
            <strong>Juegos &amp; Arcade</strong>
            <span>Compite en el Top 3</span>
          </div>
        </a>
        <a href="torneos.html" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🏆</span>
          <div class="aj-guest-btn-txt">
            <strong>Torneos BGA</strong>
            <span>Podios y puntos oficiales</span>
          </div>
        </a>
        <button id="aj-guest-misiones-btn" type="button" class="aj-guest-btn">
          <span class="aj-guest-btn-ico">🎯</span>
          <div class="aj-guest-btn-txt">
            <strong>Misiones del Día</strong>
            <span>Retos públicos y secretos</span>
          </div>
        </button>
      </div>

      <button id="aj-guest-explore-btn" type="button" style="
        background:transparent; border:1px solid rgba(255,255,255,0.18);
        color:#94a3b8; font-size:0.8rem; font-weight:700;
        padding:8px 18px; border-radius:999px; cursor:pointer;
      ">Explorar la web primero →</button>
    `;

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      card.style.transform = 'scale(1)';
    });

    function cerrar() {
      sessionStorage.setItem(GUEST_STORAGE_KEY, '1');
      overlay.style.opacity = '0';
      card.style.transform = 'scale(0.94)';
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 250);
    }

    card.querySelector('#aj-guest-close-x').addEventListener('click', cerrar);
    card.querySelector('#aj-guest-explore-btn').addEventListener('click', cerrar);
    card.querySelector('#aj-guest-misiones-btn').addEventListener('click', () => {
      cerrar();
      if (!window.location.pathname.endsWith('index.html') && window.location.pathname !== '/' && !window.location.pathname.endsWith('/')) {
        window.location.href = 'index.html';
      }
    });
    card.querySelector('#aj-guest-login-btn').addEventListener('click', () => {
      cerrar();
      if (window.AuthManager && typeof window.AuthManager.showModal === 'function') {
        window.AuthManager.showModal({ reason: 'Inicia sesión con tu número del grupo para guardar tus puntos.' });
      }
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) cerrar();
    });
  }

  // Ejecutar cuando el DOM esté listo con un pequeño delay de cortesía (1.2s) para no chocar con la carga inicial
  function bindAuthAndStart() {
    setTimeout(initPopupDiario, 1200);
    if (window.AuthManager && typeof window.AuthManager.onAuthChange === 'function') {
      window.AuthManager.onAuthChange((sess) => {
        if (sess && sess.nick) {
          setTimeout(initPopupDiario, 600);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAuthAndStart);
  } else {
    bindAuthAndStart();
  }
})();


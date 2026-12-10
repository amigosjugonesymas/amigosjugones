/**
 * AMIGOS JUGONES V2 — AUTH & ECONOMY MANAGER (AuthManager)
 * Gestión de sesión, persistencia de tokens, saldo de puntos y modo emulación dev.
 * Diseñado para desacoplar el frontend del backend de Google Sheets hasta su despliegue final.
 */

'use strict';

(function (window) {
  // ─── CONFIGURACIÓN ECONÓMICA DINÁMICA (Cero Hardcoding) ─────────────────
  window.CONFIG_ECONOMIA = window.CONFIG_ECONOMIA || {
    meta_temporada_puntos: 1000,
    arcade: {
      costo_ficha_entrada: 10,
      renta_pasiva_diaria: { "1": 3, "2": 2, "3": 1 },
      bono_semanal_podio: { "1": 5, "2": 4, "3": 3 }
    },
    ranking_principal: {
      bono_semanal_podio: { "1": 10, "2": 9, "3": 8 }
    },
    torneos_bga: {
      asistencia: 1,
      podio: { "1": 3, "2": 2, "3": 1 }
    },
    aportes_comunitarios: {
      puntos_por_juego_creado: 1
    }
  };

  // Carga asíncrona de config_economia.json
  try {
    fetch('config_economia.json')
      .then(r => r.ok ? r.json() : null)
      .then(cfg => {
        if (cfg) {
          window.CONFIG_ECONOMIA = { ...window.CONFIG_ECONOMIA, ...cfg };
        }
      })
      .catch(() => { });
  } catch (e) { }

  // ─── CONFIGURACIÓN MAESTRA AUTH ──────────────────────────────────────────
  const AUTH_CONFIG = {
    // Desacoplado de Apps Script: ahora opera directamente con SQLite local / Turso
    WEBHOOK_URL: '',
    STORAGE_KEY: 'aj_session_v1',
    get ENTRY_COST() {
      return (window.CONFIG_ECONOMIA && window.CONFIG_ECONOMIA.arcade && window.CONFIG_ECONOMIA.arcade.costo_ficha_entrada) || 10;
    },
    DEV_WEEKLY_KEY: 'AJ2026', // Contraseña oficial para el entorno de pruebas
    VERSION: '2.2.0',
    apiUrl: function (path) {
      if (window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function') {
        return window.AJ_CONFIG.apiUrl(path);
      }
      return path;
    },
    getAdminToken: function () {
      // Seguridad: el token admin NO vive en el cliente público.
      // La moderación de misiones se hace exclusivamente desde el Panel Admin (GAS).
      return null;
    }
  };

  // ─── CLASE AUTONOMICA AUTH MANAGER ───────────────────────────────────────
  class AuthManagerClass {
    constructor() {
      this.session = this.loadSession();
      this.listeners = {
        auth: [],
        points: []
      };
      this.initEvents();
    }

    // Carga de sesión desde localStorage
    loadSession() {
      try {
        const raw = localStorage.getItem(AUTH_CONFIG.STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.nick) {
            return parsed;
          }
        }
      } catch (e) {
        console.warn('[AuthManager] Error leyendo almacenamiento local:', e);
      }
      return null;
    }

    // Guarda sesión en localStorage y notifica
    saveSession(data) {
      try {
        if (!data) {
          localStorage.removeItem(AUTH_CONFIG.STORAGE_KEY);
          this.session = null;
        } else {
          data.last_active = new Date().toISOString();
          localStorage.setItem(AUTH_CONFIG.STORAGE_KEY, JSON.stringify(data));
          this.session = data;
        }
        this.emitAuthChange();
      } catch (e) {
        console.error('[AuthManager] Error guardando sesión:', e);
      }
    }

    // ─── CONSULTAS DE ESTADO ───────────────────────────────────────────────
    isAuthenticated() {
      return Boolean(this.session && this.session.nick);
    }

    // ─── IDENTIFICADOR ÚNICO DE NAVEGADOR ─────────────────────────────────
    getDeviceId() {
      let devId = localStorage.getItem('aj_device_id');
      if (!devId) {
        devId = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem('aj_device_id', devId);
      }
      return devId;
    }

    getUser() {
      return this.session ? { ...this.session } : null;
    }

    getToken() {
      return (this.session && (this.session.session_token || this.session.token)) || '';
    }

    getNick() {
      return this.session ? this.session.nick : 'Invitado';
    }

    getPoints() {
      return this.session ? (parseInt(this.session.puntos, 10) || 0) : 0;
    }

    hasEnoughPoints(amount = AUTH_CONFIG.ENTRY_COST) {
      return this.getPoints() >= amount;
    }

    // ─── GESTIÓN ECONÓMICA (-10 PTS / RECARGAS) ───────────────────────────
    debitPoints(amount = AUTH_CONFIG.ENTRY_COST, reason = 'arcade_entry') {
      if (!this.isAuthenticated()) {
        return {
          ok: false,
          error: 'no_session',
          message: 'Debes identificarte como miembro para ingresar a los juegos arcade.'
        };
      }

      const currentPoints = this.getPoints();
      if (currentPoints < amount) {
        return {
          ok: false,
          error: 'saldo_insuficiente',
          currentPoints,
          required: amount,
          message: `Saldo insuficiente (${currentPoints} PTS). Necesitas ${amount} PTS para una ficha de juego.`
        };
      }

      // Descuento local inmediato para latencia cero
      const updatedPoints = currentPoints - amount;
      this.session.puntos = updatedPoints;
      this.saveSession(this.session);
      this.emitPointsChange(updatedPoints, -amount, reason);

      // Sincronización atómica con base de datos SQLite / backend
      this.syncDebitWithBackend(amount, reason);

      return {
        ok: true,
        remaining: updatedPoints,
        debited: amount,
        message: `Ficha canjeada (-${amount} PTS). ¡Buena suerte, ${this.session.nick}!`
      };
    }

    addPoints(amount = 10, reason = 'recharge') {
      if (!this.isAuthenticated()) return;
      const updated = this.getPoints() + amount;
      this.session.puntos = updated;
      this.saveSession(this.session);
      this.emitPointsChange(updated, amount, reason);
      return updated;
    }

    // ─── MODO EMULACIÓN / DESARROLLO ──────────────────────────────────────
    loginDev(nick = 'Nico_Piloto', initialPoints = 100) {
      const devSession = {
        session_token: 'dev_token_' + Math.random().toString(36).substring(2, 9),
        nick: nick.trim() || 'Nico_Piloto',
        phone: '+56900000000',
        puntos: initialPoints,
        rol: 'member',
        is_dev: true,
        login_date: new Date().toLocaleDateString('es-ES')
      };
      this.saveSession(devSession);
      this.closeModal();
      return devSession;
    }

    logout() {
      this.saveSession(null);
    }

    // ─── CONEXIÓN BACKEND — LOGIN CON CONTROL DE DISPOSITIVOS ──────────────
    async loginWithCredentials(phone, nick, password) {
      if (!phone || !password) {
        return { ok: false, error: 'datos_incompletos', message: 'Ingresa tu teléfono y la clave.' };
      }

      const deviceId = this.getDeviceId();
      const loginUrl = (window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function')
        ? window.AJ_CONFIG.apiUrl('/api/auth/login')
        : AUTH_CONFIG.apiUrl('/api/auth/login');

      try {
        const res = await fetch(loginUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: phone.trim(),
            nick: (nick || '').trim(),
            password: password.trim(),
            device_id: deviceId
          })
        });

        let data;
        try { data = await res.json(); } catch (e) { data = {}; }

        if (data.ok) {
          // Construir sesión desde la respuesta
          const sessionData = {
            session_token: data.session?.session_token || data.session_token || ('sqlite_' + Date.now()),
            nick: data.session?.nick || (nick || '').trim(),
            telefono: phone.trim(),
            puntos: data.session?.puntos || 0,
            rol: data.session?.rol || 'miembro',
            tiene_clave_privada: data.tiene_clave_privada || false,
            is_dev: false
          };
          this.saveSession(sessionData);
          this.closeModal();

          // Mostrar banner de sugerencia si aplica
          if (data.sugerir_clave_privada) {
            setTimeout(() => this.mostrarBannerSeguridad(), 600);
          }

          return { ok: true, user: sessionData, sugerir_clave_privada: data.sugerir_clave_privada };
        }

        // Errores específicos de seguridad
        const errMap = {
          'clave_comunitaria_bloqueada': data.mensaje || '🔐 Tu cuenta está protegida con clave privada. Ingresa tu contraseña personal.',
          'limite_dispositivos_alcanzado': data.mensaje || '⚠️ Límite de dispositivos con clave comunitaria alcanzado. Contacta al administrador o crea una contraseña privada.',
          'usuario_no_encontrado': data.mensaje || 'Este número no está registrado en el grupo de WhatsApp.',
          'clave_invalida': data.mensaje || 'Contraseña incorrecta. Verifica la clave comunitaria del grupo.',
          'clave_incorrecta': data.mensaje || 'Contraseña privada incorrecta.'
        };
        const serverStatusMsg = (res && res.status >= 500)
          ? '⏳ El servidor en la nube se está reiniciando/actualizando. Espera unos segundos y vuelve a intentar.'
          : 'Error al iniciar sesión.';
        const userMsg = errMap[data.error] || data.mensaje || (data.error ? ('Error: ' + data.error) : serverStatusMsg);

        // Enriquecer error de límite de dispositivos con botón de WhatsApp
        if (data.error === 'limite_dispositivos_alcanzado') {
          return {
            ok: false,
            error: data.error,
            message: userMsg,
            whatsapp_admin: data.whatsapp_admin,
            sugerir_crear_privada: true
          };
        }

        return { ok: false, error: data.error, message: userMsg };

      } catch (err) {
        console.error('[AuthManager] Error de conexión:', err);
        // Fallback local para entorno sin servidor
        return {
          ok: false,
          error: 'network_error',
          message: '⚠️ No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
        };
      }
    }

    async syncDebitWithBackend(amount, reason) {
      if (!this.session) return;
      const nick = this.session.nick || '';

      // 1. Sincronización nativa con la base de datos local SQLite (server.py)
      try {
        const localApiUrl = `/api/debit_points?nick=${encodeURIComponent(nick)}&game=${encodeURIComponent(reason)}&amount=${amount}`;
        fetch(localApiUrl)
          .then(r => r.json())
          .then(data => {
            if (data && data.ok) {
              if (data.arcade_token) {
                window._ajArcadeToken = data.arcade_token;
                try { sessionStorage.setItem('aj_arcade_token', data.arcade_token); } catch (_) { }
              }
              console.log('[SQLite DB] Saldo sincronizado exitosamente en SQLite:', data.remaining, 'PTS');
            }
          })
          .catch(() => {
            // Modo estático sin servidor Python API (tolera ejecución offline)
          });
      } catch (e) { }

      // 2. Si se llegase a configurar Webhook, sincronizar asíncronamente
      if (AUTH_CONFIG.WEBHOOK_URL) {
        try {
          const token = this.session.session_token || '';
          const url = `${AUTH_CONFIG.WEBHOOK_URL}?action=arcade_entry&session_token=${encodeURIComponent(token)}&game=${encodeURIComponent(reason)}&amount=${amount}`;
          fetch(url).catch(e => console.warn('[AuthManager] Error de sync asíncrona:', e));
        } catch (e) { /**/ }
      }
    }

    // ─── SEGURIDAD: BADGE FLOTANTE CENTRADO Y MODAL CONTRASEÑA PRIVADA ───
    mostrarBannerSeguridad() {
      if (document.getElementById('banner-sugerencia-seguridad')) return;
      if (sessionStorage.getItem('aj_dismiss_security_badge')) return;

      const banner = document.createElement('div');
      banner.id = 'banner-sugerencia-seguridad';
      banner.className = 'aj-security-badge-center';
      banner.innerHTML = `
        <style>
          @keyframes ajBadgeFloatIn {
            from { transform: translate(-50%, -24px) scale(0.92); opacity: 0; }
            to { transform: translate(-50%, 0) scale(1); opacity: 1; }
          }
          .aj-security-badge-center {
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 99998;
            max-width: 620px;
            width: max-content;
            background: linear-gradient(135deg, rgba(24, 16, 52, 0.97) 0%, rgba(13, 11, 30, 0.97) 100%);
            border: 1.5px solid rgba(245, 158, 11, 0.65);
            border-radius: 50px;
            padding: 8px 18px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            box-shadow: 0 10px 35px rgba(0, 0, 0, 0.65), 0 0 25px rgba(245, 158, 11, 0.22);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            animation: ajBadgeFloatIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          }
          @media (max-width: 768px) {
            .aj-security-badge-center {
              top: 66px !important;
              max-width: calc(100% - 24px) !important;
              width: calc(100% - 24px) !important;
              border-radius: 14px !important;
              padding: 10px 14px !important;
              flex-wrap: wrap !important;
              gap: 8px !important;
            }
            .aj-security-badge-center .aj-badge-text {
              font-size: 0.74rem !important;
              line-height: 1.35 !important;
            }
            .aj-security-badge-center .aj-badge-actions {
              width: 100% !important;
              display: flex !important;
              justify-content: flex-end !important;
              gap: 8px !important;
            }
          }
        </style>
        <span style="font-size: 1.3rem; filter: drop-shadow(0 0 8px rgba(245,158,11,0.5));">🛡️</span>
        <div class="aj-badge-text" style="font-size: 0.78rem; color: #f1f5f9; line-height: 1.35;">
          <strong style="color: #f59e0b;">¿Cambiar contraseña?</strong>
          Estás con la clave comunitaria.
          <span style="color: #c084fc; font-weight: 700;">¡Crea tu contraseña privada!</span>
        </div>
        <div class="aj-badge-actions" style="display: flex; align-items: center; gap: 8px;">
          <button onclick="AuthManager.abrirModalCrearPassword()" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #000; font-weight: 800; border: none; border-radius: 20px; padding: 6px 14px; font-size: 0.75rem; cursor: pointer; white-space: nowrap; box-shadow: 0 2px 10px rgba(245, 158, 11, 0.4); transition: transform 0.15s ease;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
            🔒 Blindar Cuenta
          </button>
          <button onclick="sessionStorage.setItem('aj_dismiss_security_badge', '1'); document.getElementById('banner-sugerencia-seguridad').remove();" title="Cerrar sugerencia" style="background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 1.1rem; padding: 2px 6px; line-height: 1; transition: color 0.15s ease;" onmouseover="this.style.color='#fff'" onmouseout="this.style.color='#94a3b8'">
            ✕
          </button>
        </div>
      `;
      document.body.appendChild(banner);
    }

    abrirModalCrearPassword() {
      // Cerrar banner si existe
      const banner = document.getElementById('banner-sugerencia-seguridad');
      if (banner) banner.remove();

      let modal = document.getElementById('aj-pwd-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'aj-pwd-modal';
        modal.style.cssText = 'position:fixed; inset:0; z-index:99999; background:rgba(4,4,14,0.9); display:flex; align-items:center; justify-content:center; backdrop-filter:blur(12px); padding:16px;';
        document.body.appendChild(modal);
      }

      const user = this.getUser();
      const telefono = user ? (user.telefono || user.phone || '') : '';

      modal.innerHTML = `
        <div style="width:100%; max-width:400px; background:linear-gradient(145deg,#111128,#0d0d1e); border:1px solid rgba(168,85,247,0.5); border-radius:16px; padding:28px; box-shadow:0 10px 40px rgba(0,0,0,0.7), 0 0 30px rgba(124,58,237,0.25); position:relative;">
          <button onclick="document.getElementById('aj-pwd-modal').remove()" style="position:absolute;top:14px;right:14px;background:none;border:none;color:#64748b;font-size:1.2rem;cursor:pointer;">✕</button>
          <div style="text-align:center; margin-bottom:20px;">
            <div style="font-size:2.2rem; margin-bottom:6px;">🔒</div>
            <h2 style="font-size:1.2rem; color:#fff; font-weight:800; margin:0 0 4px;">Blindar mi Cuenta</h2>
            <p style="font-size:0.72rem; color:#94a3b8; margin:0;">Crea tu contraseña personal y secreta</p>
          </div>
          <div style="background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.3); border-radius:8px; padding:10px 12px; margin-bottom:18px; font-size:0.73rem; color:#fbbf24; line-height:1.5;">
            ⚠️ <strong>Importante:</strong> Una vez creada tu contraseña privada, la clave comunitaria del grupo <strong>no podrá usarse</strong> para acceder a tu cuenta.
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label style="font-size:0.73rem; color:#94a3b8; font-weight:600; display:block; margin-bottom:4px;">🛡️ Clave Comunitaria Actual (verificación)</label>
              <input type="password" id="aj-pwd-comunitaria" placeholder="Clave del grupo de WhatsApp" style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:8px; color:#fff; font-size:0.85rem; outline:none; box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:0.73rem; color:#94a3b8; font-weight:600; display:block; margin-bottom:4px;">🔑 Nueva Contraseña (mín. 6 caracteres)</label>
              <input type="password" id="aj-pwd-nueva" placeholder="Tu contraseña secreta" style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:8px; color:#fff; font-size:0.85rem; outline:none; box-sizing:border-box;" oninput="AuthManager._actualizarFuerzaPwd(this.value)" />
              <div id="aj-pwd-fuerza" style="margin-top:5px; height:4px; border-radius:2px; background:#1e293b; transition:all 0.3s;"></div>
              <div id="aj-pwd-fuerza-label" style="font-size:0.68rem; color:#64748b; margin-top:3px;"></div>
            </div>
            <div>
              <label style="font-size:0.73rem; color:#94a3b8; font-weight:600; display:block; margin-bottom:4px;">✅ Confirmar Contraseña</label>
              <input type="password" id="aj-pwd-confirmar" placeholder="Repite tu contraseña" style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid #334155; border-radius:8px; color:#fff; font-size:0.85rem; outline:none; box-sizing:border-box;" />
            </div>
            <div id="aj-pwd-error" style="display:none; font-size:0.73rem; color:#f87171; background:rgba(239,68,68,0.1); padding:8px 10px; border-radius:6px; border:1px solid rgba(239,68,68,0.3);"></div>
            <div id="aj-pwd-ok" style="display:none; font-size:0.73rem; color:#4ade80; background:rgba(74,222,128,0.1); padding:8px 10px; border-radius:6px; border:1px solid rgba(74,222,128,0.3);"></div>
            <button id="aj-pwd-submit" onclick="AuthManager._guardarPasswordPrivada('${telefono}')" style="width:100%; padding:12px; background:linear-gradient(135deg,#7c3aed,#ec4899); color:#fff; font-weight:800; border:none; border-radius:8px; font-size:0.88rem; cursor:pointer; letter-spacing:0.4px;">💾 Guardar y Blindar Cuenta</button>
          </div>
        </div>
      `;
      modal.style.display = 'flex';

      // Focus automático
      setTimeout(() => {
        const inp = document.getElementById('aj-pwd-nueva');
        if (inp) inp.focus();
      }, 100);
    }

    _actualizarFuerzaPwd(pwd) {
      const bar = document.getElementById('aj-pwd-fuerza');
      const label = document.getElementById('aj-pwd-fuerza-label');
      if (!bar || !label) return;
      let fuerza = 0;
      if (pwd.length >= 6) fuerza++;
      if (pwd.length >= 10) fuerza++;
      if (/[A-Z]/.test(pwd)) fuerza++;
      if (/[0-9]/.test(pwd)) fuerza++;
      if (/[^a-zA-Z0-9]/.test(pwd)) fuerza++;
      const niveles = [
        { color: '#ef4444', text: 'Muy débil', w: '20%' },
        { color: '#f97316', text: 'Débil', w: '40%' },
        { color: '#eab308', text: 'Media', w: '60%' },
        { color: '#84cc16', text: 'Fuerte', w: '80%' },
        { color: '#22c55e', text: '¡Excelente!', w: '100%' }
      ];
      const idx = Math.max(0, Math.min(fuerza - 1, 4));
      if (pwd.length === 0) { bar.style.width = '0'; label.textContent = ''; return; }
      bar.style.background = niveles[idx].color;
      bar.style.width = niveles[idx].w;
      label.style.color = niveles[idx].color;
      label.textContent = niveles[idx].text;
    }

    async _guardarPasswordPrivada(telefono) {
      const comInp = document.getElementById('aj-pwd-comunitaria');
      const nuevaInp = document.getElementById('aj-pwd-nueva');
      const confInp = document.getElementById('aj-pwd-confirmar');
      const errDiv = document.getElementById('aj-pwd-error');
      const okDiv = document.getElementById('aj-pwd-ok');
      const btn = document.getElementById('aj-pwd-submit');

      const claveComunitaria = comInp ? comInp.value.trim() : '';
      const nueva = nuevaInp ? nuevaInp.value.trim() : '';
      const conf = confInp ? confInp.value.trim() : '';

      if (errDiv) errDiv.style.display = 'none';
      if (okDiv) okDiv.style.display = 'none';

      if (!claveComunitaria) {
        if (errDiv) { errDiv.textContent = 'Debes ingresar la clave comunitaria del grupo para verificar tu identidad.'; errDiv.style.display = 'block'; }
        return;
      }
      if (!nueva || nueva.length < 6) {
        if (errDiv) { errDiv.textContent = 'La contraseña debe tener al menos 6 caracteres.'; errDiv.style.display = 'block'; }
        return;
      }
      if (nueva !== conf) {
        if (errDiv) { errDiv.textContent = 'Las contraseñas no coinciden. Vuelve a intentarlo.'; errDiv.style.display = 'block'; }
        return;
      }

      if (btn) { btn.disabled = true; btn.textContent = 'Guardando... ⏳'; }

      try {
        const phone = telefono || (this.session && (this.session.telefono || this.session.phone)) || '';
        const res = await fetch('/api/auth/crear_password_privada', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, password: nueva, clave_comunitaria: claveComunitaria })
        });
        const data = await res.json();

        if (data.ok) {
          // Actualizar sesión local
          if (this.session) {
            this.session.tiene_clave_privada = true;
            this.saveSession(this.session);
          }
          if (okDiv) { okDiv.textContent = data.mensaje || '✅ ¡Cuenta blindada con éxito! Desde ahora solo tu contraseña privada puede dar acceso.'; okDiv.style.display = 'block'; }
          if (btn) { btn.textContent = '✅ Blindada'; }
          setTimeout(() => {
            const m = document.getElementById('aj-pwd-modal');
            if (m) m.remove();
          }, 2500);
        } else {
          if (errDiv) { errDiv.textContent = data.mensaje || 'Error al guardar la contraseña. Inténtalo de nuevo.'; errDiv.style.display = 'block'; }
          if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar y Blindar Cuenta'; }
        }
      } catch (e) {
        if (errDiv) { errDiv.textContent = 'Error de conexión con el servidor.'; errDiv.style.display = 'block'; }
        if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar y Blindar Cuenta'; }
      }
    }

    // ─── EVENTOS Y SUSCRIPCIONES ──────────────────────────────────────────
    onAuthChange(fn) {
      if (typeof fn === 'function') this.listeners.auth.push(fn);
    }

    onPointsChange(fn) {
      if (typeof fn === 'function') this.listeners.points.push(fn);
    }

    emitAuthChange() {
      const u = this.getUser();
      this.listeners.auth.forEach(fn => {
        try { fn(u); } catch (e) { console.error(e); }
      });
      this.updateNavbarBadges();
      window.dispatchEvent(new CustomEvent('aj:auth-changed', { detail: u }));
    }

    emitPointsChange(total, delta, reason) {
      this.listeners.points.forEach(fn => {
        try { fn({ total, delta, reason }); } catch (e) { console.error(e); }
      });
      this.updateNavbarBadges();
      window.dispatchEvent(new CustomEvent('aj:points-updated', { detail: { total, delta, reason } }));
    }

    initEvents() {
      window.addEventListener('storage', (e) => {
        if (e.key === AUTH_CONFIG.STORAGE_KEY) {
          this.session = this.loadSession();
          this.emitAuthChange();
        }
      });
      document.addEventListener('DOMContentLoaded', () => {
        this.updateNavbarBadges();
      });
    }

    // ─── ACTUALIZACIÓN DE BADGES EN TOPBAR Y SIDEBAR ───────────────────────
    updateNavbarBadges() {
      const isAuth = this.isAuthenticated();
      const nick = this.getNick();
      const pts = this.getPoints();

      // 1. TOPBAR (Mobile)
      const topbar = document.getElementById('topbar');
      let badgeContainer = document.getElementById('aj-auth-badge');
      if (!badgeContainer && topbar) {
        badgeContainer = document.createElement('div');
        badgeContainer.id = 'aj-auth-badge';
        badgeContainer.style.cssText = 'margin-left: auto; display: flex; align-items: center; gap: 8px;';
        topbar.appendChild(badgeContainer);
      }

      if (badgeContainer) {
        if (isAuth) {
          badgeContainer.innerHTML = `
            <div style="display:flex; align-items:center; gap:5px; background: rgba(124, 58, 237, 0.18); border: 1px solid rgba(168, 85, 247, 0.4); padding: 4px 8px; border-radius: 20px; font-size: 0.72rem; font-family:'JetBrains Mono', monospace; color: var(--accent-light); white-space:nowrap; flex-shrink:0;">
              <span title="Puntos para juegos arcade">🪙 <strong style="color:#f59e0b;">${pts}</strong> PTS</span>
              <span style="color:var(--text-faint);">|</span>
              <span onclick="AuthManager.showModal()" style="color:var(--text); font-weight:700; max-width:85px; cursor:pointer;" class="truncate" title="Ver mi Perfil y Cumpleaños: ${nick}">👤 ${nick}</span>
              <button onclick="AuthManager.logout()" title="Cerrar Sesión" style="background:none; border:none; color:var(--text-dim); cursor:pointer; font-size:0.75rem; padding:0 2px; margin-left:2px;">✕</button>
            </div>
          `;
        } else {
          badgeContainer.innerHTML = `
            <button onclick="AuthManager.showModal()" class="badge badge-purple topbar-auth-btn" style="cursor:pointer; border:1px solid var(--primary); padding: 5px 8px; font-size:0.75rem; font-weight:700; border-radius:20px; display:inline-flex; align-items:center; gap:4px; white-space:nowrap; flex-shrink:0;">
              <span>🔑</span> <span>Identifícate</span>
            </button>
          `;
        }
      }

      // 2. SIDEBAR (Desktop)
      const sidebarBadge = document.getElementById('aj-sidebar-auth');
      if (sidebarBadge) {
        if (isAuth) {
          const tienePrivada = Boolean(this.session && this.session.tiene_clave_privada);
          sidebarBadge.innerHTML = `
            <div style="background: rgba(124, 58, 237, 0.16); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; box-shadow: 0 4px 14px rgba(0,0,0,0.25);">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 0.68rem; color: var(--accent-light); font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">⭐ Miembro Verificado</span>
                <button onclick="AuthManager.logout()" title="Cerrar Sesión" style="background:none; border:none; color:var(--text-faint); cursor:pointer; font-size:0.72rem; padding:0 2px;">✕ Salir</button>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span onclick="AuthManager.showModal()" style="color: #fff; font-weight: 800; font-size: 0.92rem; max-width: 110px; cursor:pointer;" class="truncate" title="Abrir Perfil y Cumpleaños: ${nick}">👤 ${nick}</span>
                <span style="font-family:'JetBrains Mono', monospace; font-size: 0.85rem; color: #f59e0b; font-weight: 800; background: rgba(245, 158, 11, 0.15); padding: 2px 7px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.35);">🪙 ${pts} PTS</span>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin-top: 4px;">
                <button onclick="AuthManager.abrirModalCumpleanos()" title="Mi Cumpleaños" style="font-size:0.68rem; font-weight:700; background:rgba(236,72,153,0.12); border:1px solid rgba(236,72,153,0.35); color:#f472b6; padding:5px 2px; border-radius:6px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:3px; transition:all .2s;">
                  <span>🎂</span> <span>Cumple</span>
                </button>
                <button onclick="AuthManager.abrirModalRadar()" title="Mi Radar Jugón" style="font-size:0.68rem; font-weight:700; background:rgba(14,165,233,0.12); border:1px solid rgba(14,165,233,0.35); color:#38bdf8; padding:5px 2px; border-radius:6px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:3px; transition:all .2s;">
                  <span>📡</span> <span>Radar</span>
                </button>
                <button onclick="AuthManager.abrirModalMercado()" title="Publicar en Mercado" style="font-size:0.68rem; font-weight:700; background:rgba(168,85,247,0.12); border:1px solid rgba(168,85,247,0.35); color:#c084fc; padding:5px 2px; border-radius:6px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:3px; transition:all .2s;">
                  <span>🛍️</span> <span>Vender</span>
                </button>
              </div>
              ${!tienePrivada ? `
                <button onclick="AuthManager.abrirModalCrearPassword()" style="margin-top:1px; width:100%; font-size:0.7rem; font-weight:700; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.35); color:#fbbf24; padding:5px 8px; border-radius:8px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px; transition:all .2s;">
                  <span>🔒</span> <span>Blindar con Clave Privada</span>
                </button>
              ` : `
                <div style="font-size:0.65rem; color:#4ade80; display:flex; align-items:center; gap:4px; margin-top:2px;">
                  <span>🛡️</span> <span>Cuenta Blindada (Privada)</span>
                </div>
              `}
              <div id="racha-sidebar-badge" style="margin-top:4px;"></div>
            </div>
          `;
          if (window.refreshRachaGlobal) {
            window.refreshRachaGlobal('racha-sidebar-badge');
          }
        } else {
          sidebarBadge.innerHTML = `
            <button onclick="AuthManager.showModal()" style="width: 100%; justify-content: center; cursor: pointer; border: 1px solid rgba(168, 85, 247, 0.4); padding: 8px 10px; font-size: 0.78rem; font-weight: 800; border-radius: 10px; display: flex; align-items: center; gap: 6px; background: linear-gradient(135deg, rgba(124, 58, 237, 0.25), rgba(236, 72, 153, 0.25)); color: #fff; transition: all .2s;">
              <span>🔑</span> <span>Identifícate (Miembro)</span>
            </button>
          `;
        }
      }

      // 3. BADGES EN PANTALLAS DE JUEGO / SETUP
      const statusPts = document.getElementById('cb-status-pts');
      if (statusPts) statusPts.textContent = `🪙 ${pts} PTS`;
      const statusNick = document.getElementById('cb-status-nick');
      if (statusNick) statusNick.textContent = `👤 ${nick}`;
      const ninjaPts = document.getElementById('ninja-status-pts');
      if (ninjaPts) ninjaPts.textContent = `🪙 ${pts} PTS`;

      // 4. SINCRONIZACIÓN EN MEMORIA DE LA TABLA DE RANKING
      if (isAuth && window.App && window.App.data && Array.isArray(window.App.data.ranking_principal)) {
        const row = window.App.data.ranking_principal.find(u => u.nombre && u.nombre.toUpperCase() === nick.toUpperCase());
        if (row) row.puntos = pts;
      }

      // 5. SUGERENCIA PROACTIVA CENTRADA: Si está con clave comunitaria
      if (isAuth && (!this.session.tiene_clave_privada) && !sessionStorage.getItem('aj_dismiss_security_badge')) {
        setTimeout(() => this.mostrarBannerSeguridad(), 700);
      }
    }

    // ─── MODAL VISUAL DE AUTENTICACIÓN ─────────────────────────────────────
    showModal(options = {}) {
      let modal = document.getElementById('aj-auth-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'aj-auth-modal';
        modal.className = 'modal-overlay fade-in';
        modal.style.cssText = 'display:flex; position:fixed; inset:0; background:rgba(4, 4, 14, 0.88); z-index:99999; align-items:center; justify-content:center; backdrop-filter:blur(12px); padding: 16px;';
        document.body.appendChild(modal);
      }

      // Si ya está autenticado, mostrar estado de su sesión actual
      if (this.isAuthenticated()) {
        const u = this.getUser() || {};
        const nick = this.getNick();
        const pts = this.getPoints();
        const tienePrivada = Boolean(this.session && this.session.tiene_clave_privada);
        const telefono = u.telefono || u.phone || '';

        modal.innerHTML = `
          <div class="card glow" style="width:100%; max-width:440px; position:relative; padding:28px; border: 1px solid rgba(168, 85, 247, 0.5); background: linear-gradient(145deg, #111128 0%, #0d0d1e 100%); border-radius: var(--radius-lg); box-shadow: 0 10px 40px rgba(0,0,0,0.7), 0 0 30px rgba(124, 58, 237, 0.25);">
            <button onclick="AuthManager.closeModal()" style="position:absolute; top:16px; right:16px; background:none; border:none; color:var(--text-dim); font-size:1.3rem; cursor:pointer; padding:4px;" title="Cerrar">✕</button>
            
            <div style="text-align:center; margin-bottom:16px;">
              <div style="font-size:2.4rem; margin-bottom:4px; filter: drop-shadow(0 0 12px rgba(16, 185, 129, 0.5));">⭐</div>
              <h2 style="font-size:1.3rem; color:var(--text); margin-bottom:2px; font-weight:800;">Sesión Activa</h2>
              <div style="font-size:0.75rem; color:#34d399; font-weight:700; text-transform:uppercase; letter-spacing:1px;">Miembro Verificado</div>
            </div>

            <!-- Resumen de cuenta -->
            <div style="background: rgba(124, 58, 237, 0.12); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: var(--radius-sm); padding: 14px 16px; margin-bottom: 16px; display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; color:var(--text-dim);">🎮 Nick de Jugador:</span>
                <strong style="font-size:0.95rem; color:#fff;">👤 ${nick}</strong>
              </div>
              ${telefono ? `
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; color:var(--text-dim);">📱 Teléfono (WhatsApp):</span>
                <span style="font-size:0.85rem; font-family:'JetBrains Mono',monospace; color:var(--accent-light);">${telefono}</span>
              </div>` : ''}
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; color:var(--text-dim);">🪙 Saldo Actual:</span>
                <span style="font-family:'JetBrains Mono',monospace; font-size:0.92rem; color:#f59e0b; font-weight:800; background:rgba(245,158,11,0.15); padding:2px 8px; border-radius:6px; border:1px solid rgba(245,158,11,0.35);">${pts} PTS</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; color:var(--text-dim);">🛡️ Estado de Seguridad:</span>
                ${tienePrivada ?
            `<span style="font-size:0.72rem; color:#4ade80; font-weight:700; background:rgba(74,222,128,0.12); padding:3px 8px; border-radius:6px; border:1px solid rgba(74,222,128,0.3);">🔒 Cuenta Blindada (Privada)</span>` :
            `<span style="font-size:0.72rem; color:#fbbf24; font-weight:700; background:rgba(245,158,11,0.12); padding:3px 8px; border-radius:6px; border:1px solid rgba(245,158,11,0.3);">🔑 Clave Semanal (Comunitaria)</span>`
          }
              </div>
            </div>

            <!-- HUB NATIVO DE MIEMBRO (SOBERANO) -->
            <div style="margin-bottom: 16px; display:flex; flex-direction:column; gap:8px;">
              <div style="font-size:0.7rem; color:var(--accent-light); font-weight:800; text-transform:uppercase; letter-spacing:0.8px; margin-bottom:1px; display:flex; align-items:center; gap:5px;">
                <span>🌟</span> <span>Hub Nativo de Miembro</span>
              </div>

              <!-- 1. Cumpleaños -->
              <div style="background: rgba(236, 72, 153, 0.08); border: 1px solid rgba(236, 72, 153, 0.28); border-radius: var(--radius-sm); padding: 10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  <span style="font-size:1.5rem; filter: drop-shadow(0 0 8px rgba(236,72,153,0.4)); flex-shrink:0;">🎂</span>
                  <div style="min-width:0;">
                    <div style="font-size:0.66rem; color:var(--text-dim); text-transform:uppercase; font-weight:800; letter-spacing:0.5px;">Mi Cumpleaños</div>
                    <div id="aj-perfil-cumple-txt" style="font-size:0.82rem; font-weight:800; color:#fff; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Consultando...</div>
                  </div>
                </div>
                <button onclick="AuthManager.abrirModalCumpleanos()" style="background: linear-gradient(135deg, #ec4899, #be185d); color: #fff; font-weight: 800; border: none; border-radius: 8px; padding: 7px 11px; font-size: 0.74rem; cursor: pointer; white-space: nowrap; box-shadow: 0 2px 10px rgba(236, 72, 153, 0.35); flex-shrink:0;">
                  ⚙️ Configurar
                </button>
              </div>

              <!-- 2. Radar Jugón -->
              <div style="background: rgba(14, 165, 233, 0.08); border: 1px solid rgba(14, 165, 233, 0.28); border-radius: var(--radius-sm); padding: 10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  <span style="font-size:1.5rem; filter: drop-shadow(0 0 8px rgba(14,165,233,0.4)); flex-shrink:0;">📡</span>
                  <div style="min-width:0;">
                    <div style="font-size:0.66rem; color:var(--text-dim); text-transform:uppercase; font-weight:800; letter-spacing:0.5px;">Mi Radar Jugón</div>
                    <div id="aj-perfil-radar-txt" style="font-size:0.82rem; font-weight:800; color:#fff; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Consultando...</div>
                  </div>
                </div>
                <button onclick="AuthManager.abrirModalRadar()" style="background: linear-gradient(135deg, #0ea5e9, #0284c7); color: #fff; font-weight: 800; border: none; border-radius: 8px; padding: 7px 11px; font-size: 0.74rem; cursor: pointer; white-space: nowrap; box-shadow: 0 2px 10px rgba(14, 165, 233, 0.35); flex-shrink:0;">
                  ⚙️ Configurar
                </button>
              </div>

              <!-- 3. Mercado Jugón -->
              <div style="background: rgba(168, 85, 247, 0.08); border: 1px solid rgba(168, 85, 247, 0.28); border-radius: var(--radius-sm); padding: 10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  <span style="font-size:1.5rem; filter: drop-shadow(0 0 8px rgba(168,85,247,0.4)); flex-shrink:0;">🛍️</span>
                  <div style="min-width:0;">
                    <div style="font-size:0.66rem; color:var(--text-dim); text-transform:uppercase; font-weight:800; letter-spacing:0.5px;">Mercado Jugón</div>
                    <div style="font-size:0.82rem; font-weight:800; color:#fff; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Publicar Juegos (7 días)</div>
                  </div>
                </div>
                <button onclick="AuthManager.abrirModalMercado()" style="background: linear-gradient(135deg, #a855f7, #7c3aed); color: #fff; font-weight: 800; border: none; border-radius: 8px; padding: 7px 11px; font-size: 0.74rem; cursor: pointer; white-space: nowrap; box-shadow: 0 2px 10px rgba(168, 85, 247, 0.35); flex-shrink:0;">
                  🛍️ Publicar
                </button>
              </div>

              <!-- 4. Misión Diaria (Desafíos de Hoy) -->
              <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.28); border-radius: var(--radius-sm); padding: 10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  <span style="font-size:1.5rem; filter: drop-shadow(0 0 8px rgba(16,185,129,0.4)); flex-shrink:0;">📋</span>
                  <div style="min-width:0;">
                    <div style="font-size:0.66rem; color:var(--text-dim); text-transform:uppercase; font-weight:800; letter-spacing:0.5px;">Desafíos de Hoy</div>
                    <div id="aj-perfil-mision-txt" style="font-size:0.82rem; font-weight:800; color:#fff; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Consultando...</div>
                  </div>
                </div>
                <button onclick="AuthManager.abrirModalMisiones()" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff; font-weight: 800; border: none; border-radius: 8px; padding: 7px 11px; font-size: 0.74rem; cursor: pointer; white-space: nowrap; box-shadow: 0 2px 10px rgba(16, 185, 129, 0.35); flex-shrink:0;">
                  📤 Enviar Pruebas
                </button>
              </div>

              <!-- 5. Acceso Moderación Admin (Si es Admin) -->
              ${(this.isAdmin && this.isAdmin()) || ['gandulfox86', 'admin'].includes(nick.toLowerCase()) ? `
                <div style="background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius-sm); padding: 10px 12px; display:flex; flex-direction:column; gap:8px;">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span style="font-size:1.2rem;">🛡️</span>
                      <span style="font-size:0.75rem; font-weight:800; color:#fbbf24; text-transform:uppercase; letter-spacing:0.5px;">Panel de Control Admin</span>
                    </div>
                    <span style="font-size:0.68rem; color:#f59e0b; background:rgba(245,158,11,0.15); padding:2px 6px; border-radius:4px; font-weight:700;">PRO</span>
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button onclick="AuthManager.closeModal(); AuthManager.abrirModalAdminMisiones();" style="flex:1; background:#f59e0b; color:#000; font-weight:800; border:none; border-radius:6px; padding:7px 10px; font-size:0.72rem; cursor:pointer;">
                      📋 Misiones Pendientes
                    </button>
                    <a href="${(window.AJ_CONFIG && window.AJ_CONFIG.ADMIN_PANEL_URL) || '#'}" target="_blank" rel="noopener" style="flex:1; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#fff; font-weight:700; border-radius:6px; padding:7px 10px; font-size:0.72rem; cursor:pointer; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:4px;">
                      🌐 Panel Apps Script ↗
                    </a>
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Acciones -->
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${!tienePrivada ? `
                <button onclick="AuthManager.closeModal(); AuthManager.abrirModalCrearPassword();" style="width:100%; padding:10px 14px; font-size:0.82rem; font-weight:800; background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; border:none; border-radius:var(--radius-sm); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                  🔒 Blindar Cuenta con Clave Privada
                </button>
              ` : `
                <button onclick="AuthManager.closeModal(); AuthManager.abrirModalCrearPassword();" style="width:100%; padding:9px 14px; font-size:0.8rem; font-weight:700; background:rgba(255,255,255,0.06); border:1px solid var(--border); color:var(--text); border-radius:var(--radius-sm); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                  🔑 Cambiar mi Contraseña Privada
                </button>
              `}
              <div style="display:flex; gap:10px; margin-top:2px;">
                <button onclick="AuthManager.logout(); AuthManager.showModal();" style="flex:1; padding:9px 12px; font-size:0.78rem; font-weight:700; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.3); color:#f87171; border-radius:var(--radius-sm); cursor:pointer;">
                  🚪 Cambiar Cuenta
                </button>
                <button onclick="AuthManager.closeModal()" style="flex:1; padding:9px 12px; font-size:0.78rem; font-weight:800; background:rgba(255,255,255,0.08); border:1px solid var(--border); color:#fff; border-radius:var(--radius-sm); cursor:pointer;">
                  ✅ Cerrar
                </button>
              </div>
            </div>
          </div>
        `;
        modal.style.display = 'flex';
        this._cargarCumpleanosEnPerfil(nick);
        this._cargarRadarEnPerfil(nick);
        this._cargarMisionEnPerfil(nick);
        return;
      }

      const isDevPrompt = options.isDevPrompt || false;
      const reasonMsg = options.reason || 'Ingresa tus credenciales del Club Amigos Jugones para identificarte y desbloquear las funciones de miembro.';

      modal.innerHTML = `
        <div class="card glow" style="width:100%; max-width:440px; position:relative; padding:28px; border: 1px solid rgba(168, 85, 247, 0.5); background: linear-gradient(145deg, #111128 0%, #0d0d1e 100%); border-radius: var(--radius-lg); box-shadow: 0 10px 40px rgba(0,0,0,0.7), 0 0 30px rgba(124, 58, 237, 0.25);">
          
          <button onclick="AuthManager.closeModal()" style="position:absolute; top:16px; right:16px; background:none; border:none; color:var(--text-dim); font-size:1.3rem; cursor:pointer; padding:4px;" title="Cerrar">✕</button>
          
          <div style="text-align:center; margin-bottom:14px;">
            <div style="font-size:2.5rem; margin-bottom:4px; filter: drop-shadow(0 0 12px rgba(236, 72, 153, 0.5));">🎲</div>
            <h2 style="font-size:1.35rem; color:var(--text); margin-bottom:2px; font-weight:800; letter-spacing:-0.5px;">Acceso de Miembros</h2>
            <div style="font-size:0.75rem; color:var(--accent-light); font-weight:600; text-transform:uppercase; letter-spacing:1px;">Club Amigos Jugones</div>
          </div>

          <!-- Aclaración: Autenticación por Única Vez -->
          <div style="background: rgba(124, 58, 237, 0.12); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: var(--radius-sm); padding: 10px 12px; margin-bottom: 16px; font-size: 0.76rem; color: var(--text-dim); line-height: 1.45;">
            <strong style="color: var(--accent-light); display: flex; align-items: center; gap: 4px; margin-bottom: 2px;">
              <span>🛡️</span> Autenticación por Única Vez
            </strong>
            Al identificarte, el navegador guarda tu credencial segura de miembro. No tendrás que volver a ingresar tus datos ni depender de cambios de clave para usar los juegos y formularios comunitarios.
          </div>

          <p style="font-size:0.78rem; color:var(--text-dim); text-align:center; line-height:1.4; margin-bottom:16px;">
            ${reasonMsg}
          </p>

          <!-- Formulario Directo -->
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label style="font-size:0.75rem; color:var(--text-dim); font-weight:600; margin-bottom:4px; display:block;">📱 Número de Teléfono (WhatsApp)</label>
              <input type="tel" id="aj-auth-phone" placeholder="+569..." style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid var(--border); border-radius:var(--radius-sm); color:var(--text); font-size:0.85rem; outline:none;" />
            </div>

            <div>
              <label style="font-size:0.75rem; color:var(--text-dim); font-weight:600; margin-bottom:4px; display:block;">🎮 Nick de Jugador</label>
              <input type="text" id="aj-auth-nick" placeholder="Tu apodo en el grupo" style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid var(--border); border-radius:var(--radius-sm); color:var(--text); font-size:0.85rem; outline:none;" />
            </div>

            <div>
              <label style="font-size:0.75rem; color:var(--text-dim); font-weight:600; margin-bottom:4px; display:block;">🔑 Clave Semanal del Grupo</label>
              <input type="password" id="aj-auth-key" placeholder="Consulta la clave en el grupo de WhatsApp" style="width:100%; padding:10px 12px; background:rgba(255,255,255,0.04); border:1px solid var(--border); border-radius:var(--radius-sm); color:var(--text); font-size:0.85rem; outline:none;" />
            </div>

            <div id="aj-auth-error" style="display:none; color:var(--red); font-size:0.75rem; background:rgba(239, 68, 68, 0.12); padding:8px 10px; border-radius:var(--radius-sm); border:1px solid rgba(239, 68, 68, 0.3);"></div>

            <button id="aj-auth-submit-btn" onclick="AuthManager.handleModalSubmit()" class="arcade-start-btn" style="width:100%; padding:12px; font-size:0.9rem; font-weight:800; text-transform:uppercase; margin-top:4px; background:linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color:white; border:none; border-radius:var(--radius-sm); cursor:pointer; letter-spacing:0.5px; transition:all 0.2s ease;">
              Verificar y Entrar 🚀
            </button>
          </div>

        </div>
      `;
      modal.style.display = 'flex';
    }

    closeModal() {
      const modal = document.getElementById('aj-auth-modal');
      if (modal) modal.style.display = 'none';
    }

    async handleModalSubmit() {
      const phoneInput = document.getElementById('aj-auth-phone');
      const nickInput = document.getElementById('aj-auth-nick');
      const keyInput = document.getElementById('aj-auth-key');
      const errorDiv = document.getElementById('aj-auth-error');
      const btn = document.getElementById('aj-auth-submit-btn');

      const phone = phoneInput ? phoneInput.value.trim() : '';
      const nick = nickInput ? nickInput.value.trim() : '';
      const key = keyInput ? keyInput.value.trim() : '';

      if (!phone || !key) {
        if (errorDiv) {
          errorDiv.textContent = 'Por favor ingresa tu teléfono y la clave.';
          errorDiv.style.display = 'block';
        }
        return;
      }

      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Verificando... ⏳';
      }

      const res = await this.loginWithCredentials(phone, nick, key);

      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Verificar y Entrar 🚀';
      }

      if (!res.ok) {
        if (errorDiv) {
          let msg = res.message || 'Error al validar credenciales.';
          // Enriquecer mensaje para límite de dispositivos
          if (res.error === 'limite_dispositivos_alcanzado') {
            errorDiv.innerHTML = `
              ${msg}
              ${res.sugerir_crear_privada ? `<br><br><button onclick="AuthManager.closeModal(); AuthManager.abrirModalCrearPassword();" style="background:linear-gradient(135deg,#7c3aed,#ec4899); color:#fff; border:none; border-radius:6px; padding:7px 12px; font-size:0.72rem; font-weight:700; cursor:pointer; margin-top:4px;">🔒 Crear Contraseña Privada</button>` : ''}
            `;
          } else {
            errorDiv.textContent = msg;
          }
          errorDiv.style.display = 'block';
        }
      }
    }

    _escaparHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }


  } // fin class AuthManagerClass

  // Instancia Global
  window.AuthManager = new AuthManagerClass();
  window.cumpleanosAbrirModal = () => window.AuthManager && window.AuthManager.abrirModalCumpleanos();
  window.mercadoAbrirModal = () => window.AuthManager && window.AuthManager.abrirModalMercado();
  window.radarAbrirModal = () => window.AuthManager && window.AuthManager.abrirModalRadar();
  window.ghostRedAbrirModal = () => window.AuthManager && window.AuthManager.abrirGhostRed();

})(window);

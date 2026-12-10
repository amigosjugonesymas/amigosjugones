/* ═══════════════════════════════════════════════════════
   JUNTAS & PARTIDAS COMUNITARIAS
   ═══════════════════════════════════════════════════════ */

function renderJuntas(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const nick = isAuth ? window.AuthManager.getNick() : null;

  // ── Wrapper no-scroll exclusivo para Desktop (> 768px) ──────────────────
  if (window.innerWidth > 768) {
    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.height = '100vh';
    el.style.overflow = 'hidden';
    el.style.padding = '0';
    el.style.boxSizing = 'border-box';
  } else {
    el.style.display = 'block';
    el.style.height = 'auto';
    el.style.maxHeight = 'none';
    el.style.overflow = 'visible';
    el.style.padding = '0';
    el.style.boxSizing = 'border-box';
  }

  el.innerHTML = `
    <!-- TOP BAR JUNTAS -->
    <div class="juntas-topbar">
      <div class="juntas-topbar-left">
        <span style="font-size:1.4rem;">🎲</span>
        <span class="juntas-topbar-title">Juntas &amp; Partidas</span>
        <span class="juntas-badge-live">EN VIVO</span>
      </div>
      <div class="juntas-topbar-right">
        ${isAuth
      ? `<button id="btn-proponer-junta" class="juntas-btn-proponer" onclick="juntasAbrirModalNueva()">
              ＋ Proponer Junta
             </button>`
      : `<button class="juntas-btn-login" onclick="AuthManager.showModal({ reason: 'Identifícate para proponer o anotarte en juntas.' })">
              🔐 Entrar
             </button>`
    }
      </div>
    </div>

    <!-- SUBTÍTULO -->
    <div class="juntas-subtitle">
      Partidas autogestionadas por la comunidad · Anótate con un click · Coordina por WhatsApp
    </div>

    <!-- LISTA SCROLLABLE -->
    <div id="juntas-list" class="juntas-list">
      <div class="juntas-loading">
        <div class="spinner" style="width:32px;height:32px;"></div>
        <span>Cargando mesas...</span>
      </div>
    </div>

    <!-- MODAL NUEVA JUNTA -->
    <div id="modal-nueva-junta" class="juntas-modal-overlay" style="display:none;" onclick="juntasCerrarModalNueva(event)">
      <div class="juntas-modal" onclick="event.stopPropagation()">
        <div class="juntas-modal-header">
          <span>🎲 Proponer Nueva Junta</span>
          <button class="juntas-modal-close" onclick="juntasCerrarModalNueva()">✕</button>
        </div>
        <div class="juntas-modal-body">
          <div class="juntas-form-group">
            <label>Juego *</label>
            <input id="junta-juego" type="text" placeholder="Ej: Catan, Terraforming Mars..." class="juntas-input" maxlength="80">
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div class="juntas-form-group">
              <label>Fecha *</label>
              <input id="junta-fecha" type="date" class="juntas-input" style="color-scheme:dark;">
            </div>
            <div class="juntas-form-group">
              <label>Hora</label>
              <input id="junta-hora" type="time" class="juntas-input" style="color-scheme:dark;">
            </div>
          </div>
          <div class="juntas-form-group">
            <label>Lugar / Dirección *</label>
            <input id="junta-lugar" type="text" placeholder="Ej: Casa de Juanito, calle X" class="juntas-input" maxlength="120">
          </div>
          <div class="juntas-form-group">
            <label>Comuna / Sector</label>
            <input id="junta-comuna" type="text" placeholder="Ej: Las Condes, Santiago Centro..." class="juntas-input" maxlength="60">
          </div>
          <div class="juntas-form-group">
            <label>Cupos totales (incluido tú)</label>
            <select id="junta-cupos" class="juntas-input juntas-select">
              ${[2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}"${n === 4 ? ' selected' : ''}>${n} jugadores</option>`).join('')}
            </select>
          </div>
          <div class="juntas-form-group">
            <label>WhatsApp de contacto <span style="font-size:0.7rem;color:var(--text-dim);font-weight:400;">(pre-llenado desde tu sesión)</span></label>
            <input id="junta-whatsapp" type="text" placeholder="+569 XXXX XXXX" class="juntas-input" maxlength="20" value="${(AuthManager.getUser() && AuthManager.getUser().phone) ? AuthManager.getUser().phone : ''}">
          </div>
          <div class="juntas-form-group">
            <label>Notas adicionales</label>
            <textarea id="junta-notas" placeholder="Traer fichas, llevar algo de tomar..." class="juntas-input juntas-textarea" maxlength="300"></textarea>
          </div>
          <div id="junta-form-error" class="juntas-form-error" style="display:none;"></div>
          <button id="btn-crear-junta" class="juntas-btn-submit" onclick="juntasCrear()">
            🎲 Publicar Mesa
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL TOAST -->
    <div id="juntas-toast" class="juntas-toast" style="display:none;"></div>
  `;

  // Cargar juntas desde la API
  juntasCargarLista(nick);
}

// ── Carga la lista desde /api/juntas con fallback resiliente a juntas.json ───
function juntasCargarLista(nick) {
  const container = document.getElementById('juntas-list');
  if (!container) return;

  fetch('/api/juntas?v=' + Date.now())
    .then(r => {
      const ct = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok || !ct.includes('application/json')) {
        // Fallback para servidor estático o GitHub Pages Jamstack
        return fetch('juntas.json?v=' + Date.now()).then(r2 => {
          if (!r2.ok) throw new Error('No se pudo obtener juntas.json');
          return r2.json();
        });
      }
      return r.json();
    })
    .then(data => {
      if (!data.ok) throw new Error(data.error || 'Error desconocido');
      juntasRenderLista(container, data.juntas || [], nick);
    })
    .catch(err => {
      // Reintento final de seguridad con juntas.json local
      fetch('juntas.json?v=' + Date.now())
        .then(r3 => r3.json())
        .then(data3 => {
          if (data3 && data3.ok) {
            juntasRenderLista(container, data3.juntas || [], nick);
          } else {
            throw new Error('Fallback vacío');
          }
        })
        .catch(() => {
          container.innerHTML = `
            <div class="juntas-empty">
              <div style="font-size:2.5rem;margin-bottom:8px;">⚠️</div>
              <div style="color:var(--text-dim)">No se pudo cargar las mesas.</div>
              <div style="font-size:0.75rem;color:var(--text-faint);margin-top:4px;">${err.message}</div>
              <button onclick="juntasCargarLista(window._juntasNick)" style="margin-top:12px;padding:8px 18px;background:rgba(124,58,237,0.2);border:1px solid rgba(124,58,237,0.4);border-radius:8px;color:var(--text);cursor:pointer;">🔄 Reintentar</button>
            </div>`;
        });
    });
  window._juntasNick = nick;
}

// ── Parser de fechas para ordenar cronológicamente ──────────────────────────
function juntasParseFecha(fechaStr, horaStr) {
  if (!fechaStr) return 9999999999999;
  const m = String(fechaStr).match(/(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/);
  let day = 1, month = 1, year = 2026;
  if (m) {
    day = parseInt(m[1], 10);
    month = parseInt(m[2], 10) - 1;
    if (m[3]) {
      year = parseInt(m[3], 10);
      if (year < 100) year += 2000;
    } else {
      year = 2026;
    }
  }
  let hour = 0, minute = 0;
  if (horaStr) {
    const hm = String(horaStr).match(/(\d{1,2}):(\d{2})/);
    if (hm) {
      hour = parseInt(hm[1], 10);
      minute = parseInt(hm[2], 10);
    }
  }
  return new Date(year, month, day, hour, minute).getTime();
}

// ── Renderiza las tarjetas de junta ──────────────────────────────────────────
function juntasRenderLista(container, juntas, nick) {
  if (!juntas.length) {
    container.innerHTML = `
      <div class="juntas-empty">
        <div style="font-size:2.8rem;margin-bottom:10px;filter:drop-shadow(0 0 14px rgba(124,58,237,0.4));">🎲</div>
        <div style="font-size:1.05rem;font-weight:700;color:var(--text);margin-bottom:6px;">No hay mesas activas</div>
        <div style="color:var(--text-dim);font-size:0.85rem;">¡Sé el primero en proponer una junta!</div>
      </div>`;
    return;
  }

  // Orden cronológico: desde la fecha más cercana a la más lejana
  const ordenadas = [...juntas].sort((a, b) => {
    return juntasParseFecha(a.fecha, a.hora) - juntasParseFecha(b.fecha, b.hora);
  });

  const abiertas = ordenadas.filter(j => j.estado === 'Abierta');
  const otras = ordenadas.filter(j => j.estado !== 'Abierta');

  let html = '';

  if (abiertas.length) {
    html += `<div class="juntas-section-label">🟢 Mesas Abiertas (${abiertas.length})</div>`;
    html += `<div class="juntas-grid">${abiertas.map(j => juntasCardHTML(j, nick)).join('')}</div>`;
  }

  if (otras.length) {
    html += `<div class="juntas-section-label" style="margin-top:16px;">⏸ Cerradas / Canceladas (${otras.length})</div>`;
    html += `<div class="juntas-grid">${otras.map(j => juntasCardHTML(j, nick)).join('')}</div>`;
  }

  container.innerHTML = html;
}

// ── Genera el HTML de una tarjeta de junta compacta ─────────────────────────
function juntasCardHTML(j, nick) {
  const abierta = j.estado === 'Abierta';
  const cancelada = j.estado === 'Cancelada';
  const completa = j.estado === 'Completada';
  const cuposUsados = (j.cupos_totales - j.cupos_disponibles);
  const yaAnotado = nick && j.anotados.some(a => a.nick.toLowerCase() === nick.toLowerCase());
  const esOrg = nick && j.organizador_nick.toLowerCase() === nick.toLowerCase();

  // Slots visuales compactos estilo chips
  const slotsHTML = Array.from({ length: j.cupos_totales }, (_, i) => {
    const anotado = j.anotados[i];
    if (anotado) {
      const isAnf = anotado.es_anfitrion;
      return `<div class="junta-slot junta-slot--ocupado" title="${escapeHtml(anotado.nick)}${isAnf ? ' (anfitrión)' : ''}">
        <span class="junta-slot-ico">${isAnf ? '👑' : '👤'}</span>
        <span class="junta-slot-nick">${escapeHtml(anotado.nick.length > 9 ? anotado.nick.slice(0, 8) + '…' : anotado.nick)}</span>
      </div>`;
    } else {
      return `<div class="junta-slot junta-slot--libre"><span class="junta-slot-ico" style="opacity:0.45;">🪑</span><span class="junta-slot-nick">libre</span></div>`;
    }
  }).join('');

  // Estado badge
  const estadoBadge = abierta
    ? `<span class="junta-badge junta-badge--abierta">🟢 Abierta</span>`
    : completa
      ? `<span class="junta-badge junta-badge--completa">🔴 Completa</span>`
      : `<span class="junta-badge junta-badge--cancelada">❌ Cancelada</span>`;

  // Botón de acción compacto
  let actionBtn = '';
  if (nick && abierta && !yaAnotado && !esOrg) {
    actionBtn = `<button class="junta-action-btn junta-action-btn--unirse" onclick="juntasUnirse(${j.id})">
      ＋ Anotarme
    </button>`;
  } else if (nick && yaAnotado && !esOrg) {
    actionBtn = `<button class="junta-action-btn junta-action-btn--bajarse" onclick="juntasBajarse(${j.id})">
      Bajarme
    </button>`;
  } else if (esOrg && !cancelada) {
    actionBtn = `<button class="junta-action-btn junta-action-btn--cancelar" onclick="juntasCancelar(${j.id})">
      🗑 Cancelar
    </button>`;
  } else if (!nick) {
    actionBtn = `<button class="junta-action-btn junta-action-btn--login" onclick="AuthManager.showModal({ reason: 'Identifícate para anotarte en mesas.' })">
      🔐 Entrar
    </button>`;
  }

  return `
    <div class="junta-card${cancelada ? ' junta-card--cancelada' : ''}${completa ? ' junta-card--completa' : ''}" id="junta-card-${j.id}">
      <div class="junta-card-header">
        <div class="junta-card-game">
          <span class="junta-game-icon">🎲</span>
          <span class="junta-game-name">${escapeHtml(j.juego)}</span>
        </div>
        ${estadoBadge}
      </div>

      <div class="junta-card-meta">
        <div class="junta-meta-row">
          <span class="junta-meta-item">
            <span class="junta-meta-icon">📅</span>
            <strong>${escapeHtml(j.fecha)}</strong>${j.hora ? ' · ' + escapeHtml(j.hora) : ''}
          </span>
          <span class="junta-meta-item">
            <span class="junta-meta-icon">📍</span>
            <span>${escapeHtml(j.lugar)}${j.comuna_sector ? ' (' + escapeHtml(j.comuna_sector) + ')' : ''}</span>
          </span>
        </div>
        ${j.descripcion_notas ? `
        <div class="junta-meta-item junta-meta-notas">
          <span class="junta-meta-icon">📝</span>
          <span>${escapeHtml(j.descripcion_notas)}</span>
        </div>` : ''}
      </div>

      <!-- Slots compactos -->
      <div class="junta-slots-wrapper">
        <div class="junta-slots-label">
          <span>Cupos</span>
          <span class="junta-cupos-counter">${cuposUsados}/${j.cupos_totales}</span>
        </div>
        <div class="junta-slots">${slotsHTML}</div>
      </div>

      <!-- Footer: org + WhatsApp + acción -->
      <div class="junta-card-footer">
        <div class="junta-org">
          <span style="opacity:0.6;font-size:0.68rem;">Organiza:</span>
          <span class="junta-org-nick">👑 ${escapeHtml(j.organizador_nick)}</span>
          ${j.organizador_whatsapp
      ? `<a href="https://wa.me/${j.organizador_whatsapp.replace(/\D/g, '').replace(/^0/, '56')}" target="_blank" class="junta-wa-link" title="Coordinar por WhatsApp">💬</a>`
      : ''}
        </div>
        ${actionBtn}
      </div>
    </div>`;
}

// ── Anotarse en una junta ─────────────────────────────────────────────────────
window.juntasUnirse = function (juntaId) {
  const nick = window.AuthManager && window.AuthManager.getNick();
  if (!nick) { AuthManager.showModal({ reason: 'Identifícate para anotarte.' }); return; }

  fetch('/api/juntas/unirse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ junta_id: juntaId, nick })
  })
    .then(r => r.json())
    .then(res => {
      if (res.ok) {
        juntasToast('✅ ¡Te anotaste en la mesa!');
        juntasCargarLista(nick);
      } else {
        juntasToast('⚠️ ' + (res.error || 'No se pudo anotar'), true);
      }
    })
    .catch(() => juntasToast('❌ Error de red', true));
};

// ── Bajarse de una junta ──────────────────────────────────────────────────────
window.juntasBajarse = function (juntaId) {
  const nick = window.AuthManager && window.AuthManager.getNick();
  if (!nick) return;

  if (!confirm('¿Seguro que quieres bajarte de esta mesa?')) return;

  fetch('/api/juntas/bajarse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ junta_id: juntaId, nick })
  })
    .then(r => r.json())
    .then(res => {
      if (res.ok) {
        juntasToast('👋 Te bajaste de la mesa');
        juntasCargarLista(nick);
      } else {
        juntasToast('⚠️ ' + (res.error || 'Error'), true);
      }
    })
    .catch(() => juntasToast('❌ Error de red', true));
};

// ── Cancelar una junta (solo organizador) ─────────────────────────────────────
window.juntasCancelar = function (juntaId) {
  const nick = window.AuthManager && window.AuthManager.getNick();
  if (!nick) return;

  if (!confirm('¿Seguro que quieres CANCELAR esta junta? Se notificará a todos los anotados.')) return;

  fetch('/api/juntas/cancelar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ junta_id: juntaId, nick })
  })
    .then(r => r.json())
    .then(res => {
      if (res.ok) {
        juntasToast('🗑 Junta cancelada');
        juntasCargarLista(nick);
      } else {
        juntasToast('⚠️ ' + (res.error || 'Error'), true);
      }
    })
    .catch(() => juntasToast('❌ Error de red', true));
};

// ── Abrir/cerrar modal de nueva junta ────────────────────────────────────────
window.juntasAbrirModalNueva = function () {
  const m = document.getElementById('modal-nueva-junta');
  if (m) { m.style.display = 'flex'; setTimeout(() => m.classList.add('juntas-modal-visible'), 10); }
};

window.juntasCerrarModalNueva = function (event) {
  if (event && event.target !== document.getElementById('modal-nueva-junta')) return;
  const m = document.getElementById('modal-nueva-junta');
  if (m) { m.classList.remove('juntas-modal-visible'); setTimeout(() => m.style.display = 'none', 200); }
};

// ── Crear nueva junta ─────────────────────────────────────────────────────────
window.juntasCrear = function () {
  const nick = window.AuthManager && window.AuthManager.getNick();
  if (!nick) return;

  const juego = document.getElementById('junta-juego').value.trim();
  const fechaRaw = document.getElementById('junta-fecha').value.trim(); // YYYY-MM-DD
  const hora = document.getElementById('junta-hora').value.trim();
  const lugar = document.getElementById('junta-lugar').value.trim();
  const comuna = document.getElementById('junta-comuna').value.trim();
  const cupos = parseInt(document.getElementById('junta-cupos').value);
  const wp = document.getElementById('junta-whatsapp').value.trim();
  const notas = document.getElementById('junta-notas').value.trim();
  const errEl = document.getElementById('junta-form-error');

  if (!juego || !fechaRaw || !lugar) {
    errEl.textContent = '⚠️ Juego, fecha y lugar son obligatorios.';
    errEl.style.display = 'block';
    return;
  }

  // Convertir YYYY-MM-DD a formato legible "Lunes 22/10"
  const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const mesesCortos = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const dtParts = fechaRaw.split('-');
  const dtObj = new Date(parseInt(dtParts[0]), parseInt(dtParts[1]) - 1, parseInt(dtParts[2]));
  const diaNombre = diasSemana[dtObj.getDay()];
  const fecha = `${diaNombre} ${dtParts[2]}/${dtParts[1]}`;
  errEl.style.display = 'none';

  const btn = document.getElementById('btn-crear-junta');
  if (btn) btn.disabled = true;

  fetch('/api/juntas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      juego, fecha, hora, lugar,
      comuna_sector: comuna,
      cupos_totales: cupos,
      organizador_nick: nick,
      organizador_whatsapp: wp,
      descripcion_notas: notas
    })
  })
    .then(r => r.json())
    .then(res => {
      if (btn) btn.disabled = false;
      if (res.ok) {
        // Cerrar modal sin esperar evento
        const m = document.getElementById('modal-nueva-junta');
        if (m) { m.classList.remove('juntas-modal-visible'); m.style.display = 'none'; }
        juntasToast('🎲 ¡Mesa publicada! Ya estás anotado como anfitrión.');
        juntasCargarLista(nick);
      } else {
        if (errEl) { errEl.textContent = '⚠️ ' + (res.error || 'Error al crear'); errEl.style.display = 'block'; }
      }
    })
    .catch(() => {
      if (btn) btn.disabled = false;
      if (errEl) { errEl.textContent = '❌ Error de red. ¿El servidor está activo?'; errEl.style.display = 'block'; }
    });
};

// ── Toast de feedback ─────────────────────────────────────────────────────────
function juntasToast(msg, isError = false) {
  const t = document.getElementById('juntas-toast');
  if (!t) return;
  t.textContent = msg;
  t.style.display = 'block';
  t.style.background = isError ? 'rgba(239,68,68,0.9)' : 'rgba(16,185,129,0.9)';
  t.classList.add('juntas-toast-visible');
  setTimeout(() => { t.classList.remove('juntas-toast-visible'); setTimeout(() => t.style.display = 'none', 300); }, 3000);
}


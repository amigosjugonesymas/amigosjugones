/**
 * AMIGOS JUGONES — DARKPOOL (Pujas silenciosas en 5 rondas)
 * Mobile-first, sin mostrar escalones ocultos ni datos privados de otros jugadores.
 */
'use strict';

(function (window, document) {
  const state = {
    data: null,
    selectedNodoId: 'carmesi',
    escalones: 1,
    submitting: false,
    loading: false,
    pollTimer: null
  };

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function apiUrl(path) {
    if (window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function') {
      return window.AJ_CONFIG.apiUrl(path);
    }
    return path;
  }

  function getSession() {
    if (window.AuthManager && typeof window.AuthManager.loadSession === 'function') {
      return window.AuthManager.session || window.AuthManager.loadSession();
    }
    return null;
  }

  function getRealToken() {
    const s = getSession();
    const tok = s && (s.session_token || s.token);
    if (!tok || tok.startsWith('sqlite_') || tok.startsWith('dev_token_')) return '';
    return tok;
  }

  function showToast(msg, isError) {
    const box = document.getElementById('dp-toast');
    if (!box) return;
    box.textContent = msg;
    box.className = 'dp-toast ' + (isError ? 'dp-toast-err' : 'dp-toast-ok');
    box.style.display = 'block';
    clearTimeout(box._t);
    box._t = setTimeout(() => { box.style.display = 'none'; }, 4200);
  }

  async function cargarEstado() {
    if (state.loading) return;
    state.loading = true;
    try {
      const headers = {};
      const tok = getRealToken();
      if (tok) headers['Authorization'] = 'Bearer ' + tok;

      const res = await fetch(apiUrl('/api/darkpool/estado'), { headers });
      const data = await res.json();
      if (data && data.ok) {
        state.data = data;
        if (!data.nodos.some(n => n.nodo_id === state.selectedNodoId) && data.nodos.length) {
          state.selectedNodoId = data.nodos[0].nodo_id;
        }
        render();
      }
    } catch (e) {
      console.warn('[DARKPOOL] Error cargando estado:', e);
    } finally {
      state.loading = false;
    }
  }

  function getNodoTheme(nodoId, apiColor) {
    const map = {
      carmesi: {
        color: '#f43f5e',
        border: 'rgba(244, 63, 94, 0.52)',
        glow: 'rgba(244, 63, 94, 0.45)',
        text: '#fda4af',
        bg: 'linear-gradient(175deg, rgba(65, 12, 26, 0.72) 0%, rgba(16, 7, 14, 0.96) 100%)'
      },
      cian: {
        color: '#22d3ee',
        border: 'rgba(34, 211, 238, 0.52)',
        glow: 'rgba(34, 211, 238, 0.42)',
        text: '#67e8f9',
        bg: 'linear-gradient(175deg, rgba(10, 48, 62, 0.72) 0%, rgba(6, 15, 22, 0.96) 100%)'
      },
      ambar: {
        color: '#fbbf24',
        border: 'rgba(245, 158, 11, 0.55)',
        glow: 'rgba(245, 158, 11, 0.42)',
        text: '#fcd34d',
        bg: 'linear-gradient(175deg, rgba(72, 48, 10, 0.72) 0%, rgba(20, 14, 5, 0.96) 100%)'
      },
      violeta: {
        color: '#c084fc',
        border: 'rgba(168, 85, 247, 0.55)',
        glow: 'rgba(168, 85, 247, 0.45)',
        text: '#d8b4fe',
        bg: 'linear-gradient(175deg, rgba(46, 16, 76, 0.72) 0%, rgba(13, 8, 24, 0.96) 100%)'
      },
      negro: {
        color: '#e2e8f0',
        border: 'rgba(226, 232, 240, 0.52)',
        glow: 'rgba(226, 232, 240, 0.35)',
        text: '#f1f5f9',
        bg: 'linear-gradient(175deg, rgba(24, 26, 36, 0.85) 0%, rgba(5, 6, 10, 0.98) 100%)'
      }
    };
    return map[nodoId] || {
      color: apiColor || '#38bdf8',
      border: 'rgba(56, 189, 248, 0.5)',
      glow: 'rgba(56, 189, 248, 0.4)',
      text: '#bae6fd',
      bg: 'linear-gradient(175deg, rgba(16, 24, 48, 0.78) 0%, rgba(8, 10, 20, 0.96) 100%)'
    };
  }

  function getNodoIconSvg(nodoId) {
    switch (nodoId) {
      case 'carmesi':
        return `<svg viewBox="0 0 64 64" fill="none" stroke="#fb7185" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true">
          <polygon points="18,14 46,14 58,28 32,54 6,28" fill="rgba(244,63,94,0.14)"/>
          <polyline points="6,28 58,28"/>
          <polyline points="18,14 24,28 32,54 40,28 46,14"/>
          <polyline points="24,28 32,14 40,28"/>
        </svg>`;
      case 'cian':
        return `<svg viewBox="0 0 64 64" fill="none" stroke="#22d3ee" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true">
          <polygon points="32,8 54,20 54,44 32,56 10,44 10,20" fill="rgba(34,211,238,0.10)"/>
          <polygon points="32,18 44,25 44,39 32,46 20,39 20,25" fill="#22d3ee" stroke="#a5f3fc" stroke-width="1.5"/>
        </svg>`;
      case 'ambar':
        return `<svg viewBox="0 0 64 64" fill="none" stroke="#fbbf24" stroke-width="3.2" stroke-linejoin="round" aria-hidden="true">
          <polygon points="32,10 56,50 8,50" fill="rgba(251,191,36,0.12)"/>
        </svg>`;
      case 'violeta':
        return `<svg viewBox="0 0 64 64" fill="none" stroke="#c084fc" stroke-width="2.5" aria-hidden="true">
          <circle cx="32" cy="32" r="22" stroke-opacity="0.7"/>
          <circle cx="32" cy="32" r="14" stroke-opacity="0.9"/>
          <circle cx="32" cy="32" r="6" fill="rgba(192,132,252,0.28)" stroke="#e9d5ff"/>
          <circle cx="14" cy="20" r="3" fill="#e9d5ff" stroke="none"/>
          <circle cx="48" cy="46" r="2.6" fill="#e9d5ff" stroke="none"/>
        </svg>`;
      case 'negro':
      default:
        return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="rgba(0,0,0,0.65)" stroke="rgba(226,232,240,0.35)" stroke-width="1.5"/>
          <path d="M32 14c10 0 18 8 18 18s-8 18-18 18" stroke="#f1f5f9" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M32 50c-10 0-18-8-18-18s8-18 18-18" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M32 20c7 0 12 5 12 12s-5 12-12 12" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M32 44c-7 0-12-5-12-12s5-12 12-12" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
          <circle cx="32" cy="32" r="5" fill="#020617" stroke="#f8fafc" stroke-width="2"/>
        </svg>`;
    }
  }

  function renderTendenciaBadge(tendencia) {
    if (tendencia === 'subio') return '<span class="dp-trend dp-up">▲ SUBIÓ</span>';
    if (tendencia === 'bajo') return '<span class="dp-trend dp-down">▼ BAJÓ</span>';
    return '<span class="dp-trend dp-flat">— ESTABLE</span>';
  }

  function renderNodos(data) {
    const grid = document.getElementById('dp-nodos-grid');
    if (!grid) return;
    const misResumen = data.mis_resumen || {};
    grid.classList.toggle('dp-has-selection', data.estado === 'abierta');

    grid.innerHTML = (data.nodos || []).map(n => {
      const isNegro = n.nodo_id === 'negro';
      const selected = n.nodo_id === state.selectedNodoId && data.estado === 'abierta';
      const mio = misResumen[n.nodo_id];
      const mioPill = mio
        ? `<span class="dp-nodo-mio-pill" title="${mio.puntos_gastados} PTS">📌 ${mio.escalones} esc.</span>`
        : '';
      const topRight = selected
        ? '<span class="dp-selected-badge">✓ Elegido</span>'
        : mioPill;

      const theme = getNodoTheme(n.nodo_id, n.color);
      const rawName = String(n.nombre || n.nodo_id || '');
      const parts = rawName.trim().split(/\s+/);
      const kicker = parts.length > 1 ? parts[0] : 'NODO';
      const mainName = parts.length > 1 ? parts.slice(1).join(' ') : rawName;
      const cornerArrow = n.tendencia === 'subio'
        ? '<span class="dp-corner-arrow up" aria-hidden="true">↗</span>'
        : (n.tendencia === 'bajo' ? '<span class="dp-corner-arrow down" aria-hidden="true">↘</span>' : '');

      return `
        <button type="button"
                class="dp-nodo-card ${selected ? 'dp-nodo-selected' : ''} ${isNegro ? 'dp-nodo-negro' : ''}"
                data-nodo="${esc(n.nodo_id)}"
                style="--nodo-color: ${esc(theme.color)}; --nodo-border: ${esc(theme.border)}; --nodo-glow: ${esc(theme.glow)}; --nodo-text: ${esc(theme.text)}; background-image: ${theme.bg};">
          <div class="dp-card-top">
            <span class="dp-nodo-pos">#${Number(n.orden_actual) || '-'}</span>
            ${topRight}
          </div>
          ${selected && mioPill ? `<div style="position:relative;z-index:1;margin-top:4px;">${mioPill}</div>` : ''}
          <div class="dp-card-icon">
            ${getNodoIconSvg(n.nodo_id)}
          </div>
          <div class="dp-card-title-wrap">
            <span class="dp-card-kicker">${esc(kicker)}</span>
            <span class="dp-card-name-main">${esc(mainName)}</span>
          </div>
          <div class="dp-card-footer">
            ${renderTendenciaBadge(n.tendencia)}
            ${cornerArrow}
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.dp-nodo-card').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedNodoId = btn.getAttribute('data-nodo');
        renderNodos(state.data);
        renderPanelApuesta(state.data);
      });
    });
  }

  function renderPanelApuesta(data) {
    const panel = document.getElementById('dp-apuesta-panel');
    if (!panel) return;

    if (data.estado === 'liquidada') {
      panel.innerHTML = renderLiquidacionHtml(data);
      return;
    }

    const sesion = getSession();
    const tok = getRealToken();
    const nodo = (data.nodos || []).find(n => n.nodo_id === state.selectedNodoId) || (data.nodos || [])[0];
    const costoEsc = Number(data.costo_escalon_actual) || 5;
    const escVal = Math.max(1, parseInt(state.escalones, 10) || 1);
    const costoTotal = escVal * costoEsc;
    const saldo = data.mi_saldo !== null && data.mi_saldo !== undefined
      ? Number(data.mi_saldo)
      : (sesion && sesion.puntos !== undefined ? Number(sesion.puntos) : null);

    let authBlock = '';
    if (!sesion || !tok) {
      authBlock = `
        <div class="dp-auth-alert">
          <p>${!sesion ? 'Inicia sesión con tu cuenta del grupo para enviar órdenes al DARKPOOL.' : 'Tu sesión necesita renovarse para apostar con seguridad.'}</p>
          <button type="button" id="dp-btn-login" class="dp-btn-primary">🔐 Iniciar sesión</button>
        </div>
      `;
    } else {
      const sinSaldo = saldo !== null && costoTotal > saldo;
      const nodoTheme = getNodoTheme(nodo ? nodo.nodo_id : '', nodo ? nodo.color : '');
      const nodoNombre = nodo ? nodo.nombre : '';
      authBlock = `
        <div class="dp-bet-controls">
          <div class="dp-selected-row" style="border: 1.5px solid ${esc(nodoTheme.border)}; background: ${nodoTheme.bg}; box-shadow: 0 0 18px -6px ${esc(nodoTheme.glow)};">
            <span>Apostando en:</span>
            <strong style="color:${esc(nodoTheme.text)}; font-size:1.05rem; letter-spacing:0.02em; text-shadow:0 0 10px ${esc(nodoTheme.glow)};">● ${esc(nodoNombre)}</strong>
          </div>

          <div class="dp-quick-row">
            ${[1, 2, 5, 10].map(q => `
              <button type="button" class="dp-qbtn ${escVal === q ? 'active' : ''}" data-q="${q}">${q} esc.</button>
            `).join('')}
          </div>

          <div class="dp-input-row">
            <label for="dp-escalones-input">Cantidad de escalones en Ronda ${Number(data.seccion_actual)} (${costoEsc} PTS c/u)</label>
            <input id="dp-escalones-input" type="number" min="1" max="100000" step="1" value="${escVal}" inputmode="numeric">
          </div>

          <div class="dp-cost-summary">
            <div>
              <span class="dp-muted">Total a descontar</span>
              <div class="dp-total-pts">${costoTotal} PTS</div>
            </div>
            <div style="text-align:right;">
              <span class="dp-muted">Tu saldo</span>
              <div class="dp-saldo-pts">${saldo !== null ? saldo + ' PTS' : '—'}</div>
            </div>
          </div>

          <button type="button" id="dp-btn-apostar" class="dp-btn-primary" ${state.submitting || sinSaldo ? 'disabled' : ''}>
            ${state.submitting ? 'Enviando orden...' : (sinSaldo ? 'Saldo insuficiente' : `⚡ Apostar ${costoTotal} PTS en ${esc(nodoNombre)}`)}
          </button>
        </div>
      `;
    }

    panel.innerHTML = `
      <div class="dp-card-title">🎯 Enviar orden oculta</div>
      ${authBlock}
    `;

    const btnLogin = document.getElementById('dp-btn-login');
    if (btnLogin) {
      btnLogin.addEventListener('click', () => {
        if (window.AuthManager && typeof window.AuthManager.showModal === 'function') {
          window.AuthManager.showModal({ reason: 'Identifícate con tu cuenta de miembro para enviar órdenes al DARKPOOL.' });
        } else {
          showToast('Abre el menú superior para iniciar sesión.', true);
        }
      });
    }

    panel.querySelectorAll('.dp-qbtn').forEach(b => {
      b.addEventListener('click', () => {
        state.escalones = parseInt(b.getAttribute('data-q'), 10) || 1;
        renderPanelApuesta(state.data);
      });
    });

    const inp = document.getElementById('dp-escalones-input');
    if (inp) {
      inp.addEventListener('input', () => {
        const v = Math.max(1, parseInt(inp.value, 10) || 1);
        state.escalones = v;
        const totalEl = panel.querySelector('.dp-total-pts');
        const btnEl = document.getElementById('dp-btn-apostar');
        const newCost = v * costoEsc;
        if (totalEl) totalEl.textContent = newCost + ' PTS';
        if (btnEl) {
          const insufficient = saldo !== null && newCost > saldo;
          btnEl.disabled = state.submitting || insufficient;
          btnEl.textContent = insufficient ? 'Saldo insuficiente' : `⚡ Apostar ${newCost} PTS en ${nodo ? nodo.nombre : ''}`;
        }
      });
    }

    const btnBet = document.getElementById('dp-btn-apostar');
    if (btnBet) {
      btnBet.addEventListener('click', enviarApuesta);
    }
  }

  function renderLiquidacionHtml(data) {
    const liq = data.liquidacion || {};
    const ganadores = liq.ganadores || [];
    const listaHtml = ganadores.length
      ? ganadores.map(g => `
          <div class="dp-win-row">
            <span>🏆 ${esc(g.nick)}</span>
            <strong>+${Number(g.premio)} PTS</strong>
          </div>
        `).join('')
      : '<p class="dp-muted">Nadie apostó al nodo ganador hoy. El pozo quedó desierto en el DARKPOOL.</p>';

    return `
      <div class="dp-card-title">🏁 Jornada Liquidada</div>
      <div class="dp-liq-banner">
        <div>Nodo(s) ganador(es): <strong>${esc(liq.nodo_ganador || '—')}</strong></div>
        <div>Premio total repartido: <strong>${Number(liq.premio_final || 0)} PTS</strong></div>
      </div>
      <div class="dp-win-list">${listaHtml}</div>
    `;
  }

  function getEventoTheme(tipo) {
    const t = String(tipo || '').toLowerCase();
    if (t.includes('sobrecarga')) {
      return {
        border: 'rgba(245, 158, 11, 0.55)',
        glow: 'rgba(245, 158, 11, 0.45)',
        text: '#fcd34d',
        bg: 'linear-gradient(165deg, rgba(72, 42, 8, 0.72) 0%, rgba(16, 10, 4, 0.96) 100%)',
        svg: '<svg viewBox="0 0 32 32" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="18 3 7 18 16 18 14 29 25 14 16 14 18 3" fill="rgba(251,191,36,0.18)"/></svg>'
      };
    }
    if (t.includes('corto')) {
      return {
        border: 'rgba(244, 63, 94, 0.55)',
        glow: 'rgba(244, 63, 94, 0.45)',
        text: '#fda4af',
        bg: 'linear-gradient(165deg, rgba(65, 10, 24, 0.72) 0%, rgba(16, 6, 10, 0.96) 100%)',
        svg: '<svg viewBox="0 0 32 32" fill="none" stroke="#fb7185" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16h6l3-6 4 12 3-6h8"/><circle cx="16" cy="16" r="12" stroke-opacity="0.35" stroke-dasharray="3 3"/></svg>'
      };
    }
    if (t.includes('interferencia')) {
      return {
        border: 'rgba(34, 211, 238, 0.55)',
        glow: 'rgba(34, 211, 238, 0.45)',
        text: '#67e8f9',
        bg: 'linear-gradient(165deg, rgba(10, 44, 58, 0.72) 0%, rgba(6, 14, 22, 0.96) 100%)',
        svg: '<svg viewBox="0 0 32 32" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="16" cy="16" r="3" fill="#22d3ee"/><path d="M9.5 9.5a9.2 9.2 0 0 0 0 13M22.5 9.5a9.2 9.2 0 0 1 0 13M5.5 5.5a14.8 14.8 0 0 0 0 21M26.5 5.5a14.8 14.8 0 0 1 0 21"/></svg>'
      };
    }
    if (t.includes('hecatombe')) {
      return {
        border: 'rgba(226, 232, 240, 0.58)',
        glow: 'rgba(244, 63, 94, 0.52)',
        text: '#f8fafc',
        bg: 'linear-gradient(165deg, rgba(58, 12, 34, 0.75) 0%, rgba(8, 8, 16, 0.98) 100%)',
        svg: '<svg viewBox="0 0 32 32" fill="none" stroke="#f8fafc" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="16" cy="16" r="11" stroke-dasharray="4 3" stroke="#fb7185"/><path d="M16 7l3 7h5l-4 5 2 6-6-4-6 4 2-6-4-5h5z" fill="rgba(244,63,94,0.28)"/></svg>'
      };
    }
    // Pulso Fantasma y fallback
    return {
      border: 'rgba(168, 85, 247, 0.55)',
      glow: 'rgba(168, 85, 247, 0.48)',
      text: '#d8b4fe',
      bg: 'linear-gradient(165deg, rgba(44, 14, 72, 0.72) 0%, rgba(12, 7, 22, 0.96) 100%)',
      svg: '<svg viewBox="0 0 32 32" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="16" cy="16" r="11" stroke-opacity="0.45"/><circle cx="16" cy="16" r="6.5" stroke-opacity="0.8"/><circle cx="16" cy="16" r="2.5" fill="#e9d5ff"/></svg>'
    };
  }

  function renderEventos(data) {
    const box = document.getElementById('dp-eventos-list');
    if (!box) return;
    const evs = data.eventos || [];
    if (!evs.length) {
      box.innerHTML = '<p class="dp-muted">Aún no ha saltado ningún Evento Global hoy. Se dispara al cierre de cada ronda.</p>';
      return;
    }
    const nodoMeta = {};
    (data.nodos || []).forEach(n => {
      const raw = String(n.nombre || n.nodo_id || '').trim();
      const parts = raw.split(/\s+/);
      const shortName = parts.length > 1 ? parts.slice(1).join(' ') : raw;
      const th = getNodoTheme(n.nodo_id, n.color);
      nodoMeta[n.nodo_id] = { shortName, color: th.color };
    });
    const fallbackMeta = {
      carmesi: { shortName: 'Carmesí', color: '#f43f5e' },
      cian: { shortName: 'Cian', color: '#22d3ee' },
      ambar: { shortName: 'Ámbar', color: '#fbbf24' },
      violeta: { shortName: 'Violeta', color: '#c084fc' },
      negro: { shortName: 'Negro', color: '#e2e8f0' }
    };

    box.innerHTML = `<div class="dp-ev-grid">${evs.slice().reverse().map(ev => {
      const th = getEventoTheme(ev.tipo_evento);
      const efectos = ev.efectos || {};
      const ordenIds = ['carmesi', 'cian', 'ambar', 'violeta', 'negro'];
      const keys = Object.keys(efectos).sort((a, b) => {
        const ia = ordenIds.indexOf(a);
        const ib = ordenIds.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      const chipsHtml = keys.length
        ? `<div class="dp-ev-effects">${keys.map(nid => {
            const dir = efectos[nid];
            const meta = nodoMeta[nid] || fallbackMeta[nid] || { shortName: nid, color: '#94a3b8' };
            const arrow = dir === 'subio' ? '▲' : (dir === 'bajo' ? '▼' : '—');
            const dirCls = dir === 'subio' ? 'dp-ev-chip-up' : (dir === 'bajo' ? 'dp-ev-chip-down' : 'dp-ev-chip-flat');
            return `<span class="dp-ev-chip"><span class="dp-ev-chip-dot" style="background:${esc(meta.color)};"></span>${esc(meta.shortName)} <span class="${dirCls}">${arrow}</span></span>`;
          }).join('')}</div>`
        : '';

      return `
        <article class="dp-ev-card" style="--ev-border:${th.border}; --ev-glow:${th.glow}; --ev-text:${th.text}; background-image:${th.bg};">
          <div class="dp-ev-top">
            <span class="dp-ev-ronda">Ronda ${Number(ev.seccion)}</span>
            <span class="dp-ev-tag">Evento Global</span>
          </div>
          <div class="dp-ev-main">
            <div class="dp-ev-icon">${th.svg}</div>
            <div class="dp-ev-title">${esc(ev.tipo_evento)}</div>
          </div>
          <p class="dp-ev-desc">${esc(ev.descripcion)}</p>
          ${chipsHtml}
        </article>
      `;
    }).join('')}</div>`;
  }

  function renderRondaHeader(data) {
    const rEl = document.getElementById('dp-ronda-badge');
    const cEl = document.getElementById('dp-costo-badge');
    const eEl = document.getElementById('dp-estado-badge');
    if (rEl) rEl.textContent = `DARKPOOL · RONDA ${Number(data.seccion_actual)} DE ${Number(data.total_secciones || 5)}`;
    if (cEl) cEl.textContent = data.estado === 'liquidada'
      ? 'JORNADA CERRADA'
      : `COSTO MÍNIMO: ${Number(data.costo_escalon_actual)} PTS / ESCALÓN${data.proximo_cierre ? ' · CIERRA ' + data.proximo_cierre : ''}`;
    if (eEl) {
      eEl.textContent = data.estado === 'liquidada' ? 'LIQUIDADA' : 'ABIERTA';
      eEl.className = 'dp-pill ' + (data.estado === 'liquidada' ? 'dp-pill-closed' : 'dp-pill-open');
    }

    const scale = document.getElementById('dp-engranaje-scale');
    if (scale && Array.isArray(data.costos_por_ronda)) {
      scale.innerHTML = data.costos_por_ronda.map((c, idx) => {
        const rNum = idx + 1;
        const active = data.estado === 'abierta' && rNum === Number(data.seccion_actual);
        const done = data.estado === 'liquidada' || rNum < Number(data.seccion_actual);
        const prefix = done ? '🔒 ' : (active ? '● ' : '');
        return `<span class="dp-gear-step ${active ? 'active' : (done ? 'done' : '')}" title="${done ? 'Ronda cerrada' : (active ? 'Ronda actual' : 'Próxima ronda')}">${prefix}R${rNum}: ${Number(c)}</span>`;
      }).join('');
    }
  }

  function render() {
    if (!state.data) return;
    renderRondaHeader(state.data);
    renderNodos(state.data);
    renderPanelApuesta(state.data);
    renderEventos(state.data);
  }

  async function enviarApuesta() {
    if (state.submitting) return;
    const tok = getRealToken();
    if (!tok) {
      showToast('Inicia sesión para poder apostar.', true);
      return;
    }
    state.submitting = true;
    renderPanelApuesta(state.data);

    try {
      const res = await fetch(apiUrl('/api/darkpool/apostar'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + tok
        },
        body: JSON.stringify({
          nodo_id: state.selectedNodoId,
          escalones: state.escalones
        })
      });
      const data = await res.json();
      if (data && data.ok) {
        if (window.AuthManager && window.AuthManager.session) {
          window.AuthManager.session.puntos = data.nuevo_saldo;
          window.AuthManager.saveSession(window.AuthManager.session);
        }
        showToast(data.mensaje || 'Orden ejecutada.', false);
        await cargarEstado();
        if (window.refreshRachaGlobal) window.refreshRachaGlobal();
      } else {
        showToast((data && data.mensaje) || 'No se pudo registrar la apuesta.', true);
      }
    } catch (e) {
      showToast('Error de red al enviar la apuesta.', true);
    } finally {
      state.submitting = false;
      if (state.data) renderPanelApuesta(state.data);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const reglasBtn = document.getElementById('dp-reglas-toggle');
    const reglasBody = document.getElementById('dp-reglas-body');
    if (reglasBtn && reglasBody) {
      reglasBtn.addEventListener('click', () => {
        const open = reglasBody.style.display === 'block';
        reglasBody.style.display = open ? 'none' : 'block';
        reglasBtn.textContent = open ? '📖 Cómo se juega DARKPOOL ▾' : '📖 Ocultar reglas ▴';
      });
    }

    cargarEstado();
    state.pollTimer = setInterval(cargarEstado, 25000);

    window.addEventListener('aj:auth-changed', cargarEstado);
    if (window.AuthManager && typeof window.AuthManager.onAuthChange === 'function') {
      window.AuthManager.onAuthChange(cargarEstado);
    }
  });
})(window, document);

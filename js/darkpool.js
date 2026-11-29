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

  function renderTendenciaBadge(tendencia) {
    if (tendencia === 'subio') return '<span class="dp-trend dp-up">▲ Subió</span>';
    if (tendencia === 'bajo') return '<span class="dp-trend dp-down">▼ Bajó</span>';
    return '<span class="dp-trend dp-flat">— Estable</span>';
  }

  function renderNodos(data) {
    const grid = document.getElementById('dp-nodos-grid');
    if (!grid) return;
    const misResumen = data.mis_resumen || {};

    grid.innerHTML = (data.nodos || []).map(n => {
      const isNegro = n.nodo_id === 'negro';
      const selected = n.nodo_id === state.selectedNodoId && data.estado === 'abierta';
      const mio = misResumen[n.nodo_id];
      const mioHtml = mio
        ? `<div class="dp-nodo-mio">📌 Tu orden: <strong>${mio.escalones} esc.</strong> · ${mio.puntos_gastados} PTS</div>`
        : `<div class="dp-nodo-mio dp-nodo-mio-empty">Sin órdenes tuyas hoy</div>`;

      const borderCol = isNegro ? '#94a3b8' : n.color;
      const bgStyle = isNegro
        ? 'background: linear-gradient(160deg, #07070f 0%, #0d0d1a 100%);'
        : `background: linear-gradient(160deg, #0a0818 0%, #0d0b1e 100%);`;

      return `
        <button type="button"
                class="dp-nodo-card ${selected ? 'dp-nodo-selected' : ''} ${isNegro ? 'dp-nodo-negro' : ''}"
                data-nodo="${esc(n.nodo_id)}"
                style="--nodo-color: ${esc(borderCol)}; ${bgStyle}">
          <div class="dp-card-banner"></div>
          <div class="dp-card-body">
            <div class="dp-nodo-top">
              <span class="dp-nodo-pos">#${Number(n.orden_actual) || '-'}</span>
              ${renderTendenciaBadge(n.tendencia)}
            </div>
            <div class="dp-nodo-name">
              <span class="dp-nodo-dot" style="background:${esc(n.color)}; ${isNegro ? 'border:1px solid #cbd5e1;' : ''}"></span>
              <span>${esc(n.nombre)}</span>
            </div>
            <div class="dp-card-divider"></div>
            ${mioHtml}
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
      authBlock = `
        <div class="dp-bet-controls">
          <div class="dp-selected-row">
            <span>Nodo elegido:</span>
            <strong style="color:${nodo && nodo.nodo_id === 'negro' ? '#e2e8f0' : esc(nodo ? nodo.color : '#38bdf8')}">${esc(nodo ? nodo.nombre : '')}</strong>
          </div>

          <div class="dp-quick-row">
            ${[1, 2, 5, 10].map(q => `
              <button type="button" class="dp-qbtn ${escVal === q ? 'active' : ''}" data-q="${q}">+${q} esc</button>
            `).join('')}
          </div>

          <div class="dp-input-row">
            <label for="dp-escalones-input">Escalones (Ronda ${Number(data.seccion_actual)} · ${costoEsc} PTS c/u)</label>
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
            ${state.submitting ? 'Enviando orden...' : (sinSaldo ? 'Saldo insuficiente' : `⚡ Apostar ${costoTotal} PTS`)}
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
        if (window.AuthManager && typeof window.AuthManager.openModal === 'function') {
          window.AuthManager.openModal();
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
          btnEl.textContent = insufficient ? 'Saldo insuficiente' : `⚡ Apostar ${newCost} PTS`;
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

  function renderEventos(data) {
    const box = document.getElementById('dp-eventos-list');
    if (!box) return;
    const evs = data.eventos || [];
    if (!evs.length) {
      box.innerHTML = '<p class="dp-muted">Aún no ha saltado ningún Evento Global hoy. Se dispara al cierre de cada ronda.</p>';
      return;
    }
    box.innerHTML = evs.slice().reverse().map(ev => `
      <div class="dp-ev-item">
        <div class="dp-ev-head">
          <span class="dp-ev-ronda">Ronda ${Number(ev.seccion)}</span>
          <strong>⚡ ${esc(ev.tipo_evento)}</strong>
        </div>
        <p>${esc(ev.descripcion)}</p>
      </div>
    `).join('');
  }

  function renderRondaHeader(data) {
    const rEl = document.getElementById('dp-ronda-badge');
    const cEl = document.getElementById('dp-costo-badge');
    const eEl = document.getElementById('dp-estado-badge');
    if (rEl) rEl.textContent = `Ronda ${Number(data.seccion_actual)} / ${Number(data.total_secciones || 5)}`;
    if (cEl) cEl.textContent = data.estado === 'liquidada'
      ? 'Jornada cerrada'
      : `Costo mínimo hoy: ${Number(data.costo_escalon_actual)} PTS${data.proximo_cierre ? ' · Cierra ' + data.proximo_cierre : ''}`;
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
        return `<span class="dp-gear-step ${active ? 'active' : (done ? 'done' : '')}">R${rNum}: ${Number(c)}</span>`;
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

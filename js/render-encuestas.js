/* ═══════════════════════════════════════════════════════
   ENCUESTAS GEEK SEMANALES — FORMATO 9:16 & SABOR COMUNITARIO
   ═══════════════════════════════════════════════════════ */

const ENCUESTAS_CATEGORIAS = {
  juegos_mesa: { label: 'Juegos de Mesa', icon: '🎲', color: '#7c3aed', glow: 'rgba(124,58,237,0.4)', grad: 'linear-gradient(135deg,#4c1d95,#7c3aed)' },
  peliculas: { label: 'Películas', icon: '🎬', color: '#dc2626', glow: 'rgba(220,38,38,0.4)', grad: 'linear-gradient(135deg,#7f1d1d,#dc2626)' },
  series: { label: 'Series', icon: '📺', color: '#0284c7', glow: 'rgba(2,132,199,0.4)', grad: 'linear-gradient(135deg,#0c4a6e,#0284c7)' },
  videojuegos: { label: 'Videojuegos', icon: '🎮', color: '#16a34a', glow: 'rgba(22,163,74,0.4)', grad: 'linear-gradient(135deg,#14532d,#16a34a)' },
  musica: { label: 'Música', icon: '🎵', color: '#d97706', glow: 'rgba(217,119,6,0.4)', grad: 'linear-gradient(135deg,#78350f,#d97706)' },
  anime: { label: 'Anime', icon: '⛩️', color: '#e11d48', glow: 'rgba(225,29,72,0.4)', grad: 'linear-gradient(135deg,#881337,#e11d48)' },
  comics_manga: { label: 'Cómics & Manga', icon: '📚', color: '#9333ea', glow: 'rgba(147,51,234,0.4)', grad: 'linear-gradient(135deg,#581c87,#9333ea)' },
  libros: { label: 'Libros', icon: '📖', color: '#0891b2', glow: 'rgba(8,145,178,0.4)', grad: 'linear-gradient(135deg,#164e63,#0891b2)' },
};

const ENCUESTAS_PUNTUACIONES = [
  { score: 10, icon: '👑', color: '#10b981', bg: 'rgba(16,185,129,0.18)', border: '#10b981', label: 'Obra Maestra', desc: 'Me lo llevo a la tumba. Perfección absoluta.' },
  { score: 9, icon: '🔥', color: '#22c55e', bg: 'rgba(34,197,94,0.16)', border: '#22c55e', label: 'Joya Absoluta', desc: 'Imprescindible. Nunca digo que no a una partida.' },
  { score: 8, icon: '✨', color: '#06b6d4', bg: 'rgba(6,182,212,0.16)', border: '#06b6d4', label: 'Muy Bueno', desc: 'Partidaza garantizada. Siempre cumple y divierte.' },
  { score: 7, icon: '🎲', color: '#3b82f6', bg: 'rgba(59,130,246,0.16)', border: '#3b82f6', label: 'Cumplidor', desc: 'Buen juego. Sale con agrado a mesa.' },
  { score: 6, icon: '⚖️', color: '#818cf8', bg: 'rgba(129,140,248,0.16)', border: '#818cf8', label: 'Pasable', desc: 'Tiene cositas, pero no me enamora ni me mata.' },
  { score: 5, icon: '🥱', color: '#eab308', bg: 'rgba(234,179,8,0.16)', border: '#eab308', label: 'Reguleque / Meh', desc: 'Mucho ruido y pocas nueces. Muy sobrevalorado.' },
  { score: 4, icon: '📉', color: '#f97316', bg: 'rgba(249,115,22,0.16)', border: '#f97316', label: 'Flojo', desc: 'Le falta testeo o alma. Se me hace eterno en mesa.' },
  { score: 3, icon: '🛑', color: '#ef4444', bg: 'rgba(239,68,68,0.16)', border: '#ef4444', label: 'Malo', desc: 'Dolor de cabeza. Hay 100 mejores para jugar.' },
  { score: 2, icon: '🗑️', color: '#dc2626', bg: 'rgba(220,38,38,0.16)', border: '#dc2626', label: 'Infumable', desc: 'Una tortura en la mesa. Casi para usar de leña.' },
  { score: 1, icon: '💀', color: '#991b1b', bg: 'rgba(153,27,27,0.18)', border: '#991b1b', label: 'Crimen Lúdico', desc: 'Pisa-papeles carísimo. Ni a mi peor enemigo.' }
];

window._encuestaSelected = window._encuestaSelected || {};

function _encuestaCountdown(fechaFin) {
  if (!fechaFin) return '—';
  const fin = new Date(fechaFin.endsWith('Z') ? fechaFin : fechaFin + 'Z');
  const diff = fin - new Date();
  if (diff <= 0) return 'Cerrada';
  const dias = Math.floor(diff / 86400000);
  const horas = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (dias > 0) return `${dias}d ${horas}h`;
  if (horas > 0) return `${horas}h ${mins}m`;
  return `${mins} min`;
}

function _encuestaStars(score) {
  const full = Math.round(score);
  return Array.from({ length: 10 }, (_, i) =>
    `<span style="color:${i < full ? '#f59e0b' : 'rgba(255,255,255,0.15)'}; font-size:0.75rem;">★</span>`
  ).join('');
}

function renderEncuestas(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const nick = isAuth ? window.AuthManager.getNick() : null;
  const enc_data = d?.encuestas;
  const activas = enc_data?.encuestas_activas || [];
  const rankings = enc_data?.rankings || {};
  const categorias = Object.keys(ENCUESTAS_CATEGORIAS);

  // ── GATE: No autenticado ─────────────────────────────────────────────────
  if (!isAuth) {
    el.innerHTML = `
      <div class="enc-layout-wrapper" style="justify-content:center; align-items:center;">
        <div class="card glow" style="max-width: 520px; text-align: center; padding: 36px 24px; border: 1px solid rgba(99,102,241,0.4); background: linear-gradient(145deg, #0e0d29 0%, #070712 100%); border-radius: 20px;">
          <div style="font-size: 3.2rem; margin-bottom: 10px; filter: drop-shadow(0 0 16px rgba(99,102,241,0.5));">🗳️</div>
          <h2 style="color: var(--text); font-size: 1.35rem; font-weight: 800; margin-bottom: 8px;">Votaciones Exclusivas de la Comunidad</h2>
          <p style="color: var(--text-dim); font-size: 0.85rem; max-width: 440px; margin: 0 auto 16px auto; line-height: 1.5;">
            Participa en los debates semanales del 1 al 10 y construye el ranking oficial. <strong style="color:var(--accent-light);">Ganas +1 PTS</strong> por cada veredicto que emitas.
          </p>
          <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin-bottom:20px;">
            ${Object.values(ENCUESTAS_CATEGORIAS).map(c =>
      `<span style="background:rgba(99,102,241,0.12); border:1px solid rgba(99,102,241,0.3); border-radius:20px; padding:3px 10px; font-size:0.72rem; color:var(--text-dim);">${c.icon} ${c.label}</span>`
    ).join('')}
          </div>
          <button onclick="AuthManager.showModal({ reason: 'Identifícate para votar en las Encuestas Geek y ganar +1 PTS.' })"
            style="padding: 12px 26px; font-size: 0.9rem; font-weight: 800; background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); color: white; border: none; border-radius: 10px; cursor: pointer; letter-spacing: 0.5px; text-transform: uppercase; box-shadow: 0 4px 18px rgba(99,102,241,0.4);">
            Entrar a Votar 🗳️
          </button>
        </div>
      </div>
    `;
    return;
  }

  // ── CABECERA Y ESTRUCTURA NO-SCROLL ──────────────────────────────────────
  const pts = window.AuthManager.getPoints();

  el.innerHTML = `
    <div class="enc-layout-wrapper">
      <!-- Barra superior compacta -->
      <div class="enc-top-bar">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.3rem;">🗳️</span>
          <span style="font-size:0.95rem; font-weight:900; letter-spacing:-0.3px; color:var(--text);">Encuestas Geek</span>
          <span style="background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.3); color:#22c55e; border-radius:12px; padding:1px 8px; font-size:0.65rem; font-weight:800; letter-spacing:0.5px;">+1 PTS X VOTO</span>
        </div>

        <!-- Pestañas de categorías con scroll horizontal suave -->
        <div class="enc-category-tabs" id="enc-tabs">
          ${categorias.map((cat, i) => {
    const cfg = ENCUESTAS_CATEGORIAS[cat];
    const enc = activas.find(e => e.categoria === cat);
    const voted = enc?.votos?.some(v => v.nick === nick);
    const isFirst = i === 0;
    return `
              <button id="enc-tab-${cat}" onclick="encuestasMostrarPanel('${cat}')"
                class="enc-tab-btn"
                style="background:${isFirst ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.04)'}; border:1px solid ${isFirst ? 'rgba(99,102,241,0.6)' : 'rgba(255,255,255,0.09)'}; border-radius:20px; padding:4px 11px; font-size:0.72rem; font-weight:700; color:${isFirst ? 'white' : 'var(--text-dim)'}; cursor:pointer; display:flex; align-items:center; gap:4px;">
                <span>${cfg.icon}</span>
                <span>${cfg.label}</span>
                ${voted ? `<span style="background:#22c55e; color:white; border-radius:50%; width:13px; height:13px; font-size:0.5rem; display:flex; align-items:center; justify-content:center; flex-shrink:0;">✓</span>` : ''}
              </button>`;
  }).join('')}
        </div>

        <!-- Nick y balance -->
        <div style="display:flex; align-items:center; gap:6px; background:rgba(99,102,241,0.1); border:1px solid rgba(99,102,241,0.3); border-radius:16px; padding:3px 10px; flex-shrink:0;">
          <span style="font-size:0.75rem; font-weight:700; color:var(--text);">${escapeHtml(nick)}</span>
          <span style="font-size:0.7rem; color:var(--accent-light); font-weight:800; font-family:var(--font-mono);">🪙 ${pts} PTS</span>
        </div>
      </div>

      <!-- Escenario Principal: tarjetas separadas en grid, scrollable -->
      <div class="enc-main-stage">
        ${categorias.map((cat, i) => {
    const cfg = ENCUESTAS_CATEGORIAS[cat];
    const enc = activas.find(e => e.categoria === cat);
    const rnk = rankings[cat] || [];
    return `
            <div id="enc-panel-${cat}" class="enc-panel" style="display:${i === 0 ? 'grid' : 'none'};">
              ${_renderEncuestasCards(cat, cfg, enc, rnk, nick)}
            </div>`;
  }).join('')}
      </div>
    </div>
  `;

  _encuestaIniciarCountdowns();
}

function _getTrendLabel(avg, total) {
  if (total === 0) return 'Sin votos aún';
  if (avg >= 9.0) return '🔥 Aclamación Unánime';
  if (avg >= 7.5) return '✨ Joya Recomendada';
  if (avg >= 6.0) return '🎲 Opinión Favorable';
  if (avg >= 4.5) return '⚖️ Debate Dividido';
  return '🛑 Recepción Crítica';
}

function _renderEncuestasCards(cat, cfg, enc, rnk, nick) {
  const nickClean = (nick || '').trim().toLowerCase();
  const voted = enc?.votos?.some(v => (v.nick || '').trim().toLowerCase() === nickClean);
  const myVote = voted ? enc.votos.find(v => (v.nick || '').trim().toLowerCase() === nickClean) : null;
  const total = enc?.total_votos || 0;
  const avg = enc?.promedio_score || 0;
  const votos = enc?.votos || [];

  // Sin encuesta activa
  if (!enc) {
    return `
      <div class="enc-card" style="grid-column:1/-1; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:52px 24px; text-align:center; opacity:0.75;">
        <div style="font-size:3.5rem; margin-bottom:14px; filter:drop-shadow(0 0 20px ${cfg.color}66);">\u23F3</div>
        <div style="font-size:1.1rem; font-weight:900; color:var(--text); margin-bottom:6px;">Sin votaci\u00f3n activa esta semana</div>
        <div style="font-size:0.8rem; color:var(--text-dim);">El administrador abrir\u00e1 la pr\u00f3xima ronda de ${cfg.icon} ${cfg.label} pronto.</div>
      </div>`;
  }

  // \u2500\u2500 TARJETA 1: PORTADA \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const cardCover = `
    <div class="enc-card enc-card-cover" style="background:linear-gradient(175deg, ${cfg.color}22 0%, rgba(13,12,35,0.85) 55%); border-color:${cfg.color}44;">
      ${enc.imagen_url
      ? `<img src="${enc.imagen_url}" alt="${escapeHtml(enc.nombre_item)}" class="enc-cover-img">`
      : `<div class="enc-cover-placeholder" style="background:linear-gradient(145deg, ${cfg.color}28, rgba(13,12,35,0.9));">
             <span style="font-size:4rem; filter:drop-shadow(0 0 22px ${cfg.color})">${cfg.icon}</span>
             <span style="font-size:0.65rem; color:${cfg.color}; font-weight:800; text-transform:uppercase; letter-spacing:1px;">Portada Gen\u00e9rica</span>
           </div>`
    }
      <div class="enc-cover-meta">
        <div style="display:inline-flex; align-items:center; gap:6px; background:${cfg.color}22; border:1px solid ${cfg.color}55; border-radius:20px; padding:3px 12px; margin-bottom:8px;">
          <span style="font-size:0.9rem;">${cfg.icon}</span>
          <span style="font-size:0.68rem; font-weight:800; color:${cfg.color}; text-transform:uppercase; letter-spacing:0.5px;">${cfg.label}</span>
        </div>
        <div style="font-size:1.05rem; font-weight:900; color:var(--text); line-height:1.25; margin-bottom:4px;">${escapeHtml(enc.nombre_item)}</div>
        ${enc.descripcion_item ? `<div style="font-size:0.72rem; color:var(--text-dim); line-height:1.4; margin-bottom:8px;">${escapeHtml(enc.descripcion_item)}</div>` : ''}
        <div style="display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap;">
          ${total > 0 ? `<span style="font-size:0.72rem; font-weight:800; color:#f59e0b; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); padding:2px 10px; border-radius:10px;">★ ${avg.toFixed(1)}/10 · ${total} votos</span>` : ''}
        </div>
      </div>
      <div class="enc-cover-footer">
        <div class="enc-cover-info-card">
          <div class="enc-cover-info-row">
            <span class="enc-live-indicator"><span class="enc-live-dot"></span> Votación Activa</span>
            <span class="enc-reward-pill">🪙 +1 PTS</span>
          </div>
          <div class="enc-cover-timer-row">
            <span class="enc-timer-label">⏱️ Tiempo restante</span>
            <span id="enc-countdown-${enc.id}" data-fin="${enc.fecha_fin}" class="enc-countdown">${_encuestaCountdown(enc.fecha_fin)}</span>
          </div>
        </div>
        <button type="button" class="enc-share-btn" onclick="navigator.clipboard.writeText(window.location.href); if (typeof mostrarNotificacion === 'function') mostrarNotificacion('¡Enlace de votación copiado al portapapeles! 📋');">
          <span>🔗 Compartir Encuesta</span>
        </button>
      </div>
    </div>`;

  // \u2500\u2500 TARJETA 2: VOTACI\u00d3N / RESULTADO \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  let cardVoting;
  if (voted) {
    const scoreItem = ENCUESTAS_PUNTUACIONES.find(p => p.score === myVote.score) || { icon: '🎲', label: 'Voto Registrado', color: 'var(--accent-light)' };
    cardVoting = `
      <div class="enc-card enc-card-voting" style="border-color:rgba(34,197,94,0.38); background:linear-gradient(145deg, rgba(16,185,129,0.07), rgba(13,12,35,0.85));">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:14px;">
          <span style="font-size:1.1rem;">🗳\ufe0f</span>
          <span style="font-size:0.82rem; font-weight:900; color:var(--text);">Tu Veredicto Oficial</span>
          <span style="margin-left:auto; font-size:0.62rem; color:#22c55e; font-weight:800; background:rgba(34,197,94,0.12); padding:2px 8px; border-radius:10px; border:1px solid rgba(34,197,94,0.3);">\u2713 REGISTRADO</span>
        </div>

        <div style="text-align:center; padding:22px 16px; background:linear-gradient(135deg, rgba(16,185,129,0.12), rgba(6,182,212,0.06)); border:1px solid rgba(16,185,129,0.3); border-radius:16px; margin-bottom:14px;">
          <div style="font-size:4.5rem; font-weight:900; font-family:var(--font-mono); color:white; line-height:1; text-shadow:0 0 30px ${scoreItem.color};">${myVote.score}</div>
          <div style="font-size:0.85rem; color:rgba(255,255,255,0.3); margin-bottom:6px;">/ 10</div>
          <div style="font-size:1.1rem; font-weight:800; color:${scoreItem.color}; margin-bottom:4px;">${scoreItem.icon} ${scoreItem.label}</div>
          ${myVote.comentario ? `
            <div style="background:rgba(0,0,0,0.35); border-radius:10px; padding:8px 12px; margin-top:10px; font-size:0.75rem; color:var(--text); font-style:italic; border-left:3px solid #22c55e; text-align:left; line-height:1.4;">
              &ldquo;${escapeHtml(myVote.comentario)}&rdquo;
            </div>` : ''}
        </div>

        <div style="font-size:0.68rem; font-weight:800; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px;">📊 Distribuci\u00f3n de la Comunidad</div>
        <div class="enc-options-container">
          ${Array.from({ length: 10 }, (_, i) => 10 - i).map(n => {
      const count = votos.filter(v => v.score === n).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      const pInfo = ENCUESTAS_PUNTUACIONES.find(p => p.score === n);
      const isMyScore = n === myVote.score;
      return `
              <div style="background:rgba(255,255,255,0.02); border-radius:10px; padding:5px 9px; position:relative; overflow:hidden; border:1px solid ${isMyScore ? pInfo.color + '55' : 'rgba(255,255,255,0.05)'};">
                <div style="position:absolute; left:0; top:0; bottom:0; width:${pct}%; background:${pInfo.color}22; transition:width 0.5s ease;"></div>
                <div style="position:relative; display:flex; align-items:center; justify-content:space-between; font-size:0.7rem; z-index:1;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span style="font-family:var(--font-mono); font-weight:900; color:${pInfo.color}; width:16px;">${n}</span>
                    <span style="color:var(--text); font-weight:600;">${pInfo.label}</span>
                    ${isMyScore ? `<span style="font-size:0.58rem; color:#22c55e; font-weight:800;">\u2190 TU VOTO</span>` : ''}
                  </div>
                  <span style="font-family:var(--font-mono); font-size:0.67rem; color:var(--text-dim);">${count} (${pct}%)</span>
                </div>
              </div>`;
    }).join('')}
        </div>
        <div style="text-align:center; margin-top:10px; font-size:0.68rem; color:var(--text-faint);">
          🪙 +1 PTS ganado por votar
        </div>
      </div>`;
  } else {
    cardVoting = `
      <div class="enc-card enc-card-voting">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
          <span style="font-size:1.1rem;">🗳\ufe0f</span>
          <span style="font-size:0.82rem; font-weight:900; color:var(--text);">Emite tu Veredicto</span>
          <span style="margin-left:auto; font-size:0.62rem; color:#22c55e; font-weight:800; background:rgba(34,197,94,0.12); padding:2px 8px; border-radius:10px; border:1px solid rgba(34,197,94,0.3);">+1 PTS</span>
        </div>
        <div style="font-size:0.7rem; color:var(--text-dim); margin-bottom:8px;">\u00bfQu\u00e9 nota le pones a <strong style="color:var(--text);">${escapeHtml(enc.nombre_item)}</strong> en la mesa?</div>

        <div class="enc-options-container" id="enc-opts-${cat}">
          ${ENCUESTAS_PUNTUACIONES.map(opt => `
            <div class="enc-option-row" id="enc-opt-${cat}-${opt.score}" onclick="encuestaSeleccionarScore('${cat}', ${opt.score})"
              style="--sel-bg:${opt.bg}; --sel-border:${opt.border}; --sel-glow:${opt.color}44;">
              <div class="enc-num-badge" style="background:${opt.color};">${opt.score}</div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; gap:5px; line-height:1.15;">
                  <span style="font-size:0.85rem;">${opt.icon}</span>
                  <span style="font-size:0.8rem; font-weight:800; color:white;">${opt.label}</span>
                </div>
                <div style="font-size:0.67rem; color:var(--text-dim); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${opt.desc}</div>
              </div>
            </div>
          `).join('')}
          <div class="enc-option-row" id="enc-opt-${cat}-mani" onclick="encuestaSeleccionarMani('${cat}')"
            style="--sel-bg:rgba(180,83,9,0.18); --sel-border:#b45309; --sel-glow:rgba(180,83,9,0.3); opacity:0.75;">
            <div class="enc-num-badge" style="background:#78350f;">🫘</div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:0.8rem; font-weight:800; color:#f59e0b;">Man\u00ed...</div>
              <div style="font-size:0.67rem; color:var(--text-dim);">Paso / Solo vengo por el bardo y a mirar los votos</div>
            </div>
          </div>
        </div>

        <div style="padding-top:8px; border-top:1px solid rgba(255,255,255,0.06); margin-top:4px;">
          <input type="text" id="enc-comment-${cat}" class="enc-comment-input"
            placeholder="\u00bfPor qu\u00e9? (opcional) ej: fluye genial a 4 jugadores..."
            maxlength="140">
          <button id="enc-btn-submit-${cat}" onclick="encuestaEnviarVoto('${cat}', ${enc.id})"
            disabled
            style="width:100%; padding:10px 12px; border-radius:12px; font-size:0.82rem; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; border:none; background:linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); color:white; cursor:not-allowed; opacity:0.4; transition:all 0.2s;">
            Selecciona una nota para votar 🗳\ufe0f
          </button>
        </div>
      </div>`;
  }

  // \u2500\u2500 TARJETA 3: GR\u00c1FICO DE TENDENCIA \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const cardChart = `
    <div class="enc-card enc-card-chart">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:2px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.1rem;">📊</span>
          <span style="font-size:0.82rem; font-weight:900; color:var(--text);">Tendencia de Respuestas</span>
        </div>
        <span style="font-size:0.68rem; font-weight:800; color:#10b981; background:rgba(16,185,129,0.12); padding:2px 9px; border-radius:10px;">
          ${total > 0 ? `Prom: ${avg.toFixed(1)}/10 \u00b7 ${total} votos` : 'Sin votos a\u00fan'}
        </span>
      </div>
      <div class="enc-trend-chart">
        ${Array.from({ length: 10 }, (_, i) => i + 1).map(num => {
    const pInfo = ENCUESTAS_PUNTUACIONES.find(p => p.score === num);
    const count = votos.filter(v => v.score === num).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    const barHeight = total > 0 ? (count > 0 ? Math.max(pct, 12) : 5) : 10;
    return `
            <div class="enc-trend-col" title="${num}/10 (${pInfo.label}): ${count} votos (${pct}%)">
              <div class="enc-trend-val">${count > 0 ? count : ''}</div>
              <div class="enc-trend-bar-track">
                <div class="enc-trend-bar-fill" style="height:${barHeight}%; background:${pInfo.color}; opacity:${total > 0 && count === 0 ? 0.18 : 1};"></div>
              </div>
              <div class="enc-trend-num" style="color:${pInfo.color};">${num}</div>
            </div>`;
  }).join('')}
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px; font-size:0.63rem; color:var(--text-faint); padding:0 2px;">
        <span>💀 Cr\u00edtico</span>
        <span style="color:var(--accent-light); font-weight:700;">${_getTrendLabel(avg, total)}</span>
        <span>👑 Obra Maestra</span>
      </div>
    </div>`;

  // \u2500\u2500 TARJETA 4: RANKING / PODIO \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const top1 = rnk[0] || (total > 0 ? { nombre_item: enc.nombre_item, promedio_score: avg, total_votos: total } : null);
  const top2 = rnk[1] || null;
  const top3 = rnk[2] || null;
  const restRnk = rnk.slice(3);

  const cardRanking = `
    <div class="enc-card enc-card-ranking">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.1rem;">🏆</span>
          <span style="font-size:0.82rem; font-weight:900; color:var(--text);">Podio &amp; Clasificaci\u00f3n</span>
        </div>
        <span style="font-size:0.6rem; font-weight:800; color:#f59e0b; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); border-radius:10px; padding:2px 8px;">EN VIVO</span>
      </div>
      <div style="font-size:0.63rem; color:var(--text-dim); margin-top:2px; margin-bottom:2px;">${cfg.icon} ${cfg.label} \u00b7 Temporada Oficial</div>

      <div class="enc-podium-container">
        <div class="enc-podium-card gold">
          <span style="font-size:1.4rem; flex-shrink:0;">🥇</span>
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.78rem; font-weight:900; color:white; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${top1 ? escapeHtml(top1.nombre_item) : `En disputa: ${escapeHtml(enc.nombre_item)}`}
            </div>
            <div style="font-size:0.65rem; color:#f59e0b; font-weight:700; margin-top:2px;">
              ${top1 ? `\u2605 ${top1.promedio_score.toFixed(1)}/10 \u00b7 ${top1.total_votos} votos` : 'Candidato n\u00ba1 al trono 👑'}
            </div>
          </div>
          <div style="font-size:0.68rem; font-weight:900; font-family:var(--font-mono); color:#f59e0b; background:rgba(245,158,11,0.2); padding:3px 8px; border-radius:8px; flex-shrink:0;">#1</div>
        </div>
        <div class="enc-podium-card silver">
          <span style="font-size:1.25rem; flex-shrink:0;">🥈</span>
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.78rem; font-weight:900; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${top2 ? escapeHtml(top2.nombre_item) : 'Segundo Lugar \u00b7 En disputa'}
            </div>
            <div style="font-size:0.65rem; color:var(--text-dim); margin-top:2px;">
              ${top2 ? `\u2605 ${top2.promedio_score.toFixed(1)}/10 \u00b7 ${top2.total_votos} votos` : 'Candidato en clasificaci\u00f3n'}
            </div>
          </div>
          <div style="font-size:0.68rem; font-weight:900; font-family:var(--font-mono); color:#94a3b8; background:rgba(148,163,184,0.15); padding:3px 8px; border-radius:8px; flex-shrink:0;">#2</div>
        </div>
        <div class="enc-podium-card bronze">
          <span style="font-size:1.25rem; flex-shrink:0;">🥉</span>
          <div style="flex:1; min-width:0;">
            <div style="font-size:0.78rem; font-weight:900; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${top3 ? escapeHtml(top3.nombre_item) : 'Tercer Lugar \u00b7 En disputa'}
            </div>
            <div style="font-size:0.65rem; color:var(--text-dim); margin-top:2px;">
              ${top3 ? `\u2605 ${top3.promedio_score.toFixed(1)}/10 \u00b7 ${top3.total_votos} votos` : 'Candidato en clasificaci\u00f3n'}
            </div>
          </div>
          <div style="font-size:0.68rem; font-weight:900; font-family:var(--font-mono); color:#d97706; background:rgba(217,119,6,0.15); padding:3px 8px; border-radius:8px; flex-shrink:0;">#3</div>
        </div>
      </div>

      ${restRnk.length > 0 ? `
        <div style="font-size:0.63rem; font-weight:800; color:var(--text-dim); text-transform:uppercase; letter-spacing:0.5px; margin-top:10px; margin-bottom:4px;">Clasificaci\u00f3n General</div>
        <div class="enc-ranking-list">
          ${restRnk.map((item, idx) => `
            <div style="display:flex; align-items:center; gap:10px; padding:6px 10px; border-radius:10px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04);">
              <span style="font-size:0.65rem; font-weight:900; font-family:var(--font-mono); color:var(--text-dim); width:20px; text-align:center;">#${idx + 4}</span>
              <span style="flex:1; font-size:0.72rem; font-weight:700; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(item.nombre_item)}</span>
              <span style="font-size:0.65rem; font-family:var(--font-mono); color:#f59e0b;">\u2605 ${item.promedio_score.toFixed(1)}</span>
            </div>`).join('')}
        </div>` : `
        <div style="margin-top:12px; text-align:center; padding:16px 12px; background:rgba(255,255,255,0.02); border:1px dashed rgba(255,255,255,0.08); border-radius:12px; flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center;">
          <div style="font-size:1.5rem; margin-bottom:4px;">📋</div>
          <div style="font-size:0.75rem; font-weight:700; color:var(--text);">Próximos Candidatos</div>
          <div style="font-size:0.68rem; color:var(--text-dim); margin-top:2px;">El ranking completo se llenará con las votaciones de la temporada</div>
        </div>`}
    </div>`;

  // \u2500\u2500 TARJETA 5: MURO DE VEREDICTOS \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const cardVerdicts = `
    <div class="enc-card enc-card-verdicts">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:1.1rem;">💬</span>
          <span style="font-size:0.82rem; font-weight:900; color:var(--text);">Muro de Veredictos</span>
        </div>
        <span style="font-size:0.65rem; color:var(--accent-light); font-weight:700;">${votos.length} veredicto${votos.length !== 1 ? 's' : ''} \u00b7 Feed en Vivo</span>
      </div>

      <div class="enc-verdicts-list">
        ${votos.length > 0 ? [...votos].reverse().map(v => {
    const pInfo = ENCUESTAS_PUNTUACIONES.find(p => p.score === v.score) || { icon: '🎲', color: '#6366f1', label: '' };
    const initials = (v.nick[0] || '?').toUpperCase();
    return `
            <div style="background:rgba(255,255,255,0.03); border-radius:12px; padding:10px 12px; border:1px solid rgba(255,255,255,0.06); transition:border-color 0.2s;" onmouseover="this.style.borderColor='${pInfo.color}44'" onmouseout="this.style.borderColor='rgba(255,255,255,0.06)'">
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:${v.comentario ? '7px' : '0'};">
                <div style="width:30px; height:30px; border-radius:50%; background:${pInfo.color}; display:flex; align-items:center; justify-content:center; font-size:0.72rem; font-weight:900; color:white; flex-shrink:0; box-shadow:0 0 10px ${pInfo.color}55;">
                  ${initials}
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:0.75rem; font-weight:700; color:var(--text); line-height:1;">${escapeHtml(v.nick)}</div>
                  <div style="font-size:0.62rem; color:var(--text-dim); margin-top:1px;">${pInfo.icon} ${pInfo.label}</div>
                </div>
                <div style="flex-shrink:0; text-align:right;">
                  <div style="font-size:1.2rem; font-weight:900; font-family:var(--font-mono); color:${pInfo.color}; line-height:1;">${v.score}</div>
                  <div style="font-size:0.58rem; color:rgba(255,255,255,0.3);">/10</div>
                </div>
              </div>
              ${v.comentario ? `
                <div style="font-size:0.7rem; color:var(--text-dim); line-height:1.4; font-style:italic; padding:7px 10px; background:rgba(0,0,0,0.3); border-radius:8px; border-left:2px solid ${pInfo.color}77;">
                  &ldquo;${escapeHtml(v.comentario)}&rdquo;
                </div>` : ''}
            </div>`;
  }).join('') : `
          <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:28px 16px; text-align:center; opacity:0.7;">
            <div style="font-size:2rem; margin-bottom:8px;">\u2728</div>
            <div style="font-size:0.78rem; color:var(--text-dim); font-weight:700;">Sin veredictos a\u00fan esta semana</div>
            <div style="font-size:0.68rem; color:var(--text-faint); margin-top:4px;">\u00a1S\u00e9 el primero en votar y ganar +1 PTS!</div>
          </div>`}
      </div>
    </div>`;

  return cardCover + cardVoting + cardRanking + cardChart + cardVerdicts;
}

// DEPRECATED stubs mantenidos por compatibilidad
function _renderEncuestasStage(cat, cfg, enc, rnk, nick) {
  return _renderEncuestasCards(cat, cfg, enc, rnk, nick);
}

function _buildRankingAdemanHtml(cat, cfg, enc, rnk) {
  return '';
}



// ── Interacciones de la Encuesta ──────────────────────────────────────────
window.encuestasMostrarPanel = function (cat) {
  Object.keys(ENCUESTAS_CATEGORIAS).forEach(c => {
    const p = document.getElementById(`enc-panel-${c}`);
    if (p) p.style.display = (c === cat ? 'grid' : 'none');
    const tab = document.getElementById(`enc-tab-${c}`);
    if (tab) {
      if (c === cat) {
        tab.style.background = 'rgba(99,102,241,0.25)';
        tab.style.borderColor = 'rgba(99,102,241,0.6)';
        tab.style.color = 'white';
      } else {
        tab.style.background = 'rgba(255,255,255,0.04)';
        tab.style.borderColor = 'rgba(255,255,255,0.09)';
        tab.style.color = 'var(--text-dim)';
      }
    }
  });
};

window.encuestaSeleccionarScore = function (cat, score) {
  window._encuestaSelected[cat] = { score: score };

  // Quitar seleccion previa
  document.querySelectorAll(`#enc-opts-${cat} .enc-option-row`).forEach(row => {
    row.classList.remove('selected');
  });

  const row = document.getElementById(`enc-opt-${cat}-${score}`);
  if (row) row.classList.add('selected');

  const pInfo = ENCUESTAS_PUNTUACIONES.find(p => p.score === score);
  const btn = document.getElementById(`enc-btn-submit-${cat}`);
  if (btn && pInfo) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.style.background = `linear-gradient(135deg, ${pInfo.color}, #7c3aed)`;
    btn.innerHTML = `Votar ${score}/10 (${pInfo.label}) 🗳️ (+1 PTS)`;
  }

  // Foco opcional en comentario
  const commentInput = document.getElementById(`enc-comment-${cat}`);
  if (commentInput && !commentInput.value) {
    commentInput.placeholder = `¿Por qué ${score}/10? (opcional) ej: ${pInfo.desc}`;
  }
};

window.encuestaSeleccionarMani = function (cat) {
  // Comodín Maní: se registra con nota neutral o 5 con comentario de maní
  window.encuestaSeleccionarScore(cat, 5);
  const commentInput = document.getElementById(`enc-comment-${cat}`);
  if (commentInput) commentInput.value = '🥜 Maní... solo vengo por el bardo / ver votos';
};

window.encuestaEnviarVoto = async function (cat, encuestaId) {
  const sel = window._encuestaSelected[cat];
  if (!sel || !sel.score) {
    alert('Por favor selecciona una puntuación del 1 al 10.');
    return;
  }

  const nick = window.AuthManager ? window.AuthManager.getNick() : null;
  if (!nick) {
    if (window.AuthManager) window.AuthManager.showModal({ reason: 'Identifícate para votar.' });
    return;
  }

  const commentInput = document.getElementById(`enc-comment-${cat}`);
  const comentario = commentInput ? commentInput.value.trim() : '';

  const btn = document.getElementById(`enc-btn-submit-${cat}`);
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '0.6';
    btn.innerHTML = 'Enviando veredicto... ⏳';
  }

  try {
    const url = (window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function')
      ? window.AJ_CONFIG.apiUrl('/api/encuestas/votar')
      : '/api/encuestas/votar';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nick: nick,
        encuesta_id: encuestaId,
        score: sel.score,
        comentario: comentario
      })
    });

    const data = await res.json();
    if (data.ok) {
      if (window.AuthManager && typeof window.AuthManager.addPoints === 'function') {
        window.AuthManager.addPoints(1, `Voto en encuesta #${encuestaId}`);
      }

      // Actualizar datos locales
      try {
        const newEnc = await fetch('encuestas.json?v=' + Date.now()).then(r => r.ok ? r.json() : null);
        if (newEnc && window.App && window.App.data) {
          window.App.data.encuestas = newEnc;
        }
      } catch (err) { }

      // Re-render
      if (typeof renderSection === 'function') {
        renderSection('encuestas');
        encuestasMostrarPanel(cat);
      }
    } else if (data.error && data.error.includes('Ya votaste')) {
      // Si el servidor indica que ya votó, recargar para mostrar el voto registrado
      try {
        const newEnc = await fetch('encuestas.json?v=' + Date.now()).then(r => r.ok ? r.json() : null);
        if (newEnc && window.App && window.App.data) {
          window.App.data.encuestas = newEnc;
        }
      } catch (err) { }
      if (typeof renderSection === 'function') {
        renderSection('encuestas');
        encuestasMostrarPanel(cat);
      }
    } else {
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.innerHTML = 'Reintentar Voto 🗳️';
      }
      alert(`❌ ${data.error || 'Error al registrar el voto'}`);
    }
  } catch (e) {
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.innerHTML = 'Reintentar Voto 🗳️';
    }
    alert('❌ No se pudo conectar con el servidor. ¿Está activo server.py?');
  }
};


function _encuestaIniciarCountdowns() {
  const countdowns = document.querySelectorAll('[id^="enc-countdown-"]');
  countdowns.forEach(el => {
    const fin = el.dataset.fin;
    if (!fin) return;
    const update = () => { el.textContent = _encuestaCountdown(fin); };
    update();
    const timer = setInterval(() => {
      update();
      if (_encuestaCountdown(fin) === 'Cerrada') clearInterval(timer);
    }, 60000);
  });
}



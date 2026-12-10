/* ═══════════════════════════════════════════════════════
   SECCIÓN: TORNEOS PRIVADOS BGA & RINCÓN DE LA FAMA
   ═══════════════════════════════════════════════════════ */

function renderTorneos(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const torneosObj = d?.torneos || {};
  const activos = torneosObj.activos || [];
  const fama = torneosObj.rincon_fama || [];

  // Muro de seguridad: Si no está autenticado, pantalla de bloqueo
  if (!isAuth) {
    el.innerHTML = `
      ${renderSectionHero('🏆 Torneos Privados BGA', 'Competencias oficiales en Board Game Arena exclusivas para la comunidad', 'ACCESO EXCLUSIVO')}
      
      <div class="card glow" style="margin: 30px auto; max-width: 620px; text-align: center; padding: 44px 24px; border: 1px solid rgba(245, 158, 11, 0.45); background: linear-gradient(145deg, #161226 0%, #0d0c1c 100%); border-radius: var(--radius-lg); box-shadow: 0 12px 45px rgba(0,0,0,0.7), 0 0 25px rgba(245, 158, 11, 0.15);">
        <div style="font-size: 3.8rem; margin-bottom: 12px; filter: drop-shadow(0 0 16px rgba(245, 158, 11, 0.45));">🔒</div>
        <h2 style="color: var(--text, #fff); font-size: 1.45rem; font-weight: 800; margin-bottom: 10px;">Sala Privada de Torneos BGA</h2>
        <p style="color: var(--text-dim, #9ca3af); font-size: 0.92rem; max-width: 480px; margin: 0 auto 18px auto; line-height: 1.6;">
          Los torneos de Board Game Arena y sus enlaces directos son de carácter estrictamente privado para los miembros de <strong>Amigos Jugones</strong> para evitar intrusos.
        </p>

        <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius-sm); padding: 12px 16px; margin: 0 auto 24px auto; max-width: 480px; font-size: 0.8rem; color: #fde68a; line-height: 1.45; text-align: left;">
          <strong style="color: #f59e0b; display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <span>🛡️</span> Protección de Enlace Seguro
          </strong>
          Identifícate con tu Nick de miembro verificado para desbloquear los enlaces de acceso directo a los torneos activos y consultar el Rincón de la Fama.
        </div>

        <button onclick="AuthManager.showModal({ reason: 'Identifícate con tus credenciales de miembro para ingresar a los torneos privados de BGA.' })" class="btn btn-primary" style="padding: 13px 30px; font-size: 0.95rem; font-weight: 800; background: linear-gradient(135deg, #f59e0b 0%, #db2777 50%, #7c3aed 100%); color: white; border: none; border-radius: var(--radius-sm); cursor: pointer; letter-spacing: 0.5px; text-transform: uppercase; box-shadow: 0 4px 18px rgba(245, 158, 11, 0.35);">
          Desbloquear Torneos 🏆
        </button>
      </div>
    `;
    return;
  }

  // Si está autenticado: Renderizar Lobby en Vivo, Historial y Salón de Campeones
  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 300px;">
        ${renderSectionHero('🏆 Torneos Privados BGA', 'Seguimiento en vivo de inscritos, rondas, podios y Salón de Campeones')}
      </div>
      <div class="radar-cta-card card" style="border-color: rgba(245, 158, 11, 0.35);">
        <div class="cta-icon" style="background: linear-gradient(135deg, rgba(245,158,11,0.2), rgba(219,39,119,0.2)); border: 1px solid rgba(245,158,11,0.4);">⚔️</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿Cómo participar en los torneos?</div>
          <p class="cta-desc">Inscríbete en BGA con tu cuenta. El progreso, los cruces y tus medallas históricas se actualizan automáticamente.</p>
        </div>
      </div>
    </div>

    <div class="tabs-bar" id="torneo-tabs">
      <button class="tab-btn active" data-tab="activos">🔥 En Vivo <span class="nav-badge" id="torneo-badge-activos">${activos.length}</span></button>
      <button class="tab-btn" data-tab="finalizados">🏁 Finalizados <span class="nav-badge" id="torneo-badge-finalizados">0</span></button>
      <button class="tab-btn" data-tab="fama">👑 Salón de Campeones <span class="nav-badge" id="torneo-badge-fama">${fama.length}</span></button>
    </div>

    <div id="torneo-panels">
      <div class="tab-panel active" data-panel="activos" id="torneo-panel-activos">
        ${renderTorneosActivosGrid(activos)}
      </div>
      <div class="tab-panel" data-panel="finalizados" id="torneo-panel-finalizados">
        <div class="torneo-loading-box">⏳ Cargando historial de torneos BGA...</div>
      </div>
      <div class="tab-panel" data-panel="fama" id="torneo-panel-fama">
        ${renderRinconFamaGrid(fama)}
      </div>
    </div>
  `;

  setupTabs(el, 'torneo-tabs', 'torneo-panels');
  _cargarTorneosEnVivo(activos, fama);
}

async function _cargarTorneosEnVivo(activosFallback, famaFallback) {
  const apiUrl = window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function'
    ? window.AJ_CONFIG.apiUrl('/api/torneos/publico')
    : '/api/torneos/publico';
  try {
    const resp = await fetch(apiUrl);
    if (!resp.ok) return;
    const data = await resp.json();
    if (!data || !data.ok) return;

    const activosLive = Array.isArray(data.activos) ? data.activos : [];
    const finalizadosLive = Array.isArray(data.finalizados) ? data.finalizados : [];
    const campeonesLive = Array.isArray(data.campeones) ? data.campeones : [];

    const pActivos = document.getElementById('torneo-panel-activos');
    const pFin = document.getElementById('torneo-panel-finalizados');
    const pFama = document.getElementById('torneo-panel-fama');
    const bAct = document.getElementById('torneo-badge-activos');
    const bFin = document.getElementById('torneo-badge-finalizados');
    const bFama = document.getElementById('torneo-badge-fama');

    if (pActivos) {
      const htmlAct = renderTorneosActivosLive(activosLive, activosFallback);
      pActivos.innerHTML = htmlAct;
      if (bAct) bAct.textContent = String(activosLive.length || (activosFallback ? activosFallback.length : 0));
    }
    if (pFin) {
      pFin.innerHTML = renderTorneosFinalizadosLive(finalizadosLive);
      if (bFin) bFin.textContent = String(finalizadosLive.length);
    }
    if (pFama) {
      pFama.innerHTML = renderSalonCampeonesLive(campeonesLive, famaFallback);
      if (bFama) bFama.textContent = String(campeonesLive.length || (famaFallback ? famaFallback.length : 0));
    }
  } catch (e) {
    // Fallback silencioso a datos.json ya renderizado
  }
}

function renderTorneosActivosLive(liveItems, fallbackItems) {
  if ((!liveItems || liveItems.length === 0) && (!fallbackItems || fallbackItems.length === 0)) {
    return renderComingSoon('🏆', 'Torneos BGA', 'No hay torneos activos en este momento. ¡Atento a los avisos oficiales para la próxima convocatoria!');
  }
  const liveCards = (liveItems || []).map(t => renderTorneoLiveCard(t, false)).join('');
  const liveUrls = new Set((liveItems || []).map(t => String(t.bga_url || '').trim()).filter(Boolean));
  const extraFallback = (fallbackItems || []).filter(f => !liveUrls.has(String(f.bga_url || '').trim()));
  const fallbackCards = extraFallback.map(t => renderTorneoCard(t)).join('');
  return `<div class="torneo-live-stack">${liveCards}${fallbackCards ? `<div class="torneo-grid">${fallbackCards}</div>` : ''}</div>`;
}

function renderTorneosFinalizadosLive(items) {
  if (!items || items.length === 0) {
    return renderComingSoon('🏁', 'Historial de Torneos', 'Aún no hay torneos finalizados sincronizados desde BGA.');
  }
  return `<div class="torneo-live-stack">${items.map(t => renderTorneoLiveCard(t, true)).join('')}</div>`;
}

function _getTorneoProgressStep(t, isFinished) {
  if (isFinished) return { pct: 100, label: 'Finalizado', step: 3 };
  const st = String(t.status || '').toLowerCase();
  const hasRounds = t.detalle && t.detalle.bracket && Array.isArray(t.detalle.bracket.rounds) && t.detalle.bracket.rounds.length > 0;
  const hasScores = Array.isArray(t.participantes) && t.participantes.some(p => p.rank_actual && Number(p.rank_actual) < 999);
  if (st.includes('curso') || st.includes('progreso') || hasRounds || hasScores || Number(t.current_round || 0) > 0) {
    const rnd = t.current_round ? `Ronda ${t.current_round}` : 'En Curso';
    return { pct: 66, label: rnd, step: 2 };
  }
  return { pct: 33, label: 'Inscripciones', step: 1 };
}

function renderTorneoLiveCard(t, isFinished) {
  const nombre = escapeHtml(t.tournament_name || 'Torneo BGA');
  const juego = escapeHtml(t.game || 'Board Game Arena');
  const participantes = Array.isArray(t.participantes) ? t.participantes : [];
  const totalPlayers = Math.max(Number(t.total_players || 0), participantes.length);
  const prog = _getTorneoProgressStep(t, isFinished);
  const detalle = t.detalle || {};
  const hasBracket = detalle.bracket && Array.isArray(detalle.bracket.rounds) && detalle.bracket.rounds.length > 0;
  const bgaUrl = escapeHtml(t.bga_url || 'https://boardgamearena.com');
  const fechaStr = escapeHtml(String(t.actualizado_en || '').slice(0, 10));

  return `
    <article class="torneo-live-card card ${isFinished ? 'is-finished' : 'is-active'}">
      <div class="torneo-live-top">
        <div class="torneo-live-title-wrap">
          <div class="torneo-live-badges">
            <span class="torneo-game-pill">🎲 ${juego}</span>
            <span class="torneo-state-pill ${isFinished ? 'done' : 'live'}">
              ${isFinished ? '🏁 Finalizado' : `<span class="live-dot"></span> ${escapeHtml(prog.label)}`}
            </span>
          </div>
          <h3 class="torneo-live-title">${nombre}</h3>
          <div class="torneo-live-sub">👥 ${totalPlayers} participantes · 🕒 Act. ${fechaStr || 'reciente'}</div>
        </div>
        <a href="${_safeHref(bgaUrl, 'https://boardgamearena.com')}" target="_blank" rel="noopener noreferrer" class="btn-torneo-bga-sm">
          <span>Ver en BGA ↗</span>
        </a>
      </div>

      <div class="torneo-progress-track" aria-label="Progreso del torneo">
        <div class="torneo-progress-fill" style="width:${prog.pct}%"></div>
        <div class="torneo-progress-steps">
          <span class="${prog.step >= 1 ? 'done' : ''}">1. Inscritos</span>
          <span class="${prog.step >= 2 ? 'done' : ''}">2. En Juego</span>
          <span class="${prog.step >= 3 ? 'done' : ''}">3. Podio</span>
        </div>
      </div>

      ${isFinished ? renderTorneoPodiumHTML(t, participantes, detalle) : ''}

      <details class="torneo-accordion" ${!isFinished && participantes.length > 0 && participantes.length <= 16 ? '' : ''}>
        <summary>👥 Lista de inscritos (${participantes.length})</summary>
        <div class="torneo-inscritos-chips">
          ${participantes.length === 0
      ? '<span class="torneo-empty-note">Aún no se sincronizaron participantes.</span>'
      : participantes.map(p => {
        const club = p.nick_web || p.nick_aj;
        const bga = p.bga_username || '';
        const rk = (p.rank_actual && Number(p.rank_actual) < 999) ? `#${p.rank_actual} ` : '';
        return `
                  <span class="torneo-player-chip ${club ? 'linked' : ''}">
                    ${rk ? `<strong>${rk}</strong>` : ''}
                    <span>${escapeHtml(club || bga)}</span>
                    ${club && bga && club.toLowerCase() !== bga.toLowerCase() ? `<small>BGA: ${escapeHtml(bga)}</small>` : ''}
                  </span>
                `;
      }).join('')}
        </div>
      </details>

      ${hasBracket ? `
        <details class="torneo-accordion" ${!isFinished ? 'open' : ''}>
          <summary>⚔️ Cuadro de llaves (${detalle.bracket.rounds.length} rondas)</summary>
          ${renderTorneoBracketHTML(detalle.bracket)}
        </details>
      ` : (participantes.some(p => p.rank_actual && Number(p.rank_actual) < 999) ? `
        <details class="torneo-accordion" ${!isFinished ? 'open' : ''}>
          <summary>📊 Clasificación actual</summary>
          ${renderTorneoSwissHTML(participantes)}
        </details>
      ` : '')}
    </article>
  `;
}

function renderTorneoPodiumHTML(t, participantes, detalle) {
  const pod = detalle && detalle.podium ? detalle.podium : null;
  let first = pod && pod.first ? [pod.first] : [];
  let second = pod && pod.second ? [pod.second] : [];
  let thirds = pod && Array.isArray(pod.thirds) ? pod.thirds : [];

  if (first.length === 0) first = participantes.filter(p => Number(p.rank_actual) === 1);
  if (second.length === 0) second = participantes.filter(p => Number(p.rank_actual) === 2);
  if (thirds.length === 0) thirds = participantes.filter(p => Number(p.rank_actual) === 3);

  const fmtNames = (arr, fallback) => {
    if (!arr || arr.length === 0) return fallback;
    return arr.map(x => escapeHtml(x.nick_web || x.nick_aj || x.name || x.bga_username || fallback)).join('<br>');
  };

  return `
    <div class="fama-podium torneo-podium-live">
      <div class="fama-step plata">
        <div class="fama-step-badge">🥈 2.°</div>
        <div class="fama-step-nick">${fmtNames(second, '—')}</div>
        <div class="fama-step-pillar"></div>
      </div>
      <div class="fama-step oro">
        <div class="fama-crown">👑</div>
        <div class="fama-step-badge">🥇 1.° CAMPEÓN</div>
        <div class="fama-step-nick">${fmtNames(first, '—')}</div>
        <div class="fama-step-pillar"></div>
      </div>
      <div class="fama-step bronce">
        <div class="fama-step-badge">🥉 3.°${thirds.length > 1 ? ` (x${thirds.length})` : ''}</div>
        <div class="fama-step-nick">${fmtNames(thirds, '—')}</div>
        <div class="fama-step-pillar"></div>
      </div>
    </div>
  `;
}

function renderTorneoBracketHTML(bracket) {
  const rounds = bracket.rounds || [];
  return `
    <div class="torneo-bracket-scroll">
      ${rounds.map(r => `
        <div class="torneo-bracket-round">
          <div class="torneo-bracket-round-title">${escapeHtml(r.name || 'Ronda')}</div>
          <div class="torneo-bracket-matches">
            ${(r.matches || []).map(m => {
    const st = String(m.status || '').toLowerCase();
    const isLive = st.includes('curso') || st.includes('progreso');
    const pList = Array.isArray(m.players) ? m.players : [];
    return `
                <div class="torneo-match-box ${isLive ? 'is-live' : ''}">
                  <div class="torneo-match-status">${escapeHtml(m.status || '')}</div>
                  ${pList.map(pl => {
      const isWin = String(pl.rank || '') === '1' || pl.isWinner;
      return `
                      <div class="torneo-match-player ${isWin ? 'winner' : ''}">
                        <span>${escapeHtml(pl.name || 'Por definir')}</span>
                        ${pl.rank ? `<small>${escapeHtml(String(pl.rank))}.°</small>` : ''}
                      </div>
                    `;
    }).join('')}
                </div>
              `;
  }).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderTorneoSwissHTML(participantes) {
  const sorted = [...participantes].sort((a, b) => (Number(a.rank_actual || 999) - Number(b.rank_actual || 999)));
  return `
    <div class="torneo-swiss-list">
      ${sorted.map(p => {
    const rk = Number(p.rank_actual || 0);
    const medal = rk === 1 ? '🥇' : rk === 2 ? '🥈' : rk === 3 ? '🥉' : (rk > 0 && rk < 999 ? `#${rk}` : '•');
    const name = escapeHtml(p.nick_web || p.nick_aj || p.bga_username || 'Jugador');
    const score = escapeHtml(String(p.score || ''));
    return `
          <div class="torneo-swiss-row rank-${rk <= 3 ? rk : 'other'}">
            <span class="swiss-rank">${medal}</span>
            <span class="swiss-name">${name}</span>
            <span class="swiss-score">${score ? `⭐ ${score}` : ''}</span>
          </div>
        `;
  }).join('')}
    </div>
  `;
}

function renderSalonCampeonesLive(campeones, famaFallback) {
  if (!campeones || campeones.length === 0) {
    return renderRinconFamaGrid(famaFallback);
  }
  return `
    <div class="campeones-list">
      ${campeones.map((c, idx) => `
        <details class="campeon-row card" ${idx < 3 ? 'open' : ''}>
          <summary class="campeon-summary">
            <div class="campeon-rank">#${idx + 1}</div>
            <div class="campeon-info">
              <div class="campeon-name">${escapeHtml(c.jugador)} ${c.vinculado ? '<span class="campeon-linked" title="Miembro web verificado">🔗</span>' : ''}</div>
              <div class="campeon-xp">⭐ ${Number(c.puntos_torneos || 0)} XP · ${c.total_podios} podio(s)</div>
            </div>
            <div class="campeon-medals">
              ${c.oro ? `<span class="medal-pill oro">🥇 ${c.oro}</span>` : ''}
              ${c.plata ? `<span class="medal-pill plata">🥈 ${c.plata}</span>` : ''}
              ${c.bronce ? `<span class="medal-pill bronce">🥉 ${c.bronce}</span>` : ''}
            </div>
          </summary>
          <div class="campeon-torneos-list">
            ${(c.torneos || []).map(t => {
    const m = t.rank === 1 ? '🥇 1.°' : t.rank === 2 ? '🥈 2.°' : '🥉 3.°';
    return `
                <div class="campeon-torneo-item">
                  <span>${m}</span>
                  <strong>${escapeHtml(t.tournament_name)}</strong>
                  <small>🎲 ${escapeHtml(t.game || 'BGA')} · ${escapeHtml(t.fecha || '')}</small>
                </div>
              `;
  }).join('')}
          </div>
        </details>
      `).join('')}
    </div>
  `;
}

function renderTorneosActivosGrid(items) {
  if (!items || items.length === 0) {
    return renderComingSoon('🏆', 'Torneos BGA', 'No hay torneos activos en este momento. ¡Atento a los avisos oficiales para la próxima convocatoria!');
  }

  return `
    <div class="torneo-grid">
      ${items.map(t => renderTorneoCard(t)).join('')}
    </div>
  `;
}

function renderTorneoCard(t) {
  const currentNick = window.AuthManager ? (window.AuthManager.getNick() || '').toUpperCase() : '';
  const isAdmin = currentNick === 'BLACK' || (window.AuthManager && window.AuthManager.isAdmin && window.AuthManager.isAdmin());

  const statusClass = t.estado === 'en_curso' ? 'en_curso' : 'inscripciones';
  const statusBadge = t.estado_label || (t.estado === 'en_curso' ? '🟢 En Curso' : '🟡 Inscripciones');

  return `
    <article class="torneo-card card">
      <div class="torneo-card-media">
        <img src="${t.imagen || 'imagenes/LOGO%20AMIGOS%20JUGONES.png'}" alt="${t.juego}" class="torneo-card-img" loading="lazy">
        <span class="torneo-status-badge ${statusClass}">${statusBadge}</span>
        <span class="torneo-game-tag">🎲 ${t.juego}</span>
      </div>

      <div class="torneo-card-body">
        <h3 class="torneo-card-title">${t.titulo}</h3>
        
        <div class="torneo-meta-list">
          <div class="torneo-meta-item">
            <span>📅</span> <span><strong>Horario:</strong> ${t.fecha_display || (t.fecha + ' ' + t.hora)}</span>
          </div>
          <div class="torneo-meta-item">
            <span>⏱️</span> <span><strong>Modalidad:</strong> ${t.modalidad || 'En vivo'}</span>
          </div>
          <div class="torneo-meta-item">
            <span>♟️</span> <span><strong>Formato:</strong> ${t.formato || 'Suizo'}</span>
          </div>
          <div class="torneo-meta-item">
            <span>👥</span> <span><strong>Cupos:</strong> ${t.inscritos_count || 0} / ${t.cupos_max || 16} jugadores</span>
          </div>
          ${t.puntos_premio ? `
          <div class="torneo-meta-item premio">
            <span>🎁</span> <span><strong>Premio:</strong> ${t.puntos_premio}</span>
          </div>` : ''}
        </div>
      </div>

      <div class="torneo-card-footer">
        <a href="${_safeHref(t.bga_url, 'https://boardgamearena.com')}" target="_blank" class="btn-torneo-bga" rel="noopener noreferrer">
          <span>🏆</span> <span>Entrar al Torneo en BGA ↗</span>
        </a>
        ${isAdmin ? `
          <button onclick="revocarTorneo('${t.id}')" class="btn-torneo-revocar" title="Revocar torneo (solo administradores)">
            <span>🚫</span> <span>Revocar</span>
          </button>
        ` : ''}
      </div>
    </article>
  `;
}

function revocarTorneo(id) {
  if (confirm('¿Estás seguro de que deseas revocar/cancelar este torneo? Se removerá del panel para los miembros.')) {
    const btn = event.target.closest('button');
    const card = btn ? btn.closest('.torneo-card') : null;
    if (card) {
      card.style.opacity = '0.3';
      card.style.pointerEvents = 'none';
      setTimeout(() => card.remove(), 400);
    }
    alert('Torneo revocado. Puedes notificar al grupo o a Lunara para cancelar la mesa en BGA.');
  }
}
window.revocarTorneo = revocarTorneo;

function renderRinconFamaGrid(items) {
  if (!items || items.length === 0) {
    return renderComingSoon('👑', 'Rincón de la Fama', 'Aún no se han registrado podios históricos de torneos BGA.');
  }

  return `
    <div class="fama-grid">
      ${items.map(f => renderFamaCard(f)).join('')}
    </div>
  `;
}

function renderFamaCard(f) {
  return `
    <article class="fama-card card">
      <div class="fama-card-header">
        <div class="fama-header-info">
          <span class="fama-game-badge">🎲 ${f.juego}</span>
          <h3 class="fama-title">${f.torneo_titulo}</h3>
          <span class="fama-date">📅 ${f.fecha} · ${f.participantes || 0} competidores</span>
        </div>
      </div>

      <!-- Podio de Honor (3 escalones) -->
      <div class="fama-podium">
        <!-- 2do Lugar (Plata) -->
        <div class="fama-step plata">
          <div class="fama-step-badge">🥈 2°</div>
          <div class="fama-step-nick">${f.plata?.nick || 'Plata'}</div>
          <div class="fama-step-pillar"></div>
        </div>

        <!-- 1er Lugar (Oro - Centro más alto) -->
        <div class="fama-step oro">
          <div class="fama-crown">👑</div>
          <div class="fama-step-badge">🥇 1° CAMPEÓN</div>
          <div class="fama-step-nick">${f.oro?.nick || 'Oro'}</div>
          <div class="fama-step-pillar"></div>
        </div>

        <!-- 3er Lugar (Bronce) -->
        <div class="fama-step bronce">
          <div class="fama-step-badge">🥉 3°</div>
          <div class="fama-step-nick">${f.bronce?.nick || 'Bronce'}</div>
          <div class="fama-step-pillar"></div>
        </div>
      </div>

      ${f.descripcion ? `
        <div class="fama-desc">
          <span>📜</span> <em>"${f.descripcion}"</em>
        </div>
      ` : ''}
    </article>
  `;
}


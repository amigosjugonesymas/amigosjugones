/* === Amigos Jugones — crea-juego.js === */
function renderCreaJuego(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const currentNick = window.AuthManager ? window.AuthManager.getNick() : 'Invitado';
  const currentPoints = window.AuthManager ? window.AuthManager.getPoints() : 0;

  if (!isAuth) {
    el.innerHTML = `
      ${renderSectionHero('🧩 Crea un Juego', 'Generadores de desafíos visuales oficiales del Club', 'EXCLUSIVO MIEMBROS')}
      <div class="card glow" style="margin: 30px auto; max-width: 620px; text-align: center; padding: 40px 24px; border: 1px solid rgba(168, 85, 247, 0.45); background: linear-gradient(145deg, #121028 0%, #0d0d1e 100%); border-radius: var(--radius-lg);">
        <div style="font-size: 3.5rem; margin-bottom: 12px;">🔒</div>
        <h2 style="color: var(--text); font-size: 1.4rem; font-weight: 800; margin-bottom: 8px;">Zona Exclusiva para Miembros</h2>
        <p style="color: var(--text-dim); font-size: 0.9rem; max-width: 480px; margin: 0 auto 20px auto; line-height: 1.6;">
          Identifícate con tu cuenta del grupo para crear desafíos en segundos y compartirlos por WhatsApp.
        </p>
        <button onclick="AuthManager.showModal({ reason: 'Identifícate para acceder a los Generadores de Desafíos.' })" class="arcade-start-btn" style="padding: 13px 26px; font-size: 0.95rem; font-weight: 800; background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; border: none; border-radius: var(--radius-sm); cursor: pointer;">
          Desbloquear Generadores 🚀
        </button>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    <div class="games-suite-page">
      <div class="radar-header-v2 flex justify-between items-center gap-16 mb-8" style="flex-wrap: wrap;">
        <div style="flex: 1 1 auto; min-width: 260px;">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
            <h1 style="font-size: 1.55rem; font-weight: 900; margin: 0; background: linear-gradient(90deg, var(--primary-light), var(--accent)); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">🧩 Crea un Juego</h1>
            <span class="badge" style="background:rgba(16, 185, 129, 0.15); color:var(--green); border:1px solid var(--green); font-size:0.65rem; padding: 2px 7px;">100% GRATIS · COMUNIDAD</span>
          </div>
          <p style="font-size: 0.8rem; color: var(--text-dim); margin: 0;">Generadores de desafíos visuales en HD para compartir al instante en el grupo.</p>
        </div>
        <div class="card glow" style="padding: 6px 14px; background: linear-gradient(135deg, rgba(124, 58, 237, 0.15) 0%, rgba(236, 72, 153, 0.12) 100%); border: 1px solid rgba(168, 85, 247, 0.4); border-radius: var(--radius); display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
          <span style="font-size: 0.95rem; font-weight: 800; color: var(--text);">👤 ${escapeHtml(currentNick)}</span>
          <span style="font-size: 0.85rem; font-family: 'JetBrains Mono', monospace; color: var(--gold); font-weight: 700;">🪙 ${currentPoints} PTS</span>
        </div>
      </div>
      <div class="games-appstore-scroll">
        <div class="games-appstore-grid">
          ${GAMES_CATALOG.map(game => `
            <a href="${_safeHref(game.url, '#')}" target="_blank" rel="noopener noreferrer" class="game-appstore-card" style="--game-color: ${game.color};" title="Abrir ${game.title}">
              <div class="game-card-glow"></div>
              <div class="game-card-header">
                <div class="game-card-icon-wrap"><span class="game-card-icon">${game.icon}</span></div>
                <div class="game-card-meta">${game.badge ? `<span class="game-card-badge">${game.badge}</span>` : ''}</div>
              </div>
              <div class="game-card-body">
                <div class="game-card-title">${game.title}</div>
                <div class="game-card-tagline">${game.tagline}</div>
                <p class="game-card-desc">${game.desc}</p>
              </div>
              <div class="game-card-footer">
                <span class="game-card-open-btn">Crear desafío ↗</span>
              </div>
              <div class="game-card-color-bar"></div>
            </a>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

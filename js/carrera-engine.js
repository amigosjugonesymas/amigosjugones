/* ═══════════════════════════════════════════════════════
   SECCIÓN: CIRCUITO BLACK — JUEGO DE CARRERAS ARCADE
   Motor: Canvas 2D | Perspectiva 3D | Obstáculos reales
   ═══════════════════════════════════════════════════════ */

// ─── ESTADO DEL MINI-RANKING (localStorage + datos.json) ───────────────────

const CB_DEFAULT_RANKING = [
  { pilot: 'Nico (Admin)', km: 2840, date: '12/10', car: '🏎️', rent: '+3 PTS/día' },
  { pilot: 'Jess_RedBlack', km: 2210, date: '11/10', car: '🚀', rent: '+2 PTS/día' },
  { pilot: 'Lord Ricardragon', km: 1750, date: '10/10', car: '⚡', rent: '+1 PTS/día' },
  { pilot: 'Karlita', km: 1120, date: '09/10', car: '🏎️', rent: '-' },
  { pilot: 'Angel V.', km: 880, date: '08/10', car: '🚀', rent: '-' }
];

function getCbRanking() {
  try {
    const d = localStorage.getItem('cb_ranking_v2');
    if (d) return JSON.parse(d);
  } catch (e) { /**/ }
  return CB_DEFAULT_RANKING;
}

function saveCbRanking(ranking) {
  try { localStorage.setItem('cb_ranking_v2', JSON.stringify(ranking)); } catch (e) { /**/ }
}

function updateCbRankingWithScore(pilot, km) {
  let ranking = getCbRanking();
  const dateStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  const car = ['🏎️', '🚀', '⚡'][Math.floor(Math.random() * 3)];
  ranking.push({ pilot, km, date: dateStr, car, rent: '-' });
  ranking.sort((a, b) => b.km - a.km);
  ranking = ranking.slice(0, 5);
  const rents = ['+3 PTS/día', '+2 PTS/día', '+1 PTS/día'];
  ranking.forEach((r, i) => { r.rent = rents[i] || '-'; });
  saveCbRanking(ranking);
}

// ─── MOTOR DEL JUEGO ARCADE (Canvas 2D) ────────────────────────────────────

let cbLogoImg = null;
let cbCanUseLogoImg = (typeof window !== 'undefined' && window.location.protocol !== 'file:');
function getCbLogo() {
  if (!cbLogoImg && cbCanUseLogoImg) {
    try {
      cbLogoImg = new Image();
      cbLogoImg.crossOrigin = 'anonymous';
      cbLogoImg.src = 'imagenes/LOGO AMIGOS JUGONES.png';
    } catch (e) {
      cbCanUseLogoImg = false;
    }
  }
  return cbLogoImg;
}
if (cbCanUseLogoImg) getCbLogo();

let cbGame = null; // referencia al loop del juego

function renderCarrera(el, d) {
  if (d && Array.isArray(d.carrera_ranking) && d.carrera_ranking.length > 0) {
    saveCbRanking(d.carrera_ranking);
  }

  // Detener cualquier loop de juego anterior
  if (cbGame && cbGame.running) {
    cbGame.running = false;
    cbGame.cleanup();
  }

  const isAuth = Boolean(window.AuthManager && window.AuthManager.isAuthenticated());
  const currentNick = isAuth ? window.AuthManager.getNick() : (localStorage.getItem('cb_pilot_name') || '');
  const currentPoints = isAuth ? window.AuthManager.getPoints() : 0;

  el.innerHTML = `
    <div class="carrera-suite-page">

      <!-- Encabezado -->
      <div class="radar-header-v2 flex justify-between items-center gap-24 mb-16" style="flex-wrap:wrap;">
        <div>
          <div class="title-with-badge flex items-center gap-12 mb-8">
            <h1 class="text-3xl font-extrabold m-0 flex items-center gap-8" style="color:#fff;letter-spacing:-0.5px;">
              <img src="imagenes/LOGO AMIGOS JUGONES.png" alt="Amigos Jugones" style="width:34px;height:34px;object-fit:contain;filter:drop-shadow(0 0 8px rgba(245,158,11,0.6));">
              Circuito Black
            </h1>
            <span class="badge" style="background:rgba(249,115,22,.15);color:#f97316;border:1px solid rgba(249,115,22,.4);font-size:.72rem;font-weight:800;">ARCADE · SUMIDERO</span>
          </div>
          <p class="text-sm m-0" style="color:var(--text-dim);line-height:1.5;">
            Esquiva los autos rivales y acumula la mayor distancia. El <strong>Top 3 del podio</strong> cobra <strong>renta pasiva diaria</strong> de puntos. <kbd style="background:rgba(255,255,255,.1);border-radius:4px;padding:1px 6px;">← →</kbd> / <kbd style="background:rgba(255,255,255,.1);border-radius:4px;padding:1px 6px;">A D</kbd> o toca los laterales de la pantalla.
          </p>
        </div>
        <div class="card glow flex items-center gap-12" style="padding:10px 18px;border-color:rgba(249,115,22,.4);background:rgba(249,115,22,.05);">
          <span style="font-size:1.5rem;">🎫</span>
          <div>
            <div style="font-size:.7rem;color:var(--text-dim);text-transform:uppercase;font-weight:700;">Ticket de Entrada</div>
            <div style="font-size:.95rem;font-weight:800;color:#f97316;">10 PTS por tanda</div>
          </div>
        </div>
      </div>

      <!-- Grid principal -->
      <div class="carrera-scroll-viewport">
        <div class="carrera-layout-grid">

          <!-- Columna 1: Canvas del juego -->
          <div id="cb-game-col" class="flex flex-col gap-12">
            <!-- Pantalla de setup / resultado -->
            <div id="cb-screen-setup" class="card glow flex flex-col gap-16" style="padding:24px;border-color:rgba(236,72,153,.4);">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-12">
                  <img src="imagenes/LOGO AMIGOS JUGONES.png" alt="Amigos Jugones" style="width:68px;height:68px;object-fit:contain;filter:drop-shadow(0 0 18px rgba(245,158,11,0.65)) drop-shadow(0 0 6px rgba(245,158,11,0.35));">
                  <div>
                    <h2 class="text-xl font-extrabold m-0" style="color:#fff;">Parrilla de Salida</h2>
                    <p class="text-xs m-0" style="color:var(--text-dim);">Ingresa tu nick y elige tu bólido oficial.</p>
                  </div>
                </div>
                <button type="button" onclick="window.cbToggleFullscreen()" class="cb-hud-btn" style="padding:7px 12px;font-size:0.8rem;gap:6px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.2);border-radius:8px;">
                  ⛶ Pantalla Completa
                </button>
              </div>

              <!-- Tarjeta de Saldo y Estado del Piloto -->
              <div id="cb-player-status-card" style="display:flex; justify-content:space-between; align-items:center; background:rgba(124,58,237,0.15); border:1px solid rgba(168,85,247,0.35); padding:12px 16px; border-radius:10px;">
                <div>
                  <div style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; font-weight:700;">Piloto Identificado</div>
                  <div style="font-size:0.95rem; font-weight:800; color:#fff;" id="cb-status-nick">${isAuth ? `👤 ${currentNick}` : 'Invitado (Sin verificar)'}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:0.72rem; color:var(--text-dim); text-transform:uppercase; font-weight:700;">Tu Saldo Actual</div>
                  <div style="font-family:'JetBrains Mono',monospace; font-size:1.15rem; font-weight:900; color:#f59e0b;" id="cb-status-pts">🪙 ${currentPoints} PTS</div>
                </div>
              </div>

              <div>
                <label style="display:block;font-size:.8rem;font-weight:700;color:var(--text-dim);text-transform:uppercase;margin-bottom:8px;">Tu Nick en WhatsApp:</label>
                <input type="text" id="cb-pilot-input" placeholder="Ej: Nico, Jess, Ricardragon..."
                  value="${escapeHtml(currentNick || '')}" maxlength="25"
                  style="width:100%;padding:12px 16px;background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.15);border-radius:10px;color:#fff;font-size:1rem;font-weight:700;outline:none;box-sizing:border-box;">
              </div>

              <!-- Selector de color de bólido -->
              <div>
                <label style="display:block;font-size:.8rem;font-weight:700;color:var(--text-dim);text-transform:uppercase;margin-bottom:8px;">Elige tu Bólido:</label>
                <div style="display:flex;gap:10px;">
                  ${[
      { id: 'cyan', name: 'Cyber Phantom', color: '#06b6d4' },
      { id: 'pink', name: 'Crimson Fury', color: '#ec4899' },
      { id: 'gold', name: 'Neon Viper', color: '#f59e0b' }
    ].map(car => `
                    <div class="cb-car-pick card" onclick="window.cbPickCar('${car.id}')" data-carid="${car.id}"
                      style="flex:1;padding:12px;cursor:pointer;text-align:center;border-color:rgba(255,255,255,.08);transition:all .2s;">
                      <div style="width:38px;height:26px;background:${car.color};border-radius:6px;margin:0 auto 6px;box-shadow:0 0 12px ${car.color}88;display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid rgba(255,255,255,0.3);">
                        <img src="imagenes/LOGO AMIGOS JUGONES.png" style="width:22px;height:22px;object-fit:contain;">
                      </div>
                      <span style="font-size:.78rem;font-weight:700;color:var(--text-dim);">${car.name}</span>
                    </div>
                  `).join('')}
                </div>
              </div>

              <div style="background:rgba(0,0,0,.4);border-radius:10px;padding:14px;font-size:.82rem;line-height:1.6;color:var(--text-dim);border-left:3px solid var(--accent);">
                <strong style="color:#fff;">Controles:</strong><br>
                🖥️ <strong>Flechas ← →</strong> o teclas <strong>A / D</strong> para cambiar de carril.<br>
                📱 <strong>Desliza</strong> el dedo izquierda / derecha en el canvas.<br>
                Sobrevive el máximo tiempo posible y acumula KM. 3 vidas. 🏁
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,.45);padding:10px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.08);">
                <div class="flex items-center gap-8">
                  <span style="font-size:1.1rem;">⛶</span>
                  <div>
                    <div style="font-size:.82rem;font-weight:800;color:#fff;">Jugar en Pantalla Completa</div>
                    <div style="font-size:.68rem;color:var(--text-dim);">Entrar automáticamente en pantalla completa al arrancar</div>
                  </div>
                </div>
                <input type="checkbox" id="cb-auto-fullscreen-check" checked style="width:18px;height:18px;accent-color:#06b6d4;cursor:pointer;">
              </div>

              <button onclick="window.cbLaunchGame()" class="cb-btn-nitro" style="width:100%;font-size:1.15rem;padding:16px;">
                🚦 ARRANCAR MOTOR (-10 PTS)
              </button>
            </div>

            <!-- Contenedor Arcade de Circuito Black (oculto hasta arrancar) -->
            <div id="cb-canvas-wrapper" style="display:none;">
              <div id="cb-game-cabinet">
                <canvas id="cb-canvas"></canvas>
                <!-- Barra de Controles Arcade (HUD interactivo HTML ubicado abajo para no obstruir los KM ni la telemetría) -->
                <!-- No se graba en el video porque son botones HTML fuera del canvas -->
                <div id="cb-hud-controls" style="position:absolute;bottom:12px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:center;pointer-events:auto;z-index:6;">
                  <div style="display:flex;gap:6px;align-items:center;">
                    <button id="cb-btn-record" onclick="window.cbToggleRecord()" title="Grabar Partida (MP4 con audio)" class="cb-hud-btn" style="background:rgba(220,38,38,0.3);border:1px solid rgba(239,68,68,0.5);color:#fca5a5;font-weight:800;font-size:0.68rem;padding:5px 9px;border-radius:6px;letter-spacing:0.5px;box-shadow:0 2px 8px rgba(0,0,0,0.5);">
                      <span class="cb-rec-pulse cb-blinking" style="width:7px;height:7px;border-radius:50%;background:#ef4444;display:inline-block;box-shadow:0 0 6px #ef4444;margin-right:4px;"></span>
                      <span id="cb-rec-text">REC</span>
                    </button>
                  </div>
                  <div style="display:flex;gap:5px;align-items:center;">
                    <button id="cb-btn-music" onclick="window.cbToggleMusic()" title="Silenciar / Activar Música" class="cb-hud-btn" style="width:28px;height:28px;padding:0;font-size:0.8rem;box-shadow:0 2px 8px rgba(0,0,0,0.5);">🎵</button>
                    <button id="cb-btn-sfx" onclick="window.cbToggleSfx()" title="Silenciar / Activar Efectos" class="cb-hud-btn" style="width:28px;height:28px;padding:0;font-size:0.8rem;box-shadow:0 2px 8px rgba(0,0,0,0.5);">🔊</button>
                    <button id="cb-btn-fs" onclick="window.cbToggleFullscreen()" title="Pantalla Completa" class="cb-hud-btn" style="width:28px;height:28px;padding:0;font-size:0.85rem;box-shadow:0 2px 8px rgba(0,0,0,0.5);">⛶</button>
                  </div>
                </div>

                <!-- Overlay de pausa / flash / arrancada -->
                <div id="cb-overlay-msg" style="display:none;position:absolute;inset:0;background:rgba(0,0,0,.75);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:10;backdrop-filter:blur(6px);">
                  <img src="imagenes/LOGO AMIGOS JUGONES.png" alt="Amigos Jugones" style="width:80px;height:80px;object-fit:contain;filter:drop-shadow(0 0 20px rgba(245,158,11,0.7)) drop-shadow(0 0 8px rgba(245,158,11,0.4));margin-bottom:4px;">
                  <div id="cb-overlay-icon" style="font-size:4rem;"></div>
                  <div id="cb-overlay-title" style="font-size:2rem;font-weight:900;color:#fff;"></div>
                  <div id="cb-overlay-sub" style="font-size:.9rem;color:var(--text-dim);text-align:center;max-width:280px;"></div>
                  <button id="cb-overlay-btn" style="margin-top:8px;padding:12px 28px;background:linear-gradient(135deg,#f97316,#ec4899);border:none;border-radius:10px;color:#fff;font-size:1rem;font-weight:800;cursor:pointer;"></button>
                </div>
              </div>
            </div>
          </div>

          <!-- Columna 2: Mini-Ranking -->
          <div class="card glow flex flex-col gap-16" style="padding:20px;border-color:rgba(6,182,212,.3);">
            <div class="flex justify-between items-center" style="border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:12px;">
              <div>
                <div class="text-xs uppercase font-bold" style="color:var(--cyan);letter-spacing:1px;">Mini-Ranking Oficial</div>
                <h3 class="text-lg font-extrabold m-0" style="color:#fff;">🏆 Podio de la Pista</h3>
              </div>
              <span class="badge" style="background:rgba(16,185,129,.15);color:#10b981;border:1px solid rgba(16,185,129,.3);font-size:.7rem;">💧 Renta Pasiva</span>
            </div>
            <p class="text-xs m-0" style="color:var(--text-dim);line-height:1.4;">
              El <strong>Top 3</strong> cobra puntos pasivos todos los días. Nadie puede destronarte sin superar tu marca.
            </p>
            <div class="cb-ranking-list" id="cb-ranking-list">
              ${renderCbRankingRows()}
            </div>
            <div class="card" style="padding:12px;background:rgba(0,0,0,.4);border-color:rgba(255,255,255,.06);font-size:.78rem;line-height:1.5;color:var(--text-dim);">
              <strong style="color:var(--text);">¿Cómo reclamar tu marca?</strong><br>
              Al terminar la partida, copia tu ficha de telemetría y envíala al grupo de WhatsApp. El Administrador dicta a Lunara tu resultado para validar el podio.
            </div>
          </div>

        </div>
      </div>
    </div>
  `;

  // Inicializar selección de bólido
  window.cbPickCar('cyan');
}

// ─── ENTRADA ARCADE DESDE JUEGOS.HTML ──────────────────────────────────────
// Valida autenticación y saldo antes de dirigir a la cabina del juego.
window.gotoArcade = function (url, gameKey) {
  if (window.AuthManager) {
    if (!window.AuthManager.isAuthenticated()) {
      window.AuthManager.showModal({
        reason: 'Identifícate como miembro del club para acceder a los juegos arcade y competir por la renta pasiva semanal.'
      });
      return;
    }

    if (!window.AuthManager.hasEnoughPoints(10)) {
      alert(`⚠️ Saldo insuficiente (${window.AuthManager.getPoints()} PTS). Necesitas al menos 10 PTS para canjear una ficha de juego.`);
      return;
    }
  }

  // Navegar a la página del juego
  window.location.href = url;
};

function renderCbRankingRows() {
  const ranking = getCbRanking();
  return ranking.map((r, i) => {
    const medals = ['🥇 1°', '🥈 2°', '🥉 3°'];
    const podiumClasses = ['podium-1', 'podium-2', 'podium-3'];
    const rentBadges = [
      '<span class="cb-rent-tag">+3 PTS/día</span>',
      '<span class="cb-rent-tag">+2 PTS/día</span>',
      '<span class="cb-rent-tag">+1 PTS/día</span>'
    ];
    return `
      <div class="cb-ranking-row ${podiumClasses[i] || ''}">
        <div class="flex items-center gap-10">
          <span style="font-weight:800;font-size:.95rem;min-width:32px;">${medals[i] || `${i + 1}°`}</span>
          <div>
            <div style="font-weight:700;color:#fff;font-size:.88rem;">${escapeHtml(r.pilot)}</div>
            <div style="font-size:.7rem;color:var(--text-dim);">${r.car || '🏎️'} · ${r.date || ''}</div>
          </div>
        </div>
        <div class="text-right">
          <div style="font-family:'JetBrains Mono',monospace;font-weight:800;color:var(--cyan);font-size:1.05rem;">${r.km.toLocaleString('es')} PTS</div>
          ${rentBadges[i] || ''}
        </div>
      </div>`;
  }).join('');
}

// ─── SELECCIÓN DE BÓLIDO ────────────────────────────────────────────────────
let cbSelectedCarColor = '#06b6d4';

window.cbPickCar = function (id) {
  const colors = { cyan: '#06b6d4', pink: '#ec4899', gold: '#f59e0b' };
  cbSelectedCarColor = colors[id] || '#06b6d4';
  document.querySelectorAll('.cb-car-pick').forEach(el => {
    const isSelected = el.dataset.carid === id;
    el.style.borderColor = isSelected ? cbSelectedCarColor : 'rgba(255,255,255,0.08)';
    el.style.background = isSelected ? 'rgba(255,255,255,0.07)' : '';
    el.querySelector('span').style.color = isSelected ? '#fff' : 'var(--text-dim)';
  });
};

// ─── LANZADOR DEL JUEGO ─────────────────────────────────────────────────────
window.cbLaunchGame = function () {
  const input = document.getElementById('cb-pilot-input');
  let name = input ? input.value.trim() : '';

  // Validación con AuthManager si está disponible
  if (window.AuthManager) {
    if (!window.AuthManager.isAuthenticated()) {
      window.AuthManager.showModal({
        reason: 'Identifícate con tus credenciales de miembro para competir en Circuito Black y validar tu puesto en el ranking semanal.'
      });
      return;
    }

    // Auto-completar nombre con el nick verificado
    const userNick = window.AuthManager.getNick();
    if (userNick && userNick !== 'Invitado') {
      name = userNick;
      if (input) input.value = userNick;
    }

    // Cobro de ficha arcade (-10 PTS) al arrancar el motor
    const debitRes = window.AuthManager.debitPoints(10, 'circuito_black');
    if (!debitRes.ok) {
      alert(`⚠️ ${debitRes.message}`);
      return;
    }

    // Actualizar visualmente el saldo en la pantalla de setup y ranking en memoria
    const ptsEl = document.getElementById('cb-status-pts');
    if (ptsEl) ptsEl.textContent = `🪙 ${debitRes.remaining} PTS`;
    if (window.App && window.App.data && Array.isArray(window.App.data.ranking_principal)) {
      const row = window.App.data.ranking_principal.find(u => u.nombre && u.nombre.toUpperCase() === name.toUpperCase());
      if (row) row.puntos = debitRes.remaining;
    }
  }

  if (!name) { alert('⚠️ Ingresa tu Nick de WhatsApp antes de arrancar.'); if (input) input.focus(); return; }
  localStorage.setItem('cb_pilot_name', name);

  const setup = document.getElementById('cb-screen-setup');
  const wrapper = document.getElementById('cb-canvas-wrapper');
  if (setup) setup.style.display = 'none';
  if (wrapper) wrapper.style.display = 'block';

  // Entrar a pantalla completa automáticamente si está habilitado
  const autoFs = document.getElementById('cb-auto-fullscreen-check');
  if (!autoFs || autoFs.checked) {
    if (wrapper) {
      if (wrapper.requestFullscreen) {
        wrapper.requestFullscreen().catch(err => console.warn('Fullscreen al arrancar:', err));
      } else if (wrapper.webkitRequestFullscreen) {
        wrapper.webkitRequestFullscreen();
      }
    }
  }

  // Pequeña pantalla de cuenta regresiva
  const ovMsg = document.getElementById('cb-overlay-msg');
  const ovIcon = document.getElementById('cb-overlay-icon');
  const ovTitle = document.getElementById('cb-overlay-title');
  const ovSub = document.getElementById('cb-overlay-sub');
  const ovBtn = document.getElementById('cb-overlay-btn');
  if (ovMsg) ovMsg.style.display = 'flex';
  if (ovIcon) ovIcon.textContent = '🚦';
  if (ovTitle) ovTitle.textContent = '¡LISTOS!';
  if (ovSub) ovSub.textContent = 'Usa ← → para cambiar de carril. Esquiva los autos rivales. Ficha canjeada (-10 PTS).';
  if (ovBtn) {
    ovBtn.textContent = '🏎️ ¡ARRANCAR!';
    ovBtn.onclick = () => {
      if (ovMsg) ovMsg.style.display = 'none';
      if ((!autoFs || autoFs.checked) && !document.fullscreenElement) {
        if (wrapper && wrapper.requestFullscreen) wrapper.requestFullscreen().catch(e => { });
      }
      startCbGame(name, cbSelectedCarColor);
    };
  }
};

// ─── SISTEMA DE AUDIO WEB AUDIO API ─────────────────────────────────────────
let cbAudioCtx = null;
let cbMasterGain = null;
let cbAudioDest = null;
let cbMusicGain = null;
let cbSfxGain = null;
let cbMusicMuted = false;
let cbSfxMuted = false;
let cbEngineOsc = null;
let cbEngineGain = null;
let cbSynthInterval = null;
let cbMusicNodes = [];

function getCbAudioCtx() {
  if (!cbAudioCtx) {
    try {
      cbAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (cbAudioCtx.createMediaStreamDestination) {
        cbAudioDest = cbAudioCtx.createMediaStreamDestination();
      }
      cbMasterGain = cbAudioCtx.createGain();
      cbMasterGain.gain.setValueAtTime(0.7, cbAudioCtx.currentTime);
      cbMasterGain.connect(cbAudioCtx.destination);
      if (cbAudioDest) {
        cbMasterGain.connect(cbAudioDest);
      }

      cbMusicGain = cbAudioCtx.createGain();
      cbMusicGain.gain.setValueAtTime(cbMusicMuted ? 0 : 0.4, cbAudioCtx.currentTime);
      cbMusicGain.connect(cbMasterGain);

      cbSfxGain = cbAudioCtx.createGain();
      cbSfxGain.gain.setValueAtTime(cbSfxMuted ? 0 : 0.7, cbAudioCtx.currentTime);
      cbSfxGain.connect(cbMasterGain);
    } catch (e) {
      console.warn('AudioContext error:', e);
    }
  }
  if (cbAudioCtx && cbAudioCtx.state === 'suspended') {
    cbAudioCtx.resume().catch(() => { });
  }
  return cbAudioCtx;
}

// Melodía Synthwave Arcade retro agradable (notas cálidas y envolventes, NO cancinas)
const CB_SYNTH_NOTES = [
  // A minor / Synthwave groove
  110.00, 110.00, 130.81, 146.83, 164.81, 146.83, 130.81, 110.00,
  164.81, 196.00, 220.00, 196.00, 164.81, 146.83, 130.81, 110.00
];
let cbSynthStep = 0;

function playCbSynthNote(ctx, freq, duration = 0.12) {
  if (cbMusicMuted || !ctx || !cbMusicGain) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle'; // Tono suave y cálido en lugar de estridente
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(350, ctx.currentTime + duration);

    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(filter);
    filter.connect(g);
    g.connect(cbMusicGain);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration + 0.05);
  } catch (e) { }
}

// Iniciar música y ronroneo suave de motor
function startCbMusic(speed = 3.5) {
  if (cbMusicMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx) return;
  stopCbMusic();

  // 1. Ronroneo de motor suave (onda senoidal con filtro paso bajo, muy confortable)
  try {
    cbEngineOsc = ctx.createOscillator();
    cbEngineGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    cbEngineOsc.type = 'sine';
    const baseFreq = 50 + (speed - 3.5) * 6;
    cbEngineOsc.frequency.setValueAtTime(baseFreq, ctx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, ctx.currentTime);

    cbEngineGain.gain.setValueAtTime(0.14, ctx.currentTime);

    cbEngineOsc.connect(filter);
    filter.connect(cbEngineGain);
    cbEngineGain.connect(cbMusicGain);

    cbEngineOsc.start();
    cbMusicNodes = [cbEngineOsc];
  } catch (e) { }

  // 2. Arpegiador / Bajo Synthwave cadencioso (130 BPM aprox)
  cbSynthStep = 0;
  if (cbSynthInterval) clearInterval(cbSynthInterval);
  cbSynthInterval = setInterval(() => {
    if (cbMusicMuted || !cbAudioCtx) return;
    const note = CB_SYNTH_NOTES[cbSynthStep % CB_SYNTH_NOTES.length];
    playCbSynthNote(cbAudioCtx, note, 0.14);
    cbSynthStep++;
  }, 160);
}

function updateCbEngineSpeed(speed) {
  if (!cbEngineOsc || !cbAudioCtx || cbMusicMuted) return;
  try {
    const baseFreq = 50 + (speed - 3.5) * 8;
    cbEngineOsc.frequency.linearRampToValueAtTime(baseFreq, cbAudioCtx.currentTime + 0.3);
  } catch (e) { }
}

function stopCbMusic() {
  if (cbSynthInterval) {
    clearInterval(cbSynthInterval);
    cbSynthInterval = null;
  }
  cbMusicNodes.forEach(n => { try { n.stop(); } catch (e) { } });
  cbMusicNodes = [];
  cbEngineOsc = null;
}

// SFX: colisión agradable y contundente sin estridencias
function playCbCrashSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.35, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - i / data.length * 2.2);
    }
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(550, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.35);
    src.buffer = buf;
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
    src.connect(filter);
    filter.connect(g);
    g.connect(cbSfxGain);
    src.start();
  } catch (e) { }
}

// SFX: esquivar rival (whoosh suave aerodinámico)
function playCbWhooshSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.22);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, ctx.currentTime);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(filter);
    filter.connect(g);
    g.connect(cbSfxGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch (e) { }
}

// SFX: Game Over (secuencia retro clásica)
function playCbGameOverSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    [0, 0.15, 0.3, 0.48].forEach((t, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const freqs = [330, 277, 220, 165];
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], ctx.currentTime + t);
      g.gain.setValueAtTime(0.18, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
      osc.connect(g);
      g.connect(cbSfxGain);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.19);
    });
  } catch (e) { }
}

// SFX: Subida de nivel / Nueva zona (campana neón triunfal)
function playCbLevelUpSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    [0, 0.1, 0.2].forEach((t, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const freqs = [440, 554, 659];
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], ctx.currentTime + t);
      g.gain.setValueAtTime(0.15, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.22);
      osc.connect(g);
      g.connect(cbSfxGain);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.23);
    });
  } catch (e) { }
}

// SFX: recoger moneda (ting clásico brillante de dos tonos)
function playCbCoinSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    const t0 = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0 + idx * 0.08);
      g.gain.setValueAtTime(0.22, t0 + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + idx * 0.08 + 0.18);
      osc.connect(g);
      g.connect(cbSfxGain);
      osc.start(t0 + idx * 0.08);
      osc.stop(t0 + idx * 0.08 + 0.19);
    });
  } catch (e) { }
}

// SFX: recoger corazón de vida (arpegio mágico triunfal)
function playCbHeartSfx() {
  if (cbSfxMuted) return;
  const ctx = getCbAudioCtx();
  if (!ctx || !cbSfxGain) return;
  try {
    const t0 = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0 + idx * 0.06);
      g.gain.setValueAtTime(0.2, t0 + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + idx * 0.06 + 0.24);
      osc.connect(g);
      g.connect(cbSfxGain);
      osc.start(t0 + idx * 0.06);
      osc.stop(t0 + idx * 0.06 + 0.25);
    });
  } catch (e) { }
}

// Controles de mute (globales)
window.cbToggleMusic = function () {
  cbMusicMuted = !cbMusicMuted;
  const btn = document.getElementById('cb-btn-music');
  if (cbMusicGain && cbAudioCtx) {
    cbMusicGain.gain.setValueAtTime(cbMusicMuted ? 0 : 0.4, cbAudioCtx.currentTime);
  }
  if (cbMusicMuted) {
    stopCbMusic();
    if (btn) { btn.textContent = '🔇'; btn.style.opacity = '0.45'; btn.style.borderColor = 'rgba(255,50,50,.4)'; }
  } else {
    if (btn) { btn.textContent = '🎵'; btn.style.opacity = '1'; btn.style.borderColor = 'rgba(255,255,255,.2)'; }
    if (cbGame && cbGame.running) startCbMusic(3.5);
  }
};

window.cbToggleSfx = function () {
  cbSfxMuted = !cbSfxMuted;
  const btn = document.getElementById('cb-btn-sfx');
  if (cbSfxGain && cbAudioCtx) {
    cbSfxGain.gain.setValueAtTime(cbSfxMuted ? 0 : 0.7, cbAudioCtx.currentTime);
  }
  if (cbSfxMuted) {
    if (btn) { btn.textContent = '🔕'; btn.style.opacity = '0.45'; btn.style.borderColor = 'rgba(255,50,50,.4)'; }
  } else {
    if (btn) { btn.textContent = '🔊'; btn.style.opacity = '1'; btn.style.borderColor = 'rgba(255,255,255,.2)'; }
  }
};

// ─── CONTROL DE PANTALLA COMPLETA ──────────────────────────────────────────
window.cbToggleFullscreen = function () {
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  if (!isFs) {
    const wrapper = document.getElementById('cb-canvas-wrapper');
    const target = (wrapper && wrapper.style.display !== 'none') ? wrapper : (document.getElementById('cb-game-col') || document.documentElement);
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(err => console.warn(err));
    } else if (target.webkitRequestFullscreen) {
      target.webkitRequestFullscreen();
    } else if (target.msRequestFullscreen) {
      target.msRequestFullscreen();
    }
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen().catch(err => console.warn(err));
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
  }
};

function updateFullscreenIcon() {
  const btn = document.getElementById('cb-btn-fs');
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (btn) {
    btn.innerHTML = isFs ? '🗗' : '⛶';
    btn.title = isFs ? 'Salir de Pantalla Completa' : 'Pantalla Completa';
  }
}
document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);

// ─── SISTEMA DE GRABACIÓN DE PARTIDA (CANVAS MEDIA RECORDER) ───────────────
let cbMediaRecorder = null;
let cbRecordedChunks = [];
let cbIsRecording = false;
let cbLastVideoBlob = null;
let cbLastVideoUrl = null;
let cbLastVideoMime = '';
let cbLastVideoExt = 'mp4';
let cbStopResolve = null;

// Precarga de insignia Amigos Jugones para el HUD del canvas grabado
const cbLogoBadgeImg = new Image();
cbLogoBadgeImg.src = 'imagenes/LOGO AMIGOS JUGONES.png';

// ── CONVERTIDOR WEBM A MP4 EN EL NAVEGADOR (FFmpeg WASM Single-Threaded) ────
let cbFfmpegInstance = null;
let cbFfmpegLoadingPromise = null;
let cbLastConvertedMp4Blob = null;
let cbLastConvertedMp4Url = null;
let cbIsConvertingMp4 = false;

// Carga asíncrona no bloqueante de bibliotecas FFmpeg WASM
async function loadFFmpegLib() {
  if (typeof window === 'undefined') return false;
  if (window.FFmpegWASM && window.FFmpegUtil) return true;
  try {
    const loadScript = (src) => new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    if (!window.FFmpegWASM) {
      await loadScript('https://unpkg.com/@ffmpeg/ffmpeg@0.12.15/dist/umd/ffmpeg.js');
    }
    if (!window.FFmpegUtil) {
      await loadScript('https://unpkg.com/@ffmpeg/util@0.12.2/dist/umd/index.js');
    }
    return !!(window.FFmpegWASM && window.FFmpegUtil);
  } catch (e) {
    console.warn('No se pudo precargar FFmpeg desde CDN:', e);
    return false;
  }
}

async function getFFmpeg() {
  if (cbFfmpegInstance) return cbFfmpegInstance;
  if (cbFfmpegLoadingPromise) return cbFfmpegLoadingPromise;

  cbFfmpegLoadingPromise = (async () => {
    const ok = await loadFFmpegLib();
    if (!ok || !window.FFmpegWASM || !window.FFmpegUtil) return null;

    try {
      const { FFmpeg } = window.FFmpegWASM;
      const { toBlobURL } = window.FFmpegUtil;
      const ffmpeg = new FFmpeg();

      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')
      });
      cbFfmpegInstance = ffmpeg;
      return ffmpeg;
    } catch (err) {
      console.warn('Error inicializando instancia FFmpeg WASM:', err);
      return null;
    } finally {
      cbFfmpegLoadingPromise = null;
    }
  })();

  return cbFfmpegLoadingPromise;
}

// Inicia precarga en segundo plano al cargar el módulo
if (typeof window !== 'undefined') {
  setTimeout(() => { loadFFmpegLib().catch(() => { }); }, 1200);
}

// Transcodifica un Blob WebM a MP4 real (H.264 + AAC) para máxima compatibilidad WhatsApp
async function convertWebmBlobToMp4(webmBlob) {
  if (!webmBlob || webmBlob.size === 0) return null;
  try {
    const ffmpeg = await getFFmpeg();
    if (!ffmpeg) return null;

    const { fetchFile } = window.FFmpegUtil;
    await ffmpeg.writeFile('input.webm', await fetchFile(webmBlob));

    // Conversión con ultrafast para que tarde solo 2-3 segundos
    await ffmpeg.exec([
      '-i', 'input.webm',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '26',
      '-c:a', 'aac',
      '-b:a', '128k',
      'output.mp4'
    ]);

    const data = await ffmpeg.readFile('output.mp4');
    const mp4Blob = new Blob([data.buffer], { type: 'video/mp4' });

    try {
      await ffmpeg.deleteFile('input.webm');
      await ffmpeg.deleteFile('output.mp4');
    } catch (e) { }

    return mp4Blob;
  } catch (err) {
    console.error('Error al convertir WebM a MP4:', err);
    return null;
  }
}

// Detecta el mejor MIME type para grabación (priorizando MP4 nativo con audio en Chrome 126+, Safari y Edge)
function getBestRecordingConfig() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mime: '', ext: 'mp4', hasAudio: false };
  }

  // 1. Prioridad Máxima: MP4 con audio nativo (Chrome 126+, Safari 14.1+, Edge)
  // Genera directamente archivo .mp4 sin necesidad de transcodificación
  const mp4AudioCandidates = [
    'video/mp4;codecs="avc1.424028, mp4a.40.2"',
    'video/mp4;codecs="avc1,mp4a.40.2"',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1.424028',
    'video/mp4'
  ];
  for (const m of mp4AudioCandidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) {
        const hasAudioCodec = m.includes('mp4a') || m.includes(',');
        return { mime: m, ext: 'mp4', hasAudio: hasAudioCodec };
      }
    } catch (e) { }
  }

  // 2. WebM con audio (vp9+opus / vp8+opus): Firefox o entornos donde MP4 nativo no esté habilitado
  const webmAudioCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  for (const m of webmAudioCandidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) {
        const hasAudioCodec = m.includes('opus') || m.includes(',');
        return { mime: m, ext: 'webm', hasAudio: hasAudioCodec };
      }
    } catch (e) { }
  }

  // 3. MP4 puro (sin audio) como fallback
  const mp4Candidates = ['video/mp4;codecs=avc1', 'video/mp4;codecs=h264'];
  for (const m of mp4Candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) {
        return { mime: m, ext: 'mp4', hasAudio: false };
      }
    } catch (e) { }
  }

  return { mime: '', ext: 'webm', hasAudio: false };
}

function startRecordingCanvas(canvas) {
  if (!canvas) return;
  if (cbMediaRecorder && cbMediaRecorder.state !== 'inactive') {
    try { cbMediaRecorder.stop(); } catch (e) { }
  }
  cbRecordedChunks = [];
  cbLastVideoBlob = null;
  cbLastConvertedMp4Blob = null;
  cbIsConvertingMp4 = false;
  if (cbLastConvertedMp4Url) {
    try { URL.revokeObjectURL(cbLastConvertedMp4Url); } catch (e) { }
    cbLastConvertedMp4Url = null;
  }
  if (cbLastVideoUrl) {
    try { URL.revokeObjectURL(cbLastVideoUrl); } catch (e) { }
    cbLastVideoUrl = null;
  }

  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    console.warn('Canvas captureStream o MediaRecorder no soportado en este navegador');
    updateRecButtonUI(false);
    return;
  }

  try {
    const videoStream = canvas.captureStream(30);
    const cfg = getBestRecordingConfig();
    cbLastVideoMime = cfg.mime;
    cbLastVideoExt = cfg.ext;

    // Intentar combinar audio si el formato lo soporta y el AudioContext está disponible
    let finalStream = videoStream;
    if (cfg.hasAudio && cbAudioDest && cbAudioDest.stream) {
      try {
        const audioTracks = cbAudioDest.stream.getAudioTracks();
        if (audioTracks && audioTracks.length > 0) {
          finalStream = new MediaStream([
            ...videoStream.getVideoTracks(),
            ...audioTracks
          ]);
        }
      } catch (audioErr) {
        console.warn('No se pudo combinar audio, grabando solo video:', audioErr);
        finalStream = videoStream;
      }
    }

    const options = {};
    if (cfg.mime) {
      options.mimeType = cfg.mime;
      options.videoBitsPerSecond = 1500000; // 1.5 Mbps, nítido y liviano
      if (cfg.hasAudio) {
        options.audioBitsPerSecond = 128000; // 128 kbps audio
      }
    }

    try {
      cbMediaRecorder = new MediaRecorder(finalStream, options);
    } catch (errOpt) {
      console.warn('MediaRecorder con opciones falló, intentando sin audio:', errOpt);
      try {
        cbMediaRecorder = new MediaRecorder(videoStream, options);
      } catch (errFallback) {
        cbMediaRecorder = new MediaRecorder(videoStream);
      }
      cbLastVideoMime = cbMediaRecorder.mimeType || 'video/webm';
      cbLastVideoExt = cbLastVideoMime.includes('mp4') ? 'mp4' : 'webm';
    }

    cbMediaRecorder.ondataavailable = function (e) {
      if (e.data && e.data.size > 0) {
        cbRecordedChunks.push(e.data);
      }
    };

    cbMediaRecorder.onerror = function (err) {
      console.warn('MediaRecorder error:', err);
    };

    cbMediaRecorder.onstop = function () {
      if (cbRecordedChunks.length > 0) {
        const type = cbLastVideoMime || (cbLastVideoExt === 'mp4' ? 'video/mp4' : 'video/webm');
        cbLastVideoBlob = new Blob(cbRecordedChunks, { type });
        if (cbLastVideoUrl) URL.revokeObjectURL(cbLastVideoUrl);
        cbLastVideoUrl = URL.createObjectURL(cbLastVideoBlob);
        attachVideoToTelemetryOverlay();
      }
      if (cbStopResolve) {
        const resolve = cbStopResolve;
        cbStopResolve = null;
        resolve(cbLastVideoBlob);
      }
    };

    // Enviar bloques cada 500ms garantizando que no se pierdan fotogramas
    cbMediaRecorder.start(500);
    cbIsRecording = true;
    updateRecButtonUI(true);
  } catch (err) {
    console.warn('Error al iniciar MediaRecorder:', err);
    cbIsRecording = false;
    updateRecButtonUI(false);
  }
}

function stopRecordingCanvas() {
  return new Promise((resolve) => {
    if (!cbMediaRecorder || cbMediaRecorder.state === 'inactive') {
      cbIsRecording = false;
      updateRecButtonUI(false);
      resolve(cbLastVideoBlob);
      return;
    }

    cbStopResolve = resolve;

    try {
      if (typeof cbMediaRecorder.requestData === 'function') {
        cbMediaRecorder.requestData();
      }
    } catch (e) { }

    try {
      cbMediaRecorder.stop();
    } catch (e) {
      resolve(cbLastVideoBlob);
    }

    cbIsRecording = false;
    updateRecButtonUI(false);

    // Salvaguarda de 450ms si el evento onstop se demora
    setTimeout(() => {
      if (cbStopResolve) {
        if (!cbLastVideoBlob && cbRecordedChunks.length > 0) {
          const type = cbLastVideoMime || (cbLastVideoExt === 'mp4' ? 'video/mp4' : 'video/webm');
          cbLastVideoBlob = new Blob(cbRecordedChunks, { type });
          if (cbLastVideoUrl) URL.revokeObjectURL(cbLastVideoUrl);
          cbLastVideoUrl = URL.createObjectURL(cbLastVideoBlob);
          attachVideoToTelemetryOverlay();
        }
        const fn = cbStopResolve;
        cbStopResolve = null;
        fn(cbLastVideoBlob);
      }
    }, 450);
  });
}

function updateRecButtonUI(isRec) {
  const btn = document.getElementById('cb-btn-record');
  const text = document.getElementById('cb-rec-text');
  const dot = btn ? btn.querySelector('.cb-rec-pulse') : null;
  if (!btn) return;
  if (isRec) {
    btn.style.background = 'rgba(220,38,38,0.35)';
    btn.style.borderColor = '#ef4444';
    btn.style.color = '#fecaca';
    if (text) text.textContent = 'REC';
    if (dot) {
      dot.style.background = '#ef4444';
      dot.style.boxShadow = '0 0 8px #ef4444';
      dot.classList.add('cb-blinking');
    }
  } else {
    btn.style.background = 'rgba(0,0,0,0.7)';
    btn.style.borderColor = 'rgba(255,255,255,0.2)';
    btn.style.color = 'rgba(255,255,255,0.7)';
    if (text) text.textContent = 'GRABAR';
    if (dot) {
      dot.style.background = 'rgba(255,255,255,0.4)';
      dot.style.boxShadow = 'none';
      dot.classList.remove('cb-blinking');
    }
  }
}

window.cbToggleRecord = function () {
  const canvas = document.getElementById('cb-canvas');
  if (!canvas) return;
  if (cbIsRecording) {
    stopRecordingCanvas();
  } else {
    startRecordingCanvas(canvas);
  }
};

function attachVideoToTelemetryOverlay() {
  const container = document.getElementById('cb-video-container');
  const vid = document.getElementById('cb-recorded-video');
  if (container && vid && cbLastVideoUrl) {
    vid.src = cbLastVideoUrl;
    container.style.display = 'block';
  }
}

// ─── MOTOR ARCADE DE CANVAS ─────────────────────────────────────────────────
function startCbGame(pilotName, carColor) {
  const canvas = document.getElementById('cb-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Detener loop anterior si existe
  if (cbGame && cbGame.running) { cbGame.running = false; }

  // Dimensiones responsivas arcade: relación 9:16 nativa (360x640)
  const W = 360;
  const H = 640;

  canvas.width = W;
  canvas.height = H;

  // ── CONSTANTES DE PISTA ──────────────────────────────────────────────────
  const LANES = 3;
  const LANE_W = Math.round(W / LANES);

  const HORIZON_Y = Math.round(H * 0.13);
  const ROAD_BOTTOM_LEFT = 0;
  const ROAD_BOTTOM_RIGHT = W;
  const ROAD_TOP_LEFT = Math.round(W * 0.28);
  const ROAD_TOP_RIGHT = Math.round(W * 0.72);

  // Posición del jugador: Centrado en la mitad de la pista (~58% de altura de pantalla)
  // Brinda amplia visibilidad hacia adelante (~370px) y hacia atrás (~270px) para reaccionar con holgura
  const PLAYER_Y = Math.round(H * 0.58);
  const PLAYER_PROGRESS = (PLAYER_Y - HORIZON_Y) / (H - HORIZON_Y);

  function getLaneCenterX(laneIdx, prog = PLAYER_PROGRESS) {
    const frac = (laneIdx + 0.5) / LANES;
    const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
    const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
    return topX + (botX - topX) * prog;
  }

  const laneCenters = [
    getLaneCenterX(0, PLAYER_PROGRESS),
    getLaneCenterX(1, PLAYER_PROGRESS),
    getLaneCenterX(2, PLAYER_PROGRESS)
  ];

  // ── CONSTANTES VISUALES Y ESCALA DE PERSPECTIVA ───────────────────────────
  const BASE_CAR_H = Math.round(H * 0.15); // Altura en el fondo (1.0 scale = 96px)
  const BASE_CAR_W = Math.round(BASE_CAR_H * 0.58); // Ancho en el fondo = 56px
  const PLAYER_SCALE = 0.2 + PLAYER_PROGRESS * 0.8; // Escala en la posición del jugador
  const CAR_H = Math.round(BASE_CAR_H * PLAYER_SCALE); // Altura auto del jugador (~60px)
  const CAR_W = Math.round(BASE_CAR_W * PLAYER_SCALE); // Ancho auto del jugador (~35px)

  // ── ESTADO DEL JUEGO ─────────────────────────────────────────────────────
  let running = true;
  let lives = 3;
  let km = 0;
  let speed = 3.5;       // velocidad base
  let score = 0;
  let frame = 0;
  let invincible = 0;    // frames de inmunidad tras colisión
  let gameOver = false;
  let paused = false;

  // Dificultad y zonas
  let currentZone = 1;
  let zoneNeonColor = '#06b6d4';
  let zoneBanner = null;

  // Posición del jugador (índice de carril 0,1,2)
  let playerLane = 1;
  let playerTargetLane = 1;
  let playerX = laneCenters[1]; // posición suavizada

  // ── OBSTÁCULOS Y TRÁFICO ─────────────────────────────────────────────────
  const ENEMY_COLORS = ['#ef4444', '#f59e0b', '#8b5cf6', '#22c55e', '#64748b'];
  const REAR_CAR_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6'];
  let enemies = [];           // Autos frontales (vienen de frente)
  let rearCars = [];          // Autos traseros (vienen desde atrás, te adelantan)
  let obstacles = [];         // Obstáculos en pista: aceite y rocas
  let collectibles = [];      // Coleccionables en pista: corazones de vida y monedas
  let coinsCollected = 0;     // Total de monedas recolectadas
  let lastHeartKm = 0;        // Marca de kilometraje para generar corazón cada 500 km
  let coinTimer = 0;
  let coinInterval = 130;     // Temporizador para monedas aleatorias
  let floatingTexts = [];     // Textos flotantes (+1 VIDA, +50 PTS)
  let spawnTimer = 0;
  let spawnInterval = 90;
  let rearSpawnTimer = 0;
  let rearSpawnInterval = 220; // Cada ~3-4 seg aparece un auto trasero
  let obstacleTimer = 0;
  let obstacleInterval = 300;  // Cada ~5 seg aparece un obstáculo

  // Estado de skid (derrape por aceite)
  let skidFrames = 0;
  let skidDir = 0; // -1 izquierda, +1 derecha

  // ── LÍNEAS DE CARRETERA (scroll) ─────────────────────────────────────────
  let roadOffset = 0;

  // ── PARTÍCULAS Y RESTOS DE CHOQUE ─────────────────────────────────────────
  let particles = [];
  let debris = [];

  function spawnParticles(x, y, color, n = 8) {
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const vel = Math.random() * 4 + 1;
      particles.push({
        x, y, vx: Math.cos(angle) * vel, vy: Math.sin(angle) * vel,
        alpha: 1, color, size: Math.random() * 6 + 3, life: 35 + Math.random() * 20
      });
    }
  }

  function spawnWreckage(x, y, color1, color2) {
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const vel = Math.random() * 5 + 2;
      debris.push({
        x, y,
        vx: Math.cos(angle) * vel,
        vy: Math.sin(angle) * vel - 2,
        size: Math.random() * 8 + 4,
        color: Math.random() < 0.5 ? color1 : color2,
        alpha: 1,
        life: 42 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.3
      });
    }
  }

  // ── COORDENADAS EN PERSPECTIVA ────────────────────────────────────────────
  // Convierte (lane 0-2, progress 0=top..1=bottom) a coordenadas canvas
  function perspCoord(lane, progress) {
    const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * (lane / LANES);
    const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * (lane / LANES);
    const topY = HORIZON_Y;
    const botY = H;
    const x = topX + (botX - topX) * progress;
    const y = topY + (botY - topY) * progress;
    return { x, y };
  }

  function laneXAtProgress(laneCenter, progress) {
    const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * (laneCenter / W);
    const botX = laneCenter;
    return topX + (botX - topX) * progress;
  }

  // ── SPAWN ENEMIGO (DISTRIBUCIÓN ALEATORIA EQUILIBRADA EN LOS 3 CARRILES) ─
  let lastSpawnedLane = -1;

  function spawnEnemy() {
    // Generador aleatorio balanceado en 0, 1 y 2 sin sesgo contra el centro
    let candidates = [0, 1, 2].filter(l => l !== lastSpawnedLane);
    if (Math.random() < 0.25) candidates.push(lastSpawnedLane);
    const lane = candidates[Math.floor(Math.random() * candidates.length)];
    lastSpawnedLane = lane;

    // Evitar que dos enemigos aparezcan montados en el mismo carril
    const tooClose = enemies.some(e => e.lane === lane && e.progress < 0.22);
    if (tooClose) return;

    // Velocidad variable para que los rivales fluyan dinámicamente
    const baseRivalSpeed = 0.0075 + (speed / 3.5) * 0.0025;
    const variance = (Math.random() - 0.5) * 0.003;

    enemies.push({
      lane,
      progress: 0,          // 0=horizonte..1=fuera de pantalla
      speed: Math.max(0.005, baseRivalSpeed + variance),
      color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
      hit: false
    });
  }

  // ── SPAWN AUTO TRASERO (va en la misma dirección, aparece abajo) ──────────
  function spawnRearCar() {
    const lane = Math.floor(Math.random() * LANES);
    // No acumular demasiados en el mismo carril
    if (rearCars.filter(r => r.lane === lane && !r.exploded).length >= 1) return;
    rearCars.push({
      lane,
      progress: 1.08,   // Empieza fuera de pantalla por abajo
      speed: 0.0075 + Math.random() * 0.003, // Velocidad progresiva que permite ver la advertencia y esquivar
      color: REAR_CAR_COLORS[Math.floor(Math.random() * REAR_CAR_COLORS.length)],
      exploded: false
    });
  }

  // ── SPAWN OBSTÁCULO (aceite o roca) ──────────────────────────────────────
  function spawnObstacle() {
    const lane = Math.floor(Math.random() * LANES);
    const type = Math.random() < 0.55 ? 'oil' : 'rock';
    obstacles.push({
      lane,
      progress: 0.05,  // Aparece cerca del horizonte y baja hacia el jugador
      type,
      hit: false,
      wobble: Math.random() * Math.PI * 2 // Para animación de roca cayendo
    });
  }

  // ── DIBUJAR MANCHA DE ACEITE ─────────────────────────────────────────────
  function drawOilSlick(x, y, scale) {
    ctx.save();
    ctx.globalAlpha = 0.78;
    const rw = 26 * scale;
    const rh = 11 * scale;
    // Reflejo iridiscente
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rw);
    grad.addColorStop(0, 'rgba(180,100,255,0.9)');
    grad.addColorStop(0.35, 'rgba(0,220,200,0.75)');
    grad.addColorStop(0.65, 'rgba(255,50,180,0.6)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ── DIBUJAR ROCA ─────────────────────────────────────────────────────────
  function drawRock(x, y, scale, wobble) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(wobble) * 0.3);
    const r = 12 * scale;
    // Sombra
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8 * scale;
    // Cuerpo de la roca con forma irregular
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, -r * 0.5);
    ctx.lineTo(r, r * 0.3);
    ctx.lineTo(r * 0.4, r);
    ctx.lineTo(-r * 0.5, r * 0.8);
    ctx.lineTo(-r, r * 0.2);
    ctx.lineTo(-r * 0.6, -r * 0.6);
    ctx.closePath();
    ctx.fill();
    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.3, r * 0.35, r * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // ── DIBUJAR CORAZÓN FLOTANTE EN PISTA ────────────────────────────────────
  function drawHeartItem(x, y, scale, bob) {
    ctx.save();
    const floatY = y + Math.sin(bob) * 5 * scale;
    const s = 14 * scale;

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 14 * scale;

    ctx.fillStyle = 'rgba(239,68,68,0.25)';
    ctx.beginPath();
    ctx.arc(x, floatY, s * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    const topCurve = s * 0.35;
    ctx.moveTo(x, floatY + s * 0.2);
    ctx.bezierCurveTo(x, floatY - topCurve, x - s, floatY - topCurve, x - s, floatY + s * 0.2);
    ctx.bezierCurveTo(x - s, floatY + (s + topCurve) / 2, x, floatY + (s + topCurve) / 1.35, x, floatY + s);
    ctx.bezierCurveTo(x, floatY + (s + topCurve) / 1.35, x + s, floatY + (s + topCurve) / 2, x + s, floatY + s * 0.2);
    ctx.bezierCurveTo(x + s, floatY - topCurve, x, floatY - topCurve, x, floatY + s * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(x - s * 0.35, floatY + s * 0.05, s * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ── DIBUJAR MONEDA GIRATORIA ─────────────────────────────────────────────
  function drawCoinItem(x, y, scale, rot) {
    ctx.save();
    const s = 12 * scale;
    const widthFactor = Math.abs(Math.cos(rot));
    const w = Math.max(3, s * widthFactor);

    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10 * scale;

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(x, y, w, s, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(x - w, y - s, x + w, y + s);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(2, w * 0.85), s * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    if (widthFactor > 0.45) {
      ctx.fillStyle = '#78350f';
      ctx.font = `bold ${Math.round(10 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', x, y);
    }

    ctx.restore();
  }

  // ── SPAWN DE COLECCIONABLES (CORAZONES Y MONEDAS) ─────────────────────────
  function spawnCollectible(type) {
    const busyLanes = obstacles.filter(o => o.progress < 0.25).map(o => o.lane);
    const freeLanes = [0, 1, 2].filter(l => !busyLanes.includes(l));
    const lane = freeLanes.length > 0 ? freeLanes[Math.floor(Math.random() * freeLanes.length)] : Math.floor(Math.random() * LANES);
    collectibles.push({
      type,
      lane,
      progress: 0.05,
      rotation: Math.random() * Math.PI,
      bob: Math.random() * Math.PI * 2,
      collected: false
    });
  }

  function spawnFloatingText(text, x, y, color) {
    floatingTexts.push({
      text, x, y, color,
      vy: -1.3,
      alpha: 1,
      life: 38
    });
  }

  // ── DIBUJAR CARRETERA ────────────────────────────────────────────────────
  function drawRoad() {
    // 1. Cielo compacto (solo 13% superior de la pantalla)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    skyGrad.addColorStop(0, '#020208');
    skyGrad.addColorStop(0.5, '#0e0524');
    skyGrad.addColorStop(1, '#22073d');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HORIZON_Y);

    // 2. Silueta ciudad cyberpunk con edificios y ventanas iluminadas
    ctx.fillStyle = '#080314';
    for (let i = 0; i < 16; i++) {
      const bx = (i * W / 15) - W * 0.04;
      const bw = W / 13;
      const bh = 11 + Math.sin(i * 2.1) * 7;
      ctx.fillRect(bx, HORIZON_Y - bh, bw, bh);
      // Ventanitas de neón
      if (i % 2 === 0) {
        ctx.fillStyle = (i % 4 === 0) ? 'rgba(6,182,212,0.65)' : 'rgba(236,72,153,0.65)';
        ctx.fillRect(bx + 3, HORIZON_Y - bh + 3, 2.5, 2.5);
        ctx.fillRect(bx + 8, HORIZON_Y - bh + 3, 2.5, 2.5);
        ctx.fillStyle = '#080314';
      }
    }

    // 3. Línea neón brillante divisoria en el horizonte
    ctx.strokeStyle = 'rgba(6,182,212,0.85)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON_Y);
    ctx.lineTo(W, HORIZON_Y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 4. Asfalto de la pista (87% del canvas)
    ctx.fillStyle = '#080812';
    ctx.beginPath();
    ctx.moveTo(ROAD_TOP_LEFT, HORIZON_Y);
    ctx.lineTo(ROAD_TOP_RIGHT, HORIZON_Y);
    ctx.lineTo(ROAD_BOTTOM_RIGHT, H);
    ctx.lineTo(ROAD_BOTTOM_LEFT, H);
    ctx.closePath();
    ctx.fill();

    // 5. Bordes laterales de pista con neón dinámico según zona
    const neonEdge = zoneNeonColor || '#ec4899';
    ctx.strokeStyle = neonEdge;
    ctx.lineWidth = 3;
    ctx.shadowColor = neonEdge;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(ROAD_TOP_LEFT, HORIZON_Y);
    ctx.lineTo(ROAD_BOTTOM_LEFT, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ROAD_TOP_RIGHT, HORIZON_Y);
    ctx.lineTo(ROAD_BOTTOM_RIGHT, H);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 6. Líneas divisorias de carriles con scroll continuo
    for (let lane = 1; lane < LANES; lane++) {
      const frac = lane / LANES;
      const segments = 16;
      for (let seg = 0; seg < segments; seg++) {
        const prog0 = (seg / segments + roadOffset) % 1;
        const prog1 = ((seg + 0.45) / segments + roadOffset) % 1;
        if (prog0 > prog1) continue;
        const x0a = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
        const x0b = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
        const x0 = x0a + (x0b - x0a) * prog0;
        const y0 = HORIZON_Y + (H - HORIZON_Y) * prog0;
        const x1 = x0a + (x0b - x0a) * prog1;
        const y1 = HORIZON_Y + (H - HORIZON_Y) * prog1;
        const alpha = 0.25 + prog0 * 0.65;
        ctx.strokeStyle = `rgba(6,182,212,${alpha})`;
        ctx.lineWidth = 1 + prog0 * 2.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }

    // 7. Cartel holográfico de cambio de zona / nivel
    if (zoneBanner && zoneBanner.alpha > 0) {
      ctx.save();
      ctx.globalAlpha = zoneBanner.alpha;
      ctx.font = '900 13px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = zoneBanner.color || '#38bdf8';
      ctx.shadowColor = zoneBanner.color || '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.fillText(zoneBanner.text, W / 2, HORIZON_Y + 40);
      ctx.restore();
      zoneBanner.alpha -= 0.015;
      if (zoneBanner.alpha <= 0) zoneBanner = null;
    }
  }

  // ── DIBUJAR AUTO DE CARRERAS ARCADE REAL ─────────────────────────────────
  function drawCar(cx, cy, w, h, color, isPlayer, facingDown = false) {
    ctx.save();
    ctx.translate(cx, cy);

    // Los rivales bajan hacia el jugador (de frente)
    if (facingDown) {
      ctx.rotate(Math.PI);
    }

    // 1. Sombra bajo el auto y neumáticos
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.62, h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 4 NEUMÁTICOS ANCHOS DE COMPETICIÓN (visibles a los costados)
    const tireW = w * 0.22;
    const tireH = h * 0.26;
    const fTireY = -h * 0.30;
    const rTireY = h * 0.22;
    const lTireX = -w * 0.55;
    const rTireX = w * 0.55 - tireW;

    function renderTire(tx, ty, tw, th) {
      // Goma negra
      ctx.fillStyle = '#0f1117';
      roundRect(ctx, tx, ty, tw, th, 3);
      ctx.fill();
      // Borde del neumático
      ctx.strokeStyle = '#232936';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Rin / llanta central
      ctx.fillStyle = isPlayer ? color : '#64748b';
      ctx.fillRect(tx + tw * 0.3, ty + th * 0.22, tw * 0.4, th * 0.56);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx + tw * 0.45, ty + th * 0.4, tw * 0.15, th * 0.2);
    }

    renderTire(lTireX, fTireY, tireW, tireH);
    renderTire(rTireX, fTireY, tireW, tireH);
    renderTire(lTireX - 1, rTireY, tireW * 1.1, tireH * 1.08); // Ruedas traseras más anchas
    renderTire(rTireX - 1, rTireY, tireW * 1.1, tireH * 1.08);

    // 3. CARROCERÍA AERODINÁMICA ESCULPIDA (GT / Hypercar)
    // Silueta con trompa afilada, guardabarros anchos y cintura estrecha
    const bw = w * 0.74;
    const half = bw / 2;

    ctx.beginPath();
    // Splitter delantero (trompa)
    ctx.moveTo(-half * 0.65, -h * 0.50);
    ctx.lineTo(half * 0.65, -h * 0.50);
    // Guardabarros delantero derecho
    ctx.lineTo(half * 0.95, -h * 0.38);
    ctx.lineTo(half * 1.04, -h * 0.18);
    // Cintura lateral / toma de aire derecha
    ctx.lineTo(half * 0.82, -h * 0.04);
    ctx.lineTo(half * 0.82, h * 0.10);
    // Guardabarros trasero derecho ensanchado
    ctx.lineTo(half * 1.08, h * 0.24);
    ctx.lineTo(half * 1.02, h * 0.44);
    // Cola y difusor trasero
    ctx.lineTo(-half * 1.02, h * 0.44);
    // Guardabarros trasero izquierdo ensanchado
    ctx.lineTo(-half * 1.08, h * 0.24);
    // Cintura lateral izquierda
    ctx.lineTo(-half * 0.82, h * 0.10);
    ctx.lineTo(-half * 0.82, -h * 0.04);
    // Guardabarros delantero izquierdo
    ctx.lineTo(-half * 1.04, -h * 0.18);
    ctx.lineTo(-half * 0.95, -h * 0.38);
    ctx.closePath();

    // Gradiente brillante de la carrocería
    const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    bodyGrad.addColorStop(0, lightenColor(color, 40));
    bodyGrad.addColorStop(0.35, color);
    bodyGrad.addColorStop(0.7, darkenColor(color, 25));
    bodyGrad.addColorStop(1, darkenColor(color, 50));
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 4. FRANJAS DEPORTIVAS (Racing Stripes)
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-bw * 0.10, -h * 0.48, bw * 0.20, h * 0.88);

    // 4b. EMBLEMA OFICIAL AMIGOS JUGONES EN EL CAPÓ (LIVERY DE COMPETICIÓN)
    if (isPlayer) {
      const logo = getCbLogo();
      const logoSize = Math.round(bw * 0.70);
      const logoY = -h * 0.33;

      // Base circular blanca con resplandor dorado de competición
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, logoY, logoSize * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(245, 158, 11, 0.85)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (cbCanUseLogoImg && logo && logo.complete && logo.naturalWidth > 0) {
        try {
          ctx.clip();
          ctx.drawImage(logo, -logoSize * 0.5, logoY - logoSize * 0.5, logoSize, logoSize);
        } catch (e) {
          cbCanUseLogoImg = false;
        }
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.font = `900 ${Math.round(logoSize * 0.44)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('AJ', 0, logoY);
      }
      ctx.restore();
    }

    // 5. TOMAS DE AIRE LATERALES (Sidepods oscuros)
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(-half * 0.80, -h * 0.02, bw * 0.12, h * 0.10);
    ctx.fillRect(half * 0.68, -h * 0.02, bw * 0.12, h * 0.10);

    // 6. CABINA Y PARABRISAS (Cockpit aerodinámico curvo)
    const cpW = bw * 0.58;
    const cpH = h * 0.36;
    const cpY = -h * 0.10;

    ctx.beginPath();
    ctx.moveTo(-cpW * 0.65, cpY - cpH * 0.45);
    ctx.lineTo(cpW * 0.65, cpY - cpH * 0.45);
    ctx.lineTo(cpW, cpY + cpH * 0.50);
    ctx.lineTo(-cpW, cpY + cpH * 0.50);
    ctx.closePath();

    const glassGrad = ctx.createLinearGradient(0, cpY - cpH * 0.5, 0, cpY + cpH * 0.5);
    glassGrad.addColorStop(0, '#0f172a');
    glassGrad.addColorStop(0.35, '#1e293b');
    glassGrad.addColorStop(1, '#0b0f19');
    ctx.fillStyle = glassGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Reflejo diagonal de brillo en el parabrisas
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-cpW * 0.3, cpY + cpH * 0.3);
    ctx.lineTo(cpW * 0.2, cpY - cpH * 0.3);
    ctx.stroke();

    // Cubierta trasera de motor con ranuras (louvers)
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -cpW * 0.50, cpY + cpH * 0.10, cpW, cpH * 0.46, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let ly = cpY + cpH * 0.20; ly <= cpY + cpH * 0.52; ly += 3.5) {
      ctx.beginPath();
      ctx.moveTo(-cpW * 0.32, ly);
      ctx.lineTo(cpW * 0.32, ly);
      ctx.stroke();
    }

    // 7. ESPEJOS RETROVISORES
    ctx.fillStyle = color;
    ctx.fillRect(-half * 1.05, cpY - 2, bw * 0.18, 3.5);
    ctx.fillRect(half * 0.87, cpY - 2, bw * 0.18, 3.5);

    // 8. ALERÓN TRASERO DE COMPETICIÓN (Spoiler prominente con aletas)
    const spW = w * 0.92;
    const spH = h * 0.10;
    const spY = h * 0.37;

    // Soportes del alerón (carbono)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-spW * 0.28, spY - 3, 3, 6);
    ctx.fillRect(spW * 0.28 - 3, spY - 3, 3, 6);

    // Barra principal del alerón
    const spGrad = ctx.createLinearGradient(-spW / 2, 0, spW / 2, 0);
    spGrad.addColorStop(0, darkenColor(color, 40));
    spGrad.addColorStop(0.5, color);
    spGrad.addColorStop(1, darkenColor(color, 40));
    ctx.fillStyle = spGrad;
    roundRect(ctx, -spW / 2, spY, spW, spH, 2);
    ctx.fill();

    // Aletas laterales del alerón (Endplates)
    ctx.fillStyle = lightenColor(color, 35);
    ctx.fillRect(-spW / 2 - 2, spY - 2, 3, spH + 4);
    ctx.fillRect(spW / 2 - 1, spY - 2, 3, spH + 4);

    // 9. LUCES TRASERAS Y TUBOS DE ESCAPE
    // Luces rojas traseras de posición
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 8;
    ctx.fillRect(-bw * 0.42, h * 0.43, bw * 0.28, 3);
    ctx.fillRect(bw * 0.14, h * 0.43, bw * 0.28, 3);
    ctx.shadowBlur = 0;

    // Tubos de escape dobles cromados
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-bw * 0.16, h * 0.45, 4, 3);
    ctx.fillRect(bw * 0.16 - 4, h * 0.45, 4, 3);

    // 10. FAROS DELANTEROS LED
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 10;
    ctx.fillRect(-bw * 0.36, -h * 0.50, bw * 0.22, 3.5);
    ctx.fillRect(bw * 0.14, -h * 0.50, bw * 0.22, 3.5);
    ctx.shadowBlur = 0;

    // Conos de luz proyectados hacia adelante
    if (isPlayer) {
      ctx.save();
      const beamGrad = ctx.createLinearGradient(0, -h * 0.5, 0, -h * 2.2);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.3, -h * 0.5);
      ctx.lineTo(-bw * 1.1, -h * 2.2);
      ctx.lineTo(bw * 1.1, -h * 2.2);
      ctx.lineTo(bw * 0.3, -h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Neón bajo el auto (underglow del jugador)
    if (isPlayer && !gameOver) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-half, h * 0.35);
      ctx.lineTo(half, h * 0.35);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function lightenColor(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, (n >> 16) + amt);
    const g = Math.min(255, ((n >> 8) & 0xff) + amt);
    const b = Math.min(255, (n & 0xff) + amt);
    return `rgb(${r},${g},${b})`;
  }

  function darkenColor(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, (n >> 16) - amt);
    const g = Math.max(0, ((n >> 8) & 0xff) - amt);
    const b = Math.max(0, (n & 0xff) - amt);
    return `rgb(${r},${g},${b})`;
  }

  // ── ACTUALIZAR HUD ───────────────────────────────────────────────────────
  function updateHud() {
    const hudKm = document.getElementById('cb-hud-km');
    const hudSpeed = document.getElementById('cb-hud-speed');
    const hudLives = document.getElementById('cb-hud-lives');
    const displaySpeed = Math.round(120 + (speed - 3.5) * 30);
    if (hudKm) hudKm.textContent = `${Math.round(km).toLocaleString('es')} KM`;
    if (hudSpeed) hudSpeed.textContent = `${displaySpeed} km/h`;
    if (hudLives) {
      const hearts = ['❤️', '❤️', '❤️'];
      const empty = '🖤';
      hudLives.innerHTML = Array.from({ length: 3 }, (_, i) => i < lives ? hearts[i] : empty).join('');
    }
  }

  // ── MOSTRAR OVERLAY ──────────────────────────────────────────────────────
  function showOverlay(icon, title, sub, btnText, btnAction) {
    const ovMsg = document.getElementById('cb-overlay-msg');
    const ovIcon = document.getElementById('cb-overlay-icon');
    const ovTitle = document.getElementById('cb-overlay-title');
    const ovSub = document.getElementById('cb-overlay-sub');
    const ovBtn = document.getElementById('cb-overlay-btn');
    if (ovMsg) ovMsg.style.display = 'flex';
    if (ovIcon) ovIcon.textContent = icon;
    if (ovTitle) ovTitle.textContent = title;
    if (ovSub) ovSub.textContent = sub;
    if (ovBtn) { ovBtn.textContent = btnText; ovBtn.onclick = btnAction; }
  }

  function hideOverlay() {
    const ovMsg = document.getElementById('cb-overlay-msg');
    if (ovMsg) ovMsg.style.display = 'none';
  }

  // ── DETECCIÓN DE COLISIÓN (AABB 2D EXACTO POR PIXELES) ────────────────────
  function checkCollision(enemy) {
    if (enemy.hit || enemy.destroyed || invincible > 0) return false;

    // Calcular posición real y tamaño actual del rival en el canvas
    const frac = enemy.lane / LANES + 0.5 / LANES;
    const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
    const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
    const ex = topX + (botX - topX) * enemy.progress;
    const ey = HORIZON_Y + (H - HORIZON_Y) * enemy.progress;
    const scale = 0.2 + enemy.progress * 0.8;
    const ew = BASE_CAR_W * scale;
    const eh = BASE_CAR_H * scale;

    // Cajas de colisión físicas reales (76% del ancho y 76% del alto del chasis)
    const pLeft = playerX - CAR_W * 0.38;
    const pRight = playerX + CAR_W * 0.38;
    const pTop = PLAYER_Y - CAR_H * 0.38;
    const pBottom = PLAYER_Y + CAR_H * 0.38;

    const eLeft = ex - ew * 0.38;
    const eRight = ex + ew * 0.38;
    const eTop = ey - eh * 0.38;
    const eBottom = ey + eh * 0.38;

    const hitX = (pLeft < eRight) && (pRight > eLeft);
    const hitY = (pTop < eBottom) && (pBottom > eTop);

    return hitX && hitY;
  }

  // ── DIBUJO DEL HUD DIRECTO EN CANVAS (PARA GRABACIÓN EN VIDEO) ────────────
  function drawCanvasHud(kmVal, speedVal, livesVal, zoneVal, coinsVal = 0) {
    ctx.save();

    function drawPill(x, y, w, h, bg, border, shadow) {
      ctx.save();
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      if (shadow) { ctx.shadowColor = shadow; ctx.shadowBlur = 6; }
      ctx.beginPath();
      const r = 6;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 1. Insignia oficial Amigos Jugones (Top Left)
    drawPill(8, 5, 126, 25, 'rgba(0,0,0,0.85)', 'rgba(245,158,11,0.7)', 'rgba(245,158,11,0.3)');
    if (cbLogoBadgeImg.complete && cbLogoBadgeImg.naturalWidth > 0) {
      ctx.drawImage(cbLogoBadgeImg, 11, 7, 21, 21);
    } else {
      ctx.font = '14px sans-serif';
      ctx.fillText('🏆', 12, 22);
    }
    ctx.font = '900 8.5px "Inter", sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('AMIGOS JUGONES', 36, 21);

    // 2. Monedas recolectadas y bonus (Top Center)
    drawPill(140, 5, 76, 25, 'rgba(0,0,0,0.85)', 'rgba(245,158,11,0.65)', 'rgba(245,158,11,0.25)');
    ctx.font = '11px sans-serif';
    ctx.fillText('🪙', 144, 21.5);
    ctx.font = '900 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText(`${coinsVal}`, 158, 21.5);
    ctx.font = '700 7px "Inter", sans-serif';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`+${coinsVal * 50}P`, 178, 21);

    // 3. Vidas (Top Right)
    const livesW = 68;
    const livesX = W - 8 - livesW;
    drawPill(livesX, 5, livesW, 25, 'rgba(0,0,0,0.85)', 'rgba(239,68,68,0.5)', 'rgba(239,68,68,0.25)');
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const heartChar = i < livesVal ? '❤️' : '🖤';
      ctx.fillText(heartChar, livesX + 15 + i * 19, 21.5);
    }
    ctx.textAlign = 'left';

    // 4. Panel de DISTANCIA (Dato clave grabado en cada frame)
    drawPill(8, 34, 110, 36, 'rgba(3,11,26,0.88)', 'rgba(56,189,248,0.55)', 'rgba(56,189,248,0.3)');
    ctx.font = '800 7.5px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(148,163,184,0.95)';
    ctx.fillText('DISTANCIA', 16, 45);

    ctx.font = '900 14px "JetBrains Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = 'rgba(56,189,248,0.55)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${Math.round(kmVal).toLocaleString('es')} KM`, 16, 62);
    ctx.shadowBlur = 0;

    // 5. Panel de VELOCIDAD (Top Right, debajo de vidas)
    const spdW = 95;
    const spdX = W - 8 - spdW;
    drawPill(spdX, 34, spdW, 36, 'rgba(25,14,3,0.88)', 'rgba(245,158,11,0.55)', 'rgba(245,158,11,0.3)');
    ctx.font = '800 7.5px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(148,163,184,0.95)';
    ctx.fillText('VELOCIDAD', spdX + 10, 45);

    const displaySpeed = Math.round(120 + (speedVal - 3.5) * 30);
    ctx.font = '900 13px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f59e0b';
    ctx.shadowColor = 'rgba(245,158,11,0.55)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${displaySpeed} km/h`, spdX + 10, 62);
    ctx.shadowBlur = 0;

    // 6. Badge de ZONA (Centro)
    const zoneW = 78;
    const zoneX = Math.round((W - zoneW) / 2);
    const zoneColors = { 1: '#06b6d4', 2: '#ec4899', 3: '#f59e0b', 4: '#ef4444' };
    const zCol = zoneColors[zoneVal] || '#06b6d4';
    drawPill(zoneX, 39, zoneW, 26, 'rgba(0,0,0,0.82)', zCol, zCol);
    ctx.font = '900 8.5px "Inter", sans-serif';
    ctx.fillStyle = zCol;
    ctx.textAlign = 'center';
    ctx.fillText(`⚡ ZONA ${zoneVal}`, W / 2, 56);
    ctx.textAlign = 'left';

    ctx.restore();
  }

  // ── DIBUJO DE ESTAMPADO FINAL EN CANVAS TRAS CHOQUE ───────────────────────
  function drawGameOverCanvas(finalKm, pilotName, isPodium, coins = 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 18, 0.88)';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isPodium ? 'rgba(245,158,11,0.8)' : 'rgba(56,189,248,0.7)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(16, 95, W - 32, H - 190);

    // Emblema Oficial Grande de Amigos Jugones en el estampado del video
    const goLogo = getCbLogo() || cbLogoBadgeImg;
    const goLogoSize = 46;
    const goLogoY = 108;
    if (goLogo && goLogo.complete && goLogo.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, goLogoY + goLogoSize / 2, goLogoSize * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(245, 158, 11, 0.85)';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(goLogo, W / 2 - goLogoSize / 2, goLogoY, goLogoSize, goLogoSize);
      ctx.restore();
    } else {
      ctx.font = '34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isPodium ? '🏆' : '🏁', W / 2, goLogoY + 34);
    }

    ctx.textAlign = 'center';
    ctx.font = '900 9.5px "Inter", sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('AMIGOS JUGONES · CIRCUITO BLACK', W / 2, goLogoY + goLogoSize + 15);

    ctx.font = '900 16px "Inter", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(isPodium ? '¡ZONA DE PODIO!' : 'FIN DE CARRERA', W / 2, goLogoY + goLogoSize + 34);

    ctx.font = '700 8.5px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('PILOTO', W / 2, 222);
    ctx.font = '900 14px "Inter", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(pilotName.toUpperCase(), W / 2, 238);

    const bonusPts = coins * 50;
    const totalScore = finalKm + bonusPts;

    // Puntaje Total Grande
    ctx.font = '700 8.5px "Inter", sans-serif';
    ctx.fillStyle = isPodium ? 'rgba(245,158,11,0.85)' : 'rgba(56,189,248,0.8)';
    ctx.fillText('PUNTAJE TOTAL', W / 2, 274);

    ctx.font = '900 34px "JetBrains Mono", monospace';
    ctx.fillStyle = isPodium ? '#f59e0b' : '#38bdf8';
    ctx.shadowColor = isPodium ? 'rgba(245,158,11,0.7)' : 'rgba(56,189,248,0.7)';
    ctx.shadowBlur = 14;
    ctx.fillText(`${totalScore.toLocaleString('es')}`, W / 2, 312);
    ctx.shadowBlur = 0;

    // Desglose en números más chicos (Kms Recorridos y Bonus de Monedas)
    ctx.font = '700 8px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('DESGLOSE DE PUNTOS', W / 2, 342);

    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`KMS RECORRIDOS: ${finalKm.toLocaleString('es')} KM`, W / 2, 360);

    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText(`BONUS MONEDAS (${coins}): +${bonusPts} PTS`, W / 2, 380);

    ctx.restore();
  }

  // ── GAME OVER ────────────────────────────────────────────────────────────
  function triggerGameOver() {
    gameOver = true;
    running = false;
    cleanup();
    stopCbMusic();
    playCbGameOverSfx();
    spawnParticles(playerX, PLAYER_Y, carColor, 20);

    const finalKm = Math.round(km);
    const pilotName = localStorage.getItem('cb_pilot_name') || 'Piloto';
    const bonusCoins = coinsCollected;
    const bonusPts = bonusCoins * 50;
    const totalScore = finalKm + bonusPts;
    const code = `#CB-${totalScore}-${Math.floor(Math.random() * 8999 + 1000)}`;
    const isPodium = (() => { const r = getCbRanking(); return r.length < 3 || totalScore >= r[2].km; })();

    // El puntaje del minijuego NO se suma al Ranking Principal.
    // Guardar récord en el podio oficial de SQLite
    const activeNick = (window.AuthManager && window.AuthManager.isAuthenticated()) ? window.AuthManager.getNick() : pilotName;
    if (activeNick) {
      const ak = window._ajArcadeToken || (function () { try { return sessionStorage.getItem('aj_arcade_token') || ''; } catch (_) { return ''; } })();
      window._ajArcadeToken = '';
      try { sessionStorage.removeItem('aj_arcade_token'); } catch (_) { }
      const submitUrl = `/api/submit_score?nick=${encodeURIComponent(activeNick)}&game=carrera&km=${finalKm}&bonus=${bonusCoins}&score=${totalScore}&arcade_token=${encodeURIComponent(ak)}`;
      fetch(submitUrl)
        .then(r => r.json())
        .then(res => {
          if (res && res.podio) {
            console.log(`🏆 [CircuitoBlack] ¡${activeNick} entró al Podio #${res.pos}! (${res.renta})`);
          }
        })
        .catch(e => console.warn('[CircuitoBlack] Error reportando récord a SQLite:', e));
    }

    // Guardar en ranking local con el puntaje total
    updateCbRankingWithScore(pilotName, totalScore);

    // Refrescar ranking en UI
    const rankEl = document.getElementById('cb-ranking-list');
    if (rankEl) rankEl.innerHTML = renderCbRankingRows();

    // Mantener el estampado de game-over en canvas a 30 FPS hasta que la grabación pare de verdad.
    // El clearInterval se mueve DENTRO del .then() para que el último frame del video sea siempre
    // el resumen de carrera y no un frame de juego vacío. Duración mínima de 5 segundos.
    let freezeTicks = 0;
    const freezeStartTime = Date.now();
    let cbStopInitiated = false;
    const freezeInterval = setInterval(() => {
      drawGameOverCanvas(finalKm, pilotName, isPodium, bonusCoins);
      freezeTicks++;
      const elapsedFreeze = Date.now() - freezeStartTime;
      if (elapsedFreeze >= 5000 && !cbStopInitiated) { // 5 segundos completos a 30fps
        cbStopInitiated = true;
        // Pedimos parar la grabación, pero el loop sigue dibujando mientras el MediaRecorder termina
        stopRecordingCanvas().then(() => {
          clearInterval(freezeInterval); // Ahora sí paramos el dibujado
          showTelemetryOverlay(finalKm, pilotName, isPodium, code, bonusCoins, bonusPts, totalScore);
        });
      }
    }, 32);
  }

  function showTelemetryOverlay(finalKm, pilotName, isPodium, code, bonusCoins, bonusPts, totalScore) {
    const cabinet = document.getElementById('cb-game-cabinet') || document.getElementById('cb-canvas-wrapper');
    if (!cabinet) return;

    // Eliminar overlay anterior si existe
    const prev = document.getElementById('cb-telemetry-result');
    if (prev) prev.remove();

    const videoExtUpper = (cbLastVideoExt || 'mp4').toUpperCase();

    // Crear overlay absoluto dentro del gabinete
    const telCard = document.createElement('div');
    telCard.id = 'cb-telemetry-result';
    telCard.style.cssText = `
      position:absolute;inset:0;z-index:20;
      background:linear-gradient(160deg,rgba(5,3,18,.97) 0%,rgba(15,5,35,.97) 100%);
      backdrop-filter:blur(12px);
      display:flex;flex-direction:column;align-items:center;justify-content:flex-start;
      padding:18px 16px 22px;gap:10px;
      overflow-y:auto;box-sizing:border-box;
      animation:fadeInDown .45s cubic-bezier(.22,1,.36,1);
      border-radius:14px;
    `;
    telCard.innerHTML = `
      <!-- Borde neón animado -->
      <div style="position:absolute;inset:0;border-radius:14px;pointer-events:none;
        border:2px solid ${isPodium ? 'rgba(245,158,11,.7)' : 'rgba(6,182,212,.55)'};
        box-shadow:0 0 30px ${isPodium ? 'rgba(245,158,11,.25)' : 'rgba(6,182,212,.2)'} inset;"></div>

      <!-- Header con Logo Oficial Amigos Jugones -->
      <div style="text-align:center;margin-bottom:2px;">
        <img src="imagenes/LOGO AMIGOS JUGONES.png" alt="Amigos Jugones" style="width:84px;height:84px;object-fit:contain;margin-bottom:6px;filter:drop-shadow(0 0 20px rgba(245,158,11,0.7)) drop-shadow(0 0 8px rgba(245,158,11,0.4));">
        <div style="font-size:.62rem;color:rgba(255,255,255,.45);text-transform:uppercase;letter-spacing:2px;font-weight:700;">Resultados de Carrera · Amigos Jugones</div>
      </div>

      <!-- Badge podio/final -->
      <span style="
        display:inline-block;padding:4px 16px;
        background:${isPodium ? 'rgba(245,158,11,.18)' : 'rgba(6,182,212,.14)'};
        border:1px solid ${isPodium ? 'rgba(245,158,11,.6)' : 'rgba(6,182,212,.5)'};
        border-radius:999px;font-size:.7rem;font-weight:800;letter-spacing:1.5px;
        color:${isPodium ? '#f59e0b' : '#38bdf8'};text-transform:uppercase;
      ">${isPodium ? '¡ZONA DE PODIO!' : 'MARCA FINAL'}</span>

      <!-- Piloto -->
      <div style="text-align:center;">
        <div style="font-size:.6rem;color:rgba(255,255,255,.4);text-transform:uppercase;letter-spacing:2px;font-weight:700;margin-bottom:2px;">Piloto</div>
        <div style="font-size:1.35rem;font-weight:900;color:#fff;letter-spacing:-.5px;">${escapeHtml(pilotName)}</div>
      </div>

      <!-- Puntaje Total Grande -->
      <div style="text-align:center;line-height:1;margin:2px 0 4px;">
        <div style="font-family:'JetBrains Mono',monospace;font-size:clamp(2.6rem,11vw,4rem);font-weight:900;
          color:${isPodium ? '#f59e0b' : '#38bdf8'};text-shadow:0 0 32px ${isPodium ? 'rgba(245,158,11,.75)' : 'rgba(56,189,248,.75)'};
          letter-spacing:-1px;">${totalScore.toLocaleString('es')}</div>
        <div style="font-size:.72rem;font-weight:800;color:${isPodium ? 'rgba(245,158,11,.85)' : 'rgba(56,189,248,.8)'};text-transform:uppercase;letter-spacing:3px;margin-top:4px;">Puntaje Total</div>
      </div>

      <!-- Desglose: Kms Recorridos y Bonus Monedas en números más chicos -->
      <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:9px 16px;width:100%;max-width:270px;display:flex;justify-content:space-between;align-items:center;box-sizing:border-box;">
        <div style="text-align:left;">
          <div style="font-size:0.62rem;color:rgba(255,255,255,0.55);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;margin-bottom:2px;">Kms Recorridos</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:1.02rem;color:#38bdf8;font-weight:800;">${finalKm.toLocaleString('es')} KM</div>
        </div>
        <div style="color:rgba(255,255,255,0.3);font-weight:900;font-size:1.2rem;padding:0 6px;">+</div>
        <div style="text-align:right;">
          <div style="font-size:0.62rem;color:rgba(255,255,255,0.55);text-transform:uppercase;font-weight:700;letter-spacing:0.5px;margin-bottom:2px;">Bonus Monedas (${bonusCoins})</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:1.02rem;color:#f59e0b;font-weight:800;">+${bonusPts} PTS</div>
        </div>
      </div>

      <!-- Video Replay de la Partida -->
      <div id="cb-video-container" style="width:100%;max-width:240px;position:relative;border-radius:10px;overflow:hidden;border:1px solid rgba(6,182,212,.4);box-shadow:0 0 16px rgba(6,182,212,.2);background:#000;display:${cbLastVideoUrl ? 'block' : 'none'};">
        <video id="cb-recorded-video" ${cbLastVideoUrl ? `src="${cbLastVideoUrl}"` : ''} autoplay loop muted playsinline style="width:100%;max-height:95px;object-fit:cover;display:block;"></video>
        <div style="position:absolute;bottom:4px;right:6px;background:rgba(0,0,0,.75);padding:2px 6px;border-radius:4px;font-size:.58rem;color:#38bdf8;font-weight:700;">▶ REPLAY</div>
      </div>

      ${isPodium ? `<div style="font-size:.8rem;color:#f59e0b;font-weight:700;text-align:center;">🎉 ¡Entraste al podio de renta pasiva!</div>` : ''}

      <!-- Código verificador -->
      <div style="font-family:'JetBrains Mono',monospace;font-size:.6rem;color:rgba(255,255,255,.25);letter-spacing:1px;">${code}</div>

      <!-- Saldo de Puntos Restante -->
      <div style="font-family:'JetBrains Mono',monospace; font-size:0.82rem; color:var(--text-dim); text-align:center; background:rgba(0,0,0,0.4); padding:6px 14px; border-radius:8px; border:1px solid rgba(255,255,255,0.08);">
        🪙 Saldo de Puntos Restante: <strong style="color:#f59e0b;">${window.AuthManager ? window.AuthManager.getPoints() : 0} PTS</strong>
      </div>

      <!-- Botones Principales -->
      <div style="width:100%;display:flex;flex-direction:column;gap:8px;margin-top:4px;">
        <button id="cb-btn-share-main" onclick="window.cbShareVideo(${finalKm},'${escapeHtml(pilotName)}','${code}',${bonusCoins})" class="cb-share-video-btn" style="font-size:0.96rem;padding:14px;box-shadow:0 0 20px rgba(16,185,129,0.35);">
          🎬 Compartir Carrera (Descargar MP4)
        </button>
        <button onclick="window.cbRestartGame()" class="cb-btn-nitro" style="width:100%;justify-content:center;padding:12px;font-size:.95rem;">🔄 Nueva Tanda (-10 PTS)</button>
      </div>
    `;
    cabinet.appendChild(telCard);
    attachVideoToTelemetryOverlay();

    // Iniciar automáticamente conversión de WebM a MP4 en segundo plano si el video grabado es WebM
    if (cbLastVideoBlob && cbLastVideoBlob.size > 0 && cbLastVideoExt === 'webm' && !cbLastConvertedMp4Blob && !cbIsConvertingMp4) {
      cbIsConvertingMp4 = true;
      convertWebmBlobToMp4(cbLastVideoBlob).then((mp4Blob) => {
        cbIsConvertingMp4 = false;
        if (mp4Blob && mp4Blob.size > 0) {
          cbLastConvertedMp4Blob = mp4Blob;
          if (cbLastConvertedMp4Url) URL.revokeObjectURL(cbLastConvertedMp4Url);
          cbLastConvertedMp4Url = URL.createObjectURL(mp4Blob);
        }
      }).catch(() => {
        cbIsConvertingMp4 = false;
      });
    }
  }

  // ── LOOP PRINCIPAL ───────────────────────────────────────────────────────
  function gameLoop() {
    if (!running || gameOver) return;

    frame++;

    // Scroll de carretera
    roadOffset = (roadOffset + speed * 0.005) % 1;

    // Aumentar velocidad gradualmente (cada 300 frames ~5 seg)
    if (frame % 300 === 0 && speed < 9) {
      speed += 0.35;
      spawnInterval = Math.max(45, spawnInterval - 8);
      updateCbEngineSpeed(speed);
      playCbLevelUpSfx();
    }

    // ── DIFICULTAD INCREMENTAL ─────────────────────────────────────────────
    // 1. Velocidad progresa de 3.5 (~120 km/h) a 6.8 (~245 km/h)
    speed = 3.5 + Math.min(3.5, (km / 350) * 1.5);

    // 2. Intervalo de spawn se reduce con la velocidad
    spawnInterval = Math.max(36, Math.round(82 - (speed - 3.5) * 12));

    // 3. Zonas temáticas según distancia
    let targetZone = 1;
    let targetNeon = '#06b6d4';
    if (km >= 900) {
      targetZone = 4;
      targetNeon = '#ef4444';
    } else if (km >= 550) {
      targetZone = 3;
      targetNeon = '#f59e0b';
    } else if (km >= 250) {
      targetZone = 2;
      targetNeon = '#ec4899';
    }

    if (targetZone !== currentZone) {
      currentZone = targetZone;
      zoneBanner = {
        text: currentZone === 2 ? '⚡ ZONA 2: TURBO EXPRESS · 160+ KM/H ⚡' :
          currentZone === 3 ? '🔥 ZONA 3: TRÁFICO INTENSO · 200+ KM/H 🔥' :
            '☠️ ZONA 4: VELOCIDAD TERMINAL · 240+ KM/H ☠️',
        alpha: 1.0,
        color: targetNeon
      };
      playCbLevelUpSfx();
    }
    zoneNeonColor = targetNeon;

    // Actualizar audio del motor y tempo synthwave con la velocidad
    updateCbEngineSpeed(speed);

    // Acumular KM
    km += speed * 0.06;

    // Reducir invincibilidad
    if (invincible > 0) invincible--;

    // Spawn de enemigos frontales
    spawnTimer++;
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnEnemy();
    }

    // Spawn de autos traseros
    rearSpawnTimer++;
    if (rearSpawnTimer >= rearSpawnInterval) {
      rearSpawnTimer = 0;
      spawnRearCar();
    }

    // Spawn de obstáculos
    obstacleTimer++;
    if (obstacleTimer >= obstacleInterval) {
      obstacleTimer = 0;
      spawnObstacle();
    }

    // Spawn de Corazón de Vida: Cada 500 km recorridos
    if (km - lastHeartKm >= 500) {
      lastHeartKm = Math.floor(km / 500) * 500;
      spawnCollectible('heart');
      spawnFloatingText('¡CORAZÓN EN PISTA! ❤️', W / 2, HORIZON_Y + 28, '#ef4444');
    }

    // Spawn de Monedas: Aleatorio en la pista
    coinTimer++;
    if (coinTimer >= coinInterval) {
      coinTimer = 0;
      coinInterval = 120 + Math.floor(Math.random() * 80); // Cada ~2-3 seg
      spawnCollectible('coin');
    }

    // Mover jugador (suavizado + derrape por aceite)
    if (skidFrames > 0) {
      // Derrape: mover al carril adyacente involuntariamente
      const skidTarget = Math.max(0, Math.min(LANES - 1, playerTargetLane + skidDir));
      const skidX = laneCenters[skidTarget];
      playerX += (skidX - playerX) * 0.12;
      skidFrames--;
    } else {
      const targetX = laneCenters[playerTargetLane];
      playerX += (targetX - playerX) * 0.18;
    }

    // Mover enemigos frontales
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.destroyed) { enemies.splice(i, 1); continue; }
      e.progress += e.speed * (speed / 3.5);
      if (e.progress > 1.05) { enemies.splice(i, 1); continue; }

      // Colisión con jugador
      if (!e.hit && checkCollision(e)) {
        e.hit = true;
        lives--;
        invincible = 80;
        spawnParticles(playerX, PLAYER_Y, '#ef4444', 18);
        playCbCrashSfx();
        if (lives <= 0) { triggerGameOver(); return; }
      } else if (!e.hit && Math.abs(e.progress - PLAYER_PROGRESS) < 0.08) {
        const approxX = getLaneCenterX(e.lane, e.progress);
        if (Math.abs(approxX - playerX) < CAR_W * 1.8 && Math.abs(approxX - playerX) > CAR_W * 0.5) {
          playCbWhooshSfx();
        }
      }
    }

    // Mover autos traseros (van de abajo → horizonte)
    for (let i = rearCars.length - 1; i >= 0; i--) {
      const r = rearCars[i];
      r.progress -= r.speed * (speed / 3.5); // Sube hacia el horizonte
      if (r.progress < -0.05) { rearCars.splice(i, 1); continue; }
      if (r.exploded) { rearCars.splice(i, 1); continue; }

      // 1. Colisión auto trasero con auto frontal (¡choque destructivo total!)
      let destroyedInCrash = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (e.hit || e.destroyed || e.lane !== r.lane) continue;
        if (Math.abs(e.progress - r.progress) < 0.08) {
          // ¡Choque frontal espectacular: ambos autos se estrellan y destruyen!
          const frac = r.lane / LANES + 0.5 / LANES;
          const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
          const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
          const colProg = (r.progress + e.progress) * 0.5;
          const cx = topX + (botX - topX) * colProg;
          const cy = HORIZON_Y + (H - HORIZON_Y) * colProg;

          spawnParticles(cx, cy, '#f59e0b', 26);
          spawnParticles(cx, cy, '#ef4444', 22);
          spawnParticles(cx, cy, '#ffffff', 12);
          spawnWreckage(cx, cy, r.color, e.color);
          playCbCrashSfx();

          r.exploded = true;
          e.destroyed = true;
          e.hit = true;
          enemies.splice(j, 1); // EL AUTO FRONTAL QUEDA TOTALMENTE DESTRUIDO Y ELIMINADO
          destroyedInCrash = true;
          break;
        }
      }
      if (destroyedInCrash) {
        rearCars.splice(i, 1);
        continue;
      }

      // 2. Colisión auto trasero con el jugador (choque por alcance si el jugador no esquiva)
      if (!r.exploded && invincible === 0) {
        const frac = r.lane / LANES + 0.5 / LANES;
        const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
        const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
        const rx = topX + (botX - topX) * r.progress;
        const ry = HORIZON_Y + (H - HORIZON_Y) * r.progress;
        const rScale = 0.2 + r.progress * 0.8;
        const rw = BASE_CAR_W * rScale;
        const rh = BASE_CAR_H * rScale;

        const pLeft = playerX - CAR_W * 0.38;
        const pRight = playerX + CAR_W * 0.38;
        const pTop = PLAYER_Y - CAR_H * 0.38;
        const pBottom = PLAYER_Y + CAR_H * 0.38;

        const rLeft = rx - rw * 0.38;
        const rRight = rx + rw * 0.38;
        const rTop = ry - rh * 0.38;
        const rBottom = ry + rh * 0.38;

        const hitX = (pLeft < rRight) && (pRight > rLeft);
        const hitY = (pTop < rBottom) && (pBottom > rTop);

        if (hitX && hitY) {
          // El auto trasero choca por detrás al jugador: no pasa flotando por debajo
          r.exploded = true;
          lives--;
          invincible = 75;
          spawnParticles(playerX, PLAYER_Y, '#ef4444', 22);
          spawnParticles(playerX, PLAYER_Y, '#f59e0b', 16);
          spawnWreckage(rx, ry, r.color, carColor);
          playCbCrashSfx();
          rearCars.splice(i, 1);
          if (lives <= 0) { triggerGameOver(); return; }
          continue;
        }
      }

      // 3. Whoosh al pasar junto al jugador si lo adelanta en carril contiguo
      if (Math.abs(r.progress - PLAYER_PROGRESS) < 0.08) {
        const approxX = getLaneCenterX(r.lane, r.progress);
        if (Math.abs(approxX - playerX) < CAR_W * 2.2 && Math.abs(approxX - playerX) > CAR_W * 0.5) {
          playCbWhooshSfx();
        }
      }
    }

    // Mover obstáculos y detectar colisión con jugador
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.progress += 0.006 * (speed / 3.5);
      ob.wobble += 0.15;
      if (ob.progress > 1.05) { obstacles.splice(i, 1); continue; }
      if (ob.hit) continue;

      // Posición perspectiva del obstáculo
      const frac = ob.lane / LANES + 0.5 / LANES;
      const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const obX = topX + (botX - topX) * ob.progress;
      const obY = HORIZON_Y + (H - HORIZON_Y) * ob.progress;
      const obScale = 0.3 + ob.progress * 0.7;
      const hitRadius = 16 * obScale;

      if (Math.abs(obX - playerX) < hitRadius + CAR_W * 0.38
        && Math.abs(obY - PLAYER_Y) < hitRadius + CAR_H * 0.35 && invincible === 0) {
        ob.hit = true;
        if (ob.type === 'oil') {
          // Aceite: derrape sin daño
          skidFrames = 55;
          skidDir = (Math.random() < 0.5 ? -1 : 1);
          spawnParticles(playerX, PLAYER_Y, 'rgba(180,100,255,0.8)', 10);
        } else {
          // Roca: daño
          lives--;
          invincible = 70;
          spawnParticles(playerX, PLAYER_Y, '#94a3b8', 18);
          playCbCrashSfx();
          if (lives <= 0) { triggerGameOver(); return; }
        }
      }
    }

    // Mover coleccionables (corazones y monedas) y detectar recogida
    for (let i = collectibles.length - 1; i >= 0; i--) {
      const c = collectibles[i];
      c.progress += 0.007 * (speed / 3.5);
      c.rotation += 0.08;
      c.bob += 0.12;

      if (c.progress > 1.05) {
        collectibles.splice(i, 1);
        continue;
      }
      if (c.collected) continue;

      const frac = c.lane / LANES + 0.5 / LANES;
      const topX = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const cx = topX + (botX - topX) * c.progress;
      const cy = HORIZON_Y + (H - HORIZON_Y) * c.progress;
      const cScale = 0.3 + c.progress * 0.7;
      const hitRadius = 20 * cScale;

      if (Math.abs(cx - playerX) < hitRadius + CAR_W * 0.42
        && Math.abs(cy - PLAYER_Y) < hitRadius + CAR_H * 0.40) {
        c.collected = true;
        if (c.type === 'heart') {
          if (lives < 3) {
            lives++;
            spawnFloatingText('+1 VIDA ❤️', playerX, PLAYER_Y - 26, '#ef4444');
          } else {
            coinsCollected += 5; // Bonus si ya tiene vidas al máximo
            spawnFloatingText('MAX VIDA! +250 PTS 💖', playerX, PLAYER_Y - 26, '#ec4899');
          }
          spawnParticles(playerX, PLAYER_Y, '#ef4444', 22);
          spawnParticles(playerX, PLAYER_Y, '#f472b6', 16);
          playCbHeartSfx();
        } else if (c.type === 'coin') {
          coinsCollected++;
          spawnFloatingText('+50 PTS 🪙', playerX, PLAYER_Y - 26, '#f59e0b');
          spawnParticles(playerX, PLAYER_Y, '#f59e0b', 16);
          spawnParticles(playerX, PLAYER_Y, '#fbbf24', 12);
          playCbCoinSfx();
        }
        collectibles.splice(i, 1);
      }
    }

    // Partículas
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.15;
      p.alpha -= 1 / p.life;
      if (p.alpha <= 0) { particles.splice(i, 1); }
    }

    // ── DIBUJO ──────────────────────────────────────────────────────────────
    ctx.clearRect(0, 0, W, H);
    drawRoad();

    // ── Construir lista unificada de objetos para pintar en orden Z (progress) ──
    const drawQueue = [];

    // Obstáculos (aceite y rocas) — se pintan sobre el asfalto
    for (const ob of obstacles) {
      if (ob.progress < 0.04 || ob.hit) continue;
      const frac = ob.lane / LANES + 0.5 / LANES;
      const topX2 = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX2 = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const ox = topX2 + (botX2 - topX2) * ob.progress;
      const oy = HORIZON_Y + (H - HORIZON_Y) * ob.progress;
      const oScale = 0.3 + ob.progress * 0.7;
      drawQueue.push({
        progress: ob.progress - 0.002, draw: () => {
          if (ob.type === 'oil') drawOilSlick(ox, oy, oScale);
          else drawRock(ox, oy, oScale, ob.wobble);
        }
      });
    }

    // Coleccionables (corazones y monedas)
    for (const c of collectibles) {
      if (c.progress < 0.03 || c.collected) continue;
      const frac = c.lane / LANES + 0.5 / LANES;
      const topX2 = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX2 = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const cx = topX2 + (botX2 - topX2) * c.progress;
      const cy = HORIZON_Y + (H - HORIZON_Y) * c.progress;
      const cScale = 0.3 + c.progress * 0.7;
      drawQueue.push({
        progress: c.progress,
        draw: () => {
          if (c.type === 'heart') drawHeartItem(cx, cy, cScale, c.bob);
          else drawCoinItem(cx, cy, cScale, c.rotation);
        }
      });
    }

    // Enemigos frontales
    for (const e of enemies) {
      if (e.progress < 0.02 || e.destroyed) continue;
      const frac = e.lane / LANES + 0.5 / LANES;
      const topX2 = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX2 = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const ex = topX2 + (botX2 - topX2) * e.progress;
      const ey = HORIZON_Y + (H - HORIZON_Y) * e.progress;
      const scale = 0.2 + e.progress * 0.8;
      const ew = BASE_CAR_W * scale, eh = BASE_CAR_H * scale;
      const flashColor = (e.hit && invincible > 70) ? '#ffffff' : e.color;
      drawQueue.push({ progress: e.progress, draw: () => drawCar(ex, ey, ew, eh, flashColor, false, true) });
    }

    // Autos traseros
    for (const r of rearCars) {
      if (r.progress > 1.05 || r.progress < -0.05 || r.exploded) continue;
      const frac = r.lane / LANES + 0.5 / LANES;
      const topX2 = ROAD_TOP_LEFT + (ROAD_TOP_RIGHT - ROAD_TOP_LEFT) * frac;
      const botX2 = ROAD_BOTTOM_LEFT + (ROAD_BOTTOM_RIGHT - ROAD_BOTTOM_LEFT) * frac;
      const rx = topX2 + (botX2 - topX2) * r.progress;
      const ry = HORIZON_Y + (H - HORIZON_Y) * r.progress;
      const rScale = 0.2 + r.progress * 0.8;
      const rw = BASE_CAR_W * rScale, rh = BASE_CAR_H * rScale;
      drawQueue.push({ progress: r.progress, draw: () => drawCar(rx, ry, rw, rh, r.color, false, false) });
    }

    // Auto del jugador en la cola Z para ordenamiento perfecto de capas
    const showPlayer = invincible === 0 || Math.floor(invincible / 5) % 2 === 0;
    if (showPlayer) {
      const flashPX = invincible > 0 ? playerX + (Math.random() - 0.5) * 4 : playerX;
      drawQueue.push({
        progress: PLAYER_PROGRESS,
        draw: () => {
          drawCar(flashPX, PLAYER_Y, CAR_W, CAR_H, carColor, true, false);
          // Escape del auto del jugador (llamas)
          if (frame % 3 < 2) {
            ctx.fillStyle = `rgba(249,115,22,${0.3 + Math.random() * 0.5})`;
            ctx.beginPath();
            ctx.ellipse(flashPX - CAR_W * 0.22, PLAYER_Y + CAR_H * 0.52, 3, 6 + Math.random() * 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(flashPX + CAR_W * 0.22, PLAYER_Y + CAR_H * 0.52, 3, 6 + Math.random() * 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }

    // Ordenar por progress ascendente → los más lejanos primero, los más cercanos encima
    drawQueue.sort((a, b) => a.progress - b.progress);
    for (const item of drawQueue) item.draw();

    // Restos de choques (debris / wreckage)
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.16;
      d.rot += d.vRot;
      d.alpha -= 1 / d.life;
      if (d.alpha <= 0) {
        debris.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.alpha);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size * 0.7);
      ctx.restore();
    }

    // Textos flotantes (+1 VIDA, +50 PTS)
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 1 / ft.life;
      if (ft.alpha <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.alpha);
      ctx.font = '900 13px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 8;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Flechas neón de alerta en el borde inferior para advertir autos traseros que se aproximan
    for (const r of rearCars) {
      if (r.exploded || r.progress <= PLAYER_PROGRESS + 0.05) continue;
      const laneX = getLaneCenterX(r.lane, 0.98);
      ctx.save();
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = (frame % 16 < 8) ? '#f59e0b' : '#ef4444';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
      ctx.textAlign = 'center';
      ctx.fillText('▲', laneX, H - 10);
      ctx.restore();
    }

    // Indicador visual de derrape (borde violeta parpadeante)
    if (skidFrames > 30) {
      ctx.fillStyle = 'rgba(180,100,255,0.09)';
      ctx.fillRect(0, 0, W, H);
    }

    // Partículas
    for (const p of particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Vidas como flash rojo en bordes si quedan pocas
    if (lives === 1 && invincible === 0 && frame % 20 < 10) {
      ctx.fillStyle = 'rgba(239,68,68,0.08)';
      ctx.fillRect(0, 0, W, H);
    }

    // Dibujar HUD completo de telemetría directamente sobre el canvas
    // Así queda grabado permanentemente en el video MP4 de la partida
    drawCanvasHud(km, speed, lives, currentZone, coinsCollected);

    updateHud();
    cbGame._raf = requestAnimationFrame(gameLoop);
  }

  // ── CONTROLES DE TECLADO ─────────────────────────────────────────────────
  function onKeyDown(e) {
    if (!running) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      playerTargetLane = Math.max(0, playerTargetLane - 1);
      playerLane = playerTargetLane;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      playerTargetLane = Math.min(LANES - 1, playerTargetLane + 1);
      playerLane = playerTargetLane;
    }
  }
  document.addEventListener('keydown', onKeyDown);

  // ── CONTROLES TÁCTILES Y CLIC ─────────────────────────────────────────────
  let touchStartX = 0;
  function onTouchStart(e) { touchStartX = e.touches[0].clientX; }
  function onTouchEnd(e) {
    if (!running) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 25) {
      if (dx < 0) playerTargetLane = Math.max(0, playerTargetLane - 1);
      else playerTargetLane = Math.min(LANES - 1, playerTargetLane + 1);
      playerLane = playerTargetLane;
    }
  }
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchend', onTouchEnd, { passive: true });

  function onCanvasClick(e) {
    if (!running) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.45) {
      playerTargetLane = Math.max(0, playerTargetLane - 1);
    } else if (clickX > rect.width * 0.55) {
      playerTargetLane = Math.min(LANES - 1, playerTargetLane + 1);
    }
    playerLane = playerTargetLane;
  }
  canvas.addEventListener('click', onCanvasClick);

  // ── LIMPIEZA ─────────────────────────────────────────────────────────────
  function cleanup() {
    document.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchend', onTouchEnd);
    canvas.removeEventListener('click', onCanvasClick);
    if (cbGame && cbGame._raf) { cancelAnimationFrame(cbGame._raf); cbGame._raf = null; }
  }

  // Registramos la referencia global
  cbGame = { running: true, cleanup, _raf: null };

  // Iniciar música de motor
  startCbMusic(speed);

  // Iniciar grabación de video de la partida
  startRecordingCanvas(canvas);

  // Iniciar loop
  cbGame._raf = requestAnimationFrame(gameLoop);
}

// ─── ACCIONES GLOBALES ───────────────────────────────────────────────────────

window.cbRestartGame = function () {
  // Limpiar resultado anterior
  const prev = document.getElementById('cb-telemetry-result');
  if (prev) prev.remove();

  const content = document.getElementById('page-content');
  if (content) renderCarrera(content, App.data);
};

window.cbShareTelemetry = function (km, pilot, code, coins = 0) {
  const ranking = getCbRanking();
  const pos = ranking.findIndex(r => r.pilot === pilot);
  const posStr = pos >= 0 ? `Posición en Podio: ${pos + 1}°` : 'Sin podio esta vez';
  const bonusPts = (coins || 0) * 50;
  const totalScore = (km || 0) + bonusPts;

  const text = `🏎️ *CIRCUITO BLACK — TELEMETRÍA OFICIAL*\n` +
    `👤 *Piloto:* ${pilot}\n` +
    `⭐ *PUNTAJE TOTAL:* ${totalScore.toLocaleString('es')} PTS\n` +
    `📏 *Kms Recorridos:* ${(km || 0).toLocaleString('es')} KM\n` +
    `🪙 *Bonus Monedas (${coins || 0}):* +${bonusPts} PTS\n` +
    `🏆 ${posStr}\n` +
    `🛡️ *Verificación:* ${code}\n\n` +
    `@Admin ¡Anota mi marca en el Mini-Ranking para cobrar Renta Pasiva! 🏁`;

  navigator.clipboard.writeText(text).then(() => {
    alert('📋 ¡Telemetría copiada!\nPégala en el grupo de WhatsApp para que el Admin la registre con Lunara.');
  }).catch(() => {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  });
};

window.cbShareVideo = async function (km, pilot, code, coins = 0) {
  const finalKm = km || 0;
  const bonusCoins = coins || 0;
  const bonusPts = bonusCoins * 50;
  const totalScore = finalKm + bonusPts;
  const cleanPilot = (pilot || 'piloto').replace(/[^a-zA-Z0-9_-]/g, '_');

  // Asegurar blob si existen chunks
  if ((!cbLastVideoBlob || cbLastVideoBlob.size === 0) && cbRecordedChunks && cbRecordedChunks.length > 0) {
    try {
      const type = cbLastVideoMime || (cbLastVideoExt === 'mp4' ? 'video/mp4' : 'video/webm');
      cbLastVideoBlob = new Blob(cbRecordedChunks, { type });
      if (cbLastVideoUrl) URL.revokeObjectURL(cbLastVideoUrl);
      cbLastVideoUrl = URL.createObjectURL(cbLastVideoBlob);
    } catch (e) { }
  }

  // Si la conversión a MP4 está en progreso, esperar brevemente
  if (!cbLastConvertedMp4Blob && cbIsConvertingMp4) {
    let waited = 0;
    while (cbIsConvertingMp4 && waited < 45) {
      await new Promise(r => setTimeout(r, 100));
      waited++;
    }
  }

  function triggerDirectDownload(url, name) {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 120);
  }

  const shareBtn = document.getElementById('cb-btn-share-main');

  // Si aún no está convertido y tenemos WebM, convertirlo ahora
  if (!cbLastConvertedMp4Blob && cbLastVideoExt === 'webm' && cbLastVideoBlob && cbLastVideoBlob.size > 0) {
    if (shareBtn) shareBtn.innerHTML = '⏳ Convirtiendo a MP4...';
    try {
      cbIsConvertingMp4 = true;
      const mp4Blob = await convertWebmBlobToMp4(cbLastVideoBlob);
      cbIsConvertingMp4 = false;
      if (mp4Blob && mp4Blob.size > 0) {
        cbLastConvertedMp4Blob = mp4Blob;
        if (cbLastConvertedMp4Url) URL.revokeObjectURL(cbLastConvertedMp4Url);
        cbLastConvertedMp4Url = URL.createObjectURL(mp4Blob);
      }
    } catch (e) {
      cbIsConvertingMp4 = false;
    }
  }

  if (shareBtn) shareBtn.innerHTML = '🎬 Compartir Carrera (Descargar MP4)';

  // Seleccionar Blob final y URL asegurando extensión .mp4
  let targetBlob = cbLastConvertedMp4Blob;
  let targetUrl = cbLastConvertedMp4Url;
  let finalFileName = `circuito-black-${cleanPilot}-${finalKm}km.mp4`;

  if (!targetBlob && cbLastVideoExt === 'mp4' && cbLastVideoBlob && cbLastVideoBlob.size > 0) {
    targetBlob = cbLastVideoBlob;
    targetUrl = cbLastVideoUrl || URL.createObjectURL(targetBlob);
  }

  if (!targetBlob && cbLastVideoBlob && cbLastVideoBlob.size > 0) {
    targetBlob = cbLastVideoBlob;
    finalFileName = `circuito-black-${cleanPilot}-${finalKm}km.${cbLastVideoExt || 'mp4'}`;
    targetUrl = cbLastVideoUrl || URL.createObjectURL(targetBlob);
  }

  if (targetBlob && targetBlob.size > 0) {
    // 1. Descarga directa del archivo MP4
    triggerDirectDownload(targetUrl, finalFileName);

    // 2. Copia de la ficha oficial de telemetría al portapapeles
    const text = `🏎️ *CIRCUITO BLACK — TELEMETRÍA OFICIAL*\n` +
      `👤 *Piloto:* ${pilot}\n` +
      `⭐ *PUNTAJE TOTAL:* ${totalScore.toLocaleString('es')} PTS\n` +
      `📏 *Kms Recorridos:* ${finalKm.toLocaleString('es')} KM\n` +
      `🪙 *Bonus Monedas (${bonusCoins}):* +${bonusPts} PTS\n` +
      `🛡️ *Código:* ${code}\n\n` +
      `*¡Adjunto el video MP4 de mi partida para validar mi récord en el grupo!* 🏁`;

    try {
      await navigator.clipboard.writeText(text);
      alert(`🎥 ¡Video MP4 descargado y datos copiados al portapapeles!\n\nPega el mensaje en el grupo de WhatsApp y adjunta el archivo "${finalFileName}" para validar tu marca en el podio.`);
    } catch (e) {
      alert(`🎥 ¡Video MP4 descargado con éxito!\n\nAdjunta el archivo "${finalFileName}" en el grupo de WhatsApp para que el Admin valide tu posición.`);
    }
  } else {
    // Si no hubo video grabado o está vacío, compartir ficha de datos en texto
    window.cbShareTelemetry(km, pilot, code, bonusCoins);
  }
};

window.cbDownloadVideo = window.cbShareVideo;

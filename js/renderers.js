/* === Amigos Jugones — renderers.js === */
// Extraído de main.js

/** M8: valida que una URL comience con http(s):// antes de usarla en href/src */
function _safeHref(url, fallback) {
  const fb = (fallback !== undefined) ? fallback : '#';
  if (!url) return fb;
  const u = String(url).trim();
  if (/^(https?:\/\/|juegos\/|[a-z0-9_-]+\.html)/i.test(u)) return u;
  return fb;
}

function renderInicio(el, d) {
  // Reset estado misiones secretas en cada renderizado
  secretMissionsRevealed = false;
  currentPositiveMission = null;
  currentAttackMission = null;
  secretMissionRevealed = false;
  currentSecretMission = null;

  // Ranking principal: de ranking.json (sincronizado por Apps Script) o legado de datos.json
  let ranking = d?.ranking_principal || d?.rankingInteraccion || [];
  try {
    if (!ranking.length) {
      const actData = d?.remaining?.contenido?.['Actividades']?.datos;
      if (actData) ranking = parseActivityRanking(actData['Ranking Interacción (Beta)'] || actData['Ganadores Triviaverso'] || ranking);
    }
  } catch (e) { console.warn('No ranking data'); }

  // Puntos de la tarjeta del día: dinámico determinista (5, 10 o 15 PTS) según el macrojuego
  // Permite sobrescritura explícita desde datos.json si se especifica tarjeta_diaria.pts
  function calcularPtsMisionDiaria() {
    if (d?.tarjeta_diaria?.pts) return Number(d.tarjeta_diaria.pts);
    const ahora = new Date();
    // Semilla determinista diaria (Año * 10000 + Mes * 100 + Día)
    const semilla = ahora.getFullYear() * 10000 + (ahora.getMonth() + 1) * 100 + ahora.getDate();
    // Función hash simple para distribución uniforme
    const hash = Math.sin(semilla) * 10000;
    const rand = hash - Math.floor(hash);
    if (rand < 0.40) return 5;       // 40% probabilidad: 5 PTS
    if (rand < 0.80) return 10;      // 40% probabilidad: 10 PTS
    return 15;                       // 20% probabilidad: 15 PTS (Día Legendario)
  }
  const ptsDelDia = calcularPtsMisionDiaria();

  el.innerHTML = `
    <!-- Encabezado Compacto -->
    <div class="home-header-row">
      <div>
        <h1 class="home-title-compact">🎮 Amigos Jugones</h1>
        <p class="home-sub-compact">Tu cuartel general de juegos · Comunidad activa</p>
      </div>
      <div class="badge badge-green flex items-center gap-4" style="padding:5px 12px;font-size:0.82rem;">
        <span class="live-dot"></span> Activo
      </div>
    </div>

    <!-- Racha Global Widget -->
    <div id="racha-global-widget" style="margin-bottom:14px;"></div>

    <!-- Ticker eliminado: novedades ahora en Columna C -->

    <!-- GRID 3 COLUMNAS: Misiones | Rankings | Feed -->
    <div class="home-3col-grid">

      <!-- ── COLUMNA A: Misiones & Arcade ── -->
      <div class="home-col-missions">
        <!-- Encabezado de columna -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-shrink:0;gap:6px;">
          <div style="font-size:0.92rem;font-weight:800;text-transform:uppercase;color:var(--primary-light);letter-spacing:.5px;" title="${getFechaMisionHoy('largo')}">🎯 Misiones del Día</div>
          <span class="badge" title="${getFechaMisionHoy('largo')}" style="font-size:0.72rem;background:rgba(124,58,237,0.22);border-color:rgba(124,58,237,0.5);color:#ddd6fe;padding:2px 8px;font-weight:700;letter-spacing:0.3px;">${getFechaMisionHoy()}</span>
        </div>
        <!-- Grid 2 tarjetas lado a lado -->
        <div class="home-missions-card-grid">
          ${renderTCGDailyWidget(ptsDelDia)}
          ${renderPersonalMissionCard()}
        </div>
        ${renderArcadeLauncher()}
      </div>

      <!-- ── COLUMNA B: Tríptico de Rankings ── -->
      ${renderHomeTriptychRankings(ranking)}

      <!-- ── COLUMNA C: Feed de Comunidad ── -->
      ${renderCommunityFeed(d)}

    </div>
  `;
  if (window.refreshRachaGlobal) window.refreshRachaGlobal('racha-global-widget');
  // Arrancar rotador en vivo (usa el mismo pool generado en renderCommunityFeed)
  setTimeout(function () {
    startLiveActivityRotator(generateLiveActivities(d));
  }, 300);

  // Prefetch no bloqueante en background para poblar datos secundarios sin consumo al boot
  setTimeout(function () {
    ['radar.json', 'instagram.json', 'mercado.json', 'torneos.json', 'encuestas.json'].forEach(function (f) {
      const key = f.replace('.json', '');
      if (!App.data || !App.data[key]) {
        fetch(f + '?v=' + Date.now())
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (res) {
            if (res && App.data) {
              if (key === 'radar' && res.radar) App.data.radar = res.radar;
              else if (key === 'mercado' && res.mercado) App.data.mercado = res.mercado;
              else if (key === 'instagram' && res.publicaciones) {
                App.data.instagram = res.publicaciones;
                App.data.instagram_form_url = res.form_url;
              }
              else App.data[key] = res;
            }
          })
          .catch(function () { });
      }
    });
  }, 2000);
}



// --- Helpers Dinámicos para Dashboard ---

function getRandomItem(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function renderStatCardH(icon, value, label, colorType = 'primary') {
  // colorType puede ser 'primary' o 'accent'
  const isPrimary = colorType === 'primary';
  const borderColor = isPrimary ? 'var(--primary)' : 'var(--accent)';
  const bgColor = isPrimary ? 'rgba(59, 130, 246, 0.1)' : 'rgba(139, 92, 246, 0.1)';

  return `
    <div class="champion-card" style="background: var(--card); border-color: var(--border); padding: 4px 10px; min-height: 40px;">
      <div class="champion-avatar" style="border-color: ${borderColor}; background: ${bgColor}; width: 34px; height: 34px; font-size: 1.2rem;">
        ${icon}
      </div>
      <div>
        <div class="champion-label" style="color:var(--text-faint);">${escapeHtml(label)}</div>
        <div class="champion-name" style="font-size:1.1rem; margin-top:2px; color:var(--text);">${escapeHtml(value)}</div>
      </div>
    </div>
  `;
}

/**
 * Mini-resumen del Radar Jugón para la Home (datos.radar.jugadores)
 * Muestra los disponibles de hoy con sus horarios.
 */
function renderRadarHoyResumen(d) {
  const DIAS_KEY = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
  const todayKey = DIAS_KEY[new Date().getDay()]; // 0=DOM, 1=LUN ...

  const jugadores = d?.radar?.jugadores || [];

  const disponibles = jugadores.filter(j => {
    const h = (j.disponibilidad?.[todayKey]?.horario || '').toLowerCase();
    return h && !h.includes('no tengo disponible') && !h.includes('no suelo poder') && !h.includes('sin disponibilidad');
  });

  if (disponibles.length === 0) {
    return `<div class="text-dim text-xs" style="text-align:center; padding: 16px 0;">Día muy tranquilo. Ningún jugador ha reportado disponibilidad.</div>`;
  }

  // Fisher-Yates array shuffle (nombres al azar)
  let shuffled = [...disponibles];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const MAX_SHOW = 3;
  const toShow = shuffled.slice(0, MAX_SHOW);
  const remaining = shuffled.length - MAX_SHOW;

  let html = toShow.map(j => {
    const horario = j.disponibilidad[todayKey].horario;
    return `
      <div style="border-left: 2px solid var(--green); padding: 8px 0 8px 12px; margin-bottom: 8px; background: rgba(34,197,94,0.04); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;">
        <div style="font-weight: 700; font-size: 0.85rem;">${escapeHtml(j.nick || j.nombre)}</div>
        <div style="font-size: 0.73rem; color: var(--text-dim); margin-top: 2px;">⏰ ${escapeHtml(horario)}</div>
      </div>
    `;
  }).join('');

  if (remaining > 0) {
    html += `<div class="text-dim text-xs" style="text-align:center; padding-top:2px; margin-bottom: 8px; opacity: 0.8;">y ${remaining} jugador(es) más hoy...</div>`;
  }

  return html;
}

function renderHomeParticipantList(players) {
  return `
    <div class="card h-full">
      <div class="flex items-center gap-8 mb-12">
        <span style="font-size:1.4rem;">👥</span>
        <span class="font-bold">Última Actividad</span>
      </div>
      <div class="flex flex-col gap-10" style="padding-top: 12px;">
        ${players.length > 0 ? players.map(p => `
          <div class="flex items-center justify-between">
            <span class="text-sm">${escapeHtml(p.nombre)}</span>
            <span class="badge badge-purple" style="font-size:0.65rem;">${p.puntos} pts</span>
          </div>
        `).join('') : '<div class="text-dim text-xs">Sin actividad reciente</div>'}
      </div>
    </div>
  `;
}

function renderHomeRandomProduct(p) {
  if (!p) {
    p = {
      titulo: "Producto de Muestra",
      precio: "$ 15.000",
      foto: ""
    };
  }

  const tituloLen = (p.titulo || p.nombre || '').length;
  const fontSize = tituloLen > 30 ? '0.8rem' : '0.9rem';

  const imgHTML = p.foto
    ? `<img src="${escapeHtml(p.foto)}" style="width:100%; height:100%; object-fit:cover; object-position:center;">`
    : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:2.5rem;background:var(--card2);color:var(--accent);">🛒</div>`;

  /* AJUSTE PIXEL-PERFECT: min-height 210px es el límite final para evitar scroll en Home */
  return `
    <div class="card h-full flex flex-col" style="padding: 14px; gap: 10px; overflow: hidden; min-height: 210px;">

      <div class="font-bold" style="color: var(--accent); font-size: 0.75rem; letter-spacing: 0.5px; flex-shrink: 0; text-align: center; text-transform: uppercase;">
        🛒 MERCADO JUGÓN <span style="color: var(--text-faint);">✦</span> PRODUCTO DESTACADO
      </div>

      <!-- Ventana de Imagen Fija y Centrada (Reducida para evitar scroll) - 104px height -->
      <div style="height: 104px; width: 100%; border-radius: var(--radius-sm); border: 1px solid rgba(124,58,237,0.3); overflow: hidden; background: var(--card2); flex-shrink: 0; box-shadow: inset 0 0 10px rgba(0,0,0,0.5);">
        ${imgHTML}
      </div>

      <!-- Fila: título + precio -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: 1; min-height: 0;">
        <div class="font-bold" style="font-size: ${fontSize}; line-height: 1.25; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--text);" title="${escapeHtml(p.titulo || p.nombre)}">
          ${escapeHtml(p.titulo || p.nombre)}
        </div>
        <div class="font-bold" style="color: var(--gold); text-shadow: 0 0 8px rgba(245, 158, 11, 0.4); font-size: 1rem; flex-shrink: 0; white-space: nowrap;">
          ${escapeHtml(p.precio || 'Consultar')}
        </div>
      </div>

      <!-- Botón -->
      <div style="flex-shrink: 0; margin-top: auto;">
        <a href="mercado.html" class="btn btn-ghost" style="display: flex; justify-content: center; width: 100%; padding: 6px 12px; border-radius: 8px; font-size: 0.8rem; text-transform: uppercase; border: 1px solid rgba(124,58,237,0.2);">
          VER MÁS
        </a>
      </div>
    </div>
  `;
}
function renderHomeRandomEvent(e) {
  /* NOTA TÉCNICA: min-height de 210px e imagen de 104px asegura encaje perfecto en grid Inicio */
  if (!e) {
    // Estado vacío replicando la estructura del widget de Mercado
    return `
    <div class="card h-full flex flex-col" style="padding: 14px; gap: 10px; overflow: hidden; min-height: 210px;">
      <div class="font-bold" style="color: var(--cyan); font-size: 0.75rem; letter-spacing: 0.5px; flex-shrink: 0; text-align: center; text-transform: uppercase;">
        🎪 EVENTOS DESTACADOS
      </div>
      <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-faint);">
        <div style="font-size: 2rem;">📅</div>
        <p style="font-size: 0.82rem; text-align: center;">Próximo Evento</p>
        <p style="font-size: 0.74rem; text-align: center; color: var(--text-faint);">Pronto habrá novedades en el calendario.</p>
      </div>
    </div>`;
  }

  const bgImage = e.imagen || '';
  const imgHTML = bgImage
    ? `<img src="${escapeHtml(bgImage)}" style="width:100%; height:100%; object-fit:cover; object-position:center;">`
    : `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:2.5rem;background:var(--card2);color:var(--cyan);">🎪</div>`;

  const fechaStr = formatEventDateForCard(e.fecha_inicio || e.fecha || '');
  const lugar = e.lugar ? escapeHtml(e.lugar) : '';

  return `
    <div class="card h-full flex flex-col" style="padding: 14px; gap: 10px; overflow: hidden; min-height: 210px;">

      <div class="font-bold" style="color: var(--cyan); font-size: 0.75rem; letter-spacing: 0.5px; flex-shrink: 0; text-align: center; text-transform: uppercase;">
        🎪 EVENTOS DESTACADOS <span style="color: var(--text-faint);">✦</span> PRÓXIMO EVENTO
      </div>

      <!-- Imagen del Evento - 104px height -->
      <div style="height: 104px; width: 100%; border-radius: var(--radius-sm); border: 1px solid rgba(6,182,212,0.3); overflow: hidden; background: var(--card2); flex-shrink: 0; box-shadow: inset 0 0 10px rgba(0,0,0,0.5);">
        ${imgHTML}
      </div>

      <!-- Título + Fecha -->
      <div style="display: flex; flex-direction: column; gap: 3px; flex: 1; min-height: 0; overflow: hidden;">
        <div class="font-bold" style="font-size: 0.9rem; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--text);">
          ${escapeHtml(e.titulo || 'Evento')}
        </div>
        ${fechaStr ? `<div style="font-size: 0.74rem; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(fechaStr)}</div>` : ''}
        ${lugar ? `<div style="font-size: 0.72rem; color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">📍 ${lugar}</div>` : ''}
      </div>

      <!-- Botón VER MÁS -->
      <div style="flex-shrink: 0; margin-top: auto;">
        <a href="calendario.html" class="btn btn-ghost" style="display: flex; justify-content: center; width: 100%; padding: 6px 12px; border-radius: 8px; font-size: 0.8rem; text-transform: uppercase; border: 1px solid rgba(6,182,212,0.2);">
          VER MÁS
        </a>
      </div>
    </div>
  `;
}

function renderHomeRandomMember(m) {
  // Nuevo formato soberano: datos.miembro_destacado
  if (!m) {
    m = {
      nombre: "Amigo Jugón X",
      categoria: "divulgadores",
      icono: "📢",
      url: "#",
      imagen: ""
    };
  }

  const iconoPorCategoria = { participantes: '🎮', divulgadores: '📢', creadores: '🎨', organizaciones: '🏛️', tiendas: '🛒' };
  const icono = m.icono || iconoPorCategoria[m.categoria] || '⭐';

  // Contenedor visual del avatar (Imagen o Icono)
  const avatarHTML = m.imagen
    ? `<div class="member-featured-circle"><img src="${escapeHtml(m.imagen)}" alt="Logo" class="member-featured-img"></div>`
    : `<div class="member-featured-circle"><div class="member-featured-icon">${icono}</div></div>`;

  const nameLen = (m.nombre || '').length;
  const fontSize = nameLen > 30 ? '0.85rem' : nameLen > 20 ? '0.95rem' : '1.05rem';

  return `
    <div class="card h-full flex flex-col items-center justify-center text-center w-full" style="padding: 16px; gap: 12px; align-items: center; overflow: hidden;">
      
      <div class="font-bold text-gold w-full text-center" style="font-size: 0.85rem; letter-spacing: 0.5px; text-align: center; margin: 0 auto; flex-shrink: 0;">
        <span style="color:var(--gold);">★</span> MIEMBRO DESTACADO
      </div>

      <div class="flex flex-col items-center justify-center w-full min-w-0" style="gap: 8px; align-items: center; flex: 1; min-height: 0; overflow: hidden;">
        ${avatarHTML}
        <div class="w-full min-w-0 text-center" style="padding: 0 4px; text-align: center; overflow: hidden;">
          <div class="font-bold line-clamp-2 text-center" style="font-size: ${fontSize}; width: 100%; text-align: center; margin: 0 auto; height: 2.6em; display: flex; align-items: center; justify-content: center; line-height: 1.25;" title="${escapeHtml(m.nombre)}">
            ${escapeHtml(m.nombre)}
          </div>
          <div class="text-dim truncate lowercase w-full text-center" style="font-size: 0.8rem; letter-spacing: 1px; margin-top: 2px; text-align: center; margin: 0 auto; opacity: 0.8;">
            ${escapeHtml(m.categoria || 'miembro')}
          </div>
        </div>
      </div>

      <div class="w-full" style="margin-top: auto; padding: 0 4px; flex-shrink: 0;">
        <a href="${m.url ? escapeHtml(m.url) : '#miembros'}" target="_blank" rel="noopener" class="btn btn-ghost" style="display: flex; justify-content: center; width: 100%; padding: 6px 12px; border-radius: 8px; font-size: 0.8rem; text-transform: uppercase;">
          Ver más
        </a>
      </div>

    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN 3: CALENDARIO
   ═══════════════════════════════════════════════════════ */

function renderCalendario(el, d) {
  const calUrl = d?.calendario?.embedUrl || '';

  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 320px;">
        ${renderSectionHero('📅 Calendario Jugón', 'Revisa la agenda oficial de partidas, juntas y actividades de la comunidad.')}
      </div>
      <div class="radar-cta-card card">
        <div class="cta-icon">📸</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿TIENES UN EVENTO O CONCURSO?</div>
          <p class="cta-desc">¿Organizas un evento o torneo jugón? Queremos que la comunidad lo sepa y participe.</p>
        </div>
        <a href="https://www.instagram.com/amigosjugonesymas/" target="_blank" rel="noopener noreferrer" class="btn btn-primary cta-btn">
          <span style="font-size: 1.2rem;">✨</span>
          <span>Enviar Propuesta</span>
        </a>
      </div>
    </div>

    <div class="calendario-main-panel" style="display:flex; flex-direction:column; gap:16px;">
      <div class="card" style="padding:0; overflow:hidden; border-radius:14px; width:100%; min-height:540px; display:flex; flex-direction:column; background:rgba(14,10,30,0.85); border:1px solid rgba(124,58,237,0.3); box-shadow:0 10px 30px rgba(0,0,0,0.5);">
        ${calUrl
      ? `<iframe src="${_safeHref(calUrl, '')}" style="width:100%; height:100%; min-height:560px; flex:1; border:none; display:block; filter:invert(0.9) hue-rotate(180deg);" frameborder="0"></iframe>`
      : `<div class="empty-state" style="padding: 60px; flex:1;">
               <div class="empty-icon">📅</div>
               <p>El calendario se configura en <code>datos.json</code> → <code>calendario.embedUrl</code></p>
             </div>`
    }
      </div>

      <div class="flex justify-center items-center gap-12" style="margin-top: 4px; flex-wrap: wrap;">
        <a href="https://calendar.google.com/calendar/u/1?cid=YW1pZ29zanVnb25lc3ltYXNAZ21haWwuY29t" target="_blank" rel="noopener noreferrer" class="btn btn-purple" style="padding: 8px 18px; font-size: 0.82rem;">
          <span>📅</span> Abrir en Google Calendar
        </a>
        <a href="eventos.html" class="btn btn-outline" style="padding: 8px 18px; font-size: 0.82rem; border-color: rgba(124,58,237,0.4); text-decoration:none;">
          <span>🌟</span> Ver Eventos Destacados
        </a>
        <a href="concursos.html" class="btn btn-outline" style="padding: 8px 18px; font-size: 0.82rem; border-color: rgba(236,72,153,0.4); text-decoration:none;">
          <span>🏆</span> Ver Concursos
        </a>
      </div>

      <!-- SECCIÓN CUMPLEAÑOS DE LA COMUNIDAD (PASO 5) -->
      ${renderCalendarioCumpleanos(d?.cumpleanos)}
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   WIDGET: CUMPLEAÑOS DE LA COMUNIDAD (MOBILE-FIRST)
   ═══════════════════════════════════════════════════════ */

function renderCalendarioCumpleanos(cumpleData) {
  const hoy = new Date();
  const mesActual = hoy.getMonth() + 1;
  const diaActual = hoy.getDate();
  const meses = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];
  const mesesCortos = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  const lista = (cumpleData && Array.isArray(cumpleData.cumpleanos)) ? cumpleData.cumpleanos : [];
  window._cumpleanosListaCache = lista;

  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const currentNick = (window.AuthManager && window.AuthManager.getNick()) || '';

  // Contar cuántos en cada mes
  const conteoPorMes = {};
  for (let m = 1; m <= 12; m++) conteoPorMes[m] = 0;
  lista.forEach(c => {
    if (conteoPorMes[c.mes] !== undefined) conteoPorMes[c.mes]++;
  });

  return `
    <div class="card glow" style="margin-top: 14px; padding: 22px 20px; border-radius: 16px; background: linear-gradient(145deg, rgba(20, 14, 40, 0.95) 0%, rgba(12, 10, 26, 0.95) 100%); border: 1px solid rgba(236, 72, 153, 0.35); box-shadow: 0 10px 35px rgba(0,0,0,0.6);">
      
      <!-- Encabezado de la Sección de Cumpleaños -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="font-size:2.2rem; filter:drop-shadow(0 0 10px rgba(236,72,153,0.5));">🎂</div>
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <h2 style="font-size:1.25rem; font-weight:800; color:#fff; margin:0; letter-spacing:-0.3px;">Cumpleaños de la Comunidad</h2>
              <span class="badge badge-purple" style="font-size:0.65rem; padding:2px 7px;">HUB NATIVO</span>
            </div>
            <p style="font-size:0.75rem; color:var(--text-dim); margin:2px 0 0 0;">Celebremos juntos las fechas de los amigos del Club.</p>
          </div>
        </div>

        <div>
          ${isAuth ? `
            <button onclick="AuthManager.abrirModalCumpleanos()" style="background:linear-gradient(135deg, #ec4899 0%, #7c3aed 100%); color:#fff; font-weight:800; border:none; border-radius:10px; padding:9px 16px; font-size:0.8rem; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 14px rgba(236,72,153,0.35); transition:transform 0.15s ease;" onmouseover="this.style.transform='scale(1.04)'" onmouseout="this.style.transform='scale(1)'">
              <span>🎂</span> <span>Configurar mi Fecha</span>
            </button>
          ` : `
            <button onclick="AuthManager.showModal({ reason: 'Identifícate con tu WhatsApp de miembro para registrar tu fecha de cumpleaños.' })" style="background:rgba(236,72,153,0.15); border:1px solid rgba(236,72,153,0.4); color:#f472b6; font-weight:800; border-radius:10px; padding:9px 14px; font-size:0.78rem; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
              <span>🔑</span> <span>Inicia sesión para agregar el tuyo</span>
            </button>
          `}
        </div>
      </div>

      <!-- Selector de Meses Horizontal Táctil -->
      <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:14px; -webkit-overflow-scrolling:touch; scrollbar-width:thin;" class="custom-scrollbar">
        <button onclick="filtrarCumpleanosMes(0, this)" class="btn-mes-tab" style="padding:6px 14px; font-size:0.75rem; font-weight:700; border-radius:20px; border:1px solid rgba(255,255,255,0.12); background:rgba(255,255,255,0.04); color:#cbd5e1; cursor:pointer; white-space:nowrap; transition:all 0.15s ease;">
          🌟 Todos (${lista.length})
        </button>
        ${meses.map((m, i) => {
    const mNum = i + 1;
    const esActivo = mNum === mesActual;
    const count = conteoPorMes[mNum];
    return `
            <button onclick="filtrarCumpleanosMes(${mNum}, this)" class="btn-mes-tab ${esActivo ? 'active-mes' : ''}" style="padding:6px 12px; font-size:0.75rem; font-weight:700; border-radius:20px; border:1px solid ${esActivo ? '#ec4899' : 'rgba(255,255,255,0.1)'}; background:${esActivo ? 'rgba(236,72,153,0.22)' : 'rgba(255,255,255,0.03)'}; color:${esActivo ? '#fff' : '#94a3b8'}; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:5px; transition:all 0.15s ease;">
              <span>${mesesCortos[i]}</span>
              ${count > 0 ? `<span style="font-size:0.65rem; background:${esActivo ? '#ec4899' : 'rgba(255,255,255,0.1)'}; color:#fff; padding:1px 5px; border-radius:10px;">${count}</span>` : ''}
            </button>
          `;
  }).join('')}
      </div>

      <!-- Contenedor Dinámico de Tarjetas -->
      <div id="cumple-grid-cards">
        ${renderCumpleanosCards(lista, mesActual, diaActual, currentNick)}
      </div>
    </div>
  `;
}

function renderCumpleanosCards(lista, mesFiltro, diaActual, currentNick) {
  const hoy = new Date();
  const mesActual = hoy.getMonth() + 1;
  const diaHoy = hoy.getDate();

  let filtrados = lista;
  if (mesFiltro > 0) {
    filtrados = lista.filter(c => c.mes === mesFiltro);
  }

  const meses = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  if (!filtrados.length) {
    const nombreMes = mesFiltro > 0 ? meses[mesFiltro - 1] : '';
    return `
      <div style="text-align:center; padding:36px 16px; background:rgba(255,255,255,0.02); border:1px dashed rgba(255,255,255,0.1); border-radius:12px;">
        <div style="font-size:2.2rem; margin-bottom:6px;">🎂</div>
        <div style="font-size:0.9rem; font-weight:700; color:#fff;">No hay cumpleaños registrados ${nombreMes ? 'en ' + nombreMes : ''} aún</div>
        <p style="font-size:0.75rem; color:#94a3b8; margin:4px 0 14px 0;">¿Cumples años este mes? ¡Agrégate a la lista para saludarte!</p>
        <button onclick="AuthManager.abrirModalCumpleanos()" style="background:rgba(236,72,153,0.15); border:1px solid rgba(236,72,153,0.4); color:#f472b6; font-weight:700; border-radius:8px; padding:7px 14px; font-size:0.78rem; cursor:pointer;">
          🎂 Configurar mi Cumpleaños
        </button>
      </div>
    `;
  }

  return `
    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:12px;">
      ${filtrados.map(c => {
    const esHoy = (c.mes === mesActual && c.dia === diaHoy);
    const esUsuario = (currentNick && c.nick && currentNick.toLowerCase() === c.nick.toLowerCase());
    const saludoMsg = encodeURIComponent(`¡Hola ${c.nick}! 🎂🎉 Te mando un saludo muy grande de feliz cumpleaños desde la comunidad de Amigos Jugones. ¡Que tengas un gran día lleno de juegos de mesa! 🎲✨`);

    return `
          <div class="card" style="padding:14px 16px; border-radius:12px; background:${esHoy ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(236, 72, 153, 0.15) 100%)' : 'rgba(255,255,255,0.03)'}; border:1px solid ${esHoy ? '#f59e0b' : (esUsuario ? 'rgba(236,72,153,0.45)' : 'rgba(255,255,255,0.08)')}; display:flex; flex-direction:column; justify-content:space-between; gap:10px; position:relative; box-shadow:${esHoy ? '0 0 20px rgba(245,158,11,0.3)' : 'none'}; transition:transform 0.15s ease;">
            
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div style="display:flex; align-items:center; gap:10px;">
                <div style="width:38px; height:38px; border-radius:10px; background:${esHoy ? 'linear-gradient(135deg, #f59e0b, #ec4899)' : 'rgba(124, 58, 237, 0.2)'}; display:flex; align-items:center; justify-content:center; font-size:1.2rem; flex-shrink:0;">
                  ${esHoy ? '🎉' : '🎂'}
                </div>
                <div>
                  <div style="font-size:0.92rem; font-weight:800; color:#fff; line-height:1.2; word-break:break-word;">${escapeHtml(c.nick)}</div>
                  <div style="font-size:0.75rem; color:#f472b6; font-weight:700; margin-top:2px;">
                    🗓️ ${c.dia} de ${c.mes_nombre}
                  </div>
                </div>
              </div>

              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:3px;">
                ${esHoy ? `<span class="badge" style="background:#f59e0b; color:#000; font-weight:900; font-size:0.62rem; padding:2px 6px; border-radius:6px; animation:pulse 1.5s infinite;">¡HOY! 🌟</span>` : ''}
                ${esUsuario ? `<span class="badge badge-purple" style="font-size:0.62rem; padding:1px 6px;">TÚ ⭐</span>` : ''}
              </div>
            </div>

            <!-- Botón para saludar -->
            <div style="margin-top:2px; display:flex; justify-content:flex-end;">
              <a href="https://api.whatsapp.com/send?text=${saludoMsg}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:5px; font-size:0.72rem; font-weight:700; color:#4ade80; background:rgba(74,222,128,0.1); border:1px solid rgba(74,222,128,0.3); padding:4px 9px; border-radius:6px; text-decoration:none; transition:all 0.15s ease;">
                <span>📲</span> <span>Saludar en WhatsApp</span>
              </a>
            </div>
          </div>
        `;
  }).join('')}
    </div>
  `;
}

window.filtrarCumpleanosMes = function (mesNum, btn) {
  // Actualizar estilos activos de los botones
  document.querySelectorAll('.btn-mes-tab').forEach(b => {
    b.style.border = '1px solid rgba(255,255,255,0.1)';
    b.style.background = 'rgba(255,255,255,0.03)';
    b.style.color = '#94a3b8';
  });
  if (btn) {
    btn.style.border = '1px solid #ec4899';
    btn.style.background = 'rgba(236,72,153,0.22)';
    btn.style.color = '#fff';
  }

  const container = document.getElementById('cumple-grid-cards');
  if (container) {
    const lista = window._cumpleanosListaCache || [];
    const currentNick = (window.AuthManager && window.AuthManager.getNick()) || '';
    const hoy = new Date();
    container.innerHTML = renderCumpleanosCards(lista, mesNum, hoy.getDate(), currentNick);
  }
};


function formatEventDateForCard(dateStr) {
  if (!dateStr) return 'Fecha por definir';
  try {
    const d = new Date(dateStr);
    if (isNaN(d)) return String(dateStr);
    return d.toLocaleString('es-CL', { weekday: 'long', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ' -');
  } catch (e) {
    return String(dateStr);
  }
}

function renderConcursoFeaturedCard(c) {
  const bgImage = c.imagen || 'https://images.unsplash.com/photo-1605333391783-d25a666e9499?auto=format&fit=crop&q=80&w=800';
  return `
    <div class="featured-scroll-card" style="border: 1px solid rgba(236,72,153,0.4);">
      <div style="height: 180px; position: relative; overflow: hidden; flex-shrink: 0;">
        <img src="${escapeHtml(bgImage)}" alt="${escapeHtml(c.titulo || 'Concurso')}" style="width:100%; height:100%; object-fit:cover; transition:transform 0.5s ease;" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
        <div style="position:absolute; bottom:0; left:0; right:0; height:60px; background: linear-gradient(to bottom, transparent, #0f0f1a);"></div>
        <div style="position:absolute; top:10px; left:10px; z-index:2;">
          <span style="background:rgba(236,72,153,0.92); backdrop-filter:blur(8px); color:#fff; font-size:0.65rem; font-weight:700; padding:3px 9px; border-radius:20px; letter-spacing:0.5px; text-transform:uppercase;">🏅 Concurso</span>
        </div>
      </div>
      <div style="background: #0f0f1a; padding: 10px 12px 20px; display:flex; flex-direction:column; flex-grow:1;">
        <div style="font-size:0.9rem; font-weight:900; text-transform:uppercase; text-align:center; color:#ec4899; line-height:1.2; margin-bottom:9px; letter-spacing:0.3px;">${escapeHtml(c.titulo || 'Concurso')}</div>
        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(236,72,153,0.25); border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:5px; margin-bottom:9px; font-size:0.74rem; color:#cbd5e1;">
          ${c.fecha_inicio ? `<div style="display:flex; gap:6px; align-items:center;"><span>📅</span><span><strong style="color:#ec4899;">Inicio:</strong> ${formatEventDateForCard(c.fecha_inicio)}</span></div>` : ''}
          ${c.fecha_termino ? `<div style="display:flex; gap:6px; align-items:center;"><span>🏁</span><span><strong style="color:#ec4899;">Fin:</strong> ${formatEventDateForCard(c.fecha_termino)}</span></div>` : ''}
          ${c.lugar ? `<div style="display:flex; gap:6px; align-items:flex-start;"><span style="margin-top:1px;">📍</span><span><strong style="color:#ec4899;">Lugar:</strong> ${escapeHtml(c.lugar)}</span></div>` : ''}
          ${c.organizador ? `<div style="display:flex; gap:6px; align-items:center;"><span>🏛️</span><span><strong style="color:#ec4899;">Organiza:</strong> <span style="color:#f472b6;">${escapeHtml(c.organizador)}</span></span></div>` : ''}
          ${c.descripcion ? `
          <div style="border-top:1px solid rgba(255,255,255,0.07); margin-top:3px; padding-top:5px; color:#94a3b8; line-height:1.4; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; height:100px;">
            ${escapeHtml(c.descripcion)}
          </div>` : ''}
        </div>
        <a href="${c.url ? escapeHtml(c.url) : '#'}" target="_blank" rel="noopener"
           style="display:block; text-align:center; padding:8px 0; background: linear-gradient(135deg, #be185d, #ec4899); color:#fff; font-weight:800; font-size:0.75rem; border-radius:8px; text-decoration:none; letter-spacing:0.5px; margin-top:auto; box-shadow:0 4px 12px rgba(236,72,153,0.4); transition:opacity 0.2s;"
           onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">
          VER MÁS ↗
        </a>
      </div>
    </div>
  `;
}

function renderEventFeaturedCard(e) {
  const bgImage = e.imagen || 'https://images.unsplash.com/photo-1605333391783-d25a666e9499?auto=format&fit=crop&q=80&w=800';
  return `
    <div class="featured-scroll-card" style="border: 1px solid rgba(124,58,237,0.4);">
      <div style="height: 180px; position: relative; overflow: hidden; flex-shrink: 0;">
        <img src="${escapeHtml(bgImage)}" alt="${escapeHtml(e.titulo)}" style="width:100%; height:100%; object-fit:cover; transition:transform 0.5s ease;" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
        <div style="position:absolute; bottom:0; left:0; right:0; height:60px; background: linear-gradient(to bottom, transparent, #0f0f1a);"></div>
        <div style="position:absolute; top:10px; left:10px; z-index:2;">
          <span style="background:rgba(124,58,237,0.92); backdrop-filter:blur(8px); color:#fff; font-size:0.65rem; font-weight:700; padding:3px 9px; border-radius:20px; letter-spacing:0.5px; text-transform:uppercase;">🌟 Evento</span>
        </div>
      </div>
      <div style="background: #0f0f1a; padding: 10px 12px 20px; display:flex; flex-direction:column; flex-grow:1;">
        <div style="font-size:0.9rem; font-weight:900; text-transform:uppercase; text-align:center; color:#fff; line-height:1.2; margin-bottom:9px; letter-spacing:0.3px;">${escapeHtml(e.titulo || 'Evento')}</div>
        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(124,58,237,0.25); border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:5px; margin-bottom:9px; font-size:0.74rem; color:#cbd5e1;">
          <div style="display:flex; gap:6px; align-items:center;">
            <span>📅</span><span><b style="color:#e2e8f0;">Fecha:</b> ${escapeHtml(formatEventDateForCard(e.fecha || e.fecha_inicio))}</span>
          </div>
          ${e.hora ? `<div style="display:flex; gap:6px; align-items:center;"><span>⏰</span><span><b style="color:#e2e8f0;">Hora:</b> ${escapeHtml(e.hora)}</span></div>` : ''}
          <div style="display:flex; gap:6px; align-items:flex-start;">
            <span style="margin-top:1px;">📍</span><span><b style="color:#e2e8f0;">Lugar:</b> ${escapeHtml(e.ubicacion || e.lugar || 'Por confirmar')}</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <span>🏛️</span><span><b style="color:#e2e8f0;">Organiza:</b> <span style="color:#a78bfa; font-weight:700;">${escapeHtml(e.autor || e.organizador || 'Comunidad')}</span></span>
          </div>
          ${e.descripcion ? `
          <div style="border-top:1px solid rgba(255,255,255,0.07); margin-top:3px; padding-top:5px; color:#94a3b8; line-height:1.4; display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden; height:100px;">
            ${escapeHtml(e.descripcion)}
          </div>` : ''}
        </div>
        <a href="${_safeHref(e.link || e.url)}" target="_blank" rel="noopener" style="display:block; text-align:center; background:linear-gradient(135deg,#7c3aed,#9333ea); color:#fff; font-size:0.75rem; font-weight:800; padding:8px 0; border-radius:8px; text-decoration:none; letter-spacing:0.5px; margin-top:auto; box-shadow:0 4px 12px rgba(124,58,237,0.4); transition:opacity 0.2s;" onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">VER MÁS ↗</a>
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN 5: RADAR JUGÓN
   ═══════════════════════════════════════════════════════ */

function renderRadar(el, d) {
  const radarData = d?.radar || {};
  const jugadores = radarData.jugadores || [];
  const descripcion = radarData.descripcion || '';

  const DIAS_CONFIG = [
    { key: 'LUNES', label: 'Lunes', short: 'LUN', emoji: '🌙' },
    { key: 'MARTES', label: 'Martes', short: 'MAR', emoji: '🔥' },
    { key: 'MIERCOLES', label: 'Miércoles', short: 'MIE', emoji: '⚡' },
    { key: 'JUEVES', label: 'Jueves', short: 'JUE', emoji: '🎯' },
    { key: 'VIERNES', label: 'Viernes', short: 'VIE', emoji: '🎮' },
    { key: 'SABADO', label: 'Sábado', short: 'SAB', emoji: '🏆' },
    { key: 'DOMINGO', label: 'Domingo', short: 'DOM', emoji: '☀️' }
  ];

  const todayRaw = new Date().getDay();
  const todayIndex = todayRaw === 0 ? 6 : todayRaw - 1;

  const estaDisponible = (j, diaKey) => {
    const h = (j.disponibilidad?.[diaKey]?.horario || '').toLowerCase();
    return h && !h.includes('no tengo disponible') && !h.includes('no suelo poder') && !h.includes('sin disponibilidad');
  };

  if (jugadores.length === 0) {
    el.innerHTML = `
      <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
        <div style="flex: 1 1 45%; min-width: 320px;">
          ${renderSectionHero('📡 Radar Jugón', '¿Quién se motiva hoy? · Disponibilidad proactiva de la comunidad')}
        </div>
        <div class="radar-cta-card card">
          <div class="cta-icon">📝</div>
          <div class="cta-text-wrap">
            <div class="cta-title">¿Quieres aparecer aquí?</div>
            <p class="cta-desc">Completa tu ficha de disponibilidad para que la comunidad sepa cuándo motivarse contigo.</p>
          </div>
          <button onclick="AuthManager.abrirModalRadar()" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
            <span style="font-size: 1.2rem;">🤝</span>
            <span>¡Quiero unirme al Radar!</span>
          </button>
        </div>
      </div>
      ${renderComingSoon('📡', 'Radar Jugón', 'Los datos de disponibilidad se están sincronizando. Agrega jugadores en la pestaña FICHA JUGADORES.')}
    `;
    return;
  }

  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 320px;">
        ${renderSectionHero('📡 Radar Jugón', '¿Quién se motiva hoy? · Disponibilidad proactiva de la comunidad')}
      </div>
      <div class="radar-cta-card card">
        <div class="cta-icon">📝</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿Quieres aparecer aquí?</div>
          <p class="cta-desc">Completa tu ficha de disponibilidad para que la comunidad sepa cuándo motivarse contigo.</p>
        </div>
        <button onclick="AuthManager.abrirModalRadar()" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
          <span style="font-size: 1.2rem;">🤝</span>
          <span>¡Quiero unirme al Radar!</span>
        </button>
      </div>
    </div>
    
    ${descripcion ? `<div class="radar-desc-banner">${escapeHtml(descripcion)}</div>` : ''}

    <div class="tabs-bar" id="radar-tabs" style="margin-bottom: 20px;">
      ${DIAS_CONFIG.map((dia, i) => {
    const disponiblesHoy = jugadores.filter(j => estaDisponible(j, dia.key)).length;
    const isToday = i === todayIndex;
    return `<button class="tab-btn radar-day-tab ${isToday ? 'active' : ''}" 
          data-tab="${dia.key}">
          ${dia.emoji} ${dia.short}
          ${disponiblesHoy > 0 ? `<sup style="font-size:0.65rem; margin-left:3px; opacity:0.8;">${disponiblesHoy}</sup>` : ''}
          ${isToday ? '<span class="badge badge-gold" style="font-size:0.55rem; padding:1px 5px; margin-left:4px;">HOY</span>' : ''}
        </button>`;
  }).join('')}
    </div>

    <div id="radar-panels">
      ${DIAS_CONFIG.map((dia, i) => {
    const isToday = i === todayIndex;
    const jugadoresConDisp = jugadores.filter(j => estaDisponible(j, dia.key));
    const jugadoresSinDisp = jugadores.filter(j => !estaDisponible(j, dia.key));
    const todosOrdenados = [...jugadoresConDisp, ...jugadoresSinDisp];

    return `<div class="tab-panel ${isToday ? 'active' : ''}" data-panel="${dia.key}">
          <div class="radar-players-list-v3">
            ${todosOrdenados.length === 0
        ? `<div class="empty-state"><div class="empty-icon">📡</div><p>Sin jugadores registrados.</p></div>`
        : todosOrdenados.map((j, jIdx) => {
          const disp = j.disponibilidad?.[dia.key] || {};
          const disponible = estaDisponible(j, dia.key);
          const uniqueId = `radar-player-${dia.key}-${jIdx}`;
          return `
                  <div class="radar-card-v3 ${disponible ? 'radar-card-available' : 'radar-card-busy'}" id="${uniqueId}">
                    <div class="radar-card-header" onclick="toggleRadarProfile('${uniqueId}')">
                      <div class="radar-card-info">
                        <div class="radar-card-nick">${escapeHtml(j.nick || j.nombre || '?')}</div>
                        <div class="radar-card-horario">
                          <span class="radar-clock-icon">⏰</span>
                          ${disponible
              ? `<span style="color: var(--green);">${escapeHtml(disp.horario)}</span>`
              : `<span style="color: var(--text-faint);">No tengo disponible este día</span>`
            }
                        </div>
                        ${disp.excepcion ? `<div class="radar-card-excepcion">💬 ${escapeHtml(disp.excepcion)}</div>` : ''}
                      </div>
                      <button class="radar-expand-btn" aria-label="Expandir perfil">
                        <span class="radar-expand-icon">＋</span>
                      </button>
                    </div>
                    <div class="radar-profile-panel" style="display:none;">
                      <div class="radar-profile-grid">
                        ${j.zona ? `<div class="radar-profile-block">
                          <div class="radar-profile-label">📍 SECTORES</div>
                          <div class="radar-profile-value">${escapeHtml(j.zona)}</div>
                        </div>` : ''}
                        ${j.estilos ? `<div class="radar-profile-block">
                          <div class="radar-profile-label">🎲 ESTILOS</div>
                          <div class="radar-profile-value">${escapeHtml(j.estilos)}</div>
                        </div>` : ''}
                        ${j.coleccion ? `<div class="radar-profile-block radar-profile-full">
                          <div class="radar-profile-label">🎒 COLECCIÓN / PUEDO LLEVAR</div>
                          <div class="radar-profile-value">${escapeHtml(j.coleccion)}</div>
                        </div>` : ''}
                        ${j.favoritos ? `<div class="radar-profile-block radar-profile-full">
                          <div class="radar-profile-label">❤ FAVORITOS</div>
                          <div class="radar-profile-value">${escapeHtml(j.favoritos)}</div>
                        </div>` : ''}
                      </div>
                    </div>
                  </div>
                `;
        }).join('')
      }
          </div>
        </div>`;
  }).join('')}
    </div>
  `;

  setupTabs(el, 'radar-tabs', 'radar-panels');
}

function toggleRadarProfile(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const panel = card.querySelector('.radar-profile-panel');
  const icon = card.querySelector('.radar-expand-icon');
  if (!panel) return;
  const isOpen = panel.style.display !== 'none';
  panel.style.display = isOpen ? 'none' : 'block';
  if (icon) icon.textContent = isOpen ? '＋' : '－';
  card.classList.toggle('radar-card-expanded', !isOpen);
}
window.toggleRadarProfile = toggleRadarProfile;

/* ═══════════════════════════════════════════════════════
   SECCIÓN 6: MIEMBROS DESTACADOS
   ═══════════════════════════════════════════════════════ */

function renderMiembros(el, d) {
  const miembros = d?.miembros || {};

  const cats = [
    { key: 'participantes', icono: '🎮', label: 'Perfiles Personales' },
    { key: 'divulgadores', icono: '📢', label: 'Divulgadores' },
    { key: 'creadores', icono: '🎨', label: 'Creadores' },
    { key: 'organizaciones', icono: '🏛️', label: 'Organizaciones' },
    { key: 'tiendas', icono: '🛒', label: 'Tiendas' },
    { key: 'comunidades', icono: '🌍', label: 'Comunidades' }
  ];

  const tabsHTML = cats.map((c, i) => {
    const lista = miembros[c.key]?.lista || [];
    return `<button class="tab-btn${i === 0 ? ' active' : ''}" data-tab="${c.key}">${c.icono} ${c.label} <span class="nav-badge">${lista.length}</span></button>`;
  }).join('');

  const panelsHTML = cats.map((c, i) => {
    const cat = miembros[c.key] || { descripcion: '', lista: [] };
    const descHTML = cat.descripcion
      ? `<div class="section-description" style="font-style:italic; color:var(--text-dim); margin-bottom:16px; padding: 12px 16px; border-left: 3px solid var(--primary); background: rgba(255,255,255,0.03); border-radius: 4px;">${c.icono} ${escapeHtml(cat.descripcion)}</div>`
      : '';
    const gridHTML = cat.lista.length > 0
      ? `<div class="members-grid">${cat.lista.map(m => `
          <a href="${m.url ? escapeHtml(m.url) : '#'}" target="_blank" rel="noopener" class="member-card-btn">
            <span class="member-card-icon">${c.icono}</span>
            <span class="member-card-name">${escapeHtml(m.nombre)}</span>
          </a>`).join('')}</div>`
      : `<div style="text-align:center; padding:48px; color:var(--text-dim);"><div style="font-size:3rem;">${c.icono}</div><p>Aún no hay ${c.label.toLowerCase()} del grupo registrados.</p></div>`;

    return `<div class="tab-panel${i === 0 ? ' active' : ''}" data-panel="${c.key}">${descHTML}${gridHTML}</div>`;
  }).join('');

  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 320px;">
        ${renderSectionHero('⭐ Miembros Destacados', 'La gente increíble que forma nuestra comunidad')}
      </div>
      <div class="radar-cta-card card">
        <div class="cta-icon">⭐</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿Aparecer aquí?</div>
          <p class="cta-desc">Completa el formulario para ser parte de los Miembros Destacados y compartir tus proyectos o redes con la comunidad.</p>
        </div>
        <button onclick="AuthManager.abrirModalProyecto()" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
          <span style="font-size: 1.2rem;">📝</span>
          <span>¡Quiero participar!</span>
        </button>
      </div>
    </div>
    <!-- 🎒 Mis Logros (Medallas del Miembro Conectado) -->
    <div id="mochila-perfil-wrap" style="margin-bottom: 24px;"></div>
    <div class="tabs-bar" id="miembros-tabs">${tabsHTML}</div>
    <div id="miembros-panels">${panelsHTML}</div>
  `;

  setupTabs(el, 'miembros-tabs', 'miembros-panels');

  // Renderizar Mis Logros si el miembro está autenticado
  if (window.SalaFama && typeof window.SalaFama.renderMochila === 'function') {
    if (window.AuthManager && window.AuthManager.isAuthenticated()) {
      const currentNick = window.AuthManager.getNick();
      window.SalaFama.renderMochila(currentNick, 'mochila-perfil-wrap');
    }
  }
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN 7: MERCADO JUGÓN
   ═══════════════════════════════════════════════════════ */

function renderMercado(el, d) {
  const merc = d?.mercado || {};

  const venderRaw = merc.vender || [];
  const vender = venderRaw.filter(p => !isExpired(p.fechaExpiracion));

  const intercambiarRaw = merc.intercambiar || [];
  const intercambiar = intercambiarRaw.filter(p => !isExpired(p.fechaExpiracion));

  const regalarRaw = merc.regalar || [];
  const regalar = regalarRaw.filter(p => !isExpired(p.fechaExpiracion));

  const buscarRaw = merc.buscar || [];
  const buscar = buscarRaw.filter(p => !isExpired(p.fechaExpiracion));

  const ensenarRaw = merc.ensenar || [];
  const ensenar = ensenarRaw.filter(p => !isExpired(p.fechaExpiracion));

  const serviciosRaw = merc.servicios || [];
  const servicios = serviciosRaw.filter(p => !isExpired(p.fechaExpiracion));

  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 320px;">
        ${renderSectionHero('🛒 El Mercado Jugón', 'Anuncios y servicios de la comunidad · Sin comisiones · Transparente')}
      </div>
      <div class="radar-cta-card card">
        <div class="cta-icon">📦</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿Quieres publicar aquí?</div>
          <p class="cta-desc">Publica tus juegos, accesorios o servicios en el Mercado Jugón. Sin comisiones, directo a la comunidad.</p>
        </div>
        <button onclick="AuthManager.abrirModalMercado()" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
          <span style="font-size: 1.2rem;">🤝</span>
          <span>¡Publicar Anuncio!</span>
        </button>
      </div>
    </div>

    <div class="tabs-bar" id="merc-tabs">
      <button class="tab-btn active" data-tab="vender">🛒 Vender <span class="nav-badge">${vender.length}</span></button>
      <button class="tab-btn" data-tab="intercambiar">🔄 Intercambiar <span class="nav-badge">${intercambiar.length}</span></button>
      <button class="tab-btn" data-tab="regalar">🎁 Regalar <span class="nav-badge">${regalar.length}</span></button>
      <button class="tab-btn" data-tab="buscar">🔍 Buscar <span class="nav-badge">${buscar.length}</span></button>
      <button class="tab-btn" data-tab="ensenar">🎓 Enseñar <span class="nav-badge">${ensenar.length}</span></button>
      <button class="tab-btn" data-tab="servicios">🛠️ Servicios <span class="nav-badge">${servicios.length}</span></button>
    </div>

    <div id="merc-panels">
      <div class="tab-panel active" data-panel="vender">
        ${renderMarketGrid(vender, 'Venta', '🛒 Artículos en Venta')}
      </div>
      <div class="tab-panel" data-panel="intercambiar">
        ${renderMarketGrid(intercambiar, 'Intercambio', '🔄 Trueques Jugones')}
      </div>
      <div class="tab-panel" data-panel="regalar">
        ${renderMarketGrid(regalar, 'Regalo', '🎁 Regalos de Corazón')}
      </div>
      <div class="tab-panel" data-panel="buscar">
        ${renderMarketGrid(buscar, 'Busca', '🔍 Pedidos de la Comunidad')}
      </div>
      <div class="tab-panel" data-panel="ensenar">
        ${renderMarketGrid(ensenar, 'Clase', '🎓 Clases y Mentorías')}
      </div>
      <div class="tab-panel" data-panel="servicios">
        ${renderMarketGrid(servicios, 'Servicio', '🛠️ Otros Servicios')}
      </div>
    </div>
  `;

  setupTabs(el, 'merc-tabs', 'merc-panels');
}

function renderMarketGrid(items, type, title) {
  if (!items || items.length === 0) {
    return renderComingSoon('🛒', title, `No hay anuncios activos en esta categoría por ahora.`);
  }
  return `
    <div class="market-flex-grid">
      ${items.map(p => renderProductCardFull(p)).join('')}
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN: NOVEDADES INSTAGRAM (Feed de 7 Días)
   ═══════════════════════════════════════════════════════ */

function renderInstagram(el, d) {
  const postsRaw = d?.instagram || [];
  const formUrl = d?.instagram_form_url || 'https://forms.gle/placeholder_novedades_ig';

  // Función para calcular expiración (7 días exactos)
  function calcularExpiracion(post) {
    const ahora = new Date();
    let fechaExp = post.exp ? new Date(post.exp) : null;
    if (!fechaExp && post.timestamp) {
      fechaExp = new Date(new Date(post.timestamp).getTime() + 7 * 24 * 60 * 60 * 1000);
    }
    if (!fechaExp) return { expirado: false, label: '⏳ Activo', nivel: 'ok' };

    const diffMs = fechaExp - ahora;
    if (diffMs <= 0) return { expirado: true, label: 'Expirado', nivel: 'exp' };

    const diffDias = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    const diffHoras = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));

    if (diffDias > 1) {
      return { expirado: false, label: `⏳ Quedan ${diffDias} días`, nivel: 'ok' };
    } else if (diffDias === 1) {
      return { expirado: false, label: `⏳ Queda 1 día`, nivel: 'alerta' };
    } else {
      return { expirado: false, label: `⏳ Expira en ${diffHoras}h`, nivel: 'urgente' };
    }
  }

  // Filtrar publicaciones vigentes de los últimos 7 días
  const postsVigentes = postsRaw
    .map(p => ({ ...p, _expInfo: calcularExpiracion(p) }))
    .filter(p => !p._expInfo.expirado);

  const partidas = postsVigentes.filter(p => p.categoria === 'partidas');
  const reels = postsVigentes.filter(p => p.categoria === 'reels');
  const pintura = postsVigentes.filter(p => p.categoria === 'pintura');
  const resenas = postsVigentes.filter(p => p.categoria === 'resenas');

  // Comprobar autenticación para el botón de CTA
  const isAuth = window.AuthManager && typeof window.AuthManager.isAuthenticated === 'function' && window.AuthManager.isAuthenticated();
  const ctaButtonHtml = isAuth
    ? `<button onclick="AuthManager.abrirModalProyecto('participantes')" class="btn btn-primary cta-btn" style="border:none; cursor:pointer; background: linear-gradient(135deg, #db2777, #7c3aed, #f59e0b);">
         <span style="font-size: 1.2rem;">📸</span>
         <span>¡Promocionar en IG!</span>
       </button>`
    : `<button onclick="AuthManager.showModal('login')" class="btn btn-primary cta-btn" style="background: linear-gradient(135deg, #4f46e5, #7c3aed);">
         <span style="font-size: 1.2rem;">🔒</span>
         <span>Inicia sesión para compartir</span>
       </button>`;

  el.innerHTML = `
    <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
      <div style="flex: 1 1 45%; min-width: 320px;">
        ${renderSectionHero('📸 Novedades IG de la Comunidad', 'Publicaciones, fotos y reels compartidos por miembros · Vigencia de 7 días')}
      </div>
      <div class="radar-cta-card card" style="border-color: rgba(219, 39, 119, 0.35);">
        <div class="cta-icon" style="background: linear-gradient(135deg, rgba(219,39,119,0.2), rgba(124,58,237,0.2)); border: 1px solid rgba(219,39,119,0.4);">📸</div>
        <div class="cta-text-wrap">
          <div class="cta-title">¿Quieres promocionar tu Instagram aquí?</div>
          <p class="cta-desc">Comparte tus fotos de juegos, reels o proyectos con Amigos Jugones. Caducidad automática cada 7 días para mantener el feed fresco.</p>
        </div>
        ${ctaButtonHtml}
      </div>
    </div>

    <div class="tabs-bar" id="ig-tabs">
      <button class="tab-btn active" data-tab="todas">✨ Todas <span class="nav-badge">${postsVigentes.length}</span></button>
      <button class="tab-btn" data-tab="partidas">🎲 Partidas & Fotos <span class="nav-badge">${partidas.length}</span></button>
      <button class="tab-btn" data-tab="reels">🎬 Reels & Videos <span class="nav-badge">${reels.length}</span></button>
      <button class="tab-btn" data-tab="pintura">🎨 Pintura & Minis <span class="nav-badge">${pintura.length}</span></button>
      <button class="tab-btn" data-tab="resenas">📖 Reseñas <span class="nav-badge">${resenas.length}</span></button>
    </div>

    <div id="ig-panels">
      <div class="tab-panel active" data-panel="todas">
        ${renderInstagramGrid(postsVigentes, 'Todas las Novedades')}
      </div>
      <div class="tab-panel" data-panel="partidas">
        ${renderInstagramGrid(partidas, 'Partidas & Fotos de Mesas')}
      </div>
      <div class="tab-panel" data-panel="reels">
        ${renderInstagramGrid(reels, 'Reels & Videos Lúdicos')}
      </div>
      <div class="tab-panel" data-panel="pintura">
        ${renderInstagramGrid(pintura, 'Miniaturas & Pintura')}
      </div>
      <div class="tab-panel" data-panel="resenas">
        ${renderInstagramGrid(resenas, 'Reseñas & Unboxings')}
      </div>
    </div>
  `;

  setupTabs(el, 'ig-tabs', 'ig-panels');
}

function renderInstagramGrid(items, title) {
  if (!items || items.length === 0) {
    return renderComingSoon('📸', title, 'No hay publicaciones activas en esta categoría en los últimos 7 días.');
  }

  return `
    <div class="ig-feed-grid">
      ${items.map(p => renderInstagramCard(p)).join('')}
    </div>
  `;
}

function renderInstagramCard(p) {
  const _esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
  const badgeMap = {
    'partidas': { icon: '🎲', label: 'Partida' },
    'reels': { icon: '🎬', label: 'Reel' },
    'pintura': { icon: '🎨', label: 'Pintura' },
    'resenas': { icon: '📖', label: 'Reseña' }
  };
  const cat = badgeMap[p.categoria] || { icon: '📸', label: 'Post' };
  const expNivel = p._expInfo?.nivel || 'ok';
  const expLabel = p._expInfo?.label || '⏳ 7 días';
  const _igRaw = p.ig_user ? p.ig_user.replace('@', '') : '';
  const igHandle = _esc(`@${_igRaw || 'amigosjugones'}`);
  const _igLinkRaw = p.link || `https://www.instagram.com/${_igRaw}`;
  const igLink = /^https:\/\/(www\.)?instagram\.com\//.test(_igLinkRaw) ? _igLinkRaw : '#';
  const safeNick = _esc(p.nick || 'Jugón');
  const safeTitulo = _esc(p.titulo || '');
  const safeDesc = _esc(p.descripcion || '');
  const safeFoto = p.foto && /^https?:\/\//.test(p.foto) ? p.foto : 'imagenes/LOGO%20AMIGOS%20JUGONES.png';

  return `
    <article class="ig-card card">
      <div class="ig-card-header">
        <div class="ig-user-info">
          <div class="ig-avatar-badge">${(p.nick || 'J').slice(0, 2).toUpperCase()}</div>
          <div class="ig-user-meta">
            <span class="ig-user-nick">${safeNick}</span>
            <a href="${igLink}" target="_blank" class="ig-user-handle" title="Visitar perfil en Instagram">${igHandle}</a>
          </div>
        </div>
        <span class="ig-exp-badge ${expNivel}">${expLabel}</span>
      </div>

      <div class="ig-card-media">
        <img src="${safeFoto}" alt="${safeTitulo}" class="ig-card-img" loading="lazy" onerror="this.src='imagenes/LOGO%20AMIGOS%20JUGONES.png'">
        <span class="ig-cat-badge">${cat.icon} ${cat.label}</span>
      </div>

      <div class="ig-card-content">
        <h3 class="ig-card-title">${safeTitulo}</h3>
        <p class="ig-card-desc">${safeDesc}</p>
      </div>

      <div class="ig-card-footer">
        <a href="${igLink}" target="_blank" class="ig-card-btn" rel="noopener noreferrer">
          <svg style="width:16px;height:16px;fill:currentColor;" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
          <span>Ver en Instagram</span>
        </a>
      </div>
    </article>
  `;
}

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

/* ═══════════════════════════════════════════════════════
   SECCIÓN 9: DOCUMENTOS
   ═══════════════════════════════════════════════════════ */

function renderDocumentos(el, d) {
  const docObj = d?.documentos || {};
  let docs = docObj.texto || d?.documentos_texto || [];
  if (docs.length === 0) docs = getDefaultDocs();

  const imagenes = docObj.imagenes || d?.documentos_imagenes || [];
  const audios = docObj.audios || d?.documentos_audios || [];
  const manuales = docObj.manuales || d?.documentos_manuales || [];

  el.innerHTML = `
    ${renderSectionHero('📄 Recursos & Documentos', 'Manuales, audios y materiales gráficos oficiales de la comunidad')}

    <div class="tabs-bar" id="doc-tabs">
      <button class="tab-btn active" data-tab="texto">📄 Documentos</button>
      <button class="tab-btn" data-tab="imagenes">🖼️ Imágenes</button>
      <button class="tab-btn" data-tab="audios">🎙️ Audios</button>
      <button class="tab-btn" data-tab="manuales">🎲 Manuales JDM</button>
    </div>

    <div id="doc-panels">
      <div class="tab-panel active" data-panel="texto">
        ${renderDocGrid(docs, 'documento', '📄 Reglamentos del Grupo')}
      </div>
      <div class="tab-panel" data-panel="imagenes">
        ${renderDocGrid(imagenes, 'imagen', '🖼️ Galería de Materiales')}
      </div>
      <div class="tab-panel" data-panel="audios">
        ${renderDocGrid(audios, 'audio', '🎙️ Podcasts y Audio-Cápsulas')}
      </div>
      <div class="tab-panel" data-panel="manuales">
        ${renderDocGrid(manuales, 'manual', '🎲 Reglamentos de Juegos de Mesa')}
      </div>
    </div>
  `;

  setupTabs(el, 'doc-tabs', 'doc-panels');
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN 9B: FORMULARIOS
   ═══════════════════════════════════════════════════════ */

function renderFormularios(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const forms = d?.remaining?.contenido?.Inscripciones?.items || buildFormsList(d?.formularios) || getDefaultForms();

  if (!isAuth) {
    el.innerHTML = `
      ${renderSectionHero('📝 Formularios del Ecosistema', 'Los formularios oficiales de Amigos Jugones · Tu participación alimenta la web', 'EXCLUSIVO MIEMBROS')}
      
      <div class="card glow" style="margin: 30px auto; max-width: 620px; text-align: center; padding: 40px 24px; border: 1px solid rgba(168, 85, 247, 0.45); background: linear-gradient(145deg, #121028 0%, #0d0d1e 100%); border-radius: var(--radius-lg); box-shadow: 0 10px 40px rgba(0,0,0,0.6);">
        <div style="font-size: 3.5rem; margin-bottom: 12px; filter: drop-shadow(0 0 16px rgba(236, 72, 153, 0.45));">🔒</div>
        <h2 style="color: var(--text); font-size: 1.4rem; font-weight: 800; margin-bottom: 8px;">Área Exclusiva para Miembros</h2>
        <p style="color: var(--text-dim); font-size: 0.9rem; max-width: 480px; margin: 0 auto 16px auto; line-height: 1.6;">
          Los formularios del ecosistema (Mercado, Radar Jugón, Creadores, Tiendas, Cumpleaños, etc.) son exclusivos para los integrantes del grupo de WhatsApp.
        </p>

        <!-- Aclaración: Autenticación por Única Vez -->
        <div style="background: rgba(124, 58, 237, 0.12); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: var(--radius-sm); padding: 12px 14px; margin: 0 auto 22px auto; max-width: 480px; font-size: 0.78rem; color: var(--text-dim); line-height: 1.45; text-align: left;">
          <strong style="color: var(--accent-light); display: flex; align-items: center; gap: 4px; margin-bottom: 3px;">
            <span>🛡️</span> Autenticación por Única Vez
          </strong>
          Al identificarte, el navegador guarda tu credencial segura de miembro. No tendrás que volver a ingresar tus datos ni depender de las rotaciones de clave semanal para acceder a los formularios.
        </div>

        <button onclick="AuthManager.showModal({ reason: 'Identifícate con tus credenciales de miembro para acceder a los formularios oficiales.' })" class="arcade-start-btn" style="padding: 13px 26px; font-size: 0.95rem; font-weight: 800; background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; border: none; border-radius: var(--radius-sm); cursor: pointer; letter-spacing: 0.5px; text-transform: uppercase;">
          Desbloquear Formularios 🚀
        </button>
        <div style="margin-top: 18px; font-size: 0.75rem; color: var(--text-faint);">
          Para pruebas de desarrollo, puedes usar la clave <code>AJ2026</code> o el botón de <em>Acceso Rápido (Dev Mode)</em> en el modal.
        </div>
      </div>
    `;
    return;
  }

  el.innerHTML = `
    ${renderSectionHero('📝 Formularios del Ecosistema', 'Los formularios oficiales de Amigos Jugones · Tu participación alimenta la web')}
    <div class="formularios-auth-banner" style="display:flex; justify-content:space-between; align-items:center; background:rgba(16, 185, 129, 0.1); border:1px solid rgba(16, 185, 129, 0.3); border-radius:var(--radius-sm); padding:10px 16px; margin-bottom:20px;">
      <div style="font-size:0.85rem; color:var(--text); font-weight:600;">
        🔓 Sesión activa como <strong>${escapeHtml(window.AuthManager.getNick())}</strong>. Formularios desbloqueados.
      </div>
      <span class="badge formularios-verified-badge" style="background:rgba(16, 185, 129, 0.2); color:var(--green); border:1px solid var(--green); font-size:0.7rem; flex-shrink:0; text-align:center; justify-content:center;">Miembro Verificado</span>
    </div>
    <div class="grid-2">
      ${forms.map(f => `
        <div class="form-card" role="button" tabindex="0" style="cursor:pointer;"
          onclick="${f.onclick || 'void(0)'}"
          onkeydown="if(event.key==='Enter'||event.key===' '){${f.onclick || 'void(0)'}}"
        >
          <div class="form-icon">${f.icono || '📝'}</div>
          <div class="form-info">
            <div class="form-name">${escapeHtml(f.nombre)}</div>
            <div class="form-sub">${escapeHtml(f.descripcion || '')}</div>
            ${f.alimenta ? `<div class="form-feeds">→ Alimenta: ${escapeHtml(f.alimenta)}</div>` : ''}
          </div>
          <span class="doc-arrow text-green">→</span>
        </div>
      `).join('')}
    </div>
  `;
}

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


/* ═══════════════════════════════════════════════════════
   HELPERS DE RENDER
   ═══════════════════════════════════════════════════════ */


function renderSectionHero(title, desc, badge) {
  return `
    <div class="section-hero">
      ${badge ? `<div class="home-hero-badge"><span class="live-dot"></span>${badge}</div>` : ''}
      <h1>${title}</h1>
      ${desc ? `<p>${desc}</p>` : ''}
    </div>
  `;
}

function renderStatCard(icon, value, label) {
  return `
    <div class="stat-card">
      <div class="stat-icon">${icon}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
    </div>
  `;
}

function renderEventCard(evento) {
  const fecha = new Date(evento.fecha);
  const dia = fecha.getDate ? fecha.getDate() : '?';
  const mes = fecha.toLocaleString ? fecha.toLocaleString('es-CL', { month: 'short' }) : '';
  return `
    <div class="event-card">
      <div class="event-date">
        <div class="event-day">${dia}</div>
        <div class="event-month">${mes}</div>
      </div>
      <div class="event-info">
        <div class="event-title">${escapeHtml(evento.titulo || 'Próximo Evento')}</div>
        <div class="event-desc">${escapeHtml(evento.descripcion || '')}</div>
      </div>
    </div>
  `;
}

function renderPlaceholderCard(icon, title, desc) {
  return `
    <div class="card" style="display:flex; align-items:center; gap:16px; opacity:0.6;">
      <div style="font-size:2rem;">${icon}</div>
      <div>
        <div class="font-bold">${title}</div>
        <div class="text-sm text-dim">${desc}</div>
      </div>
    </div>
  `;
}

function renderStatCardH(icon, value, label, type = 'primary') {
  return `
    <div class="stat-card" style="display: flex; flex-direction: row; align-items: center; gap: 12px; padding: 10px 14px; flex: 1; border-color: rgba(255,255,255,0.05);">
      <div class="stat-icon ${type}">${icon}</div>
      <div style="flex: 1; min-width: 0; z-index: 1;">
        <div class="stat-label" style="margin-bottom: 2px;">${label}</div>
        <div class="stat-val" style="font-size: 1.1rem; margin-top: 0;">${value}</div>
      </div>
      <div class="stat-bg-icon">👑</div>
    </div>
  `;
}

function renderRankingPanel(players, title) {
  if (!players || players.length === 0) {
    return renderComingSoon('🏆', title, 'Aún no hay datos para este ranking.');
  }

  const sorted = [...players].sort((a, b) => (b.puntos || 0) - (a.puntos || 0));
  const maxPts = sorted[0]?.puntos || 1;
  const top3 = sorted.slice(0, 3);
  const rest = sorted.slice(3);

  return `
    <div class="podium mb-16" >
      ${top3[1] ? `<div class="podium-slot p2"><div class="podium-avatar">🥈</div><div class="podium-name">${escapeHtml(top3[1].nombre)}</div><div class="podium-pts">${top3[1].puntos} pts</div><div class="podium-block">2</div></div>` : ''}
      ${top3[0] ? `<div class="podium-slot p1"><div class="podium-avatar">🥇</div><div class="podium-name">${escapeHtml(top3[0].nombre)}</div><div class="podium-pts">${top3[0].puntos} pts</div><div class="podium-block">1</div></div>` : ''}
      ${top3[2] ? `<div class="podium-slot p3"><div class="podium-avatar">🥉</div><div class="podium-name">${escapeHtml(top3[2].nombre)}</div><div class="podium-pts">${top3[2].puntos} pts</div><div class="podium-block">3</div></div>` : ''}
    </div>
    ${rest.length > 0 ? `
    <div class="card">
      <table class="rank-table">
        <thead><tr><th>#</th><th>Jugador</th><th>Puntos</th><th class="hide-mobile">Progreso</th></tr></thead>
        <tbody>
          ${rest.map((p, i) => `
            <tr>
              <td><div class="rank-pos">${i + 4}</div></td>
              <td><div class="rank-name">${escapeHtml(p.nombre)}</div></td>
              <td><div class="rank-pts">${p.puntos}</div></td>
              <td class="rank-bar-wrap"><div class="rank-bar" style="width:${Math.round((p.puntos / maxPts) * 100)}%"></div></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : ''
    }
  `;
}

function renderComingSoon(icon, title, desc) {
  return `
    <div class="card" style = "text-align:center; padding:60px 20px;" >
      <div style="font-size:3rem; margin-bottom:16px; opacity:0.5;">${icon}</div>
      <div class="font-bold mb-8">${title}</div>
      <p class="text-dim text-sm">${desc}</p>
    </div>
    `;
}

function renderMemberGrid(members, title, defaultIcon, linkField) {
  if (!members || members.length === 0) {
    return `<div class="empty-state" ><div class="empty-icon">${defaultIcon}</div><p>Aún no hay ${title.toLowerCase()} registrados.</p></div> `;
  }
  return `
    <div class="grid-2" >
      ${members.map(m => {
    const link = _safeHref(m[linkField] || m.url || m.instagram || m.web);
    const name = m.nombre || m.name || '—';
    const sub = m.descripcion || m.sub || '';
    return `
          <a href="${link}" target="${link !== '#' ? '_blank' : '_self'}" class="member-card">
            <div class="member-avatar">${defaultIcon}</div>
            <div class="member-info">
              <div class="member-name">${escapeHtml(name)}</div>
              <div class="member-sub">${escapeHtml(sub)}</div>
            </div>
            <div class="member-action">${link !== '#' ? '↗' : ''}</div>
          </a>
        `;
  }).join('')
    }
    </div>
    `;
}

function renderMemberCardSmall(m) {
  const link = _safeHref(m.instagram || m.url || m.web);
  return `
    <a href = "${link}" target = "_blank" class="member-card" >
      <div class="member-avatar">${m.tipo === 'tienda' ? '🛍️' : m.tipo === 'divulgador' ? '📢' : '⭐'}</div>
      <div class="member-info">
        <div class="member-name">${escapeHtml(m.nombre || '—')}</div>
        <div class="member-sub">${escapeHtml(m.tipo || 'Miembro')}</div>
      </div>
      <span class="member-action">↗</span>
    </a >
    `;
}

function renderProductCardSmall(p) {
  return `
    <div class="product-card" >
      <div class="product-img">${p.foto ? `<img src="${p.foto}" alt="${escapeHtml(p.nombre)}" style="height:180px;width:100%;object-fit:cover;">` : '🎲'}</div>
      <div class="product-body">
        <div class="product-name">${escapeHtml(p.nombre || 'Sin título')}</div>
        ${p.precio ? `<div class="product-price">${escapeHtml(p.precio)}</div>` : ''}
        <div class="product-meta">${escapeHtml(p.categoria || 'Juego de Mesa')}</div>
      </div>
    </div>
    `;
}

function renderProductCardFull(p) {
  const badgeColor = {
    'Vender': 'badge-green',
    'Intercambiar': 'badge-cyan',
    'Regalar': 'badge-purple',
    'Buscar': 'badge-gold',
    'Enseñar': 'badge-primary',
    'Servicios': 'badge-accent'
  };

  const currentNick = (window.AuthManager && window.AuthManager.getNick()) || '';
  const esMio = Boolean(currentNick && p.nick && (currentNick.toLowerCase() === p.nick.toLowerCase() || currentNick.toLowerCase() === 'black' || currentNick.toLowerCase() === 'admin'));
  const pubId = p.id || 0;
  const fechaExp = p.fechaExpiracion || p.exp;

  return `
    <div class="product-card">
      <div class="product-img">
        ${p.foto ? `<img src="${escapeHtml(p.foto)}" alt="${escapeHtml(p.titulo)}" onerror="this.src='imagenes/LOGO%20AMIGOS%20JUGONES.png'">` : '🎲'}
      </div>
      <div class="product-body">
        <div class="flex items-center gap-8 mb-8" style="flex-wrap: wrap;">
          <span class="badge ${badgeColor[p.categoria] || 'badge-purple'}">${escapeHtml(p.categoria || 'Mercado')}</span>
          ${p.estado ? `<span class="badge badge-outline text-xs">${escapeHtml(p.estado)}</span>` : ''}
          ${(p.disponibles && p.disponibles.toString().trim() !== "0") ? `<span class="badge badge-gold text-xs" style="margin-left:auto;">📦 Disp: ${escapeHtml(p.disponibles)}</span>` : ''}
        </div>
        <div class="flex items-baseline justify-between gap-12 mb-4" style="padding: 0 4px;">
          <div class="product-name">${escapeHtml(p.titulo || p.nombre || 'Sin título')}</div>
          ${p.precio ? `<div class="product-price">${escapeHtml(p.precio)}</div>` : ''}
        </div>
        
        ${p.descripcion ? `<div class="product-meta">${escapeHtml(p.descripcion)}</div>` : ''}
        
        <div class="product-footer" style="margin-top: auto;">
          <div class="text-xs text-dim mb-4 text-center">Publicado por: <span class="text-gold">${escapeHtml(p.nick || 'Miembro')}</span></div>
          
          <div style="border-top: 1px solid rgba(255,255,255,0.05); padding-top: 8px; margin-bottom: 8px;">
            ${p.contacto ? `
              <a href="https://instagram.com/${escapeHtml(p.contacto.replace('@', ''))}" target="_blank" class="btn btn-ghost" style="width: 100%; justify-content: center; font-size: 0.8rem; gap: 8px;">
                <span>📸</span> ${escapeHtml(p.contacto)}
              </a>
            ` : '<div class="text-xs text-dim italic text-center">Sin datos de contacto</div>'}
          </div>
          
          <div class="product-expiry">
            ${fechaExp ? `Vigente hasta: ${new Date(fechaExp).toLocaleDateString('es-CL')}` : ''}
          </div>

          ${esMio && pubId ? `
            <div style="display:flex; gap:6px; margin-top:8px;">
              <button onclick="mercadoMarcarVendido(${pubId})" style="flex:1; background:rgba(74,222,128,0.15); border:1px solid rgba(74,222,128,0.4); color:#4ade80; font-weight:800; border-radius:6px; padding:6px 8px; font-size:0.75rem; cursor:pointer;" title="Marcar como concretado/vendido">
                ✅ Vendido
              </button>
              <button onclick="mercadoEliminar(${pubId})" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:#f87171; font-weight:700; border-radius:6px; padding:6px 10px; font-size:0.75rem; cursor:pointer;" title="Eliminar anuncio">
                🗑️
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

window.mercadoMarcarVendido = async function (id) {
  if (!id) return;
  if (!confirm('¿Deseas marcar este artículo como VENDIDO? Se retirará de la vitrina pública.')) return;
  const nick = (window.AuthManager && window.AuthManager.getNick()) || '';
  try {
    const res = await fetch('/api/mercado/vender', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, nick })
    });
    const data = await res.json();
    if (data && data.ok) {
      if (App && App.data) App.data.mercado = null;
      ensureDataSection('mercado', 'mercado.json').then(() => renderSection('mercado'));
    } else {
      alert(data.error || 'No se pudo actualizar.');
    }
  } catch (e) {
    alert('Error al comunicarse con el servidor.');
  }
};

window.mercadoEliminar = async function (id) {
  if (!id) return;
  if (!confirm('¿Estás seguro de que deseas eliminar este anuncio permanentemente?')) return;
  const nick = (window.AuthManager && window.AuthManager.getNick()) || '';
  try {
    const res = await fetch('/api/mercado/eliminar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, nick })
    });
    const data = await res.json();
    if (data && data.ok) {
      if (App && App.data) App.data.mercado = null;
      ensureDataSection('mercado', 'mercado.json').then(() => renderSection('mercado'));
    } else {
      alert(data.error || 'No se pudo eliminar.');
    }
  } catch (e) {
    alert('Error al comunicarse con el servidor.');
  }
};

function renderCatalogGrid(items, type, title) {
  if (!items || items.length === 0) {
    return renderComingSoon('🗂️', title, 'El catálogo se carga desde Google Sheets vía Apps Script.');
  }
  return `
    <div class="grid-3" >
      ${items.map(item => `
        <div class="book-card">
          <div class="book-cover">
            ${item.imagen ? `<img src="${item.imagen}" alt="${escapeHtml(item.titulo || item.nombre)}" style="height:200px;width:100%;object-fit:cover;">` : '🎲'}
          </div>
          <div class="book-body">
            <div class="book-title">${escapeHtml(item.titulo || item.nombre || '—')}</div>
            ${item.genero ? `<div class="book-author">${escapeHtml(item.genero)}</div>` : ''}
            ${item.votos ? `<div class="book-stars">${'⭐'.repeat(Math.min(parseInt(item.votos) || 0, 5))}</div>` : ''}
            ${item.propuesto ? `<div class="book-reader">Propuesto por ${escapeHtml(item.propuesto)}</div>` : ''}
          </div>
        </div>
      `).join('')
    }
    </div>
    `;
}

function renderDocGrid(items, type, title) {
  if (!items || items.length === 0) {
    const icons = { documento: '📄', imagen: '🖼️', audio: '🎙️', manual: '🎲' };
    return renderComingSoon(icons[type] || '📂', title, `No hay recursos disponibles en esta categoría.`);
  }

  return `
    <div class="grid-2">
      ${items.map(doc => `
        <a href="${doc.url || '#'}" target="_blank" class="doc-card">
          <div class="doc-icon">${doc.icono || (type === 'audio' ? '🎙️' : type === 'imagen' ? '🖼️' : '📄')}</div>
          <div class="doc-info">
            <div class="doc-name">${escapeHtml(doc.nombre)}</div>
            <div class="doc-sub">${escapeHtml(doc.descripcion || 'Reglamento oficial del grupo')}</div>
          </div>
          <span class="doc-arrow">→</span>
        </a>
      `).join('')}
    </div>
  `;
}

function rankingToRows(ranking) {
  if (!ranking || ranking.length === 0) return '<div class="empty-state"><p>Sin resultados aún.</p></div>';
  return `
    < table class="rank-table" >
      <thead><tr><th>#</th><th>Nick</th><th>Habitaciones</th><th>Tiempo</th><th>Puntos</th></tr></thead>
      <tbody>
        ${ranking.map((p, i) => `
          <tr>
            <td class="rank-pos ${i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : ''}">${['🥇', '🥈', '🥉'][i] || i + 1}</td>
            <td class="rank-name">${escapeHtml(p.nick || p.nombre || '—')}</td>
            <td>${p.habitaciones || 0}</td>
            <td class="font-mono text-sm">${p.tiempo || '—'}</td>
            <td class="rank-pts">${p.puntos || 0}</td>
          </tr>
        `).join('')}
      </tbody>
    </table >
    `;
}

/* ── Default Data (cuando datos.json no tiene ciertas claves) ── */
function getDefaultDocs() {
  return [
    { nombre: 'Triviaverso', icono: '🧠', descripcion: 'Reglamento del Triviaverso', url: '#' },
    { nombre: 'Geekstories', icono: '🎭', descripcion: 'Guía de Geekstories', url: '#' },
    { nombre: 'El Desafío de la Semana', icono: '⚔️', descripcion: 'Reglamento del Desafío semanal', url: '#' },
    { nombre: 'Adivina la Canción', icono: '🎵', descripcion: 'Reglas del juego musical', url: '#' },
    { nombre: 'Miembro VIP de la Semana', icono: '⭐', descripcion: 'Cómo se elige al VIP semanal', url: '#' },
    { nombre: 'El Templo de la Verdad', icono: '🏛️', descripcion: 'Reglamento del Templo', url: '#' },
    { nombre: 'PixelBG', icono: '🎮', descripcion: 'Guía de PixelBG', url: '#' },
    { nombre: 'Rescata un Juego', icono: '🛡️', descripcion: 'Reglas de Rescata un Juego', url: '#' },
    { nombre: 'Geekversus', icono: '⚡', descripcion: 'Reglamento del Versus', url: '#' },
    { nombre: 'Crónicas Jugonas', icono: '📜', descripcion: 'Las crónicas de la comunidad', url: '#' },
  ];
}

function getDefaultForms() {
  return [
    {
      nombre: 'Eventos y Concursos de la Comunidad',
      icono: '👑',
      descripcion: 'Promueve tu torneo, tarde de juegos o concurso',
      alimenta: 'Cartelera y Calendario',
      onclick: "AuthManager.abrirModalEvento('Evento')"
    },
    {
      nombre: 'Disponibilidad para jugar',
      icono: '⏰',
      descripcion: 'Indica tus días, horarios y juegos preferidos',
      alimenta: 'Radar Jugón',
      onclick: "AuthManager.abrirModalRadar()"
    },
    {
      nombre: 'Mercado Amigos Jugones',
      icono: '🛒',
      descripcion: 'Publica tu juego a la venta, trueque o servicio',
      alimenta: 'El Mercado Jugón',
      onclick: "AuthManager.abrirModalMercado()"
    },
    {
      nombre: 'Tu fecha de cumpleaños',
      icono: '🎂',
      descripcion: 'Para ser saludado y celebrado en el grupo',
      alimenta: 'Recordatorios del grupo',
      onclick: "AuthManager.abrirModalCumpleanos()"
    },
    {
      nombre: 'Miembros Destacados de la Comunidad',
      icono: '⭐',
      descripcion: 'Registra tu perfil, creador, tienda, organización o divulgación',
      alimenta: 'Sección Miembros Destacados',
      onclick: "AuthManager.abrirModalProyecto()"
    },
    {
      nombre: 'Misiones Diarias (Envío de Pruebas)',
      icono: '🃏',
      descripcion: 'Envía tus capturas o pruebas de retos diarios y secretos',
      alimenta: 'Puntos y Desafíos Diarios',
      onclick: "AuthManager.abrirModalMisiones()"
    },
  ];
}

function buildFormsList(formsObj) {
  if (!formsObj) return getDefaultForms();
  const defaults = getDefaultForms();
  return defaults.map(f => ({
    ...f,
    url: formsObj[f.nombre.toLowerCase().replace(/\s/g, '_')] || formsObj[f.nombre] || ''
  }));
}

function parseActivityRanking(actividad) {
  if (!actividad || !Array.isArray(actividad)) return [];
  // asume array de objetos con nombre/nombre_participante + puntos/victorias
  return actividad.map(item => ({
    nombre: item.nombre || item.nombre_participante || item.jugador || '—',
    puntos: item.puntos || item.victorias || item.ganadas || 0,
  }));
}

function getRandomMembers(d, limit = 3) {
  const contenido = d?.remaining?.contenido || {};
  const participantes = d?.participantes || contenido['Participantes']?.items || [];
  const divulgadores = d?.divulgadores || contenido['Divulgadores']?.items || [];
  const tiendas = d?.tiendas || contenido['Tiendas']?.items || [];

  const all = [
    ...participantes.map(m => ({ ...m, tipo: 'participante' })),
    ...divulgadores.map(m => ({ ...m, tipo: 'divulgador' })),
    ...tiendas.map(m => ({ ...m, tipo: 'tienda' })),
  ];
  return all.sort(() => Math.random() - 0.5).slice(0, limit);
}

/* ═══════════════════════════════════════════════════════
   SIDEBAR & MOBILE
   ═══════════════════════════════════════════════════════ */

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

/* ═══════════════════════════════════════════════════════
   TABS GENÉRICO
   ═══════════════════════════════════════════════════════ */

function setupTabs(container, tabsId, panelsId) {
  const tabsBar = container.querySelector ? container.querySelector(`#${tabsId}`) : document.getElementById(tabsId);
  const panelsWrap = container.querySelector ? container.querySelector(`#${panelsId}`) : document.getElementById(panelsId);
  if (!tabsBar || !panelsWrap) return;

  tabsBar.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabsBar.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      panelsWrap.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      panelsWrap.querySelector(`[data-panel="${target}"]`)?.classList.add('active');
    });
  });
}

/* ═══════════════════════════════════════════════════════
   COUNTDOWN
   ═══════════════════════════════════════════════════════ */

function startCountdown(target) {
  clearInterval(App._countdown);
  App._countdown = setInterval(() => {
    const diff = target - Date.now();
    if (diff <= 0) { clearInterval(App._countdown); return; }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v).padStart(2, '0'); };
    set('cd-d', d); set('cd-h', h); set('cd-m', m); set('cd-s', s);
  }, 1000);
}

/* ═══════════════════════════════════════════════════════
   UTILS
   ═══════════════════════════════════════════════════════ */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function isExpired(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

function getDiaEmoji(dia) {
  const map = { Lunes: '🌙', Martes: '🔥', Miércoles: '💧', Jueves: '⚡', Viernes: '🎉', Sábado: '🎲', Domingo: '☀️' };
  return map[dia] || '📅';
}


/* ═══════════════════════════════════════════════════════
   SECCIÓN: RANKINGS DE LA COMUNIDAD
   ═══════════════════════════════════════════════════════ */

function renderRankingComunidad(el, d) {
  const msgRanking = (App.data && Array.isArray(App.data.ranking_mensajes_sin_leer))
    ? App.data.ranking_mensajes_sin_leer
    : [];

  if (window.innerWidth > 768) {
    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.height = '100vh';
    el.style.maxHeight = '100vh';
    el.style.overflow = 'hidden';
    el.style.padding = '16px';
    el.style.boxSizing = 'border-box';
  }

  // Definición de Tiers de acumulación de mensajes
  const TIERS = [
    {
      id: 'todos',
      name: 'Todos',
      fullName: 'Ranking Histórico General',
      icon: '🌐',
      color: '#4ade80',
      activeBg: 'rgba(34, 197, 94, 0.16)',
      activeBorder: 'rgba(74, 222, 128, 0.45)',
      badgeText: '32 JUGADORES',
      desc: 'Tabla y podio general con todos los miembros registrados en la historia de Amigos Jugones.',
      gradient1: 'linear-gradient(180deg,#16a34a,#15803d)',
      gradient2: 'linear-gradient(180deg,#15803d,#166534)',
      gradient3: 'linear-gradient(180deg,#166534,#14532d)',
      barGradient: 'linear-gradient(90deg,#15803d,#4ade80)',
      filter: () => true
    },
    {
      id: 'legendario',
      name: 'Legendario (+4k)',
      fullName: 'Tier Legendario · Reyes del Silencio',
      icon: '👑',
      color: '#fbbf24',
      activeBg: 'rgba(251, 191, 36, 0.16)',
      activeBorder: 'rgba(251, 191, 36, 0.45)',
      badgeText: '+4.000 MENSAJES',
      desc: 'Los inalcanzables. Una acumulación casi mitológica que desafía las leyes de la mensajería instantánea.',
      gradient1: 'linear-gradient(180deg,#d97706,#b45309)',
      gradient2: 'linear-gradient(180deg,#b45309,#92400e)',
      gradient3: 'linear-gradient(180deg,#92400e,#78350f)',
      barGradient: 'linear-gradient(90deg,#b45309,#fbbf24)',
      filter: p => p.mensajes >= 4000
    },
    {
      id: 'epico',
      name: 'Épico (1k - 4k)',
      fullName: 'Tier Épico · Veteranos de 4 Cifras',
      icon: '⚡',
      color: '#38bdf8',
      activeBg: 'rgba(56, 189, 248, 0.16)',
      activeBorder: 'rgba(56, 189, 248, 0.45)',
      badgeText: '1.000 A 3.999 MENSAJES',
      desc: 'Días completos de silencio acumulado. Entran al grupo, ven la cifra de cuatro dígitos y eligen la paz mental 😄.',
      gradient1: 'linear-gradient(180deg,#0284c7,#0369a1)',
      gradient2: 'linear-gradient(180deg,#0369a1,#075985)',
      gradient3: 'linear-gradient(180deg,#075985,#0c4a6e)',
      barGradient: 'linear-gradient(90deg,#0369a1,#38bdf8)',
      filter: p => p.mensajes >= 1000 && p.mensajes < 4000
    },
    {
      id: 'heroico',
      name: 'Heroico (500 - 1k)',
      fullName: 'Tier Heroico · Escudo Anti-Spam',
      icon: '🛡️',
      color: '#c084fc',
      activeBg: 'rgba(192, 132, 252, 0.16)',
      activeBorder: 'rgba(192, 132, 252, 0.45)',
      badgeText: '500 A 999 MENSAJES',
      desc: 'Resistentes al bombardeo constante de notificaciones del chat. No son tantos como para asustarse, pero sí para ignorarlos un buen rato.',
      gradient1: 'linear-gradient(180deg,#7c3aed,#6d28d9)',
      gradient2: 'linear-gradient(180deg,#6d28d9,#5b21b6)',
      gradient3: 'linear-gradient(180deg,#5b21b6,#4c1d95)',
      barGradient: 'linear-gradient(90deg,#7c3aed,#c084fc)',
      filter: p => p.mensajes >= 500 && p.mensajes < 1000
    },
    {
      id: 'superviviente',
      name: 'Superviviente (<500)',
      fullName: 'Tier Superviviente · Al Borde del Día',
      icon: '🌱',
      color: '#4ade80',
      activeBg: 'rgba(74, 222, 128, 0.16)',
      activeBorder: 'rgba(74, 222, 128, 0.45)',
      badgeText: 'MENOS DE 500 MENSAJES',
      desc: 'El club de los que casi están al día, pero no del todo 😄. Con una buena tarde de lectura podrían ponerse al corriente.',
      gradient1: 'linear-gradient(180deg,#16a34a,#15803d)',
      gradient2: 'linear-gradient(180deg,#15803d,#166534)',
      gradient3: 'linear-gradient(180deg,#166534,#14532d)',
      barGradient: 'linear-gradient(90deg,#15803d,#4ade80)',
      filter: p => p.mensajes < 500
    }
  ];

  // Helper para generar el HTML de un panel de Tier
  function buildTierPanelHTML(t, allRanking) {
    const list = allRanking
      .map((p, originalIdx) => ({ ...p, globalRank: originalIdx + 1 }))
      .filter(t.filter);

    const tierMax = list[0]?.mensajes || 1;
    const top3 = list.slice(0, 3);
    const rest = list.slice(3);

    // Podio (si hay 3 o más jugadores en el tier)
    const podiumHTML = top3.length >= 3 ? `
      <div class="podium mb-16">
        ${top3[1] ? `
          <div class="podium-slot p2">
            <div class="podium-avatar" style="font-size:2rem;">${t.icon}</div>
            <div class="podium-name">${escapeHtml(top3[1].nombre)}</div>
            <div class="podium-pts" style="color:${t.color};">${top3[1].mensajes.toLocaleString()} 📨</div>
            <div style="font-size:0.7rem; color:var(--text-faint); margin-bottom:4px;">#${top3[1].globalRank} Global</div>
            <div class="podium-block" style="background:${t.gradient2};">2</div>
          </div>` : ''}
        ${top3[0] ? `
          <div class="podium-slot p1">
            <div class="podium-avatar" style="font-size:2.5rem;">${t.icon}</div>
            <div class="podium-name">${escapeHtml(top3[0].nombre)}</div>
            <div class="podium-pts" style="color:${t.color}; font-size:1.1rem; font-weight:900;">${top3[0].mensajes.toLocaleString()} 📨</div>
            <div style="font-size:0.7rem; color:var(--text-faint); margin-bottom:4px;">#${top3[0].globalRank} Global</div>
            <div class="podium-block" style="background:${t.gradient1};">1</div>
          </div>` : ''}
        ${top3[2] ? `
          <div class="podium-slot p3">
            <div class="podium-avatar" style="font-size:2rem;">${t.icon}</div>
            <div class="podium-name">${escapeHtml(top3[2].nombre)}</div>
            <div class="podium-pts" style="color:${t.color};">${top3[2].mensajes.toLocaleString()} 📨</div>
            <div style="font-size:0.7rem; color:var(--text-faint); margin-bottom:4px;">#${top3[2].globalRank} Global</div>
            <div class="podium-block" style="background:${t.gradient3};">3</div>
          </div>` : ''}
      </div>` : '';

    const tableItems = top3.length >= 3 ? rest : list;
    const startOffset = top3.length >= 3 ? 4 : 1;

    const tableHTML = tableItems.length > 0 ? `
      <div class="card" style="padding:0; overflow:hidden; margin-bottom:24px;">
        <table class="rank-table" style="width:100%;">
          <thead><tr>
            <th style="width:64px; text-align:center;"># Tier</th>
            <th>Jugador</th>
            <th style="width:110px; text-align:center;" class="hide-mobile">Global</th>
            <th style="text-align:right;">📨 Mensajes</th>
            <th class="hide-mobile" style="width:180px;">Racha Tier</th>
          </tr></thead>
          <tbody>
            ${tableItems.map((p, i) => {
      const localPos = startOffset + i;
      const pct = Math.round((p.mensajes / tierMax) * 100);
      return `<tr>
                <td style="text-align:center;"><div class="rank-pos" style="border-color:${t.activeBorder}; color:${t.color};">${localPos}</div></td>
                <td><div class="rank-name">${t.icon} ${escapeHtml(p.nombre)}</div></td>
                <td style="text-align:center;" class="hide-mobile">
                  <span class="badge" style="background:rgba(255,255,255,0.06); color:var(--text-dim); font-size:0.72rem; font-weight:700;">#${p.globalRank}</span>
                </td>
                <td style="text-align:right;">
                  <span style="font-size:0.92rem;font-weight:700;color:${t.color};">${p.mensajes.toLocaleString()}</span>
                </td>
                <td class="rank-bar-wrap hide-mobile">
                  <div class="rank-bar" style="width:${pct}%;background:${t.barGradient};"></div>
                </td>
              </tr>`;
    }).join('')}
          </tbody>
        </table>
      </div>` : '';

    const emptyHTML = list.length === 0 ? `
      <div class="card" style="text-align:center; padding:40px 20px;">
        <div style="font-size:2.5rem; margin-bottom:12px; opacity:0.6;">${t.icon}</div>
        <div class="font-bold mb-8">Sin jugadores en este tier</div>
        <p class="text-dim text-sm">Actualmente nadie se encuentra en este rango de acumulación.</p>
      </div>` : '';

    return `
      <!-- Banner explicativo del Tier -->
      <div style="margin-bottom:20px; padding:14px 18px; background:linear-gradient(135deg, ${t.activeBg}, rgba(10,10,20,0.4)); border:1px solid ${t.activeBorder}; border-radius:12px; display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap;">
        <div style="display:flex; align-items:flex-start; gap:12px; flex:1 1 300px;">
          <div style="font-size:2rem; flex-shrink:0;">${t.icon}</div>
          <div>
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
              <span style="font-weight:900; color:${t.color}; font-size:1.02rem;">${t.fullName}</span>
              <span class="badge" style="background:${t.activeBg}; border:1px solid ${t.activeBorder}; color:${t.color}; font-size:0.7rem; font-weight:800; padding:2px 8px;">${t.badgeText}</span>
            </div>
            <p style="font-size:0.83rem; color:var(--text-dim); margin:0; line-height:1.5;">${t.desc}</p>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; align-self:center;">
          <span class="badge" style="background:rgba(255,255,255,0.06); color:var(--text); font-size:0.8rem; font-weight:700; padding:6px 12px; border:1px solid rgba(255,255,255,0.1);">
            👥 ${list.length} en este tier
          </span>
        </div>
      </div>

      <!-- Podio top 3 si aplica -->
      ${podiumHTML}

      <!-- Tabla de posiciones -->
      ${tableHTML}

      <!-- Estado vacío si aplica -->
      ${emptyHTML}
    `;
  }

  el.innerHTML = `
    <style>
      .ranking-tiers-bar {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        padding-bottom: 12px;
        margin-bottom: 18px;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }
      .ranking-tiers-bar::-webkit-scrollbar {
        display: none;
      }
      .tier-tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.04);
        color: var(--text-dim);
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: all 0.2s ease;
        user-select: none;
      }
      .tier-tab-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: var(--text);
        transform: translateY(-1px);
      }
      .tier-tab-btn.active {
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
      }
      .tier-tab-count {
        font-size: 0.72rem;
        padding: 2px 7px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.1);
        font-family: 'JetBrains Mono', monospace;
        font-weight: 800;
      }
      .tier-tab-btn-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      /* ── En Móvil: Disposición en Columna Vertical ── */
      @media (max-width: 768px) {
        .ranking-tiers-bar {
          display: flex;
          flex-direction: column;
          gap: 8px;
          overflow-x: visible;
          padding-bottom: 0;
          margin-bottom: 16px;
        }
        .tier-tab-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-radius: 12px;
          box-sizing: border-box;
          font-size: 0.88rem;
          min-height: 44px;
        }
        .tier-tab-btn-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .tier-tab-btn-left span:first-child {
          font-size: 1.15rem;
        }
      }
    </style>

    <div class="ranking-scroll-viewport" style="flex: 1 1 auto; overflow-y: auto; min-height: 0; padding-right: 6px;">
      <!-- Hero -->
      <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap:wrap;">
        <div style="flex:1 1 45%; min-width:280px;">
          ${renderSectionHero('📊 Rankings de la Comunidad', 'Estadísticas históricas y récords del grupo Amigos Jugones')}
        </div>
        <div class="radar-cta-card card" style="border-color:rgba(74,222,128,0.2); background:linear-gradient(135deg,rgba(34,197,94,0.08),rgba(16,185,129,0.04));">
          <div class="cta-icon" style="font-size:2rem;">📱</div>
          <div class="cta-text-wrap">
            <div class="cta-title" style="color:#4ade80;">Mensajes Sin Leer</div>
            <p class="cta-desc">El ranking más legendario del grupo. Cuantos más mensajes acumulás sin leer, más alto en la leyenda. Una competencia que nació sola… y que la comunidad pidió preservar para siempre.</p>
          </div>
          <div class="badge" style="background:rgba(34,197,94,0.15);color:#4ade80;border:1px solid rgba(74,222,128,0.3);font-size:0.82rem;padding:6px 14px;">
            ${msgRanking.length} jugadores registrados
          </div>
        </div>
      </div>

      <!-- Tabs principales (expandible a futuro con más rankings) -->
      <div class="tabs-bar" id="ranking-tabs">
        <button class="tab-btn active" data-tab="mensajes">📱 Mensajes Sin Leer</button>
      </div>

      <div id="ranking-panels">
        <div class="tab-panel active" data-panel="mensajes">

          <!-- Barra de Sub-Pestañas / Tiers -->
          <div class="ranking-tiers-bar" id="ranking-tier-tabs">
            ${TIERS.map((t, idx) => {
    const count = msgRanking.filter(t.filter).length;
    const isFirst = idx === 0;
    const activeStyle = isFirst
      ? `background:${t.activeBg}; border-color:${t.activeBorder}; color:${t.color};`
      : '';
    return `
                <button class="tier-tab-btn ${isFirst ? 'active' : ''}"
                  data-tier="${t.id}"
                  data-color="${t.color}"
                  data-active-bg="${t.activeBg}"
                  data-active-border="${t.activeBorder}"
                  style="${activeStyle}">
                  <div class="tier-tab-btn-left">
                    <span>${t.icon}</span>
                    <span>${t.name}</span>
                  </div>
                  <span class="tier-tab-count">${count}</span>
                </button>
              `;
  }).join('')}
          </div>

          <!-- Contenedor de Paneles de Tiers -->
          <div id="ranking-tier-panels">
            ${TIERS.map((t, idx) => `
              <div class="tier-panel" data-tier-panel="${t.id}" style="${idx === 0 ? 'display:block;' : 'display:none;'}">
                ${buildTierPanelHTML(t, msgRanking)}
              </div>
            `).join('')}
          </div>

        </div>
      </div>
    </div>
  `;

  setupTabs(el, 'ranking-tabs', 'ranking-panels');

  // Setup interacción de sub-tabs de Tiers
  const tierTabsBar = el.querySelector('#ranking-tier-tabs');
  const tierPanelsWrap = el.querySelector('#ranking-tier-panels');
  if (tierTabsBar && tierPanelsWrap) {
    tierTabsBar.querySelectorAll('.tier-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tier;
        tierTabsBar.querySelectorAll('.tier-tab-btn').forEach(b => {
          b.classList.remove('active');
          b.style.background = 'rgba(255, 255, 255, 0.04)';
          b.style.borderColor = 'rgba(255, 255, 255, 0.12)';
          b.style.color = 'var(--text-dim)';
        });
        tierPanelsWrap.querySelectorAll('.tier-panel').forEach(p => {
          p.style.display = 'none';
        });

        btn.classList.add('active');
        btn.style.background = btn.dataset.activeBg || 'rgba(74, 222, 128, 0.16)';
        btn.style.borderColor = btn.dataset.activeBorder || 'rgba(74, 222, 128, 0.45)';
        btn.style.color = btn.dataset.color || 'var(--text)';

        const activePanel = tierPanelsWrap.querySelector(`[data-tier-panel="${target}"]`);
        if (activePanel) activePanel.style.display = 'block';
      });
    });
  }
}


/* ═══════════════════════════════════════════════════════
   SECCIÓN: ADMINISTRACIÓN (ex La Realeza)
   ═══════════════════════════════════════════════════════ */

function renderRealeza(el, d) {

  /* La información de los administradores ahora viene dinámicamente del JSON del backend */
  const admins = d.administradores && d.administradores.length > 0 ? d.administradores : [];

  const renderAdminCard = (a) => `
    <div class="admin-card">
      <!-- Banner superior con avatar superpuesto -->
      <div class="admin-card-banner">
        <div class="admin-avatar-wrap">
          ${a.perfil
      ? `<img src="${escapeHtml(a.perfil)}" alt="${escapeHtml(a.nick || '')}" class="admin-avatar-img">`
      : `<div class="admin-avatar-placeholder">👑</div>`
    }
        </div>
      </div>

      <!-- Cuerpo -->
      <div class="admin-card-body">
        <!-- Badge de rango con corona circular -->
        <div class="admin-honor-badge">
          <div class="crown-circle">
            ${a.imagen_rol ? `<img src="${escapeHtml(a.imagen_rol)}" alt="Rango" style="width:75%; height:75%; object-fit:contain;">` : '👑'}
          </div>
          <span class="rank-text">${escapeHtml(a.rol || 'Administrador')}</span>
        </div>

        <div class="admin-nombre">${escapeHtml(a.nick || '')}</div>
        <div class="admin-cargo">${escapeHtml(a.funcion || '')}</div>
        <p class="admin-bio">${escapeHtml(a.bio || '')}</p>
      </div>

      <!-- Botones de contacto -->
      <div class="admin-card-actions">
        ${a.link_ig ? `<a href="${escapeHtml(a.link_ig.startsWith('http') ? a.link_ig : 'https://instagram.com/' + a.link_ig)}" target="_blank" class="admin-btn admin-btn-ig" title="Instagram">
          <img src="imagenes/INSTAGRAM.png" alt="IG">
        </a>` : ''}
        ${!a.link_ig
      ? `<span style="color:var(--text-dim); font-size:0.78rem; font-style:italic;">Datos próximamente</span>`
      : ''}
      </div>
    </div>
  `;

  el.innerHTML = `
    <div class="section-hero">
      <h1>👑 Administración</h1>
      <p>Conoce al equipo fundador y administrador de Amigos Jugones.</p>
    </div>
    <div class="admin-grid">
      ${admins.map(renderAdminCard).join('')}
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN: EVENTOS IMPORTANTES (FORMATO INSTAGRAM FEED)
   ═══════════════════════════════════════════════════════ */

function renderEventosDestacados(el, d) {
  // Obtenemos los eventos desde datos.json (soporta múltiples claves para flexibilidad)
  const rawEvents = d.eventos_destacados || d.eventos_importantes || d.eventos || [];

  // Parseador de fechas flexible (DD/MM/AAAA o AAAA-MM-DD + HH:MM)
  function parseEventDate(fechaStr, horaStr) {
    if (!fechaStr) return null;
    const str = String(fechaStr).trim();
    let day, month, year;

    if (str.includes('/')) {
      const parts = str.split('/');
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      year = parseInt(parts[2], 10);
    } else if (str.includes('-')) {
      const parts = str.split('-');
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }
    } else {
      const parsed = new Date(str);
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    let hours = 23, minutes = 59, seconds = 59;
    if (horaStr) {
      const m = String(horaStr).match(/(\d{1,2}):(\d{2})/);
      if (m) {
        hours = parseInt(m[1], 10);
        minutes = parseInt(m[2], 10);
        seconds = 0;
      }
    }

    const dateObj = new Date(year, month, day, hours, minutes, seconds);
    return isNaN(dateObj.getTime()) ? null : dateObj;
  }

  // Auto-borrado: filtrar los eventos cuya fecha límite ya llegó o expiró
  const now = new Date();
  const activeEvents = rawEvents.filter(ev => {
    const expDate = parseEventDate(ev.fecha, ev.hora);
    if (!expDate) return true; // Si no hay fecha especificada, se mantiene visible
    return now < expDate; // Solo se muestra si AÚN NO ha llegado a la fecha del evento
  });

  // Helper: badge de cuenta regresiva (countdown)
  function getCountdownBadge(fechaStr, horaStr) {
    const target = parseEventDate(fechaStr, horaStr);
    if (!target) return '';
    const diffMs = target.getTime() - now.getTime();
    if (diffMs <= 0) return '🔥 ¡Hoy!';
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (diffDays === 0) {
      return diffHours <= 1 ? '⚡ ¡En breve!' : `⏰ Hoy en ${diffHours}h`;
    }
    if (diffDays === 1) return '⚡ Mañana';
    return `⏳ Faltan ${diffDays} días`;
  }

  // Helper: formato de fecha amigable
  function formatFriendlyDate(fechaStr, horaStr) {
    const target = parseEventDate(fechaStr, horaStr);
    if (!target) return fechaStr || 'Próximamente';
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const diaSem = dias[target.getDay()];
    const diaNum = target.getDate();
    const mes = meses[target.getMonth()];
    const anio = target.getFullYear();
    let res = `${diaSem}, ${diaNum} ${mes} ${anio}`;
    if (horaStr && horaStr !== 'Todo el día') {
      res += ` · ${horaStr}`;
    }
    return res;
  }

  // Helper: formatear hashtags con estilo
  function formatCaptionHashtags(text) {
    if (!text) return '';
    const escaped = escapeHtml(text);
    return escaped
      .replace(/#([\wñáéíóúÁÉÍÓÚ]+)/g, '<span class="ig-hashtag">#$1</span>')
      .replace(/\n/g, '<br>');
  }

  // Renderizar tarjeta individual de Instagram
  function renderInstagramCard(ev) {
    const imgUrl = ev.imagen || ev.foto || 'imagenes/LOGO AMIGOS JUGONES.png';
    const linkUrl = ev.link || ev.url || 'https://www.instagram.com/amigosjugonesymas/';
    const countdown = getCountdownBadge(ev.fecha, ev.hora);
    const fechaTexto = formatFriendlyDate(ev.fecha, ev.hora);
    const autor = ev.autor || 'amigosjugonesymas';
    const avatarUrl = ev.avatar || 'imagenes/LOGO AMIGOS JUGONES.png';
    const ubicacion = ev.ubicacion || 'Amigos Jugones Oficial';
    const titulo = ev.titulo ? escapeHtml(ev.titulo) : '';
    const descFormateada = formatCaptionHashtags(ev.descripcion || '');

    return `
      <article class="ig-card">
        <!-- Cabecera estilo Instagram -->
        <header class="ig-card-header">
          <div class="ig-user-profile">
            <div class="ig-avatar-ring">
              <img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(autor)}" class="ig-avatar-img">
            </div>
            <div class="ig-user-meta">
              <div class="ig-username">
                <span>${escapeHtml(autor)}</span>
                <span class="ig-verified-badge" title="Verificado">✓</span>
              </div>
              <div class="ig-location">${escapeHtml(ubicacion)}</div>
            </div>
          </div>
          <button class="ig-more-btn" title="Opciones" aria-label="Opciones">•••</button>
        </header>

        <!-- Media / Foto de Instagram -->
        <div class="ig-card-media">
          <img src="${escapeHtml(imgUrl)}" alt="${titulo || 'Evento Amigos Jugones'}" class="ig-media-img" loading="lazy">
          ${countdown ? `<div class="ig-badge-countdown">${countdown}</div>` : ''}
          <div class="ig-badge-date">📅 ${escapeHtml(ev.fecha || 'Evento')}</div>
        </div>

        <!-- Botón de enlace directo a la publicación -->
        <div class="ig-card-actions">
          <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" class="ig-btn-publication">
            <svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            <span>Ver Publicación en Instagram ↗</span>
          </a>
        </div>

        <!-- Cuerpo / Caption del post -->
        <div class="ig-card-content">
          ${titulo ? `<div class="ig-caption-title">${titulo}</div>` : ''}
          <div class="ig-caption-text">
            <strong>${escapeHtml(autor)}</strong> ${descFormateada}
          </div>
          <div class="ig-event-schedule">
            <span>🗓️</span>
            <span>${escapeHtml(fechaTexto)}</span>
          </div>
        </div>
      </article>
    `;
  }

  // Inyección del layout completo con scroll interno
  el.innerHTML = `
    <div class="events-page-wrapper">
      <!-- Encabezado Estándar Amigos Jugones -->
      <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
        <div style="flex: 1 1 45%; min-width: 320px;">
          ${renderSectionHero('🌟 Eventos Destacados', 'Convocatorias oficiales, torneos y quedadas de la comunidad.')}
        </div>
        <div class="radar-cta-card card">
          <div class="cta-icon">📸</div>
          <div class="cta-text-wrap">
            <div class="cta-title">¿TIENES UN EVENTO?</div>
            <p class="cta-desc">¿Organizas un evento o concurso jugón? Queremos que la comunidad lo sepa y participe.</p>
          </div>
          <button onclick="AuthManager.abrirModalEvento('Evento')" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
            <span style="font-size: 1.2rem;">✨</span>
            <span>Enviar Evento</span>
          </button>
        </div>
      </div>

      <!-- Viewport con scroll interno para los eventos (3 por fila) -->
      <div class="events-scroll-viewport">
        ${activeEvents.length > 0 ? `
          <div class="events-ig-grid">
            ${activeEvents.map(renderInstagramCard).join('')}
          </div>
        ` : `
          <div class="events-empty-state">
            <div class="events-empty-icon">🎲</div>
            <div class="events-empty-title">No hay eventos activos en este momento</div>
            <p class="events-empty-sub">
              Todos los eventos programados han concluido. ¡Vuelve pronto o revisa nuestro perfil oficial para enterarte de los nuevos lanzamientos!
            </p>
            <a href="https://www.instagram.com/amigosjugonesymas/" target="_blank" rel="noopener noreferrer" class="ig-btn-publication" style="max-width:280px;">
              <svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:currentColor;"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
              <span>Ver Instagram Oficial ↗</span>
            </a>
          </div>
        `}
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN: CONCURSOS DESTACADOS (FORMATO INSTAGRAM FEED)
   ═══════════════════════════════════════════════════════ */

function renderConcursosDestacados(el, d) {
  // Obtenemos los concursos desde datos.json (soporta múltiples claves para flexibilidad)
  const rawConcursos = d.concursos_destacados || d.concursos || [];

  // Parseador de fechas flexible (DD/MM/AAAA o AAAA-MM-DD + HH:MM)
  function parseConcursoDate(fechaStr, horaStr) {
    if (!fechaStr) return null;
    const str = String(fechaStr).trim();
    let day, month, year;

    if (str.includes('/')) {
      const parts = str.split('/');
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10) - 1;
      year = parseInt(parts[2], 10);
    } else if (str.includes('-')) {
      const parts = str.split('-');
      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      } else {
        day = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        year = parseInt(parts[2], 10);
      }
    } else {
      const parsed = new Date(str);
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    let hours = 23, minutes = 59, seconds = 59;
    if (horaStr) {
      const m = String(horaStr).match(/(\d{1,2}):(\d{2})/);
      if (m) {
        hours = parseInt(m[1], 10);
        minutes = parseInt(m[2], 10);
        seconds = 0;
      }
    }

    const dateObj = new Date(year, month, day, hours, minutes, seconds);
    return isNaN(dateObj.getTime()) ? null : dateObj;
  }

  // Auto-borrado: filtrar los concursos cuya fecha límite ya llegó o expiró
  const now = new Date();
  const activeConcursos = rawConcursos.filter(c => {
    const expDate = parseConcursoDate(c.fecha || c.fecha_termino, c.hora);
    if (!expDate) return true; // Si no hay fecha especificada, se mantiene visible
    return now < expDate; // Solo se muestra si AÚN NO ha llegado a la fecha límite
  });

  // Helper: badge de cuenta regresiva (countdown)
  function getCountdownBadge(fechaStr, horaStr) {
    const target = parseConcursoDate(fechaStr, horaStr);
    if (!target) return '🏅 Concurso';
    const diffMs = target.getTime() - now.getTime();
    if (diffMs <= 0) return '🔥 ¡Cierra Hoy!';
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (diffDays === 0) {
      return diffHours <= 1 ? '⚡ ¡Última Hora!' : `⏰ Cierra en ${diffHours}h`;
    }
    if (diffDays === 1) return '⚡ Cierra Mañana';
    return `⏳ Quedan ${diffDays} días`;
  }

  // Helper: formato de fecha amigable
  function formatFriendlyDate(fechaStr, horaStr) {
    const target = parseConcursoDate(fechaStr, horaStr);
    if (!target) return fechaStr || 'Próximamente';
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const diaSem = dias[target.getDay()];
    const diaNum = target.getDate();
    const mes = meses[target.getMonth()];
    const anio = target.getFullYear();
    let res = `${diaSem}, ${diaNum} ${mes} ${anio}`;
    if (horaStr && horaStr !== 'Todo el día') {
      res += ` · ${horaStr}`;
    }
    return res;
  }

  // Helper: formatear hashtags con estilo
  function formatCaptionHashtags(text) {
    if (!text) return '';
    const escaped = escapeHtml(text);
    return escaped
      .replace(/#([\wñáéíóúÁÉÍÓÚ]+)/g, '<span class="ig-hashtag">#$1</span>')
      .replace(/\n/g, '<br>');
  }

  // Renderizar tarjeta individual de Concurso estilo Instagram
  function renderConcursoInstagramCard(c) {
    const imgUrl = c.imagen || c.foto || 'imagenes/LOGO AMIGOS JUGONES.png';
    const linkUrl = c.link || c.url || 'https://www.instagram.com/amigosjugonesymas/';
    const countdown = getCountdownBadge(c.fecha || c.fecha_termino, c.hora);
    const fechaTexto = formatFriendlyDate(c.fecha || c.fecha_termino, c.hora);
    const autor = c.autor || c.organizador || 'amigosjugonesymas';
    const avatarUrl = c.avatar || 'imagenes/LOGO AMIGOS JUGONES.png';
    const ubicacion = c.ubicacion || c.lugar || 'Comunidad Amigos Jugones';
    const titulo = c.titulo ? escapeHtml(c.titulo) : '';
    const descFormateada = formatCaptionHashtags(c.descripcion || '');

    return `
      <article class="ig-card" style="border-color: rgba(236,72,153,0.35);">
        <!-- Cabecera estilo Instagram -->
        <header class="ig-card-header">
          <div class="ig-user-profile">
            <div class="ig-avatar-ring" style="border-color:#ec4899;">
              <img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(autor)}" class="ig-avatar-img">
            </div>
            <div class="ig-user-meta">
              <div class="ig-username">
                <span>${escapeHtml(autor)}</span>
                <span class="ig-verified-badge" title="Verificado" style="color:#ec4899;">✓</span>
              </div>
              <div class="ig-location">${escapeHtml(ubicacion)}</div>
            </div>
          </div>
          <button class="ig-more-btn" title="Opciones" aria-label="Opciones">•••</button>
        </header>

        <!-- Media / Foto de Instagram -->
        <div class="ig-card-media">
          <img src="${escapeHtml(imgUrl)}" alt="${titulo || 'Concurso Amigos Jugones'}" class="ig-media-img" loading="lazy">
          ${countdown ? `<div class="ig-badge-countdown" style="border-color:rgba(236,72,153,0.6); color:#fbcfe8; background:rgba(14,11,30,0.88);">${countdown}</div>` : ''}
          <div class="ig-badge-date" style="border-color:rgba(245,158,11,0.5); color:#fef08a;">🏆 ${escapeHtml(c.fecha || c.fecha_termino || 'Concurso')}</div>
        </div>

        <!-- Botón de enlace directo a la publicación -->
        <div class="ig-card-actions">
          <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" class="ig-btn-publication" style="background:linear-gradient(135deg,rgba(190,24,93,0.4),rgba(236,72,153,0.3)); border-color:rgba(236,72,153,0.6);">
            <svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            <span>Ver Bases y Participar en Instagram ↗</span>
          </a>
        </div>

        <!-- Cuerpo / Caption del post -->
        <div class="ig-card-content">
          ${titulo ? `<div class="ig-caption-title" style="color:#fbcfe8;">${titulo}</div>` : ''}
          <div class="ig-caption-text">
            <strong>${escapeHtml(autor)}</strong> ${descFormateada}
          </div>
          <div class="ig-event-schedule" style="background:rgba(236,72,153,0.12); border-color:rgba(236,72,153,0.3);">
            <span>🏁</span>
            <span>Cierre: <strong>${escapeHtml(fechaTexto)}</strong></span>
          </div>
        </div>
      </article>
    `;
  }

  // Inyección del layout completo con scroll interno
  el.innerHTML = `
    <div class="events-page-wrapper">
      <!-- Encabezado Estándar Amigos Jugones -->
      <div class="radar-header-v2 flex justify-between items-center gap-24 mb-24" style="flex-wrap: wrap;">
        <div style="flex: 1 1 45%; min-width: 320px;">
          ${renderSectionHero('🏆 Concursos Destacados', 'Participa en torneos, sorteos y desafíos de la comunidad Amigos Jugones.')}
        </div>
        <div class="radar-cta-card card">
          <div class="cta-icon">🎁</div>
          <div class="cta-text-wrap">
            <div class="cta-title">¿TIENES UN CONCURSO?</div>
            <p class="cta-desc">¿Organizas un torneo o concurso para la comunidad jugona? Queremos que todos se enteren y participen.</p>
          </div>
          <button onclick="AuthManager.abrirModalEvento('Concurso')" class="btn btn-primary cta-btn" style="border:none; cursor:pointer;">
            <span style="font-size: 1.2rem;">✨</span>
            <span>Enviar Concurso</span>
          </button>
        </div>
      </div>

      <!-- Viewport con scroll interno para los concursos (3 por fila) -->
      <div class="events-scroll-viewport">
        ${activeConcursos.length > 0 ? `
          <div class="events-ig-grid">
            ${activeConcursos.map(renderConcursoInstagramCard).join('')}
          </div>
        ` : `
          <div class="events-empty-state">
            <div class="events-empty-icon">🏆</div>
            <div class="events-empty-title">No hay concursos activos en este momento</div>
            <p class="events-empty-sub">
              Actualmente no hay sorteos ni torneos abiertos. ¡Vuelve pronto o revisa nuestro perfil oficial de Instagram para participar en los próximos lanzamientos!
            </p>
            <a href="https://www.instagram.com/amigosjugonesymas/" target="_blank" rel="noopener noreferrer" class="ig-btn-publication" style="max-width:280px; background:linear-gradient(135deg,rgba(190,24,93,0.4),rgba(236,72,153,0.3)); border-color:rgba(236,72,153,0.6);">
              <svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:currentColor;"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
              <span>Ver Instagram Oficial ↗</span>
            </a>
          </div>
        `}
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════
   SECCIÓN: JUEGOS & GENERADORES (SUITE ARCADE)
   ═══════════════════════════════════════════════════════ */

const GAMES_CATALOG = [
  {
    id: 'collagebg',
    title: 'CollageBG',
    tagline: 'Desafíos Visuales Combinados',
    icon: '🧩',
    color: '#a855f7',
    badge: 'NUEVO',
    desc: 'Combina una imagen central con hasta 3 imágenes secundarias móviles y texto para retos visuales.',
    url: 'juegos/collagebg/index.html'
  },
  {
    id: 'triviabg',
    title: 'TriviaBG',
    tagline: 'Preguntas y Opciones Múltiples',
    icon: '❓',
    color: '#ec4899',
    badge: 'POPULAR',
    desc: 'Genera tarjetas de preguntas y respuestas con 4 opciones A/B/C/D listas para compartir.',
    url: 'juegos/triviabg/index.html'
  },
  {
    id: 'versusbg',
    title: 'VersusBG',
    tagline: 'Duelo y Votación Directa',
    icon: '⚔️',
    color: '#f97316',
    badge: 'DUELOS',
    desc: 'Crea enfrentamientos cara a cara entre dos juegos, personajes o temas con votación.',
    url: 'juegos/versusbg/index.html'
  },
  {
    id: 'siluetabg',
    title: 'SiluetaBG',
    tagline: 'Adivina la Forma Misteriosa',
    icon: '👤',
    color: '#06b6d4',
    badge: 'SOMBRAS',
    desc: 'Convierte portadas e imágenes en siluetas negras para poner a prueba el ojo del grupo.',
    url: 'juegos/siluetabg/index.html'
  },
  {
    id: 'revoltijobg',
    title: 'RevoltijoBG',
    tagline: 'Anagramas y Letras Mezcladas',
    icon: '🔤',
    color: '#ffd100',
    badge: 'LETRAS',
    desc: 'Desordena palabras clave o títulos de juegos de mesa para descifrar en tiempo récord.',
    url: 'juegos/revoltijobg/index.html'
  },
  {
    id: 'puzzlebg',
    title: 'PuzzleBG',
    tagline: 'Rompecabezas por Piezas',
    icon: '🧩',
    color: '#10b981',
    badge: 'PIEZAS',
    desc: 'Divide una escena en cuadrícula desordenada para adivinar el juego completo.',
    url: 'juegos/puzzlebg/index.html'
  },
  {
    id: 'pistasbg',
    title: 'PistasBG',
    tagline: 'Deducción Progresiva',
    icon: '🔍',
    color: '#3b82f6',
    badge: 'PISTAS',
    desc: 'Revela hasta 4 pistas consecutivas para que el grupo adivine antes de la solución.',
    url: 'juegos/pistasbg/index.html'
  },
  {
    id: 'pixelbg',
    title: 'PixelBG',
    tagline: 'Pixel Art Retroarcade',
    icon: '👾',
    color: '#e11d48',
    badge: 'PIXEL',
    desc: 'Pixeliza portadas o fotos con distintos niveles de resolución retro pixelada.',
    url: 'juegos/pixelbg/index.html'
  },
  {
    id: 'mosaicobg',
    title: 'MosaicoBG',
    tagline: 'Grilla de Fragmentos Ocultos',
    icon: '🟩',
    color: '#14b8a6',
    badge: 'MOSAICO',
    desc: 'Sube varias portadas o fotos y arma una grilla con fragmentos recortados y coordenadas para adivinar en grupo.',
    url: 'juegos/mosaicobg/index.html'
  },
  {
    id: 'conceptox5bg',
    title: 'Conceptox5BG',
    tagline: '5 Pistas, 1 Concepto Secreto',
    icon: '🧠',
    color: '#f59e0b',
    badge: 'IDEAS',
    desc: 'Elige una palabra secreta y represéntala con 5 imágenes indirectas para que el grupo descubra el concepto.',
    url: 'juegos/conceptox5bg/index.html'
  }
];

let activeGameId = 'collagebg';

function renderJuegos(el, d) {
  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const currentNick = window.AuthManager ? window.AuthManager.getNick() : 'Invitado';
  const currentPoints = window.AuthManager ? window.AuthManager.getPoints() : 0;
  const cbRanking = typeof getCbRanking === 'function' ? getCbRanking() : (CB_DEFAULT_RANKING || []);

  // Bloqueo total si no está autenticado (Área exclusiva para miembros)
  if (!isAuth) {
    el.innerHTML = `
      ${renderSectionHero('🎮 Hub Central de Juegos', 'Minijuegos competitivos neón y generadores de desafíos oficiales', 'EXCLUSIVO MIEMBROS')}
      
      <div class="card glow" style="margin: 30px auto; max-width: 620px; text-align: center; padding: 40px 24px; border: 1px solid rgba(168, 85, 247, 0.45); background: linear-gradient(145deg, #121028 0%, #0d0d1e 100%); border-radius: var(--radius-lg); box-shadow: 0 10px 40px rgba(0,0,0,0.6);">
        <div style="font-size: 3.5rem; margin-bottom: 12px; filter: drop-shadow(0 0 16px rgba(236, 72, 153, 0.45));">🔒</div>
        <h2 style="color: var(--text); font-size: 1.4rem; font-weight: 800; margin-bottom: 8px;">Zona Exclusiva para Miembros</h2>
        <p style="color: var(--text-dim); font-size: 0.9rem; max-width: 480px; margin: 0 auto 16px auto; line-height: 1.6;">
          Los minijuegos arcade competitivos y la suite de generadores del club están reservados para los integrantes del grupo de WhatsApp. Identifícate para desbloquear el acceso completo.
        </p>

        <!-- Aclaración: Autenticación por Única Vez -->
        <div style="background: rgba(124, 58, 237, 0.12); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: var(--radius-sm); padding: 12px 14px; margin: 0 auto 22px auto; max-width: 480px; font-size: 0.78rem; color: var(--text-dim); line-height: 1.45; text-align: left;">
          <strong style="color: var(--accent-light); display: flex; align-items: center; gap: 4px; margin-bottom: 3px;">
            <span>🛡️</span> Autenticación por Única Vez
          </strong>
          Al identificarte, el navegador guarda tu credencial segura de miembro. No tendrás que volver a ingresar tus datos ni depender de las rotaciones de clave semanal para jugar, canjear fichas y cobrar la renta pasiva diaria.
        </div>

        <button onclick="AuthManager.showModal({ reason: 'Identifícate con tus credenciales de miembro para ingresar al Hub de Juegos y Generadores.' })" class="arcade-start-btn" style="padding: 13px 26px; font-size: 0.95rem; font-weight: 800; background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; border: none; border-radius: var(--radius-sm); cursor: pointer; letter-spacing: 0.5px; text-transform: uppercase;">
          Desbloquear Juegos 🚀
        </button>
        <div style="margin-top: 18px; font-size: 0.75rem; color: var(--text-faint);">
          Para pruebas de desarrollo, puedes usar la clave <code>AJ2026</code> o el botón de <em>Acceso Rápido (Dev Mode)</em> en el modal.
        </div>
      </div>
    `;
    return;
  }

  // Obtener ranking de ninja de localStorage o mock
  let ninjaRanking = [];
  try {
    const rawNinja = localStorage.getItem('cb_ninja_ranking');
    if (rawNinja) ninjaRanking = JSON.parse(rawNinja);
  } catch (e) { }
  if (!ninjaRanking || ninjaRanking.length === 0) {
    ninjaRanking = [
      { pilot: 'Nico (Sensei)', score: 34500, time: 64, cuts: 82, rent: '+3 PTS/día' },
      { pilot: 'Jess_Shadow', score: 28900, time: 51, cuts: 68, rent: '+2 PTS/día' },
      { pilot: 'Kuro_Dragon', score: 21300, time: 42, cuts: 54, rent: '+1 PTS/día' }
    ];
  }

  el.innerHTML = `
    <div class="games-suite-page">

      <!-- Encabezado Principal y Perfil de Miembro Compacto -->
      <div class="radar-header-v2 flex justify-between items-center gap-16 mb-8" style="flex-wrap: wrap;">
        <div style="flex: 1 1 auto; min-width: 260px;">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
            <h1 style="font-size: 1.55rem; font-weight: 900; margin: 0; background: linear-gradient(90deg, var(--primary-light), var(--accent)); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">🕹️ Arcade</h1>
            <span class="badge badge-purple" style="font-size:0.65rem; padding: 2px 7px;">MÁQUINAS COMPETITIVAS</span>
          </div>
          <p style="font-size: 0.8rem; color: var(--text-dim); margin: 0;">Minijuegos competitivos neón del Club. Top 3 cobra Renta Diaria (+3/+2/+1 PTS).</p>
        </div>
        
        <div class="card glow" style="padding: 6px 14px; background: linear-gradient(135deg, rgba(124, 58, 237, 0.15) 0%, rgba(236, 72, 153, 0.12) 100%); border: 1px solid rgba(168, 85, 247, 0.4); border-radius: var(--radius); display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 0.72rem; text-transform: uppercase; color: var(--accent-light); font-weight: 700;">👤</span>
            <span style="font-size: 0.95rem; font-weight: 800; color: var(--text);">${escapeHtml(currentNick)}</span>
            <span class="badge badge-purple" style="font-size: 0.62rem; padding: 1px 6px;">VERIFICADO</span>
          </div>
          <div style="height: 18px; width: 1px; background: rgba(255,255,255,0.12);"></div>
          <div style="font-size: 0.85rem; font-family: 'JetBrains Mono', monospace; color: var(--gold); font-weight: 700;">
            🪙 ${currentPoints} PTS
          </div>
          <div style="font-size: 0.7rem; color: var(--text-dim);">
            🎟️ Ficha: <strong style="color:var(--text); font-family:'JetBrains Mono', monospace;">10 PTS</strong>
          </div>
          <button onclick="AuthManager.logout();" class="tab-btn" style="padding: 4px 10px; font-size: 0.72rem; border-radius: var(--radius-sm); border: 1px solid var(--border); color: var(--text-dim); background: rgba(255,255,255,0.04); cursor: pointer;">
            🚪 Cerrar Sesión
          </button>
        </div>
      </div>

      <!-- MÁQUINAS ARCADE -->
          <div class="flex items-center gap-8 mb-12">
            <span style="font-size: 1.15rem;">🕹️</span>
            <h2 style="font-size: 1.1rem; font-weight: 800; color: var(--text);">Máquinas Arcade Competitivas</h2>
            <span class="badge badge-purple" style="margin-left: auto; font-size: 0.68rem; padding: 2px 8px;">Top 3 cobra Renta Diaria (+3/+2/+1 PTS)</span>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px;">
            
            <!-- TARJETA ARCADE: CIRCUITO BLACK -->
            <div class="card glow" style="position:relative; overflow:hidden; padding: 16px 20px; border: 1px solid rgba(236, 72, 153, 0.4); background: linear-gradient(145deg, #13112c 0%, #0d0d1e 100%); border-radius: var(--radius-lg);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                <div>
                  <span class="badge" style="background:rgba(236, 72, 153, 0.2); color:var(--accent-light); border:1px solid var(--accent); font-size:0.68rem; font-weight:800;">3D ARCADE · VELOCIDAD</span>
                  <h3 style="font-size:1.2rem; font-weight:900; color:var(--text); margin-top:4px; display:flex; align-items:center; gap:8px;">
                    🏎️ Circuito Black
                  </h3>
                </div>
                <div style="font-family:'JetBrains Mono', monospace; font-size:0.75rem; color:var(--gold); background:rgba(245, 158, 11, 0.15); border:1px solid rgba(245, 158, 11, 0.4); padding:3px 8px; border-radius:var(--radius-sm);">
                  -10 PTS / ficha
                </div>
              </div>

              <p style="font-size:0.78rem; color:var(--text-dim); line-height:1.4; margin-bottom:12px;">
                Carrera retro tridimensional a 250 km/h. Esquiva obstáculos, recolecta monedas doradas y asegura tu cupo en el Salón de la Fama.
              </p>

              <!-- Podio Semanal Resumido -->
              <div style="background:rgba(0,0,0,0.3); border-radius:var(--radius-sm); padding:8px 10px; margin-bottom:14px; border:1px solid var(--border);">
                <div style="font-size:0.68rem; color:var(--text-faint); font-weight:700; text-transform:uppercase; margin-bottom:4px;">🏆 Podio Semanal Activo:</div>
                ${cbRanking.slice(0, 3).map((r, i) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding:2px 0; border-bottom: ${i < 2 ? '1px dashed rgba(255,255,255,0.06)' : 'none'};">
                    <span style="color:var(--text); font-weight:600;">${['🥇', '🥈', '🥉'][i]} ${escapeHtml(r.pilot)}</span>
                    <span style="font-family:'JetBrains Mono', monospace; color:var(--accent-light);">${r.km} KM <span style="font-size:0.68rem; color:var(--gold);">(${r.rent})</span></span>
                  </div>
                `).join('')}
              </div>

              <button onclick="window.gotoArcade('carrera.html', 'circuito_black')" class="arcade-start-btn" style="display:block; width:100%; text-align:center; padding:10px; border:none; cursor:pointer; font-size:0.8rem; font-weight:800; text-transform:uppercase; background:linear-gradient(135deg, #7c3aed 0%, #ec4899 100%); color:white; border-radius:var(--radius-sm); letter-spacing:0.5px; box-shadow:0 4px 15px rgba(236, 72, 153, 0.3);">
                Entrar a la Pista (-10 PTS) 🚀
              </button>
            </div>

            <!-- TARJETA ARCADE: CYBER NINJA (DOHYŌ) -->
            <div class="card glow" style="position:relative; overflow:hidden; padding: 16px 20px; border: 1px solid rgba(6, 182, 212, 0.4); background: linear-gradient(145deg, #0f172a 0%, #0d0d1e 100%); border-radius: var(--radius-lg);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                <div>
                  <span class="badge" style="background:rgba(6, 182, 212, 0.2); color:var(--cyan); border:1px solid var(--cyan); font-size:0.68rem; font-weight:800;">360° REFLEJOS · TATAMI</span>
                  <h3 style="font-size:1.2rem; font-weight:900; color:var(--text); margin-top:4px; display:flex; align-items:center; gap:8px;">
                    ⚔️ Cyber Ninja (Dohyō)
                  </h3>
                </div>
                <div style="font-family:'JetBrains Mono', monospace; font-size:0.75rem; color:var(--gold); background:rgba(245, 158, 11, 0.15); border:1px solid rgba(245, 158, 11, 0.4); padding:3px 8px; border-radius:var(--radius-sm);">
                  -10 PTS / ficha
                </div>
              </div>

              <p style="font-size:0.78rem; color:var(--text-dim); line-height:1.4; margin-bottom:12px;">
                Supervivencia orbital y reflejos. Corta con precisión a los invasores mecánicos antes de que invadan el círculo sagrado del club.
              </p>

              <!-- Podio Semanal Resumido -->
              <div style="background:rgba(0,0,0,0.3); border-radius:var(--radius-sm); padding:8px 10px; margin-bottom:14px; border:1px solid var(--border);">
                <div style="font-size:0.68rem; color:var(--text-faint); font-weight:700; text-transform:uppercase; margin-bottom:4px;">🏆 Podio Semanal Activo:</div>
                ${ninjaRanking.slice(0, 3).map((r, i) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding:2px 0; border-bottom: ${i < 2 ? '1px dashed rgba(255,255,255,0.06)' : 'none'};">
                    <span style="color:var(--text); font-weight:600;">${['🥇', '🥈', '🥉'][i]} ${escapeHtml(r.pilot)}</span>
                    <span style="font-family:'JetBrains Mono', monospace; color:var(--cyan);">${(r.score || 0).toLocaleString()} PTS <span style="font-size:0.68rem; color:var(--gold);">(${r.rent || '+1 PTS'})</span></span>
                  </div>
                `).join('')}
              </div>

              <button onclick="window.gotoArcade('pelea.html', 'cyber_ninja')" class="arcade-start-btn" style="display:block; width:100%; text-align:center; padding:10px; border:none; cursor:pointer; font-size:0.8rem; font-weight:800; text-transform:uppercase; background:linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); color:white; border-radius:var(--radius-sm); letter-spacing:0.5px; box-shadow:0 4px 15px rgba(6, 182, 212, 0.3);">
                Entrar al Dohyō (-10 PTS) ⚔️
              </button>
            </div>

          </div>

    </div>
  `;
}


function renderPelea(el, d) {
  if (typeof window.initPeleaNinja === 'function') {
    window.initPeleaNinja(el, d);
  } else {
    el.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;text-align:center;gap:16px;">
        <div style="font-size:3rem;animation:pulse 1.5s infinite;">⚔️</div>
        <h2 style="color:#fff;font-weight:900;letter-spacing:1px;">CYBER NINJA: DOHYŌ SLASH</h2>
        <p style="color:var(--text-dim);max-width:360px;">Cargando motor de combate 360° y sintetizador de audio...</p>
      </div>
    `;
    // Si pelea_ninja.js tarda un tick en registrarse
    const checkInterval = setInterval(() => {
      if (typeof window.initPeleaNinja === 'function') {
        clearInterval(checkInterval);
        window.initPeleaNinja(el, d);
      }
    }, 50);
    setTimeout(() => clearInterval(checkInterval), 3000);
  }
}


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


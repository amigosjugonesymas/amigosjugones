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

    <!-- Racha Global Widget: movido dentro de la Columna A, justo encima de las tarjetas de misiones -->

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
        <!-- Racha Global Widget (compacto, encima de las tarjetas) -->
        <div id="racha-global-widget" class="racha-widget-compact" style="min-height:104px;"><div class="racha-skeleton"><span class="racha-skeleton-fire">🔥</span><div class="racha-skeleton-lines"><span class="racha-skeleton-bar racha-skeleton-bar-title"></span><span class="racha-skeleton-bar racha-skeleton-bar-sub"></span></div></div></div>
        <!-- Grid 2 tarjetas lado a lado -->
        <div class="home-missions-card-grid">
          ${renderTCGDailyWidget(ptsDelDia)}
          ${renderPersonalMissionCard()}
        </div>
        <!-- Banner promocional aleatorio (cambia en cada recarga) -->
        ${renderRandomPromoBanner()}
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

// ── Banner promocional aleatorio del Inicio (Columna A, bajo las tarjetas) ──
// Cada recarga muestra un destino distinto del sitio (juegos o secciones).
const HOME_PROMO_BANNERS = [
  { url: 'criptico.html', icon: '🧠', tag: 'JUEGO DIARIO', title: 'Críptico del Día', desc: 'Un acertijo mental nuevo cada 24 horas. Menos intentos, más puntos y racha.', cta: 'Resolverlo', color: '#f97316' },
  { url: 'trivia.html', icon: '🧩', tag: 'JUEGO DIARIO', title: 'Trivia Geek del Día', desc: 'Responde rápido: la velocidad también suma para tu temporada.', cta: 'Jugar la trivia', color: '#0ea5e9' },
  { url: 'darkpool.html', icon: '🃏', tag: 'TABLERO OCULTO', title: 'DARKPOOL', desc: '5 nodos, 5 rondas, apuestas a ciegas. Nadie ve el tablero hasta el cierre.', cta: 'Entrar al pool', color: '#ef4444' },
  { url: 'juegos.html', icon: '🕹️', tag: 'ARCADE', title: 'Arcade Jugón', desc: 'Circuito Black, Cyber Ninja, GeekStories y más minijuegos listos para jugar ya.', cta: 'Jugar gratis', color: '#a855f7' },
  { url: 'crea-juego.html', icon: '✨', tag: 'TÚ CREAS', title: 'Crea un Juego', desc: 'Inventa un reto, mándalo y la comunidad lo juega. Tu nombre queda en la tarjeta.', cta: 'Crear el mío', color: '#22c55e' },
  { url: 'torneos.html', icon: '🏆', tag: 'COMPETENCIA', title: 'Torneos BGA', desc: 'Bracket oficial, tableros en vivo y puntos de temporada para los mejores.', cta: 'Ver torneos', color: '#facc15' },
  { url: 'concursos.html', icon: '🥇', tag: 'PREMIOS', title: 'Concursos', desc: 'Sorteos y retos con premios reales para la comunidad activa.', cta: 'Participar', color: '#f472b6' },
  { url: 'eventos.html', icon: '🌟', tag: 'AGENDA', title: 'Eventos Destacados', desc: 'Jugadas grupales, streams y fechas que no te podés perder.', cta: 'Ver eventos', color: '#38bdf8' },
  { url: 'juntas.html', icon: '🎲', tag: 'COMUNIDAD', title: 'Juntas & Partidas', desc: 'Levantá la mano y armá mesa hoy mismo con quien esté disponible.', cta: 'Buscar junta', color: '#2dd4bf' },
  { url: 'calendario.html', icon: '📅', tag: 'AGENDA', title: 'Calendario', desc: 'Cumpleaños, torneos y eventos de Amigos Jugones en un solo vistazo.', cta: 'Ver calendario', color: '#fb923c' },
  { url: 'radar.html', icon: '🎯', tag: 'DISPONIBILIDAD', title: 'Radar Jugón', desc: '¿Quién se motiva a jugar hoy? Marcá tu estado y encontrá mesa.', cta: 'Abrir el radar', color: '#f43f5e' },
  { url: 'mercado.html', icon: '🛍️', tag: 'MERCADO', title: 'El Mercado Jugón', desc: 'Comprá, vendé o regalá juegos de mesa entre amigos jugones.', cta: 'Recorrerlo', color: '#c084fc' },
  { url: 'encuestas.html', icon: '🗳️', tag: 'TU OPINIÓN', title: 'Encuestas Geek', desc: 'Votá y decidí qué jugamos, qué premios hay y qué reglas cambian.', cta: 'Votar ahora', color: '#60a5fa' },
  { url: 'miembros.html', icon: '⭐', tag: 'PERSONAJES', title: 'Miembros Destacados', desc: 'La realeza de la comunidad y sus hazañas del último mes.', cta: 'Conocerlos', color: '#fbbf24' },
  { url: 'ranking.html', icon: '📊', tag: 'PODIO', title: 'Rankings Comunidad', desc: 'Interacción, Triviaverso y rachas en una sola tabla: escalá posiciones.', cta: 'Ver la tabla', color: '#34d399' },
  { url: 'sala-de-la-fama.html', icon: '🏛️', tag: 'HISTORIA', title: 'Sala de la Fama', desc: 'Campeones mensuales, récords y medallas que quedaron para siempre.', cta: 'Entrar al olimpo', color: '#f59e0b' },
  { url: 'salon-de-honor.html', icon: '🎖️', tag: 'RECONOCIMIENTO', title: 'Salón de Honor', desc: 'Quienes hicieron grande a Amigos Jugones, reconocidos por la comunidad.', cta: 'Ver leyendas', color: '#e879f9' },
  { url: 'instagram.html', icon: '📸', tag: 'NOVEDADES', title: 'Novedades IG', desc: 'Lo último de @amigosjugonesymas, directo desde Instagram.', cta: 'Ver posts', color: '#ec4899' },
  { url: 'documentos.html', icon: '📄', tag: 'RECURSOS', title: 'Documentos', desc: 'Reglas, listas y plantillas de la comunidad siempre actualizadas.', cta: 'Abrirlos', color: '#94a3b8' },
  { url: 'formularios.html', icon: '📝', tag: 'RECURSOS', title: 'Formularios', desc: 'Altas, propuestas y reportes resueltos en un par de clics.', cta: 'Llenar uno', color: '#a3e635' }
];

function _promoRgba(hex, alpha) {
  const h = String(hex || '#7c3aed').replace('#', '');
  const full = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
  const n = parseInt(full, 16) || 0;
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

function renderRandomPromoBanner() {
  const pool = HOME_PROMO_BANNERS.filter(function (b) { return b && b.url && b.title; });
  if (!pool.length) return '';
  let idx = Math.floor(Math.random() * pool.length);
  try {
    const last = Number(localStorage.getItem('aj_home_promo_idx'));
    if (pool.length > 1 && last === idx) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    localStorage.setItem('aj_home_promo_idx', String(idx));
  } catch (e) { /* localStorage bloqueado: da igual, sigue aleatorio */ }
  const b = pool[idx];
  const c = b.color || '#7c3aed';
  return `
    <div class="home-promo-banner" style="--promo:${c};--promo-soft:${_promoRgba(c, 0.10)};--promo-line:${_promoRgba(c, 0.45)};--promo-glow:${_promoRgba(c, 0.28)};">
      <div class="home-promo-icon" aria-hidden="true">${b.icon}</div>
      <div class="home-promo-body">
        <span class="home-promo-tag">${b.tag}</span>
        <div class="home-promo-title">${b.title}</div>
        <p class="home-promo-desc">${b.desc}</p>
      </div>
      <a class="home-promo-cta" href="${b.url}">${b.cta}<span class="home-promo-arrow">→</span></a>
    </div>`;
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
  },
  {
    id: 'crucigramabg',
    title: 'CrucigramaBG',
    tagline: 'Crucigramas Personalizados',
    icon: '🧩',
    color: '#8b5cf6',
    badge: 'NUEVO',
    desc: 'Crea crucigramas y genera automáticamente el set de 6 tarjetas oficiales con pistas progresivas.',
    url: 'juegos/crucigramabg/index.html'
  },
  {
    id: 'geekstoriesbg',
    title: 'GeekStoriesBG',
    tagline: 'Historias Geek de la Comunidad',
    icon: '📖',
    color: '#d946ef',
    badge: 'HISTORIAS',
    desc: 'Comparte tus anécdotas, relatos y experiencias geek con tarjetas visuales personalizadas en HD.',
    url: 'juegos/geekstoriesbg/index.html'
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



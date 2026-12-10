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


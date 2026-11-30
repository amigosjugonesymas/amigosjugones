/* === Amigos Jugones — popups.js === */
// Extraído de main.js — Sistema de Popups con soporte i18n (ES / EN)

/**
 * Obtiene el idioma activo desde i18nEngine (o fallback ?lang= / navigator.language).
 * @returns {'es'|'en'}
 */
function getPopupLang() {
  if (window.i18nEngine && window.i18nEngine.currentLang) {
    return window.i18nEngine.currentLang === 'en' ? 'en' : 'es';
  }
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const langParam = urlParams.get('lang');
    const raw = (langParam || navigator.language || navigator.userLanguage || 'es').toLowerCase();
    return raw.startsWith('en') ? 'en' : 'es';
  } catch (e) {
    return 'es';
  }
}

const POPUP_I18N = {
  es: {
    default_title: 'Información',
    btn_close: 'Entendido',
    fallback_body: (id) => `
      <p>Próximamente aquí: Contenido detallado para <strong>${id}</strong>.</p>
      <p>Estamos preparando la información oficial para la versión 2.5.</p>
    `,
    titles: {
      que_hacer: '🧭 ¿Qué puedes hacer en la página web?',
      reglamento: '📜 Reglamento del Grupo',
      terminos: '🛡 Términos y Condiciones',
      puntos: '🎯 ¿Cómo ganar puntos en Amigos Jugones?',
      como_iniciar: '🔑 Cómo Iniciar Sesión en Amigos Jugones',
      reglas_grupo: '📋 Reglas y Recomendaciones del Grupo'
    },
    reglas_grupo: {
      banner: {
        iconos: '🎲 🤝 😄',
        titulo: 'Amigos Jugones · Comunidad',
        descripcion: 'Una comunidad donde los juegos de mesa son el pretexto perfecto para conectar personas increíbles.'
      },
      sec_reglas: 'Reglas',
      reglas: [
        { num: 1, texto: 'La <strong>administración se reserva el derecho de admisión</strong>.' }
      ],
      sec_recom: 'Recomendaciones',
      recomendaciones: [
        { num: 1, icono: '📸', titulo: 'Manda fotos al grupo', texto: 'de tus juegos y actividades — ¡nos encanta ver tus colecciones y partidas!' },
        { num: 2, icono: '🔕', titulo: 'Pon el grupo en silencio', texto: '— somos muy activos y puede ser abrumador si no lo hacés.' },
        { num: 3, icono: '😌', titulo: 'Si son muchos mensajes, no te estreses', texto: 'leyéndolos todos — incluso tenemos un <a href="ranking.html" onclick="closePopup()" style="color:#4ade80; font-weight:700;">📱 ranking de eso</a>.' },
        { num: 4, icono: '🎉', titulo: 'Diviértete en el grupo sin ofender a los demás', texto: '— somos un espacio de diversión y respeto mutuo.' }
      ]
    },
    como_iniciar: {
      banner: {
        iconos: '🛡️ 🔑 🎲',
        titulo: 'Acceso de Miembros',
        descripcion: 'Sistema de <strong style="color:var(--accent-light);">Autenticación por Única Vez</strong>: tu navegador recuerda tu cuenta de forma segura y permanente sin pedirte contraseñas todos los días.'
      },
      sec_pasos: 'Paso a Paso Rápido',
      pasos: [
        {
          num: 1,
          titulo: 'Haz clic en el botón de acceso',
          descripcion: 'En el menú lateral presiona <strong style="color:#c084fc;">🔑 Identifícate (Miembro)</strong> (o automáticamente al intentar votar en encuestas o jugar en el arcade).'
        },
        {
          num: 2,
          titulo: 'Ingresa tus 3 datos',
          descripcion: `
            • 📱 <strong style="color:var(--text);">Teléfono:</strong> Tu número de WhatsApp registrado (ej: <code>+569...</code>).<br>
            • 🎮 <strong style="color:var(--text);">Nick:</strong> Tu apodo en el grupo (ej: <code>BLACK</code>).<br>
            • 🔑 <strong style="color:var(--text);">Clave Semanal:</strong> La palabra clave vigente compartida en el grupo de WhatsApp.
          `
        },
        {
          num: 3,
          titulo: 'Presiona',
          descripcion: '<strong style="color:#34d399;">Verificar y Entrar 🚀</strong>'
        }
      ],
      sec_beneficios: '¿Qué se activa en tu cuenta?',
      beneficios: [
        { icono: '🃏', titulo: 'Tarjetas de Misiones (Grupal y Secreta)', descripcion: 'Desbloquear la tarjeta diaria de 7 desafíos del grupo y robar tu carta individual del día (exclusivo para miembros).' },
        { icono: '🪙', titulo: 'Saldo Oficial de Puntos', descripcion: 'Visible en tiempo real en tu tarjeta de miembro.' },
        { icono: '🗳️', titulo: 'Votos en Encuestas Geek', descripcion: 'Suma +1 PT directo a tu cuenta cada semana.' },
        { icono: '🕹️', titulo: 'Minijuegos Arcade', descripcion: 'Apuesta <strong style="color:#f87171;">10 PTS</strong> para competir y asegurar tu renta pasiva diaria en el podio.' },
        { icono: '🧠', titulo: 'Críptico &amp; Trivia Geek', descripcion: 'Resuelve los desafíos diarios para sumar puntos automáticos.' },
        { icono: '🕶️', titulo: 'DARKPOOL', descripcion: 'Envía órdenes ocultas en las 5 rondas diarias y compite por el bote del nodo ganador.' },
        { icono: '🏆', titulo: 'Torneos BGA y Formularios', descripcion: 'Acceso inmediato y desbloqueado.' },
        { icono: '🟢', titulo: 'Presencia en Vivo', descripcion: 'Te muestra en línea con la comunidad.' }
      ],
      btn_account: (nick) => `👤 Ver Mi Cuenta (${nick})`,
      btn_login: '🔑 Abrir Ventana de Inicio de Sesión'
    },
    puntos: {
      banner: {
        iconos: '🎯 📦 🏆',
        titulo: 'LA GRAN META: 1000 PUNTOS',
        descripcion: 'El primer jugador en alcanzar <strong style="color:#fbbf24;">1000 PUNTOS</strong> oficiales se lleva un <strong style="color:#38bdf8;">JUEGO DE MESA FÍSICO REAL</strong> directo a su ludoteca.'
      },
      sec_sumar: '¿Cómo sumas puntos?',
      como_sumar: [
        {
          num: 1,
          icono: '📋',
          titulo: 'Tarjeta de Misión Grupal',
          badge: '+5 a +15 PTS',
          descripcion: `
            Cada mañana se activa una tarjeta con 7 desafíos sencillos. Cumples los 7 y ganas los puntos asignados a la carta diaria (rotación de +5 a +15 PTS; todos los que la cumplan ganan exactamente la misma cantidad).<br>
            • <strong style="color:#34d399;">⚡ Bono Activador (+3 PTS):</strong> Cualquiera puede sacar la tarjeta de la web y ponerla en el grupo. El primero en hacerlo gana <strong>+3 PTS</strong> enviando su captura de prueba.<br>
            • <strong style="color:#f87171;">⚠️ Regla de Activación:</strong> Si la tarjeta no está puesta en el grupo, <em>nadie puede sumar puntos ese día</em>.<br>
            <span style="color:#f59e0b; font-weight:600;">¡Importante! Debes cumplir los 7 desafíos para cobrar los puntos de la tarjeta ("Todo o Nada").</span>
          `
        },
        {
          num: 2,
          icono: '🤫',
          titulo: 'Tarjeta de Misión Secreta',
          badge: '+5 a +15 PTS',
          descripcion: 'Entras a la web y robas tu carta individual del día. Cumples tu reto propio (Vía Positiva), envías la prueba y sumas de +5 a +15 PTS (los retos son diferentes pero la recompensa fijada para el día es idéntica para todos los que la cumplan).'
        },
        {
          num: 3,
          icono: '🗳️',
          titulo: 'Votar en Encuestas Geek',
          badge: '+1 PT',
          descripcion: 'Entras a la web, votas tu juego, película o personaje favorito en la encuesta semanal y sumas +1 punto al instante.'
        },
        {
          num: 4,
          icono: '🏆',
          titulo: 'Torneos Oficiales en Board Game Arena (BGA)',
          badge: '',
          descripcion: '• <strong style="color:#34d399;">+1 PUNTO</strong> solo por participar en el torneo.<br>• Podio: 🥇 1º Lugar <strong style="color:#fbbf24;">+3 PTS</strong> | 🥈 2º Lugar <strong style="color:#94a3b8;">+2 PTS</strong> | 🥉 3º Lugar <strong style="color:#d97706;">+1 PT</strong>.'
        },
        {
          num: 5,
          icono: '🕹️',
          titulo: 'Renta Pasiva en el Arcade',
          badge: '+1 a +3 PTS diarios',
          descripcion: 'Si marcas un récord y quedas en el Top 3 de la Carrera o la Pelea Ninja, cobras puntos automáticos todos los días mientras nadie te baje del podio:<br>🥇 1° Lugar: <strong style="color:#fbbf24;">+3 PTS/día</strong> · 🥈 2° Lugar: <strong style="color:#94a3b8;">+2 PTS/día</strong> · 🥉 3° Lugar: <strong style="color:#d97706;">+1 PT/día</strong>.'
        },
        {
          num: 6,
          icono: '🧩',
          titulo: 'Aportar a la Comunidad',
          badge: '+1 PT por juego',
          descripcion: 'Creas dinámicas y desafíos para el grupo usando las plantillas web de Generadores de Desafíos (puedes crear varios durante el día). Si forman parte de una misión, solo te dan los puntos de dicha tarjeta de misión.'
        },
        {
          num: 7,
          icono: '🧠',
          titulo: 'Críptico del Día y 🧩 Trivia Geek',
          badge: 'Puntos diarios',
          descripcion: 'Adivina la palabra oculta del Críptico o responde correctamente la pregunta de Trivia Geek cada día con tu sesión iniciada y recibe puntos automáticos en tu cuenta.'
        },
        {
          num: 8,
          icono: '🕶️',
          titulo: 'DARKPOOL — Mercado Oculto',
          badge: 'Bote diario',
          descripcion: 'Apuesta escalones ocultos entre los 5 nodos durante las 5 rondas del día. Si al liquidar la Ronda 5 tu nodo queda en 1.º lugar, repartes el premio proporcionalmente según tus escalones aportados.'
        }
      ],
      sec_resta: '¿Cómo puedes perder puntos o frenar a los líderes?',
      resta_puntos: [
        {
          icono: '💥',
          titulo: 'Contraatacando (Caparazón Azul / Sabotaje)',
          badge: '-10 a -20 PTS',
          descripcion: 'Si vas perdiendo, puedes elegir ejecutar la misión secreta de sabotaje de tu tarjeta personal en WhatsApp. Si la cumples sin que te descubran, le descuentas de golpe el valor del día (-10 a -20 PTS) a <strong style="color:#fff;">TODOS los que estén estrictamente por encima de ti en el ranking</strong>. Los ataques de varios miembros se acumulan en cascada, concentrando el mayor castigo sobre los líderes de la cima.'
        },
        {
          icono: '🏎️',
          titulo: 'Apostar en el Arcade',
          badge: '-10 PTS de entrada',
          descripcion: 'Cada intento en la Carrera o la Pelea cuesta <strong style="color:#fff;">10 PTS</strong> de tu saldo. Es una inversión: arriesgas esos puntos para conquistar el podio y asegurar tu renta pasiva diaria.'
        },
        {
          icono: '🕶️',
          titulo: 'Apostar en DARKPOOL',
          badge: '5 a 30 PTS/escalón',
          descripcion: 'Cada ronda tiene un costo creciente por escalón (5, 10, 15, 20 y 30 PTS). Si el nodo al que apostaste no gana al cierre de la Ronda 5, pierdes los puntos invertidos en ese nodo.'
        }
      ],
      catch_up: {
        titulo: '¿Recién llegaste y están muy adelante en el ranking?',
        descripcion: 'Tranquilo: hay misiones diarias especiales que otorgan puntos extra si cumples los retos pero tu puntaje está lejos de los líderes del ranking global (por ejemplo, otorgando puntos extra fijos o doblando la puntuación a quienes estén bajo cierto umbral). Lo indica la tarjeta de las misiones.'
      },
      sec_req: 'Requisitos para Obtener Puntos',
      requisitos: [
        { num: 1, texto: '<strong style="color:var(--text);">Debes estar en el grupo de WhatsApp de Amigos Jugones</strong>, cumplir los desafíos y ganar puntos.' },
        { num: 2, texto: '<strong style="color:var(--text);">Debes enviarle a algún administrador capturas de pantalla</strong> de tus objetivos cumplidos para que registren tu puntuación (o enviarlas mediante el módulo web).' },
        { num: 3, texto: '<strong style="color:var(--text);">Hay algunos juegos en la web que te otorgan puntos automáticos</strong>, pero debes iniciar sesión para obtenerlos.' },
        { num: 4, texto: '<strong style="color:#fbbf24;">🛡️ Requisito de Activación:</strong> Para reclamar y validar los puntos de las Misiones (Grupal de 7 retos o Tarjeta Secreta), tu número debe tener un <strong>Nick activado en la página web</strong>. Los puntos de torneos BGA y actividad general se acumulan automáticamente a tu teléfono.' }
      ]
    },
    que_hacer: {
      banner: {
        iconos: '🧭 🎲 ✨',
        titulo: 'Guía de Actividades en la Web',
        descripcion: 'Conoce todo lo que puedes explorar, jugar, ganar y coordinar dentro de <strong>Amigos Jugones</strong>.'
      },
      sec1_title: '1. El Macrojuego (Camino a los 1000 Pts = Juego Físico Real)',
      sec1_badge: 'PREMIO REAL',
      sec1_items: [
        {
          icono: '📋',
          titulo: 'Misión del Día:',
          descripcion: 'Ver y descargar la tarjeta diaria con <strong>7 desafíos Todo o Nada</strong> para el grupo de WhatsApp <span style="color:#fbbf24; font-weight:700;">(+5, +10 o +15 PTS)</span>.'
        },
        {
          icono: '🤫',
          titulo: 'Misión Secreta:',
          descripcion: 'Abrir tu sobre confidencial diario para sumar puntos de forma individual o lanzar un <strong>sabotaje</strong> que descuenta puntos a todos los líderes que estén por encima de ti.'
        }
      ],
      sec2_title: '2. Juegos & Arcade Competitivo',
      sec2_badge: 'ZONA ARCADE',
      sec2_items: [
        {
          icono: '🏎️⚔️',
          titulo: 'Máquinas Arcade (Circuito Black 3D & Cyber Ninja):',
          descripcion: 'Apostar <span style="color:#f87171; font-weight:700;">10 PTS</span> por intento para competir en velocidad o reflejos y asegurar podio para cobrar <strong>renta pasiva diaria</strong> <span style="color:#34d399; font-weight:700;">(+3, +2 o +1 PTS/día)</span>.'
        },
        {
          icono: '🧩',
          titulo: '8 Generadores de Desafíos <span style="color:#34d399; font-weight:700;">(+1 PT c/u)</span>:',
          descripcion: 'Diseñar y exportar tarjetas de <strong>Trivia, Versus, Siluetas, Collages, Pistas, Puzzles, Pixel Art y Anagramas</strong> para compartir con el grupo.'
        },
        {
          icono: '🧠',
          titulo: 'Críptico del Día &amp; Trivia Geek:',
          descripcion: 'Desafíos diarios individuales para adivinar la palabra secreta o responder preguntas geek y sumar puntos automáticos.'
        },
        {
          icono: '🕶️',
          titulo: 'DARKPOOL (Mercado Oculto · 5 Rondas):',
          descripcion: 'Apuestas ciegas sobre 5 nodos con tendencias sin números y Eventos Globales sorpresa al cierre de cada ronda.'
        }
      ],
      sec3_title: '3. Actividades Comunitarias',
      sec3_badge: 'EN VIVO & SOCIAL',
      sec3_items: [
        { icono: '🏆', titulo: 'Torneos BGA:', descripcion: 'Inscribirte en torneos de mesa online oficiales <strong style="color:#34d399;">(+1 a +3 PTS)</strong>.' },
        { icono: '🎯', titulo: 'Radar Jugón:', descripcion: 'Publicar si estás disponible hoy para jugar, tus juegos y tu comuna.' },
        { icono: '🗳️', titulo: 'Encuestas Geek:', descripcion: 'Votar temas y dilemas lúdicos de la semana <strong style="color:#34d399;">(+1 PT instantáneo)</strong>.' },
        { icono: '📅', titulo: 'Juntas & Calendario:', descripcion: 'Convocatorias a partidas presenciales y cronograma del mes.' },
        { icono: '🛍️', titulo: 'Mercado Jugón:', descripcion: 'Comprar, vender o intercambiar juegos usados entre miembros.' },
        { icono: '👻', titulo: 'GhostRed (Live):', descripcion: 'Muro y actividad en vivo para ver qué está pasando en la comunidad ahora mismo.' }
      ],
      sec4_title: '4. Rankings & Premios Mensuales',
      sec4_badge: 'PODIOS',
      sec4_items: [
        { icono: '🥇', titulo: 'Ranking Principal:', descripcion: 'Seguir la carrera acumulada hacia la meta de los <strong>1000 PTS</strong>.' },
        { icono: '👑', titulo: 'Rankings Mensuales ("Los Mejores del Mes"):', descripcion: 'Competir mes a mes en Arcade y Actividades para ganar <strong>bonificaciones de puntos extra automáticos</strong>.' }
      ],
      btn_play: '¡Entendido, a Jugar! 🚀'
    }
  },

  en: {
    default_title: 'Information',
    btn_close: 'Got it',
    fallback_body: (id) => `
      <p>Coming soon: Detailed content for <strong>${id}</strong>.</p>
      <p>We are preparing the official information for version 2.5.</p>
    `,
    titles: {
      que_hacer: '🧭 What can you do on the website?',
      reglamento: '📜 Group Rules & Bylaws',
      terminos: '🛡 Terms & Conditions',
      puntos: '🎯 How to earn points in Amigos Jugones?',
      como_iniciar: '🔑 How to Sign In to Amigos Jugones',
      reglas_grupo: '📋 Group Rules & Recommendations'
    },
    reglas_grupo: {
      banner: {
        iconos: '🎲 🤝 😄',
        titulo: 'Amigos Jugones · Community',
        descripcion: 'A community where board games are the perfect excuse to connect awesome people.'
      },
      sec_reglas: 'Rules',
      reglas: [
        { num: 1, texto: 'The <strong>administration reserves the right of admission</strong>.' }
      ],
      sec_recom: 'Recommendations',
      recomendaciones: [
        { num: 1, icono: '📸', titulo: 'Share photos in the group', texto: 'of your games and activities — we love seeing your collections and sessions!' },
        { num: 2, icono: '🔕', titulo: 'Mute the WhatsApp group', texto: '— we are very active and notifications can get overwhelming otherwise.' },
        { num: 3, icono: '😌', titulo: 'If there are too many messages, don’t stress', texto: 'reading them all — we even have a <a href="ranking.html" onclick="closePopup()" style="color:#4ade80; font-weight:700;">📱 leaderboard for that</a>.' },
        { num: 4, icono: '🎉', titulo: 'Have fun without offending others', texto: '— we are a space for fun and mutual respect.' }
      ]
    },
    como_iniciar: {
      banner: {
        iconos: '🛡️ 🔑 🎲',
        titulo: 'Member Access',
        descripcion: '<strong style="color:var(--accent-light);">One-Time Authentication</strong> system: your browser remembers your account securely and permanently without asking for passwords every day.'
      },
      sec_pasos: 'Quick Step-by-Step',
      pasos: [
        {
          num: 1,
          titulo: 'Click the sign-in button',
          descripcion: 'In the side menu press <strong style="color:#c084fc;">🔑 Sign In (Member)</strong> (or automatically when voting in polls or playing in the arcade).'
        },
        {
          num: 2,
          titulo: 'Enter your 3 details',
          descripcion: `
            • 📱 <strong style="color:var(--text);">Phone:</strong> Your registered WhatsApp number (e.g. <code>+569...</code>).<br>
            • 🎮 <strong style="color:var(--text);">Nick:</strong> Your nickname in the group (e.g. <code>BLACK</code>).<br>
            • 🔑 <strong style="color:var(--text);">Weekly Key:</strong> The current keyword shared in the WhatsApp group.
          `
        },
        {
          num: 3,
          titulo: 'Press',
          descripcion: '<strong style="color:#34d399;">Verify &amp; Enter 🚀</strong>'
        }
      ],
      sec_beneficios: 'What unlocks in your account?',
      beneficios: [
        { icono: '🃏', titulo: 'Quest Cards (Group & Secret)', descripcion: 'Unlock the daily 7-challenge group card and draw your personal secret card of the day (members only).' },
        { icono: '🪙', titulo: 'Official Points Balance', descripcion: 'Visible in real time on your member card.' },
        { icono: '🗳️', titulo: 'Geek Poll Votes', descripcion: 'Earn +1 PT directly to your account every week.' },
        { icono: '🕹️', titulo: 'Arcade Minigames', descripcion: 'Wager <strong style="color:#f87171;">10 PTS</strong> per run to compete and secure daily passive income on the podium.' },
        { icono: '🧠', titulo: 'Daily Cryptic &amp; Geek Trivia', descripcion: 'Solve daily challenges to earn automatic points.' },
        { icono: '🕶️', titulo: 'DARKPOOL', descripcion: 'Submit hidden orders across the 5 daily rounds and compete for the winning node pot.' },
        { icono: '🏆', titulo: 'BGA Tournaments & Forms', descripcion: 'Instant unlocked access.' },
        { icono: '🟢', titulo: 'Live Presence', descripcion: 'Shows you online with the community.' }
      ],
      btn_account: (nick) => `👤 View My Account (${nick})`,
      btn_login: '🔑 Open Sign-In Modal'
    },
    puntos: {
      banner: {
        iconos: '🎯 📦 🏆',
        titulo: 'THE GRAND GOAL: 1000 POINTS',
        descripcion: 'The first player to reach <strong style="color:#fbbf24;">1000 official POINTS</strong> wins a <strong style="color:#38bdf8;">REAL PHYSICAL BOARD GAME</strong> straight to their collection.'
      },
      sec_sumar: 'How do you earn points?',
      como_sumar: [
        {
          num: 1,
          icono: '📋',
          titulo: 'Group Quest Card',
          badge: '+5 to +15 PTS',
          descripcion: `
            Every morning a card with 7 simple challenges is activated. Complete all 7 to earn the daily card points (rotating +5 to +15 PTS; everyone who completes it earns the exact same amount).<br>
            • <strong style="color:#34d399;">⚡ Activator Bonus (+3 PTS):</strong> Anyone can grab the card from the website and post it in the WhatsApp group. The first to do so earns <strong>+3 PTS</strong> by sending proof.<br>
            • <strong style="color:#f87171;">⚠️ Activation Rule:</strong> If the card is not posted in the group, <em>nobody can earn points that day</em>.<br>
            <span style="color:#f59e0b; font-weight:600;">Important! You must complete all 7 challenges to claim the card points ("All or Nothing").</span>
          `
        },
        {
          num: 2,
          icono: '🤫',
          titulo: 'Secret Quest Card',
          badge: '+5 to +15 PTS',
          descripcion: 'Visit the site and draw your personal card of the day. Complete your own challenge (Positive Path), send proof and earn +5 to +15 PTS (challenges differ, but the daily reward is identical for everyone who succeeds).'
        },
        {
          num: 3,
          icono: '🗳️',
          titulo: 'Vote in Geek Polls',
          badge: '+1 PT',
          descripcion: 'Vote for your favorite game, movie or character in the weekly poll and earn +1 point instantly.'
        },
        {
          num: 4,
          icono: '🏆',
          titulo: 'Official Board Game Arena (BGA) Tournaments',
          badge: '',
          descripcion: '• <strong style="color:#34d399;">+1 POINT</strong> just for participating.<br>• Podium: 🥇 1st Place <strong style="color:#fbbf24;">+3 PTS</strong> | 🥈 2nd Place <strong style="color:#94a3b8;">+2 PTS</strong> | 🥉 3rd Place <strong style="color:#d97706;">+1 PT</strong>.'
        },
        {
          num: 5,
          icono: '🕹️',
          titulo: 'Arcade Passive Income',
          badge: '+1 to +3 PTS daily',
          descripcion: 'Set a record and stay in the Top 3 of the Race or Cyber Ninja to collect automatic daily points while holding your podium spot:<br>🥇 1st Place: <strong style="color:#fbbf24;">+3 PTS/day</strong> · 🥈 2nd Place: <strong style="color:#94a3b8;">+2 PTS/day</strong> · 🥉 3rd Place: <strong style="color:#d97706;">+1 PT/day</strong>.'
        },
        {
          num: 6,
          icono: '🧩',
          titulo: 'Community Contribution',
          badge: '+1 PT per game',
          descripcion: 'Create dynamics and challenges for the group using the web Challenge Generators (you can create multiple per day). If they are part of a quest, they only grant that quest card’s points.'
        },
        {
          num: 7,
          icono: '🧠',
          titulo: 'Daily Cryptic &amp; 🧩 Geek Trivia',
          badge: 'Daily points',
          descripcion: 'Guess the hidden Cryptic word or answer the daily Geek Trivia question while signed in to receive automatic points.'
        },
        {
          num: 8,
          icono: '🕶️',
          titulo: 'DARKPOOL — Hidden Market',
          badge: 'Daily pot',
          descripcion: 'Place hidden tier bets across the 5 nodes during the 5 daily rounds. If your node finishes 1st at the end of Round 5, you split the prize pool proportionally to your contributed tiers.'
        }
      ],
      sec_resta: 'How can you lose points or slow down leaders?',
      resta_puntos: [
        {
          icono: '💥',
          titulo: 'Counterattack (Blue Shell / Sabotage)',
          badge: '-10 to -20 PTS',
          descripcion: 'If you are behind, you can choose to execute the secret sabotage mission on your personal card in WhatsApp. If you succeed without getting caught, you deduct the daily value (-10 to -20 PTS) from <strong style="color:#fff;">EVERYONE strictly above you in the leaderboard</strong>. Multiple attacks stack in cascade, hitting top leaders the hardest.'
        },
        {
          icono: '🏎️',
          titulo: 'Arcade Entry Wager',
          badge: '-10 PTS per run',
          descripcion: 'Each attempt in the Race or Cyber Ninja costs <strong style="color:#fff;">10 PTS</strong> from your balance. It’s an investment: you risk those points to claim the podium and secure daily passive income.'
        },
        {
          icono: '🕶️',
          titulo: 'DARKPOOL Wagers',
          badge: '5 to 30 PTS/tier',
          descripcion: 'Each round has an increasing cost per tier (5, 10, 15, 20, and 30 PTS). If the node you backed does not win at the end of Round 5, you lose the points invested in that node.'
        }
      ],
      catch_up: {
        titulo: 'Just joined and others are far ahead in the ranking?',
        descripcion: 'No worries: special daily quests grant bonus points if you complete the challenges while your score is far behind the global leaders (e.g. flat bonus points or double points below a threshold). It’s shown right on the quest card.'
      },
      sec_req: 'Requirements to Earn Points',
      requisitos: [
        { num: 1, texto: '<strong style="color:var(--text);">You must be in the Amigos Jugones WhatsApp group</strong> to complete challenges and earn points.' },
        { num: 2, texto: '<strong style="color:var(--text);">Send screenshots to an admin</strong> of your completed objectives so they can record your score (or submit them via the web module).' },
        { num: 3, texto: '<strong style="color:var(--text);">Some web games grant automatic points</strong>, but you must be signed in to receive them.' },
        { num: 4, texto: '<strong style="color:#fbbf24;">🛡️ Activation Requirement:</strong> To claim and validate Quest points (7-challenge Group Card or Secret Card), your phone number must have an <strong>activated Nick on the website</strong>. BGA tournament and general activity points accumulate automatically to your phone.' }
      ]
    },
    que_hacer: {
      banner: {
        iconos: '🧭 🎲 ✨',
        titulo: 'Website Activity Guide',
        descripcion: 'Discover everything you can explore, play, earn, and coordinate inside <strong>Amigos Jugones</strong>.'
      },
      sec1_title: '1. The Macrogame (Road to 1000 Pts = Real Physical Game)',
      sec1_badge: 'REAL PRIZE',
      sec1_items: [
        {
          icono: '📋',
          titulo: 'Daily Quest:',
          descripcion: 'View and download the daily card with <strong>7 All-or-Nothing challenges</strong> for the WhatsApp group <span style="color:#fbbf24; font-weight:700;">(+5, +10 or +15 PTS)</span>.'
        },
        {
          icono: '🤫',
          titulo: 'Secret Quest:',
          descripcion: 'Open your daily confidential envelope to earn points individually or launch a <strong>sabotage</strong> that deducts points from all leaders above you.'
        }
      ],
      sec2_title: '2. Games & Competitive Arcade',
      sec2_badge: 'ARCADE ZONE',
      sec2_items: [
        {
          icono: '🏎️⚔️',
          titulo: 'Arcade Machines (Circuito Black 3D & Cyber Ninja):',
          descripcion: 'Wager <span style="color:#f87171; font-weight:700;">10 PTS</span> per run to compete in speed or reflexes and secure a podium spot for <strong>daily passive income</strong> <span style="color:#34d399; font-weight:700;">(+3, +2 or +1 PTS/day)</span>.'
        },
        {
          icono: '🧩',
          titulo: '8 Challenge Generators <span style="color:#34d399; font-weight:700;">(+1 PT each)</span>:',
          descripcion: 'Design and export cards for <strong>Trivia, Versus, Silhouettes, Collages, Clues, Puzzles, Pixel Art, and Anagrams</strong> to share with the group.'
        },
        {
          icono: '🧠',
          titulo: 'Daily Cryptic &amp; Geek Trivia:',
          descripcion: 'Daily solo challenges to guess the secret word or answer geek questions and earn automatic points.'
        },
        {
          icono: '🕶️',
          titulo: 'DARKPOOL (Hidden Market · 5 Rounds):',
          descripcion: 'Blind wagers across 5 nodes with numberless trends and surprise Global Events at the end of each round.'
        }
      ],
      sec3_title: '3. Community Activities',
      sec3_badge: 'LIVE & SOCIAL',
      sec3_items: [
        { icono: '🏆', titulo: 'BGA Tournaments:', descripcion: 'Register in official online board game tournaments <strong style="color:#34d399;">(+1 to +3 PTS)</strong>.' },
        { icono: '🎯', titulo: 'Player Radar:', descripcion: 'Post if you are available to play today, your games, and your neighborhood.' },
        { icono: '🗳️', titulo: 'Geek Polls:', descripcion: 'Vote on weekly gaming topics and dilemmas <strong style="color:#34d399;">(+1 instant PT)</strong>.' },
        { icono: '📅', titulo: 'Meetups & Calendar:', descripcion: 'In-person game night invites and monthly schedule.' },
        { icono: '🛍️', titulo: 'Marketplace:', descripcion: 'Buy, sell, or trade used board games among members.' },
        { icono: '👻', titulo: 'GhostRed (Live):', descripcion: 'Live feed and activity wall to see what is happening in the community right now.' }
      ],
      sec4_title: '4. Leaderboards & Monthly Prizes',
      sec4_badge: 'PODIUMS',
      sec4_items: [
        { icono: '🥇', titulo: 'Main Leaderboard:', descripcion: 'Track the cumulative race toward the <strong>1000 PTS</strong> goal.' },
        { icono: '👑', titulo: 'Monthly Rankings ("Best of the Month"):', descripcion: 'Compete month to month in Arcade and Activities to win <strong>automatic bonus point rewards</strong>.' }
      ],
      btn_play: 'Got it, Let’s Play! 🚀'
    }
  }
};

function renderReglasGrupoHtml(d, labels) {
  const banner = d.banner || {};
  const reglas = d.reglas || [];
  const recom = d.recomendaciones || [];

  const reglasHtml = reglas.map(r => `
    <div style="background:rgba(0,0,0,0.25); padding:10px 12px; border-radius:8px; border-left:3px solid #f87171; display:flex; gap:10px; align-items:flex-start;">
      <span style="color:#f87171; font-weight:800; font-size:1rem; flex-shrink:0;">${r.num || ''}.</span>
      <span style="color:var(--text); line-height:1.5;">${r.texto}</span>
    </div>
  `).join('');

  const recomHtml = recom.map(rec => `
    <div style="background:rgba(0,0,0,0.25); padding:10px 12px; border-radius:8px; border-left:3px solid #60a5fa; display:flex; gap:10px; align-items:flex-start;">
      <span style="color:#60a5fa; font-weight:800; flex-shrink:0;">${rec.num || ''}.</span>
      <span style="color:var(--text-dim); line-height:1.5;">${rec.icono || ''} <strong style="color:var(--text);">${rec.titulo}</strong> ${rec.texto}</span>
    </div>
  `).join('');

  return `
    <div style="display:flex; flex-direction:column; gap:18px;">
      <div style="background:linear-gradient(135deg,rgba(34,197,94,0.18),rgba(16,185,129,0.1)); border:1px solid rgba(74,222,128,0.35); border-radius:12px; padding:18px; text-align:center;">
        <div style="font-size:1.9rem; margin-bottom:8px;">${banner.iconos || '🎲 🤝 😄'}</div>
        <div style="font-size:1.1rem; font-weight:800; color:#4ade80; text-transform:uppercase; letter-spacing:0.5px;">${banner.titulo || labels.banner.titulo}</div>
        <p style="margin:8px 0 0; color:var(--text-dim); font-size:0.88rem; line-height:1.5;">${banner.descripcion || ''}</p>
      </div>

      <div style="background:rgba(239,68,68,0.07); border:1px solid rgba(239,68,68,0.25); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; font-weight:800; color:#f87171; font-size:0.95rem; text-transform:uppercase;">
          <span>⚖️</span> ${d.sec_reglas || labels.sec_reglas}
        </div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem;">
          ${reglasHtml}
        </div>
      </div>

      <div style="background:rgba(59,130,246,0.07); border:1px solid rgba(59,130,246,0.25); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; font-weight:800; color:#60a5fa; font-size:0.95rem; text-transform:uppercase;">
          <span>💡</span> ${d.sec_recom || labels.sec_recom}
        </div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem;">
          ${recomHtml}
        </div>
      </div>
    </div>
  `;
}

function renderComoIniciarHtml(d, labels) {
  const banner = d.banner || {};
  const pasos = d.pasos || [];
  const beneficios = d.beneficios || [];

  const pasosHtml = pasos.map(p => `
    <div style="background: rgba(0,0,0,0.25); padding: 10px 12px; border-radius: 8px; border-left: 3px solid #a855f7;">
      <strong style="color:var(--text);">${p.num}. ${p.titulo}:</strong><br>
      <span style="color:var(--text-dim);">${p.descripcion}</span>
    </div>
  `).join('');

  const beneficiosHtml = beneficios.map(b => `
    <div>${b.icono || '✨'} <strong style="color:var(--text);">${b.titulo}:</strong> ${b.descripcion}</div>
  `).join('');

  const isAuth = window.AuthManager && window.AuthManager.isAuthenticated();
  const btnText = isAuth
    ? labels.btn_account(window.AuthManager.getNick())
    : labels.btn_login;

  return `
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div style="background: linear-gradient(135deg, rgba(124, 58, 237, 0.2), rgba(236, 72, 153, 0.15)); border: 1px solid rgba(168, 85, 247, 0.4); border-radius: 12px; padding: 16px; text-align: center;">
        <div style="font-size: 1.8rem; margin-bottom: 6px;">${banner.iconos || '🛡️ 🔑 🎲'}</div>
        <div style="font-size: 1.15rem; font-weight: 800; color: var(--accent-light); text-transform: uppercase; letter-spacing: 0.5px;">${banner.titulo || labels.banner.titulo}</div>
        <p style="margin: 8px 0 0 0; color: var(--text); font-size: 0.92rem; line-height: 1.5;">
          ${banner.descripcion || ''}
        </p>
      </div>

      <div style="background: rgba(168, 85, 247, 0.08); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 12px; padding: 16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 12px; font-weight: 800; color: #c084fc; font-size: 0.95rem; text-transform: uppercase;">
          <span>📋</span> ${d.sec_pasos || labels.sec_pasos}
        </div>
        <div style="display: flex; flex-direction: column; gap: 10px; font-size: 0.88rem; line-height: 1.5;">
          ${pasosHtml}
        </div>
      </div>

      <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 12px; padding: 16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 10px; font-weight: 800; color: #34d399; font-size: 0.95rem; text-transform: uppercase;">
          <span>✨</span> ${d.sec_beneficios || labels.sec_beneficios}
        </div>
        <div style="display: flex; flex-direction: column; gap: 6px; font-size: 0.85rem; color: var(--text-dim); line-height: 1.45;">
          ${beneficiosHtml}
        </div>
      </div>

      <div style="text-align: center; margin-top: 6px;">
        <button onclick="closePopup(); if(window.AuthManager) window.AuthManager.showModal();" class="arcade-start-btn" style="padding: 12px 24px; font-size: 0.9rem; font-weight: 800; background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; border: none; border-radius: var(--radius-sm); cursor: pointer; letter-spacing: 0.5px; text-transform: uppercase; box-shadow: 0 4px 18px rgba(124, 58, 237, 0.35);">
          ${btnText}
        </button>
      </div>
    </div>
  `;
}

function renderPuntosHtml(d, labels) {
  const banner = d.banner || {};
  const comoSumar = d.como_sumar || [];
  const restaPuntos = d.resta_puntos || [];
  const catchUp = d.catch_up || {};
  const requisitos = d.requisitos || [];

  const sumarHtml = comoSumar.map(s => `
    <div style="background: rgba(0,0,0,0.25); padding: 10px 12px; border-radius: 8px; border-left: 3px solid #34d399;">
      <strong style="color:var(--text);">${s.num ? s.num + '. ' : ''}${s.icono || ''} ${s.titulo}${s.badge ? ' (<span style="color:#34d399;">' + s.badge + '</span>)' : ''}:</strong><br>
      <span style="color:var(--text-dim);">${s.descripcion}</span>
    </div>
  `).join('');

  const restaHtml = restaPuntos.map(r => `
    <div style="background: rgba(0,0,0,0.25); padding: 10px 12px; border-radius: 8px; border-left: 3px solid #f87171;">
      <strong style="color:var(--text);">${r.icono || ''} ${r.titulo}${r.badge ? ' (<span style="color:#f87171;">' + r.badge + '</span>)' : ''}:</strong><br>
      <span style="color:var(--text-dim);">${r.descripcion}</span>
    </div>
  `).join('');

  const reqHtml = requisitos.map(rq => `
    <div style="display:flex; gap:8px; align-items:flex-start;">
      <span style="color:#fbbf24; font-weight:bold;">${rq.num || '•'}.</span>
      <span>${rq.texto}</span>
    </div>
  `).join('');

  return `
    <div style="display:flex; flex-direction:column; gap:18px;">
      <div style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(239, 68, 68, 0.15)); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 16px; text-align: center;">
        <div style="font-size: 1.8rem; margin-bottom: 6px;">${banner.iconos || '🎯 📦 🏆'}</div>
        <div style="font-size: 1.15rem; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 0.5px;">${banner.titulo || labels.banner.titulo}</div>
        <p style="margin: 8px 0 0 0; color: var(--text); font-size: 0.95rem; line-height: 1.5;">
          ${banner.descripcion || ''}
        </p>
      </div>

      <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 12px; padding: 16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 12px; font-weight: 800; color: #34d399; font-size: 1rem; text-transform: uppercase;">
          <span>🟢</span> ${d.sec_sumar || labels.sec_sumar}
        </div>
        <div style="display: flex; flex-direction: column; gap: 12px; font-size: 0.88rem; line-height: 1.5;">
          ${sumarHtml}
        </div>
      </div>

      <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 12px; padding: 16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 12px; font-weight: 800; color: #f87171; font-size: 1rem; text-transform: uppercase;">
          <span>🔴</span> ${d.sec_resta || labels.sec_resta}
        </div>
        <div style="display: flex; flex-direction: column; gap: 12px; font-size: 0.88rem; line-height: 1.5;">
          ${restaHtml}
        </div>
      </div>

      <div style="background: rgba(147, 51, 234, 0.08); border: 1px solid rgba(147, 51, 234, 0.25); border-radius: 12px; padding: 14px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 8px; font-weight: 800; color: #c084fc; font-size: 0.95rem; text-transform: uppercase;">
          <span>⚡</span> ${catchUp.titulo || labels.catch_up.titulo}
        </div>
        <p style="margin: 0; color: var(--text-dim); font-size: 0.85rem; line-height: 1.5;">
          ${catchUp.descripcion || ''}
        </p>
      </div>

      <div style="background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px; padding: 16px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom: 10px; font-weight: 800; color: #fbbf24; font-size: 0.95rem; text-transform: uppercase;">
          <span>📌</span> ${d.sec_req || labels.sec_req}
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px; font-size: 0.85rem; color: var(--text-dim);">
          ${reqHtml}
        </div>
      </div>
    </div>
  `;
}

function renderQueHacerHtml(d) {
  const renderCardBlock = (items, borderColor) => items.map(it => `
    <div style="background:rgba(0,0,0,0.3); padding:10px 12px; border-radius:8px; border-left:3px solid ${borderColor};">
      <strong style="color:var(--text); display:flex; align-items:center; gap:6px; margin-bottom:2px;">
        <span>${it.icono}</span> ${it.titulo}
      </strong>
      <span style="color:var(--text-dim);">${it.descripcion}</span>
    </div>
  `).join('');

  const sec3Html = d.sec3_items.map(it => `
    <div style="background:rgba(0,0,0,0.3); padding:8px 12px; border-radius:8px; border-left:3px solid #10b981;">
      ${it.icono} <strong style="color:var(--text);">${it.titulo}</strong> <span style="color:var(--text-dim);">${it.descripcion}</span>
    </div>
  `).join('');

  return `
    <div style="display:flex; flex-direction:column; gap:18px;">
      <div style="background:linear-gradient(135deg, rgba(124, 58, 237, 0.22) 0%, rgba(6, 182, 212, 0.18) 50%, rgba(236, 72, 153, 0.18) 100%); border:1px solid rgba(168, 85, 247, 0.45); border-radius:14px; padding:18px 20px; text-align:center; position:relative; overflow:hidden;">
        <div style="font-size:2rem; margin-bottom:6px;">${d.banner.iconos}</div>
        <div style="font-size:1.15rem; font-weight:900; background:linear-gradient(90deg, #a78bfa, #38bdf8, #f472b6); -webkit-background-clip:text; -webkit-text-fill-color:transparent; text-transform:uppercase; letter-spacing:0.5px;">
          ${d.banner.titulo}
        </div>
        <p style="margin:8px 0 0; color:var(--text); font-size:0.9rem; line-height:1.5;">
          ${d.banner.descripcion}
        </p>
      </div>

      <div style="background:rgba(245, 158, 11, 0.08); border:1px solid rgba(245, 158, 11, 0.35); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
          <div style="display:flex; align-items:center; gap:8px; font-weight:900; color:#fbbf24; font-size:0.95rem; text-transform:uppercase;">
            <span>🎯</span> ${d.sec1_title}
          </div>
          <span class="badge" style="background:rgba(245, 158, 11, 0.2); color:#fbbf24; border:1px solid #fbbf24; font-size:0.68rem; font-weight:800;">${d.sec1_badge}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem; line-height:1.5;">
          ${renderCardBlock(d.sec1_items, '#fbbf24')}
        </div>
      </div>

      <div style="background:rgba(124, 58, 237, 0.08); border:1px solid rgba(168, 85, 247, 0.35); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
          <div style="display:flex; align-items:center; gap:8px; font-weight:900; color:#c084fc; font-size:0.95rem; text-transform:uppercase;">
            <span>🕹️</span> ${d.sec2_title}
          </div>
          <span class="badge" style="background:rgba(124, 58, 237, 0.2); color:#c084fc; border:1px solid #c084fc; font-size:0.68rem; font-weight:800;">${d.sec2_badge}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem; line-height:1.5;">
          ${renderCardBlock(d.sec2_items, '#a855f7')}
        </div>
      </div>

      <div style="background:rgba(16, 185, 129, 0.08); border:1px solid rgba(16, 185, 129, 0.35); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
          <div style="display:flex; align-items:center; gap:8px; font-weight:900; color:#34d399; font-size:0.95rem; text-transform:uppercase;">
            <span>🤝</span> ${d.sec3_title}
          </div>
          <span class="badge" style="background:rgba(16, 185, 129, 0.2); color:#34d399; border:1px solid #34d399; font-size:0.68rem; font-weight:800;">${d.sec3_badge}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; font-size:0.88rem; line-height:1.5;">
          ${sec3Html}
        </div>
      </div>

      <div style="background:rgba(236, 72, 153, 0.08); border:1px solid rgba(236, 72, 153, 0.35); border-radius:12px; padding:16px;">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap; gap:6px;">
          <div style="display:flex; align-items:center; gap:8px; font-weight:900; color:#f472b6; font-size:0.95rem; text-transform:uppercase;">
            <span>📊</span> ${d.sec4_title}
          </div>
          <span class="badge" style="background:rgba(236, 72, 153, 0.2); color:#f472b6; border:1px solid #f472b6; font-size:0.68rem; font-weight:800;">${d.sec4_badge}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem; line-height:1.5;">
          ${renderCardBlock(d.sec4_items, '#ec4899')}
        </div>
      </div>

      <div style="text-align:center; margin-top:6px;">
        <button onclick="closePopup()" class="arcade-start-btn" style="padding:10px 24px; font-size:0.85rem; font-weight:800; background:linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color:white; border:none; border-radius:var(--radius-sm); cursor:pointer; letter-spacing:0.5px; text-transform:uppercase; box-shadow:0 4px 18px rgba(124, 58, 237, 0.35);">
          ${d.btn_play}
        </button>
      </div>
    </div>
  `;
}

/**
 * Renderizador dinámico de Popups desde documentos.json (CMS de Google Sheets / Lunara)
 */
function renderPopupFromDocumentos(id, doc) {
  if (!doc) return '';
  const lang = getPopupLang();
  const dict = POPUP_I18N[lang] || POPUP_I18N.es;

  if (id === 'reglas_grupo') return renderReglasGrupoHtml(doc, dict.reglas_grupo);
  if (id === 'como_iniciar') return renderComoIniciarHtml(doc, dict.como_iniciar);
  if (id === 'puntos') return renderPuntosHtml(doc, dict.puntos);
  return '';
}

/**
 * Sistema de Popups para Links Legales/Mansión
 */
function openPopup(id) {
  const lang = getPopupLang();
  const dict = POPUP_I18N[lang] || POPUP_I18N.es;
  const titles = dict.titles;

  let customContent = '';

  // 1. Intento dinámico desde documentos.json (CMS en español; en inglés usamos el diccionario EN)
  if (lang === 'es' && App.data && App.data.documentos) {
    const docKey = (id === 'puntos') ? 'como_ganar_puntos' : id;
    if (App.data.documentos[docKey]) {
      customContent = renderPopupFromDocumentos(id, App.data.documentos[docKey]);
    }
  }

  // 2. Templates i18n (ES / EN)
  if (!customContent) {
    if (id === 'reglas_grupo') {
      customContent = renderReglasGrupoHtml(dict.reglas_grupo, dict.reglas_grupo);
    } else if (id === 'como_iniciar') {
      customContent = renderComoIniciarHtml(dict.como_iniciar, dict.como_iniciar);
    } else if (id === 'puntos') {
      customContent = renderPuntosHtml(dict.puntos, dict.puntos);
    } else if (id === 'que_hacer') {
      customContent = renderQueHacerHtml(dict.que_hacer);
    } else if ((id === 'reglamento' || id === 'terminos') && App.data && App.data.reglamento_terminos) {
      const list = App.data.reglamento_terminos[id] || [];
      if (list.length > 0) {
        customContent = list.map(item => {
          const text = item.trim();
          if (text === text.toUpperCase() && text.length > 2 && /[A-Z]/.test(text) && !/^\d/.test(text)) {
            return `<h3 style="color:var(--accent-light); margin-top:24px; margin-bottom:12px; font-size:1.15rem; text-transform:uppercase;">${escapeHtml(text)}</h3>`;
          } else if (/^\d/.test(text)) {
            return `<p style="margin-left:12px; margin-bottom:14px; line-height:1.6; color:var(--text);">${escapeHtml(text)}</p>`;
          } else {
            return `<p style="margin-bottom:14px; line-height:1.6; color:var(--text-dim);">${escapeHtml(text)}</p>`;
          }
        }).join('');
      }
    }
  }

  // Fallback si no hay data de sheets por x motivo
  if (!customContent) {
    customContent = dict.fallback_body(id);
  }

  const modalHtml = `
    <div id="global-popup" class="modal-overlay fade-in" style="display:flex; position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:9999; align-items:center; justify-content:center; backdrop-filter:blur(10px);">
      <div class="card glow" style="width:90%; max-width:${['puntos', 'que_hacer'].includes(id) ? '680px' : '600px'}; max-height:85vh; overflow-y:auto; position:relative; padding:30px; border-color:var(--primary);">
        <button onclick="closePopup()" style="position:absolute; top:15px; right:15px; background:none; border:none; color:white; font-size:1.5rem; cursor:pointer; opacity:0.6;">✕</button>
        <h2 style="margin-top:0; color:var(--primary-light); font-size:1.35rem;">${titles[id] || dict.default_title}</h2>
        <div style="margin-top:20px; text-align:left;">
          ${customContent}
        </div>
        <div style="margin-top:30px; text-align:right;">
          <button class="tab-btn active" onclick="closePopup()">${dict.btn_close}</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closePopup() {
  const p = document.getElementById('global-popup');
  if (p) p.remove();
}

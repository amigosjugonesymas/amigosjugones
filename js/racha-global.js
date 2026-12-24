/* === Amigos Jugones — racha-global.js === */
(function () {
    function apiUrl(path) {
        if (window.AJ_CONFIG && typeof window.AJ_CONFIG.apiUrl === 'function') {
            return window.AJ_CONFIG.apiUrl(path);
        }
        return path;
    }

    function esc(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function mostrarAvisoLogros(logros) {
        if (!Array.isArray(logros) || logros.length === 0) return;
        const aviso = document.createElement('div');
        aviso.style.cssText = [
            'position:fixed',
            'top:20px',
            'right:20px',
            'max-width:340px',
            'background:linear-gradient(135deg,#1a102b,#0f0a1a)',
            'border:1px solid #f59e0b',
            'color:#fde68a',
            'padding:14px 18px',
            'border-radius:12px',
            'z-index:10000',
            'box-shadow:0 8px 28px rgba(0,0,0,0.65)',
            'font-family:Outfit,sans-serif',
            'font-size:0.9rem',
            'line-height:1.4'
        ].join(';');
        const texto = logros.map(l => `${esc(l.emoji || '🏆')} <strong>${esc(l.nombre)}</strong> (+${Number(l.bonus_puntos || 0)} PTS)`).join('<br>');
        aviso.innerHTML = `<div style="font-weight:800;color:#fbbf24;margin-bottom:4px;">🔥 ¡Logro de Racha Global!</div>${texto}`;
        document.body.appendChild(aviso);
        setTimeout(() => aviso.remove(), 6000);
    }

    window.registrarRachaGlobal = function (juego) {
        const nick = (window.AuthManager && typeof window.AuthManager.getNick === 'function')
            ? (window.AuthManager.getNick() || '').trim()
            : '';
        if (!nick) return Promise.resolve(null);

        return fetch(apiUrl('/api/racha_global/registrar'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nick, juego })
        })
            .then(res => res.json())
            .then(data => {
                if (data && data.ok) {
                    if (Array.isArray(data.nuevos_logros) && data.nuevos_logros.length > 0) {
                        mostrarAvisoLogros(data.nuevos_logros);
                    }
                    if (document.getElementById('racha-global-widget') && window.refreshRachaGlobal) {
                        window.refreshRachaGlobal('racha-global-widget');
                    }
                }
                return data;
            })
            .catch(err => {
                console.warn('[RachaGlobal] Error registrando actividad:', err);
                return null;
            });
    };

    window.refreshRachaGlobal = function (containerId = 'racha-global-widget') {
        const widget = document.getElementById(containerId);
        if (!widget) return;

        const nick = (window.AuthManager && typeof window.AuthManager.getNick === 'function')
            ? (window.AuthManager.getNick() || '').trim()
            : '';

        if (!nick) {
            widget.innerHTML = `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:12px;background:rgba(15,12,28,0.85);border:1px solid rgba(249,115,22,0.35);">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <span style="font-size:1.35rem;">🔥</span>
                            <div>
                                <div style="font-weight:800;font-size:0.92rem;color:#fed7aa;">Racha Global Diaria</div>
                                <div style="font-size:0.72rem;color:#94a3b8;">Inicia sesión y completa los juegos diarios para ganar medallas y puntos.</div>
                            </div>
                        </div>
                        <button type="button" onclick="window.AuthManager && AuthManager.showModal && AuthManager.showModal()" style="padding:7px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;font-weight:700;font-size:0.8rem;cursor:pointer;">Iniciar sesión</button>
                    </div>`;
            return;
        }

        if (false && containerId === 'racha-sidebar-badge') {
            widget.innerHTML = `
                    <div style="padding:7px 9px;border-radius:8px;background:rgba(249,115,22,0.12);border:1px solid ${hoy.completado ? 'rgba(34,197,94,0.45)' : 'rgba(249,115,22,0.35)'};display:flex;align-items:center;justify-content:space-between;gap:6px;">
                        <div style="display:flex;align-items:center;gap:5px;font-size:0.74rem;font-weight:800;color:#fed7aa;">
                            <span>🔥</span>
                            <span>${dias}d</span>
                            <span style="font-size:0.68rem;color:#94a3b8;font-weight:700;">(${hechos}/3 hoy)</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:3px;font-size:0.68rem;">
                            <a href="criptico.html" title="Críptico" style="text-decoration:none;">${hoy.criptico ? '✅' : '⬜'}</a>
                            <a href="trivia.html" title="Trivia" style="text-decoration:none;">${hoy.trivia ? '✅' : '⬜'}</a>
                            <a href="darkpool.html" title="Darkpool" style="text-decoration:none;">${hoy.darkpool ? '✅' : '⬜'}</a>
                            <button type="button" onclick="window.descargarTarjetaRachaGlobal && window.descargarTarjetaRachaGlobal()" title="Descargar imagen WhatsApp" style="background:none;border:none;cursor:pointer;padding:0 0 0 3px;font-size:0.75rem;">📸</button>
                        </div>
                    </div>`;
            return;
        }

        const cacheKey = 'racha_global_data_' + nick;
        const renderRachaUI = (data) => {
            if (!data || !data.ok) {
                widget.innerHTML = '';
                return;
            }
            const dias = Number(data.racha_actual || 0);
            const maxDias = Number(data.racha_maxima || 0);
            const hoy = data.hoy || {};
            const activos = (Array.isArray(data.juegos_activos) && data.juegos_activos.length)
                ? data.juegos_activos
                : ['criptico', 'trivia', 'darkpool'];
            const catalogoJuegos = [
                { id: 'criptico', ok: !!hoy.criptico, href: 'criptico.html', label: 'Críptico' },
                { id: 'trivia', ok: !!hoy.trivia, href: 'trivia.html', label: 'Trivia' },
                { id: 'darkpool', ok: !!hoy.darkpool, href: 'darkpool.html', label: 'Darkpool' }
            ].filter(j => activos.includes(j.id));
            const hechos = catalogoJuegos.filter(j => j.ok).length;
            const totalReq = catalogoJuegos.length || 1;

            if (containerId === 'racha-sidebar-badge') {
                const miniLinks = catalogoJuegos.map(j =>
                    `<a href="${j.href}" title="${j.label}" style="text-decoration:none;">${j.ok ? '✅' : '⬜'}</a>`
                ).join('');
                widget.innerHTML = `
                    <div style="padding:7px 9px;border-radius:8px;background:rgba(249,115,22,0.12);border:1px solid ${hoy.completado ? 'rgba(34,197,94,0.45)' : 'rgba(249,115,22,0.35)'};display:flex;align-items:center;justify-content:space-between;gap:6px;">
                        <div style="display:flex;align-items:center;gap:5px;font-size:0.74rem;font-weight:800;color:#fed7aa;">
                            <span>🔥</span>
                            <span>${dias}d</span>
                            <span style="font-size:0.68rem;color:#94a3b8;font-weight:700;">(${hechos}/${totalReq} hoy)</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:3px;font-size:0.68rem;">
                            ${miniLinks}
                            <button type="button" onclick="window.descargarTarjetaRachaGlobal && window.descargarTarjetaRachaGlobal()" title="Descargar imagen WhatsApp" style="background:none;border:none;cursor:pointer;padding:0 0 0 3px;font-size:0.75rem;">📸</button>
                        </div>
                    </div>`;
                return;
            }

            // ── Render COMPACTO para la Columna A del Inicio (justo encima de las tarjetas) ──
            if (containerId === 'racha-global-widget') {
                const hitosC = Array.isArray(data.hitos) ? data.hitos : [];
                const proxC = data.proximo_hito || null;
                let pctC = 100;
                let metaC = '¡Hitos completos!';
                if (proxC && proxC.meta_valor > 0) {
                    pctC = Math.min(100, Math.round((dias / proxC.meta_valor) * 100));
                    metaC = `${esc(proxC.emoji || '🏆')} ${esc(proxC.nombre)} (${dias}/${proxC.meta_valor}d · +${Number(proxC.bonus_puntos || 0)} PTS)`;
                }
                const chipsC = catalogoJuegos.map(j => `<a href="${j.href}" title="${j.label}" style="display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border-radius:999px;font-size:0.68rem;font-weight:700;text-decoration:none;border:1px solid ${j.ok ? 'rgba(34,197,94,0.5)' : 'rgba(148,163,184,0.28)'};background:${j.ok ? 'rgba(34,197,94,0.16)' : 'rgba(30,41,59,0.55)'};color:${j.ok ? '#86efac' : '#cbd5e1'};"><span>${j.ok ? '✅' : '⬜'}</span><span>${j.label}</span></a>`).join('');
                const hitosChipsC = hitosC.map(h => `<span title="${esc(h.nombre)} (+${Number(h.bonus_puntos || 0)} PTS)" style="display:inline-flex;align-items:center;gap:2px;padding:1px 5px;border-radius:6px;font-size:0.63rem;font-weight:700;border:1px solid ${h.desbloqueada ? 'rgba(250,204,21,0.55)' : 'rgba(148,163,184,0.2)'};background:${h.desbloqueada ? 'rgba(250,204,21,0.14)' : 'rgba(15,23,42,0.5)'};color:${h.desbloqueada ? '#fde047' : '#64748b'};">${esc(h.emoji || '🏅')}${Number(h.meta_valor)}d</span>`).join('');
                widget.innerHTML = `
                    <div style="padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(18,12,32,0.92),rgba(10,8,20,0.95));border:1px solid ${hoy.completado ? 'rgba(34,197,94,0.45)' : 'rgba(249,115,22,0.35)'};box-shadow:0 3px 14px rgba(0,0,0,0.3);">
                        <div style="display:flex;align-items:center;gap:6px;">
                            <span style="font-size:1.05rem;line-height:1;">🔥</span>
                            <span style="font-weight:800;font-size:0.82rem;color:#fff;white-space:nowrap;">${dias} ${dias === 1 ? 'día' : 'días'}</span>
                            <span style="font-size:0.64rem;padding:1px 6px;border-radius:999px;background:rgba(249,115,22,0.18);color:#fdba74;font-weight:700;white-space:nowrap;">Hoy ${hechos}/${totalReq}</span>
                            <span style="font-size:0.64rem;color:#94a3b8;margin-left:auto;white-space:nowrap;">Récord ${maxDias}d</span>
                            <button type="button" onclick="window.descargarTarjetaRachaGlobal && window.descargarTarjetaRachaGlobal()" title="Descargar imagen WhatsApp" style="padding:2px 7px;border-radius:999px;border:1px solid rgba(250,204,21,0.45);background:rgba(250,204,21,0.12);color:#fde047;font-size:0.68rem;font-weight:700;cursor:pointer;line-height:1.4;">📸</button>
                        </div>
                        <div style="margin-top:7px;height:5px;background:rgba(148,163,184,0.18);border-radius:999px;overflow:hidden;"><div style="width:${pctC}%;height:100%;background:linear-gradient(90deg,#f97316,#facc15);border-radius:999px;"></div></div>
                        <div style="margin-top:6px;display:flex;align-items:center;gap:4px;flex-wrap:wrap;">${chipsC}</div>
                        <div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:3px;flex-wrap:wrap;">${hitosChipsC}</div>
                            <span style="font-size:0.62rem;color:#94a3b8;">${metaC}</span>
                        </div>
                    </div>`;
                return;
            }

            const hitos = Array.isArray(data.hitos) ? data.hitos : [];
            const prox = data.proximo_hito || null;

            let pct = 100;
            let metaTexto = '¡Todos los hitos desbloqueados!';
            if (prox && prox.meta_valor > 0) {
                pct = Math.min(100, Math.round((dias / prox.meta_valor) * 100));
                metaTexto = `Próximo logro: ${esc(prox.emoji || '🏆')} ${esc(prox.nombre)} (${dias}/${prox.meta_valor} días · +${prox.bonus_puntos} PTS)`;
            }

            const juegosHtml = catalogoJuegos.map(j => `
                <a href="${j.href}" style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:0.76rem;font-weight:700;text-decoration:none;border:1px solid ${j.ok ? 'rgba(34,197,94,0.5)' : 'rgba(148,163,184,0.28)'};background:${j.ok ? 'rgba(34,197,94,0.16)' : 'rgba(30,41,59,0.55)'};color:${j.ok ? '#86efac' : '#cbd5e1'};">
                    <span>${j.ok ? '✅' : '⬜'}</span><span>${j.label}</span>
                </a>`).join('');

            const hitosHtml = hitos.map(h => `
                <span title="${esc(h.nombre)} (+${Number(h.bonus_puntos || 0)} PTS)" style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:8px;font-size:0.72rem;font-weight:700;border:1px solid ${h.desbloqueada ? 'rgba(250,204,21,0.55)' : 'rgba(148,163,184,0.2)'};background:${h.desbloqueada ? 'rgba(250,204,21,0.14)' : 'rgba(15,23,42,0.5)'};color:${h.desbloqueada ? '#fde047' : '#64748b'};">
                    ${esc(h.emoji || '🏅')} ${Number(h.meta_valor)}d
                </span>`).join('');

            widget.innerHTML = `
                <div style="padding:12px 16px;border-radius:14px;background:linear-gradient(135deg,rgba(18,12,32,0.92),rgba(10,8,20,0.95));border:1px solid ${hoy.completado ? 'rgba(34,197,94,0.45)' : 'rgba(249,115,22,0.35)'};box-shadow:0 4px 18px rgba(0,0,0,0.35);">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                            <span style="font-size:1.35rem;">🔥</span>
                            <div>
                                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                    <span style="font-weight:800;font-size:0.98rem;color:#fff;">${dias} ${dias === 1 ? 'día' : 'días'} de Racha Global</span>
                                    <span style="font-size:0.72rem;padding:2px 8px;border-radius:999px;background:rgba(249,115,22,0.18);color:#fdba74;font-weight:700;">Hoy: ${hechos}/${totalReq}</span>
                                    <span style="font-size:0.72rem;color:#94a3b8;">Récord: ${maxDias}d</span>
                                </div>
                                <div style="font-size:0.74rem;color:#94a3b8;margin-top:2px;">${metaTexto}</div>
                            </div>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            ${juegosHtml}
                            <button type="button" onclick="window.descargarTarjetaRachaGlobal && window.descargarTarjetaRachaGlobal()" style="padding:4px 10px;border-radius:999px;border:1px solid rgba(250,204,21,0.45);background:rgba(250,204,21,0.12);color:#fde047;font-size:0.74rem;font-weight:700;cursor:pointer;">📸 Imagen WhatsApp</button>
                        </div>
                    </div>
                    <div style="margin-top:9px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                        <div style="flex:1;min-width:140px;height:6px;background:rgba(148,163,184,0.18);border-radius:999px;overflow:hidden;">
                            <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#f97316,#facc15);border-radius:999px;"></div>
                        </div>
                        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">${hitosHtml}</div>
                    </div>
                </div>`;
        };

        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) {
                renderRachaUI(JSON.parse(cached));
            }
        } catch (e) { }

        fetch(apiUrl(`/api/racha_global?nick=${encodeURIComponent(nick)}`))
            .then(res => res.json())
            .then(data => {
                if (data && data.ok) {
                    try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch (e) { }
                    renderRachaUI(data);
                }
            })
            .catch(err => console.warn('[RachaGlobal] Error cargando widget:', err));
    };

    window.descargarTarjetaRachaGlobal = function () {
        fetch(apiUrl('/api/racha_global/ranking'))
            .then(res => res.json())
            .then(data => {
                const canvas = document.createElement('canvas');
                canvas.width = 1000;
                canvas.height = 1000;
                const ctx = canvas.getContext('2d');

                // Fondo AMOLED
                ctx.fillStyle = '#0a0614';
                ctx.fillRect(0, 0, 1000, 1000);

                // Marco neón sutil
                ctx.strokeStyle = '#f97316';
                ctx.lineWidth = 4;
                ctx.strokeRect(24, 24, 952, 952);

                // Título
                ctx.fillStyle = '#f97316';
                ctx.font = 'bold 42px Arial, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('🔥 GUARDIANES DE LA RACHA GLOBAL', 500, 95);

                // Fecha
                ctx.fillStyle = '#ffd700';
                ctx.font = 'bold 26px Arial, sans-serif';
                ctx.fillText('Amigos Jugones · ' + new Date().toLocaleDateString('es-CL'), 500, 140);

                // Lista Top 10
                const jugadores = (data && Array.isArray(data.ranking)) ? data.ranking.slice(0, 10) : [];
                if (jugadores.length === 0) {
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '28px Arial, sans-serif';
                    ctx.fillText('Aún no hay rachas activas hoy. ¡Sé el primero!', 500, 480);
                } else {
                    jugadores.forEach((j, idx) => {
                        const y = 205 + idx * 70;
                        const isTop3 = idx < 3;
                        ctx.fillStyle = isTop3 ? 'rgba(249,115,22,0.18)' : 'rgba(255,255,255,0.05)';
                        ctx.fillRect(70, y - 42, 860, 56);

                        ctx.textAlign = 'left';
                        ctx.fillStyle = isTop3 ? '#ffd700' : '#cbd5e1';
                        ctx.font = 'bold 26px Arial, sans-serif';
                        const posEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                        ctx.fillText(`${posEmoji}  ${String(j.nick || '')}`, 95, y - 5);

                        ctx.textAlign = 'right';
                        ctx.fillStyle = '#fb923c';
                        ctx.fillText(`🔥 ${Number(j.racha_actual || 0)}d  (máx ${Number(j.racha_maxima || 0)}d)`, 905, y - 5);
                    });
                }

                // Footer
                ctx.textAlign = 'center';
                ctx.fillStyle = '#64748b';
                ctx.font = '22px Arial, sans-serif';
                ctx.fillText('Completa Críptico + Trivia + Darkpool cada día · amigosjugonesymas.github.io', 500, 940);

                const link = document.createElement('a');
                link.download = 'racha_global_hoy.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
            })
            .catch(err => console.error('[RachaGlobal] Error generando tarjeta:', err));
    };
})();

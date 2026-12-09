/* === Amigos Jugones — racha-global.js === */
(function () {
    window.registrarRachaGlobal = function (juego) {
        const nick = AuthManager.getNick();
        if (!nick) {
            AuthManager.showModal();
            return;
        }
        fetch('/api/racha_global/registrar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ nick, juego, fecha: new Date().toISOString().split('T')[0] })
        })
            .then(res => res.json())
            .then(data => {
                if (data.ok && data.hitos) {
                    const nuevosLogros = data.hitos.filter(h => h.nuevo);
                    if (nuevosLogros.length > 0) {
                        // Mostrar aviso de nuevos logros
                        const aviso = document.createElement('div');
                        aviso.style.position = 'fixed';
                        aviso.style.top = '20px';
                        aviso.style.right = '20px';
                        aviso.style.background = '#1a1a2e';
                        aviso.style.color = '#ffd700';
                        aviso.style.padding = '12px 20px';
                        aviso.style.borderRadius = '8px';
                        aviso.style.zIndex = '10000';
                        aviso.style.boxShadow = '0 4px 12px rgba(0,0,0,0.5)';
                        aviso.innerHTML = `<strong>🏆 Nueva medalla desbloqueada!</strong> ${nuevosLogros.map(l => l.titulo).join(', ')}`;
                        document.body.appendChild(aviso);
                        setTimeout(() => aviso.remove(), 5000);
                    }
                    // Actualizar widget visual
                    if (window.refreshRachaGlobal) {
                        window.refreshRachaGlobal();
                    }
                }
            })
            .catch(err => console.error('Error registrando racha global:', err));
    };

    window.refreshRachaGlobal = function (containerId = 'racha-global-widget') {
        const nick = AuthManager.getNick();
        const params = nick ? `?nick=${nick}` : '';
        fetch(`/api/racha_global${params}`)
            .then(res => res.json())
            .then(data => {
                const widget = document.getElementById(containerId);
                if (!widget) return;
                if (data && data.ok && data.hoy !== undefined) {
                    const dias = data.hoy.racha_actual;
                    let html = '';
                    if (dias >= 30) {
                        html = `<div style="font-size:1.2rem; color:#a855f7;">👑 ${dias} días</div>`;
                    } else if (dias >= 15) {
                        html = `<div style="font-size:1.2rem; color:#06b6d4;">💎 ${dias} días</div>`;
                    } else if (dias >= 7) {
                        html = `<div style="font-size:1.2rem; color:#eab308;">⚡ ${dias} días</div>`;
                    } else if (dias >= 3) {
                        html = `<div style="font-size:1.2rem; color:#f97316;">🔥 ${dias} días</div>`;
                    } else {
                        html = `<div style="font-size:1rem; color:#888;">${dias} día${dias !== 1 ? 's' : ''}</div>`;
                    }
                    // Agregar checklist de progreso
                    const juegos = data.hoy.cant_juegos || 0;
                    html += `<div style="font-size:0.7rem; color:#666; margin-top:4px;">
            Progreso: ${juegos}/3 juegos ${juegos >= 3 ? '✓' : ''}
          </div>`;
                    widget.innerHTML = html;
                    // Agregar badges de hitos
                    if (data.hoy.hitos) {
                        const hitosHtml = data.hoy.hitos.map(h =>
                            `<span style="display:inline-block; margin-left:4px; font-size:0.65rem; color:#ffd700;">${h.titulo}</span>`
                        ).join('');
                        widget.innerHTML += `<div style="font-size:0.6rem; color:#666; margin-top:4px;">${hitosHtml}</div>`;
                    }
                } else {
                    widget.innerHTML = '<div style="font-size:0.8rem; color:#666;">Sin sesión activa</div>';
                    if (AuthManager.showModal) {
                        widget.innerHTML += ' <button style="margin-left:4px; padding:2px 6px; font-size:0.6rem;">Login</button>';
                    }
                }
            })
            .catch(err => {
                console.error('Error obteniendo racha global:', err);
                widget.innerHTML = '<div style="font-size:0.8rem; color:#666;">Error</div>';
            });
    };

    window.descargarTarjetaRachaGlobal = function () {
        fetch('/api/racha_global/ranking')
            .then(res => res.json())
            .then(data => {
                const canvas = document.createElement('canvas');
                canvas.width = 1000;
                canvas.height = 1000;
                const ctx = canvas.getContext('2d');

                // Fondo AMOLED
                ctx.fillStyle = '#0a0614';
                ctx.fillRect(0, 0, 1000, 1000);

                // Título
                ctx.fillStyle = '#f97316';
                ctx.font = 'bold 60px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('🔥 GUARDIANES DE LA RACHA GLOBAL', 500, 100);

                // Fecha de hoy
                ctx.fillStyle = '#ffd700';
                ctx.font = '40px Arial';
                ctx.fillText('Fecha: ' + new Date().toLocaleDateString('es-CL'), 500, 150);

                // Top 10 jugadores
                const jugadores = data.ranking || [];
                ctx.fillStyle = '#ffffff';
                ctx.font = '30px Arial';
                let y = 250;
                ctx.fillText('Top 10 Jugadores', 500, 250);

                // Descargar
                const link = document.createElement('a');
                link.download = 'racha_global_hoy.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
            })
            .catch(err => console.error('Error generando tarjeta:', err));
    };
})();
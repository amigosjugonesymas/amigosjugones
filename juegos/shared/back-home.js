/* === Amigos Jugones — Botón flotante "Volver al Inicio" para los juegos de Crea un Juego ===
 * Uso: incluir <script src="../shared/back-home.js"></script> en cada juegos/<id>/index.html
 * Inyecta una píldora fija (arriba-izquierda) que regresa a la página principal (index.html).
 */
(function () {
    'use strict';

    var currentScript = document.currentScript;

    function injectBackHome() {
        if (document.getElementById('aj-back-home-btn')) return;

        var base = (currentScript && currentScript.src) ? currentScript.src : window.location.href;
        var homeUrl = new URL('../../index.html', base).href;

        if (!document.getElementById('aj-back-home-style')) {
            var style = document.createElement('style');
            style.id = 'aj-back-home-style';
            style.textContent = [
                '#aj-back-home-btn{position:fixed;top:10px;left:10px;z-index:9000;display:inline-flex;align-items:center;gap:6px;',
                'padding:7px 14px;border-radius:999px;font-family:"Outfit",system-ui,-apple-system,"Segoe UI",sans-serif;',
                'font-size:.78rem;font-weight:800;letter-spacing:.3px;color:#f8fafc;text-decoration:none;cursor:pointer;',
                'background:linear-gradient(135deg,rgba(124,58,237,.94),rgba(37,99,235,.94));',
                'border:1px solid rgba(168,85,247,.75);box-shadow:0 6px 18px rgba(0,0,0,.5);',
                'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:transform .15s ease,opacity .15s ease;}',
                '#aj-back-home-btn:hover{transform:translateY(-1px);opacity:.94;color:#fff;}',
                '#aj-back-home-btn:active{transform:translateY(0);}',
                '#aj-back-home-btn .aj-bh-arrow{font-size:.95rem;line-height:1;}',
                '@media (max-width:640px){#aj-back-home-btn{top:6px;left:6px;padding:5px 10px;font-size:.7rem;}}'
            ].join('');
            document.head.appendChild(style);
        }

        var a = document.createElement('a');
        a.id = 'aj-back-home-btn';
        a.href = homeUrl;
        a.title = 'Volver a la página principal de Amigos Jugones';
        a.setAttribute('aria-label', 'Volver a la página principal de Amigos Jugones');
        a.innerHTML = '<span class="aj-bh-arrow">←</span><span>Volver al Inicio</span>';
        document.body.appendChild(a);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectBackHome);
    } else {
        injectBackHome();
    }
})();

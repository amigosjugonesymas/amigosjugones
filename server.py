#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
SERVIDOR LOCAL AMIGOS JUGONES — PUENTE NATIVO CON SQLITE
=============================================================================
"""

import http.server
import socketserver
import json
import os
import sys

# Asegurar encoding UTF-8 en Windows
if sys.platform == "win32":
    import io
    try:
        if isinstance(sys.stdout, io.TextIOWrapper):
            sys.stdout.reconfigure(encoding="utf-8")
        if isinstance(sys.stderr, io.TextIOWrapper):
            sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

from routes.shared import BASE_DIR, gestor_db, ADMIN_SECRET_TOKEN, _ARCADE_TOKENS, _safe_int, _safe_str, _safe_url
from routes.get_routes import GetRoutesMixin
from routes.post_routes import PostRoutesMixin

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT', 8888))


class AJRequestHandler(GetRoutesMixin, PostRoutesMixin, http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    # ── Whitelist de rutas estáticas públicas (todo lo demás devuelve 404) ──
    _STATIC_WHITELIST = frozenset({
        '/', '/index.html', '/trivia.html', '/criptico.html', '/darkpool.html',
        '/config_economia.json',
        '/manifest.json', '/service-worker.js', '/offline.html',
        '/favicon.ico', '/robots.txt',
    })
    _STATIC_PREFIXES = (
        '/js/', '/css/', '/imagenes/', '/icons/',
        '/uploads/temp_misiones/', '/juegos/shared/',
    )

    def _is_static_allowed(self, path: str) -> bool:
        """Verifica que la ruta esté en el whitelist de archivos estáticos permitidos."""
        clean = path.split('?')[0].split('#')[0]
        if clean in self._STATIC_WHITELIST:
            return True
        for prefix in self._STATIC_PREFIXES:
            if clean.startswith(prefix):
                return True
        return False

    def _is_admin(self, params=None):
        """Valida que la petición provenga del Administrador autorizado (delega a _check_admin_token)."""
        return self._check_admin_token(params)

    def _extraer_session_token(self, params=None) -> str:
        """Extrae Bearer token del header Authorization o de params['session_token']."""
        auth_hdr = self.headers.get('Authorization', '')
        if auth_hdr.lower().startswith('bearer '):
            return auth_hdr[7:].strip()
        if params:
            return _safe_str(params.get('session_token'))
        return ''

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-admin-token')
        self.end_headers()

    def _handle_admin_points(self, params):
        # Normalizar parámetros
        nick = params.get('nick', '')
        if isinstance(nick, list):
            nick = nick[0]
        nick = str(nick).strip()

        tipo = params.get('tipo', 'TARJETA_DIARIA')
        if isinstance(tipo, list):
            tipo = tipo[0]
        tipo = str(tipo).strip().upper()

        motivo = params.get('motivo', 'Carga desde Google Forms')
        if isinstance(motivo, list):
            motivo = motivo[0]
        motivo = str(motivo).strip()

        autor = params.get('autor', 'Admin')
        if isinstance(autor, list):
            autor = autor[0]
        autor = str(autor).strip()

        if not nick:
            self._send_json({"ok": False, "error": "nick_es_obligatorio"}, 400)
            return

        # Operación especial: CONTRAATAQUE (Caparazón Azul)
        if tipo == 'CONTRAATAQUE':
            try:
                puntos_restar = int(params.get('puntos', 5))
            except (ValueError, TypeError):
                puntos_restar = 5
            res = gestor_db.ejecutar_contraataque(nick, puntos_restar, motivo, autor)
            self._send_json(res, 200 if res.get("ok") else 400)
            return

        # Operación regular: ASIGNACIÓN DE PUNTOS
        try:
            puntos = int(params.get('puntos', 0))
        except (ValueError, TypeError):
            puntos = 0

        # Si viene de Google Forms con tipo predeterminado y puntos en 0, autocalcular:
        if puntos == 0:
            if '5' in tipo:
                puntos = 5
            elif '10' in tipo:
                puntos = 10
            elif '15' in tipo:
                puntos = 15
            elif 'BONUS' in tipo:
                puntos = 1
            elif 'RENTA_3' in tipo or 'RENTA 3' in tipo:
                puntos = 3
            elif 'RENTA_2' in tipo or 'RENTA 2' in tipo:
                puntos = 2
            elif 'RENTA_1' in tipo or 'RENTA 1' in tipo:
                puntos = 1

        res = gestor_db.asignar_puntos(nick, puntos, tipo, motivo, autor)
        self._send_json(res, 200)

    def _handle_submit_score(self, params):
        def _get_val(k, default=None):
            v = params.get(k, default)
            return v[0] if isinstance(v, list) and len(v) > 0 else v

        nick = str(_get_val('nick', '')).strip()
        game = str(_get_val('game', 'carrera')).strip().lower()

        if not nick:
            self._send_json({"ok": False, "error": "nick_requerido"}, 400)
            return

        if game in ['carrera', 'circuito_black']:
            try:
                km = float(_get_val('km', _get_val('score', 0)))
            except (ValueError, TypeError):
                km = 0.0
            try:
                bonus = int(_get_val('bonus', 0))
            except (ValueError, TypeError):
                bonus = 0
            res = gestor_db.actualizar_record_carrera(nick, km, bonus)
            self._send_json(res, 200)
            return

        if game in ['pelea', 'cyber_ninja', 'dohyo']:
            try:
                score = int(_get_val('score', 0))
            except (ValueError, TypeError):
                score = 0
            try:
                cortes = int(_get_val('cortes', 0))
            except (ValueError, TypeError):
                cortes = 0
            try:
                tiempo = int(_get_val('tiempo', 0))
            except (ValueError, TypeError):
                tiempo = 0
            res = gestor_db.actualizar_record_pelea(nick, score, cortes, tiempo)
            self._send_json(res, 200)
            return

        self._send_json({"ok": False, "error": f"juego_desconocido: {game}"}, 400)

    def _send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.end_headers()
        self.wfile.write(body)

    def _check_admin_token(self, params):
        """Verifica el token de administrador en encabezados, parámetros o query string usando comparación constante."""
        import hmac, os, urllib.parse
        ADMIN_TOKEN = (os.environ.get('AJ_ADMIN_TOKEN') or os.environ.get('ADMIN_TOKEN') or os.environ.get('ADMIN_SECRET_TOKEN') or '').strip()
        def _match(t):
            return bool(t and ADMIN_TOKEN and hmac.compare_digest(str(t).strip(), ADMIN_TOKEN))
        # 1. Authorization header (Bearer)
        auth_header = self.headers.get('Authorization', '')
        if auth_header.startswith('Bearer ') and _match(auth_header[7:]):
            return True
        # 2. x-admin-token header
        if _match(self.headers.get('x-admin-token', '')):
            return True
        # 3. Diccionario params (POST body o GET params)
        if params and isinstance(params, dict):
            for k in ('token', 'admin_token', 'ADMIN_TOKEN'):
                val = params.get(k)
                if isinstance(val, list) and val:
                    val = val[0]
                if _match(val):
                    return True
        # 4. Query string
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        for k in ('token', 'admin_token'):
            if _match(qs.get(k, [''])[0]):
                return True
        return False

    def end_headers(self):
        # Desactivar caché para archivos de datos dinámicos
        if self.path.endswith('.json') or '/api/' in self.path:
            self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
            self.send_header('Pragma', 'no-cache')
            self.send_header('Expires', '0')
        super().end_headers()

def run_server():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", PORT), AJRequestHandler) as httpd:
        print(f"🚀 Servidor Amigos Jugones (SQLite Nativo Multihilo) listo en: http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n🛑 Servidor detenido.")

if __name__ == '__main__':
    run_server()

import ipaddress
import json
import socket
import os
import re
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

from routes.shared import (
    BASE_DIR, gestor_db, ADMIN_SECRET_TOKEN, _ARCADE_TOKENS,
    _time, _safe_int, _safe_str, _safe_url, HandlerBase,
)

try:
    from routes.busqueda_portadas import buscar_portadas as _buscar_portadas
except Exception:
    _buscar_portadas = None

_CAT_STOPWORDS = {
    'bgg': ('juegos de mesa', 'juego de mesa', 'board games', 'board game',
            'de mesa', 'juegos', 'juego'),
    'omdb': ('peliculas', 'pelicula', 'película', 'movie', 'movies', 'film', 'poster'),
    'tmdb': ('series de tv', 'serie de tv', 'series', 'serie', 'tv series', 'show'),
    'videojuegos': ('videojuegos', 'videojuego', 'video games', 'video game', 'game'),
}


def _deaccent(text):
    """Normaliza a NFKD y elimina diacríticos para comparar títulos."""
    norm = unicodedata.normalize('NFKD', str(text or ''))
    return norm.encode('ascii', 'ignore').decode('ascii')


def _clean_search_query(raw_query, src):
    """Elimina palabras de categoría redundantes (la categoría ya viaja en `source`)."""
    q = str(raw_query or '').strip()
    if not q:
        return ''
    low = _deaccent(q).lower()
    for term in _CAT_STOPWORDS.get(src, ()):
        low = low.replace(_deaccent(term).lower(), ' ')
    cleaned = ' '.join(low.split()).strip(' -:|,.()')
    return cleaned if len(cleaned) >= 2 else q


def _title_overlap(needle, candidate):
    """Cobertura (0..1) de los tokens de `needle` presentes en `candidate`."""
    a = set(re.findall(r'[a-z0-9]+', _deaccent(needle).lower()))
    b = set(re.findall(r'[a-z0-9]+', _deaccent(candidate).lower()))
    if not a:
        return 0.0
    return len(a & b) / len(a)


class GetRoutesMixin(HandlerBase):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query)

        # ─── API: ESTADO DE SEGURIDAD Y LOGIN GET ─────────────────────────
        if parsed.path == '/api/auth/estado':
            phone = params.get('phone', params.get('telefono', ['']))[0].strip()
            if not phone:
                self._send_json({"ok": False, "error": "telefono_requerido"}, 400)
                return
            res = gestor_db.obtener_estado_seguridad(phone)
            if res:
                self._send_json({"ok": True, "seguridad": res}, 200)
            else:
                self._send_json({"ok": False, "error": "usuario_no_encontrado"}, 404)
            return

        if parsed.path == '/api/auth/login':
            self._send_json({"ok": False, "error": "method_not_allowed", "mensaje": "Usa POST /api/auth/login"}, 405)
            return

        # ─── API: DEDUCCIÓN DE PUNTOS EN SQLITE (-10 PTS) ─────────────────────
        if parsed.path == '/api/debit_points':
            nick = params.get('nick', [''])[0].strip()
            game = params.get('game', ['arcade'])[0].strip()
            # M2: ignorar 'amount' del cliente; el costo lo determina obtener_config_economia()
            # (registrar_partida usa costo=None para leer de config dinámica)

            if not nick:
                self._send_json({"ok": False, "error": "nick_y_monto_positivo_requeridos"}, 400)
                return

            exito = gestor_db.registrar_partida(nick, game, costo=None)
            if exito:
                with gestor_db.get_db() as conn:
                    cur = conn.cursor()
                    cur.execute("SELECT puntos FROM jugadores WHERE nick = ?", (nick,))
                    row = cur.fetchone()
                    saldo = row["puntos"] if row else 0
                # M2: leer costo real desde config para mostrarlo en respuesta y log
                try:
                    costo_real = int(gestor_db.obtener_config_economia().get("arcade", {}).get("costo_ficha_entrada", 10))
                except Exception:
                    costo_real = 10
                print(f"✅ [SQLite API] Jugada registrada: {nick} -{costo_real} PTS | Saldo: {saldo} PTS")
                import secrets as _sec
                _ak = _sec.token_hex(16)
                _ARCADE_TOKENS[_ak] = {"nick": nick, "game": game, "expires": _time.time() + 600}
                self._send_json({"ok": True, "nick": nick, "remaining": saldo, "debited": costo_real,
                                 "arcade_token": _ak})
            else:
                self._send_json({"ok": False, "error": "saldo_insuficiente_o_usuario_no_encontrado"}, 400)
            return

        # ─── BLOQUEO DE SEGURIDAD SEC-01: Puntos Admin NUNCA por GET ─────────
        if parsed.path == '/api/admin/puntos':
            self._send_json({"ok": False, "error": "metodo_no_permitido_use_post_con_token"}, 405)
            return

        # ─── API: REPORTE DE RÉCORD ARCADE (CARRERA / PELEA) ─────────────────
        if parsed.path == '/api/submit_score':
            arcade_token = params.get('arcade_token', [''])[0].strip()
            nick_req = params.get('nick', [''])[0].strip().lower()
            token_data = _ARCADE_TOKENS.pop(arcade_token, None)
            if not arcade_token or not token_data or _time.time() > token_data.get('expires', 0):
                self._send_json({"ok": False, "error": "arcade_token_invalido_o_expirado"}, 403)
                return
            if token_data.get('nick', '').lower() != nick_req:
                self._send_json({"ok": False, "error": "nick_no_coincide_con_arcade_token"}, 403)
                return
            self._handle_submit_score(params)
            return

        # ─── API: LIQUIDACIÓN DE RENTA DIARIA ARCADE ─────────────────────────
        if parsed.path == '/api/admin/rentas':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            res = gestor_db.liquidar_renta_diaria()
            self._send_json(res, 200)
            return

        # ─── API: TORNEOS BGA — OBTENER ACTIVOS (Panel Admin) ────────────────
        if parsed.path == '/api/torneos':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                torneos = gestor_db.obtener_torneos_activos()
                self._send_json({"ok": True, "torneos": torneos, "total": len(torneos)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: TORNEOS BGA — VISTA PÚBLICA EN VIVO + SALÓN DE CAMPEONES ───
        if parsed.path == '/api/torneos/publico':
            try:
                data_pub = gestor_db.obtener_torneos_publicos()
                campeones = gestor_db.obtener_ranking_campeones_bga()
                self._send_json({
                    "ok": True,
                    "activos": data_pub.get("activos", []),
                    "finalizados": data_pub.get("finalizados", []),
                    "campeones": campeones
                })
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — OBTENER LISTA DE MIEMBROS CON BGA (Panel Admin) ────
        if parsed.path == '/api/admin/miembros_bga':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                miembros = gestor_db.obtener_jugadores_todos()
                self._send_json({"ok": True, "miembros": miembros, "total": len(miembros)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — OBTENER LÍMITE GLOBAL DE DISPOSITIVOS ──────────────
        if parsed.path == '/api/admin/limite_dispositivos':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                lim = gestor_db.obtener_limite_dispositivos()
                self._send_json({"ok": True, "limite_dispositivos": lim}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — MIEMBROS Y SEGURIDAD REAL (SQLite) ─────────────────
        if parsed.path == '/api/admin/miembros':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                miembros = gestor_db.obtener_miembros_seguridad()
                self._send_json({"ok": True, "status": "ok", "miembros": miembros, "total": len(miembros)}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — CATASTRO DE INTENTOS DE ACCESO NO REGISTRADOS ──────
        if parsed.path == '/api/admin/intentos_acceso':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                intentos = gestor_db.obtener_intentos_acceso_fallidos(limit=150)
                self._send_json({"ok": True, "intentos": intentos}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — OBTENER CONFIGURACIÓN ECONÓMICA DINÁMICA ───────────
        if parsed.path == '/api/admin/config_economia':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                cfg = gestor_db.obtener_config_economia()
                self._send_json({"ok": True, "config": cfg}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — REGISTRO MAESTRO DE IDENTIDADES (MAPEO DE 4 NOMBRES)
        if parsed.path == '/api/admin/miembros_identidades':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                miembros = gestor_db.obtener_miembros_identidades()
                self._send_json({"ok": True, "total": len(miembros), "miembros": miembros}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — TEMPORADA (CARRERA 1000 PTS) Y MEDALLAS ────────────
        if parsed.path == '/api/admin/temporada_ranking':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                data = gestor_db.obtener_temporada_ranking()
                self._send_json(data, 200 if data.get("ok") else 500)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: MEDALLAS DEL JUGADOR (PÚBLICO / PERFIL) ─────────────────────
        if parsed.path == '/api/medallas/mias':
            nick = params.get('nick', [''])[0].strip() if isinstance(params.get('nick', ''), list) else str(params.get('nick', '')).strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick requerido"}, 400)
                return
            try:
                data = gestor_db.obtener_medallas_jugador(nick)
                self._send_json(data, 200 if data.get("ok") else 500)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CONFIGURACIÓN PÚBLICA CENTRALIZADA (URLs GAS) ────────────────
        if parsed.path == '/api/config-publica':
            orq_url = (os.environ.get('ORQUESTADOR_URL') or 'https://script.google.com/macros/s/AKfycbz6vJ1dFkO_cRraTawHIP8BHLz9K1rANhomSWdxCCoU4XYUBKga9Y2jUfhkH97G4M2AVQ/exec').strip()
            adm_url = (os.environ.get('ADMIN_PANEL_URL') or 'https://script.google.com/macros/s/AKfycbycvLobBgtpotJ1rkYDzOs_47Vldi8EL2iPA5xpHYq-rZOYaXJqmCMcdLyEO5rxWkWG4w/exec').strip()
            self._send_json({
                "ok": True,
                "orquestador_url": orq_url,
                "admin_panel_url": adm_url
            })
            return

        # ─── API: CONFIGURACIÓN DE SEGURIDAD PÚBLICA DE JUEGOS (SIN CLAVE) ─────
        if parsed.path == '/api/juegos/seguridad-config':
            try:
                sec_data = gestor_db.obtener_seguridad_juegos()
                frases = sec_data.get("frases_bloqueadas", [])
                self._send_json({
                    "ok": True,
                    "bloqueados": frases,
                    "brands": ["amigosjugonesymas", "amigosjugones"],
                    "nicks": ["black", "jessy"]
                })
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN - OBTENER CONFIGURACIÓN COMPLETA DE SEGURIDAD DE JUEGOS ─
        if parsed.path == '/api/admin/juegos-seguridad':
            token_hdr = self.headers.get('x-admin-token', '') or self.headers.get('Authorization', '').replace('Bearer ', '')
            if not token_hdr or token_hdr != ADMIN_SECRET_TOKEN:
                self._send_json({"ok": False, "error": "unauthorized"}, 401)
                return
            try:
                sec_data = gestor_db.obtener_seguridad_juegos()
                self._send_json({
                    "ok": True,
                    "clave_maestra": sec_data.get("clave_maestra", "admin123"),
                    "frases_bloqueadas": sec_data.get("frases_bloqueadas", [])
                })
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ESTADO DE LA BASE DE DATOS ───────────────────────────────────
        if parsed.path == '/api/status':
            with gestor_db.get_db() as conn:
                cur = conn.cursor()
                cur.execute("SELECT nick, puntos, total_ganados, total_gastados FROM jugadores ORDER BY puntos DESC")
                jugadores = [dict(r) for r in cur.fetchall()]
            self._send_json({"ok": True, "db": "SQLite amigos_jugones.db", "jugadores": jugadores})
            return

        # ─── API: ENCUESTAS GEEK — LISTA DE ENCUESTAS ACTIVAS ────────────────
        if parsed.path == '/api/encuestas':
            try:
                gestor_db.init_encuestas_tables()
                encuestas = gestor_db.obtener_encuestas_activas()
                # Rankings por categoría
                with gestor_db.get_db() as conn:
                    cats = conn.execute(
                        "SELECT DISTINCT categoria FROM encuestas_activas WHERE total_votos > 0"
                    ).fetchall()
                    rankings = {}
                    for cat in cats:
                        c = cat["categoria"]
                        rankings[c] = gestor_db.obtener_ranking_categoria(c)
                self._send_json({"ok": True, "encuestas": encuestas, "rankings": rankings})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: RANKING HISTÓRICO DE CATEGORÍA ─────────────────────────────
        if parsed.path == '/api/encuestas/ranking':
            categoria = params.get('categoria', [''])[0].strip()
            if not categoria:
                self._send_json({"ok": False, "error": "categoria requerida"}, 400)
                return
            try:
                ranking = gestor_db.obtener_ranking_categoria(categoria)
                self._send_json({"ok": True, "categoria": categoria, "ranking": ranking})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: OBTENER JUNTAS & PARTIDAS (Turso/SQLite) ────────────────────
        if parsed.path == '/api/juntas':
            try:
                solo_activas = params.get('activas', ['0'])[0] in ['1', 'true', 'True']
                juntas = gestor_db.obtener_juntas(solo_activas=solo_activas)
                self._send_json({"ok": True, "juntas": juntas})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: PRESENCIA ONLINE ────────────────────────────────────────────
        if parsed.path == '/api/online':
            try:
                gestor_db.limpiar_presencia_antigua()
                usuarios = gestor_db.obtener_online()
                self._send_json({"ok": True, "count": len(usuarios), "usuarios": usuarios})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: PERFIL DE USUARIO (GET) ────────────────────────────────────
        if parsed.path == '/api/perfil':
            nick = params.get('nick', [''])[0].strip() if isinstance(params.get('nick', ''), list) else str(params.get('nick', '')).strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick requerido"}, 400)
                return
            try:
                perfil = gestor_db.obtener_perfil(nick)
                self._send_json({"ok": True, "perfil": perfil})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: AVISOS Y COMUNICADOS (NOTIFICACIONES) ───────────────────────
        if parsed.path == '/api/avisos':
            try:
                with gestor_db.get_db() as conn:
                    cur = conn.cursor()
                    cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='avisos'")
                    has_table = cur.fetchone()
                    if has_table:
                        cur.execute("SELECT id, autor_nick, titulo, mensaje, tipo, creado_en FROM avisos WHERE activo = 1 ORDER BY id DESC")
                        rows = cur.fetchall()
                        avisos = [dict(r) for r in rows]
                    else:
                        avisos = []
                self._send_json({"ok": True, "avisos": avisos})
            except Exception as e:
                self._send_json({"ok": True, "avisos": []})
            return

        # ─── API: ANALYTICS — RESUMEN PARA PANEL ADMIN ────────────────────────
        if parsed.path == '/api/analytics/resumen':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                dias = int(params.get('dias', [30])[0]) if params.get('dias') else 30
                dias = max(1, min(365, dias))  # Limitar entre 1 y 365 días
                res = gestor_db.obtener_resumen_analytics(dias)
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: EL SALÓN DE HONOR (MÉRITOS REALES DE MIEMBROS) ─────────────
        if parsed.path == '/api/logros':
            try:
                categoria = params.get('categoria', [''])[0].strip() or None
                destacados_raw = params.get('destacados', ['0'])[0]
                solo_destacados = destacados_raw in ['1', 'true', 'True']
                nick = params.get('nick', [''])[0].strip() or None
                if nick:
                    logros = gestor_db.obtener_logros_por_nick(nick)
                else:
                    logros = gestor_db.obtener_logros_externos(categoria=categoria, solo_destacados=solo_destacados)
                self._send_json({"ok": True, "logros": logros})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: PREMIOS VISIBLES DE TEMPORADA ───────────────────────────────
        if parsed.path == '/api/premios':
            try:
                res = gestor_db.obtener_premios_activos()
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CUMPLEAÑOS — CONSULTAS PÚBLICAS (GET) ───────────────────────
        # GET /api/cumpleanos/hoy → cumpleaños de hoy (público)
        if parsed.path == '/api/cumpleanos/hoy':
            try:
                resultado = gestor_db.obtener_cumpleanos_hoy()
                self._send_json({"ok": True, "cumpleanos": resultado, "total": len(resultado)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # GET /api/cumpleanos/mes?mes=11 → cumpleaños del mes indicado (público)
        if parsed.path == '/api/cumpleanos/mes':
            try:
                mes_raw = params.get('mes', [None])[0]
                mes = int(mes_raw) if mes_raw else None
                resultado = gestor_db.obtener_cumpleanos_mes(mes)
                from gestor_db import MESES_ES
                nombre_mes = MESES_ES.get(mes if mes else 0, "")
                self._send_json({
                    "ok": True,
                    "mes": mes,
                    "mes_nombre": nombre_mes,
                    "cumpleanos": resultado,
                    "total": len(resultado)
                })
            except ValueError:
                self._send_json({"ok": False, "error": "El parámetro 'mes' debe ser un número entre 1 y 12"}, 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # GET /api/cumpleanos/mio?nick=Gandulfox86 → cumpleaños propio (sesión)
        if parsed.path == '/api/cumpleanos/mio':
            nick = params.get('nick', [''])[0].strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                resultado = gestor_db.obtener_mi_cumpleanos(nick)
                self._send_json(resultado)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: MERCADO JUGÓN NATIVO — CONSULTAS (GET) ──────────────────────
        # GET /api/mercado/mias?nick=Gandulfox86 → mis publicaciones
        if parsed.path == '/api/mercado/mias':
            nick = params.get('nick', [''])[0].strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                res = gestor_db.obtener_mis_publicaciones_mercado(nick)
                self._send_json({"ok": True, "publicaciones": res, "total": len(res)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # GET /api/mercado/activas → catálogo activo ordenado
        if parsed.path == '/api/mercado/activas':
            try:
                data = gestor_db.exportar_mercado_json()
                self._send_json({"ok": True, "mercado": data.get("mercado", {})})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: RADAR JUGÓN NATIVO — CONSULTAS (GET) (PASO 9) ───────────────
        # GET /api/radar/mio?nick=Gandulfox86
        if parsed.path == '/api/radar/mio':
            nick = params.get('nick', [''])[0].strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                res = gestor_db.obtener_radar_miembro(nick)
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # GET /api/radar/lista
        if parsed.path == '/api/radar/lista':
            try:
                data = gestor_db.exportar_radar_json()
                self._send_json(data)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: MISIONES DIARIAS — CONSULTAS (GET) (FASE 5) ─────────────────
        # GET /api/misiones/estado?nick=...&fecha=YYYY-MM-DD&tipo=grupal
        if parsed.path == '/api/misiones/estado':
            nick = params.get('nick', [''])[0].strip()
            fecha = params.get('fecha', [datetime.now().strftime('%Y-%m-%d')])[0].strip()
            tipo = params.get('tipo', ['grupal'])[0].strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                if tipo == 'todas':
                    res = gestor_db.obtener_entregas_misiones_dia(nick, fecha)
                else:
                    res = gestor_db.obtener_entrega_mision(nick, fecha, tipo)
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # GET /api/misiones/pendientes?fecha=YYYY-MM-DD
        if parsed.path == '/api/misiones/pendientes':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            fecha = params.get('fecha', [''])[0].strip() or None
            try:
                pendientes = gestor_db.listar_misiones_pendientes(fecha)
                self._send_json({"ok": True, "pendientes": pendientes, "total": len(pendientes)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ── GET /api/admin/solicitudes_miembros ─────────────────────────────
        if parsed.path == '/api/admin/solicitudes_miembros':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            estado_filtro = _safe_str(params.get('estado', 'pendiente')) or 'pendiente'
            resultado = gestor_db.listar_solicitudes_miembros(estado_filtro)
            self._send_json({'ok': True, 'solicitudes': resultado, 'total': len(resultado)}, 200)
            return

        # ── GET /api/admin/solicitudes_eventos ──────────────────────────────
        if parsed.path == '/api/admin/solicitudes_eventos':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            estado_filtro = _safe_str(params.get('estado', 'pendiente')) or 'pendiente'
            resultado = gestor_db.listar_solicitudes_eventos(estado_filtro)
            self._send_json({'ok': True, 'solicitudes': resultado, 'total': len(resultado)}, 200)
            return

        # ── GET /api/admin/config_dia ───────────────────────────────────────
        if parsed.path == '/api/admin/config_dia':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_o_crear_config_dia(fecha)
            self._send_json({'ok': True, **res}, 200)
            return

        # ── GET /api/admin/reporte_dia ──────────────────────────────────────
        if parsed.path == '/api/admin/reporte_dia':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_reporte_movimientos_dia(fecha)
            self._send_json(res, 200)
            return

        # ── 👻 GHOSTRED GET /api/chat/mensajes ──────────────────────────────
        if parsed.path == '/api/chat/mensajes':
            nick = _safe_str(params.get('nick'))
            if not nick:
                self._send_json({'ok': False, 'error': 'auth_requerida', 'motivo': 'Debes iniciar sesión para acceder a GhostRed'}, 401)
                return
            desde_id = _safe_int(params.get('desde_id'), 0)
            limite = _safe_int(params.get('limite'), 300)
            res = gestor_db.obtener_mensajes_chat(desde_id=desde_id if desde_id > 0 else None, limite=limite)
            self._send_json(res, 200)
            return

        # ── 👻 GHOSTRED GET /api/admin/chat/mensajes ────────────────────────
        if parsed.path == '/api/admin/chat/mensajes':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            limite = _safe_int(params.get('limite'), 200)
            res = gestor_db.obtener_mensajes_chat_admin(limite=limite)
            self._send_json(res, 200)
            return


        # ── 🃏 DARKPOOL GET /api/darkpool/estado ─────────────────────────────
        if parsed.path == '/api/darkpool/estado':
            tok = self._extraer_session_token(params)
            sesion = gestor_db.validar_session_token(tok) if tok else None
            nick = sesion['nick'] if sesion else None
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_estado_darkpool_publico(nick=nick, fecha=fecha)
            self._send_json(res, 200)
            return

        # ── 🏆 RACHA GLOBAL GET /api/racha_global ──────────────────────────────
        if parsed.path == '/api/racha_global':
            tok = self._extraer_session_token(params)
            sesion = gestor_db.validar_session_token(tok) if tok else None
            nick = sesion['nick'] if sesion else _safe_str(params.get('nick'))
            fecha = _safe_str(params.get('fecha')) or None
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            res = gestor_db.obtener_estado_racha_global(nick=nick, fecha=fecha)
            self._send_json(res, 200)
            return

        # ── 🏆 RACHA GLOBAL GET /api/racha_global/ranking ──────────────────────
        if parsed.path == '/api/racha_global/ranking':
            ranking = gestor_db.obtener_ranking_racha_global(15) if hasattr(gestor_db, 'obtener_ranking_racha_global') else []
            self._send_json({"ok": True, "ranking": ranking}, 200)
            return

        # ── 🏆 RACHA GLOBAL GET /api/admin/racha_global/estado ────────────────
        if parsed.path == '/api/admin/racha_global/estado':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_estado_racha_admin(fecha=fecha)
            self._send_json(res, 200)
            return

        # ── 🃏 DARKPOOL GET /api/admin/darkpool/estado ───────────────────────
        if parsed.path == '/api/admin/darkpool/estado':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_estado_darkpool_admin(fecha=fecha)
            self._send_json(res, 200)
            return

        # ── 🔍 BÚSQUEDA DE IMÁGENES GET /api/search-images (modulo nuevo) ─────
        if parsed.path == '/api/search-images' and _buscar_portadas is not None:
            query = _safe_str(params.get('query', params.get('q', [''])))
            source = _safe_str(params.get('source', ['bgg'])).lower() or 'bgg'
            if not query:
                self._send_json({"ok": False, "error": "query_requerido", "results": []}, 400)
                return
            exclude = params.get('exclude', []) or []
            try:
                limite = max(4, min(30, int(params.get('limite', ['12'])[0])))
            except Exception:
                limite = 12
            token = os.environ.get('BGG_API_TOKEN', '').strip()
            try:
                payload = _buscar_portadas(query, source=source, exclude=exclude,
                                           limite=limite, bgg_token=token)
            except Exception as e_bp:
                print(f"⚠️ [search-images] modulo portadas fallo: {e_bp}")
                payload = None
            if payload is not None:
                self._send_json(payload, 200)
                return

        # ── 🔍 BÚSQUEDA DE IMÁGENES GET /api/search-images (fallback legado) ──
        if parsed.path == '/api/search-images':
            query = _safe_str(params.get('query', params.get('q', [''])))
            source = _safe_str(params.get('source', ['bgg'])).lower()
            if not query:
                self._send_json({"ok": False, "error": "query_requerido", "results": []}, 400)
                return
            q_core = _clean_search_query(query, source)
            providers = {'bgg': 'skipped', 'bing': 'skipped', 'wikipedia': 'skipped'}

            results = []
            headers_nav = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 AmigosJugonesBot/1.0',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
            }

            # 1. BGG (BoardGameGeek XMLAPI2 - pública, el token solo sube el rate-limit)
            bgg_token = os.environ.get('BGG_API_TOKEN', '').strip()
            if source == 'bgg' and bgg_token:
                try:
                    bgg_headers = dict(headers_nav)
                    bgg_headers['Accept'] = 'application/xml'
                    if bgg_token:
                        bgg_headers['Authorization'] = f'Bearer {bgg_token}'
                    search_url = f"https://boardgamegeek.com/xmlapi2/search?query={urllib.parse.quote(q_core)}&type=boardgame"
                    xml_data = b''
                    for attempt in range(3):
                        try:
                            req = urllib.request.Request(search_url, headers=bgg_headers)
                            with urllib.request.urlopen(req, timeout=8) as resp:
                                xml_data = resp.read()
                            break
                        except urllib.error.HTTPError as e_h:
                            if e_h.code == 429 and attempt < 2:
                                _time.sleep(1.2 * (attempt + 1))
                                continue
                            raise
                    root = ET.fromstring(xml_data)
                    items = root.findall('item')[:5]
                    ids = [it.get('id') or '' for it in items if it.get('id')]
                    if ids:
                        thing_url = f"https://boardgamegeek.com/xmlapi2/thing?id={','.join(ids)}"
                        req_thing = urllib.request.Request(thing_url, headers=bgg_headers)
                        with urllib.request.urlopen(req_thing, timeout=8) as resp_thing:
                            thing_xml = resp_thing.read()
                        thing_root = ET.fromstring(thing_xml)
                        for t_item in thing_root.findall('item'):
                            t_name = ''
                            for name_elem in t_item.findall('name'):
                                if name_elem.get('type') == 'primary':
                                    t_name = name_elem.get('value', '')
                                    break
                            if not t_name:
                                fallback_name = t_item.find('name')
                                if fallback_name is not None:
                                    t_name = fallback_name.get('value', '')
                            img_elem = t_item.find('image')
                            thumb_elem = t_item.find('thumbnail')
                            img_url = img_elem.text.strip() if img_elem is not None and img_elem.text else ''
                            thumb_url = thumb_elem.text.strip() if thumb_elem is not None and thumb_elem.text else img_url
                            if img_url:
                                results.append({
                                    "title": t_name or query,
                                    "url": img_url,
                                    "thumbnail": thumb_url,
                                    "source": "bgg"
                                })
                    providers['bgg'] = 'ok' if results else 'empty'
                except Exception as e_bgg:
                    providers['bgg'] = f"error:{type(e_bgg).__name__}"
                    print(f"⚠️ [search-images] BGG falló: {e_bgg}")

            # 2. Wikipedia PageImages + REST Summary (antes de Bing para categorías estructuradas)
            if not results and source in ('bgg', 'omdb', 'tmdb', 'videojuegos'):
                try:
                    wiki_term = q_core
                    wiki_url = f"https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch={urllib.parse.quote(wiki_term)}&gsrnamespace=0&gsrlimit=8&prop=pageimages|pageterms&wbptterms=description&pithumbsize=600&format=json"
                    wiki_headers = {
                        'User-Agent': 'AmigosJugonesBot/1.0 (https://amigosjugones.cl; contacto@amigosjugones.cl)'
                    }
                    req_w = urllib.request.Request(wiki_url, headers=wiki_headers)
                    with urllib.request.urlopen(req_w, timeout=6) as resp_w:
                        w_json = json.loads(resp_w.read().decode('utf-8', errors='ignore'))
                        qinfo = w_json.get('query', {}) or {}
                        pages_map = qinfo.get('pages', {}) or {}
                        ordered = sorted(pages_map.values(), key=lambda p: p.get('index', 999))
                        for pdata in ordered:
                            w_title = (pdata.get('title') or '').strip()
                            w_desc = ((pdata.get('terms', {}) or {}).get('description') or [''])[0].lower()
                            if not w_title or _title_overlap(wiki_term, w_title) < 0.5:
                                continue
                            if source == 'bgg' and 'game' not in w_desc:
                                continue
                            if source == 'omdb' and not any(k in w_desc for k in ('film', 'movie')):
                                continue
                            if source == 'tmdb' and not any(k in w_desc for k in ('series', 'television', 'tv')):
                                continue
                            if source == 'videojuegos' and 'game' not in w_desc:
                                continue
                            thumb_info = pdata.get('thumbnail', {})
                            w_url = thumb_info.get('source', '')
                            if not w_url:
                                try:
                                    rest_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(w_title.replace(' ', '_'))}"
                                    req_rest = urllib.request.Request(rest_url, headers=wiki_headers)
                                    with urllib.request.urlopen(req_rest, timeout=5) as resp_rest:
                                        rest_json = json.loads(resp_rest.read().decode('utf-8', errors='ignore'))
                                        w_url = ((rest_json.get('originalimage') or rest_json.get('thumbnail') or {}).get('source') or '')
                                except Exception:
                                    w_url = ''
                            if w_url:
                                results.append({
                                    "title": w_title or query,
                                    "url": w_url,
                                    "thumbnail": w_url,
                                    "source": "wikipedia"
                                })
                                if len(results) >= 6:
                                    break
                    providers['wikipedia'] = 'ok' if results else 'empty'
                except Exception as e_wiki:
                    providers['wikipedia'] = f"error:{type(e_wiki).__name__}"
                    print(f"⚠️ [search-images] Wikipedia falló: {e_wiki}")

            # 3. Fallback: Bing Image Search (si Wikipedia no devolvió resultados o source es libre/ddg)
            if not results:
                try:
                    q_term = q_core
                    if source == 'bgg':
                        q_term = f"{q_core} board game box cover"
                    elif source == 'omdb':
                        q_term = f"{q_core} movie poster"
                    elif source == 'tmdb':
                        q_term = f"{q_core} tv series poster"
                    elif source == 'videojuegos':
                        q_term = f"{q_core} video game box art"
                    bing_url = f"https://www.bing.com/images/search?q={urllib.parse.quote(q_term)}&form=HDRSC2"
                    bing_headers = {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
                    }
                    req_b = urllib.request.Request(bing_url, headers=bing_headers)
                    with urllib.request.urlopen(req_b, timeout=8) as resp_b:
                        html_b = resp_b.read().decode('utf-8', errors='ignore')
                    m_blocks = re.findall(r'murl&quot;:&quot;(https?://[^&]+?)&quot;.*?turl&quot;:&quot;(https?://[^&]+?)&quot;', html_b)
                    if not m_blocks:
                        m_urls = re.findall(r'murl&quot;:&quot;(https?://[^&]+?)&quot;', html_b)
                        m_blocks = [(u, u) for u in m_urls]
                    seen_urls = set()
                    for m_url, t_url in m_blocks:
                        if m_url in seen_urls:
                            continue
                        seen_urls.add(m_url)
                        results.append({
                            "title": query,
                            "url": m_url,
                            "thumbnail": t_url or m_url,
                            "source": "bing"
                        })
                        if len(results) >= 8:
                            break
                    providers['bing'] = 'ok' if results else 'empty'
                except Exception as e_bing:
                    providers['bing'] = f"error:{type(e_bing).__name__}"
                    print(f"⚠️ [search-images] Bing falló: {e_bing}")

            self._send_json({"ok": True, "query": query, "normalized_query": q_core, "source": source, "providers": providers, "results": results}, 200)
            return

        # ── 🖼️ PROXY DE IMÁGENES GET /api/proxy-image ────────────────────────
        if parsed.path == '/api/proxy-image':
            img_url = _safe_str(params.get('url', ['']))
            parsed_img = urllib.parse.urlparse(img_url)
            if not img_url or parsed_img.scheme not in ('http', 'https') or not parsed_img.hostname:
                self._send_json({"ok": False, "error": "url_invalida"}, 400)
                return
            try:
                addr_info = socket.getaddrinfo(parsed_img.hostname, None)
                for entry in addr_info:
                    ip_obj = ipaddress.ip_address(entry[4][0])
                    if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_multicast or ip_obj.is_reserved:
                        self._send_json({"ok": False, "error": "host_no_permitido"}, 403)
                        return
                headers_img = {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
                req_img = urllib.request.Request(img_url, headers=headers_img)
                with urllib.request.urlopen(req_img, timeout=10) as r_img:
                    ctype = (r_img.headers.get('Content-Type') or '').split(';')[0].strip().lower()
                    if not ctype.startswith('image/'):
                        self._send_json({"ok": False, "error": "tipo_no_imagen"}, 415)
                        return
                    img_bytes = r_img.read(8 * 1024 * 1024 + 1)
                    if len(img_bytes) > 8 * 1024 * 1024:
                        self._send_json({"ok": False, "error": "imagen_muy_grande"}, 413)
                        return

                self.send_response(200)
                self.send_header('Content-Type', ctype)
                self.send_header('Content-Length', str(len(img_bytes)))
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Cache-Control', 'public, max-age=86400')
                self.end_headers()
                self.wfile.write(img_bytes)
                return
            except Exception as e:
                self._send_json({"ok": False, "error": f"error_descarga_imagen: {str(e)}"}, 502)
                return

        # ─── ARCHIVOS ESTÁTICOS ───────────────────────────────────────────────
        # Bloquear acceso a archivos fuera del whitelist (evita exponer .env, .db, server.py, etc.)
        if not self._is_static_allowed(parsed.path):
            self._send_json({"ok": False, "error": "not_found"}, 404)
            return
        super().do_GET()



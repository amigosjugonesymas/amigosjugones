import json
import os
import re
import hmac
import urllib.parse
from datetime import datetime, timezone, timedelta

from routes.shared import (
    BASE_DIR, gestor_db, ADMIN_SECRET_TOKEN, _ARCADE_TOKENS,
    _time, _safe_int, _safe_str, _safe_url, HandlerBase,
)


class PostRoutesMixin(HandlerBase):
    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        MAX_BODY_SIZE = 10 * 1024 * 1024  # 10 MB — evitar DoS por Content-Length enorme
        try:
            content_length = int(self.headers.get('Content-Length', 0))
        except (ValueError, TypeError):
            content_length = 0
        if content_length > MAX_BODY_SIZE:
            self._send_json({"ok": False, "error": "payload_too_large"}, 413)
            return
        body = self.rfile.read(content_length).decode('utf-8', errors='replace') if content_length > 0 else ""

        params = {}
        content_type = self.headers.get('Content-Type', '')
        if 'application/json' in content_type:
            try:
                params = json.loads(body)
            except Exception:
                params = {}
        else:
            # form-urlencoded
            qs = urllib.parse.parse_qs(body)
            params = {k: v[0] if isinstance(v, list) and len(v) == 1 else v for k, v in qs.items()}

        # Mezclar con query params si existen
        query_params = urllib.parse.parse_qs(parsed.query)
        for k, v in query_params.items():
            if k not in params:
                params[k] = v[0] if len(v) == 1 else v

        # ─── API: JUEGOS - VALIDAR CONTRASEÑA MAESTRA DESDE EL CLIENTE ────────
        if parsed.path == '/api/juegos/validar-clave':
            try:
                pass_input = str(params.get('password', '') or '').strip()
                sec_data = gestor_db.obtener_seguridad_juegos()
                clave_real = str(sec_data.get("clave_maestra", "admin123")).strip()
                if hmac.compare_digest(pass_input.encode('utf-8'), clave_real.encode('utf-8')):
                    self._send_json({"ok": True, "mensaje": "Contraseña correcta"})
                else:
                    self._send_json({"ok": False, "error": "Contraseña incorrecta para nombre protegido."}, 401)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN - GUARDAR CONFIGURACIÓN DE SEGURIDAD DE JUEGOS ────────
        if parsed.path == '/admin/juegos-seguridad':
            token_hdr = self.headers.get('x-admin-token', '') or self.headers.get('Authorization', '').replace('Bearer ', '')
            if not token_hdr or token_hdr != ADMIN_SECRET_TOKEN:
                self._send_json({"ok": False, "error": "unauthorized"}, 401)
                return
            try:
                nueva_clave = str(params.get('clave_maestra', '') or '').strip()
                bloqueados = params.get('frases_bloqueadas', [])
                if not nueva_clave:
                    self._send_json({"ok": False, "error": "La clave maestra no puede estar vacía."}, 400)
                    return
                res = gestor_db.guardar_seguridad_juegos(nueva_clave, list(bloqueados) if isinstance(bloqueados, (list, tuple)) else [str(bloqueados)])
                self._send_json(res, 200 if res.get("ok") else 500)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: PUNTOS TRIVIA / CRÍPTICO — registro en historial_transacciones ─
        # Solo acepta TRIVIA_CORRECTA y CRIPTICO_RESUELTO para evitar abuso.
        if parsed.path == '/api/puntos/asignar':
            nick = str(params.get('nick', '')).strip()
            tipo = str(params.get('tipo', '')).strip().upper()
            TIPOS_PERMITIDOS = {'TRIVIA_CORRECTA', 'CRIPTICO_RESUELTO'}
            if not nick or tipo not in TIPOS_PERMITIDOS:
                self._send_json({"ok": False, "error": "nick_y_tipo_requeridos"}, 400)
                return
            if not gestor_db.nick_existe(nick):
                self._send_json({"ok": False, "error": "nick_no_registrado"}, 403)
                return
            try:
                # M2: leer puntos por tipo desde obtener_config_economia() en lugar de usar valor del cliente
                try:
                    _cfg_eco = gestor_db.obtener_config_economia()
                    _pts_trivia = int(_cfg_eco.get("aportes_comunitarios", {}).get("puntos_trivia_correcta", 10))
                    _pts_criptico = int(_cfg_eco.get("aportes_comunitarios", {}).get("puntos_criptico_resuelto", 15))
                except Exception:
                    _pts_trivia, _pts_criptico = 10, 15
                _pts_por_tipo = {'TRIVIA_CORRECTA': _pts_trivia, 'CRIPTICO_RESUELTO': _pts_criptico}
                puntos = _pts_por_tipo.get(tipo, 10)
                motivo = str(params.get('motivo', tipo)).strip()[:200]
                res = gestor_db.asignar_puntos(nick, puntos, tipo, motivo, 'GAS')
                if res.get("ok") and tipo in ('TRIVIA_CORRECTA', 'CRIPTICO_RESUELTO'):
                    try:
                        gestor_db.registrar_actividad_racha_global(nick, 'trivia' if tipo == 'TRIVIA_CORRECTA' else 'criptico')
                    except Exception:
                        pass
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: LOGIN CON CONTROL DE DISPOSITIVOS Y CLAVE PRIVADA ─────────
        if parsed.path == '/api/auth/login':
            phone = _safe_str(params.get('phone', params.get('telefono', '')))
            password = _safe_str(params.get('password', params.get('key', '')))
            device_id = _safe_str(params.get('device_id', ''))
            nick = _safe_str(params.get('nick', params.get('nombre', '')))

            if not phone or not password:
                self._send_json({"ok": False, "error": "datos_incompletos", "mensaje": "Teléfono y contraseña son obligatorios."}, 400)
                return

            try:
                res = gestor_db.verificar_credenciales_miembro(phone, password, device_id, nick)
                status_code = 200 if res.get("ok") else (403 if res.get("error") == "limite_dispositivos_alcanzado" else 401)
                self._send_json(res, status_code)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CREAR CONTRASEÑA PRIVADA PERSONAL ─────────────────────────
        if parsed.path == '/api/auth/crear_password_privada':
            phone = str(params.get('phone', params.get('telefono', ''))).strip()
            password = str(params.get('password', params.get('nueva_password', ''))).strip()
            clave_comunitaria = str(params.get('clave_comunitaria', params.get('clave', ''))).strip()

            if not phone or not password:
                self._send_json({"ok": False, "error": "datos_incompletos",
                                 "mensaje": "Teléfono y nueva contraseña son obligatorios."}, 400)
                return

            # Exigir la clave comunitaria para evitar account takeover sin autenticación
            if not clave_comunitaria:
                self._send_json({"ok": False, "error": "clave_comunitaria_requerida",
                                 "mensaje": "Debes ingresar la clave comunitaria del grupo para proteger tu cuenta."}, 403)
                return

            # Verificar que el miembro exista
            estado = gestor_db.obtener_estado_seguridad(phone)
            if not estado:
                self._send_json({"ok": False, "error": "miembro_no_encontrado"}, 404)
                return

            # Verificar que la clave comunitaria sea la correcta
            if not gestor_db.verificar_clave_comunitaria_simple(clave_comunitaria):
                self._send_json({"ok": False, "error": "clave_comunitaria_invalida",
                                 "mensaje": "La clave comunitaria ingresada no es correcta."}, 403)
                return

            try:
                res = gestor_db.establecer_password_privada(phone, password)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — RESETEAR DISPOSITIVOS VINCULADOS ──────────────────
        if parsed.path == '/api/admin/reset_dispositivos':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            phone = str(params.get('phone', params.get('telefono', ''))).strip()
            if not phone:
                self._send_json({"ok": False, "error": "telefono_requerido"}, 400)
                return
            try:
                res = gestor_db.admin_reset_dispositivos(phone)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — ACTUALIZAR LÍMITE GLOBAL DE DISPOSITIVOS ─────────
        if parsed.path == '/api/admin/limite_dispositivos':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                raw_lim = params.get('limite', params.get('limite_dispositivos'))
                if isinstance(raw_lim, list):
                    raw_lim = raw_lim[0] if raw_lim else None
                res = gestor_db.actualizar_limite_dispositivos(raw_lim)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — RESETEAR CONTRASEÑA PRIVADA A COMUNITARIA ─────────
        if parsed.path == '/api/admin/reset_password':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            phone = str(params.get('phone', params.get('telefono', ''))).strip()
            if not phone:
                self._send_json({"ok": False, "error": "telefono_requerido"}, 400)
                return
            try:
                res = gestor_db.admin_reset_password_privada(phone)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == '/api/admin/puntos':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            self._handle_admin_points(params)
            return

        if parsed.path == '/api/submit_score':
            arcade_token = str(params.get('arcade_token', '')).strip()
            nick_req = str(params.get('nick', '')).strip().lower()
            if isinstance(arcade_token, list): arcade_token = arcade_token[0]
            if isinstance(nick_req, list): nick_req = nick_req[0]
            token_data = _ARCADE_TOKENS.pop(arcade_token, None)
            if not arcade_token or not token_data or _time.time() > token_data.get('expires', 0):
                self._send_json({"ok": False, "error": "arcade_token_invalido_o_expirado"}, 403)
                return
            if token_data.get('nick', '').lower() != nick_req:
                self._send_json({"ok": False, "error": "nick_no_coincide_con_arcade_token"}, 403)
                return
            self._handle_submit_score(params)
            return

        if parsed.path == '/api/admin/rentas':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            res = gestor_db.liquidar_renta_diaria()
            self._send_json(res, 200)
            return

        # ─── API: TORNEOS BGA — SINCRONIZAR DESDE EXTENSIÓN ─────────────────
        if parsed.path == '/api/torneos/sincronizar':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                tournament_id = str(params.get('tournamentId', '')).strip()
                tournament_name = str(params.get('tournamentName', 'Torneo BGA')).strip()
                game = str(params.get('game', '')).strip()
                status = str(params.get('status', 'En progreso')).strip()
                current_round = params.get('currentRound')
                players = params.get('players', [])
                url = str(params.get('url', '')).strip()
                total_players = _safe_int(params.get('totalPlayers', len(players)))

                if not tournament_id:
                    self._send_json({"ok": False, "error": "tournamentId es requerido"}, 400)
                    return
                if not isinstance(players, list):
                    players = []

                # Guardar/actualizar torneo en DB (incluyendo snapshot de bracket/podio si viene desde Lunara)
                detalle_payload = None
                if params.get('bracket') or params.get('podium'):
                    detalle_payload = {
                        'bracket': params.get('bracket'),
                        'podium': params.get('podium'),
                        'fromResultsView': bool(params.get('fromResultsView'))
                    }
                gestor_db.guardar_torneo({
                    'tournament_id': tournament_id,
                    'tournament_name': tournament_name,
                    'game': game,
                    'status': status,
                    'current_round': current_round,
                    'bga_url': url,
                    'total_players': total_players,
                    'detalle_json': detalle_payload
                })

                # Obtener todos los jugadores AJ para fuzzy matching
                jugadores_aj = gestor_db.obtener_jugadores_todos()
                matched_members = {}

                def normalize(s):
                    import unicodedata
                    s = str(s).lower().strip()
                    s = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
                    return s

                def fuzzy_match(bga_name, jugadores):
                    bga_norm = normalize(bga_name)
                    # 1. Prioridad Máxima: coincidencia exacta con bga_username configurado
                    for j in jugadores:
                        if j.get('bga_username') and normalize(j['bga_username']) == bga_norm:
                            return j
                    # 2. Coincidencia exacta con nick_web
                    for j in jugadores:
                        if j.get('nick_web') and normalize(j['nick_web']) == bga_norm:
                            return j
                    # 3. Coincidencia exacta con nick del jugador
                    for j in jugadores:
                        if j.get('nick') and normalize(j['nick']) == bga_norm:
                            return j
                    # 4. Coincidencia exacta con nombre de agenda admin
                    for j in jugadores:
                        if j.get('nombre_agenda_admin') and normalize(j['nombre_agenda_admin']) == bga_norm:
                            return j
                    # 5. Coincidencia parcial / substring
                    for j in jugadores:
                        nick_norm = normalize(j.get('nick', ''))
                        nick_web_norm = normalize(j.get('nick_web', ''))
                        bga_user_norm = normalize(j.get('bga_username', ''))
                        agenda_norm = normalize(j.get('nombre_agenda_admin', ''))
                        if bga_norm and ((bga_norm in nick_norm or nick_norm in bga_norm) or
                                         (nick_web_norm and (bga_norm in nick_web_norm or nick_web_norm in bga_norm)) or
                                         (bga_user_norm and (bga_norm in bga_user_norm or bga_user_norm in bga_norm)) or
                                         (agenda_norm and (bga_norm in agenda_norm or agenda_norm in bga_norm))):
                            return j
                    return None

                matched_players = 0
                points_assigned = []

                # Solo asignar puntos si el torneo está terminado (status indica final)
                is_finished = any(kw in status.lower() for kw in ['finaliz', 'terminad', 'complet', 'finish', 'ended', 'over'])

                for player in players:
                    if isinstance(player, dict):
                        bga_name = _safe_str(player.get('name', ''))
                        rank = _safe_int(player.get('rank', 999), 999)
                        score = _safe_str(player.get('score', ''))
                        eliminated = bool(player.get('eliminated', False))
                        bga_user_id = _safe_str(player.get('bgaUserId', ''))
                    elif isinstance(player, str):
                        bga_name = player.strip()
                        rank = 999
                        score = ''
                        eliminated = False
                        bga_user_id = ''
                    else:
                        continue

                    if not bga_name:
                        continue

                    # Buscar coincidencia en jugadores AJ
                    matched = fuzzy_match(bga_name, jugadores_aj)

                    # Guardar participante en DB (queda siempre registrado para presentes o futuros registros)
                    gestor_db.guardar_participante_torneo({
                        'tournament_id': tournament_id,
                        'bga_username': bga_name,
                        'nick_aj': matched['nick'] if matched else None,
                        'jugador_id': None,
                        'rank_actual': rank,
                        'score': score,
                        'eliminado': 1 if eliminated else 0
                    })

                    if matched:
                        esta_registrado_web = bool(
                            (matched.get('nick_web') or '').strip() or
                            int(matched.get('tiene_clave_privada', 0) or 0) == 1 or
                            bool(matched.get('password_hash'))
                        )
                        matched_players += 1
                        matched_members[bga_name.lower()] = {
                            'bga_username': bga_name,
                            'nick_aj': matched.get('nick'),
                            'nick_web': matched.get('nick_web'),
                            'nombre_agenda': matched.get('nombre_agenda_admin'),
                            'telefono': matched.get('telefono'),
                            'puntos': matched.get('puntos', 0),
                            'registrado_web': esta_registrado_web
                        }

                        # Acreditar puntos directo cuando el torneo terminó y el jugador está vinculado
                        # (sin exigir registro previo en la web; si aún no está vinculado queda pendiente).
                        if is_finished and rank < 999:
                            if not gestor_db.esta_puntos_asignados(tournament_id, bga_name):
                                pts, reason = gestor_db.obtener_puntos_torneo_bga(rank)
                                gestor_db.sumar_puntos_jugador(matched['nick'], pts, f"Torneo BGA: {tournament_name} — {reason}")
                                gestor_db.marcar_puntos_asignados(tournament_id, bga_name, pts)
                                points_assigned.append({
                                    'nick': matched['nick'],
                                    'bga_username': bga_name,
                                    'rank': rank,
                                    'points': pts,
                                    'reason': reason
                                })

                self._send_json({
                    "ok": True,
                    "tournament_id": tournament_id,
                    "tournament_name": tournament_name,
                    "total_players": total_players,
                    "matched_players": matched_players,
                    "matched_members": matched_members,
                    "points_assigned": points_assigned,
                    "is_finished": is_finished,
                    "mensaje": f"Torneo '{tournament_name}' sincronizado. {matched_players} miembros AJ identificados."
                })
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: TORNEOS BGA — FINALIZAR Y LIMPIAR DB ──────────────────────
        if parsed.path == '/api/torneos/finalizar':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                tournament_id = str(params.get('tournamentId', '')).strip()
                if not tournament_id:
                    self._send_json({"ok": False, "error": "tournamentId es requerido"}, 400)
                    return
                res = gestor_db.finalizar_torneo(tournament_id)
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — VINCULAR MIEMBRO CON USUARIO BGA / NICK (MAPEO DE 4 NOMBRES) ─
        if parsed.path in ('/api/admin/vincular_bga', '/api/admin/vincular_identidad'):
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                identificador = _safe_str(params.get('telefono', params.get('nick', params.get('identificador', ''))))
                bga_username = _safe_str(params.get('bga_username')) if params.get('bga_username') is not None else None
                nuevo_nick = _safe_str(params.get('nuevo_nick')) if params.get('nuevo_nick') is not None else None
                nombre_agenda = _safe_str(params.get('nombre_agenda')) if params.get('nombre_agenda') is not None else None
                nick_web = _safe_str(params.get('nick_web')) if params.get('nick_web') is not None else None

                if not identificador:
                    self._send_json({"ok": False, "error": "telefono_o_nick_requerido"}, 400)
                    return

                res = gestor_db.vincular_jugador_bga(
                    identificador=identificador,
                    bga_username=bga_username,
                    nuevo_nick=nuevo_nick,
                    nombre_agenda=nombre_agenda,
                    nick_web=nick_web
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — GUARDAR CONFIGURACIÓN ECONÓMICA EN CALIENTE ────────
        if parsed.path == '/api/admin/config_economia':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                nueva_cfg = params.get('config')
                if not isinstance(nueva_cfg, dict):
                    nueva_cfg = {k: v for k, v in params.items() if k not in ('admin_token',)}
                res = gestor_db.guardar_config_economia(nueva_cfg)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — RECONCILIAR MANUALMENTE TORNEOS PENDIENTES ─────────
        if parsed.path == '/api/admin/reconciliar_torneos':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                identificador = _safe_str(params.get('identificador', params.get('telefono', params.get('nick', ''))))
                if not identificador:
                    self._send_json({"ok": False, "error": "identificador_requerido"}, 400)
                    return
                pts = gestor_db.reconciliar_puntos_torneos_pendientes(identificador)
                total = sum(int(str(p.get("points", 0) or 0)) for p in pts)
                self._send_json({
                    "ok": True,
                    "puntos_acreditados": pts,
                    "total_puntos_sumados": total,
                    "mensaje": f"Se liquidaron {len(pts)} torneo(s) acreditando +{total} PTS." if pts else "No se encontraron torneos pendientes para este miembro."
                }, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ADMIN — CREAR / OTORGAR MEDALLAS ───────────────────────────
        if parsed.path == '/api/admin/medallas/crear':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                res = gestor_db.crear_medalla_catalogo(
                    _safe_str(params.get('nombre', '')),
                    _safe_str(params.get('emoji', '🏅')),
                    _safe_str(params.get('color', '#ffd700')),
                    _safe_str(params.get('descripcion', '')),
                    _safe_str(params.get('codigo', '')),
                    _safe_str(params.get('gatillante', 'MANUAL')),
                    _safe_int(params.get('meta_valor', 0), 0),
                    _safe_int(params.get('bonus_puntos', 0), 0),
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == '/api/admin/medallas/otorgar':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                res = gestor_db.otorgar_medalla_jugador(
                    _safe_str(params.get('nick', '')),
                    _safe_str(params.get('codigo_medalla', '')),
                    _safe_str(params.get('motivo', '')),
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == '/api/admin/medallas/verificar_automaticas':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                nick_param = _safe_str(params.get('nick', ''))
                if nick_param:
                    nuevas = gestor_db.verificar_y_otorgar_medallas_automaticas(nick_param)
                    self._send_json({"ok": True, "nick": nick_param, "nuevas": nuevas, "total": len(nuevas)})
                else:
                    res = gestor_db.verificar_medallas_todos_los_jugadores()
                    self._send_json(res, 200 if res.get("ok") else 500)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: GUARDAR JSON (Skin engine / admin-skins.html) ──────────────
        if parsed.path == '/save-json':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                file_name = params.get('file', '')
                if isinstance(file_name, list):
                    file_name = file_name[0]
                file_name = os.path.basename(str(file_name).strip())  # sanitize
                if not file_name.endswith('.json'):
                    self._send_json({"ok": False, "error": "solo_archivos_json_permitidos"}, 400)
                    return
                data_to_write = params.get('data')
                if not file_name or data_to_write is None:
                    self._send_json({"ok": False, "error": "file y data son requeridos"}, 400)
                    return
                target_path = os.path.join(BASE_DIR, file_name)
                if isinstance(data_to_write, str):
                    try:
                        parsed_json = json.loads(data_to_write)
                    except Exception:
                        self._send_json({"ok": False, "error": "json_invalido"}, 400)
                        return
                    if not isinstance(parsed_json, (dict, list)):
                        self._send_json({"ok": False, "error": "data_debe_ser_objeto_o_lista"}, 400)
                        return
                    json_str = json.dumps(parsed_json, ensure_ascii=False, indent=2)
                elif isinstance(data_to_write, (dict, list)):
                    json_str = json.dumps(data_to_write, ensure_ascii=False, indent=2)
                else:
                    self._send_json({"ok": False, "error": "data_debe_ser_objeto_o_lista"}, 400)
                    return
                with open(target_path, 'w', encoding='utf-8') as f:
                    f.write(json_str)
                print(f"✅ [save-json] Guardado: {file_name}")
                self._send_json({"ok": True, "file": file_name})
            except Exception as e:
                print(f"❌ [save-json] Error: {e}")
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == '/api/debit_points':
            nick = params.get('nick', '')
            game = params.get('game', 'arcade')
            # M2: ignorar 'amount' del cliente; el costo lo determina obtener_config_economia()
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
                try:
                    costo_real = int(gestor_db.obtener_config_economia().get("arcade", {}).get("costo_ficha_entrada", 10))
                except Exception:
                    costo_real = 10
                import secrets as _sec
                _ak = _sec.token_hex(16)
                _ARCADE_TOKENS[_ak] = {"nick": nick, "game": game, "expires": _time.time() + 600}
                self._send_json({"ok": True, "nick": nick, "remaining": saldo, "debited": costo_real,
                                 "arcade_token": _ak})
            else:
                self._send_json({"ok": False, "error": "saldo_insuficiente_o_usuario_no_encontrado"}, 400)
            return

        # ─── API: VOTAR EN ENCUESTA GEEK (+1 PTS al votante) ─────────────────
        if parsed.path == '/api/encuestas/votar':
            nick = params.get('nick', '')
            if isinstance(nick, list): nick = nick[0]
            nick = str(nick).strip()

            encuesta_id = _safe_int(params.get('encuesta_id', 0), 0)
            score = _safe_int(params.get('score', 0), 0)

            comentario = params.get('comentario', '')
            if isinstance(comentario, list): comentario = comentario[0]
            comentario = str(comentario).strip()

            if not nick or not encuesta_id or score < 1 or score > 10:
                self._send_json({"ok": False, "error": "Parámetros inválidos (nick, encuesta_id, score 1-10)"}, 400)
                return

            try:
                res = gestor_db.registrar_voto(encuesta_id, nick, score, comentario)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CREAR NUEVA ENCUESTA SEMANAL (admin/Lunara) ────────────────
        if parsed.path == '/api/encuestas/nueva':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            categoria = params.get('categoria', '')
            if isinstance(categoria, list): categoria = categoria[0]
            categoria = str(categoria).strip().lower()

            catalogo_id_raw = params.get('catalogo_id', None)
            catalogo_id = _safe_int(catalogo_id_raw, None) if catalogo_id_raw else None

            if not categoria:
                self._send_json({"ok": False, "error": "categoria requerida"}, 400)
                return

            try:
                res = gestor_db.crear_encuesta_semanal(categoria, catalogo_id)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: AGREGAR ÍTEM AL CATÁLOGO (Lunara / admin) ──────────────────
        if parsed.path == '/api/encuestas/catalogo':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            categoria = params.get('categoria', '')
            if isinstance(categoria, list): categoria = categoria[0]
            nombre = params.get('nombre', '')
            if isinstance(nombre, list): nombre = nombre[0]
            descripcion = params.get('descripcion', None)
            if isinstance(descripcion, list): descripcion = descripcion[0]
            anio_raw = params.get('anio', None)
            anio = None
            if anio_raw:
                try:
                    anio = int(anio_raw if not isinstance(anio_raw, list) else anio_raw[0])
                except (ValueError, TypeError):
                    anio = None

            if not categoria or not nombre:
                self._send_json({"ok": False, "error": "categoria y nombre son obligatorios"}, 400)
                return

            try:
                res = gestor_db.agregar_al_catalogo(categoria, nombre, descripcion, None, anio)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CREAR NUEVA JUNTA / MESA ──────────────────────────────────
        if parsed.path == '/api/juntas':
            juego = str(params.get('juego', '')).strip()
            fecha = str(params.get('fecha', '')).strip()
            hora = str(params.get('hora', '')).strip()
            lugar = str(params.get('lugar', '')).strip()
            comuna_sector = str(params.get('comuna_sector', '')).strip()
            cupos_totales = params.get('cupos_totales', 4)
            organizador_nick = str(params.get('organizador_nick', '')).strip()
            organizador_whatsapp = str(params.get('organizador_whatsapp', '')).strip()
            descripcion_notas = str(params.get('descripcion_notas', '')).strip()

            if not juego or not fecha or not lugar or not organizador_nick:
                self._send_json({"ok": False, "error": "juego, fecha, lugar y organizador_nick son obligatorios"}, 400)
                return

            try:
                res = gestor_db.crear_junta(
                    juego=juego, fecha=fecha, hora=hora, lugar=lugar,
                    comuna_sector=comuna_sector, cupos_totales=cupos_totales,
                    organizador_nick=organizador_nick, organizador_whatsapp=organizador_whatsapp,
                    descripcion_notas=descripcion_notas
                )
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ANOTARSE EN MESA / JUNTA ──────────────────────────────────
        if parsed.path == '/api/juntas/unirse':
            junta_id = _safe_int(params.get('junta_id', 0), 0)
            nick = str(params.get('nick', '')).strip()
            whatsapp = str(params.get('whatsapp', '')).strip()

            if not junta_id or not nick:
                self._send_json({"ok": False, "error": "junta_id y nick son obligatorios"}, 400)
                return

            try:
                res = gestor_db.unirse_a_junta(junta_id, nick, whatsapp)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: BAJARSE DE MESA / JUNTA ───────────────────────────────────
        if parsed.path == '/api/juntas/bajarse':
            junta_id = _safe_int(params.get('junta_id', 0), 0)
            nick = str(params.get('nick', '')).strip()

            if not junta_id or not nick:
                self._send_json({"ok": False, "error": "junta_id y nick son obligatorios"}, 400)
                return

            try:
                res = gestor_db.bajarse_de_junta(junta_id, nick)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CANCELAR MESA / JUNTA ─────────────────────────────────────
        if parsed.path == '/api/juntas/cancelar':
            is_admin = self._check_admin_token(params)
            junta_id = _safe_int(params.get('junta_id', 0), 0)
            nick = str(params.get('nick', '')).strip()
            if is_admin and not nick:
                nick = 'admin'

            if not junta_id or not nick:
                self._send_json({"ok": False, "error": "junta_id y nick son obligatorios"}, 400)
                return

            try:
                res = gestor_db.cancelar_junta(junta_id, nick, es_admin=is_admin)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: HEARTBEAT (PRESENCIA ONLINE) ─────────────────────────────
        if parsed.path == '/api/heartbeat':
            nick = str(params.get('nick', '')).strip()
            pagina = str(params.get('pagina', 'inicio')).strip()
            avatar_url = _safe_url(str(params.get('avatar_url', '') or '').strip()) or None

            if not nick or nick == 'Invitado':
                self._send_json({"ok": False, "error": "nick requerido"}, 400)
                return
            try:
                res = gestor_db.heartbeat(nick, pagina, avatar_url)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ANALYTICS — REGISTRAR PAGEVIEW ──────────────────────────
        if parsed.path == '/api/analytics/pageview':
            visitor_id = str(params.get('visitor_id', '')).strip()
            pagina     = str(params.get('pagina', '/')).strip()
            titulo     = str(params.get('titulo', '') or '').strip() or None
            nick       = str(params.get('nick', '') or '').strip() or None
            tipo       = str(params.get('tipo', 'visitante')).strip()
            dispositivo = str(params.get('dispositivo', 'desktop')).strip()
            referrer   = str(params.get('referrer', '') or '').strip() or None
            session_id = str(params.get('session_id', '') or '').strip() or None

            if not visitor_id or not pagina:
                self._send_json({"ok": False, "error": "visitor_id y pagina son obligatorios"}, 400)
                return

            # Validar dispositivo
            if dispositivo not in ('mobile', 'desktop', 'tablet'):
                dispositivo = 'desktop'
            # Validar tipo_usuario
            if tipo not in ('visitante', 'miembro'):
                tipo = 'visitante'
            # Si tiene nick, forzar tipo miembro
            if nick:
                tipo = 'miembro'
            else:
                nick = None

            try:
                res = gestor_db.registrar_visita(
                    visitor_id=visitor_id,
                    pagina=pagina,
                    titulo_pagina=titulo,
                    nick=nick,
                    tipo_usuario=tipo,
                    dispositivo=dispositivo,
                    referrer=referrer,
                    session_id=session_id
                )
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: ANALYTICS — ACTUALIZAR DURACIÓN EN PÁGINA ──────────────
        if parsed.path == '/api/analytics/duracion':
            visita_id  = _safe_int(params.get('visita_id', 0), 0)
            duracion   = _safe_int(params.get('duracion_seg', 0), 0)

            if not visita_id:
                self._send_json({"ok": False, "error": "visita_id es obligatorio"}, 400)
                return
            try:
                res = gestor_db.actualizar_duracion_visita(visita_id, duracion)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: GUARDAR AVATAR DE PERFIL ───────────────────────────────
        if parsed.path == '/api/perfil/avatar':
            nick = str(params.get('nick', '')).strip()
            avatar_url = _safe_url(str(params.get('avatar_url', '')).strip())

            if not nick or not avatar_url:
                self._send_json({"ok": False, "error": "nick y avatar_url son obligatorios (debe comenzar con https://)"},  400)
                return
            try:
                res = gestor_db.guardar_avatar(nick, avatar_url)
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CREAR/EDITAR EN SALÓN DE HONOR (ADMIN) ─────────────────────
        if parsed.path == '/api/admin/logros':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                logro_id = _safe_int(params.get('id', 0), 0)
                nick = str(params.get('nick', '')).strip()
                titulo = str(params.get('titulo', '')).strip()
                descripcion = str(params.get('descripcion', '')).strip()
                categoria = str(params.get('categoria', 'general')).strip()
                emoji = str(params.get('emoji_categoria', params.get('emoji', '🎖️'))).strip()
                fecha_logro = params.get('fecha_logro', None)
                instagram_user = params.get('instagram_user', None)
                instagram_url = params.get('instagram_url', None)
                enlace = params.get('enlace_referencia', params.get('enlace', None))
                imagen_url = params.get('imagen_url', None)
                destacado = _safe_int(params.get('destacado', 0), 0)
                visible = _safe_int(params.get('visible', 1), 1)

                if logro_id > 0:
                    res = gestor_db.editar_logro_externo(
                        logro_id,
                        titulo=titulo,
                        descripcion=descripcion,
                        categoria=categoria,
                        emoji_categoria=emoji,
                        fecha_logro=fecha_logro,
                        instagram_user=instagram_user,
                        instagram_url=instagram_url,
                        enlace_referencia=enlace,
                        imagen_url=imagen_url,
                        destacado=destacado,
                        visible=visible
                    )
                    self._send_json({"ok": True, "id": logro_id, "actualizado": res})
                else:
                    if not nick or not titulo or not descripcion:
                        self._send_json({"ok": False, "error": "nick, titulo y descripcion son obligatorios"}, 400)
                        return
                    new_id = gestor_db.crear_logro_externo(
                        nick=nick,
                        titulo=titulo,
                        descripcion=descripcion,
                        categoria=categoria,
                        emoji=emoji,
                        fecha_logro=fecha_logro,
                        instagram_user=instagram_user,
                        instagram_url=instagram_url,
                        enlace=enlace,
                        imagen_url=imagen_url,
                        destacado=destacado
                    )
                    self._send_json({"ok": True, "id": new_id, "creado": True})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CREAR/EDITAR PREMIO DE TEMPORADA (ADMIN) ───────────────────
        if parsed.path == '/api/admin/premios':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            try:
                premio_id = _safe_int(params.get('id', 0), 0)
                temporada = str(params.get('temporada', '2026-T1')).strip()
                titulo = str(params.get('titulo', '')).strip()
                descripcion_general = str(params.get('descripcion_general', params.get('descripcion', ''))).strip()
                donante = str(params.get('donante', '')).strip()
                descripcion_donante = params.get('descripcion_donante', None)
                meta_puntos = _safe_int(params.get('meta_puntos', 1000), 1000)
                tipo_premio = str(params.get('tipo_premio', 'juego_mesa')).strip()
                emoji_tipo = str(params.get('emoji_tipo', '🎲')).strip()
                imagen_url = params.get('imagen_url', None)
                activo = _safe_int(params.get('activo', 1), 1)
                orden = _safe_int(params.get('orden', 1), 1)

                if premio_id > 0:
                    res = gestor_db.editar_premio(
                        premio_id,
                        titulo=titulo,
                        descripcion_general=descripcion_general,
                        donante=donante,
                        descripcion_donante=descripcion_donante,
                        meta_puntos=meta_puntos,
                        tipo_premio=tipo_premio,
                        emoji_tipo=emoji_tipo,
                        imagen_url=imagen_url,
                        activo=activo,
                        orden=orden
                    )
                    self._send_json({"ok": True, "id": premio_id, "actualizado": res})
                else:
                    if not titulo or not descripcion_general or not donante:
                        self._send_json({"ok": False, "error": "titulo, descripcion_general y donante son obligatorios"}, 400)
                        return
                    new_id = gestor_db.crear_premio(
                        temporada=temporada,
                        titulo=titulo,
                        descripcion_general=descripcion_general,
                        donante=donante,
                        descripcion_donante=descripcion_donante,
                        meta_puntos=meta_puntos,
                        tipo_premio=tipo_premio,
                        emoji_tipo=emoji_tipo,
                        imagen_url=imagen_url,
                        orden=orden
                    )
                    self._send_json({"ok": True, "id": new_id, "creado": True})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CUMPLEAÑOS — GUARDAR / ACTUALIZAR (POST) ───────────────────
        if parsed.path == '/api/cumpleanos/guardar':
            nick = str(params.get('nick', '')).strip()
            dia = _safe_int(params.get('dia', 0), 0)
            mes = _safe_int(params.get('mes', 0), 0)
            saludo_raw = params.get('saludo_publico', True)
            if isinstance(saludo_raw, str):
                saludo_publico = saludo_raw.lower() not in ('0', 'false', 'no')
            else:
                saludo_publico = bool(saludo_raw)

            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            if not (1 <= dia <= 31) or not (1 <= mes <= 12):
                self._send_json({"ok": False, "error": "dia_o_mes_invalido", "mensaje": "Día (1-31) y Mes (1-12) son obligatorios."}, 400)
                return

            try:
                res = gestor_db.guardar_cumpleanos(nick, dia, mes, saludo_publico)
                if res.get("ok"):
                    gestor_db.exportar_cumpleanos_json()
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CUMPLEAÑOS — BORRAR (POST) ─────────────────────────────────
        if parsed.path == '/api/cumpleanos/borrar':
            nick = str(params.get('nick', '')).strip()
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                res = gestor_db.borrar_cumpleanos(nick)
                if res.get("ok"):
                    gestor_db.exportar_cumpleanos_json()
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: CUMPLEAÑOS — EXPORTAR JSON (POST/GET) ───────────────────────
        if parsed.path == '/api/cumpleanos/exportar':
            try:
                res = gestor_db.exportar_cumpleanos_json()
                self._send_json(res, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: MERCADO JUGÓN NATIVO — ACCIONES (POST) ──────────────────────
        # POST /api/mercado/publicar
        if parsed.path == '/api/mercado/publicar':
            nick = str(params.get('nick', '')).strip()
            categoria = str(params.get('categoria', 'Vender')).strip()
            titulo = str(params.get('titulo', '')).strip()
            estado = str(params.get('estado', 'Nuevo')).strip()
            descripcion = str(params.get('descripcion', '')).strip()
            foto = _safe_url(str(params.get('foto', params.get('foto_url', ''))).strip())
            precio = params.get('precio', params.get('precio_clp', 0))
            disponibles = params.get('disponibles', 1)
            contacto = str(params.get('contacto', params.get('contacto_instagram', ''))).strip()

            if not nick or not titulo:
                self._send_json({"ok": False, "error": "nick_y_titulo_requeridos", "mensaje": "El título del producto es obligatorio."}, 400)
                return

            try:
                res = gestor_db.publicar_en_mercado(
                    nick=nick,
                    categoria=categoria,
                    titulo=titulo,
                    estado_producto=estado,
                    descripcion=descripcion,
                    foto_url=foto,
                    precio_clp=precio,
                    disponibles=disponibles,
                    contacto_instagram=contacto
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/mercado/vender
        if parsed.path == '/api/mercado/vender':
            pub_id = _safe_int(params.get('id', params.get('publicacion_id', 0)), 0)
            nick = str(params.get('nick', '')).strip()
            if not pub_id or not nick:
                self._send_json({"ok": False, "error": "id_y_nick_requeridos"}, 400)
                return
            # Seguridad #4: verificar que el nick existe en la DB antes de permitir la operación
            if not gestor_db.nick_existe(nick) and not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "nick_no_registrado"}, 403)
                return
            try:
                res = gestor_db.marcar_producto_vendido(pub_id, nick)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/mercado/eliminar
        if parsed.path in ('/api/mercado/eliminar', '/api/mercado/borrar'):
            pub_id = _safe_int(params.get('id', params.get('publicacion_id', 0)), 0)
            nick = str(params.get('nick', '')).strip()
            if not pub_id or not nick:
                self._send_json({"ok": False, "error": "id_y_nick_requeridos"}, 400)
                return
            # Seguridad #4: verificar que el nick existe en la DB antes de permitir la operación
            if not gestor_db.nick_existe(nick) and not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "nick_no_registrado"}, 403)
                return
            try:
                res = gestor_db.eliminar_publicacion_mercado(pub_id, nick)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/mercado/exportar
        if parsed.path == '/api/mercado/exportar':
            try:
                res = gestor_db.exportar_mercado_json()
                self._send_json({"ok": True, "resumen": res}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: RADAR JUGÓN NATIVO (POST) (PASO 9) ──────────────────────────
        # POST /api/radar/guardar
        if parsed.path == '/api/radar/guardar':
            nick = _safe_str(params.get('nick'))
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                dias_raw = params.get('dias_disponibles', [])
                dias_list = dias_raw if isinstance(dias_raw, list) else [str(dias_raw)]
                res = gestor_db.guardar_radar(
                    nick=nick,
                    zona=_safe_str(params.get('zona'), 'Sector Santiago'),
                    estilos=_safe_str(params.get('estilos')),
                    favoritos=_safe_str(params.get('favoritos')),
                    coleccion=_safe_str(params.get('coleccion')),
                    dias_disponibles=dias_list,
                    horario_preferido=_safe_str(params.get('horario_preferido'), 'Tarde / Noche (17:00 - 21:00)'),
                    busca_jugadores_para=_safe_str(params.get('busca_jugadores_para'))
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/radar/eliminar o /api/radar/borrar
        if parsed.path in ('/api/radar/eliminar', '/api/radar/borrar'):
            nick = _safe_str(params.get('nick'))
            if not nick:
                self._send_json({"ok": False, "error": "nick_requerido"}, 400)
                return
            try:
                res = gestor_db.eliminar_radar_miembro(nick)
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/radar/exportar
        if parsed.path == '/api/radar/exportar':
            try:
                res = gestor_db.exportar_radar_json()
                self._send_json({"ok": True, "resumen": res}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ─── API: MISIONES DIARIAS Y PRUEBAS EFÍMERAS (POST) (FASE 5) ────────
        # POST /api/misiones/subir_pruebas
        # Acepta JSON con { "nick": "...", "fecha": "YYYY-MM-DD", "imagenes": [ { "base64": "...", "nombre": "p1.webp" } ] }
        # Guarda las imágenes temporalmente en uploads/temp_misiones/
        if parsed.path == '/api/misiones/subir_pruebas':
            nick = _safe_str(params.get('nick'))
            _fecha_raw = _safe_str(params.get('fecha'), datetime.now(timezone.utc).strftime('%Y-%m-%d'))
            fecha = re.sub(r'[^0-9\-]', '', _fecha_raw)[:10]  # solo YYYY-MM-DD
            if not fecha:
                fecha = datetime.now(timezone.utc).strftime('%Y-%m-%d')
            imagenes = params.get('imagenes', [])
            if not nick or not imagenes:
                self._send_json({"ok": False, "error": "nick_e_imagenes_requeridos"}, 400)
                return
            try:
                import base64
                import uuid
                guardadas = []
                dest_dir = os.path.join(BASE_DIR, "uploads", "temp_misiones")
                os.makedirs(dest_dir, exist_ok=True)

                # Garbage Collection preventivo (SIM-02): purgar fotos huérfanas > 48 horas
                try:
                    ahora_ts = datetime.now(timezone.utc).timestamp()
                    for f_existente in os.listdir(dest_dir):
                        ruta_existente = os.path.join(dest_dir, f_existente)
                        if os.path.isfile(ruta_existente):
                            if ahora_ts - os.path.getmtime(ruta_existente) > 172800: # 48 horas
                                os.remove(ruta_existente)
                except Exception:
                    pass

                for idx, img_data in enumerate(imagenes):
                    if not isinstance(img_data, dict):
                        continue
                    b64_str = _safe_str(img_data.get('base64', ''))
                    if ',' in b64_str:
                        b64_str = b64_str.split(',', 1)[1]
                    file_bytes = base64.b64decode(b64_str)
                    clean_nick = re.sub(r'[^a-zA-Z0-9_-]', '', nick)
                    img_name = _safe_str(img_data.get('nombre', ''))
                    ext = "webp" if "webp" in img_name.lower() else "jpg"
                    unique_name = f"{fecha}_{clean_nick}_{uuid.uuid4().hex[:8]}_{idx+1}.{ext}"
                    file_path = os.path.join(dest_dir, unique_name)
                    if not os.path.realpath(file_path).startswith(os.path.realpath(dest_dir)):
                        continue
                    with open(file_path, "wb") as f_img:
                        f_img.write(file_bytes)
                    guardadas.append(f"/uploads/temp_misiones/{unique_name}")

                self._send_json({"ok": True, "urls": guardadas, "total": len(guardadas)}, 200)
            except Exception as e:
                self._send_json({"ok": False, "error": f"Error subiendo pruebas: {e}"}, 500)
            return

        # POST /api/misiones/entregar
        if parsed.path == '/api/misiones/entregar':
            nick = _safe_str(params.get('nick'))
            _fecha_raw = _safe_str(params.get('fecha'), datetime.now(timezone.utc).strftime('%Y-%m-%d'))
            fecha = re.sub(r'[^0-9\-]', '', _fecha_raw)[:10]  # solo YYYY-MM-DD
            if not fecha:
                fecha = datetime.now(timezone.utc).strftime('%Y-%m-%d')
            tipo = _safe_str(params.get('tipo'), 'grupal')
            desafios_raw = params.get('desafios', [])
            desafios = desafios_raw if isinstance(desafios_raw, list) else [str(desafios_raw)]
            pruebas_raw = params.get('pruebas', [])
            pruebas = pruebas_raw if isinstance(pruebas_raw, list) else [str(pruebas_raw)]
            if not nick or not desafios:
                self._send_json({"ok": False, "error": "nick_y_desafios_requeridos"}, 400)
                return
            try:
                res = gestor_db.registrar_entrega_mision(
                    nick=nick,
                    fecha_mision=fecha,
                    tipo_mision=tipo,
                    desafios_completados=desafios,
                    pruebas_urls=pruebas
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # POST /api/misiones/moderar
        # 1-Check Admin: aprueba o rechaza y purga físicamente las imágenes del servidor
        if parsed.path == '/api/misiones/moderar':
            if not self._is_admin(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            mision_id_raw = params.get('mision_id')
            mision_id = _safe_int(mision_id_raw)
            accion = _safe_str(params.get('accion'), 'aprobar')
            admin_nick = _safe_str(params.get('admin_nick'), 'Admin')
            comentario = _safe_str(params.get('comentario'))
            puntos = _safe_int(params.get('puntos'), 7)
            if not mision_id:
                self._send_json({"ok": False, "error": "mision_id_requerido"}, 400)
                return
            try:
                res = gestor_db.moderar_mision(
                    mision_id=mision_id,
                    accion=accion,
                    admin_nick=admin_nick,
                    comentario=comentario,
                    puntos_custom=puntos
                )
                self._send_json(res, 200 if res.get("ok") else 400)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ── POST /api/solicitudes/miembro_destacado ─────────────────────────
        if parsed.path == '/api/solicitudes/miembro_destacado':
            nick = _safe_str(params.get('nick'))
            categoria = _safe_str(params.get('categoria')).lower()
            nombre_proyecto = _safe_str(params.get('nombre_proyecto'))
            enlace = _safe_str(params.get('enlace'))
            descripcion = _safe_str(params.get('descripcion'))
            imagen_url = _safe_str(params.get('imagen_url'))
            if not nick or not categoria or not nombre_proyecto or not enlace:
                self._send_json({'ok': False, 'error': 'Campos nick, categoria, nombre_proyecto y enlace son obligatorios'}, 400)
                return
            res = gestor_db.guardar_solicitud_miembro(nick, categoria, nombre_proyecto, enlace, descripcion, imagen_url)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── POST /api/admin/solicitudes_miembros ────────────────────────────
        if parsed.path == '/api/admin/solicitudes_miembros':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            estado_filtro = _safe_str(params.get('estado', 'pendiente')) or 'pendiente'
            resultado = gestor_db.listar_solicitudes_miembros(estado_filtro)
            self._send_json({'ok': True, 'solicitudes': resultado, 'total': len(resultado)}, 200)
            return

        # ── POST /api/admin/moderar_solicitud ───────────────────────────────
        if parsed.path == '/api/admin/moderar_solicitud':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            try:
                sol_id = int(_safe_str(params.get('solicitud_id', '0')) or 0)
            except (ValueError, TypeError):
                sol_id = 0
            accion = _safe_str(params.get('accion')).lower()
            admin_nick = _safe_str(params.get('admin_nick', 'Admin')) or 'Admin'
            if not sol_id or not accion:
                self._send_json({'ok': False, 'error': 'solicitud_id y accion son obligatorios'}, 400)
                return
            res = gestor_db.moderar_solicitud_miembro(sol_id, accion, admin_nick)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── POST /api/solicitudes/evento ────────────────────────────────────
        if parsed.path == '/api/solicitudes/evento':
            nick = _safe_str(params.get('nick'))
            categoria = _safe_str(params.get('categoria', 'Evento'))
            nombre = _safe_str(params.get('nombre'))
            organizador = _safe_str(params.get('organizador'))
            fecha_inicio = _safe_str(params.get('fecha_inicio'))
            fecha_termino = _safe_str(params.get('fecha_termino'))
            ubicacion = _safe_str(params.get('ubicacion'))
            descripcion = _safe_str(params.get('descripcion'))
            costo = _safe_str(params.get('costo', 'Gratis')) or 'Gratis'
            requiere_inscripcion = _safe_str(params.get('requiere_inscripcion', 'No')) or 'No'
            cupos_limitados = _safe_str(params.get('cupos_limitados', 'No')) or 'No'
            link_red_social = _safe_str(params.get('link_red_social'))
            link_afiche = _safe_str(params.get('link_afiche'))

            if not nick or not nombre or not organizador or not fecha_inicio or not fecha_termino or not ubicacion or not descripcion or not link_red_social or not link_afiche:
                self._send_json({'ok': False, 'error': 'Todos los campos obligatorios deben ser completados'}, 400)
                return

            res = gestor_db.guardar_solicitud_evento(
                nick=nick, categoria=categoria, nombre=nombre, organizador=organizador,
                fecha_inicio=fecha_inicio, fecha_termino=fecha_termino, ubicacion=ubicacion,
                descripcion=descripcion, costo=costo, requiere_inscripcion=requiere_inscripcion,
                cupos_limitados=cupos_limitados, link_red_social=link_red_social, link_afiche=link_afiche
            )
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── POST /api/admin/solicitudes_eventos ─────────────────────────────
        if parsed.path == '/api/admin/solicitudes_eventos':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            estado_filtro = _safe_str(params.get('estado', 'pendiente')) or 'pendiente'
            resultado = gestor_db.listar_solicitudes_eventos(estado_filtro)
            self._send_json({'ok': True, 'solicitudes': resultado, 'total': len(resultado)}, 200)
            return

        # ── POST /api/admin/moderar_evento ──────────────────────────────────
        if parsed.path == '/api/admin/moderar_evento':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            try:
                evento_id = int(_safe_str(params.get('evento_id', '0')) or 0)
            except (ValueError, TypeError):
                evento_id = 0
            accion = _safe_str(params.get('accion')).lower()
            admin_nick = _safe_str(params.get('admin_nick', 'Admin')) or 'Admin'
            if not evento_id or not accion:
                self._send_json({'ok': False, 'error': 'evento_id y accion son obligatorios'}, 400)
                return
            res = gestor_db.moderar_solicitud_evento(evento_id, accion, admin_nick)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── POST /api/admin/config_dia ──────────────────────────────────────
        if parsed.path == '/api/admin/config_dia':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            kwargs = {}
            for k in ("pts_grupal", "pts_ataque", "catchup_activo", "catchup_umbral", "catchup_multiplicador", "damage_cap", "notas"):
                if k in params and params[k] is not None:
                    raw_val = params[k]
                    if isinstance(raw_val, list) and raw_val:
                        raw_val = raw_val[0]
                    if k in ("pts_grupal", "pts_ataque", "catchup_activo", "catchup_umbral", "catchup_multiplicador", "damage_cap"):
                        try:
                            val = int(str(raw_val).strip())
                        except (ValueError, TypeError):
                            continue
                    else:
                        val = str(raw_val)
                    kwargs[k] = val
            res = gestor_db.actualizar_config_dia(fecha, **kwargs)
            self._send_json({'ok': True, **res}, 200)
            return

        # ── POST /api/admin/acreditar_dia ───────────────────────────────────
        if parsed.path == '/api/admin/acreditar_dia':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            nicks = params.get('nicks')
            tipo = _safe_str(params.get('tipo', 'grupal')) or 'grupal'
            autor = _safe_str(params.get('autor', 'Admin')) or 'Admin'
            fecha = _safe_str(params.get('fecha')) or None

            res = gestor_db.acreditar_dia_por_lote(nicks, tipo=tipo, autor=autor, fecha=fecha)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── POST /api/admin/reporte_dia ─────────────────────────────────────
        if parsed.path == '/api/admin/reporte_dia':
            if not self._check_admin_token(params):
                self._send_json({"ok": False, "error": "unauthorized_admin_token_required"}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.obtener_reporte_movimientos_dia(fecha)
            self._send_json(res, 200)
            return

        # ── 👻 GHOSTRED POST /api/chat/enviar ───────────────────────────────
        if parsed.path == '/api/chat/enviar':
            nick = _safe_str(params.get('nick'))
            if not nick:
                self._send_json({'ok': False, 'error': 'auth_requerida', 'motivo': 'Debes iniciar sesión para transmitir en GhostRed'}, 401)
                return
            mensaje = _safe_str(params.get('mensaje'))
            if not mensaje:
                self._send_json({'ok': False, 'error': 'mensaje_vacio'}, 400)
                return
            res = gestor_db.enviar_mensaje_chat(nick=nick, mensaje=mensaje)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 👻 GHOSTRED POST /api/admin/chat/eliminar ───────────────────────
        if parsed.path == '/api/admin/chat/eliminar':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            mensaje_id = _safe_int(params.get('id', params.get('mensaje_id')), 0)
            admin_nick = _safe_str(params.get('admin_nick'), 'Admin')
            res = gestor_db.moderar_eliminar_mensaje_chat(mensaje_id=mensaje_id, admin_nick=admin_nick)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 👻 GHOSTRED POST /api/admin/chat/palabras ───────────────────────
        if parsed.path == '/api/admin/chat/palabras':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            palabras = _safe_str(params.get('palabras'))
            nuevas = gestor_db.obtener_o_actualizar_palabras_censuradas(nuevas_palabras=palabras)
            self._send_json({'ok': True, 'palabras_censuradas': nuevas}, 200)
            return

        # ── 🃏 DARKPOOL POST /api/darkpool/apostar ───────────────────────────
        if parsed.path == '/api/darkpool/apostar':
            tok = self._extraer_session_token(params)
            sesion = gestor_db.validar_session_token(tok)
            if not sesion:
                self._send_json({
                    'ok': False,
                    'error': 'sesion_invalida',
                    'mensaje': 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión para apostar.'
                }, 401)
                return
            nodo_id = _safe_str(params.get('nodo_id'))
            escalones = _safe_int(params.get('escalones'), 0)
            res = gestor_db.registrar_apuesta_darkpool(sesion['nick'], nodo_id, escalones)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🏆 RACHA GLOBAL POST /api/racha_global/registrar ────────────────────
        if parsed.path == '/api/racha_global/registrar':
            tok = self._extraer_session_token(params)
            sesion = gestor_db.validar_session_token(tok)
            if not sesion:
                self._send_json({
                    'ok': False,
                    'error': 'sesion_invalida',
                    'mensaje': 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión para registrar actividad.'
                }, 401)
                return
            nick = sesion['nick']
            juego = _safe_str(params.get('juego'))
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.registrar_actividad_racha_global(nick, juego, fecha)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🏆 RACHA GLOBAL POST /api/admin/racha_global/config ───────────────
        if parsed.path == '/api/admin/racha_global/config':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            juegos = params.get('juegos') if isinstance(params.get('juegos'), list) else []
            res = gestor_db.guardar_juegos_activos_racha(juegos)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🏆 RACHA GLOBAL POST /api/admin/racha_global/ajustar ──────────────
        if parsed.path == '/api/admin/racha_global/ajustar':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            nick = _safe_str(params.get('nick'))
            accion = _safe_str(params.get('accion'))
            juego = _safe_str(params.get('juego')) or None
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.ajustar_racha_global_admin(nick, accion, juego=juego, fecha=fecha)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🃏 DARKPOOL POST /api/darkpool/cerrar_seccion ────────────────────
        if parsed.path == '/api/darkpool/cerrar_seccion':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            sec_raw = params.get('seccion')
            seccion = _safe_int(sec_raw, 0) if sec_raw not in (None, '') else None
            res = gestor_db.cerrar_seccion_darkpool(fecha=fecha, seccion=seccion)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🃏 DARKPOOL POST /api/darkpool/liquidar ──────────────────────────
        if parsed.path == '/api/darkpool/liquidar':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            fecha = _safe_str(params.get('fecha')) or None
            res = gestor_db.liquidar_darkpool(fecha=fecha)
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        # ── 🃏 DARKPOOL POST /api/admin/darkpool/horarios ────────────────────
        if parsed.path == '/api/admin/darkpool/horarios':
            if not self._check_admin_token(params):
                self._send_json({'ok': False, 'error': 'No autorizado'}, 401)
                return
            horarios = params.get('horarios')
            if isinstance(horarios, str):
                try:
                    horarios = json.loads(horarios)
                except Exception:
                    horarios = [x.strip() for x in horarios.split(',') if x.strip()]
            res = gestor_db.guardar_horarios_darkpool(horarios if isinstance(horarios, list) else [])
            self._send_json(res, 200 if res.get('ok') else 400)
            return

        self._send_json({"ok": False, "error": "endpoint_no_encontrado"}, 404)




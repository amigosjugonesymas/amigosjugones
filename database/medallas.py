import os, sys, json, datetime, urllib.request, re, secrets
from typing import Optional
_DB_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT_DIR = os.path.dirname(_DB_DIR)
if _ROOT_DIR not in sys.path:
    sys.path.insert(0, _ROOT_DIR)
from database.core import (
    DB_DIR, DB_PATH, SCHEMA_PATH, PROJECT_ROOT,
    RANKING_JSON_PATH, JUNTAS_JSON_PATH, CUMPLEANOS_JSON_PATH,
    MERCADO_JSON_PATH, RADAR_JSON_PATH, get_db, init_db, _ahora_chile
)

def _asignar_puntos(*args, **kwargs):
    from database import gestor_db
    return gestor_db.asignar_puntos(*args, **kwargs)

# ── Tipos de gatillante automático ────────────────────────────────────────────
GATILLANTE_TIPOS = [
    "PUNTOS_TOTALES",       # Puntos acumulados totales (puntos en tabla jugadores)
    "TORNEOS_JUGADOS",      # Torneos BGA jugados
    "TORNEOS_GANADOS",      # Torneos BGA ganados (1.er lugar)
    "PODIOS_BGA",           # Torneos BGA con top-3
    "TRIVIAS_CORRECTAS",    # Respuestas correctas en trivia
    "CRIPTICOS_RESUELTOS",  # Crípticos resueltos
    "VOTOS_ENCUESTA",       # Votos dados en encuestas
    "JUEGOS_CREADOS",       # Juegos publicados en Juntas
    "PARTIDAS_ARCADE",      # Partidas jugadas en arcade (cualquier juego)
    "MANUAL",               # Solo el admin puede otorgarla manualmente
]


def _init_medallas_tablas() -> None:
    """Crea tablas de catálogo de medallas y medallas otorgadas a jugadores, y siembra las medallas base.

    La tabla medallas_catalogo incluye columnas para gatillante automático:
      - gatillante  : tipo de evento (ver GATILLANTE_TIPOS). NULL o 'MANUAL' = solo manual.
      - meta_valor  : umbral numérico para activar (ej. 3 crípticos, 1000 puntos).
      - bonus_puntos: puntos extra que gana el jugador al desbloquear la medalla.
    """
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("""
                CREATE TABLE IF NOT EXISTS medallas_catalogo (
                    codigo      TEXT PRIMARY KEY,
                    nombre      TEXT NOT NULL,
                    emoji       TEXT NOT NULL DEFAULT '🏅',
                    color       TEXT NOT NULL DEFAULT '#ffd700',
                    descripcion TEXT DEFAULT '',
                    gatillante  TEXT DEFAULT 'MANUAL',
                    meta_valor  INTEGER DEFAULT 0,
                    bonus_puntos INTEGER DEFAULT 0,
                    creada_en   TEXT DEFAULT (datetime('now'))
                )
            """)
            # Migración: agregar columnas si la tabla ya existía sin ellas
            for col_def in [
                ("gatillante",   "TEXT DEFAULT 'MANUAL'"),
                ("meta_valor",   "INTEGER DEFAULT 0"),
                ("bonus_puntos", "INTEGER DEFAULT 0"),
            ]:
                try:
                    cur.execute(f"ALTER TABLE medallas_catalogo ADD COLUMN {col_def[0]} {col_def[1]}")
                except Exception:
                    pass  # Columna ya existe

            cur.execute("""
                CREATE TABLE IF NOT EXISTS medallas_jugadores (
                    id              INTEGER PRIMARY KEY AUTOINCREMENT,
                    nick            TEXT NOT NULL,
                    codigo_medalla  TEXT NOT NULL,
                    motivo          TEXT DEFAULT '',
                    otorgada_en     TEXT DEFAULT (datetime('now')),
                    UNIQUE(nick, codigo_medalla)
                )
            """)
            # Migración: agregar UNIQUE constraint no es posible en SQLite sin recrear;
            # usaremos INSERT OR IGNORE en la lógica para evitar duplicados.

            # ── Medallas base (manuales, sin gatillante automático) ──────────
            base_medallas = [
                ("oro_gral",        "Rey del Mes",       "👑",  "#ffd700", "1.º lugar del ranking global",          "MANUAL", 0,  50),
                ("plata_gral",      "Subcampeón",        "🥈",  "#c0c0c0", "2.º lugar del ranking global",          "MANUAL", 0,  30),
                ("bronce_gral",     "Bronce",            "🥉",  "#cd7f32", "3.º lugar del ranking global",          "MANUAL", 0,  20),
                ("arcade_piloto",   "As del Circuito",   "🏎️", "#ef4444", "Mejor tiempo en Circuito Black",        "MANUAL", 0,   0),
                ("arcade_ninja",    "Sensei del Dohyō",  "⚔️", "#22d3ee", "Mejor puntaje en Cyber Ninja",          "MANUAL", 0,   0),
                ("mas_activo",      "Incansable",        "⚡",  "#facc15", "Mayor participación en la comunidad",   "MANUAL", 0,   0),
                ("mision_perfecta", "Perfección",        "🌟",  "#f8fafc", "Racha perfecta en misiones diarias",    "MANUAL", 0,   0),
                ("saboteador",      "Caparazón Azul",    "🗡️", "#a855f7", "Hito especial de competencia",          "MANUAL", 0,   0),
                ("bga_champion",    "Mesa de Honor",     "🃏",  "#22c55e", "Campeón de torneo BGA",                 "MANUAL", 0,  25),
            ]
            # ── Medallas automáticas escalonadas ────────────────────────────
            auto_medallas = [
                # Crípticos (3 → 10 → 30)
                ("criptico_bronce",   "Desci­fra­dor",        "🔐", "#f59e0b", "Resolviste 3 crípticos",    "CRIPTICOS_RESUELTOS",  3,  15),
                ("criptico_plata",    "Hacker de Enigmas",   "🔓", "#a3e635", "Resolviste 10 crípticos",   "CRIPTICOS_RESUELTOS", 10,  30),
                ("criptico_oro",      "Maestro del Código",  "🧩", "#ffd700", "Resolviste 30 crípticos",   "CRIPTICOS_RESUELTOS", 30,  60),
                # Torneos jugados (1 → 5 → 15)
                ("torneo_novato",     "Primer Tablero",      "🎲", "#6ee7b7", "Jugaste tu 1.er torneo BGA","TORNEOS_JUGADOS",      1,  10),
                ("torneo_veterano",   "Veterano de Mesa",    "🏟️","#38bdf8", "Jugaste 5 torneos BGA",      "TORNEOS_JUGADOS",      5,  25),
                ("torneo_leyenda",    "Leyenda BGA",         "🌐", "#c084fc", "Jugaste 15 torneos BGA",     "TORNEOS_JUGADOS",     15,  50),
                # Podios BGA (1 → 3 → 10)
                ("podio_bronce",      "En el Podio",         "🥉", "#cd7f32", "Lograste tu 1.er podio BGA","PODIOS_BGA",           1,  20),
                ("podio_plata",       "Coleccionista",       "🥈", "#c0c0c0", "3 podios en torneos BGA",    "PODIOS_BGA",           3,  40),
                ("podio_oro",         "Dominador de Mesas",  "🏆", "#ffd700", "10 podios en torneos BGA",   "PODIOS_BGA",          10,  80),
                # Puntos totales (100 → 500 → 1000)
                ("pts_centena",       "Centurión",           "💯", "#fb923c", "Acumulaste 100 PTS",         "PUNTOS_TOTALES",      100,   0),
                ("pts_quinto",        "Medio Camino",        "⚡", "#facc15", "Acumulaste 500 PTS",         "PUNTOS_TOTALES",      500,  10),
                ("pts_meta",          "Élite del Club",      "👑", "#a855f7", "Alcanzaste los 1000 PTS",    "PUNTOS_TOTALES",     1000,  50),
                # Trivias (5 → 20 → 50)
                ("trivia_aprendiz",   "Curioso Geek",        "🧠", "#67e8f9", "5 trivias correctas",        "TRIVIAS_CORRECTAS",    5,  10),
                ("trivia_experto",    "Mente Privilegiada",  "🎓", "#818cf8", "20 trivias correctas",       "TRIVIAS_CORRECTAS",   20,  25),
                ("trivia_maestro",    "Enciclopedia Viva",   "📚", "#f472b6", "50 trivias correctas",       "TRIVIAS_CORRECTAS",   50,  50),
                # Votos encuesta (5 → 20)
                ("votante_activo",    "Voz del Club",        "🗳️","#4ade80", "Votaste en 5 encuestas",     "VOTOS_ENCUESTA",       5,   5),
                ("votante_leal",      "Demócrata Geek",      "🗣️","#86efac", "Votaste en 20 encuestas",    "VOTOS_ENCUESTA",      20,  15),
                # Arcade (10 → 50)
                ("arcade_jugador",    "Arcade Casual",       "🕹️","#f97316", "10 partidas arcade",         "PARTIDAS_ARCADE",     10,  10),
                ("arcade_adicto",     "Arcade Adicto",       "👾", "#ef4444", "50 partidas arcade",         "PARTIDAS_ARCADE",     50,  30),
                # Juegos creados en Juntas (1 → 5)
                ("anfitrion_novato",  "Anfitrión",           "🎯", "#fbbf24", "Creaste tu 1.er juego",      "JUEGOS_CREADOS",       1,   5),
                ("anfitrion_pro",     "Game Master",         "🎮", "#f59e0b", "Creaste 5 juegos en Juntas", "JUEGOS_CREADOS",       5,  20),
                # Racha Global 3 Juegos (3 → 7 → 15 → 30 días)
                ("racha_global_3",    "Constante",           "🔥", "#f97316", "3 días seguidos jugando Críptico, Trivia y DARKPOOL", "RACHA_GLOBAL",  3,  3),
                ("racha_global_7",    "Semana Perfecta",     "⚡", "#eab308", "7 días seguidos jugando Críptico, Trivia y DARKPOOL",  "RACHA_GLOBAL",  7,  7),
                ("racha_global_15",   "Imparable",           "💎", "#06b6d4", "15 días seguidos jugando Críptico, Trivia y DARKPOOL", "RACHA_GLOBAL", 15, 15),
                ("racha_global_30",   "Leyenda Jugona",      "👑", "#a855f7", "30 días seguidos jugando Críptico, Trivia y DARKPOOL", "RACHA_GLOBAL", 30, 30),
            ]
            for row in base_medallas:
                cod, nom, emo, col, desc, gat, mv, bp = row
                cur.execute(
                    "INSERT OR IGNORE INTO medallas_catalogo (codigo, nombre, emoji, color, descripcion, gatillante, meta_valor, bonus_puntos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (cod, nom, emo, col, desc, gat, mv, bp),
                )
            for row in auto_medallas:
                cod, nom, emo, col, desc, gat, mv, bp = row
                cur.execute(
                    "INSERT OR IGNORE INTO medallas_catalogo (codigo, nombre, emoji, color, descripcion, gatillante, meta_valor, bonus_puntos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (cod, nom, emo, col, desc, gat, mv, bp),
                )
            conn.commit()
    except Exception as e:
        print(f"⚠️ [Medallas] Error inicializando tablas: {e}")


def _obtener_stats_jugador_para_medallas(nick: str, cur) -> dict:
    """Recolecta las estadísticas de un jugador necesarias para evaluar gatillantes automáticos."""
    nk_up = nick.upper()
    stats = {
        "PUNTOS_TOTALES":    0,
        "TORNEOS_JUGADOS":   0,
        "TORNEOS_GANADOS":   0,
        "PODIOS_BGA":        0,
        "TRIVIAS_CORRECTAS": 0,
        "CRIPTICOS_RESUELTOS": 0,
        "VOTOS_ENCUESTA":    0,
        "JUEGOS_CREADOS":    0,
        "PARTIDAS_ARCADE":   0,
    }
    try:
        # Puntos totales y bga_username del jugador
        cur.execute("SELECT COALESCE(puntos, 0) as puntos, COALESCE(bga_username, '') as bga_username FROM jugadores WHERE UPPER(nick) = ?", (nk_up,))
        r = cur.fetchone()
        bga_up = ""
        if r:
            rd = dict(r)
            stats["PUNTOS_TOTALES"] = int(rd.get("puntos") or 0)
            bga_up = str(rd.get("bga_username") or "").strip().upper()

        # Torneos BGA jugados / ganados / podios (tabla real: torneo_participantes)
        try:
            cur.execute("""
                SELECT COUNT(*) as jugados,
                       SUM(CASE WHEN rank_actual = 1 THEN 1 ELSE 0 END) as ganados,
                       SUM(CASE WHEN rank_actual > 0 AND rank_actual <= 3 THEN 1 ELSE 0 END) as podios
                FROM torneo_participantes
                WHERE UPPER(nick_aj) = ? OR UPPER(bga_username) = ? OR (? != '' AND UPPER(bga_username) = ?)
            """, (nk_up, nk_up, bga_up, bga_up))
            tr = cur.fetchone()
            if tr:
                trd = dict(tr)
                stats["TORNEOS_JUGADOS"] = int(trd.get("jugados") or 0)
                stats["TORNEOS_GANADOS"] = int(trd.get("ganados") or 0)
                stats["PODIOS_BGA"]      = int(trd.get("podios") or 0)
        except Exception as e_t:
            print(f"⚠️ [Medallas] Error leyendo torneos de {nick}: {e_t}")

        # Eventos de historial (trivias, crípticos, votos, juegos creados, arcade)
        tipo_map = {
            "TRIVIA_CORRECTA":    "TRIVIAS_CORRECTAS",
            "CRIPTICO_RESUELTO":  "CRIPTICOS_RESUELTOS",
            "ENCUESTA_VOTO":      "VOTOS_ENCUESTA",
            "VOTO_ENCUESTA":      "VOTOS_ENCUESTA",
            "JUNTA_JUEGO_CREADO": "JUEGOS_CREADOS",
            "ARCADE_PARTIDA":     "PARTIDAS_ARCADE",
        }
        try:
            cur.execute("""
                SELECT tipo_evento, COUNT(*) as cnt
                FROM historial_transacciones
                WHERE UPPER(nick) = ?
                GROUP BY tipo_evento
            """, (nk_up,))
            for row in cur.fetchall():
                rowd = dict(row)
                tipo = str(rowd.get("tipo_evento") or "").upper()
                cnt  = int(rowd.get("cnt") or 0)
                if tipo in tipo_map:
                    stats[tipo_map[tipo]] += cnt
                elif tipo.startswith("JUEGO_"):
                    stats["PARTIDAS_ARCADE"] += cnt
        except Exception as e_h:
            print(f"⚠️ [Medallas] Error leyendo historial de {nick}: {e_h}")
    except Exception as e:
        print(f"⚠️ [Medallas] Error leyendo stats de {nick}: {e}")
    return stats


def verificar_y_otorgar_medallas_automaticas(nick: str) -> list[dict]:
    """Evalúa todas las medallas automáticas para un jugador y otorga las que cumpla por primera vez.

    Retorna una lista de medallas recién otorgadas (puede estar vacía).
    """
    _init_medallas_tablas()
    nk = (nick or "").strip()
    if not nk:
        return []
    nk_up = nk.upper()
    nuevas: list[dict] = []
    try:
        with get_db() as conn:
            cur = conn.cursor()
            # Medallas que el jugador ya tiene (para no duplicar)
            cur.execute(
                "SELECT codigo_medalla FROM medallas_jugadores WHERE UPPER(nick) = ?",
                (nk_up,)
            )
            ya_tiene = {str(dict(r).get("codigo_medalla") or "") for r in cur.fetchall()}

            # Catálogo de medallas automáticas
            cur.execute("""
                SELECT codigo, nombre, emoji, color, descripcion, gatillante, meta_valor, bonus_puntos
                FROM medallas_catalogo
                WHERE gatillante IS NOT NULL AND gatillante != 'MANUAL' AND gatillante != ''
                  AND meta_valor > 0
            """)
            automaticas = []
            for r in cur.fetchall():
                rd = dict(r)
                automaticas.append({
                    "codigo":       str(rd.get("codigo") or ""),
                    "nombre":       str(rd.get("nombre") or ""),
                    "emoji":        str(rd.get("emoji") or "🏅"),
                    "color":        str(rd.get("color") or "#ffd700"),
                    "descripcion":  str(rd.get("descripcion") or ""),
                    "gatillante":   str(rd.get("gatillante") or ""),
                    "meta_valor":   int(rd.get("meta_valor") or 0),
                    "bonus_puntos": int(rd.get("bonus_puntos") or 0),
                })

            if not automaticas:
                return []

            stats = _obtener_stats_jugador_para_medallas(nk, cur)

            for med in automaticas:
                cod     = str(med["codigo"])
                gat     = str(med["gatillante"] or "")
                meta    = int(med["meta_valor"] or 0)
                bonus   = int(med["bonus_puntos"] or 0)

                if cod in ya_tiene:
                    continue  # Ya la tiene
                if gat not in stats:
                    continue  # Tipo de gatillante desconocido

                valor_actual = stats[gat]
                if valor_actual >= meta:
                    # Otorgar medalla
                    motivo = f"Auto: {gat} ≥ {meta} (actual: {valor_actual})"
                    try:
                        cur.execute(
                            "INSERT OR IGNORE INTO medallas_jugadores (nick, codigo_medalla, motivo) VALUES (?, ?, ?)",
                            (nk, cod, motivo),
                        )
                        # Bonus de puntos
                        if bonus > 0:
                            cur.execute(
                                "UPDATE jugadores SET puntos = COALESCE(puntos,0) + ?, total_ganados = COALESCE(total_ganados,0) + ? WHERE UPPER(nick) = ?",
                                (bonus, bonus, nk_up)
                            )
                            try:
                                import datetime as _dt
                                cur.execute("""
                                    INSERT INTO historial_transacciones (timestamp, nick, tipo_evento, descripcion, variacion_pts, saldo_resultante)
                                    SELECT datetime('now'), ?, 'MEDALLA_BONUS', ?, ?, COALESCE(puntos,0)
                                    FROM jugadores WHERE UPPER(nick) = ?
                                """, (nk, f"Bonus medalla {med['emoji']} {med['nombre']}", bonus, nk_up))
                            except Exception:
                                pass
                        nuevas.append({
                            "codigo": cod,
                            "nombre": med["nombre"],
                            "emoji":  med["emoji"],
                            "bonus_puntos": bonus,
                        })
                        ya_tiene.add(cod)
                    except Exception as e_ins:
                        print(f"⚠️ [Medallas] Error otorgando {cod} a {nk}: {e_ins}")

            conn.commit()
            if nuevas:
                try:
                    exportar_ranking_json()
                except Exception:
                    pass
    except Exception as e:
        print(f"⚠️ [Medallas] Error en verificar_automaticas({nick}): {e}")
    return nuevas


def verificar_medallas_todos_los_jugadores() -> dict:
    """Recorre todos los jugadores activos y verifica medallas automáticas para cada uno.
    Útil para una pasada batch desde el admin panel."""
    _init_medallas_tablas()
    total_otorgadas = 0
    detalle: list[dict] = []
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("SELECT nick FROM jugadores WHERE estado = 'Activo' OR estado IS NULL")
            nicks = [str(r[0]) for r in cur.fetchall() if r[0]]
        for nick in nicks:
            nuevas = verificar_y_otorgar_medallas_automaticas(nick)
            if nuevas:
                total_otorgadas += len(nuevas)
                detalle.append({"nick": nick, "medallas": nuevas})
    except Exception as e:
        return {"ok": False, "error": str(e)}
    return {"ok": True, "total_otorgadas": total_otorgadas, "detalle": detalle}


def obtener_medallas_jugador(nick: str) -> dict:
    """Retorna todas las medallas otorgadas a un jugador desde medallas_jugadores + catálogo."""
    _init_medallas_tablas()
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("""
                SELECT mj.codigo_medalla, mj.motivo, mj.otorgada_en,
                       COALESCE(mc.nombre, mj.codigo_medalla) as nombre,
                       COALESCE(mc.emoji, '🏅') as emoji,
                       COALESCE(mc.color, '#ffd700') as color,
                       COALESCE(mc.descripcion, '') as descripcion
                FROM medallas_jugadores mj
                LEFT JOIN medallas_catalogo mc ON mc.codigo = mj.codigo_medalla
                WHERE UPPER(mj.nick) = UPPER(?)
                ORDER BY mj.otorgada_en DESC
            """, (nick,))
            rows = [dict(r) for r in cur.fetchall()]
            medallas = [{
                "codigo":      str(r.get("codigo_medalla") or ""),
                "nombre":      str(r.get("nombre") or r.get("codigo_medalla") or ""),
                "emoji":       str(r.get("emoji") or "🏅"),
                "color":       str(r.get("color") or "#ffd700"),
                "descripcion": str(r.get("descripcion") or ""),
                "motivo":      str(r.get("motivo") or ""),
                "otorgada_en": str(r.get("otorgada_en") or ""),
            } for r in rows]
            return {"ok": True, "nick": nick, "medallas": medallas, "total": len(medallas)}
    except Exception as e:
        print(f"⚠️ [Medallas] Error obteniendo medallas de {nick}: {e}")
        return {"ok": False, "error": str(e), "medallas": []}


def obtener_temporada_ranking() -> dict[str, object]:
    """Retorna el ranking global hacia la meta de temporada, catálogo de medallas y medallas por jugador."""
    _init_medallas_tablas()
    meta_pts = 1000
    try:
        cfg = obtener_config_economia()
        meta_pts = int(cfg.get("meta_temporada_puntos") or 1000)
        if meta_pts <= 0:
            meta_pts = 1000
    except Exception:
        meta_pts = 1000

    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("""
                SELECT nick, COALESCE(telefono, '') as telefono,
                       COALESCE(nick_web, '') as nick_web,
                       COALESCE(nombre_agenda_admin, '') as nombre_agenda_admin,
                       COALESCE(bga_username, '') as bga_username,
                       COALESCE(puntos, 0) as puntos,
                       COALESCE(tiene_clave_privada, 0) as tiene_clave_privada,
                       password_hash
                FROM jugadores
                WHERE estado = 'Activo' OR estado IS NULL
                ORDER BY COALESCE(puntos, 0) DESC, nick ASC
            """)
            jugadores_raw = [dict(r) for r in cur.fetchall()]

            cur.execute("SELECT codigo, nombre, emoji, color, descripcion, COALESCE(gatillante,'MANUAL') as gatillante, COALESCE(meta_valor,0) as meta_valor, COALESCE(bonus_puntos,0) as bonus_puntos FROM medallas_catalogo ORDER BY rowid ASC")
            catalogo_rows = cur.fetchall()
            catalogo = []
            for r in catalogo_rows:
                row_dict = dict(r)
                catalogo.append({
                    "codigo":       str(row_dict.get("codigo", "") or ""),
                    "nombre":       str(row_dict.get("nombre", "") or ""),
                    "emoji":        str(row_dict.get("emoji", "🏅") or "🏅"),
                    "color":        str(row_dict.get("color", "#ffd700") or "#ffd700"),
                    "descripcion":  str(row_dict.get("descripcion", "") or ""),
                    "gatillante":   str(row_dict.get("gatillante", "MANUAL") or "MANUAL"),
                    "meta_valor":   int(row_dict.get("meta_valor") or 0),
                    "bonus_puntos": int(row_dict.get("bonus_puntos") or 0),
                })
            cat_map = {str(m["codigo"]): m for m in catalogo}

            cur.execute("SELECT nick, codigo_medalla, motivo, otorgada_en FROM medallas_jugadores ORDER BY id DESC")
            med_rows = [dict(r) for r in cur.fetchall()]
            med_by_nick: dict[str, list[dict[str, object]]] = {}
            for mr in med_rows:
                nk = str(mr.get("nick") or "").strip().upper()
                cod = str(mr.get("codigo_medalla") or "").strip()
                info = cat_map.get(cod, {"codigo": cod, "nombre": cod, "emoji": "🏅", "color": "#ffd700"})
                med_by_nick.setdefault(nk, []).append({
                    "codigo": cod,
                    "nombre": info.get("nombre", cod),
                    "emoji": info.get("emoji", "🏅"),
                    "color": info.get("color", "#ffd700"),
                    "motivo": mr.get("motivo") or "",
                })

            ranking: list[dict[str, object]] = []
            pos = 0
            for j in jugadores_raw:
                tel = str(j.get("telefono") or "").strip()
                nick = str(j.get("nick") or "").strip()
                web_nick = str(j.get("nick_web") or "").strip()
                agenda = str(j.get("nombre_agenda_admin") or "").strip()
                bga = str(j.get("bga_username") or "").strip()
                # Excluir filas demo/huérfanas sin vínculo real
                if not (tel or web_nick or agenda or bga):
                    continue
                pos += 1
                pts = int(j.get("puntos") or 0)
                pct = min(100, round((pts / meta_pts) * 100, 1)) if meta_pts > 0 else 0
                reg_web = bool(web_nick or int(j.get("tiene_clave_privada") or 0) == 1 or j.get("password_hash"))
                display_name = web_nick or agenda or nick
                ranking.append({
                    "posicion": pos,
                    "nick": nick,
                    "display_name": display_name,
                    "telefono": tel,
                    "registrado_web": reg_web,
                    "puntos": pts,
                    "progreso_pct": pct,
                    "meta_alcanzada": pts >= meta_pts,
                    "medallas": med_by_nick.get(nick.upper(), []),
                })

            return {
                "ok": True,
                "meta_puntos": meta_pts,
                "ranking": ranking,
                "catalogo_medallas": catalogo,
            }
    except Exception as e:
        print(f"⚠️ [Temporada] Error en obtener_temporada_ranking: {e}")
        return {"ok": False, "error": str(e), "meta_puntos": meta_pts, "ranking": [], "catalogo_medallas": []}


def crear_medalla_catalogo(nombre: str, emoji: str = "🏅", color: str = "#ffd700", descripcion: str = "", codigo: str = "",
                           gatillante: str = "MANUAL", meta_valor: int = 0, bonus_puntos: int = 0) -> dict[str, object]:
    """Crea una nueva medalla en medallas_catalogo con soporte para gatillante automático."""
    _init_medallas_tablas()
    nom = (nombre or "").strip()
    if not nom:
        return {"ok": False, "error": "nombre_requerido"}
    cod = (codigo or "").strip().lower()
    if not cod:
        import re
        cod = re.sub(r"[^a-z0-9]+", "_", nom.lower()).strip("_")[:32] or f"medalla_{int(datetime.datetime.now().timestamp())}"
    emo = (emoji or "🏅").strip() or "🏅"
    col = (color or "#ffd700").strip() or "#ffd700"
    desc = (descripcion or "").strip()
    gat = (gatillante or "MANUAL").strip().upper()
    if gat not in GATILLANTE_TIPOS:
        gat = "MANUAL"
    mv = max(0, meta_valor or 0)
    bp = max(0, bonus_puntos or 0)
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT OR REPLACE INTO medallas_catalogo (codigo, nombre, emoji, color, descripcion, gatillante, meta_valor, bonus_puntos) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (cod, nom, emo, col, desc, gat, mv, bp),
            )
            conn.commit()
        return {"ok": True, "codigo": cod, "nombre": nom, "emoji": emo, "mensaje": f"Medalla '{emo} {nom}' guardada (gatillante: {gat}, meta: {mv}, bonus: {bp} pts)."}
    except Exception as e:
        return {"ok": False, "error": str(e)}


def otorgar_medalla_jugador(nick: str, codigo_medalla: str, motivo: str = "") -> dict[str, object]:
    """Otorga una medalla del catálogo a un jugador."""
    _init_medallas_tablas()
    nk = (nick or "").strip()
    cod = (codigo_medalla or "").strip()
    if not nk or not cod:
        return {"ok": False, "error": "nick_y_codigo_requeridos"}
    try:
        with get_db() as conn:
            cur = conn.cursor()
            cur.execute("SELECT nombre, emoji FROM medallas_catalogo WHERE codigo = ?", (cod,))
            med = cur.fetchone()
            if not med:
                return {"ok": False, "error": "medalla_no_encontrada"}
            cur.execute(
                "INSERT OR IGNORE INTO medallas_jugadores (nick, codigo_medalla, motivo) VALUES (?, ?, ?)",
                (nk, cod, (motivo or "").strip()),
            )
            conn.commit()
        return {"ok": True, "mensaje": f"Medalla {med['emoji']} {med['nombre']} otorgada a {nk}."}
    except Exception as e:
        return {"ok": False, "error": str(e)}



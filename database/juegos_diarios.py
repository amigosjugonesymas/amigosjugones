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

# =============================================================================
# 🃏 MÓDULO DARKPOOL — JUEGO DIARIO DE PUJAS SILENCIOSAS EN 5 RONDAS
# =============================================================================

_DARKPOOL_NODOS_DEFAULT = [
    {"id": "carmesi", "nombre": "Nodo Carmesí", "color": "#f43f5e"},
    {"id": "cian", "nombre": "Nodo Cian", "color": "#06b6d4"},
    {"id": "ambar", "nombre": "Nodo Ámbar", "color": "#f59e0b"},
    {"id": "violeta", "nombre": "Nodo Violeta", "color": "#a855f7"},
    {"id": "negro", "nombre": "Nodo Negro", "color": "#000000"},
]

_DARKPOOL_COSTOS_DEFAULT = [5, 10, 15, 20, 30]
_DARKPOOL_HORARIOS_DEFAULT = ["11:00", "14:00", "17:00", "20:00", "22:30"]


_DARKPOOL_EVENTOS_DEFAULT = [
    {"tipo": "Sobrecarga", "descripcion": "Pico de tensión en la red: todos los nodos sufren alteraciones impredecibles."},
    {"tipo": "Cortocircuito", "descripcion": "Fallo en cascada en el DARKPOOL: algunos nodos caen y otros absorben energía."},
    {"tipo": "Interferencia", "descripcion": "Ruido cuántico en los canales: las posiciones de los nodos se sacuden."},
    {"tipo": "Pulso Fantasma", "descripcion": "Inyección anónima en la red oscura altera todos los nodos simultáneamente."},
    {"tipo": "Hecatombe en la Red", "descripcion": "Tormenta eléctrica total sobre los 5 nodos del sistema."},
]


def _init_darkpool_tablas(conn=None):
    """Asegura la existencia de las tablas de DARKPOOL en SQLite/Turso."""
    sql = """
        CREATE TABLE IF NOT EXISTS darkpool_partidas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha TEXT NOT NULL UNIQUE,
            seccion_actual INTEGER NOT NULL DEFAULT 1,
            estado TEXT NOT NULL DEFAULT 'abierta',
            nodo_ganador TEXT DEFAULT NULL,
            premio_base INTEGER DEFAULT 0,
            premio_final INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS darkpool_nodos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            partida_id INTEGER NOT NULL REFERENCES darkpool_partidas(id) ON DELETE CASCADE,
            nodo_id TEXT NOT NULL,
            nombre TEXT NOT NULL,
            color TEXT NOT NULL,
            escalones_ocultos INTEGER NOT NULL DEFAULT 0,
            orden_anterior INTEGER NOT NULL DEFAULT 1,
            orden_actual INTEGER NOT NULL DEFAULT 1,
            tendencia TEXT NOT NULL DEFAULT 'igual',
            UNIQUE(partida_id, nodo_id)
        );
        CREATE TABLE IF NOT EXISTS darkpool_apuestas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            partida_id INTEGER NOT NULL REFERENCES darkpool_partidas(id) ON DELETE CASCADE,
            seccion INTEGER NOT NULL,
            nick TEXT NOT NULL,
            nodo_id TEXT NOT NULL,
            escalones INTEGER NOT NULL,
            puntos_gastados INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS darkpool_eventos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            partida_id INTEGER NOT NULL REFERENCES darkpool_partidas(id) ON DELETE CASCADE,
            seccion INTEGER NOT NULL,
            tipo_evento TEXT NOT NULL,
            descripcion TEXT NOT NULL,
            delta_json TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(partida_id, seccion)
        );
        CREATE INDEX IF NOT EXISTS idx_darkpool_partidas_fecha ON darkpool_partidas(fecha);
        CREATE INDEX IF NOT EXISTS idx_darkpool_nodos_partida ON darkpool_nodos(partida_id);
        CREATE INDEX IF NOT EXISTS idx_darkpool_apuestas_partida ON darkpool_apuestas(partida_id, seccion);
        CREATE INDEX IF NOT EXISTS idx_darkpool_apuestas_nick ON darkpool_apuestas(partida_id, nick);
        CREATE INDEX IF NOT EXISTS idx_darkpool_eventos_partida ON darkpool_eventos(partida_id);
    """
    if conn is not None:
        conn.executescript(sql)
    else:
        with get_db() as c:
            c.executescript(sql)


def _darkpool_config() -> dict:
    """Lee la configuración de DARKPOOL desde config_economia.json con fallbacks seguros."""
    cfg = {}
    try:
        cfg = obtener_config_economia().get("darkpool", {}) or {}
    except Exception:
        cfg = {}
    nodos = cfg.get("nodos") or _DARKPOOL_NODOS_DEFAULT
    costos = cfg.get("costo_por_ronda") or _DARKPOOL_COSTOS_DEFAULT
    if not isinstance(costos, list) or len(costos) < 5:
        costos = _DARKPOOL_COSTOS_DEFAULT
    horarios = cfg.get("horarios_cierre") or _DARKPOOL_HORARIOS_DEFAULT
    if not isinstance(horarios, list) or len(horarios) < 5:
        horarios = _DARKPOOL_HORARIOS_DEFAULT
    try:
        with get_db() as conn:
            row_h = conn.execute(
                "SELECT valor FROM config_seguridad WHERE clave = 'darkpool_horarios_cierre'"
            ).fetchone()
            if row_h and row_h["valor"]:
                parsed_h = json.loads(row_h["valor"])
                if isinstance(parsed_h, list) and len(parsed_h) == 5:
                    horarios = parsed_h
    except Exception:
        pass
    premio_rango = cfg.get("premio_rango") or {"min": 15, "max": 120}
    delta_rango = cfg.get("evento_delta_rango") or {"min": 3, "max": 15}
    eventos = cfg.get("eventos_catalogo") or _DARKPOOL_EVENTOS_DEFAULT
    return {
        "nodos": nodos,
        "costo_por_ronda": [max(1, int(x)) for x in costos[:5]],
        "horarios_cierre": [str(h).strip() for h in horarios[:5]],
        "premio_min": max(1, int(premio_rango.get("min", 15))),
        "premio_max": max(int(premio_rango.get("min", 15)), int(premio_rango.get("max", 120))),
        "delta_min": max(1, int(delta_rango.get("min", 3))),
        "delta_max": max(int(delta_rango.get("min", 3)), int(delta_rango.get("max", 15))),
        "eventos_catalogo": eventos,
    }


def guardar_horarios_darkpool(horarios: list) -> dict:
    """Valida y guarda los 5 horarios diarios (HH:MM) de cierre de rondas en Turso/SQLite."""
    if not isinstance(horarios, list) or len(horarios) != 5:
        return {"ok": False, "error": "cantidad_invalida", "mensaje": "Debes ingresar exactamente 5 horarios (Ronda 1 a 5)."}
    limpios = []
    for h in horarios:
        s = str(h or "").strip()
        if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", s):
            return {"ok": False, "error": "formato_invalido", "mensaje": f"Horario inválido '{s}'. Usa formato HH:MM (ej. 14:00)."}
        limpios.append(s)
    if limpios != sorted(limpios) or len(set(limpios)) != 5:
        return {"ok": False, "error": "orden_invalido", "mensaje": "Los 5 horarios deben ir en orden creciente sin repetirse."}

    try:
        init_seguridad_tabla()
    except Exception:
        pass
    with get_db() as conn:
        conn.execute(
            """INSERT OR REPLACE INTO config_seguridad (clave, valor, actualizado_en)
               VALUES ('darkpool_horarios_cierre', ?, datetime('now'))""",
            (json.dumps(limpios),)
        )
        conn.commit()
    return {"ok": True, "horarios_cierre": limpios, "mensaje": "✅ Horarios de rondas DARKPOOL guardados."}


def sincronizar_rondas_darkpool_por_horario(fecha: Optional[str] = None) -> None:
    """Cierra automáticamente las rondas cuyo horario de cierre ya se cumplió hoy (hora Chile)."""
    hoy_cl = _ahora_chile()
    hoy_str = hoy_cl.date().isoformat()
    fecha_obj = (fecha or hoy_str).strip()
    if fecha_obj != hoy_str:
        return
    hora_actual = hoy_cl.strftime("%H:%M")
    partida = obtener_o_crear_partida_darkpool(fecha_obj)
    if partida["estado"] != "abierta":
        return
    horarios = _darkpool_config()["horarios_cierre"]
    sec_actual = int(partida["seccion_actual"])
    for sec in range(sec_actual, 6):
        cierre_hhmm = horarios[sec - 1]
        if hora_actual >= cierre_hhmm:
            cerrar_seccion_darkpool(fecha_obj, sec)
        else:
            break


def _purgar_darkpool_antiguo(conn, dias: int = 30):
    """Mantiene Turso liviano purgando partidas DARKPOOL anteriores a N días."""
    try:
        limite = (datetime.date.today() - datetime.timedelta(days=dias)).isoformat()
        conn.execute("DELETE FROM darkpool_partidas WHERE fecha < ?", (limite,))
    except Exception:
        pass


def obtener_o_crear_partida_darkpool(fecha: Optional[str] = None) -> dict:
    """Obtiene la partida DARKPOOL del día o la crea con los 5 nodos iniciales."""
    fecha_str = (fecha or _ahora_chile().date().isoformat()).strip()
    cfg = _darkpool_config()
    with get_db() as conn:
        _init_darkpool_tablas(conn)
        _purgar_darkpool_antiguo(conn, 30)
        row = conn.execute("SELECT * FROM darkpool_partidas WHERE fecha = ?", (fecha_str,)).fetchone()
        if not row:
            conn.execute(
                "INSERT OR IGNORE INTO darkpool_partidas (fecha, seccion_actual, estado) VALUES (?, 1, 'abierta')",
                (fecha_str,)
            )
            row = conn.execute("SELECT * FROM darkpool_partidas WHERE fecha = ?", (fecha_str,)).fetchone()
            if not row:
                raise RuntimeError(f"No se pudo crear partida DARKPOOL para {fecha_str}")
            partida_id = row["id"]
            for idx, nd in enumerate(cfg["nodos"], start=1):
                conn.execute(
                    """INSERT OR IGNORE INTO darkpool_nodos
                       (partida_id, nodo_id, nombre, color, escalones_ocultos, orden_anterior, orden_actual, tendencia)
                       VALUES (?, ?, ?, ?, 0, ?, ?, 'igual')""",
                    (partida_id, nd["id"], nd["nombre"], nd["color"], idx, idx)
                )
            conn.commit()
        return dict(row)


def obtener_estado_darkpool_publico(nick: Optional[str] = None, fecha: Optional[str] = None) -> dict:
    """
    Devuelve el estado público de DARKPOOL para el frontend.
    SEGURIDAD: NUNCA expone escalones_ocultos ni deltas numéricos de eventos.
    """
    sincronizar_rondas_darkpool_por_horario(fecha)
    partida = obtener_o_crear_partida_darkpool(fecha)
    partida_id = partida["id"]
    cfg = _darkpool_config()
    seccion = int(partida["seccion_actual"])
    costo_actual = cfg["costo_por_ronda"][min(max(seccion, 1), 5) - 1]
    proximo_cierre = cfg["horarios_cierre"][min(max(seccion, 1), 5) - 1] if partida["estado"] == "abierta" else None

    with get_db() as conn:
        nodos_rows = conn.execute(
            """SELECT nodo_id, nombre, color, orden_actual, tendencia
               FROM darkpool_nodos
               WHERE partida_id = ?
               ORDER BY orden_actual ASC, id ASC""",
            (partida_id,)
        ).fetchall()
        nodos_publicos = [dict(r) for r in nodos_rows]

        eventos_rows = conn.execute(
            """SELECT seccion, tipo_evento, descripcion, delta_json, created_at
               FROM darkpool_eventos
               WHERE partida_id = ?
               ORDER BY seccion ASC""",
            (partida_id,)
        ).fetchall()
        eventos_publicos = []
        for r in eventos_rows:
            ev_dict = {
                "seccion": r["seccion"],
                "tipo_evento": r["tipo_evento"],
                "descripcion": r["descripcion"],
                "created_at": r["created_at"],
                "efectos": {},
            }
            try:
                raw_deltas = json.loads(r["delta_json"] or "{}")
                if isinstance(raw_deltas, dict):
                    # Solo exponemos la dirección ("subio" | "bajo" | "igual"), NUNCA los números
                    ev_dict["efectos"] = {
                        nid: ("subio" if float(val) > 0 else ("bajo" if float(val) < 0 else "igual"))
                        for nid, val in raw_deltas.items()
                    }
            except Exception:
                pass
            eventos_publicos.append(ev_dict)

        mis_apuestas = []
        mis_resumen = {}
        mi_saldo = None
        if nick:
            nk = nick.strip()
            j_row = conn.execute("SELECT puntos FROM jugadores WHERE nick = ?", (nk,)).fetchone()
            if j_row:
                mi_saldo = int(j_row["puntos"])
            ap_rows = conn.execute(
                """SELECT seccion, nodo_id, SUM(escalones) AS escalones, SUM(puntos_gastados) AS puntos_gastados
                   FROM darkpool_apuestas
                   WHERE partida_id = ? AND nick = ?
                   GROUP BY seccion, nodo_id
                   ORDER BY seccion ASC""",
                (partida_id, nk)
            ).fetchall()
            for r in ap_rows:
                item = dict(r)
                mis_apuestas.append(item)
                nid = item["nodo_id"]
                if nid not in mis_resumen:
                    mis_resumen[nid] = {"escalones": 0, "puntos_gastados": 0}
                mis_resumen[nid]["escalones"] += int(item["escalones"])
                mis_resumen[nid]["puntos_gastados"] += int(item["puntos_gastados"])

        liquidacion = None
        if partida["estado"] == "liquidada":
            ganadores_rows = conn.execute(
                """SELECT nick, variacion_pts AS premio, descripcion
                   FROM historial_transacciones
                   WHERE tipo_evento = 'DARKPOOL_PREMIO' AND timestamp LIKE ?
                   ORDER BY variacion_pts DESC""",
                (f"{partida['fecha']}%",)
            ).fetchall()
            liquidacion = {
                "nodo_ganador": partida.get("nodo_ganador"),
                "premio_final": int(partida.get("premio_final") or 0),
                "ganadores": [dict(r) for r in ganadores_rows],
            }

    return {
        "ok": True,
        "fecha": partida["fecha"],
        "seccion_actual": seccion,
        "total_secciones": 5,
        "estado": partida["estado"],
        "costo_escalon_actual": costo_actual,
        "costos_por_ronda": cfg["costo_por_ronda"],
        "horarios_cierre": cfg["horarios_cierre"],
        "proximo_cierre": proximo_cierre,
        "nodos": nodos_publicos,
        "eventos": eventos_publicos,
        "mis_apuestas": mis_apuestas,
        "mis_resumen": mis_resumen,
        "mi_saldo": mi_saldo,
        "liquidacion": liquidacion,
    }


def registrar_apuesta_darkpool(nick: str, nodo_id: str, escalones: int, fecha: Optional[str] = None) -> dict:
    """
    Registra una apuesta ciega de un jugador autenticado usando débito atómico en SQL.
    """
    nk = (nick or "").strip()
    nid = (nodo_id or "").strip().lower()
    if not nk or not nid:
        return {"ok": False, "error": "datos_incompletos", "mensaje": "Falta jugador o nodo."}

    esc = escalones
    if esc < 1 or esc > 100000:
        return {"ok": False, "error": "escalones_fuera_de_rango", "mensaje": "Debes apostar al menos 1 escalón."}

    sincronizar_rondas_darkpool_por_horario(fecha)
    partida = obtener_o_crear_partida_darkpool(fecha)
    if partida["estado"] != "abierta":
        return {"ok": False, "error": "partida_cerrada", "mensaje": "La jornada de DARKPOOL de hoy ya fue liquidada."}

    seccion = int(partida["seccion_actual"])
    if seccion < 1 or seccion > 5:
        return {"ok": False, "error": "seccion_invalida", "mensaje": "No hay una ronda activa."}

    cfg = _darkpool_config()
    costo_escalon = cfg["costo_por_ronda"][seccion - 1]
    costo_total = esc * costo_escalon
    now = datetime.datetime.now().isoformat()

    with get_db() as conn:
        nodo_row = conn.execute(
            "SELECT id, nombre FROM darkpool_nodos WHERE partida_id = ? AND nodo_id = ?",
            (partida["id"], nid)
        ).fetchone()
        if not nodo_row:
            return {"ok": False, "error": "nodo_no_encontrado", "mensaje": "El nodo seleccionado no existe."}

        # Débito atómico: evita saldo negativo en apuestas simultáneas
        cur = conn.cursor()
        cur.execute(
            """UPDATE jugadores
               SET puntos = puntos - ?, total_gastados = total_gastados + ?, ultima_actividad = ?
               WHERE nick = ? AND puntos >= ?""",
            (costo_total, costo_total, now, nk, costo_total)
        )
        if cur.rowcount != 1:
            return {
                "ok": False,
                "error": "saldo_insuficiente",
                "mensaje": f"Saldo insuficiente. Necesitas {costo_total} PTS para {esc} escalón(es) en Ronda {seccion}."
            }

        saldo_row = cur.execute("SELECT puntos FROM jugadores WHERE nick = ?", (nk,)).fetchone()
        nuevo_saldo = int(saldo_row["puntos"]) if saldo_row else 0

        cur.execute(
            """INSERT INTO darkpool_apuestas (partida_id, seccion, nick, nodo_id, escalones, puntos_gastados)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (partida["id"], seccion, nk, nid, esc, costo_total)
        )
        cur.execute(
            """UPDATE darkpool_nodos
               SET escalones_ocultos = escalones_ocultos + ?
               WHERE partida_id = ? AND nodo_id = ?""",
            (esc, partida["id"], nid)
        )
        cur.execute(
            """INSERT INTO historial_transacciones
               (timestamp, nick, tipo_evento, descripcion, variacion_pts, saldo_resultante)
               VALUES (?, ?, 'DARKPOOL_APUESTA', ?, ?, ?)""",
            (now, nk, f"DARKPOOL R{seccion}: {esc} escalón(es) en {nodo_row['nombre']}", -costo_total, nuevo_saldo)
        )
        conn.commit()

    # ── Hook Racha Global: registrar actividad DARKPOOL ──────────────────────
    try:
        fecha_hoy = now[:10]
        registrar_actividad_racha_global(nk, "darkpool", fecha=fecha_hoy)
    except Exception:
        pass

    try:
        exportar_ranking_json()
    except Exception:
        pass

    return {
        "ok": True,
        "nick": nk,
        "nodo_id": nid,
        "nodo_nombre": nodo_row["nombre"],
        "seccion": seccion,
        "escalones": esc,
        "costo_total": costo_total,
        "nuevo_saldo": nuevo_saldo,
        "mensaje": f"Orden ejecutada: -{costo_total} PTS en {nodo_row['nombre']} (Ronda {seccion})."
    }


def cerrar_seccion_darkpool(fecha: Optional[str] = None, seccion: Optional[int] = None) -> dict:
    """
    Cierra la sección actual, sortea un Evento Global que afecta a TODOS los nodos
    independientemente (+/- y escalones aleatorios con piso 0), recalcula ranking/tendencias
    y avanza de ronda (o liquida si era la Ronda 5). 100% idempotente.
    """
    import random as _rnd
    partida = obtener_o_crear_partida_darkpool(fecha)
    partida_id = partida["id"]
    fecha_str = partida["fecha"]

    if partida["estado"] == "liquidada":
        return {"ok": True, "idempotente": True, "estado": "liquidada", "mensaje": "La partida ya fue liquidada."}

    sec_obj = seccion if seccion is not None else int(partida["seccion_actual"])
    cfg = _darkpool_config()

    with get_db() as conn:
        # Idempotencia: si ya se ejecutó evento para esta sección, no repetir
        ev_existente = conn.execute(
            "SELECT * FROM darkpool_eventos WHERE partida_id = ? AND seccion = ?",
            (partida_id, sec_obj)
        ).fetchone()
        if ev_existente:
            return {
                "ok": True,
                "idempotente": True,
                "seccion": sec_obj,
                "evento": dict(ev_existente),
                "mensaje": f"Sección {sec_obj} ya había sido cerrada previamente."
            }

        evento = _rnd.choice(cfg["eventos_catalogo"])
        nodos_rows = conn.execute(
            "SELECT id, nodo_id, escalones_ocultos, orden_actual FROM darkpool_nodos WHERE partida_id = ? ORDER BY id ASC",
            (partida_id,)
        ).fetchall()

        deltas = {}
        nuevos_niveles = []
        for r in nodos_rows:
            signo = _rnd.choice([-1, 1])
            magnitud = _rnd.randint(cfg["delta_min"], cfg["delta_max"])
            delta = signo * magnitud
            deltas[r["nodo_id"]] = delta
            nuevo_esc = max(0, int(r["escalones_ocultos"]) + delta)
            nuevos_niveles.append({
                "id": r["id"],
                "nodo_id": r["nodo_id"],
                "orden_anterior": int(r["orden_actual"]),
                "escalones_ocultos": nuevo_esc,
            })

        # Ordenar por escalones ocultos DESC (desempate por id ASC)
        ordenados = sorted(nuevos_niveles, key=lambda x: (-x["escalones_ocultos"], x["id"]))
        for pos, item in enumerate(ordenados, start=1):
            ant = item["orden_anterior"]
            if pos < ant:
                tendencia = "subio"
            elif pos > ant:
                tendencia = "bajo"
            else:
                # Si mantuvo posición pero recibió delta positivo/negativo respecto al tablero
                d = deltas.get(item["nodo_id"], 0)
                tendencia = "subio" if (pos == 1 and d > 0) else ("bajo" if d < 0 else "igual")
            conn.execute(
                """UPDATE darkpool_nodos
                   SET escalones_ocultos = ?, orden_anterior = ?, orden_actual = ?, tendencia = ?
                   WHERE id = ?""",
                (item["escalones_ocultos"], ant, pos, tendencia, item["id"])
            )

        conn.execute(
            """INSERT INTO darkpool_eventos (partida_id, seccion, tipo_evento, descripcion, delta_json)
               VALUES (?, ?, ?, ?, ?)""",
            (partida_id, sec_obj, evento["tipo"], evento["descripcion"], json.dumps(deltas))
        )

        if sec_obj < 5:
            conn.execute(
                "UPDATE darkpool_partidas SET seccion_actual = ? WHERE id = ?",
                (sec_obj + 1, partida_id)
            )
        conn.commit()

    if sec_obj >= 5:
        liq = liquidar_darkpool(fecha_str)
        return {
            "ok": True,
            "seccion_cerrada": sec_obj,
            "evento": {"tipo": evento["tipo"], "descripcion": evento["descripcion"]},
            "liquidacion": liq,
            "mensaje": f"Sección 5 cerrada con {evento['tipo']} y jornada liquidada."
        }

    return {
        "ok": True,
        "seccion_cerrada": sec_obj,
        "siguiente_seccion": sec_obj + 1,
        "evento": {"tipo": evento["tipo"], "descripcion": evento["descripcion"]},
        "mensaje": f"Sección {sec_obj} cerrada ({evento['tipo']}). Ahora abierta Ronda {sec_obj + 1}."
    }


def liquidar_darkpool(fecha: Optional[str] = None) -> dict:
    """
    Liquida la jornada DARKPOOL: determina el/los nodo(s) ganador(es) con mayor nivel oculto,
    sortea premio aleatorio ajustado a enteros según participación en escalones y acredita a ganadores.
    100% idempotente.
    """
    import random as _rnd
    partida = obtener_o_crear_partida_darkpool(fecha)
    partida_id = partida["id"]
    if partida["estado"] == "liquidada":
        return {
            "ok": True,
            "idempotente": True,
            "nodo_ganador": partida.get("nodo_ganador"),
            "premio_final": int(partida.get("premio_final") or 0),
        }

    cfg = _darkpool_config()
    now = f"{partida['fecha']}T{datetime.datetime.now().strftime('%H:%M:%S')}"

    with get_db() as conn:
        nodos_rows = conn.execute(
            "SELECT nodo_id, nombre, escalones_ocultos FROM darkpool_nodos WHERE partida_id = ? ORDER BY escalones_ocultos DESC, id ASC",
            (partida_id,)
        ).fetchall()
        if not nodos_rows:
            return {"ok": False, "error": "sin_nodos"}

        max_esc = int(nodos_rows[0]["escalones_ocultos"])
        ganadores_nodos = [dict(r) for r in nodos_rows if int(r["escalones_ocultos"]) == max_esc]
        nombres_ganadores = ",".join(n["nodo_id"] for n in ganadores_nodos)

        premio_base_total = 0
        premio_final_total = 0
        pagos_realizados = []

        for g_nodo in ganadores_nodos:
            ap_rows = conn.execute(
                """SELECT nick, SUM(escalones) AS total_esc
                   FROM darkpool_apuestas
                   WHERE partida_id = ? AND nodo_id = ?
                   GROUP BY nick""",
                (partida_id, g_nodo["nodo_id"])
            ).fetchall()
            total_esc_apostados = sum(int(r["total_esc"]) for r in ap_rows)
            if total_esc_apostados <= 0:
                continue  # Nadie apostó a este nodo ganador -> desierto

            premio_base = _rnd.randint(cfg["premio_min"], cfg["premio_max"])
            premio_base_total += premio_base

            for ap in ap_rows:
                nk = ap["nick"]
                esc_j = int(ap["total_esc"])
                proporcion = esc_j / total_esc_apostados
                premio_j = max(1, round(premio_base * proporcion))
                premio_final_total += premio_j

                j_row = conn.execute("SELECT puntos FROM jugadores WHERE nick = ?", (nk,)).fetchone()
                if j_row:
                    nuevo_saldo = int(j_row["puntos"]) + premio_j
                    conn.execute(
                        """UPDATE jugadores
                           SET puntos = puntos + ?, total_ganados = total_ganados + ?, ultima_actividad = ?
                           WHERE nick = ?""",
                        (premio_j, premio_j, now, nk)
                    )
                    conn.execute(
                        """INSERT INTO historial_transacciones
                           (timestamp, nick, tipo_evento, descripcion, variacion_pts, saldo_resultante)
                           VALUES (?, ?, 'DARKPOOL_PREMIO', ?, ?, ?)""",
                        (now, nk, f"DARKPOOL Ganador ({g_nodo['nombre']})", premio_j, nuevo_saldo)
                    )
                    pagos_realizados.append({"nick": nk, "nodo": g_nodo["nombre"], "premio": premio_j})

        conn.execute(
            """UPDATE darkpool_partidas
               SET estado = 'liquidada', nodo_ganador = ?, premio_base = ?, premio_final = ?
               WHERE id = ?""",
            (nombres_ganadores, premio_base_total, premio_final_total, partida_id)
        )
        conn.commit()

    try:
        exportar_ranking_json()
    except Exception:
        pass

    return {
        "ok": True,
        "nodo_ganador": nombres_ganadores,
        "premio_base": premio_base_total,
        "premio_final": premio_final_total,
        "pagos": pagos_realizados,
    }


def obtener_estado_darkpool_admin(fecha: Optional[str] = None) -> dict:
    """Resumen administrativo de DARKPOOL (incluye conteo de apuestas y estado de rondas)."""
    sincronizar_rondas_darkpool_por_horario(fecha)
    partida = obtener_o_crear_partida_darkpool(fecha)
    partida_id = partida["id"]
    cfg = _darkpool_config()
    with get_db() as conn:
        nodos = [dict(r) for r in conn.execute(
            "SELECT nodo_id, nombre, color, escalones_ocultos, orden_actual, tendencia FROM darkpool_nodos WHERE partida_id = ? ORDER BY orden_actual ASC",
            (partida_id,)
        ).fetchall()]
        stats = conn.execute(
            "SELECT COUNT(*) AS total_apuestas, COALESCE(SUM(puntos_gastados), 0) AS total_puntos FROM darkpool_apuestas WHERE partida_id = ?",
            (partida_id,)
        ).fetchone()
        eventos = [dict(r) for r in conn.execute(
            "SELECT seccion, tipo_evento, descripcion, delta_json, created_at FROM darkpool_eventos WHERE partida_id = ? ORDER BY seccion ASC",
            (partida_id,)
        ).fetchall()]
    return {
        "ok": True,
        "partida": partida,
        "costos_por_ronda": cfg["costo_por_ronda"],
        "horarios_cierre": cfg["horarios_cierre"],
        "nodos": nodos,
        "total_apuestas": int(stats["total_apuestas"]) if stats else 0,
        "total_puntos_pozo": int(stats["total_puntos"]) if stats else 0,
        "eventos": eventos,
    }



# =============================================================================
# MÓDULO DE RACHA GLOBAL (3 JUEGOS: CRÍPTICO + TRIVIA + DARKPOOL)
# =============================================================================

def _init_racha_global_tablas(conn) -> None:
    """Crea las tablas de racha_global si no existen."""
    conn.execute("""
        CREATE TABLE IF NOT EXISTS racha_global (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            nick            TEXT NOT NULL,
            juego           TEXT NOT NULL,
            fecha           TEXT NOT NULL,
            registrado_en   TEXT DEFAULT (datetime('now')),
            UNIQUE(nick, juego, fecha)
        )
    """)
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_racha_global_nick_fecha
        ON racha_global(nick, fecha)
    """)
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_racha_global_fecha
        ON racha_global(fecha)
    """)

_RACHA_JUEGOS_VALIDOS = ("criptico", "trivia", "darkpool")


def _asegurar_tablas_racha(conn) -> None:
    """Asegura las tablas de racha global (diaria, estado y config)."""
    _init_racha_global_tablas(conn)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS racha_global_diaria (
            nick        TEXT NOT NULL,
            fecha       TEXT NOT NULL,
            criptico    INTEGER NOT NULL DEFAULT 0,
            trivia      INTEGER NOT NULL DEFAULT 0,
            darkpool    INTEGER NOT NULL DEFAULT 0,
            completado  INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (nick, fecha)
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS racha_global_estado (
            nick                TEXT PRIMARY KEY,
            racha_actual        INTEGER NOT NULL DEFAULT 0,
            racha_maxima        INTEGER NOT NULL DEFAULT 0,
            ultimo_dia_completo TEXT DEFAULT '',
            actualizado_en      TEXT DEFAULT ''
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS racha_global_config (
            clave           TEXT PRIMARY KEY,
            valor_json      TEXT NOT NULL,
            actualizado_en  TEXT DEFAULT ''
        )
    """)


def _leer_juegos_activos_conn(conn) -> list[str]:
    """Lee juegos activos de racha desde una conexión ya abierta."""
    cur = conn.cursor()
    cur.execute("SELECT valor_json FROM racha_global_config WHERE clave = 'juegos_activos'")
    row = cur.fetchone()
    if row and row["valor_json"]:
        try:
            data = json.loads(row["valor_json"])
            limpios = [j for j in data if j in _RACHA_JUEGOS_VALIDOS]
            if limpios:
                return limpios
        except Exception:
            pass
    return list(_RACHA_JUEGOS_VALIDOS)


def obtener_juegos_activos_racha() -> list[str]:
    """Retorna la lista de juegos requeridos actualmente para la Racha Global."""
    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        return _leer_juegos_activos_conn(conn)


def guardar_juegos_activos_racha(juegos: list[str]) -> dict:
    """Guarda los juegos requeridos para la Racha Global (mínimo 1 activo)."""
    if not isinstance(juegos, list):
        return {"ok": False, "error": "formato_invalido"}
    limpios = []
    for j in juegos:
        jg = str(j or "").strip().lower()
        if jg in _RACHA_JUEGOS_VALIDOS and jg not in limpios:
            limpios.append(jg)
    if not limpios:
        return {"ok": False, "error": "minimo_un_juego_activo"}
    now_iso = _ahora_chile().isoformat()
    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        conn.execute("""
            INSERT INTO racha_global_config (clave, valor_json, actualizado_en)
            VALUES ('juegos_activos', ?, ?)
            ON CONFLICT(clave) DO UPDATE SET
                valor_json = excluded.valor_json,
                actualizado_en = excluded.actualizado_en
        """, (json.dumps(limpios), now_iso))
        conn.commit()
    return {"ok": True, "juegos_activos": limpios}


def _acreditar_dia_racha_conn(cur, nk: str, fecha_str: str, ayer_str: str, now_iso: str) -> list[dict]:
    """Marca día completado, actualiza racha_global_estado y devuelve medallas nuevas."""
    medallas_nuevas = []
    cur.execute("UPDATE racha_global_diaria SET completado = 1 WHERE nick = ? AND fecha = ?", (nk, fecha_str))
    cur.execute("SELECT racha_actual, racha_maxima, ultimo_dia_completo FROM racha_global_estado WHERE nick = ?", (nk,))
    est = cur.fetchone()
    racha_prev = int(est["racha_actual"]) if est else 0
    max_prev = int(est["racha_maxima"]) if est else 0
    ult = str(est["ultimo_dia_completo"] or "") if est else ""

    if ult == ayer_str:
        nueva_racha = racha_prev + 1
    elif ult == fecha_str:
        nueva_racha = racha_prev
    else:
        nueva_racha = 1
    nueva_max = max(max_prev, nueva_racha)

    cur.execute("""
        INSERT INTO racha_global_estado (nick, racha_actual, racha_maxima, ultimo_dia_completo, actualizado_en)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(nick) DO UPDATE SET
            racha_actual = excluded.racha_actual,
            racha_maxima = excluded.racha_maxima,
            ultimo_dia_completo = excluded.ultimo_dia_completo,
            actualizado_en = excluded.actualizado_en
    """, (nk, nueva_racha, nueva_max, fecha_str, now_iso))

    cur.execute("SELECT codigo, nombre, emoji, meta_valor, bonus_puntos FROM medallas_catalogo WHERE gatillante = 'RACHA_GLOBAL' AND meta_valor <= ? ORDER BY meta_valor ASC", (nueva_racha,))
    for m in cur.fetchall():
        cur.execute("SELECT 1 FROM medallas_jugadores WHERE nick = ? AND codigo_medalla = ?", (nk, m["codigo"]))
        if not cur.fetchone():
            cur.execute("INSERT OR IGNORE INTO medallas_jugadores (nick, codigo_medalla, motivo) VALUES (?, ?, ?)", (nk, m["codigo"], f"Racha Global {m['meta_valor']} días"))
            medallas_nuevas.append({"codigo": m["codigo"], "nombre": m["nombre"], "emoji": m["emoji"], "meta_valor": int(m["meta_valor"]), "bonus_puntos": int(m["bonus_puntos"])})
    return medallas_nuevas


def registrar_actividad_racha_global(nick: str, juego: str, fecha: Optional[str] = None) -> dict:
    """Registra participación diaria en un juego y otorga medallas/puntos al completar los juegos activos."""
    nk = (nick or "").strip()
    jg = (juego or "").strip().lower()
    if not nk or jg not in _RACHA_JUEGOS_VALIDOS:
        return {"ok": False, "error": "parametros_invalidos"}

    hoy_dt = _ahora_chile().date()
    fecha_str = fecha or hoy_dt.isoformat()
    ayer_str = (datetime.date.fromisoformat(fecha_str) - datetime.timedelta(days=1)).isoformat()
    now_iso = _ahora_chile().isoformat()
    medallas_nuevas = []

    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        juegos_activos = _leer_juegos_activos_conn(conn)
        cur = conn.cursor()
        cur.execute("INSERT OR IGNORE INTO racha_global_diaria (nick, fecha) VALUES (?, ?)", (nk, fecha_str))
        cur.execute(f"UPDATE racha_global_diaria SET {jg} = 1 WHERE nick = ? AND fecha = ?", (nk, fecha_str))
        cur.execute("SELECT criptico, trivia, darkpool, completado FROM racha_global_diaria WHERE nick = ? AND fecha = ?", (nk, fecha_str))
        fila = cur.fetchone()
        comp = int(fila["completado"]) if fila else 0
        todos_ok = bool(fila) and all(int(fila[g]) == 1 for g in juegos_activos)

        if todos_ok and comp == 0:
            medallas_nuevas = _acreditar_dia_racha_conn(cur, nk, fecha_str, ayer_str, now_iso)
        conn.commit()

    for m in medallas_nuevas:
        if m["bonus_puntos"] > 0:
            _asignar_puntos(nk, m["bonus_puntos"], "RACHA_GLOBAL", f"Logro Racha Global ({m['meta_valor']} días): {m['nombre']}", "Sistema")

    res = obtener_estado_racha_global(nk, fecha_str)
    res["nuevos_logros"] = medallas_nuevas
    return res


def obtener_estado_racha_global(nick: str, fecha: Optional[str] = None) -> dict:
    """Retorna estado de racha global, juegos activos y medallas/hitos."""
    nk = (nick or "").strip()
    if not nk:
        return {"ok": False, "error": "nick_requerido"}
    hoy_dt = _ahora_chile().date()
    fecha_str = fecha or hoy_dt.isoformat()
    ayer_str = (datetime.date.fromisoformat(fecha_str) - datetime.timedelta(days=1)).isoformat()

    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        juegos_activos = _leer_juegos_activos_conn(conn)
        cur = conn.cursor()
        cur.execute("SELECT criptico, trivia, darkpool, completado FROM racha_global_diaria WHERE nick = ? AND fecha = ?", (nk, fecha_str))
        fila = cur.fetchone()
        cur.execute("SELECT racha_actual, racha_maxima, ultimo_dia_completo FROM racha_global_estado WHERE nick = ?", (nk,))
        est = cur.fetchone()

        racha_db = int(est["racha_actual"]) if est else 0
        racha_max = int(est["racha_maxima"]) if est else 0
        ult = str(est["ultimo_dia_completo"] or "") if est else ""
        racha_visible = racha_db if ult in (fecha_str, ayer_str) else 0

        cur.execute("SELECT codigo, nombre, emoji, color, meta_valor, bonus_puntos FROM medallas_catalogo WHERE gatillante = 'RACHA_GLOBAL' ORDER BY meta_valor ASC")
        catalogo = cur.fetchall()
        cur.execute("SELECT codigo_medalla FROM medallas_jugadores WHERE nick = ?", (nk,))
        obtenidas = {r["codigo_medalla"] for r in cur.fetchall()}

        hitos = []
        proximo = None
        for m in catalogo:
            desb = m["codigo"] in obtenidas
            item = {"codigo": m["codigo"], "nombre": m["nombre"], "emoji": m["emoji"], "color": m["color"], "meta_valor": int(m["meta_valor"]), "bonus_puntos": int(m["bonus_puntos"]), "desbloqueada": desb}
            hitos.append(item)
            if not desb and proximo is None:
                proximo = item

    return {
        "ok": True,
        "nick": nk,
        "fecha": fecha_str,
        "juegos_activos": juegos_activos,
        "racha_actual": racha_visible,
        "racha_maxima": racha_max,
        "hoy": {
            "criptico": bool(fila and fila["criptico"]),
            "trivia": bool(fila and fila["trivia"]),
            "darkpool": bool(fila and fila["darkpool"]),
            "completado": bool(fila and fila["completado"]),
        },
        "hitos": hitos,
        "proximo_hito": proximo,
    }


def obtener_ranking_racha_global(limit: int = 15) -> list:
    """Devuelve top de jugadores con racha global activa (hoy o ayer)."""
    hoy_dt = _ahora_chile().date()
    hoy_str = hoy_dt.isoformat()
    ayer_str = (hoy_dt - datetime.timedelta(days=1)).isoformat()
    lim = max(1, min(limit or 15, 50))
    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        cur = conn.cursor()
        cur.execute("""
            SELECT nick, racha_actual, racha_maxima, ultimo_dia_completo
            FROM racha_global_estado
            WHERE ultimo_dia_completo IN (?, ?) AND racha_actual > 0
            ORDER BY racha_actual DESC, racha_maxima DESC
            LIMIT ?
        """, (hoy_str, ayer_str, lim))
        return [dict(r) for r in cur.fetchall()]


def obtener_estado_racha_admin(fecha: Optional[str] = None) -> dict:
    """Resumen completo para el Panel Admin: juegos activos, ranking activo y progreso de hoy."""
    hoy_dt = _ahora_chile().date()
    fecha_str = fecha or hoy_dt.isoformat()
    ayer_str = (datetime.date.fromisoformat(fecha_str) - datetime.timedelta(days=1)).isoformat()
    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        juegos_activos = _leer_juegos_activos_conn(conn)
        cur = conn.cursor()
        cur.execute("""
            SELECT e.nick, e.racha_actual, e.racha_maxima, e.ultimo_dia_completo,
                   COALESCE(d.criptico, 0) AS criptico,
                   COALESCE(d.trivia, 0) AS trivia,
                   COALESCE(d.darkpool, 0) AS darkpool,
                   COALESCE(d.completado, 0) AS completado
            FROM racha_global_estado e
            LEFT JOIN racha_global_diaria d ON d.nick = e.nick AND d.fecha = ?
            WHERE e.ultimo_dia_completo IN (?, ?) AND e.racha_actual > 0
            ORDER BY e.racha_actual DESC, e.racha_maxima DESC
            LIMIT 30
        """, (fecha_str, fecha_str, ayer_str))
        ranking = [dict(r) for r in cur.fetchall()]

        cur.execute("""
            SELECT d.nick, d.criptico, d.trivia, d.darkpool, d.completado,
                   COALESCE(e.racha_actual, 0) AS racha_actual
            FROM racha_global_diaria d
            LEFT JOIN racha_global_estado e ON e.nick = d.nick
            WHERE d.fecha = ?
            ORDER BY d.completado DESC, (d.criptico + d.trivia + d.darkpool) DESC, d.nick ASC
            LIMIT 50
        """, (fecha_str,))
        hoy_jugadores = [dict(r) for r in cur.fetchall()]
    return {
        "ok": True,
        "fecha": fecha_str,
        "juegos_activos": juegos_activos,
        "ranking": ranking,
        "hoy_jugadores": hoy_jugadores,
    }


def ajustar_racha_global_admin(nick: str, accion: str, juego: Optional[str] = None, fecha: Optional[str] = None) -> dict:
    """Permite al admin acreditar día completo, marcar un juego puntual o resetear la racha."""
    nk = (nick or "").strip()
    acc = (accion or "").strip().lower()
    if not nk or acc not in ("completar_dia", "marcar_juego", "resetear"):
        return {"ok": False, "error": "parametros_invalidos"}

    hoy_dt = _ahora_chile().date()
    fecha_str = fecha or hoy_dt.isoformat()
    ayer_str = (datetime.date.fromisoformat(fecha_str) - datetime.timedelta(days=1)).isoformat()
    now_iso = _ahora_chile().isoformat()

    if acc == "marcar_juego":
        jg = (juego or "").strip().lower()
        if jg not in _RACHA_JUEGOS_VALIDOS:
            return {"ok": False, "error": "juego_invalido"}
        return registrar_actividad_racha_global(nk, jg, fecha=fecha_str)

    if acc == "resetear":
        with get_db() as conn:
            _asegurar_tablas_racha(conn)
            conn.execute("""
                INSERT INTO racha_global_estado (nick, racha_actual, racha_maxima, ultimo_dia_completo, actualizado_en)
                VALUES (?, 0, 0, '', ?)
                ON CONFLICT(nick) DO UPDATE SET
                    racha_actual = 0,
                    ultimo_dia_completo = '',
                    actualizado_en = excluded.actualizado_en
            """, (nk, now_iso))
            conn.execute("UPDATE racha_global_diaria SET completado = 0 WHERE nick = ? AND fecha = ?", (nk, fecha_str))
            conn.commit()
        return {"ok": True, "nick": nk, "accion": "resetear"}

    # completar_dia
    medallas_nuevas = []
    with get_db() as conn:
        _asegurar_tablas_racha(conn)
        juegos_activos = _leer_juegos_activos_conn(conn)
        cur = conn.cursor()
        cur.execute("INSERT OR IGNORE INTO racha_global_diaria (nick, fecha) VALUES (?, ?)", (nk, fecha_str))
        for jg in juegos_activos:
            cur.execute(f"UPDATE racha_global_diaria SET {jg} = 1 WHERE nick = ? AND fecha = ?", (nk, fecha_str))
        cur.execute("SELECT completado FROM racha_global_diaria WHERE nick = ? AND fecha = ?", (nk, fecha_str))
        fila = cur.fetchone()
        if not fila or int(fila["completado"]) == 0:
            medallas_nuevas = _acreditar_dia_racha_conn(cur, nk, fecha_str, ayer_str, now_iso)
        conn.commit()

    for m in medallas_nuevas:
        if m["bonus_puntos"] > 0:
            _asignar_puntos(nk, m["bonus_puntos"], "RACHA_GLOBAL", f"Logro Racha Global ({m['meta_valor']} días): {m['nombre']}", "Sistema")
    res = obtener_estado_racha_global(nk, fecha_str)
    res["nuevos_logros"] = medallas_nuevas
    return res


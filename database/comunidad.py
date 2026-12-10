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

# ============================================================================
# MÓDULO DE ENCUESTAS GEEK SEMANALES
# ============================================================================

def init_encuestas_tables():
    """Inicializa las tablas de encuestas si no existen (aplica el schema completo)"""
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS encuestas_catalogo (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                categoria TEXT NOT NULL,
                nombre TEXT NOT NULL,
                descripcion TEXT,
                imagen_url TEXT,
                anio INTEGER,
                estado TEXT NOT NULL DEFAULT 'pendiente',
                fecha_agregado TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS encuestas_activas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                catalogo_id INTEGER NOT NULL,
                categoria TEXT NOT NULL,
                nombre_item TEXT NOT NULL,
                descripcion_item TEXT,
                imagen_url TEXT,
                fecha_inicio TEXT NOT NULL DEFAULT (datetime('now')),
                fecha_fin TEXT NOT NULL,
                activa INTEGER NOT NULL DEFAULT 1,
                total_votos INTEGER NOT NULL DEFAULT 0,
                promedio_score REAL NOT NULL DEFAULT 0.0,
                ganador_siguiente TEXT
            );
            CREATE TABLE IF NOT EXISTS votos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                encuesta_id INTEGER NOT NULL,
                nick TEXT NOT NULL,
                score INTEGER NOT NULL,
                timestamp TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE(encuesta_id, nick)
            );
            CREATE INDEX IF NOT EXISTS idx_catalogo_categoria ON encuestas_catalogo(categoria, estado);
            CREATE INDEX IF NOT EXISTS idx_encuestas_categoria ON encuestas_activas(categoria, activa);
            CREATE INDEX IF NOT EXISTS idx_votos_encuesta ON votos(encuesta_id);
            CREATE INDEX IF NOT EXISTS idx_votos_nick ON votos(nick);
        """)
        try:
            conn.execute("ALTER TABLE votos ADD COLUMN comentario TEXT")
        except Exception:
            pass
    print("✅ Tablas de encuestas inicializadas.")

def agregar_al_catalogo(categoria, nombre, descripcion=None, imagen_url=None, anio=None):
    """Agrega un ítem al catálogo de una categoría (usado por Lunara o admin)"""
    init_encuestas_tables()
    with get_db() as conn:
        conn.execute(
            "INSERT INTO encuestas_catalogo (categoria, nombre, descripcion, imagen_url, anio) VALUES (?, ?, ?, ?, ?)",
            (categoria.strip().lower(), nombre.strip(), descripcion, imagen_url, anio)
        )
    exportar_encuestas_json()
    print(f"✅ '{nombre}' agregado al catálogo de [{categoria}].")
    return {"ok": True, "mensaje": f"'{nombre}' agregado a {categoria}"}

def crear_encuesta_semanal(categoria, catalogo_id=None):
    """
    Crea una nueva encuesta semanal para una categoría.
    Si no se especifica catalogo_id, elige automáticamente el primer ítem 'pendiente'.
    La encuesta dura 7 días desde ahora.
    """
    init_encuestas_tables()
    now = datetime.datetime.now(datetime.timezone.utc)
    fecha_fin = (now + datetime.timedelta(days=7)).strftime("%Y-%m-%d %H:%M:%S")
    fecha_inicio = now.strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as conn:
        # Cerrar cualquier encuesta activa anterior de la misma categoría
        conn.execute(
            "UPDATE encuestas_activas SET activa = 0 WHERE categoria = ? AND activa = 1",
            (categoria,)
        )
        # Obtener el ítem a usar
        if catalogo_id:
            item = conn.execute(
                "SELECT * FROM encuestas_catalogo WHERE id = ? AND categoria = ?",
                (catalogo_id, categoria)
            ).fetchone()
        else:
            item = conn.execute(
                "SELECT * FROM encuestas_catalogo WHERE categoria = ? AND estado = 'pendiente' ORDER BY id ASC LIMIT 1",
                (categoria,)
            ).fetchone()

        if not item:
            return {"ok": False, "error": f"No hay ítems pendientes en el catálogo de '{categoria}'"}

        # Crear la encuesta
        conn.execute(
            """INSERT INTO encuestas_activas
               (catalogo_id, categoria, nombre_item, descripcion_item, imagen_url, fecha_inicio, fecha_fin)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (item["id"], categoria, item["nombre"], item["descripcion"], item["imagen_url"],
             fecha_inicio, fecha_fin)
        )
        # Marcar el ítem como en votación
        conn.execute(
            "UPDATE encuestas_catalogo SET estado = 'en_votacion' WHERE id = ?",
            (item["id"],)
        )

    exportar_encuestas_json()
    print(f"✅ Encuesta semanal creada: [{categoria}] → '{item['nombre']}' (hasta {fecha_fin})")
    return {"ok": True, "categoria": categoria, "nombre": item["nombre"], "fecha_fin": fecha_fin}

def registrar_voto(encuesta_id, nick, score, comentario=None):
    """
    Registra el voto de un miembro (1-10) con comentario/justificación opcional. Solo un voto por encuesta por nick.
    Otorga automáticamente +1 PTS al votante como incentivo.
    Retorna {"ok": True/False, "error": str o None, "nuevo_promedio": float}
    """
    init_encuestas_tables()
    score = int(score)
    if score < 1 or score > 10:
        return {"ok": False, "error": "El score debe estar entre 1 y 10"}

    nick = nick.strip()
    comentario = str(comentario).strip() if comentario else None
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as conn:
        # Verificar que la encuesta existe y está activa
        enc = conn.execute(
            "SELECT * FROM encuestas_activas WHERE id = ? AND activa = 1",
            (encuesta_id,)
        ).fetchone()
        if not enc:
            return {"ok": False, "error": "Encuesta no encontrada o cerrada"}

        # Verificar que no haya votado ya
        ya_voto = conn.execute(
            "SELECT id FROM votos WHERE encuesta_id = ? AND nick = ?",
            (encuesta_id, nick)
        ).fetchone()
        if ya_voto:
            return {"ok": False, "error": "Ya votaste en esta encuesta"}

        # Registrar el voto con comentario
        conn.execute(
            "INSERT INTO votos (encuesta_id, nick, score, comentario, timestamp) VALUES (?, ?, ?, ?, ?)",
            (encuesta_id, nick, score, comentario, now)
        )

        # Recalcular promedio y total
        stats = conn.execute(
            "SELECT COUNT(*) as total, AVG(score) as promedio FROM votos WHERE encuesta_id = ?",
            (encuesta_id,)
        ).fetchone()
        total = stats["total"] if stats else 0
        promedio = round(stats["promedio"], 2) if (stats and stats["promedio"]) else 0.0

        conn.execute(
            "UPDATE encuestas_activas SET total_votos = ?, promedio_score = ? WHERE id = ?",
            (total, promedio, encuesta_id)
        )

    # Dar puntos al miembro por votar según config_economia.json
    try:
        pts_voto = int(obtener_config_economia().get("aportes_comunitarios", {}).get("puntos_por_voto_encuesta", 1))
    except Exception:
        pts_voto = 1
    if pts_voto > 0:
        _asignar_puntos(nick, pts_voto, "VOTO_ENCUESTA", f"Voto en encuesta '{enc['nombre_item']}' ({score}/10)", "Sistema")
    try:
        verificar_y_otorgar_medallas_automaticas(nick)
    except Exception:
        pass

    exportar_encuestas_json()
    print(f"✅ Voto registrado: {nick} → {score}/10 en '{enc['nombre_item']}' | Promedio: {promedio}/10")
    return {"ok": True, "nuevo_promedio": promedio, "total_votos": total, "pts_otorgados": pts_voto}

def obtener_votos_encuesta(encuesta_id):
    """Retorna la lista de votos de una encuesta (nick, score, comentario, timestamp)"""
    init_encuestas_tables()
    with get_db() as conn:
        votos = conn.execute(
            "SELECT nick, score, comentario, timestamp FROM votos WHERE encuesta_id = ? ORDER BY timestamp DESC",
            (encuesta_id,)
        ).fetchall()
        return [dict(v) for v in votos]

def obtener_encuestas_activas():
    """Retorna todas las encuestas activas con su estado actual"""
    init_encuestas_tables()
    with get_db() as conn:
        encuestas = conn.execute(
            "SELECT * FROM encuestas_activas WHERE activa = 1 ORDER BY categoria ASC"
        ).fetchall()
        resultado = []
        for e in encuestas:
            d = dict(e)
            d["votos_detalle"] = obtener_votos_encuesta(e["id"])
            resultado.append(d)
        return resultado

def obtener_ranking_categoria(categoria, limite=20):
    """Retorna el ranking histórico de una categoría (ítems votados por promedio)"""
    init_encuestas_tables()
    with get_db() as conn:
        rows = conn.execute(
            """SELECT ea.nombre_item, ea.promedio_score, ea.total_votos, ea.fecha_fin,
                      ec.descripcion, ec.anio, ec.imagen_url
               FROM encuestas_activas ea
               LEFT JOIN encuestas_catalogo ec ON ea.catalogo_id = ec.id
               WHERE ea.categoria = ? AND ea.total_votos > 0
               ORDER BY ea.promedio_score DESC, ea.total_votos DESC
               LIMIT ?""",
            (categoria, limite)
        ).fetchall()
        return [dict(r) for r in rows]

def exportar_encuestas_json():
    """Genera encuestas.json con el estado completo para consumo del frontend"""
    init_encuestas_tables()
    encuestas_json_path = os.path.join(PROJECT_ROOT, "encuestas.json")

    with get_db() as conn:
        # Encuestas activas con detalle de votos
        activas_raw = conn.execute(
            "SELECT * FROM encuestas_activas WHERE activa = 1 ORDER BY categoria ASC"
        ).fetchall()
        activas = []
        for e in activas_raw:
            d = dict(e)
            votos_list = conn.execute(
                "SELECT nick, score, comentario, timestamp FROM votos WHERE encuesta_id = ? ORDER BY timestamp DESC",
                (e["id"],)
            ).fetchall()
            d["votos"] = [dict(v) for v in votos_list]
            activas.append(d)

        # Rankings por categoría (historial)
        cats = conn.execute(
            "SELECT DISTINCT categoria FROM encuestas_activas WHERE total_votos > 0"
        ).fetchall()
        rankings = {}
        for cat in cats:
            c = cat["categoria"]
            rows = conn.execute(
                """SELECT ea.nombre_item, ea.promedio_score, ea.total_votos, ea.fecha_fin,
                          ec.descripcion, ec.anio, ec.imagen_url
                   FROM encuestas_activas ea
                   LEFT JOIN encuestas_catalogo ec ON ea.catalogo_id = ec.id
                   WHERE ea.categoria = ? AND ea.total_votos > 0
                   ORDER BY ea.promedio_score DESC, ea.total_votos DESC LIMIT 50""",
                (c,)
            ).fetchall()
            rankings[c] = [dict(r) for r in rows]

        # Catálogos completos por categoría
        catalogos_raw = conn.execute(
            "SELECT * FROM encuestas_catalogo ORDER BY categoria ASC, id ASC"
        ).fetchall()
        catalogos = {}
        for row in catalogos_raw:
            d = dict(row)
            cat = d["categoria"]
            if cat not in catalogos:
                catalogos[cat] = []
            catalogos[cat].append(d)

    payload = {
        "generado": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "encuestas_activas": activas,
        "rankings": rankings,
        "catalogos": catalogos
    }

    with open(encuestas_json_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"✅ encuestas.json exportado con {len(activas)} encuesta(s) activa(s).")
    return payload

def poblar_catalogo_demo():
    """Carga datos de demostración para todas las categorías (solo para pruebas locales)"""
    init_encuestas_tables()
    demo_data = {
        "juegos_mesa": [
            ("Catan", "El clásico juego de colonización e intercambio de recursos.", None, 1995),
            ("Pandemic", "Cooperativo: salva al mundo de enfermedades letales.", None, 2008),
            ("Ticket to Ride", "Construye rutas ferroviarias en el mapa.", None, 2004),
            ("Azul", "Coloca azulejos en patrones estratégicos.", None, 2017),
            ("Wingspan", "Atrae aves a tu reserva de vida silvestre.", None, 2019),
            ("Dominion", "Deckbuilder pionero de construcción de mazos.", None, 2008),
            ("7 Wonders", "Civileiza tu mundo antiguo en 3 eras.", None, 2010),
            ("Gloomhaven", "RPG de mazmorra cooperativo épico.", None, 2017),
        ],
        "peliculas": [
            ("Inception", "Un ladrón que roba secretos dentro de los sueños.", None, 2010),
            ("Interstellar", "Viaje a través del espacio-tiempo para salvar la humanidad.", None, 2014),
            ("The Matrix", "Un programador descubre la verdad sobre su realidad.", None, 1999),
            ("Avengers: Endgame", "La conclusión épica del universo Marvel.", None, 2019),
            ("Blade Runner 2049", "Un cazarrecompensas descubre un secreto que podría hundir la sociedad.", None, 2017),
            ("Everything Everywhere All at Once", "Multiverso de posibilidades y lavandería.", None, 2022),
        ],
        "series": [
            ("Breaking Bad", "Un profesor de química se convierte en narco-jefe.", None, 2008),
            ("Stranger Things", "Niños vs. criaturas del Lado del Revés.", None, 2016),
            ("The Last of Us", "Supervivencia post-apocalíptica con zombies fúngicos.", None, 2023),
            ("Severance", "Empleados separan quirúrgicamente sus memorias.", None, 2022),
            ("Dark", "Bucles temporales en un pueblo alemán.", None, 2017),
            ("House of the Dragon", "La caída de los Targaryen.", None, 2022),
        ],
        "videojuegos": [
            ("Elden Ring", "RPG de acción en un vasto mundo abierto oscuro.", None, 2022),
            ("The Legend of Zelda: TOTK", "Aventura épica en Hyrule con físicas absurdas.", None, 2023),
            ("Baldur's Gate 3", "RPG por turnos con libertad casi infinita.", None, 2023),
            ("Hollow Knight", "Metroidvania de insectos y lore profundo.", None, 2017),
            ("Hades", "Roguelite del inframundo con narrativa increíble.", None, 2020),
            ("Celeste", "Plataformero sobre escalar montañas y superar ansiedades.", None, 2018),
        ],
        "musica": [
            ("Bohemian Rhapsody - Queen", "La ópera rock más icónica de todos los tiempos.", None, 1975),
            ("Thriller - Michael Jackson", "El álbum más vendido de la historia.", None, 1982),
            ("Dark Side of the Moon - Pink Floyd", "Psicodelia progresiva atemporal.", None, 1973),
            ("Kind of Blue - Miles Davis", "El álbum de jazz más influyente.", None, 1959),
            ("OK Computer - Radiohead", "Distopía musical de los 90.", None, 1997),
        ],
        "anime": [
            ("Fullmetal Alchemist: Brotherhood", "Dos hermanos buscan la Piedra Filosofal.", None, 2009),
            ("Attack on Titan", "La humanidad vs titanes devoradores.", None, 2013),
            ("Steins;Gate", "Viajes en el tiempo y consecuencias devastadoras.", None, 2011),
            ("Hunter x Hunter", "Un niño busca a su padre legendario.", None, 2011),
            ("Neon Genesis Evangelion", "Mechas, psicología y apocalipsis.", None, 1995),
        ],
        "comics_manga": [
            ("Berserk", "El caballero de la espada enorme en un mundo oscuro.", None, 1989),
            ("Watchmen", "Superhéroes decadentes en la Guerra Fría.", None, 1986),
            ("Saga of the Swamp Thing", "Horror ecológico de Alan Moore.", None, 1984),
            ("One Piece", "La búsqueda del tesoro más grande del mundo.", None, 1997),
            ("Vinland Saga", "Vikingos, filosofía pacifista y guerra.", None, 2005),
        ],
        "libros": [
            ("Dune - Frank Herbert", "La política y ecología de un planeta desértico.", None, 1965),
            ("Foundation - Isaac Asimov", "Un matemático prevé la caída del Imperio Galáctico.", None, 1951),
            ("1984 - George Orwell", "Distopía totalitaria y vigilancia absoluta.", None, 1949),
            ("Neuromancer - William Gibson", "El nacimiento del cyberpunk.", None, 1984),
            ("The Hitchhiker's Guide to the Galaxy", "El absurdo y la irreverencia del cosmos.", None, 1979),
        ],
    }

    print("🌱 Poblando catálogo de demostración...")
    for categoria, items in demo_data.items():
        for nombre, desc, img, anio in items:
            with get_db() as conn:
                existe = conn.execute(
                    "SELECT id FROM encuestas_catalogo WHERE categoria = ? AND nombre = ?",
                    (categoria, nombre)
                ).fetchone()
                if not existe:
                    conn.execute(
                        "INSERT INTO encuestas_catalogo (categoria, nombre, descripcion, imagen_url, anio) VALUES (?, ?, ?, ?, ?)",
                        (categoria, nombre, desc, img, anio)
                    )
    exportar_encuestas_json()
    print("✅ Catálogo demo cargado exitosamente.")

def crear_encuestas_semana_demo():
    """Crea una encuesta activa de cada categoría para demostración"""
    categorias = ["juegos_mesa", "peliculas", "series", "videojuegos", "musica", "anime", "comics_manga", "libros"]
    for cat in categorias:
        resultado = crear_encuesta_semanal(cat)
        if resultado.get("ok"):
            print(f"  🗳️  [{cat}] → '{resultado['nombre']}'")
        else:
            print(f"  ⚠️  [{cat}] → {resultado.get('error', 'sin ítems')}")

# =============================================================================
# MÓDULO DE JUNTAS Y PARTIDAS COMUNITARIAS (TURSO / LIBSQL)
# =============================================================================

def obtener_juntas(solo_activas=False, ocultar_pii=True):
    """Devuelve la lista de juntas con todos sus participantes anotados.
    Por defecto oculta teléfonos de WhatsApp para evitar raspado de PII (SEC-02)."""
    with get_db() as conn:
        query = "SELECT * FROM juntas "
        if solo_activas:
            query += "WHERE estado = 'Abierta' "
        query += "ORDER BY CASE estado WHEN 'Abierta' THEN 1 WHEN 'Completada' THEN 2 ELSE 3 END, id DESC"
        
        juntas_rows = conn.execute(query).fetchall()
        resultado = []
        for j in juntas_rows:
            item = dict(j)
            if ocultar_pii:
                item["organizador_whatsapp"] = None

            campos_anotados = "nick, es_anfitrion, fecha_registro" if ocultar_pii else "nick, whatsapp, es_anfitrion, fecha_registro"
            anotados_rows = conn.execute(
                f"SELECT {campos_anotados} FROM juntas_anotados WHERE junta_id = ? ORDER BY es_anfitrion DESC, id ASC",
                (item["id"],)
            ).fetchall()
            item["anotados"] = [dict(a) for a in anotados_rows]
            resultado.append(item)
        return resultado

def exportar_juntas_json():
    """Exporta todas las juntas y sus anotados a juntas.json para compatibilidad y fallback en frontend (sin PII)"""
    try:
        juntas = obtener_juntas(solo_activas=False, ocultar_pii=True)
        payload = {
            "ok": True,
            "generado": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
            "juntas": juntas
        }
        with open(JUNTAS_JSON_PATH, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        return payload
    except Exception as e:
        print(f"⚠️ Error al exportar juntas.json: {e}")
        return {"ok": False, "error": str(e)}

def crear_junta(juego, fecha, hora, lugar, comuna_sector, cupos_totales, organizador_nick, organizador_whatsapp, descripcion_notas=""):
    """Crea una nueva junta y anota al organizador como anfitrión"""
    try:
        cupos_totales = max(2, min(12, int(cupos_totales)))
    except (ValueError, TypeError):
        cupos_totales = 4
    cupos_disp = cupos_totales - 1
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO juntas (juego, fecha, hora, lugar, comuna_sector, cupos_totales, cupos_disponibles, organizador_nick, organizador_whatsapp, descripcion_notas, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Abierta')
        """, (juego, fecha, hora, lugar, comuna_sector, cupos_totales, cupos_disp, organizador_nick, organizador_whatsapp, descripcion_notas))
        junta_id = cursor.lastrowid
        cursor.execute("""
            INSERT INTO juntas_anotados (junta_id, nick, whatsapp, es_anfitrion)
            VALUES (?, ?, ?, 1)
        """, (junta_id, organizador_nick, organizador_whatsapp))
        conn.commit()
        exportar_juntas_json()
    try:
        pts_junta = int(obtener_config_economia().get("aportes_comunitarios", {}).get("puntos_por_juego_creado", 1))
    except Exception:
        pts_junta = 1
    if pts_junta > 0 and organizador_nick:
        _asignar_puntos(organizador_nick, pts_junta, tipo_evento="JUNTA_JUEGO_CREADO", descripcion=f"Mesa creada: {juego}", autor="Sistema")
    return {"ok": True, "id": junta_id, "juego": juego, "cupos_disponibles": cupos_disp, "pts_otorgados": pts_junta}

def unirse_a_junta(junta_id, nick, whatsapp=""):
    """Anota atómicamente a un usuario a una junta con bloqueo inmediato de transacción"""
    with get_db() as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("BEGIN")
        except Exception:
            pass
        junta = cursor.execute("SELECT * FROM juntas WHERE id = ?", (junta_id,)).fetchone()
        if not junta:
            return {"ok": False, "error": "Mesa no encontrada"}
        if junta["estado"] != "Abierta":
            return {"ok": False, "error": f"La mesa no está abierta (Estado: {junta['estado']})"}
        if junta["cupos_disponibles"] <= 0:
            return {"ok": False, "error": "No quedan cupos disponibles en esta mesa"}
        
        # Validar si ya está anotado
        ya_anotado = cursor.execute(
            "SELECT id FROM juntas_anotados WHERE junta_id = ? AND LOWER(nick) = LOWER(?)",
            (junta_id, nick)
        ).fetchone()
        if ya_anotado:
            return {"ok": False, "error": "Ya estás anotado en esta mesa"}

        cursor.execute("""
            INSERT INTO juntas_anotados (junta_id, nick, whatsapp, es_anfitrion)
            VALUES (?, ?, ?, 0)
        """, (junta_id, nick, whatsapp))
        
        nuevos_cupos = junta["cupos_disponibles"] - 1
        nuevo_estado = "Completada" if nuevos_cupos == 0 else "Abierta"
        
        cursor.execute("""
            UPDATE juntas SET cupos_disponibles = ?, estado = ? WHERE id = ?
        """, (nuevos_cupos, nuevo_estado, junta_id))
        conn.commit()
        exportar_juntas_json()
        return {"ok": True, "junta_id": junta_id, "cupos_disponibles": nuevos_cupos, "estado": nuevo_estado}

def bajarse_de_junta(junta_id, nick):
    """Elimina al usuario de una junta y libera el cupo con bloqueo de transacción"""
    with get_db() as conn:
        cursor = conn.cursor()
        try:
            cursor.execute("BEGIN")
        except Exception:
            pass
        anotado = cursor.execute(
            "SELECT id, es_anfitrion FROM juntas_anotados WHERE junta_id = ? AND LOWER(nick) = LOWER(?)",
            (junta_id, nick)
        ).fetchone()
        if not anotado:
            return {"ok": False, "error": "No estás anotado en esta mesa"}
        if anotado["es_anfitrion"]:
            return {"ok": False, "error": "El anfitrión no puede bajarse de la mesa. Puedes cancelar la junta si no se realizará."}

        cursor.execute("DELETE FROM juntas_anotados WHERE id = ?", (anotado["id"],))
        
        junta = cursor.execute("SELECT cupos_disponibles, cupos_totales FROM juntas WHERE id = ?", (junta_id,)).fetchone()
        if not junta:
            return {"ok": False, "error": "Junta no encontrada"}
        nuevos_cupos = min(junta["cupos_totales"] - 1, junta["cupos_disponibles"] + 1)
        
        cursor.execute("""
            UPDATE juntas SET cupos_disponibles = ?, estado = 'Abierta' WHERE id = ?
        """, (nuevos_cupos, junta_id))
        conn.commit()
        exportar_juntas_json()
        return {"ok": True, "junta_id": junta_id, "cupos_disponibles": nuevos_cupos, "estado": "Abierta"}

def cancelar_junta(junta_id, solicitante_nick, es_admin=False):
    """Cancela una junta (solo organizador o admin)"""
    with get_db() as conn:
        cursor = conn.cursor()
        junta = cursor.execute("SELECT * FROM juntas WHERE id = ?", (junta_id,)).fetchone()
        if not junta:
            return {"ok": False, "error": "Mesa no encontrada"}
        if not es_admin and junta["organizador_nick"].lower() != solicitante_nick.lower() and solicitante_nick.lower() not in ["black", "admin"]:
            return {"ok": False, "error": "Solo el organizador o el administrador pueden cancelar esta mesa"}
        
        cursor.execute("UPDATE juntas SET estado = 'Cancelada' WHERE id = ?", (junta_id,))
        conn.commit()
        exportar_juntas_json()
        return {"ok": True, "junta_id": junta_id, "estado": "Cancelada"}

# =============================================================================
# MÓDULO DE PRESENCIA ONLINE Y PERFILES
# =============================================================================

PRESENCIA_TIMEOUT_SEG = 120  # 2 minutos: si no hay heartbeat, se considera offline

def heartbeat(nick, pagina="inicio", avatar_url=None):
    """Registra o actualiza la presencia de un usuario. Llama cada 30s desde el frontend."""
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with get_db() as conn:
        # Obtener avatar_url guardado en perfil si no se pasa uno nuevo
        if avatar_url is None:
            perfil = conn.execute("SELECT avatar_url FROM perfiles WHERE LOWER(nick) = LOWER(?)", (nick,)).fetchone()
            if perfil:
                avatar_url = perfil["avatar_url"]
        conn.execute("""
            INSERT INTO presencia_online (nick, ultima_vez, pagina, avatar_url)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(nick) DO UPDATE SET
                ultima_vez = excluded.ultima_vez,
                pagina = excluded.pagina,
                avatar_url = COALESCE(excluded.avatar_url, presencia_online.avatar_url)
        """, (nick, now, pagina, avatar_url))
        conn.commit()
    return {"ok": True, "nick": nick, "pagina": pagina, "ultima_vez": now}

def obtener_online():
    """Devuelve todos los usuarios activos en los últimos 2 minutos."""
    cutoff = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=PRESENCIA_TIMEOUT_SEG)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with get_db() as conn:
        rows = conn.execute("""
            SELECT nick, ultima_vez, pagina, avatar_url
            FROM presencia_online
            WHERE ultima_vez >= ?
            ORDER BY ultima_vez DESC
        """, (cutoff,)).fetchall()
    return [dict(r) for r in rows]

def limpiar_presencia_antigua():
    """Elimina registros de presencia con más de 5 minutos de antigüedad."""
    cutoff = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with get_db() as conn:
        conn.execute("DELETE FROM presencia_online WHERE ultima_vez < ?", (cutoff,))
        conn.commit()

def guardar_avatar(nick, avatar_url):
    """Guarda o actualiza la URL del avatar del usuario en su perfil."""
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with get_db() as conn:
        conn.execute("""
            INSERT INTO perfiles (nick, avatar_url, fecha_actualizacion)
            VALUES (?, ?, ?)
            ON CONFLICT(nick) DO UPDATE SET
                avatar_url = excluded.avatar_url,
                fecha_actualizacion = excluded.fecha_actualizacion
        """, (nick, avatar_url, now))
        # Actualizar también en presencia_online si está activo
        conn.execute("""
            UPDATE presencia_online SET avatar_url = ? WHERE LOWER(nick) = LOWER(?)
        """, (avatar_url, nick))
        conn.commit()
    return {"ok": True, "nick": nick, "avatar_url": avatar_url}

def obtener_perfil(nick):
    """Obtiene el perfil completo de un usuario."""
    with get_db() as conn:
        row = conn.execute("SELECT * FROM perfiles WHERE LOWER(nick) = LOWER(?)", (nick,)).fetchone()
    return dict(row) if row else {"nick": nick, "avatar_url": None}

# =============================================================================
# MÓDULO DE CUMPLEAÑOS (HUB NATIVO DE MIEMBRO — PASO 2)
# Sustituye el formulario externo de Google Forms.
# Almacena día/mes normalizados con borrado en cascada al eliminar un jugador.
# =============================================================================

CUMPLEANOS_JSON_PATH = os.path.join(PROJECT_ROOT, "cumpleanos.json")

MESES_ES = {
    1: "Enero", 2: "Febrero", 3: "Marzo", 4: "Abril",
    5: "Mayo", 6: "Junio", 7: "Julio", 8: "Agosto",
    9: "Septiembre", 10: "Octubre", 11: "Noviembre", 12: "Diciembre"
}

def guardar_cumpleanos(nick, dia, mes, saludo_publico=True):
    """
    Guarda o actualiza la fecha de cumpleaños de un miembro.
    - nick: str — identificador único del miembro.
    - dia: int — 1 a 31.
    - mes: int — 1 a 12.
    - saludo_publico: bool — True: aparece en la web. False: solo para admin.
    Retorna: { "ok": bool, "mensaje": str }
    """
    if not (1 <= dia <= 31) or not (1 <= mes <= 12):
        return {"ok": False, "error": "Día o mes fuera de rango válido (dia: 1-31, mes: 1-12)"}

    now = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    saludo_int = 1 if saludo_publico else 0

    with get_db() as conn:
        # Verificar que el nick existe como jugador activo
        jugador = conn.execute(
            "SELECT nick FROM jugadores WHERE LOWER(nick) = LOWER(?)", (nick,)
        ).fetchone()
        if not jugador:
            return {"ok": False, "error": f"El nick '{nick}' no está registrado como miembro activo."}

        conn.execute("""
            INSERT INTO cumpleanos (nick, dia, mes, saludo_publico, fecha_actualizacion)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(nick) DO UPDATE SET
                dia = excluded.dia,
                mes = excluded.mes,
                saludo_publico = excluded.saludo_publico,
                fecha_actualizacion = excluded.fecha_actualizacion
        """, (jugador["nick"], dia, mes, saludo_int, now))
        conn.commit()

    nombre_mes = MESES_ES.get(mes, str(mes))
    print(f"✅ [Cumpleaños] Guardado: {nick} → {dia} de {nombre_mes} (público: {saludo_publico})")
    return {
        "ok": True,
        "mensaje": f"¡Cumpleaños guardado! {dia} de {nombre_mes}.",
        "nick": jugador["nick"],
        "dia": dia,
        "mes": mes,
        "mes_nombre": nombre_mes,
        "saludo_publico": saludo_publico
    }


def obtener_cumpleanos_hoy():
    """
    Retorna lista de nicks cuyo cumpleaños es hoy (día y mes del sistema).
    Solo los que tienen saludo_publico = 1.
    """
    hoy = datetime.datetime.now()
    with get_db() as conn:
        rows = conn.execute("""
            SELECT nick, dia, mes FROM cumpleanos
            WHERE mes = ? AND dia = ? AND saludo_publico = 1
            ORDER BY nick ASC
        """, (hoy.month, hoy.day)).fetchall()
    resultado = [dict(r) for r in rows]
    for r in resultado:
        r["mes_nombre"] = MESES_ES.get(r["mes"], str(r["mes"]))
    return resultado


def obtener_cumpleanos_mes(mes=None):
    """
    Retorna todos los cumpleaños públicos del mes indicado (default: mes actual).
    Ordenados por día ascendente.
    """
    if mes is None:
        mes = datetime.datetime.now().month
    mes = max(1, min(12, int(mes)))
    with get_db() as conn:
        rows = conn.execute("""
            SELECT nick, dia, mes FROM cumpleanos
            WHERE mes = ? AND saludo_publico = 1
            ORDER BY dia ASC
        """, (mes,)).fetchall()
    resultado = [dict(r) for r in rows]
    for r in resultado:
        r["mes_nombre"] = MESES_ES.get(r["mes"], str(r["mes"]))
    return resultado


def borrar_cumpleanos(nick):
    """
    Elimina el registro de cumpleaños de un miembro (por solicitud propia).
    """
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM cumpleanos WHERE LOWER(nick) = LOWER(?)", (nick,)
        )
        eliminado = cur.rowcount > 0
        conn.commit()

    if eliminado:
        print(f"🗑️ [Cumpleaños] Registro eliminado: {nick}")
        return {"ok": True, "mensaje": f"Cumpleaños de '{nick}' eliminado correctamente."}
    else:
        return {"ok": False, "error": f"No se encontró registro de cumpleaños para '{nick}'."}


def exportar_cumpleanos_json():
    """
    Genera cumpleanos.json con todos los cumpleaños públicos ordenados por mes y día.
    NO incluye emails, teléfonos ni años de nacimiento.
    Se sobrescribe cada vez que se llama (proceso idempotente).
    """
    hoy = datetime.datetime.now()
    with get_db() as conn:
        rows = conn.execute("""
            SELECT nick, dia, mes FROM cumpleanos
            WHERE saludo_publico = 1
            ORDER BY mes ASC, dia ASC
        """).fetchall()

    filas = []
    for r in rows:
        filas.append({
            "nick": r["nick"],
            "dia": r["dia"],
            "mes": r["mes"],
            "mes_nombre": MESES_ES.get(r["mes"], str(r["mes"]))
        })

    payload = {
        "cumpleanos": filas,
        "total": len(filas),
        "generado": hoy.strftime("%Y-%m-%dT%H:%M:%S")
    }

    with open(CUMPLEANOS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"✅ [Cumpleaños] cumpleanos.json exportado con {len(filas)} registros.")
    return {"ok": True, "total": len(filas), "archivo": CUMPLEANOS_JSON_PATH}


def obtener_mi_cumpleanos(nick):
    """
    Retorna el cumpleaños registrado de un miembro (para mostrar en su perfil).
    """
    with get_db() as conn:
        row = conn.execute(
            "SELECT nick, dia, mes, saludo_publico FROM cumpleanos WHERE LOWER(nick) = LOWER(?)",
            (nick,)
        ).fetchone()
    if not row:
        return {"ok": False, "registrado": False, "nick": nick}
    return {
        "ok": True,
        "registrado": True,
        "nick": row["nick"],
        "dia": row["dia"],
        "mes": row["mes"],
        "mes_nombre": MESES_ES.get(row["mes"], str(row["mes"])),
        "saludo_publico": bool(row["saludo_publico"])
    }

# =============================================================================
# MÓDULO DE MERCADO JUGÓN NATIVO (HUB NATIVO — PASO 6)
# Sustituye el formulario externo de Google Forms.
# Soporta auto-expiración a 7 días, marcar como vendido y exportación a mercado.json.
# =============================================================================

MERCADO_JSON_PATH = os.path.join(PROJECT_ROOT, "mercado.json")

MERCADO_CATEGORIAS = {
    "vender": "Vender",
    "intercambiar": "Intercambiar",
    "regalar": "Regalar",
    "buscar": "Buscar",
    "ensenar": "Enseñar",
    "enseñar": "Enseñar",
    "servicios": "Servicios"
}

def formatear_precio_clp(precio):
    """Formatea un número o texto a formato moneda CLP: '$ 15.000'"""
    if precio is None or str(precio).strip() == "":
        return "A convenir"
    limpio = re.sub(r"[^\d]", "", str(precio))
    if not limpio:
        return str(precio).strip()
    try:
        val = int(limpio)
        if val == 0:
            return "Gratis"
        return f"$ {val:,}".replace(",", ".")
    except (ValueError, TypeError):
        return str(precio).strip()

def publicar_en_mercado(nick, categoria, titulo, estado_producto="Nuevo", descripcion="",
                         foto_url="", precio_clp=0, disponibles=1, contacto_instagram="", dias_vigencia=7):
    """
    Crea una nueva publicación en el Mercado Jugón.
    - dias_vigencia: default 7 días.
    Retorna { ok: True, id: int, ... }
    """
    nick = str(nick).strip()
    titulo = str(titulo).strip()
    cat_key = str(categoria).strip().lower().replace("ñ", "n")
    categoria_oficial = MERCADO_CATEGORIAS.get(cat_key, "Vender")

    if not nick or not titulo:
        return {"ok": False, "error": "Nick y título son obligatorios."}

    precio_txt = formatear_precio_clp(precio_clp)
    try:
        precio_num = int(re.sub(r"[^\d]", "", str(precio_clp))) if re.sub(r"[^\d]", "", str(precio_clp)) else 0
    except (ValueError, TypeError):
        precio_num = 0

    try:
        disp_num = max(0, int(disponibles))
    except (ValueError, TypeError):
        disp_num = 1

    ahora = datetime.datetime.now()
    expiracion = ahora + datetime.timedelta(days=dias_vigencia)
    now_str = ahora.strftime("%Y-%m-%dT%H:%M:%S")
    exp_str = expiracion.strftime("%Y-%m-%dT%H:%M:%S")

    with get_db() as conn:
        # Asegurar nick en tabla jugadores
        conn.execute("INSERT OR IGNORE INTO jugadores (nick, puntos, estado) VALUES (?, 0, 'Activo')", (nick,))

        cur = conn.cursor()
        cur.execute("""
            INSERT INTO mercado_publicaciones
            (nick, categoria, titulo, estado_producto, descripcion, foto_url, precio_clp, precio_formateado, disponibles, contacto_instagram, vendido, fecha_publicacion, fecha_expiracion)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
        """, (nick, categoria_oficial, titulo, estado_producto, descripcion, foto_url, precio_num, precio_txt, disp_num, contacto_instagram, now_str, exp_str))
        pub_id = cur.lastrowid
        conn.commit()

    print(f"🛍️ [Mercado] Nueva publicación #{pub_id}: '{titulo}' por {nick} ({categoria_oficial})")
    exportar_mercado_json()

    return {
        "ok": True,
        "id": pub_id,
        "mensaje": f"Publicación #{pub_id} registrada con éxito. Vigencia: 7 días.",
        "titulo": titulo,
        "categoria": categoria_oficial,
        "precio": precio_txt,
        "expira": exp_str
    }

def marcar_producto_vendido(publicacion_id, nick):
    """
    Marca una publicación como vendida (solo el creador o admin).
    """
    with get_db() as conn:
        cur = conn.cursor()
        pub = cur.execute("SELECT * FROM mercado_publicaciones WHERE id = ?", (publicacion_id,)).fetchone()
        if not pub:
            return {"ok": False, "error": f"Publicación #{publicacion_id} no encontrada."}

        if pub["nick"].lower() != nick.lower() and nick.lower() not in ["black", "admin"]:
            return {"ok": False, "error": "Solo el creador de la publicación puede marcarla como vendida."}

        cur.execute("UPDATE mercado_publicaciones SET vendido = 1 WHERE id = ?", (publicacion_id,))
        conn.commit()

    print(f"✅ [Mercado] Publicación #{publicacion_id} marcada como VENDIDA por {nick}.")
    exportar_mercado_json()
    return {"ok": True, "id": publicacion_id, "mensaje": "Producto marcado como vendido."}

def eliminar_publicacion_mercado(publicacion_id, nick):
    """
    Elimina permanentemente una publicación del mercado.
    """
    with get_db() as conn:
        cur = conn.cursor()
        pub = cur.execute("SELECT * FROM mercado_publicaciones WHERE id = ?", (publicacion_id,)).fetchone()
        if not pub:
            return {"ok": False, "error": f"Publicación #{publicacion_id} no encontrada."}

        if pub["nick"].lower() != nick.lower() and nick.lower() not in ["black", "admin"]:
            return {"ok": False, "error": "Solo el creador o un administrador pueden eliminar esta publicación."}

        cur.execute("DELETE FROM mercado_publicaciones WHERE id = ?", (publicacion_id,))
        conn.commit()

    print(f"🗑️ [Mercado] Publicación #{publicacion_id} eliminada por {nick}.")
    exportar_mercado_json()
    return {"ok": True, "id": publicacion_id, "mensaje": "Publicación eliminada correctamente."}

def obtener_mis_publicaciones_mercado(nick):
    """
    Retorna todas las publicaciones activas y recientes del usuario autenticado.
    """
    with get_db() as conn:
        rows = conn.execute("""
            SELECT id, nick, categoria, titulo, estado_producto, descripcion, foto_url,
                   precio_formateado as precio, disponibles, contacto_instagram,
                   vendido, fecha_publicacion, fecha_expiracion
            FROM mercado_publicaciones
            WHERE LOWER(nick) = LOWER(?)
            ORDER BY id DESC
        """, (nick,)).fetchall()
    return [dict(r) for r in rows]

def exportar_mercado_json():
    """
    Compila mercado.json con las publicaciones activas (< 7 días y no vendidas),
    organizadas por categoría en el formato oficial esperado por el frontend.
    Purga o excluye automáticamente registros vencidos.
    """
    hoy_str = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    categorias_dict = {
        "vender": [],
        "intercambiar": [],
        "regalar": [],
        "buscar": [],
        "ensenar": [],
        "servicios": []
    }

    with get_db() as conn:
        rows = conn.execute("""
            SELECT id, nick, categoria, titulo, estado_producto, descripcion, foto_url,
                   precio_formateado, disponibles, contacto_instagram,
                   fecha_publicacion, fecha_expiracion
            FROM mercado_publicaciones
            WHERE vendido = 0 AND fecha_expiracion >= ?
            ORDER BY id DESC
        """, (hoy_str,)).fetchall()

    for r in rows:
        cat_raw = r["categoria"].lower().replace("ñ", "n")
        key = cat_raw if cat_raw in categorias_dict else "vender"
        item = {
            "id": r["id"],
            "timestamp": r["fecha_publicacion"],
            "nick": r["nick"],
            "categoria": r["categoria"],
            "titulo": r["titulo"],
            "estado": r["estado_producto"],
            "descripcion": r["descripcion"] or "",
            "foto": r["foto_url"] or "",
            "precio": r["precio_formateado"] or "A convenir",
            "contacto": r["contacto_instagram"] or r["nick"],
            "exp": r["fecha_expiracion"],
            "disponibles": r["disponibles"]
        }
        categorias_dict[key].append(item)

    total_activas = sum(len(v) for v in categorias_dict.values())
    payload = {
        "last_update": datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S"),
        "total_activas": total_activas,
        "mercado": categorias_dict
    }

    with open(MERCADO_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"✅ [Mercado] mercado.json exportado con {total_activas} publicaciones activas.")
    return payload

# =============================================================================
# MÓDULO DE RADAR JUGÓN NATIVO (HUB NATIVO — PASO 9)
# =============================================================================

RADAR_JSON_PATH = os.path.join(PROJECT_ROOT, "radar.json")

def guardar_radar(nick: str, zona: str = "Sector Santiago", estilos: str = "",
                  favoritos: str = "", coleccion: str = "", dias_disponibles: list | None = None,
                  horario_preferido: str = "Tarde / Noche (17:00 - 21:00)",
                  busca_jugadores_para: str = "") -> dict:
    """Guarda o actualiza la ficha del Radar Jugón de un miembro autenticado."""
    if not dias_disponibles:
        dias_disponibles = []
    
    dias_json = json.dumps(dias_disponibles, ensure_ascii=False) if isinstance(dias_disponibles, list) else str(dias_disponibles)
    
    with get_db() as conn:
        conn.execute("""
            INSERT INTO radar_jugadores 
                (nick, zona, estilos, favoritos, coleccion, dias_disponibles, horario_preferido, busca_jugadores_para, fecha_actualizacion)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(nick) DO UPDATE SET
                zona = excluded.zona,
                estilos = excluded.estilos,
                favoritos = excluded.favoritos,
                coleccion = excluded.coleccion,
                dias_disponibles = excluded.dias_disponibles,
                horario_preferido = excluded.horario_preferido,
                busca_jugadores_para = excluded.busca_jugadores_para,
                fecha_actualizacion = datetime('now')
        """, (nick, zona, estilos, favoritos, coleccion, dias_json, horario_preferido, busca_jugadores_para))
        conn.commit()

    print(f"📡 [Radar] Ficha actualizada para: {nick} ({zona})")
    exportar_radar_json()
    return {"ok": True, "nick": nick, "mensaje": "Ficha de Radar guardada exitosamente."}

def obtener_radar_miembro(nick: str) -> dict:
    """Consulta la ficha de radar de un miembro específico."""
    with get_db() as conn:
        row = conn.execute("SELECT * FROM radar_jugadores WHERE LOWER(nick) = LOWER(?)", (nick,)).fetchone()
        if not row:
            return {"ok": True, "radar": {"registrado": False}}
        
        dias = []
        try:
            dias = json.loads(row["dias_disponibles"]) if row["dias_disponibles"] else []
        except Exception:
            dias = []

        return {
            "ok": True,
            "radar": {
                "registrado": True,
                "nick": row["nick"],
                "zona": row["zona"],
                "estilos": row["estilos"],
                "favoritos": row["favoritos"],
                "coleccion": row["coleccion"],
                "dias_disponibles": dias,
                "horario_preferido": row["horario_preferido"],
                "busca_jugadores_para": row["busca_jugadores_para"],
                "fecha_actualizacion": row["fecha_actualizacion"]
            }
        }

def eliminar_radar_miembro(nick: str) -> dict:
    """Elimina la ficha de radar de un miembro."""
    with get_db() as conn:
        conn.execute("DELETE FROM radar_jugadores WHERE LOWER(nick) = LOWER(?)", (nick,))
        conn.commit()
    print(f"🗑️ [Radar] Ficha eliminada para: {nick}")
    exportar_radar_json()
    return {"ok": True, "mensaje": "Ficha de Radar eliminada."}

def exportar_radar_json() -> dict:
    """Exporta el catálogo de fichas de radar a radar.json para consumo web estático."""
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM radar_jugadores ORDER BY nick COLLATE NOCASE ASC").fetchall()
        fichas = []
        for r in rows:
            dias_raw = None
            try:
                dias_raw = json.loads(r["dias_disponibles"]) if r["dias_disponibles"] else []
            except Exception:
                dias_raw = []

            disp_map = {}
            dias_activos = []
            if isinstance(dias_raw, dict):
                disp_map = dias_raw
                for k, v in dias_raw.items():
                    horario_val = v.get("horario", "") if isinstance(v, dict) else str(v)
                    if horario_val and not any(neg in horario_val.lower() for neg in ["no tengo disponible", "no disponible"]):
                        dias_activos.append(k)
            elif isinstance(dias_raw, list):
                dias_activos = dias_raw
                for d in dias_raw:
                    disp_map[d] = {"horario": r["horario_preferido"], "excepcion": ""}

            fichas.append({
                "nick": r["nick"],
                "zona": r["zona"],
                "estilos": r["estilos"],
                "favoritos": r["favoritos"],
                "coleccion": r["coleccion"],
                "dias_disponibles": dias_activos,
                "disponibilidad": disp_map,
                "horario_preferido": r["horario_preferido"],
                "busca_jugadores_para": r["busca_jugadores_para"],
                "fecha_actualizacion": r["fecha_actualizacion"]
            })

    payload = {
        "_meta": {
            "version": "2.0",
            "descripcion": "Radar Jugón Amigos Jugones (exportado soberano)",
            "generado_el": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "total": len(fichas)
        },
        "jugadores": fichas
    }

    try:
        with open(RADAR_JSON_PATH, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        print(f"✅ [Radar] radar.json exportado con {len(fichas)} fichas de jugadores.")
    except Exception as e:
        print(f"⚠️ [Radar] Error escribiendo radar.json: {e}")

    return payload

# =============================================================================
# MÓDULO DE MISIONES Y DESAFÍOS DIARIOS (SISTEMA DUAL WEB — FASE 5)
# =============================================================================

MISIONES_UPLOADS_DIR = os.path.join(PROJECT_ROOT, "uploads", "temp_misiones")
os.makedirs(MISIONES_UPLOADS_DIR, exist_ok=True)

def registrar_entrega_mision(nick: str, fecha_mision: str, tipo_mision: str = "grupal",
                             desafios_completados: list | None = None, pruebas_urls: list | None = None) -> dict:
    """Registra la entrega de desafíos de una misión diaria para un jugador.
    Control anti-doble cobro: UNIQUE(nick, fecha_mision, tipo_mision)."""
    if not desafios_completados:
        desafios_completados = []
    if not pruebas_urls:
        pruebas_urls = []

    desafios_json = json.dumps(desafios_completados, ensure_ascii=False)
    pruebas_json = json.dumps(pruebas_urls, ensure_ascii=False)

    try:
        with get_db() as conn:
            conn.execute("""
                INSERT INTO misiones_entregas 
                    (nick, fecha_mision, tipo_mision, desafios_completados, pruebas_urls, estado, fecha_envio)
                VALUES (?, ?, ?, ?, ?, 'pendiente', datetime('now'))
            """, (nick, fecha_mision, tipo_mision, desafios_json, pruebas_json))
            conn.commit()

        print(f"📥 [Misiones] Nueva entrega de {nick} para {fecha_mision} ({tipo_mision}): {len(desafios_completados)} retos.")
        return {"ok": True, "mensaje": "Misión enviada exitosamente para revisión del Administrador."}
    except Exception as e_int:
        if (isinstance(e_int, sqlite3.IntegrityError) or
                "UNIQUE" in str(e_int).upper() or
                "unique constraint" in str(e_int).lower()):
            return {"ok": False, "error": "ya_enviado", "mensaje": f"Ya registraste tu entrega de {tipo_mision} para la fecha {fecha_mision}."}
        return {"ok": False, "error": str(e_int), "mensaje": "Error registrando la entrega de la misión."}

def obtener_entrega_mision(nick: str, fecha_mision: str, tipo_mision: str = "grupal") -> dict:
    """Consulta el estado de la entrega de misión de un jugador en una fecha."""
    with get_db() as conn:
        row = conn.execute("""
            SELECT * FROM misiones_entregas 
            WHERE LOWER(nick) = LOWER(?) AND fecha_mision = ? AND tipo_mision = ?
        """, (nick, fecha_mision, tipo_mision)).fetchone()
        
        if not row:
            return {"ok": True, "entrega": None}
        
        desafios = []
        pruebas = []
        try:
            desafios = json.loads(row["desafios_completados"]) if row["desafios_completados"] else []
            pruebas = json.loads(row["pruebas_urls"]) if row["pruebas_urls"] else []
        except Exception:
            pass

        return {
            "ok": True,
            "entrega": {
                "id": row["id"],
                "nick": row["nick"],
                "fecha_mision": row["fecha_mision"],
                "tipo_mision": row["tipo_mision"],
                "desafios_completados": desafios,
                "pruebas_urls": pruebas,
                "estado": row["estado"],
                "puntos_otorgados": row["puntos_otorgados"],
                "comentario_admin": row["comentario_admin"],
                "admin_revisor": row["admin_revisor"],
                "fecha_envio": row["fecha_envio"],
                "fecha_revision": row["fecha_revision"]
            }
        }

def obtener_entregas_misiones_dia(nick: str, fecha_mision: str) -> dict:
    """Retorna todas las entregas de misiones de un jugador en una fecha dada indexadas por tipo_mision."""
    with get_db() as conn:
        rows = conn.execute("""
            SELECT * FROM misiones_entregas 
            WHERE LOWER(nick) = LOWER(?) AND fecha_mision = ?
        """, (nick, fecha_mision)).fetchall()
        
        entregas = {}
        for r in rows:
            entregas[r["tipo_mision"]] = {
                "id": r["id"],
                "nick": r["nick"],
                "fecha_mision": r["fecha_mision"],
                "tipo_mision": r["tipo_mision"],
                "estado": r["estado"],
                "puntos_otorgados": r["puntos_otorgados"],
                "comentario_admin": r["comentario_admin"],
                "admin_revisor": r["admin_revisor"],
                "fecha_envio": r["fecha_envio"],
                "fecha_revision": r["fecha_revision"]
            }
        return {"ok": True, "entregas": entregas}

def listar_misiones_pendientes(fecha_mision: str | None = None) -> list:
    """Lista las entregas de misiones en estado 'pendiente' para la bandeja de moderación del admin."""
    with get_db() as conn:
        query = "SELECT * FROM misiones_entregas WHERE estado = 'pendiente'"
        params = []
        if fecha_mision:
            query += " AND fecha_mision = ?"
            params.append(fecha_mision)
        query += " ORDER BY fecha_envio ASC"

        rows = conn.execute(query, params).fetchall()
        entregas = []
        for r in rows:
            desafios = []
            pruebas = []
            try:
                desafios = json.loads(r["desafios_completados"]) if r["desafios_completados"] else []
                pruebas = json.loads(r["pruebas_urls"]) if r["pruebas_urls"] else []
            except Exception:
                pass

            entregas.append({
                "id": r["id"],
                "nick": r["nick"],
                "fecha_mision": r["fecha_mision"],
                "tipo_mision": r["tipo_mision"],
                "desafios_completados": desafios,
                "pruebas_urls": pruebas,
                "estado": r["estado"],
                "fecha_envio": r["fecha_envio"]
            })
        return entregas

def moderar_mision(mision_id: int, accion: str, admin_nick: str = "Admin",
                   comentario: str = "", puntos_custom: int = 7) -> dict:
    """Modera una entrega de misión (aprobar o rechazar).
    REGLA DE ORO DE ALMACENAMIENTO EFÍMERO:
    En cuanto se modera (aprobada o rechazada), se eliminan físicamente los archivos
    de imagen del disco con os.remove() y se limpia la columna pruebas_urls."""
    accion = accion.lower().strip()
    if accion not in ("aprobar", "rechazar"):
        return {"ok": False, "error": "Acción inválida. Use 'aprobar' o 'rechazar'."}

    with get_db() as conn:
        row = conn.execute("SELECT * FROM misiones_entregas WHERE id = ?", (mision_id,)).fetchone()
        if not row:
            return {"ok": False, "error": "Entrega de misión no encontrada."}
        if str(row["estado"] or "").lower() != "pendiente":
            return {"ok": False, "error": f"La misión #{mision_id} ya fue moderada ({row['estado']})."}

        nick = row["nick"]
        puntos_a_sumar = puntos_custom if accion == "aprobar" else 0
        nuevo_estado = "aprobado" if accion == "aprobar" else "rechazado"

        # 1. Si es aprobación:
        if accion == "aprobar":
            es_ataque = (puntos_custom < 0) or ("contraataque" in comentario.lower()) or ("caparaz" in comentario.lower())
            if es_ataque:
                # Mecánica Caparazón Azul / Contraataque:
                # No suma al atacante, sino que descuenta en cascada a todos los que estén estrictamente por encima en el podio.
                pts_descuento = abs(puntos_custom) if puntos_custom < 0 else 10
                ejecutar_contraataque(
                    nick_atacante=nick,
                    puntos_restar=pts_descuento,
                    descripcion=f"Impacto Caparazón Azul ({row['fecha_mision']})",
                    autor=admin_nick
                )
                puntos_a_sumar = 0
            else:
                conn.execute("UPDATE jugadores SET puntos = puntos + ?, total_ganados = COALESCE(total_ganados, 0) + ? WHERE LOWER(nick) = LOWER(?)", (puntos_a_sumar, puntos_a_sumar, nick))
                # Registrar en historial de transacciones si la tabla existe
                try:
                    row_j = conn.execute("SELECT puntos FROM jugadores WHERE LOWER(nick) = LOWER(?)", (nick,)).fetchone()
                    saldo_act = row_j["puntos"] if row_j else 0
                    conn.execute("""
                        INSERT INTO historial_transacciones (nick, tipo_evento, descripcion, variacion_pts, saldo_resultante, timestamp)
                        VALUES (?, 'MISION_DIARIA', ?, ?, ?, datetime('now'))
                    """, (nick, f"Misión Diaria {row['fecha_mision']} ({row['tipo_mision']})", puntos_a_sumar, saldo_act))
                except Exception:
                    pass

        # 2. Actualizar estado de la misión
        conn.execute("""
            UPDATE misiones_entregas SET
                estado = ?,
                puntos_otorgados = ?,
                comentario_admin = ?,
                admin_revisor = ?,
                pruebas_urls = '[]',
                fecha_revision = datetime('now')
            WHERE id = ?
        """, (nuevo_estado, puntos_a_sumar, comentario, admin_nick, mision_id))
        conn.commit()

    # 3. Purga física inmediata de las imágenes del disco (solo dentro de uploads/temp_misiones)
    purgadas = 0
    try:
        pruebas = json.loads(row["pruebas_urls"]) if row["pruebas_urls"] else []
        safe_base = os.path.realpath(os.path.join(PROJECT_ROOT, "uploads", "temp_misiones"))
        for p in pruebas:
            if not isinstance(p, str):
                continue
            p_rel = p.lstrip("/\\")
            full_path = os.path.realpath(os.path.join(PROJECT_ROOT, p_rel))
            if full_path.startswith(safe_base + os.sep) and os.path.exists(full_path) and os.path.isfile(full_path):
                os.remove(full_path)
                purgadas += 1
    except Exception as e:
        print(f"⚠️ [Misiones] Error durante purga de imágenes: {e}")

    print(f"🛡️ [Misiones] Misión #{mision_id} de {nick}: {nuevo_estado.upper()} por {admin_nick}. ({purgadas} imágenes purgadas)")
    
    # Exportar ranking actualizado si se sumaron puntos
    if accion == "aprobar":
        try:
            exportar_ranking_json()
        except Exception:
            pass
        try:
            verificar_y_otorgar_medallas_automaticas(nick)
        except Exception:
            pass

    return {
        "ok": True,
        "mision_id": mision_id,
        "nick": nick,
        "estado": nuevo_estado,
        "puntos_otorgados": puntos_a_sumar,
        "imagenes_purgadas": purgadas,
        "mensaje": f"Misión {nuevo_estado} exitosamente. {purgadas} pruebas purgadas del servidor."
    }


# =============================================================================
# MÓDULO DE ANALYTICS PRIVADO (Google Analytics propio)

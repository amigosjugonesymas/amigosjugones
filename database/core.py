#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
GESTOR DE BASE DE DATOS SQLITE — AMIGOS JUGONES
=============================================================================
Desacopla el sistema de Google Apps Script y prepara la migración 1:1 a Turso.
- Retención de historial de transacciones: 21 días (3 semanas).
- Exportación directa a ranking.json para carga instantánea en frontend.
- Carga inicial directa desde Google Sheets (Spreadsheet ID: 1CwtfUkKm42XQBj0VZ0O3nTWJZCEXzy5M3-kSjoL-4mM).
=============================================================================
"""

import os
import sys
import json
import sqlite3
import datetime
import urllib.request
import re
import secrets
from typing import Optional

# Asegurar compatibilidad UTF-8 en consola de Windows
if sys.platform == "win32":
    import io
    try:
        if isinstance(sys.stdout, io.TextIOWrapper):
            sys.stdout.reconfigure(encoding="utf-8")
        if isinstance(sys.stderr, io.TextIOWrapper):
            sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

DB_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(DB_DIR, "amigos_jugones.db")
SCHEMA_PATH = os.path.join(DB_DIR, "schema.sql")
PROJECT_ROOT = os.path.dirname(DB_DIR)
RANKING_JSON_PATH = os.path.join(PROJECT_ROOT, "ranking.json")
JUNTAS_JSON_PATH = os.path.join(PROJECT_ROOT, "juntas.json")
SHEET_ID = "1CwtfUkKm42XQBj0VZ0O3nTWJZCEXzy5M3-kSjoL-4mM"

# ─── CARGA AUTÓNOMA DE VARIABLES DE ENTORNO (.ENV) ───────────────────────────
def _cargar_env():
    env_file = os.path.join(PROJECT_ROOT, ".env")
    if os.path.exists(env_file):
        try:
            with open(env_file, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip("'\"")
                        if k not in os.environ:
                            os.environ[k] = v
        except Exception:
            pass

_cargar_env()

# Configuración Turso Cloud
TURSO_RAW_URL = os.environ.get("TURSO_DATABASE_URL", "").strip()
TURSO_TOKEN = os.environ.get("TURSO_AUTH_TOKEN", "").strip()
TURSO_URL = ("https://" + TURSO_RAW_URL[9:]) if TURSO_RAW_URL.startswith("libsql://") else TURSO_RAW_URL

# ─── ADAPTADOR DB-API 2.0 PARA TURSO CLOUD / LIBSQL ─────────────────────────
class TursoRow:
    """Fila compatible al 100% con sqlite3.Row: soporta row[0], row['col'] y dict(row)"""
    def __init__(self, cols, vals):
        self._cols = list(cols)
        self._vals = list(vals)
        self._map = dict(zip(self._cols, self._vals))

    def __getitem__(self, k):
        if isinstance(k, int):
            return self._vals[k]
        return self._map[k]

    def __iter__(self):
        return iter(self._cols)

    def keys(self):
        return self._cols

    def values(self):
        return self._vals

    def items(self):
        return self._map.items()

    def get(self, k, default=None):
        return self._map.get(k, default)

    def __repr__(self):
        return f"TursoRow({self._map})"


class TursoCursor:
    """Cursor compatible con la API de sqlite3 sobre libSQL"""
    def __init__(self, client):
        self.client = client
        self._rows = []
        self._index = 0
        self.description = None
        self.rowcount = -1
        self.lastrowid = None

    def execute(self, sql, params=None):
        if params is not None:
            # Convertir tupla o lista a formato compatible con libSQL
            p_list = list(params) if isinstance(params, (list, tuple)) else [params]
            res = self.client.execute(sql, p_list)
        else:
            res = self.client.execute(sql)

        self.description = [(col, None, None, None, None, None, None) for col in res.columns]
        self._rows = [TursoRow(res.columns, tuple(r)) for r in res.rows]
        self._index = 0
        self.rowcount = getattr(res, "rows_affected", len(self._rows))
        self.lastrowid = getattr(res, "last_insert_rowid", None)
        return self

    def executemany(self, sql, seq_of_params):
        for params in seq_of_params:
            self.execute(sql, params)
        return self

    def executescript(self, script):
        clean_sql = re.sub(r'--[^\n]*', '', script)
        clean_sql = re.sub(r'/\*.*?\*/', '', clean_sql, flags=re.DOTALL)
        stmts = [s.strip() for s in clean_sql.split(';') if s.strip()]
        if stmts:
            self.client.batch(stmts)
        return self

    def fetchone(self):
        if self._index < len(self._rows):
            r = self._rows[self._index]
            self._index += 1
            return r
        return None

    def fetchall(self):
        r = self._rows[self._index:]
        self._index = len(self._rows)
        return r

    def close(self):
        pass


class TursoConnection:
    """Conexión híbrida para Turso Cloud con soporte para 'with conn:'"""
    def __init__(self, client):
        self.client = client

    def cursor(self):
        return TursoCursor(self.client)

    def execute(self, sql, params=None):
        cur = self.cursor()
        return cur.execute(sql, params)

    def executemany(self, sql, seq_of_params):
        cur = self.cursor()
        return cur.executemany(sql, seq_of_params)

    def executescript(self, script):
        cur = self.cursor()
        return cur.executescript(script)

    def commit(self):
        pass  # libSQL HTTP pipeline confirma transacciones automáticamente

    def rollback(self):
        pass

    def close(self):
        if self.client:
            try:
                self.client.close()
            except Exception:
                pass

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()


def get_db():
    """
    Retorna conexión de base de datos híbrida:
    - Si TURSO_DATABASE_URL y TURSO_AUTH_TOKEN están presentes en el entorno:
      conecta directamente a Turso Cloud mediante libSQL sync.
    - De lo contrario: opera en SQLite local (amigos_jugones.db) con WAL.
    """
    if TURSO_URL and TURSO_TOKEN:
        try:
            import importlib
            libsql_client = importlib.import_module("libsql_client")
            cli = libsql_client.create_client_sync(TURSO_URL, auth_token=TURSO_TOKEN)
            return TursoConnection(cli)
        except Exception as e:
            print(f"⚠️ [Turso] Error conectando a Turso Cloud ({e}). Fallback a SQLite local.")

    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    # SEC-03 y ARC-03: Integridad foránea y modo WAL para concurrencia
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA busy_timeout = 5000;")
    except Exception:
        pass
    return conn

def init_db():
    """Inicializa la base de datos a partir del esquema SQL"""
    print(f"📦 Inicializando base de datos en: {DB_PATH}")
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        schema = f.read()
    with get_db() as conn:
        conn.executescript(schema)
    print("✅ Esquema SQLite inicializado con éxito.")


CUMPLEANOS_JSON_PATH = os.path.join(PROJECT_ROOT, "cumpleanos.json")
MERCADO_JSON_PATH = os.path.join(PROJECT_ROOT, "mercado.json")
RADAR_JSON_PATH = os.path.join(PROJECT_ROOT, "radar.json")
def _ahora_chile() -> datetime.datetime:
    """Retorna fecha/hora actual en America/Santiago (fallback UTC-3)."""
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("America/Santiago"))
    except Exception:
        return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3)))


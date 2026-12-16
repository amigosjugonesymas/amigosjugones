"""Busqueda de portadas para MosaicoBG (multi-fuente, sin claves obligatorias).

Motivacion (16/12/2026): la implementacion anterior en routes/get_routes.py devolvia
0 resultados para juegos reales como "azul jardin de la reina" porque:
  1. BGG se consultaba sin token -> 401 -> providers.bgg = "error:HTTPError".
  2. Wikipedia solo se consultaba en ingles y con descartes duros
     (_title_overlap >= 0.5 y "game" en la descripcion), que eliminaban paginas validas.
  3. El regex de Bing no soportaba URLs con "&" y no encontraba ningun murl.

Este modulo cambia el enfoque: en vez de filtrar y quedarse sin nada, genera VARIANTES
del termino, consulta varias fuentes tolerantes a IPs de datacenter (Wikipedia ES/EN,
Wikidata, Wikimedia Commons, Bing) y DEVUELVE TODO ORDENADO POR PUNTUACION. El usuario
elige; por eso el modal nunca deberia decir "no se encontro nada" si existe un candidato.

Sin dependencias externas: solo urllib de la stdlib.
"""

import json
import re
import unicodedata
from html import unescape as _html_unescape
import urllib.error
import urllib.parse
import urllib.request

VERSION = "portadas-2026.12.16-1"

# Palabras de categoria: la categoria ya viaja en `source`, contaminan el full-text.
_STOPWORDS = {
    'bgg': ('juegos de mesa', 'juego de mesa', 'board games', 'board game',
            'de mesa', 'juegos', 'juego', 'mesa'),
    'omdb': ('peliculas', 'pelicula', 'película', 'movie', 'movies', 'film', 'poster'),
    'tmdb': ('series de tv', 'serie de tv', 'series', 'serie', 'tv series', 'show'),
    'videojuegos': ('videojuegos', 'videojuego', 'video games', 'video game', 'game'),
}

# Sufijos que anclan la busqueda al tipo de producto esperado.
_SUFFIXES = {
    'bgg': (('board game', 'en'), ('juego de mesa', 'es'), ('spiel', 'de')),
    'omdb': (('movie poster', 'en'), ('film', 'en'), ('pelicula', 'es')),
    'tmdb': (('tv series', 'en'), ('serie', 'es')),
    'videojuegos': (('video game', 'en'), ('cover art', 'en')),
}

_UA_HTML = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
_UA_API = 'AmigosJugonesBot/1.0 (https://amigosjugones.cl; contacto@amigosjugones.cl)'

# Prioridad de fuente a igual puntaje: portada oficial > Wikipedia > Commons > Bing.
_SOURCE_RANK = {'bgg': 0, 'wikipedia': 1, 'wikidata': 2, 'commons': 3, 'bing': 4}


# ─── utilidades ───────────────────────────────────────────────────────────────
def _deaccent(text):
    norm = unicodedata.normalize('NFKD', str(text or ''))
    return norm.encode('ascii', 'ignore').decode('ascii')


def _tokens(text):
    return set(re.findall(r'[a-z0-9]+', _deaccent(text).lower()))


# Tokens que no aportan identidad a un titulo.
_STOP_TOKENS = {'el', 'la', 'los', 'las', 'de', 'del', 'du', 'des', 'der', 'die', 'das',
                'the', 'a', 'an', 'of', 'and', 'y', 'e', 'un', 'una', 'en', 'al', 'le', 'la'}


def _title_overlap(needle, candidate):
    """Cobertura (0..1) de los tokens distintivos de `needle` presentes en `candidate`."""
    a = _tokens(needle) - _STOP_TOKENS
    b = _tokens(candidate) - _STOP_TOKENS
    if not a:
        a = _tokens(needle)
        b = _tokens(candidate)
    if not a:
        return 0.0
    return len(a & b) / len(a)


def _clean_query(raw_query, src):
    q = str(raw_query or '').strip()
    if not q:
        return ''
    low = _deaccent(q).lower()
    for term in _STOPWORDS.get(src, ()):
        low = low.replace(_deaccent(term).lower(), ' ')
    cleaned = ' '.join(low.split()).strip(' -:|,.()')
    return cleaned if len(cleaned) >= 2 else q


def _norm_key(url):
    """Clave de deduplicacion/exclusion: host+path sin query ni fragmento."""
    try:
        p = urllib.parse.urlsplit(str(url or ''))
        host = (p.netloc or '').lower()
        if host.startswith('www.'):
            host = host[4:]
        return host + (p.path or '')
    except Exception:
        return str(url or '')


def _http_get(url, headers=None, timeout=5):
    req = urllib.request.Request(url, headers=headers or {'User-Agent': _UA_API})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def _http_json(url, headers=None, timeout=5):
    return json.loads(_http_get(url, headers, timeout).decode('utf-8', errors='ignore'))


def _unescape_html(text):
    """Devuelve entidades HTML a su forma literal (incluye comillas y ampersands)."""
    return _html_unescape(str(text or ''))


# ─── variantes de busqueda ────────────────────────────────────────────────────
def build_variants(q_core, source):
    """Lista ordenada de terminos a probar. Cubre titulos en otros idiomas."""
    # Bases: titulo completo + nucleos cortos. El subtitulo casi nunca aparece en el
    # titulo real de la wiki ("azul jardin de la reina" -> la pagina es "Azul (juego)").
    parts = str(q_core or '').split()
    bases = [q_core] if q_core else []
    for n in (2, 1):
        if len(parts) > n:
            corto = ' '.join(parts[:n])
            if corto and corto not in bases:
                bases.append(corto)
    suffixes = list(_SUFFIXES.get(source, ()))
    variants = []
    for base in bases:
        if base not in variants:
            variants.append(base)
    # Intercalado: q_core+cat, nucleo+cat, nucleo2+cat ... para no agotar el tope.
    for suffix, _lang in suffixes:
        for base in bases:
            term = f"{base} {suffix}"
            if term not in variants:
                variants.append(term)
    out = []
    for v in variants:
        v = ' '.join(str(v or '').split()).strip()
        if v and v not in out:
            out.append(v)
    return out[:12]


# ─── fuente 1: BGG (solo si hay token) ────────────────────────────────────────
def _bgg_terms(token):
    import xml.etree.ElementTree as ET
    headers = {'User-Agent': _UA_API, 'Accept': 'application/xml'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    return headers


def bgg_buscar(term, token):
    """BGG XMLAPI2. Sin token BGG responde 401, por eso se omite si no hay credencial."""
    import xml.etree.ElementTree as ET
    if not token:
        return []
    headers = _bgg_terms(token)
    out = []
    try:
        import time as _t
        url = ('https://boardgamegeek.com/xmlapi2/search?query='
               f"{urllib.parse.quote(term)}&type=boardgame")
        xml_data = b''
        for attempt in range(3):
            try:
                xml_data = _http_get(url, headers, timeout=6)
                break
            except urllib.error.HTTPError as e_h:
                if e_h.code == 429 and attempt < 2:
                    _t.sleep(1.2 * (attempt + 1))
                    continue
                raise
        if not xml_data:
            return []
        items = ET.fromstring(xml_data).findall('item')[:5]
        ids = [it.get('id') or '' for it in items if it.get('id')]
        if not ids:
            return []
        thing = _http_get('https://boardgamegeek.com/xmlapi2/thing?id=' + ','.join(ids),
                          headers, timeout=6)
        for t_item in ET.fromstring(thing).findall('item'):
            name = ''
            for ne in t_item.findall('name'):
                if ne.get('type') == 'primary':
                    name = ne.get('value', '')
                    break
            if not name:
                fe = t_item.find('name')
                name = fe.get('value', '') if fe is not None else ''
            ie = t_item.find('image')
            te = t_item.find('thumbnail')
            img = ie.text.strip() if ie is not None and ie.text else ''
            thumb = te.text.strip() if te is not None and te.text else img
            if img:
                out.append({'title': name or term, 'url': img,
                            'thumbnail': thumb or img, 'source': 'bgg'})
    except Exception:
        return []
    return out


# ─── fuente 2: Wikipedia (cualquier idioma) ───────────────────────────────────
def _wiki_thumb_from_title(title, lang):
    """REST summary: devuelve la imagen original/miniatura de una pagina."""
    try:
        u = ('https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/'
             + urllib.parse.quote(str(title or '').replace(' ', '_')))
        j = _http_json(u, {'User-Agent': _UA_API}, timeout=5)
        src = ((j.get('originalimage') or j.get('thumbnail') or {}).get('source') or '')
        desc = (j.get('description') or '')
        return src, desc
    except Exception:
        return '', ''


def wikipedia_buscar(term, lang, limite=6):
    """generator=search respeta el ranking real (index) y trae pageimages + pageterms."""
    out = []
    try:
        u = ('https://' + lang + '.wikipedia.org/w/api.php?action=query&generator=search'
             f'&gsrsearch={urllib.parse.quote(term)}&gsrnamespace=0&gsrlimit={limite}'
             '&prop=pageimages|pageterms&wbptterms=description&pithumbsize=800&format=json')
        j = _http_json(u, {'User-Agent': _UA_API}, timeout=5)
        pages = ((j.get('query') or {}).get('pages') or {})
        for pdata in sorted(pages.values(), key=lambda p: p.get('index', 999)):
            title = (pdata.get('title') or '').strip()
            if not title:
                continue
            desc = ((pdata.get('terms') or {}).get('description') or [''])[0]
            thumb = ((pdata.get('thumbnail') or {}).get('source') or '')
            if not thumb:
                # Sin PageImage en el query, intentar el REST summary.
                thumb, desc2 = _wiki_thumb_from_title(title, lang)
                desc = desc or desc2
            if not thumb:
                continue
            out.append({'title': f"{title} ({lang})", 'base_title': title, 'url': thumb,
                        'thumbnail': thumb, 'source': 'wikipedia',
                        'description': desc, 'lang': lang})
    except Exception:
        return []
    return out


# ─── fuente 3: Wikidata (busqueda por alias en TODOS los idiomas) ─────────────
def wikidata_buscar(term, limite=4):
    """Wikidata encuentra el juego por alias locales y enlaza su Wikipedia con portada."""
    out = []
    try:
        s = ('https://www.wikidata.org/w/api.php?action=wbsearchentities'
             f'&search={urllib.parse.quote(term)}&language=es&uselang=es&format=json'
             f'&limit={limite}')
        hits = (_http_json(s, {'User-Agent': _UA_API}, timeout=5).get('search') or [])
        ids = [h.get('id') for h in hits if h.get('id')]
        if not ids:
            return []
        e = ('https://www.wikidata.org/w/api.php?action=wbgetentities&ids='
             + '|'.join(ids) + '&props=sitelinks|labels&format=json')
        entities = (_http_json(e, {'User-Agent': _UA_API}, timeout=5).get('entities') or {})
        for qid in ids:
            ent = entities.get(qid) or {}
            links = ent.get('sitelinks') or {}
            chosen = None
            for wiki, lang in (('eswiki', 'es'), ('enwiki', 'en'), ('dewiki', 'de')):
                title = (links.get(wiki) or {}).get('title')
                if title:
                    chosen = (title, lang)
                    break
            label = ((ent.get('labels') or {}).get('es') or
                     (ent.get('labels') or {}).get('en') or {}).get('value', '') or qid
            if not chosen:
                continue
            thumb, desc = _wiki_thumb_from_title(chosen[0], chosen[1])
            if not thumb:
                continue
            out.append({'title': f"{label} ({chosen[1]})", 'base_title': label, 'url': thumb,
                        'thumbnail': thumb, 'source': 'wikidata',
                        'description': desc, 'lang': chosen[1]})
    except Exception:
        return []
    return out


# ─── fuente 4: Wikimedia Commons ─────────────────────────────────────────────
def commons_buscar(term, limite=6):
    """Commons guarda las portadas de cajas; busca en cualquier idioma."""
    out = []
    try:
        u = ('https://commons.wikimedia.org/w/api.php?action=query&generator=search'
             f'&gsrsearch={urllib.parse.quote(term)}&gsrnamespace=6&gsrlimit={limite}'
             '&prop=imageinfo&iiprop=url|size&iiurlwidth=800&format=json')
        j = _http_json(u, {'User-Agent': _UA_API}, timeout=5)
        pages = ((j.get('query') or {}).get('pages') or {})
        for pdata in sorted(pages.values(), key=lambda p: p.get('index', 999)):
            ii = ((pdata.get('imageinfo') or [{}])[0])
            full = ii.get('url') or ''
            thumb = ii.get('thumburl') or full
            if not full:
                continue
            title = (pdata.get('title') or '').replace('File:', '').strip()
            out.append({'title': title, 'base_title': title, 'url': full,
                        'thumbnail': thumb or full, 'source': 'commons',
                        'description': ''})
    except Exception:
        return []
    return out


def _titulo_desde_url(url):
    """Titulo legible a partir del nombre de archivo + dominio (Bing no da el tuyo)."""
    try:
        p = urllib.parse.urlsplit(str(url or ''))
        host = (p.netloc or '').lower().replace('www.', '')
        archivo = urllib.parse.unquote((p.path or '').rsplit('/', 1)[-1])
        archivo = re.sub(r'\.(jpe?g|png|webp|gif|bmp|svg)$', '', archivo, flags=re.I)
        archivo = re.sub(r'[_\-.]+', ' ', archivo).strip()
        archivo = re.sub(r'\s+', ' ', archivo)[:60]
        return (archivo + ' · ' + host) if archivo else host
    except Exception:
        return ''


# ─── fuente 5: Bing Images (parser tolerante) ────────────────────────────────
def bing_buscar(term, limite=10):
    """Extrae murl/turl del atributo m= de Bing. Soporta URLs con & (bug anterior)."""
    out = []
    try:
        q = term
        u = ('https://www.bing.com/images/search?q=' + urllib.parse.quote(q)
             + '&form=HDRSC2&first=1&count=20&async=1')
        html = _http_get(u, {'User-Agent': _UA_HTML,
                             'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'}, timeout=7)
        html = _unescape_html(html.decode('utf-8', errors='ignore'))
        bloques = re.findall(r'murl":"(.*?)"', html)
        pares = re.findall(r'murl":"(.*?)".*?turl":"(.*?)"', html)
        if pares:
            for m_url, t_url in pares:
                out.append((_unescape_html(m_url), _unescape_html(t_url)))
        elif bloques:
            for m_url in bloques:
                m_url = _unescape_html(m_url)
                out.append((m_url, m_url))
        results = []
        for m_url, t_url in out:
            t_tit = _titulo_desde_url(m_url)
            if not m_url.lower().startswith('http'):
                continue
            results.append({'title': (t_tit or term)[:120], 'url': m_url,
                            'thumbnail': t_url if t_url.lower().startswith('http') else m_url,
                            'source': 'bing', 'description': ''})
            if len(results) >= limite:
                break
        return results
    except Exception:
        return []


# ─── puntuacion y ensamble ───────────────────────────────────────────────────
_DESC_HINTS = {
    'bgg': ('board game', 'tabletop', 'card game', 'juego de mesa', 'spiel', 'game'),
    'omdb': ('film', 'movie', 'pelicula', 'película'),
    'tmdb': ('series', 'television', 'tv', 'serie'),
    'videojuegos': ('video game', 'game', 'juego electronico'),
}


# Titulos/descripciones que delatan una pagina que NO es un producto de ocio.
_TIPO_NEGATIVO = ('municipality', 'village', 'commune', 'suburb', 'settlement',
                  'province', 'department', 'district', 'railway station',
                  'transit station', 'botanical garden', 'garden', 'park',
                  'river', 'mountain', 'lake', 'pueblo', 'localidad', 'estacion',
                  'departamento', 'provincia', 'barrio', 'aldea', 'municipio',
                  'jardin', 'parque', 'region', 'freguesia', 'census')
_PERSONA_NEGATIVA = ('born', 'died', 'actor', 'actress', 'singer', 'novelist',
                     'poet', 'footballer', 'basketball', 'player', 'engineer',
                     'architect', 'politician', 'lawyer', 'bishop', 'saint',
                     'nacido', 'nacida', 'actriz', 'cantante', 'escritor',
                     'poeta', 'futbolista', 'deportista', 'ingeniero', 'santo')


def _peso_variante(variant):
    """Mas peso a las variantes largas: coinciden con el titulo COMPLETO del juego."""
    n = len(re.findall(r'[a-z0-9]+', _deaccent(variant).lower()))
    return min(1.0 + 0.12 * max(0, n - 1), 1.6)


def _exact_bonus(item, variants):
    """Premio fuerte si el titulo de la pagina ES el termino buscado."""
    base = _deaccent(item.get('base_title') or item.get('title') or '').lower()
    base = re.sub(r'\s*\([^)]*\)\s*$', ' ', base).strip()
    if not base:
        return 0.0
    for v in variants:
        nv = _deaccent(v).lower().strip()
        if base == nv:
            return round(0.6 * _peso_variante(v), 3)
        if base.startswith(nv + ' ') or nv.startswith(base + ' '):
            return round(0.35 * _peso_variante(v), 3)
    return 0.0


def _penalizacion(item, desc, source, consulta=''):
    """Resta puntos a paginas de geografia/personas, salvo que la palabra sea del juego."""
    texto = (str(item.get('base_title') or '') + ' ' + str(desc or ' ')).lower()
    # "azul jardin de la reina" contiene 'jardin': no penalizar palabras del propio titulo.
    tokens_q = _tokens(consulta)
    pen = 0.0
    if any(k in texto and _deaccent(k).lower() not in tokens_q for k in _TIPO_NEGATIVO):
        pen += 0.45
    if any(k in texto for k in _PERSONA_NEGATIVA):
        pen += 0.4
    if source == 'bgg' and 'board game' not in texto and 'juego de mesa' not in texto:
        pen += 0.1
    return pen


def _puntaje(item, variants, source):
    """Score suave: coincidencia de titulo (0-1) + pistas de descripcion + origen."""
    best = 0.0
    for v in variants:
        ov = _title_overlap(v, item.get('base_title') or item.get('title', ''))
        if ov > best:
            best = ov
    desc = str(item.get('description') or '').lower()
    hints = _DESC_HINTS.get(source, ())
    bonus = 0.0
    if desc and any(h in desc for h in hints):
        bonus = 0.15
    exacto = _exact_bonus(item, variants)
    penal = _penalizacion(item, desc, source, variants[0] if variants else '')
    rank = _SOURCE_RANK.get(item.get('source'), 9)
    return (best + exacto + bonus - penal, -rank)


def _hay_buen_candidato(crudos, variants, source):
    """True si alguna fuente estructurada ya dio una portada fiable (evita Bing)."""
    for c in crudos:
        if _puntaje(c, variants, source)[0] >= 0.6:
            return True
    return False


def buscar_portadas(query, source='bgg', exclude=None, limite=12, bgg_token=''):
    """Orquesta todas las fuentes. Devuelve dict listo para JSON."""
    q_core = _clean_query(query, source)
    variants = build_variants(q_core, source)
    excluidas = set()
    for e in (exclude or []):
        k = _norm_key(e)
        if k:
            excluidas.add(k)

    providers = {'bgg': 'skipped', 'wikipedia': 'skipped', 'wikidata': 'skipped',
                 'commons': 'skipped', 'bing': 'skipped'}
    crudos = []

    if source == 'bgg' and bgg_token:
        r = bgg_buscar(variants[0], bgg_token)
        providers['bgg'] = 'ok' if r else 'empty'
        crudos += r
    elif source == 'bgg':
        providers['bgg'] = 'skipped:no_token'

    # Acumula de AMBOS idiomas y varias variantes: mas candidatos = menos "0 resultados".
    idiomas = ['es', 'en'] if source in ('bgg', 'videojuegos') else ['en', 'es']
    for lang in idiomas:
        for term in variants[:6]:
            r = wikipedia_buscar(term, lang, limite=5)
            if r:
                providers['wikipedia'] = 'ok'
                crudos += r
            if len([c for c in crudos if c.get('source') == 'wikipedia']) >= 10:
                break
    if providers['wikipedia'] != 'ok':
        providers['wikipedia'] = 'empty'

    for term in variants[:2]:
        r = wikidata_buscar(term, limite=4)
        if r:
            providers['wikidata'] = 'ok'
            crudos += r
            break
    if providers['wikidata'] == 'skipped':
        providers['wikidata'] = 'empty'

    for term in variants[:2]:
        r = commons_buscar(term, limite=6)
        if r:
            providers['commons'] = 'ok'
            crudos += r
            break
    if providers['commons'] == 'skipped':
        providers['commons'] = 'empty'

    # Bing solo si las fuentes estructuradas no llenaron la cuota.
    # Bing siempre enriquece: es la unica fuente con portadas de cajas de editores
    # pequenos; el ranking ya lo deja detras de BGG/Wikipedia a igual puntaje.
    if True:
        sufijo = {'bgg': 'board game box cover', 'omdb': 'movie poster',
                  'tmdb': 'tv series poster', 'videojuegos': 'video game box art'}.get(source, '')
        for term in variants[:2]:
            r = bing_buscar((term + ' ' + sufijo).strip() if sufijo else term, limite=10)
            if r:
                providers['bing'] = 'ok'
                crudos += r
                break
        if providers['bing'] == 'skipped':
            providers['bing'] = 'empty'

    # Deduplicar, excluir lo ya mostrado, ordenar por puntaje.
    vistos = set()
    puntuados = []
    for item in crudos:
        key = _norm_key(item.get('url'))
        if not key or key in vistos:
            continue
        vistos.add(key)
        if key in excluidas:
            continue
        sc = _puntaje(item, variants, source)
        puntuados.append((sc, item))
    puntuados.sort(key=lambda x: x[0], reverse=True)

    resultados = []
    for sc, item in puntuados[:limite]:
        resultados.append({
            'title': item.get('title') or q_core,
            'url': item.get('url'),
            'thumbnail': item.get('thumbnail') or item.get('url'),
            'source': item.get('source'),
            'confidence': round(max(0.0, min(1.0, sc[0])), 2),
        })

    return {
        'ok': True,
        'version': VERSION,
        'query': query,
        'normalized_query': q_core,
        'variants': variants,
        'source': source,
        'providers': providers,
        'total_candidates': len(puntuados),
        'has_more': len(puntuados) > limite,
        'results': resultados,
    }

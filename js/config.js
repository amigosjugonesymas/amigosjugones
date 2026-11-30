/**
 * ============================================================================
 * CONFIGURACIÓN MAESTRA UNIVERSAL — AMIGOS JUGONES (EGM ARCHITECTURE v1.0)
 * ============================================================================
 * Autodescubrimiento de entorno para operación fluida tanto en local (dev)
 * como en producción desacoplada (GitHub Pages CDN + Backend Cloud en Render).
 * ============================================================================
 */

(function () {
  'use strict';

  var hostname = window.location.hostname || '';
  var isLocal = ['localhost', '127.0.0.1', ''].includes(hostname) || window.location.protocol === 'file:';

  // URLs oficiales de Google Apps Script (fallback inicial; se sincronizan con /api/config-publica)
  var ORQUESTADOR_URL = 'https://script.google.com/macros/s/AKfycbz6vJ1dFkO_cRraTawHIP8BHLz9K1rANhomSWdxCCoU4XYUBKga9Y2jUfhkH97G4M2AVQ/exec';
  var ADMIN_PANEL_URL = 'https://script.google.com/macros/s/AKfycbynoMLX00_PXftcvAM8E4NUqlmue7PB7w256AjZfzg3rbC_TSzkT_Z4dWKRe4eiuI_Pkw/exec';

  // URL del backend Python: en local usa localhost:8877; en producción apunta a Render Cloud oficial
  var PROD_API_URL = 'https://amigosjugones.onrender.com';
  var API_BASE_URL = isLocal ? 'http://localhost:8877' : PROD_API_URL;

  window.AJ_CONFIG = {
    isLocal: isLocal,
    API_URL: API_BASE_URL,
    ORQUESTADOR_URL: ORQUESTADOR_URL,
    ADMIN_PANEL_URL: ADMIN_PANEL_URL,

    /**
     * Construye una URL completa hacia el backend API de forma resiliente.
     * Si la ruta ya incluye protocolo, la devuelve tal cual.
     */
    apiUrl: function (path) {
      if (!path) return API_BASE_URL;
      if (path.startsWith('http://') || path.startsWith('https://')) return path;
      var cleanPath = path.startsWith('/') ? path : '/' + path;
      return API_BASE_URL + cleanPath;
    }
  };

  // Sincroniza URLs públicas desde Render (/api/config-publica) para tener 1 sola fuente de verdad
  if (typeof window.fetch === 'function') {
    window.AJ_CONFIG.ready = window.fetch(API_BASE_URL + '/api/config-publica', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) {
        if (cfg && cfg.ok) {
          if (cfg.orquestador_url) window.AJ_CONFIG.ORQUESTADOR_URL = cfg.orquestador_url;
          if (cfg.admin_panel_url) window.AJ_CONFIG.ADMIN_PANEL_URL = cfg.admin_panel_url;
        }
        return window.AJ_CONFIG;
      })
      .catch(function () { return window.AJ_CONFIG; });
  } else {
    window.AJ_CONFIG.ready = Promise.resolve(window.AJ_CONFIG);
  }

  // Interceptor global para enrutar automáticamente todas las llamadas /api/* 
  // hacia el backend en producción (Render Cloud) de forma transparente.
  if (typeof window.fetch === 'function') {
    var _rawFetch = window.fetch;
    window.fetch = function (input, init) {
      if (typeof input === 'string') {
        if (input.startsWith('/api/') || input === '/api') {
          input = API_BASE_URL + input;
        } else if (input.startsWith('api/')) {
          input = API_BASE_URL + '/' + input;
        }
      } else if (input && typeof input.url === 'string') {
        try {
          var parsed = new URL(input.url, window.location.href);
          if (parsed.pathname.startsWith('/api/') && !isLocal) {
            input = new Request(API_BASE_URL + parsed.pathname + parsed.search, input);
          }
        } catch (e) {}
      }
      return _rawFetch.call(this, input, init);
    };
  }

  // Log de diagnóstico en consola
  if (isLocal) {
    console.log('⚡ [AJ_CONFIG] Modo DESARROLLO LOCAL activo (' + API_BASE_URL + ')');
  } else {
    console.log('🌐 [AJ_CONFIG] Modo PRODUCCIÓN CLOUD activo (' + API_BASE_URL + ')');
  }
})();

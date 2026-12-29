/**
 * ═══════════════════════════════════════════════════════════
   MOSAICOBG — AMIGOS JUGONES
   Grilla de Fragmentos Ocultos — Motor de Recorte en Canvas 2D
   ═══════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
    // ── Elementos del DOM: Identidad del Creador ──
    const creatorNameInput = document.getElementById('creatorNameInput');
    const creatorIgInput = document.getElementById('creatorIgInput');

    // ── Elementos del DOM: Carga Múltiple ──
    const bulkDropZone = document.getElementById('bulkDropZone');
    const bulkImagesInput = document.getElementById('bulkImagesInput');
    const bulkImagesFileInput = document.getElementById('bulkImagesFileInput');
    const bulkImagesPreview = document.getElementById('bulkImagesPreview');

    // ── Elementos del DOM: Grilla y Opciones ──
    const gridSizeOptions = document.querySelectorAll('.grid-size-option');
    const cropZoomOptions = document.querySelectorAll('.crop-zoom-option');
    const aspectRatioOptions = document.querySelectorAll('.format-option-card');

    // ── Elementos del DOM: Formulario ──
    const mosaicForm = document.getElementById('mosaicForm');
    const generateBtn = document.getElementById('generateBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');
    const resetBtn = document.getElementById('resetBtn');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('resultsSection');
    const cardsGrid = document.getElementById('cardsGrid');
    const downloadAllBtn = document.getElementById('downloadAllBtn');

    // ── Elementos del DOM: Selector de Categoría y Búsqueda ──
    const categoryChips = document.querySelectorAll('.cat-chip');
    const searchCoverModal = document.getElementById('searchCoverModal');
    const closeSearchModalBtn = document.getElementById('closeSearchModalBtn');
    const modalSearchInput = document.getElementById('modalSearchInput');
    const modalSearchBtn = document.getElementById('modalSearchBtn');
    const modalSearchLoader = document.getElementById('modalSearchLoader');
    const modalCandidatesContainer = document.getElementById('modalCandidatesContainer');
    const modalCandidatesGrid = document.getElementById('modalCandidatesGrid');
    const modalCropContainer = document.getElementById('modalCropContainer');
    const modalCropCanvas = document.getElementById('modalCropCanvas');
    const modalAutoCropBtn = document.getElementById('modalAutoCropBtn');
    const modalConfirmBtn = document.getElementById('modalConfirmBtn');
    const modalBackToCandidatesBtn = document.getElementById('modalBackToCandidatesBtn');
    const modalCasillaId = document.getElementById('modalCasillaId');
    const modalSearchNotice = document.getElementById('modalSearchNotice');
    const modalMoreBtn = document.getElementById('modalMoreBtn');
    const modalMoreWrap = document.getElementById('modalMoreWrap');
    const modalMoreInfo = document.getElementById('modalMoreInfo');
    const modalManualBtn = document.getElementById('modalManualBtn');
    const modalManualUrl = document.getElementById('modalManualUrl');

    // ── Estado Global ──
    const state = {
        mainImage: null,
        bulkImages: [], // {file, img, label, cropX, cropY}
        aspectRatio: '1:1',
        gridSize: '5x5',
        cropZoom: '0.08', // Fácil (0.15), Medio (0.08 - PuzzleBG), Difícil (0.05)
        generatedResults: []
    };

    let overlayIdCounter = 0;
    let brandLogoImg = null;
    let brandQRImg = null;
    let brandBlackLogoImg = null;

    // ── 1. SISTEMA DE SEGURIDAD Y NOMBRES RESERVADOS ──────────────────────────
    // Marcas registradas: cualquier coincidencia parcial se considera suplantación.
    let PROTECTED_BRANDS = ['amigosjugonesymas', 'amigosjugones'];
    let PROTECTED_NICKS = ['black', 'jessy'];
    let PROTECTED_PHRASES = [];
    const PROTECTED_MIN_NICK_EXTRA = 3; // letras extra pegadas que ya lo hacen distinto

    async function initSecurityConfig() {
        try {
            const res = await fetch('/api/juegos/seguridad-config');
            const data = await res.json();
            if (data && data.ok) {
                if (Array.isArray(data.brands)) PROTECTED_BRANDS = data.brands.map(b => String(b).trim().toLowerCase());
                if (Array.isArray(data.nicks)) PROTECTED_NICKS = data.nicks.map(n => String(n).trim().toLowerCase());
                if (Array.isArray(data.bloqueados)) PROTECTED_PHRASES = data.bloqueados.map(p => String(p).trim().toLowerCase());
            }
        } catch (e) { }
    }
    initSecurityConfig();

    function normalizeProtected(str) {
        return String(str || '')
            .toLowerCase()
            .trim()
            .replace(/^@+/, '')
            .replace(/[.\-_]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function isProtectedName(str) {
        const norm = normalizeProtected(str);
        if (!norm) return false;
        const compact = norm.replace(/\s+/g, '');
        if (PROTECTED_PHRASES.some(phrase => phrase && (norm.includes(phrase) || compact.includes(phrase.replace(/\s+/g, ''))))) {
            return true;
        }
        if (PROTECTED_BRANDS.some(brand => brand && compact.includes(brand))) return true;
        return PROTECTED_NICKS.some(nick => {
            const extra = compact.length - nick.length;
            if (extra < 0) return false;
            // Variante casi identica al apodo reservado (menos de 3 caracteres agregados):
            // se considera suplantacion. Con 3 o mas ya es un nombre distinto y se permite.
            if (extra < PROTECTED_MIN_NICK_EXTRA) {
                return compact.startsWith(nick) || compact.endsWith(nick);
            }
            return false;
        });
    }

    function getMatchedProtectedName(nameStr, igStr) {
        if (isProtectedName(nameStr)) return String(nameStr || '').trim();
        if (isProtectedName(igStr)) return String(igStr || '').trim();
        return null;
    }

    function checkProtectedNameAccess(nameStr, igStr) {
        const matched = getMatchedProtectedName(nameStr, igStr);
        if (!matched) return Promise.resolve(true);

        return new Promise((resolve) => {
            let modalEl = document.getElementById('protected-name-modal');
            if (!modalEl) {
                modalEl = document.createElement('div');
                modalEl.id = 'protected-name-modal';
                modalEl.style.cssText = `
          position: fixed; inset: 0; z-index: 99999;
          background: rgba(10, 15, 25, 0.88); backdrop-filter: blur(8px);
          display: flex; align-items: center; justify-content: center; padding: 20px;
          font-family: 'Outfit', sans-serif;
        `;
                document.body.appendChild(modalEl);
            }

            modalEl.innerHTML = `
        <div style="
          background: #151d2a; border: 1px solid rgba(255, 209, 0, 0.4);
          border-radius: 16px; padding: 28px; max-width: 420px; width: 100%;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7); color: #fff; text-align: center;
        ">
          <div style="font-size: 42px; margin-bottom: 12px;">🔒</div>
          <h3 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #ffd100;">
            Nombre Reservado Detectado
          </h3>
          <p style="margin: 0 0 16px 0; font-size: 14px; color: #cbd5e1; line-height: 1.5;">
            El nombre o IG <strong style="color: #ffd100;">"${matched}"</strong> pertenece al equipo oficial de <strong>Amigos Jugones</strong>.
          </p>
          <p style="margin: 0 0 16px 0; font-size: 13px; color: #94a3b8;">
            Ingresa la contraseña de administrador para continuar:
          </p>
          <input type="password" id="protected-pass-input" placeholder="Contraseña de administrador" style="
            width: 100%; box-sizing: border-box; padding: 12px 14px; margin-bottom: 12px;
            border-radius: 8px; border: 1px solid rgba(255,209,0,0.3); background: #0f172a;
            color: #fff; font-size: 15px; outline: none; text-align: center;
          " />
          <div id="protected-pass-error" style="
            color: #ff4d4d; font-size: 13px; margin-bottom: 12px; display: none; font-weight: 600;
          ">
            ❌ Contraseña incorrecta. Intento no autorizado.
          </div>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button id="protected-cancel-btn" type="button" style="
              flex: 1; padding: 10px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2);
              background: transparent; color: #cbd5e1; font-weight: 600; cursor: pointer;
            ">Cancelar</button>
            <button id="protected-verify-btn" type="button" style="
              flex: 1; padding: 10px 16px; border-radius: 8px; border: none;
              background: #ffd100; color: #000; font-weight: 700; cursor: pointer;
            ">Verificar</button>
          </div>
        </div>
      `;

            modalEl.style.display = 'flex';
            const passInput = modalEl.querySelector('#protected-pass-input');
            const errorEl = modalEl.querySelector('#protected-pass-error');
            const verifyBtn = modalEl.querySelector('#protected-verify-btn');
            const cancelBtn = modalEl.querySelector('#protected-cancel-btn');

            passInput.focus();

            function cleanup() {
                modalEl.style.display = 'none';
                modalEl.innerHTML = '';
            }

            verifyBtn.onclick = async () => {
                const val = passInput.value;
                if (!val) return;
                verifyBtn.disabled = true;
                verifyBtn.textContent = 'Verificando...';
                try {
                    const resp = await fetch('/api/juegos/validar-clave', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: val })
                    });
                    const result = await resp.json();
                    if (result && result.ok) {
                        cleanup();
                        resolve(true);
                    } else {
                        errorEl.textContent = '❌ ' + (result.error || 'Contraseña incorrecta.');
                        errorEl.style.display = 'block';
                        passInput.style.borderColor = '#ff4d4d';
                        passInput.value = '';
                        passInput.focus();
                    }
                } catch (err) {
                    errorEl.textContent = '❌ Error de conexión al verificar clave.';
                    errorEl.style.display = 'block';
                } finally {
                    verifyBtn.disabled = false;
                    verifyBtn.textContent = 'Verificar';
                }
            };

            passInput.onkeydown = (e) => {
                if (e.key === 'Enter') verifyBtn.onclick();
            };

            cancelBtn.onclick = () => {
                cleanup();
                resolve(false);
            };
        });
    }

    // ── 2. CARGA ROBUSTA DE ASSETS DE MARCA ───────────────────────────────────
    function loadBrandAssets() {
        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            const source = (typeof window.BRAND_LOGO_DATA_URL === 'string' && window.BRAND_LOGO_DATA_URL.length > 50)
                ? window.BRAND_LOGO_DATA_URL
                : 'assets/logo.png';

            img.onload = () => {
                brandLogoImg = img;
                resolve(img);
            };
            img.onerror = () => {
                const fallbackImg = new Image();
                fallbackImg.src = source;
                brandLogoImg = fallbackImg;
                resolve(fallbackImg);
            };
            img.src = source;
        });
    }

    function loadBrandQR() {
        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            const source = (typeof window.BRAND_QR_DATA_URL === 'string' && window.BRAND_QR_DATA_URL.length > 50)
                ? window.BRAND_QR_DATA_URL
                : 'assets/amigosjugonesymas_qr.png';

            img.onload = () => {
                brandQRImg = img;
                resolve(img);
            };
            img.onerror = () => {
                const fallbackImg = new Image();
                fallbackImg.src = source;
                brandQRImg = fallbackImg;
                resolve(fallbackImg);
            };
            img.src = source;
        });
    }

    function loadBrandBlackLogo() {
        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            const source = (typeof window.BLACK_LOGO_DATA_URL === 'string' && window.BLACK_LOGO_DATA_URL.length > 50)
                ? window.BLACK_LOGO_DATA_URL
                : 'assets/logo_black.png';

            img.onload = () => {
                brandBlackLogoImg = img;
                resolve(img);
            };
            img.onerror = () => {
                const fallbackImg = new Image();
                fallbackImg.src = source;
                brandBlackLogoImg = fallbackImg;
                resolve(fallbackImg);
            };
            img.src = source;
        });
    }

    // ── 3. FUNCIÓN DE RECORTE DE CELDA (drawCroppedCell) ─────────────────────
    /**
     * Dibuja una celda de la grilla con un recorte de la imagen.
     * @param {CanvasRenderingContext2D} ctx - Contexto del canvas
     * @param {HTMLImageElement} img - Imagen original
     * @param {number} dx - Posición X destino
     * @param {number} dy - Posición Y destino
     * @param {number} size - Tamaño de la celda destino
     * @param {number} cropX - Coordenada X normalizada (0..1) del origen
     * @param {number} cropY - Coordenada Y normalizada (0..1) del origen
     * @param {number} zoomRatio - Factor de zoom (0.22 Fácil, 0.38 Medio, 0.22 Difícil)
     */
    function drawCroppedCell(ctx, img, dx, dy, size, cropX, cropY, zoomRatio, blurAmount = 0) {
        const minSide = Math.min(img.width, img.height);
        const ratio = (typeof zoomRatio === 'number' && !isNaN(zoomRatio) && zoomRatio > 0) ? zoomRatio : 0.08;
        const sSize = Math.max(16, Math.round(minSide * ratio));
        const maxOffsetX = Math.max(0, img.width - sSize);
        const maxOffsetY = Math.max(0, img.height - sSize);
        const sx = Math.round(maxOffsetX * (cropX ?? 0.5));
        const sy = Math.round(maxOffsetY * (cropY ?? 0.5));

        ctx.save();
        drawRoundRect(ctx, dx, dy, size, size, 10);
        ctx.clip();
        if (blurAmount > 0) {
            ctx.filter = `blur(${blurAmount}px)`;
        }
        ctx.drawImage(img, sx, sy, sSize, sSize, dx, dy, size, size);
        ctx.restore();
    }

    // ── 4. FUNCIÓN AUXILIAR: drawRoundRect ───────────────────────────────────
    function drawRoundRect(ctx, x, y, w, h, radii = 0) {
        if (radii <= 0) {
            ctx.rect(x, y, w, h);
        } else {
            const r = Math.min(radii, w / 2, h / 2);
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + w, y, x + w, y + h, r);
            ctx.arcTo(x + w, y + h, x, y + h, r);
            ctx.arcTo(x, y + h, x, y, r);
            ctx.arcTo(x, y, x + w, y, r);
            ctx.closePath();
        }
    }

    // ── 5. FUNCIÓN AUXILIAR: wrapText ────────────────────────────────────────
    function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        let lineCount = 0;

        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && n > 0) {
                ctx.fillText(line, x, y + lineCount * lineHeight);
                line = words[n] + ' ';
                lineCount++;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, x, y + lineCount * lineHeight);
    }

    // ── 6. FUNCIÓN: generar Coordenadas de Grilla (A1..E5) ───────────────────
    function generateGridCoordinates(gridSize) {
        const sizes = { '3x3': 3, '4x4': 4, '5x5': 5 };
        const size = sizes[gridSize] || 5;
        const letters = 'ABCDE'.substring(0, size);
        const numbers = '12345'.substring(0, size);
        const coords = [];

        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                coords.push(`${letters[row]}${numbers[col]}`);
            }
        }
        return coords;
    }

    // ── 6b. FUNCIÓN: generar Texto de Plantilla para Compartir ───────────────
    function generateShareTemplateText(gridSize, title, creatorName, creatorIg) {
        const titleText = (title && title.trim()) ? title.trim() : '¿Qué juego de mesa es?';
        const coords = generateGridCoordinates(gridSize);

        let creatorStr = (creatorName || '').trim();
        if (creatorIg && creatorIg.trim()) {
            const cleanIg = creatorIg.trim().replace(/^@+/, '');
            creatorStr += creatorStr ? ` (@${cleanIg})` : `@${cleanIg}`;
        }
        if (!creatorStr) creatorStr = 'Amigos Jugones';

        let text = `🧩 *¡DESAFÍO MOSAICO JUGÓN!* 🧩\n\n`;
        text += `*${titleText.toUpperCase()}*\n\n`;
        coords.forEach(coord => {
            text += `${coord}:\n`;
        });
        text += `\nDesafío creado por ${creatorStr}\n`;
        text += `\n💡 *¿Cómo responder?*\nEn cada casilla debes agregar el juego que crees que es y tu nick en el grupo.`;

        return text;
    }

    // ── 7. MANEJO DE CARGA MÚLTIPLE DE IMÁGENES Y GESTIÓN DE RESPUESTAS ──────────────────────
    function readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function loadImageFromURL(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
        });
    }

    // Event listeners para carga múltiple
    if (bulkDropZone) {
        bulkDropZone.addEventListener('click', (e) => {
            const fileInput = bulkImagesFileInput || bulkImagesInput;
            if (fileInput && e.target !== fileInput) {
                fileInput.click();
            }
        });
        bulkDropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            bulkDropZone.classList.add('dragover');
        });
        bulkDropZone.addEventListener('dragleave', () => {
            bulkDropZone.classList.remove('dragover');
        });
        bulkDropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            bulkDropZone.classList.remove('dragover');
            handleBulkFiles(e.dataTransfer.files);
        });
    }

    if (bulkImagesFileInput) {
        bulkImagesFileInput.addEventListener('change', (e) => {
            handleBulkFiles(e.target.files);
        });
    }

    if (bulkImagesInput) {
        bulkImagesInput.addEventListener('change', (e) => {
            handleBulkFiles(e.target.files);
        });
    }

    function handleBulkFiles(files) {
        const validFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
        if (validFiles.length === 0) return;
        handleBulkFilesArray(validFiles);
    }

    async function handleBulkFilesArray(files) {
        const maxFiles = 25; // máximo 5x5
        const availableSlots = maxFiles - state.bulkImages.length;
        if (availableSlots <= 0) {
            alert('Has alcanzado el límite máximo de 25 imágenes.');
            return;
        }

        const filesToProcess = files.slice(0, availableSlots);

        for (let i = 0; i < filesToProcess.length; i++) {
            const file = filesToProcess[i];
            try {
                const rawDataURL = await readFileAsDataURL(file);
                const rawImg = await loadImageFromURL(rawDataURL);
                if (rawImg) {
                    const { img, dataURL } = await preprocessUploadedImage(rawImg, 238);
                    const rawName = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").replace(/-/g, " ");
                    const cleanAnswer = rawName.charAt(0).toUpperCase() + rawName.slice(1);
                    const cropX = 0.25 + Math.random() * 0.50;
                    const cropY = 0.25 + Math.random() * 0.50;

                    const emptyIdx = state.bulkImages.findIndex(item => item && !item.img);
                    if (emptyIdx !== -1) {
                        state.bulkImages[emptyIdx] = {
                            file,
                            img,
                            dataURL,
                            label: cleanAnswer,
                            answer: state.bulkImages[emptyIdx].answer || cleanAnswer,
                            cropX,
                            cropY,
                            id: state.bulkImages[emptyIdx].id || ('img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5))
                        };
                    } else {
                        state.bulkImages.push({
                            file,
                            img,
                            dataURL,
                            label: cleanAnswer,
                            answer: cleanAnswer,
                            cropX,
                            cropY,
                            id: 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)
                        });
                    }
                }
            } catch (err) {
                console.error('Error al cargar imagen:', file.name, err);
            }
        }

        renderBulkImagesPreview();
        updateGenerateBtnState();
    }

    function escapeHtmlMosaic(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function canvasToImage(canvas) {
        return new Promise((resolve) => {
            try {
                const dataUrl = canvas.toDataURL('image/png');
                const out = new Image();
                out.onload = () => resolve(out);
                out.onerror = () => resolve(null);
                out.src = dataUrl;
            } catch (e) {
                resolve(null);
            }
        });
    }

    async function cleanAndCropWhiteMargins(img, whiteThreshold = 238) {
        if (!img || (!img.width && !img.naturalWidth)) return img;
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        let imageData;
        try {
            imageData = ctx.getImageData(0, 0, w, h);
        } catch (e) {
            return img;
        }

        const data = imageData.data;
        let top = 0, bottom = h - 1, left = 0, right = w - 1;

        function isBlankPixel(i) {
            const a = data[i + 3];
            if (a < 20) return true;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            return r >= whiteThreshold && g >= whiteThreshold && b >= whiteThreshold;
        }

        outerTop: for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                if (!isBlankPixel(i)) {
                    top = y;
                    break outerTop;
                }
            }
        }

        outerBottom: for (let y = h - 1; y >= 0; y--) {
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                if (!isBlankPixel(i)) {
                    bottom = y;
                    break outerBottom;
                }
            }
        }

        outerLeft: for (let x = 0; x < w; x++) {
            for (let y = 0; y < h; y++) {
                const i = (y * w + x) * 4;
                if (!isBlankPixel(i)) {
                    left = x;
                    break outerLeft;
                }
            }
        }

        outerRight: for (let x = w - 1; x >= 0; x--) {
            for (let y = 0; y < h; y++) {
                const i = (y * w + x) * 4;
                if (!isBlankPixel(i)) {
                    right = x;
                    break outerRight;
                }
            }
        }

        if (right <= left || bottom <= top) return img;

        const cropW = right - left + 1;
        const cropH = bottom - top + 1;

        if (left <= 2 && top <= 2 && (w - cropW) <= 4 && (h - cropH) <= 4) {
            return img;
        }

        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = cropW;
        cropCanvas.height = cropH;
        const cropCtx = cropCanvas.getContext('2d');
        cropCtx.drawImage(img, left, top, cropW, cropH, 0, 0, cropW, cropH);

        const croppedImg = await canvasToImage(cropCanvas);
        return croppedImg || img;
    }

    async function preprocessUploadedImage(img, whiteThreshold = 238) {
        if (!img) return { img: null, dataURL: '' };
        let cleaned = await cleanAndCropWhiteMargins(img, whiteThreshold);
        if (window.IMAGE_NORMALIZER && typeof window.IMAGE_NORMALIZER.normalizeImage === 'function') {
            try {
                const normalized = await window.IMAGE_NORMALIZER.normalizeImage(cleaned);
                if (normalized) cleaned = normalized;
            } catch (e) {
                console.warn('Normalización omitida:', e);
            }
        }
        const dataURL = cleaned.src || (cleaned.toDataURL ? cleaned.toDataURL('image/png') : '');
        return { img: cleaned, dataURL };
    }

    function autoCropWhiteMargins(img) {
        return { x: 0, y: 0, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height };
    }

    const initSearchSlotsBtn = document.getElementById('initSearchSlotsBtn');
    if (initSearchSlotsBtn) {
        initSearchSlotsBtn.addEventListener('click', () => {
            const reqCount = { '3x3': 9, '4x4': 16, '5x5': 25 }[state.gridSize] || 9;
            while (state.bulkImages.length < reqCount) {
                state.bulkImages.push({
                    file: null,
                    img: null,
                    dataURL: '',
                    label: '',
                    answer: '',
                    cropX: 0.5,
                    cropY: 0.5,
                    id: 'slot_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)
                });
            }
            renderBulkImagesPreview();
            updateGenerateBtnState();
        });
    }

    function renderBulkImagesPreview() {
        if (!bulkImagesPreview) return;

        if (state.bulkImages.length === 0) {
            bulkImagesPreview.classList.add('hidden');
            bulkImagesPreview.innerHTML = '';
            return;
        }

        bulkImagesPreview.classList.remove('hidden');

        const coords = generateGridCoordinates(state.gridSize);
        const reqCount = { '3x3': 9, '4x4': 16, '5x5': 25 }[state.gridSize] || 9;
        const readyCount = state.bulkImages.slice(0, reqCount).filter(item => item && item.img).length;
        const isReady = readyCount >= reqCount;

        let html = `
            <div class="bulk-preview-panel">
                <div class="bulk-preview-header">
                    <span class="bulk-preview-title">🖼️ Lista de Respuestas por Casilla</span>
                    <span class="bulk-preview-counter ${isReady ? 'ready' : ''}">
                        ${readyCount} / ${reqCount} portadas listas ${isReady ? '✓ Completo' : `(faltan ${reqCount - readyCount})`}
                    </span>
                </div>
                <div class="bulk-preview-desc">
                    Cada foto se asigna automáticamente a una casilla (${coords.slice(0, reqCount).join(', ')}).
                    <strong>Verifica o edita el nombre/respuesta</strong> que aparecerá en la tarjeta de soluciones.
                </div>
                <div class="bulk-preview-list">
        `;

        state.bulkImages.forEach((imageData, index) => {
            const coordLabel = coords[index] || `Ext ${index + 1}`;
            const rawAnswer = imageData.answer !== undefined ? imageData.answer : (imageData.label || '');
            const answerValue = escapeHtmlMosaic(rawAnswer);
            const thumbHtml = (!imageData.dataURL && !imageData.img)
                ? '<div class="mosaic-thumb-placeholder">?</div>'
                : `<img src="${imageData.dataURL || imageData.img.src}" class="mosaic-thumb-img" alt="${coordLabel}">`;

            html += `
                <div class="mosaic-image-row" data-id="${imageData.id}">
                    <div class="mosaic-coord-badge">${coordLabel}</div>
                    <div class="mosaic-thumb-wrap">
                        ${thumbHtml}
                    </div>
                    <div class="mosaic-input-wrap">
                        <label class="mosaic-input-label">Respuesta para ${coordLabel}:</label>
                        <input type="text" class="mosaic-answer-field" data-idx="${index}" placeholder="Ej. Thor / Película" value="${answerValue}">
                    </div>
                    <div class="mosaic-row-actions">
                        <button type="button" class="btn-mosaic-clean" data-idx="${index}" ${!imageData.img ? 'disabled' : ''} title="Limpiar y recortar márgenes blancos restantes">🧹 Limpiar bordes</button>
                        <button type="button" class="btn-mosaic-reencuadrar" data-idx="${index}" ${!imageData.img ? 'disabled' : ''} title="Cambiar encuadre central">🎯 Re-encuadrar</button>
                        <button type="button" class="btn-mosaic-remove" data-idx="${index}" title="Eliminar foto">🗑️ Quitar</button>
                    </div>
                </div>
            `;
        });

        html += `
                </div>
            </div>
        `;

        bulkImagesPreview.innerHTML = html;

        // Event Listeners para inputs de respuesta
        const answerInputs = bulkImagesPreview.querySelectorAll('.mosaic-answer-field');
        answerInputs.forEach(input => {
            input.addEventListener('input', (e) => {
                const idx = parseInt(e.target.dataset.idx);
                if (state.bulkImages[idx]) {
                    state.bulkImages[idx].answer = e.target.value;
                }
            });
        });

        // Event Listeners para re-encuadrar
        const reEncuadrarBtns = bulkImagesPreview.querySelectorAll('.btn-mosaic-reencuadrar');
        reEncuadrarBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(btn.dataset.idx);
                if (state.bulkImages[idx]) {
                    state.bulkImages[idx].cropX = 0.20 + Math.random() * 0.40;
                    state.bulkImages[idx].cropY = 0.20 + Math.random() * 0.40;
                    btn.textContent = '✓ Re-encuadrado';
                    setTimeout(() => { btn.textContent = '🎯 Re-encuadrar'; }, 1500);
                }
            });
        });

        // Event Listeners para quitar imagen
        const removeBtns = bulkImagesPreview.querySelectorAll('.btn-mosaic-remove');
        removeBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(btn.dataset.idx);
                state.bulkImages.splice(idx, 1);
                renderBulkImagesPreview();
                updateGenerateBtnState();
            });
        });

        // Event Listeners para limpiar bordes manualmente
        const cleanBtns = bulkImagesPreview.querySelectorAll('.btn-mosaic-clean');
        cleanBtns.forEach(btn => {
            btn.addEventListener('click', async () => {
                const idx = parseInt(btn.dataset.idx);
                if (state.bulkImages[idx] && state.bulkImages[idx].img) {
                    btn.disabled = true;
                    btn.textContent = '⏳ Limpiando...';
                    const { img: cleanedImg, dataURL: cleanedDataURL } = await preprocessUploadedImage(state.bulkImages[idx].img, 220);
                    if (cleanedImg) {
                        state.bulkImages[idx].img = cleanedImg;
                        state.bulkImages[idx].dataURL = cleanedDataURL;
                    }
                    btn.textContent = '✓ Limpiado';
                    renderBulkImagesPreview();
                }
            });
        });
    }

    // ── 8. ACTUALIZAR ESTADO DE BOTÓN GENERAR ────────────────────────────────
    function updateGenerateBtnState() {
        const hasCreatorName = creatorNameInput && creatorNameInput.value.trim().length > 0;
        const hasCreatorIg = creatorIgInput && creatorIgInput.value.trim().length > 0;
        const reqCount = { '3x3': 9, '4x4': 16, '5x5': 25 }[state.gridSize] || 9;
        const validImagesCount = state.bulkImages.slice(0, reqCount).filter(item => item && item.img).length;
        const hasEnoughImages = validImagesCount >= reqCount;

        if (generateBtn) {
            if (hasCreatorName && hasCreatorIg && hasEnoughImages) {
                generateBtn.disabled = false;
                generateBtn.classList.remove('disabled');
            } else {
                generateBtn.disabled = true;
                generateBtn.classList.add('disabled');
            }
        }
    }

    // Event listeners para tamaño de grilla, zoom y aspect ratio
    gridSizeOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            gridSizeOptions.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
            state.gridSize = opt.dataset.size;
            renderBulkImagesPreview();
            updateGenerateBtnState();
        });
    });

    cropZoomOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            cropZoomOptions.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
            state.cropZoom = opt.dataset.zoom;
            updateGenerateBtnState();
        });
    });

    aspectRatioOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            aspectRatioOptions.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
            state.aspectRatio = opt.querySelector('input').value;
            updateGenerateBtnState();
        });
    });

    // Creator inputs
    if (creatorNameInput) {
        creatorNameInput.addEventListener('input', updateGenerateBtnState);
    }
    if (creatorIgInput) {
        creatorIgInput.addEventListener('input', updateGenerateBtnState);
    }

    // ── 10. EVENT LISTENERS: SELECTOR DE CATEGORÍA Y BÚSQUEDA DE PORTADAS ────────
    // Alternar categoría activa al hacer clic en chips
    categoryChips.forEach(chip => {
        chip.addEventListener('click', () => {
            categoryChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
        });
    });


    // Estado de exclusion de URLs ya mostradas para paginar con "🔄 Otras opciones"
    window.modalSeenUrls = [];
    window.modalLastQuery = '';

    function buscarPortadasMosaic(query, source, acumular) {
        if (!query) return;
        if (!acumular || query !== window.modalLastQuery) {
            window.modalSeenUrls = [];
            window.modalLastQuery = query;
        }
        modalSearchLoader.classList.remove('hidden');
        modalCandidatesGrid.classList.remove('hidden');
        if (!acumular) {
            modalCandidatesGrid.innerHTML = '';
        }
        modalCropContainer.classList.add('hidden');
        if (modalMoreWrap) modalMoreWrap.classList.add('hidden');

        let searchUrl = `/api/search-images?query=${encodeURIComponent(query)}&source=${encodeURIComponent(source)}&limite=8`;
        (window.modalSeenUrls || []).slice(-20).forEach(u => {
            searchUrl += `&exclude=${encodeURIComponent(u)}`;
        });
        if (window.AJ_CONFIG && window.AJ_CONFIG.apiUrl) {
            searchUrl = window.AJ_CONFIG.apiUrl(searchUrl);
        }

        fetch(searchUrl)
            .then(res => res.json())
            .then(data => {
                modalSearchLoader.classList.add('hidden');
                renderSearchNotice(data && data.providers, source);
                const results = (data && data.results) || [];
                if (!data.ok || results.length === 0) {
                    if (!acumular || !window.modalSeenUrls.length) {
                        modalCandidatesGrid.innerHTML = `<p style="margin:0;color:#94a3b8;">No se encontraron portadas para "${escapeHtmlMosaic(query)}".<br><span style="font-size:0.76rem;color:#64748b;">Puedes usar la opción manual de abajo para pegar la URL directa de la portada.</span></p>`;
                    } else if (modalMoreInfo) {
                        modalMoreInfo.textContent = 'No hay más opciones disponibles para este término.';
                        if (modalMoreWrap) modalMoreWrap.classList.remove('hidden');
                    }
                    return;
                }
                // Recordar URLs devueltas para no repetirlas al pedir mas opciones
                results.forEach(r => {
                    if (r.url && window.modalSeenUrls.indexOf(r.url) < 0) {
                        window.modalSeenUrls.push(r.url);
                    }
                });
                renderModalCandidates(results, source, acumular);
                // Mostrar boton de paginacion si el servidor tiene mas
                if (modalMoreWrap) {
                    modalMoreWrap.classList.toggle('hidden', !data.has_more && results.length < 8);
                    if (modalMoreInfo) {
                        modalMoreInfo.textContent = `Mostrando ${window.modalSeenUrls.length} de ${data.total_candidates || results.length} candidatos`;
                    }
                }
            })
            .catch(err => {
                modalSearchLoader.classList.add('hidden');
                console.error('Error en búsqueda:', err);
                if (!acumular) {
                    modalCandidatesGrid.innerHTML = `<p style="margin:0;color:#94a3b8;">Error de conexión. Intenta de nuevo o pega la URL abajo.</p>`;
                }
            });
    }

    // Botón Buscar en el modal
    modalSearchBtn.addEventListener('click', () => {
        const query = modalSearchInput.value.trim();
        const selectedChip = document.querySelector('.cat-chip.active');
        const source = selectedChip ? selectedChip.dataset.source : 'bgg';
        buscarPortadasMosaic(query, source, false);
    });

    function renderSearchNotice(providers, source) {
        if (!modalSearchNotice) return;
        const prov = providers || {};
        let msg = '';
        // Solo avisar si hubo un error REAL en una fuente que DEBIÓ responder.
        // "skipped" o "skipped:no_token" es el comportamiento normal y no se alerta.
        if (source === 'bgg' && prov.bgg && String(prov.bgg).indexOf('error') === 0) {
            msg = `⚠️ BoardGameGeek falló (${prov.bgg}). Mostrando candidatos de Wikipedia/Bing.`;
        } else if (prov.bing && String(prov.bing).indexOf('error') === 0) {
            msg = `ℹ️ Bing no disponible (${prov.bing}); se usaron Wikipedia y Commons.`;
        }
        if (msg) {
            modalSearchNotice.textContent = msg;
            modalSearchNotice.classList.remove('hidden');
        } else {
            modalSearchNotice.textContent = '';
            modalSearchNotice.classList.add('hidden');
        }
    }

    // Abrir y cerrar modal
    function openSearchModal(targetIdx) {
        window.modalTargetIdx = (typeof targetIdx === 'number') ? targetIdx : null;
        const coords = generateGridCoordinates(state.gridSize);
        if (typeof targetIdx === 'number' && modalCasillaId) {
            const coordLabel = coords[targetIdx] || `Casilla ${targetIdx + 1}`;
            modalCasillaId.textContent = coordLabel;
            const slot = state.bulkImages[targetIdx];
            if (slot && modalSearchInput) {
                modalSearchInput.value = (slot.answer || slot.label || '').trim();
            }
        }
        searchCoverModal.classList.remove('hidden');
        if (modalCandidatesGrid) modalCandidatesGrid.classList.remove('hidden');
        if (modalCropContainer) modalCropContainer.classList.add('hidden');
        if (modalSearchNotice) {
            modalSearchNotice.textContent = '';
            modalSearchNotice.classList.add('hidden');
        }
        if (modalSearchInput) {
            modalSearchInput.focus();
        }
    }

    function closeSearchModal() {
        searchCoverModal.classList.add('hidden');
        modalSearchInput.value = '';
        modalCandidatesGrid.innerHTML = '';
        modalCandidatesGrid.classList.remove('hidden');
        modalCropContainer.classList.add('hidden');
        if (modalSearchNotice) {
            modalSearchNotice.textContent = '';
            modalSearchNotice.classList.add('hidden');
        }
    }

    closeSearchModalBtn.addEventListener('click', closeSearchModal);

    if (modalSearchInput) {
        modalSearchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                modalSearchBtn.click();
            }
        });
    }

    // Clic en miniatura de candidato
    function mostrarPreviewPortada(item) {
        modalCropContainer.classList.remove('hidden');
        modalCandidatesGrid.classList.add('hidden');
        if (modalMoreWrap) modalMoreWrap.classList.add('hidden');

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const canvas = modalCropCanvas;
            const ctx = canvas.getContext('2d');
            const maxDim = 420;
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxDim || h > maxDim) {
                if (w >= h) {
                    h = Math.round((h * maxDim) / w);
                    w = maxDim;
                } else {
                    w = Math.round((w * maxDim) / h);
                    h = maxDim;
                }
            }
            canvas.width = w;
            canvas.height = h;
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
        };
        const proxyPath = '/api/proxy-image?url=' + encodeURIComponent(item.url);
        img.src = (window.AJ_CONFIG && window.AJ_CONFIG.apiUrl) ? window.AJ_CONFIG.apiUrl(proxyPath) : proxyPath;
        window.modalCurrentItem = item;
    }

    // Clic en miniatura de candidato
    function renderModalCandidates(results, source, acumular) {
        let html = acumular ? modalCandidatesGrid.innerHTML : '';
        const offsetIndex = acumular ? modalCandidatesGrid.querySelectorAll('.candidate-card').length : 0;
        results.forEach((item, idx) => {
            const i = offsetIndex + idx;
            const safeTitle = escapeHtmlMosaic(item.title || 'Sin título');
            html += `
                <div class="candidate-card" data-index="${i}" data-url="${item.url}" data-thumb="${item.thumbnail}" data-title="${safeTitle}" data-source="${item.source}">
                    <img src="${item.thumbnail}" alt="${safeTitle}" loading="lazy">
                    <div class="candidate-title">${safeTitle} <span style="font-size:0.62rem;color:#64748b;text-transform:uppercase;">[${escapeHtmlMosaic(item.source || '')}]</span></div>
                </div>
            `;
        });
        modalCandidatesGrid.innerHTML = html;
        // Guardar referencia global ampliada
        window.modalCurrentResults = (window.modalCurrentResults && acumular) ? window.modalCurrentResults.concat(results) : results;

        // Event listeners para cada candidato
        document.querySelectorAll('.candidate-card').forEach(card => {
            card.addEventListener('click', () => {
                const idx = parseInt(card.dataset.index);
                const item = (window.modalCurrentResults || [])[idx] || results[idx];
                if (!item) return;
                window.modalCurrentSource = source;
                mostrarPreviewPortada(item);
            });
        });
    }

    // Auto-recortar márgenes blancos
    modalAutoCropBtn.addEventListener('click', () => {
        if (!window.modalCurrentItem) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const canvas = modalCropCanvas;
            const ctx = canvas.getContext('2d');
            // Ejecutar auto-crop
            const cropped = autoCropWhiteMargins(img);
            const cw = cropped.width;
            const ch = cropped.height;
            canvas.width = cw;
            canvas.height = ch;
            ctx.clearRect(0, 0, cw, ch);
            ctx.drawImage(img, cropped.x, cropped.y, cw, ch, 0, 0, cw, ch);
        };
        const proxyPath = '/api/proxy-image?url=' + encodeURIComponent(window.modalCurrentItem.url);
        img.src = (window.AJ_CONFIG && window.AJ_CONFIG.apiUrl) ? window.AJ_CONFIG.apiUrl(proxyPath) : proxyPath;
    });

    // Confirmar selección
    modalConfirmBtn.addEventListener('click', () => {
        if (!window.modalCurrentItem) return;

        const targetIdx = (typeof window.modalTargetIdx === 'number') ? window.modalTargetIdx : state.bulkImages.findIndex(i => !i.img);
        if (targetIdx < 0 || !state.bulkImages[targetIdx]) {
            closeSearchModal();
            return;
        }

        const dataURL = modalCropCanvas.toDataURL('image/png');
        const savedImg = new Image();
        savedImg.onload = () => {
            const slot = state.bulkImages[targetIdx];
            slot.img = savedImg;
            slot.dataURL = dataURL;
            const coverTitle = (window.modalCurrentItem.title || modalSearchInput.value.trim() || '');
            if (!slot.label) slot.label = coverTitle;
            if (!slot.answer) slot.answer = coverTitle;

            renderBulkImagesPreview();
            updateGenerateBtnState();
            closeSearchModal();
        };
        savedImg.src = dataURL;
    });

    // Regresar a los candidatos
    modalBackToCandidatesBtn.addEventListener('click', () => {
        modalCropContainer.classList.add('hidden');
        modalCandidatesGrid.classList.remove('hidden');
    });

    // 🔄 Otras opciones: excluye lo ya mostrado y pide los siguientes candidatos
    if (modalMoreBtn) {
        modalMoreBtn.addEventListener('click', () => {
            const query = modalSearchInput.value.trim();
            const selectedChip = document.querySelector('.cat-chip.active');
            const source = selectedChip ? selectedChip.dataset.source : 'bgg';
            if (!query) return;
            buscarPortadasMosaic(query, source, true);
        });
    }

    // ⬇️ Salida manual: cargar la portada pegando su URL
    if (modalManualBtn) {
        modalManualBtn.addEventListener('click', () => {
            const url = (modalManualUrl ? modalManualUrl.value : '').trim();
            if (!/^https?:\/\//i.test(url)) {
                if (modalSearchNotice) {
                    modalSearchNotice.textContent = '⚠️ Escribe una URL de imagen que empiece por http:// o https://';
                    modalSearchNotice.classList.remove('hidden');
                }
                return;
            }
            const item = {
                title: modalSearchInput.value.trim() || 'Portada manual',
                url: url,
                thumbnail: url,
                source: 'manual'
            };
            window.modalCurrentItem = item;
            if (modalSearchNotice) {
                modalSearchNotice.textContent = 'ℹ️ Portada cargada manualmente: verifica que sea la caja correcta antes de confirmar.';
                modalSearchNotice.classList.remove('hidden');
            }
            mostrarPreviewPortada(item);
        });
    }

    // ── 9. MANEJADOR PRINCIPAL DE GENERACIÓN ─────────────────────────────────
    async function handleGenerate() {
        const cName = creatorNameInput ? creatorNameInput.value.trim() : '';
        const cIg = creatorIgInput ? creatorIgInput.value.trim() : '';
        const challengeTitle = document.getElementById('challengeTitleInput') ? document.getElementById('challengeTitleInput').value.trim() : '';

        // Verificación de nombres protegidos
        const isAuthorized = await checkProtectedNameAccess(cName, cIg);
        if (!isAuthorized) return;

        // Carga de assets de marca garantizada
        await loadBrandAssets();
        await loadBrandQR();
        await loadBrandBlackLogo();

        const aspectRatio = state.aspectRatio;
        const isVertical = (aspectRatio === '9:16');

        // Determinar dimensiones del canvas
        const canvasW = isVertical ? 1080 : 1000;
        const canvasH = isVertical ? 1920 : 1000;

        // Mostrar loader
        loader.classList.remove('hidden');
        resultsSection.classList.add('hidden');
        generateBtn.disabled = true;
        if (regenerateBtn) regenerateBtn.disabled = true;

        // Procesar imágenes bulk y generar recortes
        await new Promise(r => setTimeout(r, 100));

        // Si no hay imágenes bulk, generar imágenes placeholder
        let imagesToProcess = state.bulkImages;
        if (imagesToProcess.length === 0) {
            imagesToProcess = generatePlaceholderImages(state.gridSize, isVertical);
        }

        // Generar tarjetas
        const gridSize = state.gridSize;
        const sizeNum = { '3x3': 3, '4x4': 4, '5x5': 5 }[gridSize] || 5;
        const coords = generateGridCoordinates(gridSize);
        const totalCells = sizeNum * sizeNum;
        const gap = 10;

        // Dimensiones del Canvas & Header
        const HEADER_H = isVertical ? 210 : 110;

        // Cálculo dinámico para centrado exacto de la grilla entre cabecera y creador
        const categoryBadgeH = isVertical ? 50 : 38;
        const categoryBadgeY = HEADER_H + (isVertical ? 20 : 12);
        const topBoundary = categoryBadgeY + categoryBadgeH + 15;

        const footerH = isVertical ? 260 : 95;
        const footerY = canvasH - footerH;
        const qrTopY = isVertical ? (footerY - 105) : (canvasH - (isVertical ? 230 : 190) - 8);
        const creatorBadgeH = isVertical ? 62 : 46;
        const creatorBadgeY = qrTopY - creatorBadgeH - (isVertical ? 18 : 14);
        const bottomBoundary = creatorBadgeY - 15;

        const maxGridW = canvasW - (isVertical ? 100 : 80);
        const maxGridH = Math.max(300, bottomBoundary - topBoundary);

        const maxGridDim = Math.min(maxGridW, maxGridH);
        const cellSize = Math.floor((maxGridDim - (sizeNum - 1) * gap) / sizeNum);
        const totalGridW = sizeNum * cellSize + (sizeNum - 1) * gap;
        const totalGridH = totalGridW;

        const gridStartX = Math.round((canvasW - totalGridW) / 2);
        const gridStartY = topBoundary + Math.round((maxGridH - totalGridH) / 2);

        function renderMosaicoRetoCard({ zoomRatio, blurAmount, customSubtitle }) {
            const rCanvas = document.createElement('canvas');
            rCanvas.width = canvasW;
            rCanvas.height = canvasH;
            const rCtx = rCanvas.getContext('2d');

            rCtx.fillStyle = '#0a0414';
            rCtx.fillRect(0, 0, canvasW, canvasH);

            rCtx.save();
            rCtx.fillStyle = 'rgba(0, 194, 168, 0.12)';
            rCtx.beginPath();
            rCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
            rCtx.fill();

            rCtx.fillStyle = 'rgba(255, 209, 0, 0.08)';
            rCtx.beginPath();
            rCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
            rCtx.fill();
            rCtx.restore();

            drawMosaicoHeader(rCtx, canvasW, HEADER_H, false, customSubtitle);
            drawCategoryBadge(rCtx, canvasW, categoryBadgeY, challengeTitle, isVertical);

            for (let i = 0; i < totalCells; i++) {
                const row = Math.floor(i / sizeNum);
                const col = i % sizeNum;
                const cellX = gridStartX + col * (cellSize + gap);
                const cellY = gridStartY + row * (cellSize + gap);

                const imageData = imagesToProcess[i];
                const cropX = imageData ? imageData.cropX : 0.5;
                const cropY = imageData ? imageData.cropY : 0.5;

                if (imageData && imageData.img && imageData.img.complete) {
                    drawCroppedCell(
                        rCtx,
                        imageData.img,
                        cellX,
                        cellY,
                        cellSize,
                        cropX,
                        cropY,
                        zoomRatio,
                        blurAmount
                    );
                } else {
                    rCtx.fillStyle = 'rgba(20, 184, 166, 0.1)';
                    rCtx.fillRect(cellX, cellY, cellSize, cellSize);

                    rCtx.fillStyle = 'rgba(0, 0, 0, 0.68)';
                    rCtx.font = '700 12px "Outfit", sans-serif';
                    rCtx.textAlign = 'center';
                    rCtx.fillText(coords[i] || '?', cellX + cellSize / 2, cellY + cellSize / 2 + 4);
                }

                const badgeW = 32;
                const badgeH = 22;
                rCtx.save();
                rCtx.fillStyle = 'rgba(10, 20, 30, 0.82)';
                rCtx.fillRect(cellX + 4, cellY + 4, badgeW, badgeH);
                rCtx.strokeStyle = '#14b8a6';
                rCtx.lineWidth = 1.5;
                rCtx.strokeRect(cellX + 4, cellY + 4, badgeW, badgeH);
                rCtx.fillStyle = '#14b8a6';
                rCtx.font = '900 12px "Outfit", sans-serif';
                rCtx.textAlign = 'center';
                rCtx.fillText(coords[i] || '?', cellX + 4 + badgeW / 2, cellY + 4 + 15);
                rCtx.restore();
            }

            drawCreatorBadge(rCtx, canvasW, canvasH, aspectRatio);
            drawCardFooter(rCtx, canvasW, canvasH, aspectRatio);

            return rCanvas.toDataURL('image/png');
        }

        // 1. Tarjeta 1: 5% algo borrosa (desenfoque alto)
        const reto1Url = renderMosaicoRetoCard({
            zoomRatio: 0.05,
            blurAmount: 3.5,
            customSubtitle: '🧩 Pista 1: Micro-fragmento (5%) • Desenfoque Alto'
        });

        // 2. Tarjeta 2: 8% algo borrosa, pero menos borrosa que la anterior
        const reto2Url = renderMosaicoRetoCard({
            zoomRatio: 0.08,
            blurAmount: 2.0,
            customSubtitle: '🧩 Pista 2: Fragmento (8%) • Desenfoque Medio'
        });

        // 3. Tarjeta 3: 12% menos borrosa
        const reto3Url = renderMosaicoRetoCard({
            zoomRatio: 0.12,
            blurAmount: 1.0,
            customSubtitle: '🧩 Pista 3: Fragmento (12%) • Desenfoque Suave'
        });

        // 4. Tarjeta 4: 15% sin estar borrosa (nítida)
        const reto4Url = renderMosaicoRetoCard({
            zoomRatio: 0.15,
            blurAmount: 0,
            customSubtitle: '🧩 Pista 4: Fragmento Ampliado (15%) • Nítido'
        });

        if (false) { // Bloque legado reto único
            retoCanvas = document.createElement('canvas');
            retoCanvas.width = canvasW;
            retoCanvas.height = canvasH;
            retoCtx = retoCanvas.getContext('2d');

            // Fondo Estilo PuzzleBG
            retoCtx.fillStyle = '#0a0414';
            retoCtx.fillRect(0, 0, canvasW, canvasH);

            // Ambient Light Glow
            retoCtx.save();
            retoCtx.fillStyle = 'rgba(0, 194, 168, 0.12)';
            retoCtx.beginPath();
            retoCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
            retoCtx.fill();

            retoCtx.fillStyle = 'rgba(255, 209, 0, 0.08)';
            retoCtx.beginPath();
            retoCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
            retoCtx.fill();
            retoCtx.restore();

            // Cabecera e Insignia de Categoría en Reto
            drawMosaicoHeader(retoCtx, canvasW, HEADER_H, false);
            drawCategoryBadge(retoCtx, canvasW, categoryBadgeY, challengeTitle, isVertical);

            // ── Dibujar la grilla de celdas (RETO) ──
            for (let i = 0; i < totalCells; i++) {
                const row = Math.floor(i / sizeNum);
                const col = i % sizeNum;

                // Calcular posición exacta de la celda centrada
                const cellX = gridStartX + col * (cellSize + gap);
                const cellY = gridStartY + row * (cellSize + gap);

                // Obtener la imagen para esta celda
                const imageData = imagesToProcess[i];
                const cropX = imageData ? imageData.cropX : 0.5;
                const cropY = imageData ? imageData.cropY : 0.5;

                // Dibujar el recorte de la imagen en la celda
                if (imageData && imageData.img && imageData.img.complete) {
                    drawCroppedCell(
                        retoCtx,
                        imageData.img,
                        cellX,
                        cellY,
                        cellSize,
                        cropX,
                        cropY,
                        parseFloat(state.cropZoom)
                    );
                } else {
                    // Celda vacía o placeholder
                    retoCtx.fillStyle = 'rgba(20, 184, 166, 0.1)';
                    retoCtx.fillRect(cellX, cellY, cellSize, cellSize);

                    // Agregar coordenada
                    retoCtx.fillStyle = 'rgba(0, 0, 0, 0.68)';
                    retoCtx.font = '700 12px "Outfit", sans-serif';
                    retoCtx.textAlign = 'center';
                    retoCtx.fillText(coords[i] || '?', cellX + cellSize / 2, cellY + cellSize / 2 + 4);
                }

                // Badge de coordenada en celda de reto (arriba a la izquierda)
                const badgeW = 32;
                const badgeH = 22;
                retoCtx.save();
                retoCtx.fillStyle = 'rgba(10, 20, 30, 0.82)';
                retoCtx.fillRect(cellX + 4, cellY + 4, badgeW, badgeH);
                retoCtx.strokeStyle = '#14b8a6';
                retoCtx.lineWidth = 1.5;
                retoCtx.strokeRect(cellX + 4, cellY + 4, badgeW, badgeH);
                retoCtx.fillStyle = '#14b8a6';
                retoCtx.font = '900 12px "Outfit", sans-serif';
                retoCtx.textAlign = 'center';
                retoCtx.fillText(coords[i] || '?', cellX + 4 + badgeW / 2, cellY + 4 + 15);
                retoCtx.restore();
            }

            // ── Badge y Footer Reto ──
            drawCreatorBadge(retoCtx, canvasW, canvasH, aspectRatio);
            drawCardFooter(retoCtx, canvasW, canvasH, aspectRatio);

            // Guardar tarjeta de reto
            retoResults = retoCanvas.toDataURL('image/png');
        } // Fin bloque legado reto único

        // --- Tarjeta 2: Solución ---
        const solucionCanvas = document.createElement('canvas');
        solucionCanvas.width = canvasW;
        solucionCanvas.height = canvasH;
        const solucionCtx = solucionCanvas.getContext('2d');

        // Fondo Estilo PuzzleBG
        solucionCtx.fillStyle = '#0a0414';
        solucionCtx.fillRect(0, 0, canvasW, canvasH);

        // Ambient Light Glow Dorada
        solucionCtx.save();
        solucionCtx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        solucionCtx.beginPath();
        solucionCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
        solucionCtx.fill();

        solucionCtx.fillStyle = 'rgba(255, 209, 0, 0.08)';
        solucionCtx.beginPath();
        solucionCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
        solucionCtx.fill();
        solucionCtx.restore();

        // Cabecera e Insignia de Categoría en Solución
        drawMosaicoHeader(solucionCtx, canvasW, HEADER_H, true);
        drawCategoryBadge(solucionCtx, canvasW, categoryBadgeY, challengeTitle, isVertical);

        // ── Composición de la Grilla Revelada en Solución ──
        for (let i = 0; i < totalCells; i++) {
            const row = Math.floor(i / sizeNum);
            const col = i % sizeNum;

            const cellX = gridStartX + col * (cellSize + gap);
            const cellY = gridStartY + row * (cellSize + gap);

            const imageData = imagesToProcess[i];
            const coordStr = coords[i] || `?${i + 1}`;
            const answerStr = imageData ? ((imageData.answer || imageData.label || '').trim() || coordStr) : coordStr;

            if (imageData && imageData.img && imageData.img.complete) {
                const imgSize = cellSize;
                const imgX = cellX;
                const imgY = cellY;

                solucionCtx.save();
                solucionCtx.beginPath();
                solucionCtx.roundRect(imgX, imgY, imgSize, imgSize, 8);
                solucionCtx.clip();

                const sSize = Math.max(24, Math.round(Math.min(imageData.img.width, imageData.img.height) * 1.0));
                const sx = Math.max(0, (imageData.img.width - sSize) / 2);
                const sy = Math.max(0, (imageData.img.height - sSize) / 2);

                solucionCtx.drawImage(imageData.img, sx, sy, sSize, sSize, imgX, imgY, imgSize, imgSize);
                solucionCtx.restore();

                // Borde dorado de celda revelada
                solucionCtx.save();
                solucionCtx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
                solucionCtx.lineWidth = 3;
                solucionCtx.roundRect(imgX, imgY, imgSize, imgSize, 8);
                solucionCtx.stroke();
                solucionCtx.restore();
            } else {
                solucionCtx.fillStyle = 'rgba(245, 158, 11, 0.1)';
                solucionCtx.fillRect(cellX, cellY, cellSize, cellSize);

                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.font = '700 12px "Outfit", sans-serif';
                solucionCtx.textAlign = 'center';
                solucionCtx.fillText(coordStr, cellX + cellSize / 2, cellY + cellSize / 2 + 4);
            }

            // Badge superior izquierdo en la celda revelada
            solucionCtx.save();
            solucionCtx.fillStyle = 'rgba(10, 20, 30, 0.88)';
            solucionCtx.fillRect(cellX + 4, cellY + 4, 32, 20);
            solucionCtx.strokeStyle = '#f59e0b';
            solucionCtx.lineWidth = 1.5;
            solucionCtx.strokeRect(cellX + 4, cellY + 4, 32, 20);
            solucionCtx.fillStyle = '#fde047';
            solucionCtx.font = '900 11px "Outfit", sans-serif';
            solucionCtx.textAlign = 'center';
            solucionCtx.fillText(coordStr, cellX + 4 + 16, cellY + 4 + 14);
            solucionCtx.restore();
        }

        // ── PANEL DE RESPUESTAS POR CUADRÍCULA (SOLUCIONARIO) ──
        if (isVertical) {
            const panelY = gridStartY + totalGridH + 30;
            const panelW = Math.min(canvasW - 80, totalGridW);
            const panelX = Math.round((canvasW - panelW) / 2);

            solucionCtx.save();
            solucionCtx.fillStyle = 'rgba(15, 25, 38, 0.92)';
            solucionCtx.fillRect(panelX, panelY, panelW, 450);
            solucionCtx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
            solucionCtx.lineWidth = 2;
            solucionCtx.roundRect(panelX, panelY, panelW, 450, 14);
            solucionCtx.stroke();

            // Título del panel
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '900 24px "Outfit", sans-serif';
            solucionCtx.textAlign = 'center';
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.5)';
            solucionCtx.shadowBlur = 8;
            solucionCtx.fillText('📋 RESPUESTAS OFICIALES POR CASILLA', canvasW / 2, panelY + 40);
            solucionCtx.restore();

            // Columnas de respuestas (2 o 3 columnas según totalCells)
            const numCols = totalCells > 16 ? 3 : (totalCells > 9 ? 2 : 2);
            const itemsPerCol = Math.ceil(totalCells / numCols);
            const colW = (panelW - 40) / numCols;

            for (let i = 0; i < totalCells; i++) {
                const colIdx = Math.floor(i / itemsPerCol);
                const rowIdx = i % itemsPerCol;

                const itemX = panelX + 20 + colIdx * colW;
                const itemY = panelY + 70 + rowIdx * 32;

                const imageData = imagesToProcess[i];
                const cName = coords[i] || `?${i + 1}`;
                const aName = imageData ? ((imageData.answer || imageData.label || '').trim() || 'Sin especificar') : 'Vacío';

                // Badge casilla
                solucionCtx.save();
                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.fillRect(itemX, itemY, 34, 22);
                solucionCtx.fillStyle = '#0a101a';
                solucionCtx.font = '900 12px "Outfit", sans-serif';
                solucionCtx.textAlign = 'center';
                solucionCtx.fillText(cName, itemX + 17, itemY + 15);
                solucionCtx.restore();

                // Texto respuesta
                solucionCtx.save();
                solucionCtx.fillStyle = '#ffffff';
                solucionCtx.font = '600 15px "Outfit", sans-serif';
                solucionCtx.textAlign = 'left';
                solucionCtx.fillText(aName.slice(0, 22), itemX + 42, itemY + 16);
                solucionCtx.restore();
            }
        }

        // ── Badge y Footer ──
        drawCreatorBadge(solucionCtx, canvasW, canvasH, aspectRatio);
        drawCardFooter(solucionCtx, canvasW, canvasH, aspectRatio);

        // Guardar tarjeta de solución
        const solucionResults = solucionCanvas.toDataURL('image/png');

        // --- Mostrar resultados en UI ---
        loader.classList.add('hidden');
        resultsSection.classList.remove('hidden');

        generatedCards = [
            { id: 'reto_1', title: 'Tarjeta Reto 1', sub: 'Pista 1: 5% Blur Alto', url: reto1Url },
            { id: 'reto_2', title: 'Tarjeta Reto 2', sub: 'Pista 2: 8% Blur Medio', url: reto2Url },
            { id: 'reto_3', title: 'Tarjeta Reto 3', sub: 'Pista 3: 12% Blur Suave', url: reto3Url },
            { id: 'reto_4', title: 'Tarjeta Reto 4', sub: 'Pista 4: 15% Nítido', url: reto4Url },
            { id: 'solucion', title: 'Tarjeta Solución', sub: 'Solución Revelada', url: solucionResults }
        ];

        cardsGrid.innerHTML = generatedCards.map((c, idx) => `
      <div class="card-glass" style="padding: 20px; text-align: center;">
        <h3 style="margin: 0 0 4px 0;">${c.title}</h3>
        <span style="font-size: 0.8rem; color: #14b8a6; font-weight: 600;">${c.sub}</span>
        <img src="${c.url}" alt="${c.title}" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
        <div style="margin-top: 12px;">
          <button class="btn-download-card" data-index="${idx}">Descargar ${c.title.replace('Tarjeta ', '')}</button>
        </div>
      </div>
    `).join('');

        // Generar y colocar plantilla de texto compartible
        const challengeTextarea = document.getElementById('challengeTextarea');
        if (challengeTextarea) {
            challengeTextarea.value = generateShareTemplateText(gridSize, challengeTitle, cName, cIg);
        }

        // Agregar event listeners a los botones de descarga
        setupDownloadButtons();

        // Marcar regenerateBtn visible
        generateBtn.classList.add('hidden');
        regenerateBtn.classList.remove('hidden');
        regenerateBtn.disabled = false;
    }

    let generatedCards = [];

    function setupDownloadButtons() {
        const downloadButtons = document.querySelectorAll('.btn-download-card');
        downloadButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                const card = generatedCards[idx];
                if (!card) return;
                const link = document.createElement('a');
                link.download = `mosaicobg_${card.id}.png`;
                link.href = card.url;
                link.click();
            });
        });
    }

    // ── Funciones auxiliares de cabecera, categoría, creador y pie de tarjeta ──
    function drawMosaicoHeader(ctx, canvasW, headerH, isSolucion = false, customSubtitle = '') {
        const isStory = headerH > 140;
        ctx.save();

        ctx.fillStyle = 'rgba(10, 4, 20, 0.96)';
        ctx.fillRect(0, 0, canvasW, headerH);

        ctx.fillStyle = 'rgba(255, 209, 0, 0.45)';
        ctx.fillRect(0, headerH - 2, canvasW, 2);

        const mainTitle = 'MOSAICO JUGÓN';
        const subText = customSubtitle || (isSolucion
            ? '🏆 Solución Revelada — Amigos Jugones'
            : '🧩 Grilla de Fragmentos Ocultos — Amigos Jugones');

        if (isStory) {
            const logoSize = 145;
            const gapX = 22;

            ctx.font = '900 58px "Outfit", sans-serif';
            const titleW = ctx.measureText(mainTitle).width;
            ctx.font = '700 25px "Outfit", sans-serif';
            const subW = ctx.measureText(subText).width;
            const textW = Math.max(titleW, subW);
            const totalUnitW = logoSize + gapX + textW;

            const startX = Math.round((canvasW - totalUnitW) / 2);
            const logoX = startX;
            const logoY = Math.round((headerH - logoSize) / 2);
            const centerY = Math.round(headerH / 2);

            const leftLineEnd = startX - 20;
            if (leftLineEnd > 35) {
                ctx.save();
                const leftGrad = ctx.createLinearGradient(35, 0, leftLineEnd, 0);
                leftGrad.addColorStop(0, 'rgba(255, 209, 0, 0.15)');
                leftGrad.addColorStop(1, 'rgba(255, 209, 0, 0.75)');
                ctx.strokeStyle = leftGrad;
                ctx.lineWidth = 4;
                ctx.lineCap = 'round';
                ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.moveTo(35, centerY);
                ctx.lineTo(leftLineEnd, centerY);
                ctx.stroke();
                ctx.restore();
            }

            const rightLineStart = startX + totalUnitW + 20;
            if (canvasW - 35 > rightLineStart + 10) {
                ctx.save();
                const rightGrad = ctx.createLinearGradient(rightLineStart, 0, canvasW - 35, 0);
                rightGrad.addColorStop(0, 'rgba(0, 194, 168, 0.75)');
                rightGrad.addColorStop(1, 'rgba(0, 194, 168, 0.15)');
                ctx.strokeStyle = rightGrad;
                ctx.lineWidth = 4;
                ctx.lineCap = 'round';
                ctx.shadowColor = 'rgba(0, 194, 168, 0.5)';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.moveTo(rightLineStart, centerY);
                ctx.lineTo(canvasW - 35, centerY);
                ctx.stroke();
                ctx.restore();
            }

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                ctx.save();
                ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
                ctx.shadowBlur = 20;
                ctx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                ctx.restore();
            }

            const textX = logoX + logoSize + gapX;
            ctx.save();
            ctx.fillStyle = '#ffd100';
            ctx.font = '900 58px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.shadowColor = 'rgba(255, 209, 0, 0.55)';
            ctx.shadowBlur = 18;
            ctx.fillText(mainTitle, textX, centerY - 6);
            ctx.restore();

            ctx.save();
            ctx.fillStyle = isSolucion ? '#f59e0b' : '#00c2a8';
            ctx.font = '700 25px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(subText, textX, centerY + 36);
            ctx.restore();
        } else {
            const logoSize = 105;
            const logoX = 35;
            const logoY = Math.round((headerH - logoSize) / 2);

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                ctx.save();
                ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
                ctx.shadowBlur = 12;
                ctx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                ctx.restore();
            }

            const textX = logoX + logoSize + 18;
            const centerY = Math.round(headerH / 2);

            ctx.save();
            ctx.fillStyle = '#ffd100';
            ctx.font = '900 42px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
            ctx.shadowBlur = 10;
            ctx.fillText(mainTitle, textX, centerY - 5);
            ctx.restore();

            ctx.save();
            ctx.fillStyle = isSolucion ? '#f59e0b' : '#00c2a8';
            ctx.font = '700 19px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(subText, textX, centerY + 26);
            ctx.restore();
        }

        ctx.restore();
    }

    function drawCategoryBadge(ctx, canvasW, badgeY, categoryLabel, isVertical = false) {
        const labelToUse = (categoryLabel && categoryLabel.trim()) ? categoryLabel.trim() : 'JUEGO DE MESA';
        const catText = `🏷️ CATEGORÍA: ${labelToUse.toUpperCase()}`;
        ctx.save();
        ctx.font = isVertical ? 'bold 24px "Outfit", sans-serif' : 'bold 18px "Outfit", sans-serif';
        const textWidth = ctx.measureText(catText).width;
        const badgeW = textWidth + (isVertical ? 48 : 34);
        const badgeH = isVertical ? 50 : 38;
        const badgeX = (canvasW - badgeW) / 2;

        ctx.fillStyle = 'rgba(10, 4, 20, 0.88)';
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.85)';
        ctx.lineWidth = 2;
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, isVertical ? 16 : 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffd100';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(255, 209, 0, 0.4)';
        ctx.shadowBlur = 8;
        ctx.fillText(catText, canvasW / 2, badgeY + badgeH / 2 + 1);
        ctx.restore();
    }

    function drawCreatorBadge(ctx, canvasW, canvasH, aspectRatio = '1:1') {
        const isVertical = (aspectRatio === '9:16');
        const footerH = isVertical ? 260 : 95;
        const footerY = canvasH - footerH;

        const creatorName = creatorNameInput ? creatorNameInput.value.trim() : '';
        const creatorIg = creatorIgInput ? creatorIgInput.value.trim() : '';
        const cleanIg = creatorIg.replace(/^@+/, '');

        let creatorText = '';
        if (cleanIg && creatorName) {
            creatorText = `👤 Desafío creado por ${creatorName} (@${cleanIg})`;
        } else if (cleanIg) {
            creatorText = `👤 Desafío creado por @${cleanIg}`;
        } else if (creatorName) {
            creatorText = `👤 Desafío creado por ${creatorName}`;
        }

        if (!creatorText) return;

        const fontSize = isVertical ? 30 : 22;
        const badgeH = isVertical ? 62 : 46;

        ctx.save();
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        const textMetrics = ctx.measureText(creatorText);
        const badgeW = Math.min(canvasW - (isVertical ? 80 : 50), Math.max(isVertical ? 660 : 520, textMetrics.width + 60));
        const badgeX = (canvasW - badgeW) / 2;

        const qrTopY = isVertical ? (footerY - 105) : (canvasH - (isVertical ? 230 : 190) - 8);
        const badgeY = qrTopY - badgeH - (isVertical ? 18 : 14);

        ctx.shadowColor = 'rgba(255, 209, 0, 0.35)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(30, 18, 50, 0.92)';
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, isVertical ? 18 : 14);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.7)';
        ctx.lineWidth = isVertical ? 2.5 : 2;
        ctx.stroke();

        ctx.fillStyle = '#ffd100';
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(creatorText, canvasW / 2, badgeY + badgeH / 2 + Math.round(fontSize * 0.35));
        ctx.restore();
    }

    function drawCardFooter(ctx, canvasW = 1000, canvasH = 1000, aspectRatio = '1:1') {
        const isVertical = (aspectRatio === '9:16');
        const footerH = isVertical ? 260 : 95;
        const footerY = canvasH - footerH;

        ctx.save();

        ctx.fillStyle = 'rgba(10, 4, 20, 0.96)';
        ctx.fillRect(0, footerY, canvasW, footerH);

        ctx.fillStyle = 'rgba(255, 209, 0, 0.45)';
        ctx.fillRect(0, footerY, canvasW, 2);

        const qrCardW = isVertical ? 230 : 190;
        const qrCardH = isVertical ? 230 : 190;
        const qrCardX = isVertical ? 22 : 14;
        const qrCardY = isVertical ? (footerY - 105) : (canvasH - qrCardH - 8);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#ffffff';
        drawRoundRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, isVertical ? 20 : 16);
        ctx.fill();
        ctx.restore();

        if (brandQRImg && brandQRImg.complete && brandQRImg.naturalWidth > 0) {
            const qrMargin = isVertical ? 8 : 6;
            const maxW = qrCardW - (qrMargin * 2);
            const maxH = qrCardH - (qrMargin * 2);
            const qrAspect = brandQRImg.naturalWidth / brandQRImg.naturalHeight;
            let dW = maxW, dH = maxW / qrAspect;
            if (dH > maxH) { dH = maxH; dW = maxH * qrAspect; }
            const dX = qrCardX + qrMargin + (maxW - dW) / 2;
            const dY = qrCardY + qrMargin + (maxH - dH) / 2;
            ctx.drawImage(brandQRImg, dX, dY, dW, dH);
        }

        const centerCenterX = isVertical ? Math.round(canvasW / 2) : Math.round(canvasW / 2 + (qrCardW / 4) + 10);

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = isVertical ? '900 28px "Outfit", sans-serif' : '900 22px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
        ctx.shadowBlur = 10;
        ctx.fillText('📸 ¡SIGUENOS en INSTAGRAM!', centerCenterX, footerY + (isVertical ? 48 : 38));
        ctx.restore();

        ctx.save();
        ctx.fillStyle = '#00c2a8';
        ctx.font = isVertical ? '700 16px "Outfit", sans-serif' : '700 14px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧩 Juego creado en Mosaico Jugón — ¡Crea los tuyos!', centerCenterX, footerY + (isVertical ? 92 : 66));
        ctx.restore();

        const blackLogoSize = isVertical ? 95 : 80;
        const rightCenterX = isVertical ? (canvasW - 110) : (canvasW - 115);
        const qrCardBaseY = qrCardY + qrCardH;

        if (brandBlackLogoImg && brandBlackLogoImg.complete && brandBlackLogoImg.naturalWidth > 0) {
            const logoAspect = brandBlackLogoImg.naturalWidth / brandBlackLogoImg.naturalHeight;
            const logoW = Math.round(blackLogoSize * logoAspect);
            const logoH = blackLogoSize;
            const logoX = rightCenterX - Math.round(logoW / 2);
            const logoDrawY = qrCardBaseY - logoH;
            const textY = logoDrawY - (isVertical ? 18 : 14);

            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.font = isVertical ? '600 16px "Outfit", sans-serif' : '600 14px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 10;
            ctx.fillText('Sistema creado por', rightCenterX, textY);
            ctx.restore();

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 4;
            ctx.drawImage(brandBlackLogoImg, logoX, logoDrawY, logoW, logoH);
            ctx.restore();
        } else {
            const logoDrawY = qrCardBaseY - (isVertical ? 50 : 35);
            const textY = logoDrawY - (isVertical ? 18 : 14);

            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.font = isVertical ? '600 16px "Outfit", sans-serif' : '600 14px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 10;
            ctx.fillText('Sistema creado por', rightCenterX, textY);

            ctx.font = isVertical ? 'bold 26px "Outfit", sans-serif' : 'bold 20px "Outfit", sans-serif';
            ctx.fillText('BLACK 🥷', rightCenterX, logoDrawY + (isVertical ? 25 : 18));
            ctx.restore();
        }

        ctx.restore();
    }

    // Función auxiliar para generar imágenes placeholder
    function generatePlaceholderImages(gridSize, isVertical) {
        const sizeMap = { '3x3': 3, '4x4': 4, '5x5': 5 };
        const sizeNum = sizeMap[gridSize] || 5;
        const totalCells = sizeNum * sizeNum;
        const placeholderImages = [];

        for (let i = 0; i < totalCells; i++) {
            // Crear una imagen canvas simple con color
            const cellW = isVertical ? Math.round((1080 - 200) / sizeNum) : Math.round((1000 - 200) / sizeNum);
            const canvasSize = Math.min(200, cellW - 8);
            const canvas = document.createElement('canvas');
            canvas.width = canvasSize;
            canvas.height = canvasSize;
            const ctx = canvas.getContext('2d');

            // Generar color basado en el índice
            const hues = ['#14b8a6', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7'];
            const hue = hues[i % hues.length];
            ctx.fillStyle = hue;
            ctx.fillRect(0, 0, canvasSize, canvasSize);

            // Agregar texto inicial
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 24px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String.fromCharCode(65 + (i % 26)), canvasSize / 2, canvasSize / 2 + 12);

            const img = new Image();
            img.src = canvas.toDataURL('image/png');
            placeholderImages.push({ img, label: `Imagen ${i + 1}`, cropX: 0.5, cropY: 0.5 });
        }
        return placeholderImages;
    }

    // ── 10. EVENT LISTENERS ─────────────────────────────────────────────────
    generateBtn.addEventListener('click', handleGenerate);

    regenerateBtn.addEventListener('click', () => {
        // Re-encuadrar aleatoriamente todas las imágenes cargadas sin resetear la lista ni los textos
        state.bulkImages.forEach(imgData => {
            imgData.cropX = 0.25 + Math.random() * 0.50;
            imgData.cropY = 0.25 + Math.random() * 0.50;
        });
        handleGenerate();
    });

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (state.bulkImages.length > 0 && !confirm('¿Estás seguro de que deseas limpiar todas las imágenes y respuestas?')) {
                return;
            }
            state.bulkImages = [];
            const titleInput = document.getElementById('challengeTitleInput');
            if (titleInput) titleInput.value = '';
            const bulk1 = document.getElementById('bulkImagesInput');
            if (bulk1) bulk1.value = '';
            const bulk2 = document.getElementById('bulkImagesFileInput');
            if (bulk2) bulk2.value = '';
            renderBulkImagesPreview();
            updateGenerateBtnState();
            resultsSection.classList.add('hidden');
            generateBtn.classList.remove('hidden');
            regenerateBtn.classList.add('hidden');
        });
    }

    downloadAllBtn.addEventListener('click', () => {
        if (!generatedCards || generatedCards.length === 0) return;
        generatedCards.forEach((card, idx) => {
            setTimeout(() => {
                const link = document.createElement('a');
                link.download = `mosaicobg_${card.id}.png`;
                link.href = card.url;
                link.click();
            }, idx * 220);
        });
    });

    // Copiar plantilla de texto al portapapeles
    const copyTemplateBtn = document.getElementById('copyTemplateBtn');
    if (copyTemplateBtn) {
        copyTemplateBtn.addEventListener('click', async () => {
            const challengeTextarea = document.getElementById('challengeTextarea');
            if (!challengeTextarea || !challengeTextarea.value) return;

            try {
                await navigator.clipboard.writeText(challengeTextarea.value);
                const originalText = copyTemplateBtn.innerHTML;
                copyTemplateBtn.innerHTML = '✓ ¡Copiado al Portapapeles!';
                copyTemplateBtn.style.background = '#22c55e';
                copyTemplateBtn.style.color = '#fff';
                setTimeout(() => {
                    copyTemplateBtn.innerHTML = originalText;
                    copyTemplateBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
                    copyTemplateBtn.style.color = '#000';
                }, 2000);
            } catch (err) {
                // Fallback de copiado si clipboard API no está disponible
                challengeTextarea.select();
                document.execCommand('copy');
                const originalText = copyTemplateBtn.innerHTML;
                copyTemplateBtn.innerHTML = '✓ ¡Copiado!';
                setTimeout(() => {
                    copyTemplateBtn.innerHTML = originalText;
                }, 2000);
            }
        });
    }
});